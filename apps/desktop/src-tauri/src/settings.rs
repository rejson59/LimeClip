//! Capture settings contract shared with the UI (`packages/shared/capture.ts`).
//!
//! Every limit is validated BEFORE the core allocates buffers or starts an
//! encoder. Values are plain data so the IPC boundary stays flat.

use serde::{Deserialize, Serialize};

pub const BUFFER_SECONDS_MIN: u32 = 15;
pub const BUFFER_SECONDS_MAX: u32 = 600;
pub const BUFFER_SECONDS_DEFAULT: u32 = 30;

pub const CLIP_SECONDS_MIN: u32 = 5;
pub const CLIP_SECONDS_MAX: u32 = 600;
pub const CLIP_SECONDS_DEFAULT: u32 = 30;

pub const FPS_MIN: u32 = 30;
pub const FPS_MAX: u32 = 144;
pub const FPS_DEFAULT: u32 = 60;

pub const BITRATE_KBPS_MIN: u32 = 2_000;
pub const BITRATE_KBPS_MAX: u32 = 120_000;
pub const BITRATE_KBPS_DEFAULT: u32 = 30_000;

/// Maximum size of a clip file that may be uploaded (bytes): 2 GiB.
pub const CLIP_UPLOAD_MAX_BYTES: u64 = 2 * 1024 * 1024 * 1024;
/// Maximum length of an uploaded clip (seconds): 10 minutes.
pub const CLIP_UPLOAD_MAX_SECONDS: u32 = 600;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum CaptureSourceKind {
    Monitor,
    Window,
    Game,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CaptureSource {
    pub kind: CaptureSourceKind,
    pub id: String,
    pub label: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum VideoEncoderKind {
    #[serde(rename = "nvenc")]
    Nvenc,
    #[serde(rename = "amf")]
    Amf,
    #[serde(rename = "quicksync")]
    QuickSync,
    #[serde(rename = "cpu-x264")]
    CpuX264,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum VideoCodec {
    H264,
    Hevc,
    Av1,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum AudioTrackKind {
    Game,
    Microphone,
    VoiceChat,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum BufferStorage {
    Ram,
    Disk,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CaptureSettings {
    pub source: CaptureSource,
    pub buffer_seconds: u32,
    pub clip_seconds: u32,
    pub fps: u32,
    pub bitrate_kbps: u32,
    pub encoder: VideoEncoderKind,
    pub codec: VideoCodec,
    pub audio_tracks: Vec<AudioTrackKind>,
    pub buffer_storage: BufferStorage,
    pub always_record: bool,
}

impl CaptureSettings {
    /// Sensible defaults for a fresh install (matches `defaultCaptureSettings` in TS).
    pub fn defaults(source: CaptureSource) -> Self {
        Self {
            source,
            buffer_seconds: BUFFER_SECONDS_DEFAULT,
            clip_seconds: CLIP_SECONDS_DEFAULT,
            fps: FPS_DEFAULT,
            bitrate_kbps: BITRATE_KBPS_DEFAULT,
            encoder: VideoEncoderKind::Nvenc,
            codec: VideoCodec::H264,
            audio_tracks: vec![AudioTrackKind::Game, AudioTrackKind::Microphone],
            buffer_storage: BufferStorage::Ram,
            always_record: true,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct SettingsValidation {
    pub ok: bool,
    pub errors: Vec<String>,
}

fn in_range(value: u32, min: u32, max: u32) -> bool {
    value >= min && value <= max
}

/// Validates capture settings against the hard limits. No allocation.
pub fn validate(settings: &CaptureSettings) -> SettingsValidation {
    let mut errors = Vec::new();

    if settings.source.id.is_empty() {
        errors.push("source: missing capture source".to_string());
    }
    if !in_range(settings.buffer_seconds, BUFFER_SECONDS_MIN, BUFFER_SECONDS_MAX) {
        errors.push(format!(
            "bufferSeconds: must be {BUFFER_SECONDS_MIN}-{BUFFER_SECONDS_MAX}"
        ));
    }
    if !in_range(settings.clip_seconds, CLIP_SECONDS_MIN, CLIP_SECONDS_MAX) {
        errors.push(format!(
            "clipSeconds: must be {CLIP_SECONDS_MIN}-{CLIP_SECONDS_MAX}"
        ));
    }
    if settings.clip_seconds > settings.buffer_seconds {
        errors.push("clipSeconds: cannot exceed bufferSeconds".to_string());
    }
    if !in_range(settings.fps, FPS_MIN, FPS_MAX) {
        errors.push(format!("fps: must be an integer {FPS_MIN}-{FPS_MAX}"));
    }
    if !in_range(settings.bitrate_kbps, BITRATE_KBPS_MIN, BITRATE_KBPS_MAX) {
        errors.push(format!(
            "bitrateKbps: must be an integer {BITRATE_KBPS_MIN}-{BITRATE_KBPS_MAX}"
        ));
    }
    if settings.audio_tracks.len() > 3 {
        errors.push("audioTracks: at most 3 tracks".to_string());
    }

    SettingsValidation {
        ok: errors.is_empty(),
        errors,
    }
}

/// Hard cap for a clip file produced by the core, checked before writing.
pub fn clip_exceeds_limits(size_bytes: u64, duration_seconds: u32) -> bool {
    size_bytes > CLIP_UPLOAD_MAX_BYTES || duration_seconds > CLIP_UPLOAD_MAX_SECONDS
}

#[cfg(test)]
mod tests {
    use super::*;

    fn source() -> CaptureSource {
        CaptureSource {
            kind: CaptureSourceKind::Monitor,
            id: "primary".into(),
            label: "Monitor główny".into(),
        }
    }

    #[test]
    fn defaults_pass_validation() {
        let settings = CaptureSettings::defaults(source());
        assert!(settings.always_record);
        let result = validate(&settings);
        assert!(result.ok, "errors: {:?}", result.errors);
    }

    #[test]
    fn buffer_and_clip_bounds_are_enforced() {
        let mut settings = CaptureSettings::defaults(source());
        settings.buffer_seconds = 5;
        assert!(!validate(&settings).ok);

        settings.buffer_seconds = 601;
        assert!(!validate(&settings).ok);

        settings.buffer_seconds = 30;
        settings.clip_seconds = 45;
        let result = validate(&settings);
        assert!(!result.ok);
        assert!(result.errors.iter().any(|e| e.starts_with("clipSeconds:")));
    }

    #[test]
    fn fps_and_bitrate_are_bounded() {
        let mut settings = CaptureSettings::defaults(source());
        settings.fps = 29;
        assert!(!validate(&settings).ok);

        settings.fps = 60;
        settings.bitrate_kbps = 1_500;
        assert!(!validate(&settings).ok);
    }

    #[test]
    fn missing_source_is_rejected() {
        let mut settings = CaptureSettings::defaults(source());
        settings.source.id.clear();
        assert!(!validate(&settings).ok);
    }

    #[test]
    fn upload_limits_are_hard_caps() {
        assert!(!clip_exceeds_limits(1_000, 30));
        assert!(clip_exceeds_limits(CLIP_UPLOAD_MAX_BYTES + 1, 30));
        assert!(clip_exceeds_limits(1_000, CLIP_UPLOAD_MAX_SECONDS + 1));
    }

    #[test]
    fn settings_roundtrip_as_flat_camel_case_json() {
        let settings = CaptureSettings::defaults(source());
        let json = serde_json::to_string(&settings).unwrap();
        assert!(json.contains("\"bufferSeconds\":30"));
        assert!(json.contains("\"alwaysRecord\":true"));
        let back: CaptureSettings = serde_json::from_str(&json).unwrap();
        assert_eq!(back, settings);
    }
}
