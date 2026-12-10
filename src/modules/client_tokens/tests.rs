use super::{
    ClientTokenService, TOKEN_LIFETIME_SECONDS,
    claims::{ClientTokenClaims, TOKEN_AUDIENCE},
};
use jsonwebtoken::{Algorithm, DecodingKey, EncodingKey, Header, Validation, decode, encode};
use std::time::{SystemTime, UNIX_EPOCH};
use crate::modules::credentials::CredentialStore;

fn service(fill: u8) -> ClientTokenService {
    ClientTokenService::from_key([fill; 32])
}

fn issue_pair(directory: &std::path::Path) -> (String, String) {
    let credential = CredentialStore::new(directory).issue("example_app").unwrap();
    let credential_id = credential.split('.').next().unwrap().to_owned();
    (credential, credential_id)
}

fn unix_time() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap()
        .as_secs()
}

fn claims(credential_id: String, audience: &str, expires_at: u64) -> ClientTokenClaims {
    ClientTokenClaims {
        app_id: "example_app".to_owned(),
        credential_id,
        sub: "user".to_owned(),
        aud: audience.to_owned(),
        iat: unix_time(),
        exp: expires_at,
    }
}

#[tokio::test]
async fn issued_token_has_scoped_claims_and_five_minute_lifetime() {
    let directory = tempfile::tempdir().unwrap();
    let (_, credential_id) = issue_pair(directory.path());
    let key = [7; 32];
    let token_service = ClientTokenService::from_key(key);
    let token = token_service
        .issue("example_app", &credential_id, "postman-user")
        .unwrap();
    let verified = token_service
        .verify(token.clone(), CredentialStore::new(directory.path()))
        .await
        .unwrap();
    assert_eq!(verified.app_id, "example_app");
    assert_eq!(verified.subject, "postman-user");

    let decoding_key = DecodingKey::from_secret(&key).unwrap();
    let mut validation = Validation::new(Algorithm::HS256);
    validation.set_audience(&[TOKEN_AUDIENCE]);
    let decoded = decode::<ClientTokenClaims>(&token, &decoding_key, &validation).unwrap();
    assert_eq!(decoded.claims.app_id, "example_app");
    assert_eq!(decoded.claims.credential_id, credential_id);
    assert_eq!(decoded.claims.sub, "postman-user");
    assert_eq!(decoded.claims.aud, TOKEN_AUDIENCE);
    assert_eq!(
        decoded.claims.exp - decoded.claims.iat,
        TOKEN_LIFETIME_SECONDS
    );
    assert_eq!(verified.expires_at, decoded.claims.exp);
}

#[tokio::test]
async fn rejects_tampering_wrong_algorithm_and_wrong_audience() {
    let directory = tempfile::tempdir().unwrap();
    let (_, credential_id) = issue_pair(directory.path());
    let key = [8; 32];
    let token_service = ClientTokenService::from_key(key);
    let token = token_service
        .issue("example_app", &credential_id, "user")
        .unwrap();
    let mut pieces = token.split('.').map(str::to_owned).collect::<Vec<_>>();
    let replacement = if pieces[1].starts_with('a') { "b" } else { "a" };
    pieces[1].replace_range(0..1, replacement);
    assert!(
        token_service
            .verify(pieces.join("."), CredentialStore::new(directory.path()))
            .await
            .is_err()
    );

    let signing_key = EncodingKey::from_secret(&key).unwrap();
    let token_claims = claims(
        credential_id,
        TOKEN_AUDIENCE,
        unix_time() + TOKEN_LIFETIME_SECONDS,
    );
    let wrong_algorithm =
        encode(&Header::new(Algorithm::HS512), &token_claims, &signing_key).unwrap();
    assert!(
        token_service
            .verify(wrong_algorithm, CredentialStore::new(directory.path()))
            .await
            .is_err()
    );

    let wrong_audience_claims = claims(
        token_claims.credential_id.clone(),
        "other",
        token_claims.exp,
    );
    let wrong_audience = encode(
        &Header::new(Algorithm::HS256),
        &wrong_audience_claims,
        &signing_key,
    )
    .unwrap();
    assert!(
        token_service
            .verify(wrong_audience, CredentialStore::new(directory.path()))
            .await
            .is_err()
    );
}

#[tokio::test]
async fn rejects_tokens_at_or_past_expiry() {
    let directory = tempfile::tempdir().unwrap();
    let (_, credential_id) = issue_pair(directory.path());
    let key = [11; 32];
    let token_service = ClientTokenService::from_key(key);
    let now = unix_time();
    let signing_key = EncodingKey::from_secret(&key).unwrap();

    for expires_at in [now, now.saturating_sub(1)] {
        let token = encode(
            &Header::new(Algorithm::HS256),
            &claims(credential_id.clone(), TOKEN_AUDIENCE, expires_at),
            &signing_key,
        )
        .unwrap();
        assert!(
            token_service
                .verify(token, CredentialStore::new(directory.path()))
                .await
                .is_err()
        );
    }
    assert!(super::is_expired(now, now));
    assert!(super::is_expired(now.saturating_sub(1), now));
}

#[tokio::test]
async fn process_restart_rotation_and_removal_invalidate_tokens() {
    let directory = tempfile::tempdir().unwrap();
    let (_, old_id) = issue_pair(directory.path());
    let token_service = service(9);
    let old_token = token_service.issue("example_app", &old_id, "user").unwrap();
    assert!(
        token_service
            .verify(old_token.clone(), CredentialStore::new(directory.path()))
            .await
            .is_ok()
    );
    assert!(
        service(10)
            .verify(old_token.clone(), CredentialStore::new(directory.path()))
            .await
            .is_err()
    );

    let (_, new_id) = issue_pair(directory.path());
    assert!(
        token_service
            .verify(old_token, CredentialStore::new(directory.path()))
            .await
            .is_err()
    );
    let fresh_token = token_service.issue("example_app", &new_id, "user").unwrap();
    assert!(
        token_service
            .verify(fresh_token.clone(), CredentialStore::new(directory.path()))
            .await
            .is_ok()
    );

    std::fs::remove_file(directory.path().join("example_app.pem")).unwrap();
    assert!(
        token_service
            .verify(fresh_token, CredentialStore::new(directory.path()))
            .await
            .is_err()
    );
}

#[test]
fn validates_subject_without_normalizing_accepted_values() {
    assert!(super::valid_subject(" User "));
    assert!(!super::valid_subject(""));
    assert!(!super::valid_subject(" \t "));
    assert!(!super::valid_subject("a\nb"));
    assert!(!super::valid_subject(&"é".repeat(129)));
    assert!(super::valid_subject(&"é".repeat(128)));
}

