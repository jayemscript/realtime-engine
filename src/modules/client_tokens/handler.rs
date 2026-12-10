use crate::{app::state::AppState, common::http::errors::api_error, modules::credentials::Publisher};
use axum::{Json, extract::{Json as J, State, rejection::JsonRejection}, http::{StatusCode, header}, response::{IntoResponse, Response}};
use serde::{Deserialize, Serialize};
#[derive(Deserialize)] pub(super) struct Request { subject: String }
#[derive(Serialize)] struct TokenResponse { token: String, expires_in: u64 }
pub(super) async fn create(State(state): State<AppState>, publisher: Publisher, request: Result<J<Request>, JsonRejection>) -> Response {
 let request=match request { Ok(J(value))=>value, Err(rejection) if rejection.status()==StatusCode::PAYLOAD_TOO_LARGE=>return api_error(StatusCode::PAYLOAD_TOO_LARGE,"payload_too_large"), Err(_)=>return api_error(StatusCode::BAD_REQUEST,"invalid_request") };
 if !super::valid_subject(&request.subject){return api_error(StatusCode::BAD_REQUEST,"invalid_request")}
 let token=match state.client_tokens.issue(&publisher.app_id,&publisher.credential_id,&request.subject){Ok(value)=>value,Err(())=>return api_error(StatusCode::INTERNAL_SERVER_ERROR,"internal_error")};
 let mut response=(StatusCode::CREATED,Json(TokenResponse{token,expires_in:super::TOKEN_LIFETIME_SECONDS})).into_response();
 response.headers_mut().insert(header::CACHE_CONTROL,axum::http::HeaderValue::from_static("no-store")); response
}
