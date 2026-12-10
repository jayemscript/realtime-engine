use serde::{Deserialize, Serialize};

pub(super) const TOKEN_AUDIENCE: &str = "realtime-engine:client";

#[derive(Debug, Deserialize, Serialize)]
pub(super) struct ClientTokenClaims {
    pub app_id: String,
    pub credential_id: String,
    pub sub: String,
    pub aud: String,
    pub iat: u64,
    pub exp: u64,
}
