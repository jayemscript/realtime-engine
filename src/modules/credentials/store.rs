use base64::{
    Engine as _,
    engine::general_purpose::{STANDARD, URL_SAFE_NO_PAD},
};
use sha2::{Digest, Sha256};
use std::{
    fs,
    io::Write,
    path::{Path, PathBuf},
};
use subtle::ConstantTimeEq;
use tempfile::NamedTempFile;

#[derive(Clone)]
pub(crate) struct CredentialStore {
    key_directory: PathBuf,
}

impl CredentialStore {
    pub(crate) fn new(key_directory: impl Into<PathBuf>) -> Self {
        Self { key_directory: key_directory.into() }
    }

    pub(crate) fn issue(&self, app_id: &str) -> Result<String, Box<dyn std::error::Error>> {
        issue(app_id, self.key_directory.clone())
    }

    pub(crate) fn verify_id(&self, app_id: &str, credential: &str) -> Result<Option<String>, ()> {
        verify_id(app_id, credential, &self.key_directory)
    }

    pub(crate) fn current_id(&self, app_id: &str) -> Result<Option<String>, ()> {
        current_credential_id(app_id, &self.key_directory)
    }
}

const PEM_BEGIN: &str = "-----BEGIN REALTIME APP CREDENTIAL-----";
const PEM_END: &str = "-----END REALTIME APP CREDENTIAL-----";

pub(crate) fn valid_app_id(app_id: &str) -> bool {
    if app_id.is_empty() || app_id.len() > 64 || !app_id.is_ascii() {
        return false;
    }
    let mut chars = app_id.chars();
    let Some(first) = chars.next() else {
        return false;
    };
    if !first.is_ascii_lowercase() && !first.is_ascii_digit() {
        return false;
    }
    if !chars.all(|character| {
        character.is_ascii_lowercase()
            || character.is_ascii_digit()
            || character == '_'
            || character == '-'
    }) {
        return false;
    }

    let stem = app_id
        .split('.')
        .next()
        .unwrap_or(app_id)
        .to_ascii_uppercase();
    let device_name = stem.split_whitespace().next().unwrap_or(&stem);
    !matches!(
        device_name,
        "CON" | "PRN" | "AUX" | "NUL" | "CONIN$" | "CONOUT$"
    ) && !(device_name.len() == 4
        && (device_name.starts_with("COM") || device_name.starts_with("LPT"))
        && matches!(device_name.as_bytes()[3], b'1'..=b'9' | 0xB9 | 0xB2 | 0xB3))
}

pub fn issue(app_id: &str, key_directory: PathBuf) -> Result<String, Box<dyn std::error::Error>> {
    if !valid_app_id(app_id) {
        return Err("invalid app name".into());
    }
    fs::create_dir_all(&key_directory)?;

    let mut id_bytes = [0u8; 16];
    let mut secret_bytes = [0u8; 32];
    getrandom::fill(&mut id_bytes)?;
    getrandom::fill(&mut secret_bytes)?;

    let id = encode_hex(&id_bytes);
    let secret = URL_SAFE_NO_PAD.encode(secret_bytes);
    let digest = Sha256::digest(secret.as_bytes());
    let record = encode_record(&id, &digest);
    replace_record(&key_directory, app_id, &record)?;
    Ok(format!("{id}.{secret}"))
}

#[cfg(test)]
fn verify(app_id: &str, credential: &str, key_directory: &Path) -> Result<bool, ()> {
    Ok(verify_id(app_id, credential, key_directory)?.is_some())
}

pub fn verify_id(
    app_id: &str,
    credential: &str,
    key_directory: &Path,
) -> Result<Option<String>, ()> {
    if !valid_app_id(app_id) {
        return Ok(None);
    }
    let (credential_id, secret) = match credential.split_once('.') {
        Some(parts) if !parts.0.is_empty() && !parts.1.is_empty() && !parts.1.contains('.') => {
            parts
        }
        _ => return Ok(None),
    };
    let Some((stored_id, stored_digest)) = read_record(app_id, key_directory)? else {
        return Ok(None);
    };
    let presented_digest = Sha256::digest(secret.as_bytes());
    let id_matches = stored_id.as_bytes().ct_eq(credential_id.as_bytes());
    let digest_matches = stored_digest.as_slice().ct_eq(presented_digest.as_slice());
    if bool::from(id_matches & digest_matches) {
        Ok(Some(stored_id))
    } else {
        Ok(None)
    }
}

