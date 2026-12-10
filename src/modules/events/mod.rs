mod handler;

use axum::{Extension, Router, routing::post};

pub(crate) fn routes(state: crate::app::state::AppState) -> Router {
    Router::new()
        .route("/v1/events", post(handler::publish_event))
        .layer(Extension(state.rate_limiter.clone()))
        .with_state(state)
}
