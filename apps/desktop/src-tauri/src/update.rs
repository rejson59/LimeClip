//! Auto-update without code signing.
//!
//! GitHub Releases publishes `latest.json` next to the installer:
//!
//! ```json
//! { "version": "0.2.0", "url": "https://.../LimeClip_0.2.0_x64-setup.exe",
//!   "sha256": "<hex>", "notes": "…" }
//! ```
//!
//! The app fetches it over WinHTTP (no extra TLS stack), compares versions,
//! downloads the installer to `%TEMP%`, verifies its SHA-256, then runs it in
//! passive mode with `/UPDATE /R` — the same flags Tauri's NSIS installer
//! expects for an in-place upgrade that restarts the app.

use serde::Deserialize;

/// Refuse installers larger than this (an NSIS build is a few MB).
const MAX_DOWNLOAD_BYTES: u64 = 512 * 1024 * 1024;

/// Where the manifest lives. GitHub redirects `latest` to the newest tag.
pub const UPDATE_MANIFEST_URL: &str =
    "https://github.com/rejson59/LimeClip/releases/latest/download/latest.json";

pub const CURRENT_VERSION: &str = env!("CARGO_PKG_VERSION");

#[derive(Debug, Clone, Deserialize)]
pub struct ReleaseManifest {
    pub version: String,
    pub url: String,
    pub sha256: String,
    #[serde(default)]
    pub notes: String,
}

#[derive(Debug, Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateStatus {
    pub current_version: String,
    pub latest_version: String,
    pub available: bool,
    pub url: Option<String>,
    pub notes: String,
    pub sha256: Option<String>,
    pub error: Option<String>,
}

#[derive(Debug, thiserror::Error)]
pub enum UpdateError {
    #[error("update check is only available on Windows")]
    Unsupported,
    #[error("could not reach the update server: {0}")]
    Network(String),
    #[error("update server returned HTTP {0}")]
    Http(u16),
    #[error("the release manifest is malformed: {0}")]
    Manifest(String),
    #[error("the downloaded installer is larger than expected")]
    TooLarge,
    #[error("checksum mismatch: expected {expected}, got {actual}")]
    Checksum { expected: String, actual: String },
    #[error("could not save the installer: {0}")]
    Io(String),
    #[error("could not start the installer: {0}")]
    Launch(String),
}

fn split_version(v: &str) -> ((u64, u64, u64), Option<String>) {
    let clean = v.trim().trim_start_matches(['v', 'V']);
    // Everything after the first '-' or '+' is pre-release/build metadata.
    let (core, suffix) = match clean.find(['-', '+']) {
        Some(index) => (&clean[..index], Some(clean[index + 1..].to_ascii_lowercase())),
        None => (clean, None),
    };
    let mut parts = core.split('.');
    let mut next = || {
        parts
            .next()
            .and_then(|p| p.parse::<u64>().ok())
            .unwrap_or(0)
    };
    ((next(), next(), next()), suffix)
}

/// Compares dotted numeric versions (`v0.2.0` > `0.1.9`). A pre-release tag
/// (`0.2.0-beta.1`) is always older than the matching plain release.
pub fn is_newer(candidate: &str, current: &str) -> bool {
    let (cand, cand_pre) = split_version(candidate);
    let (cur, cur_pre) = split_version(current);
    if cand != cur {
        return cand > cur;
    }
    match (cand_pre, cur_pre) {
        // Plain release beats the pre-release of the same number.
        (None, Some(_)) => true,
        (Some(_), None) => false,
        // Two pre-releases of the same number: compare labels lexically.
        (Some(a), Some(b)) => a > b,
        (None, None) => false,
    }
}

/// Fetches the manifest and compares it with the running version.
pub fn check(current: &str) -> UpdateStatus {
    match fetch_manifest() {
        Ok(manifest) => {
            let available = is_newer(&manifest.version, current);
            UpdateStatus {
                current_version: current.to_string(),
                latest_version: manifest.version.clone(),
                available,
                url: if available { Some(manifest.url) } else { None },
                notes: manifest.notes,
                sha256: if available { Some(manifest.sha256) } else { None },
                error: None,
            }
        }
        Err(error) => UpdateStatus {
            current_version: current.to_string(),
            latest_version: current.to_string(),
            available: false,
            url: None,
            notes: String::new(),
            sha256: None,
            error: Some(error.to_string()),
        },
    }
}