#[allow(dead_code)] // Used to invalidate client tokens after credential rotation.
pub(crate) fn current_credential_id(
    app_id: &str,
    key_directory: &Path,
) -> Result<Option<String>, ()> {
    if !valid_app_id(app_id) {
        return Ok(None);
    }
    Ok(read_record(app_id, key_directory)?.map(|record| record.0))
}

fn read_record(app_id: &str, key_directory: &Path) -> Result<Option<(String, Vec<u8>)>, ()> {
    let path = key_directory.join(format!("{app_id}.pem"));
    let content = match fs::read_to_string(path) {
        Ok(content) => content,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(None),
        Err(_) => return Err(()),
    };
    decode_record(&content).map(Some).ok_or(())
}

fn replace_record(
    directory: &Path,
    app_id: &str,
    record: &str,
) -> Result<(), Box<dyn std::error::Error>> {
    let mut temporary = NamedTempFile::new_in(directory)?;
    temporary.write_all(record.as_bytes())?;
    temporary.as_file().sync_all()?;
    let target = directory.join(format!("{app_id}.pem"));
    temporary.persist(target)?;
    Ok(())
}

fn encode_record(id: &str, digest: &[u8]) -> String {
    let payload = STANDARD.encode(format!("{id}\n{}", STANDARD.encode(digest)));
    format!("{PEM_BEGIN}\n{payload}\n{PEM_END}\n")
}

fn decode_record(content: &str) -> Option<(String, Vec<u8>)> {
    let mut lines = content.lines();
    if lines.next()? != PEM_BEGIN {
        return None;
    }
    let payload = STANDARD.decode(lines.next()?).ok()?;
    if lines.next()? != PEM_END || lines.next().is_some() {
        return None;
    }
    let payload = String::from_utf8(payload).ok()?;
    let (id, digest) = payload.split_once('\n')?;
    if id.len() != 32
        || !id
            .bytes()
            .all(|byte| byte.is_ascii_hexdigit() && !byte.is_ascii_uppercase())
    {
        return None;
    }
    let digest = STANDARD.decode(digest).ok()?;
    (digest.len() == 32).then(|| (id.to_owned(), digest))
}

fn encode_hex(bytes: &[u8]) -> String {
    const HEX: &[u8; 16] = b"0123456789abcdef";
    let mut encoded = String::with_capacity(bytes.len() * 2);
    for byte in bytes {
        encoded.push(HEX[(byte >> 4) as usize] as char);
        encoded.push(HEX[(byte & 0x0f) as usize] as char);
    }
    encoded
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_slugs_and_windows_device_names() {
        assert!(valid_app_id("example_app-1"));
        assert!(!valid_app_id(""));
        assert!(!valid_app_id("../other"));
        assert!(!valid_app_id("Upper"));
        assert!(!valid_app_id("con"));
        assert!(!valid_app_id("com1"));
        assert!(!valid_app_id(&"a".repeat(65)));
    }

    #[test]
    fn issues_verifiable_rotatable_app_credentials() {
        let directory = tempfile::tempdir().unwrap();
        let first = issue("example_app", directory.path().to_path_buf()).unwrap();
        assert!(verify("example_app", &first, directory.path()).unwrap());
        let first_id = first.split('.').next().unwrap();
        assert_eq!(
            verify_id("example_app", &first, directory.path())
                .unwrap()
                .as_deref(),
            Some(first_id)
        );
        assert!(!verify("other_app", &first, directory.path()).unwrap());
        assert!(!verify("example_app", "invalid", directory.path()).unwrap());

        let second = issue("example_app", directory.path().to_path_buf()).unwrap();
        assert_ne!(first, second);
        assert!(!verify("example_app", &first, directory.path()).unwrap());
        assert!(verify("example_app", &second, directory.path()).unwrap());
    }

    #[test]
    fn rejects_corrupt_records() {
        let directory = tempfile::tempdir().unwrap();
        fs::write(directory.path().join("example_app.pem"), "broken").unwrap();
        assert!(verify("example_app", "id.secret", directory.path()).is_err());
    }
}
