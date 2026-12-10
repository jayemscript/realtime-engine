use axum::Router;
use serde::Serialize;
use socketioxide::{
    SocketIo, TransportType,
    adapter::Adapter,
    extract::SocketRef,
    handler::{ConnectHandler, FromConnectParts, Value as SocketValue},
    socket::Socket,
};
use std::{
    convert::Infallible,
    sync::Arc,
    time::{Duration, SystemTime, UNIX_EPOCH},
};
use tokio_util::sync::CancellationToken;

use crate::modules::client_tokens::{ClientTokenService, VerifiedClientToken};

const READY_EVENT_DELAY: Duration = Duration::from_millis(100);

struct AuthPayload(Result<Option<String>, ()>);

impl<A: Adapter> FromConnectParts<A> for AuthPayload {
    type Error = Infallible;

    fn from_connect_parts(
        _socket: &Arc<Socket<A>>,
        auth: &Option<SocketValue>,
    ) -> Result<Self, Self::Error> {
        let raw_auth = match auth {
            None => Ok(None),
            Some(SocketValue::Str(value, None)) => Ok(Some(value.to_string())),
            Some(_) => Err(()),
        };
        Ok(Self(raw_auth))
    }
}

#[derive(Serialize)]
struct ReadyPayload<'a> {
    app_id: &'a str,
    subject: &'a str,
}

pub(crate) fn attach(
    router: Router,
    token_service: ClientTokenService,
    credentials: crate::modules::credentials::CredentialStore,
    heartbeat_interval: Duration,
    client_timeout: Duration,
) -> Router {
    let (layer, io) = SocketIo::builder()
        .transports([TransportType::Websocket, TransportType::Polling])
        .ping_interval(heartbeat_interval)
        .ping_timeout(client_timeout)
        .build_layer();

    io.ns(
        "/",
        on_connect.with(move |socket: SocketRef, AuthPayload(auth): AuthPayload| {
            let token_service = token_service.clone();
            let credentials = credentials.clone();
            async move { authenticate(socket, auth, token_service, credentials).await }
        }),
    );

    router.layer(axum::Extension(io)).layer(layer)
}

pub(crate) fn app_room(app_id: &str) -> String {
    format!("app:{app_id}")
}

async fn authenticate(
    socket: SocketRef,
    auth: Result<Option<String>, ()>,
    token_service: ClientTokenService,
    credentials: crate::modules::credentials::CredentialStore,
) -> Result<(), &'static str> {
    let auth = match auth {
        Ok(auth) => auth,
        Err(()) => {
            tracing::warn!("Socket.IO auth payload was malformed");
            return Err("unauthorized");
        }
    };
    let token = match token_from_sources(auth.as_deref(), bearer_token(&socket)) {
        Ok(token) => token,
        Err(_) => {
            tracing::warn!("Socket.IO connection rejected: client token is missing or malformed");
            return Err("unauthorized");
        }
    };
    let identity = match token_service.verify(token, credentials).await {
        Ok(identity) => identity,
        Err(()) => {
            tracing::warn!("Socket.IO connection rejected: client token verification failed");
            return Err("unauthorized");
        }
    };
    tracing::info!("Socket.IO client token verified");
    socket.extensions.insert(identity);
    Ok(())
}

fn token_from_sources(auth: Option<&str>, bearer: Option<String>) -> Result<String, &'static str> {
    if let Some(auth) = auth {
        let auth = serde_json::from_str::<serde_json::Value>(auth).map_err(|_| "unauthorized")?;
        let fields = auth.as_object().ok_or("unauthorized")?;
        if let Some(token) = fields.get("token") {
            return token.as_str().map(str::to_owned).ok_or("unauthorized");
        }
    }
    bearer.ok_or("unauthorized")
}

fn bearer_token(socket: &SocketRef) -> Option<String> {
    let authorization = socket
        .req_parts()
        .headers
        .get(axum::http::header::AUTHORIZATION)?
        .to_str()
        .ok()?;
    authorization.strip_prefix("Bearer ").map(str::to_owned)
}

async fn on_connect(socket: SocketRef) {
    let Some(identity) = socket.extensions.get::<VerifiedClientToken>() else {
        tracing::error!("Socket.IO connected handler ran without a verified identity");
        let _ = socket.disconnect();
        return;
    };

    socket.join(app_room(&identity.app_id));
    let payload = ReadyPayload {
        app_id: &identity.app_id,
        subject: &identity.subject,
    };
    tokio::time::sleep(READY_EVENT_DELAY).await;
    match socket.emit("ready", &payload) {
        Ok(()) => tracing::info!("Socket.IO ready event emitted"),
        Err(error) => tracing::warn!(%error, "Socket.IO ready event could not be emitted"),
    }

    let cancellation = CancellationToken::new();
    let disconnect_cancellation = cancellation.clone();
    socket.on_disconnect(async move |_socket: SocketRef| {
        disconnect_cancellation.cancel();
    });

    let expires_in = remaining_until_expiry(identity.expires_at, unix_duration());
    tokio::spawn(async move {
        tokio::select! {
            _ = tokio::time::sleep(expires_in) => {
                tracing::info!("Socket.IO client disconnected at token expiry");
                let _ = socket.disconnect();
            }
            _ = cancellation.cancelled() => {}
        }
    });
}

fn unix_duration() -> Duration {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
}

fn remaining_until_expiry(expires_at: u64, now: Duration) -> Duration {
    Duration::from_secs(expires_at).saturating_sub(now)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn expiry_delay_preserves_subsecond_precision_and_clamps_expired_tokens() {
        assert_eq!(
            remaining_until_expiry(12, Duration::from_millis(11_750)),
            Duration::from_millis(250)
        );
        assert_eq!(
            remaining_until_expiry(12, Duration::from_secs(12)),
            Duration::ZERO
        );
        assert_eq!(
            remaining_until_expiry(12, Duration::from_secs(13)),
            Duration::ZERO
        );
    }
}

#[cfg(test)]
mod auth_tests {
    use super::*;

    #[test]
    fn accepts_payload_token_or_header_and_rejects_invalid_payload_without_fallback() {
        assert_eq!(
            token_from_sources(
                Some(r#"{"token":"from-payload"}"#),
                Some("from-header".into())
            )
            .unwrap(),
            "from-payload"
        );
        assert_eq!(
            token_from_sources(None, Some("from-header".into())).unwrap(),
            "from-header"
        );
        assert_eq!(
            token_from_sources(Some(r#"{"other":true}"#), Some("from-header".into())).unwrap(),
            "from-header"
        );
        assert!(token_from_sources(Some(r#"{"token":17}"#), Some("from-header".into())).is_err());
        assert!(token_from_sources(Some(r#"{"token":null}"#), Some("from-header".into())).is_err());
        assert!(token_from_sources(None, None).is_err());
    }
}
