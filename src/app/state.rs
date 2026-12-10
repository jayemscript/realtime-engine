#[derive(Clone)]
pub(crate) struct AppState {
    pub credentials: crate::modules::credentials::CredentialStore,
    pub client_tokens: crate::modules::client_tokens::ClientTokenService,
    pub rate_limiter: std::sync::Arc<crate::modules::rate_limits::RateLimiter>,
}
