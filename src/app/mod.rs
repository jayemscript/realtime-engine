mod cli;
pub(crate) mod state;

use axum::{Router, middleware, routing::get};
use std::{env, io, net::SocketAddr};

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
    let app = crate::modules::socket_io::attach(app, client_tokens, credentials);
    println!("realtime-engine listening on {address}");
    axum::serve(listener, app).await?;
    Ok(())
}
