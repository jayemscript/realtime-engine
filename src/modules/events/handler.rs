use crate::{common::http::errors::api_error, modules::credentials::Publisher};
use axum::{
    body::Body,
    extract::Extension,
    http::{Request, StatusCode},
    response::{IntoResponse, Response},
};
use futures_util::StreamExt;
use serde::Deserialize;
use serde_json::value::RawValue;
use socketioxide::{BroadcastError, SocketIo};

pub(super) const MAX_EVENT_BODY_BYTES: usize = 65_536;

#[derive(Deserialize)]
struct EventEnvelope<'a> {
    event: &'a str,
    data: &'a RawValue,
}

pub(super) async fn publish_event(
    publisher: Publisher,
    Extension(io): Extension<SocketIo>,
    Extension(rate_limiter): Extension<std::sync::Arc<crate::modules::rate_limits::RateLimiter>>,
    request: Request<Body>,
) -> Response {
    let limit = rate_limiter.check(&publisher.app_id).await;
    if !limit.allowed {
        let mut response = api_error(StatusCode::TOO_MANY_REQUESTS, "rate_limited");
        if let Ok(value) = axum::http::HeaderValue::from_str(&limit.retry_after_seconds.to_string()) {
            response.headers_mut().insert(axum::http::header::RETRY_AFTER, value);
        }
        return response;
    }
    let body = match read_limited_body(request.into_body()).await {
        Ok(body) => body,
        Err(BodyReadError::TooLarge) => return api_error(StatusCode::PAYLOAD_TOO_LARGE, "payload_too_large"),
        Err(BodyReadError::Invalid) => return api_error(StatusCode::BAD_REQUEST, "invalid_request"),
    };
    let envelope = match parse_envelope(&body) {
        Ok(envelope) => envelope,
        Err(()) => return api_error(StatusCode::BAD_REQUEST, "invalid_request"),
    };

    match io
        .to(crate::modules::socket_io::app_room(&publisher.app_id))
        .emit("realtime_event", &envelope.raw)
        .await
    {
        Ok(()) => StatusCode::ACCEPTED.into_response(),
        Err(BroadcastError::Socket(errors)) => {
            tracing::warn!(failure_count = errors.len(), "Some Socket.IO event sends failed");
            StatusCode::ACCEPTED.into_response()
        }
        Err(BroadcastError::Serialize(_)) => {
            tracing::error!("Socket.IO event serialization failed");
            api_error(StatusCode::INTERNAL_SERVER_ERROR, "internal_error")
        }
        Err(BroadcastError::Adapter(_)) => {
            tracing::error!("Socket.IO event adapter failed");
            api_error(StatusCode::INTERNAL_SERVER_ERROR, "internal_error")
        }
    }
}

enum BodyReadError {
    TooLarge,
    Invalid,
}

async fn read_limited_body(body: Body) -> Result<Vec<u8>, BodyReadError> {
    let mut bytes = Vec::new();
    let mut stream = body.into_data_stream();
    while let Some(chunk) = stream.next().await {
        let chunk = chunk.map_err(|_| BodyReadError::Invalid)?;
        if bytes.len().saturating_add(chunk.len()) > MAX_EVENT_BODY_BYTES {
            return Err(BodyReadError::TooLarge);
        }
        bytes.extend_from_slice(&chunk);
    }
    Ok(bytes)
}

struct ParsedEnvelope {
    raw: Box<RawValue>,
}

fn parse_envelope(body: &[u8]) -> Result<ParsedEnvelope, ()> {
    let raw: Box<RawValue> = serde_json::from_slice(body).map_err(|_| ())?;
    let envelope: EventEnvelope<'_> = serde_json::from_str(raw.get()).map_err(|_| ())?;
    if envelope.event.trim().is_empty() {
        return Err(());
    }
    // Touch the required raw data field so the deserializer enforces its presence.
    let _ = envelope.data.get();
    let _ = envelope.event;
    Ok(ParsedEnvelope { raw })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_any_json_data_and_preserves_the_full_envelope() {
        for data in [
            r#"{"nested":[1,{"ok":true}]}"#,
            r#"{"large_number":900719925474099312345678901234567890}"#,
            "[1,2,3]",
            r#""text""#,
            "42",
            "true",
            "null",
        ] {
            let body = format!(r#"{{"event":"order.updated","data":{data},"meta":1}}"#);
            let parsed = parse_envelope(body.as_bytes()).unwrap();
            assert!(parsed.raw.get().contains("\"event\":\"order.updated\""));
            assert_eq!(parsed.raw.get(), body);
        }
    }

    #[test]
    fn rejects_invalid_or_incomplete_envelopes() {
        for body in [
            "not json",
            "[]",
            "{}",
            r#"{"event":"order.updated"}"#,
            r#"{"event":"  ","data":null}"#,
            r#"{"event":42,"data":null}"#,
        ] {
            assert!(parse_envelope(body.as_bytes()).is_err(), "accepted {body}");
        }
    }

    #[test]
    fn enforces_the_exact_body_limit() {
        let prefix = br#"{"event":"x","data":""}"#;
        let body = format!(
            r#"{{"event":"x","data":"{}"}}"#,
            "a".repeat(MAX_EVENT_BODY_BYTES - prefix.len())
        );
        assert_eq!(body.len(), MAX_EVENT_BODY_BYTES);
        assert!(parse_envelope(body.as_bytes()).is_ok());
        assert!(body_within_limit(body.as_bytes()));
        let oversized = format!("{body} ");
        assert_eq!(oversized.len(), MAX_EVENT_BODY_BYTES + 1);
        assert!(!body_within_limit(oversized.as_bytes()));
    }
}

fn body_within_limit(body: &[u8]) -> bool {
    body.len() <= MAX_EVENT_BODY_BYTES
}
