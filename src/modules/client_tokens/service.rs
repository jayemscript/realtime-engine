use super::{
    VerifiedClientToken,
    claims::{ClientTokenClaims, TOKEN_AUDIENCE},
};
use jsonwebtoken::{Algorithm, DecodingKey, EncodingKey, Header, Validation, decode, encode};
use std::{
    path::PathBuf,
    time::{SystemTime, UNIX_EPOCH},
};

pub(crate) const TOKEN_LIFETIME_SECONDS: u64 = 300;

#[derive(Clone)]
pub(crate) struct ClientTokenService {
    signing_key: [u8; 32],
}

impl ClientTokenService {
    pub(crate) fn new() -> Result<Self, getrandom::Error> {
        let mut signing_key = [0_u8; 32];
        getrandom::fill(&mut signing_key)?;
        Ok(Self { signing_key })
    }

    #[cfg(test)]
    pub(super) fn from_key(signing_key: [u8; 32]) -> Self {
        Self { signing_key }
    }

    pub(crate) fn issue(
        &self,
        app_id: &str,
        credential_id: &str,
        subject: &str,
    ) -> Result<String, ()> {
        let issued_at = unix_time()?;
        let expires_at = issued_at.checked_add(TOKEN_LIFETIME_SECONDS).ok_or(())?;
        let claims = ClientTokenClaims {
            app_id: app_id.to_owned(),
            credential_id: credential_id.to_owned(),
            sub: subject.to_owned(),
            aud: TOKEN_AUDIENCE.to_owned(),
            iat: issued_at,
            exp: expires_at,
        };
        let key = EncodingKey::from_secret(&self.signing_key).map_err(|_| ())?;
        encode(&Header::new(Algorithm::HS256), &claims, &key).map_err(|_| ())
    }

    #[allow(dead_code)] // Called by Feature 3's Socket.IO handshake.
    pub(crate) async fn verify(
        &self,
        token: String,
        key_directory: PathBuf,
    ) -> Result<VerifiedClientToken, ()> {
        let service = self.clone();
        tokio::task::spawn_blocking(move || service.verify_sync(&token, &key_directory))
            .await
            .map_err(|_| ())?
    }

    #[allow(dead_code)] // Invoked on Tokio's blocking pool by verify.
    fn verify_sync(
        &self,
        token: &str,
        key_directory: &std::path::Path,
    ) -> Result<VerifiedClientToken, ()> {
        let mut validation = Validation::new(Algorithm::HS256);
        validation.leeway = 0;
        validation.validate_exp = true;
        validation.set_audience(&[TOKEN_AUDIENCE]);
        validation.required_spec_claims = ["exp", "aud", "iat", "sub"]
            .into_iter()
            .map(str::to_owned)
            .collect();

        let key = DecodingKey::from_secret(&self.signing_key).map_err(|_| ())?;
        let claims = decode::<ClientTokenClaims>(token, &key, &validation)
            .map_err(|_| ())?
            .claims;
        if claims.aud != TOKEN_AUDIENCE
            || super::is_expired(claims.exp, unix_time()?)
            || claims.credential_id.len() != 32
            || !claims
                .credential_id
                .bytes()
                .all(|byte| byte.is_ascii_hexdigit() && !byte.is_ascii_uppercase())
            || !crate::modules::credentials::valid_app_id(&claims.app_id)
        {
            return Err(());
        }

        let current_id =
            crate::modules::credentials::current_credential_id(&claims.app_id, key_directory)
                .map_err(|_| ())?
                .ok_or(())?;
        use subtle::ConstantTimeEq;
        if !bool::from(current_id.as_bytes().ct_eq(claims.credential_id.as_bytes())) {
            return Err(());
        }

        Ok(VerifiedClientToken {
            app_id: claims.app_id,
            subject: claims.sub,
            expires_at: claims.exp,
        })
    }
}

fn unix_time() -> Result<u64, ()> {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_secs())
        .map_err(|_| ())
}
