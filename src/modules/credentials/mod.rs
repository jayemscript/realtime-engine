mod publisher;
mod store;

pub(crate) use publisher::Publisher;
pub(crate) use store::CredentialStore;

use axum::{Router, routing::get};

pub(crate) fn routes(state: crate::app::state::AppState) -> Router {
    Router::new().route("/v1/apps/current", get(publisher::current_app)).with_state(state)
}

pub(crate) fn valid_app_id(app_id: &str) -> bool { store::valid_app_id(app_id) }