/// Fetches and parses `latest.json`.
pub fn fetch_manifest() -> Result<ReleaseManifest, UpdateError> {
    let (status, body) = http::get(UPDATE_MANIFEST_URL)?;
    if status != 200 {
        return Err(UpdateError::Http(status));
    }
    let text = String::from_utf8(body).map_err(|e| UpdateError::Manifest(e.to_string()))?;
    serde_json::from_str::<ReleaseManifest>(&text).map_err(|e| UpdateError::Manifest(e.to_string()))
}

/// Downloads the installer into `dest`, verifying its SHA-256 as it streams.
pub fn download_installer(
    url: &str,
    sha256_hex: &str,
    dest: &std::path::Path,
    on_progress: &dyn Fn(u64, u64),
) -> Result<u64, UpdateError> {
    let expected = sha256_hex.trim().to_ascii_lowercase();
    let (bytes, digest) = http::download(url, dest, MAX_DOWNLOAD_BYTES, on_progress)?;
    let actual = hex(&digest);
    if !expected.is_empty() && actual != expected {
        let _ = std::fs::remove_file(dest);
        return Err(UpdateError::Checksum { expected, actual });
    }
    Ok(bytes)
}

/// Lowercase hex encoding of a digest.
pub fn hex(bytes: &[u8]) -> String {
    let mut out = String::with_capacity(bytes.len() * 2);
    for b in bytes {
        use std::fmt::Write as _;
        let _ = write!(out, "{b:02x}");
    }
    out
}

/// Path the installer is downloaded to.
pub fn installer_path(version: &str) -> std::path::PathBuf {
    let mut safe_version = String::new();
    for ch in version.chars() {
        if ch.is_ascii_alphanumeric() || ch == '-' {
            safe_version.push(ch);
        } else if ch == '.' && !safe_version.ends_with('.') && !safe_version.is_empty() {
            safe_version.push('.');
        }
    }
    let safe_version = safe_version.trim_matches('.').to_string();
    std::env::temp_dir().join(format!("LimeClip-{safe_version}-setup.exe"))
}

/// Runs the downloaded NSIS installer in passive update mode and exits the app.
pub fn run_installer_and_exit(installer: &std::path::Path) -> Result<(), UpdateError> {
    if !installer.exists() {
        return Err(UpdateError::Io(format!(
            "installer not found at {}",
            installer.display()
        )));
    }
    http::launch_installer(installer)?;
    std::process::exit(0);
}

#[cfg(windows)]
mod http {
    use super::UpdateError;
    use sha2::{Digest, Sha256};
    use std::ffi::c_void;
    use std::io::Write;
    use std::path::Path;
    use std::ptr;
    use windows_sys::Win32::Networking::WinHttp::{
        WinHttpCloseHandle, WinHttpConnect, WinHttpOpen, WinHttpOpenRequest, WinHttpQueryHeaders,
        WinHttpReadData, WinHttpReceiveResponse, WinHttpSendRequest, WinHttpSetOption,
        WinHttpSetTimeouts, INTERNET_DEFAULT_HTTPS_PORT, WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY,
        WINHTTP_FLAG_SECURE, WINHTTP_OPTION_REDIRECT_POLICY, WINHTTP_OPTION_REDIRECT_POLICY_ALWAYS,
        WINHTTP_QUERY_FLAG_NUMBER, WINHTTP_QUERY_STATUS_CODE,
    };
    use windows_sys::Win32::UI::Shell::ShellExecuteW;
    use windows_sys::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

    fn wide(value: &str) -> Vec<u16> {
        value.encode_utf16().chain(std::iter::once(0)).collect()
    }

    struct Handle(*mut c_void);

    impl Handle {
        fn new(raw: *mut c_void) -> Result<Self, UpdateError> {
            if raw.is_null() {
                Err(UpdateError::Network("WinHTTP returned a null handle".into()))
            } else {
                Ok(Self(raw))
            }
        }

        fn raw(&self) -> *mut c_void {
            self.0
        }
    }

    impl Drop for Handle {
        fn drop(&mut self) {
            unsafe {
                WinHttpCloseHandle(self.0);
            }
        }
    }

    struct Session {
        handle: Handle,
    }

