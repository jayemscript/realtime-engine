mod errors;
mod handlers;
mod publisher_auth;
mod request_logging;
mod state;

use axum::{
    Router,
    routing::{get, post},
};
use std::{env, io, net::SocketAddr, path::PathBuf};

pub async fn serve() -> Result<(), Box<dyn std::error::Error>> {
    let bind = env::var("GATEWAY_BIND").unwrap_or_else(|_| "0.0.0.0:8080".to_owned());
    let address: SocketAddr = bind
        .parse()
        .map_err(|error| io::Error::other(format!("invalid GATEWAY_BIND '{bind}': {error}")))?;
    let listener = tokio::net::TcpListener::bind(address)
        .await
        .map_err(|error| {
            io::Error::other(format!("could not bind GATEWAY_BIND '{bind}': {error}"))
        })?;

    let client_tokens =
        crate::modules::client_tokens::ClientTokenService::new().map_err(|error| {
            io::Error::other(format!(
                "could not initialize client token signing key: {error}"
            ))
        })?;

    let key_directory = PathBuf::from("keys");
    let app = Router::new()
        .route("/", get(handlers::root))
        .route("/health", get(handlers::health))
        .route("/v1/apps/current", get(handlers::current_app))
        .route("/v1/client-tokens", post(handlers::create_client_token))
        .layer(axum::middleware::from_fn(request_logging::log_request))
        .with_state(state::AppState {
            key_directory: key_directory.clone(),
            client_tokens: client_tokens.clone(),
        });
    let app = crate::modules::socket_io::attach(app, client_tokens, key_directory);

    println!("realtime-engine listening on {address}");
    axum::serve(listener, app).await?;
    Ok(())
}
