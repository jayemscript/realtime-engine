use std::path::PathBuf;

#[derive(Clone)]
pub(super) struct AppState {
    pub key_directory: PathBuf,
    pub client_tokens: crate::modules::client_tokens::ClientTokenService,
}
