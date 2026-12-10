mod claims;
mod handler;
mod service;

#[cfg(test)]
mod tests;

pub(crate) use service::{ClientTokenService, TOKEN_LIFETIME_SECONDS};

pub(crate) fn routes(state: crate::app::state::AppState) -> axum::Router {
    use axum::routing::post;
    axum::Router::new().route("/v1/client-tokens", post(handler::create)).with_state(state)
}

#[derive(Clone)]
pub(crate) struct VerifiedClientToken {
    pub app_id: String,
    pub subject: String,
    pub expires_at: u64,
}

pub(crate) fn valid_subject(subject: &str) -> bool {
    !subject.is_empty()
        && subject.len() <= 256
        && !subject.trim().is_empty()
        && !subject.chars().any(char::is_control)
}

pub(crate) fn is_expired(expires_at: u64, now: u64) -> bool {
    expires_at <= now
}
