mod cli;
pub(crate) mod state;

use axum::{Router, middleware};
use std::{env, io, net::SocketAddr, time::Duration};

pub(crate) async fn run() -> Result<(), Box<dyn std::error::Error>> {
    if env::args().nth(1).is_some() {
        cli::run()?;
        return Ok(());
    }
    serve().await
}

async fn serve() -> Result<(), Box<dyn std::error::Error>> {
    let bind = env::var("GATEWAY_BIND").unwrap_or_else(|_| "0.0.0.0:8080".to_owned());
    let address: SocketAddr = bind.parse().map_err(|error| io::Error::other(format!("invalid GATEWAY_BIND '{bind}': {error}")))?;
    let listener = tokio::net::TcpListener::bind(address).await.map_err(|error| io::Error::other(format!("could not bind GATEWAY_BIND '{bind}': {error}")))?;
    let heartbeat_interval = duration_setting("GATEWAY_HEARTBEAT_INTERVAL_SECS", 15)?;
    let client_timeout = duration_setting("GATEWAY_CLIENT_TIMEOUT_SECS", 30)?;
    let credentials = crate::modules::credentials::CredentialStore::new("keys");
    let client_tokens = crate::modules::client_tokens::ClientTokenService::new()
        .map_err(|error| io::Error::other(format!("could not initialize client token signing key: {error}")))?;

    let state = state::AppState { credentials: credentials.clone(), client_tokens: client_tokens.clone() };
    let app = Router::new()
        .merge(crate::modules::health::routes())
        .merge(crate::modules::credentials::routes(state.clone()))
        .merge(crate::modules::client_tokens::routes(state.clone()))
        .merge(crate::modules::events::routes(state))
        .layer(middleware::from_fn(crate::common::http::request_logging::log_request));
    let app = crate::modules::socket_io::attach(app, client_tokens, credentials, heartbeat_interval, client_timeout);
    println!("realtime-engine listening on {address}");
    axum::serve(listener, app).await?;
    Ok(())
}

fn duration_setting(name: &str, default_seconds: u64) -> Result<Duration, io::Error> {
    let value = env::var(name).unwrap_or_else(|_| default_seconds.to_string());
    duration_setting_from_value(name, &value)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn timer_settings_use_positive_seconds() {
        assert_eq!(duration_setting_from_value("GATEWAY_HEARTBEAT_INTERVAL_SECS", "15").unwrap(), Duration::from_secs(15));
        assert!(duration_setting_from_value("GATEWAY_CLIENT_TIMEOUT_SECS", "0").is_err());
        assert!(duration_setting_from_value("GATEWAY_CLIENT_TIMEOUT_SECS", "invalid").is_err());
    }
}

fn duration_setting_from_value(name: &str, value: &str) -> Result<Duration, io::Error> {
    let seconds = value.parse::<u64>().map_err(|_| io::Error::other(format!("invalid {name} '{value}': expected a positive number of seconds")))?;
    if seconds == 0 { return Err(io::Error::other(format!("invalid {name} '{value}': value must be greater than zero"))); }
    Ok(Duration::from_secs(seconds))
}

