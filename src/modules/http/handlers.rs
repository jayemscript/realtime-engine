use axum::{
    Json,
    extract::State,
    http::{HeaderMap, StatusCode, header::AUTHORIZATION},
};
use serde::Serialize;
use std::path::PathBuf;

#[derive(Clone)]
pub(super) struct AppState {
    pub key_directory: PathBuf,
}

#[derive(Serialize)]
pub(super) struct RootResponse {
    service: &'static str,
    status: &'static str,
}

#[derive(Serialize)]
pub(super) struct StatusResponse {
    status: &'static str,
}

#[derive(Serialize)]
struct AppResponse {
    app_id: String,
}

pub async fn root() -> Json<RootResponse> {
    Json(RootResponse {
        service: "realtime-engine",
        status: "ok",
    })
}

pub async fn health() -> Json<StatusResponse> {
    Json(StatusResponse { status: "ok" })
}

pub async fn current_app(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> (StatusCode, Json<serde_json::Value>) {
    let unauthorized = || {
        (
            StatusCode::UNAUTHORIZED,
            Json(serde_json::json!({"error":"unauthorized"})),
        )
    };
    let Some(app_id) = headers
        .get("x-realtime-app-id")
        .and_then(|value| value.to_str().ok())
    else {
        return unauthorized();
    };
    if !crate::modules::credentials::valid_app_id(app_id) {
        return unauthorized();
    }
    let Some(authorization) = headers
        .get(AUTHORIZATION)
        .and_then(|value| value.to_str().ok())
    else {
        return unauthorized();
    };
    let Some(credential) = authorization.strip_prefix("Bearer ") else {
        return unauthorized();
    };

    match crate::modules::credentials::verify(app_id, credential, &state.key_directory) {
        Ok(true) => (
            StatusCode::OK,
            Json(serde_json::json!(AppResponse {
                app_id: app_id.to_owned()
            })),
        ),
        Ok(false) => unauthorized(),
        Err(()) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(serde_json::json!({"error":"internal_error"})),
        ),
    }
}
