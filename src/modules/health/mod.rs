mod handler;

use axum::{Router, routing::get};

pub(crate) fn routes() -> Router {
    Router::new().route("/", get(handler::root)).route("/health", get(handler::health))
}
