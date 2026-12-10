mod claims;
mod service;

#[cfg(test)]
mod tests;

pub(crate) use service::{ClientTokenService, TOKEN_LIFETIME_SECONDS};

// The verifier is ready for Feature 3's authenticated Socket.IO connection path.
#[allow(dead_code)]
pub(crate) struct VerifiedClientToken {
    pub app_id: String,
    pub subject: String,
    pub expires_at: u64,
}

pub(crate) fn valid_subject(subject: &str) -> bool {
    !subject.is_empty()
        && subject.len() <= 256
        && !subject.trim().is_empty()
        && !subject.chars().any(char::is_control)
}

#[allow(dead_code)] // Used by the Feature 3 token verifier.
pub(crate) fn is_expired(expires_at: u64, now: u64) -> bool {
    expires_at <= now
}