    impl Session {
        fn open() -> Result<Self, UpdateError> {
            unsafe {
                let agent = wide(&format!("LimeClip/{}", crate::update::CURRENT_VERSION));
                let raw = WinHttpOpen(
                    agent.as_ptr(),
                    WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY,
                    ptr::null(),
                    ptr::null(),
                    0,
                );
                let handle = Handle::new(raw)?;
                WinHttpSetTimeouts(handle.raw(), 15_000, 15_000, 15_000, 30_000);
                // Follow GitHub's "latest" -> tag redirect, including https hops.
                let policy: u32 = WINHTTP_OPTION_REDIRECT_POLICY_ALWAYS;
                WinHttpSetOption(
                    handle.raw(),
                    WINHTTP_OPTION_REDIRECT_POLICY,
                    &policy as *const u32 as *const c_void,
                    std::mem::size_of::<u32>() as u32,
                );
                Ok(Self { handle })
            }
        }
    }

    struct Response {
        request: Handle,
        /// Kept alive for the lifetime of the request handle.
        _connection: Handle,
        status: u16,
    }

    fn split_https(url: &str) -> Result<(&str, &str), UpdateError> {
        let rest = url
            .strip_prefix("https://")
            .ok_or_else(|| UpdateError::Network(format!("update url must be https: {url}")))?;
        match rest.find('/') {
            Some(index) => Ok((&rest[..index], &rest[index..])),
            None => Ok((rest, "/")),
        }
    }

    fn open_get(session: &Session, url: &str) -> Result<Response, UpdateError> {
        let (host, path) = split_https(url)?;
        unsafe {
            let host_w = wide(host);
            let connection = Handle::new(WinHttpConnect(
                session.handle.raw(),
                host_w.as_ptr(),
                INTERNET_DEFAULT_HTTPS_PORT,
                0,
            ))?;

            let path_w = wide(path);
            let get_w = wide("GET");
            let request = Handle::new(WinHttpOpenRequest(
                connection.raw(),
                get_w.as_ptr(),
                path_w.as_ptr(),
                ptr::null(),
                ptr::null(),
                ptr::null(),
                WINHTTP_FLAG_SECURE,
            ))?;

            if WinHttpSendRequest(request.raw(), ptr::null(), 0, ptr::null(), 0, 0, 0) == 0 {
                return Err(UpdateError::Network("WinHttpSendRequest failed".into()));
            }
            if WinHttpReceiveResponse(request.raw(), ptr::null_mut()) == 0 {
                return Err(UpdateError::Network("WinHttpReceiveResponse failed".into()));
            }

            let mut status: u32 = 0;
            let mut len = std::mem::size_of::<u32>() as u32;
            WinHttpQueryHeaders(
                request.raw(),
                WINHTTP_QUERY_STATUS_CODE | WINHTTP_QUERY_FLAG_NUMBER,
                ptr::null(),
                &mut status as *mut u32 as *mut c_void,
                &mut len,
                ptr::null_mut(),
            );

            Ok(Response {
                request,
                _connection: connection,
                status: status as u16,
            })
        }
    }

    pub fn get(url: &str) -> Result<(u16, Vec<u8>), UpdateError> {
        let session = Session::open()?;
        let response = open_get(&session, url)?;
        if response.status != 200 {
            return Ok((response.status, Vec::new()));
        }
        let mut body = Vec::new();
        let mut chunk = vec![0u8; 16 * 1024];
        loop {
            let mut read: u32 = 0;
            let ok = unsafe {
                WinHttpReadData(
                    response.request.raw(),
                    chunk.as_mut_ptr() as *mut c_void,
                    chunk.len() as u32,
                    &mut read,
                )
            };
            if ok == 0 {
                return Err(UpdateError::Network("WinHttpReadData failed".into()));
            }
            if read == 0 {
                break;
            }
            body.extend_from_slice(&chunk[..read as usize]);
            if body.len() as u64 > super::MAX_DOWNLOAD_BYTES {
                return Err(UpdateError::TooLarge);
            }
        }
        Ok((response.status, body))
    }

