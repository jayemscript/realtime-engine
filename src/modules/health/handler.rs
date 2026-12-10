use axum::Json;
use serde::Serialize;

#[derive(Serialize)]
pub(super) struct RootResponse {
    service: &'static str,
    status: &'static str,
}

#[derive(Serialize)]
pub(super) struct StatusResponse {
    status: &'static str,
}

pub(super) async fn root() -> Json<RootResponse> {
    Json(RootResponse {
        service: "realtime-engine",
        status: "ok",
    })
}

pub(super) async fn health() -> Json<StatusResponse> {
    Json(StatusResponse { status: "ok" })
}
