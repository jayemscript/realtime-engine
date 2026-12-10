use super::{errors::api_error, state::AppState};
use axum::{
    extract::FromRequestParts,
    http::{StatusCode, request::Parts},
    response::Response,
};

#[derive(Debug, Clone)]
pub(super) struct Publisher {
    pub app_id: String,
    pub credential_id: String,
}

impl FromRequestParts<AppState> for Publisher {
    type Rejection = Response;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &AppState,
    ) -> Result<Self, Self::Rejection> {
        let unauthorized = || api_error(StatusCode::UNAUTHORIZED, "unauthorized");
        let Some(app_id) = parts
            .headers
            .get("x-app-id")
            .and_then(|value| value.to_str().ok())
        else {
            return Err(unauthorized());
        };
        if !crate::modules::credentials::valid_app_id(app_id) {
            return Err(unauthorized());
        }
        let Some(credential) = parts
            .headers
            .get("x-api-key")
            .and_then(|value| value.to_str().ok())
        else {
            return Err(unauthorized());
        };

        let app_id = app_id.to_owned();
        let lookup_app_id = app_id.clone();
        let credential = credential.to_owned();
        let key_directory = state.key_directory.clone();
        let verified = tokio::task::spawn_blocking(move || {
            crate::modules::credentials::verify_id(&lookup_app_id, &credential, &key_directory)
        })
        .await
        .map_err(|_| api_error(StatusCode::INTERNAL_SERVER_ERROR, "internal_error"))?
        .map_err(|()| api_error(StatusCode::INTERNAL_SERVER_ERROR, "internal_error"))?;
        let Some(credential_id) = verified else {
            return Err(unauthorized());
        };

        Ok(Self {
            app_id,
            credential_id,
        })
    }
}
