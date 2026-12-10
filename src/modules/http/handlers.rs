use super::{errors::api_error, publisher_auth::Publisher, state::AppState};
use axum::{
    Json,
    extract::{Json as JsonExtractor, State, rejection::JsonRejection},
    http::{StatusCode, header},
    response::{IntoResponse, Response},
};
use serde::{Deserialize, Serialize};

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

#[derive(Deserialize)]
pub(super) struct CreateClientTokenRequest {
    subject: String,
}

#[derive(Serialize)]
struct CreateClientTokenResponse {
    token: String,
    expires_in: u64,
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

pub async fn current_app(publisher: Publisher) -> (StatusCode, Json<serde_json::Value>) {
    (
        StatusCode::OK,
        Json(serde_json::json!(AppResponse {
            app_id: publisher.app_id
        })),
    )
}

pub async fn create_client_token(
    State(state): State<AppState>,
    publisher: Publisher,
    request: Result<JsonExtractor<CreateClientTokenRequest>, JsonRejection>,
) -> Response {
    let request = match request {
        Ok(JsonExtractor(request)) => request,
        Err(rejection) if rejection.status() == StatusCode::PAYLOAD_TOO_LARGE => {
            return api_error(StatusCode::PAYLOAD_TOO_LARGE, "payload_too_large");
        }
        Err(_) => return api_error(StatusCode::BAD_REQUEST, "invalid_request"),
    };
    if !crate::modules::client_tokens::valid_subject(&request.subject) {
        return api_error(StatusCode::BAD_REQUEST, "invalid_request");
    }

    let token = match state.client_tokens.issue(
        &publisher.app_id,
        &publisher.credential_id,
        &request.subject,
    ) {
        Ok(token) => token,
        Err(()) => return api_error(StatusCode::INTERNAL_SERVER_ERROR, "internal_error"),
    };
    let response = (
        StatusCode::CREATED,
        Json(CreateClientTokenResponse {
            token,
            expires_in: crate::modules::client_tokens::TOKEN_LIFETIME_SECONDS,
        }),
    )
        .into_response();
    with_no_store(response)
}

fn with_no_store(mut response: Response) -> Response {
    response.headers_mut().insert(
        header::CACHE_CONTROL,
        axum::http::HeaderValue::from_static("no-store"),
    );
    response
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn request_subject_is_preserved() {
        let request: CreateClientTokenRequest =
            serde_json::from_str(r#"{"subject":" User "}"#).unwrap();
        assert_eq!(request.subject, " User ");
        assert!(crate::modules::client_tokens::valid_subject(
            &request.subject
        ));
    }
}