    pub fn download(
        url: &str,
        dest: &Path,
        max_bytes: u64,
        on_progress: &dyn Fn(u64, u64),
    ) -> Result<(u64, [u8; 32]), UpdateError> {
        let session = Session::open()?;
        let response = open_get(&session, url)?;
        if response.status != 200 {
            return Err(UpdateError::Http(response.status));
        }

        let mut file = std::fs::File::create(dest).map_err(|e| UpdateError::Io(e.to_string()))?;
        let mut hasher = Sha256::new();
        let mut chunk = vec![0u8; 64 * 1024];
        let mut total: u64 = 0;

        loop {
            let mut read: u32 = 0;
            let ok = unsafe {
                WinHttpReadData(
                    response.request.raw(),
                    chunk.as_mut_ptr() as *mut c_void,
                    chunk.len() as u32,
                    &mut read,
                )
            };
            if ok == 0 {
                return Err(UpdateError::Network("WinHttpReadData failed".into()));
            }
            if read == 0 {
                break;
            }
            total += u64::from(read);
            if total > max_bytes {
                return Err(UpdateError::TooLarge);
            }
            hasher.update(&chunk[..read as usize]);
            file.write_all(&chunk[..read as usize])
                .map_err(|e| UpdateError::Io(e.to_string()))?;
            on_progress(total, 0);
        }

        file.flush().map_err(|e| UpdateError::Io(e.to_string()))?;
        let digest: [u8; 32] = hasher.finalize().into();
        Ok((total, digest))
    }

    pub fn launch_installer(installer: &Path) -> Result<(), UpdateError> {
        let operation = wide("open");
        let file = wide(&installer.to_string_lossy());
        // NSIS flags understood by Tauri's installer template:
        //   /P  passive (progress bar, no questions)
        //   /UPDATE  in-place upgrade, skip shortcut/page prompts
        //   /R  restart the app when done
        let parameters = wide("/P /UPDATE /R");
        unsafe {
            let result = ShellExecuteW(
                ptr::null_mut(),
                operation.as_ptr(),
                file.as_ptr(),
                parameters.as_ptr(),
                ptr::null(),
                SW_SHOWNORMAL,
            );
            if (result as isize) <= 32 {
                return Err(UpdateError::Launch(format!(
                    "ShellExecuteW returned {}",
                    result as isize
                )));
            }
        }
        Ok(())
    }
}

#[cfg(not(windows))]
mod http {
    use super::UpdateError;
    use std::path::Path;

    pub fn get(_url: &str) -> Result<(u16, Vec<u8>), UpdateError> {
        Err(UpdateError::Unsupported)
    }

    pub fn download(
        _url: &str,
        _dest: &Path,
        _max_bytes: u64,
        _on_progress: &dyn Fn(u64, u64),
    ) -> Result<(u64, [u8; 32]), UpdateError> {
        Err(UpdateError::Unsupported)
    }

    pub fn launch_installer(_installer: &Path) -> Result<(), UpdateError> {
        Err(UpdateError::Unsupported)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn newer_versions_are_detected() {
        assert!(is_newer("0.2.0", "0.1.0"));
        assert!(is_newer("v0.10.0", "0.9.9"));
        assert!(is_newer("1.0.0", "0.99.99"));
        assert!(!is_newer("0.1.0", "0.1.0"));
        assert!(!is_newer("0.1.0", "0.2.0"));
        assert!(!is_newer("v0.1.0", "0.1.0"));
    }

    #[test]
    fn prerelease_tags_never_beat_the_release() {
        assert!(!is_newer("0.2.0-beta.1", "0.2.0"));
        assert!(is_newer("0.2.0", "0.2.0-beta.1"));
    }

    #[test]
    fn hex_is_lowercase_and_padded() {
        assert_eq!(hex(&[0x00, 0x0f, 0xff]), "000fff");
    }

    #[test]
    fn manifest_parses_from_json() {
        let json = r#"{"version":"0.2.0","url":"https://example.test/setup.exe","sha256":"abc","notes":"hello"}"#;
        let manifest: ReleaseManifest = serde_json::from_str(json).unwrap();
        assert_eq!(manifest.version, "0.2.0");
        assert_eq!(manifest.notes, "hello");
    }

    #[test]
    fn manifest_notes_are_optional() {
        let json = r#"{"version":"0.2.0","url":"https://example.test/setup.exe","sha256":"abc"}"#;
        let manifest: ReleaseManifest = serde_json::from_str(json).unwrap();
        assert!(manifest.notes.is_empty());
    }

    #[test]
    fn installer_path_is_sanitised() {
        let path = installer_path("0.2.0");
        let name = path.file_name().unwrap().to_string_lossy().to_string();
        assert_eq!(name, "LimeClip-0.2.0-setup.exe");

        let path = installer_path("../evil/x");
        let name = path.file_name().unwrap().to_string_lossy().to_string();
        assert!(!name.contains('/') && !name.contains(".."), "{name}");
    }
}
