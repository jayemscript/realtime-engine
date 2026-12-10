use crate::{common::http::errors::api_error, modules::credentials::Publisher};
use axum::{
    body::Bytes,
    extract::{rejection::BytesRejection, Extension},
    http::StatusCode,
    response::{IntoResponse, Response},
};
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
    body: Result<Bytes, BytesRejection>,
) -> Response {
    let body = match body {
        Ok(body) => body,
        Err(rejection) if rejection.status() == StatusCode::PAYLOAD_TOO_LARGE => {
            return api_error(StatusCode::PAYLOAD_TOO_LARGE, "payload_too_large");
        }
        Err(_) => return api_error(StatusCode::BAD_REQUEST, "invalid_request"),
    };
    if !body_within_limit(&body) {
        return api_error(StatusCode::PAYLOAD_TOO_LARGE, "payload_too_large");
    }
    let envelope = match parse_envelope(&body) {
        Ok(envelope) => envelope,
        Err(()) => return api_error(StatusCode::BAD_REQUEST, "invalid_request"),
    };

    match io
        .to(crate::modules::socket_io::app_room(&publisher.app_id))
        .emit(&envelope.event, &envelope.raw)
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

struct ParsedEnvelope {
    event: String,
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
    Ok(ParsedEnvelope {
        event: envelope.event.to_owned(),
        raw,
    })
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
            assert_eq!(parsed.event, "order.updated");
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
