mod handler;

use axum::{Router, extract::DefaultBodyLimit, routing::post};

pub(crate) fn routes(state: crate::app::state::AppState) -> Router {
    Router::new()
        .route("/v1/events", post(handler::publish_event).layer(DefaultBodyLimit::max(handler::MAX_EVENT_BODY_BYTES)))
        .with_state(state)
}
