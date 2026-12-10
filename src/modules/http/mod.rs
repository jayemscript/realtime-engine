mod handlers;

use axum::{Router, routing::get};
use std::{env, io, net::SocketAddr, path::PathBuf};

pub async fn serve() -> Result<(), Box<dyn std::error::Error>> {
    let bind = env::var("GATEWAY_BIND").unwrap_or_else(|_| "0.0.0.0:8080".to_owned());
    let address: SocketAddr = bind
        .parse()
        .map_err(|error| io::Error::other(format!("invalid GATEWAY_BIND '{bind}': {error}")))?;
    let listener = tokio::net::TcpListener::bind(address)
        .await
        .map_err(|error| io::Error::other(format!("could not bind GATEWAY_BIND '{bind}': {error}")))?;

    let app = Router::new()
        .route("/", get(handlers::root))
        .route("/health", get(handlers::health))
        .route("/v1/apps/current", get(handlers::current_app))
        .with_state(handlers::AppState {
            key_directory: PathBuf::from("keys"),
        });

    println!("realtime-engine listening on {address}");
    axum::serve(listener, app).await?;
    Ok(())
}
