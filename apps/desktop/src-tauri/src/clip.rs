//! Clip evidence contract: what was recorded, when, how, and why.
//!
//! Field names are named after the values they carry (source, encoder, trigger)
//! so the record is self-describing in the library, the DB and the share page.

use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::settings::{
    AudioTrackKind, CaptureSource, VideoCodec, VideoEncoderKind,
};

pub const CLIP_SCHEMA_VERSION: u8 = 1;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ClipVisibility {
    Private,
    Unlisted,
    Public,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum HighlightConfidence {
    Observed,
    Inferred,
    Uncertain,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ClipTrigger {
    /// What caused the clip to be saved: hotkey, auto-event, voice, bookmark, manual.
    pub kind: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub event: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub confidence: Option<HighlightConfidence>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ClipEvidence {
    pub schema_version: u8,
    pub id: String,
    pub created_at: DateTime<Utc>,
    pub duration_ms: u64,
    pub source: CaptureSource,
    pub encoder: VideoEncoderKind,
    pub codec: VideoCodec,
    pub width: u32,
    pub height: u32,
    pub fps: u32,
    pub bitrate_kbps: u32,
    pub audio_tracks: Vec<AudioTrackKind>,
    pub trigger: ClipTrigger,
    pub size_bytes: u64,
}

impl ClipEvidence {
    /// Builds a new evidence record with a fresh UUID and current timestamp.
    #[allow(clippy::too_many_arguments)]
    pub fn new(
        source: CaptureSource,
        encoder: VideoEncoderKind,
        codec: VideoCodec,
        width: u32,
        height: u32,
        fps: u32,
        bitrate_kbps: u32,
        audio_tracks: Vec<AudioTrackKind>,
        trigger: ClipTrigger,
        duration_ms: u64,
        size_bytes: u64,
    ) -> Self {
        Self {
            schema_version: CLIP_SCHEMA_VERSION,
            id: Uuid::new_v4().to_string(),
            created_at: Utc::now(),
            duration_ms,
            source,
            encoder,
            codec,
            width,
            height,
            fps,
            bitrate_kbps,
            audio_tracks,
            trigger,
            size_bytes,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::settings::CaptureSourceKind;

    fn evidence() -> ClipEvidence {
        ClipEvidence::new(
            CaptureSource {
                kind: CaptureSourceKind::Game,
                id: "valorant.exe".into(),
                label: "Valorant".into(),
            },
            VideoEncoderKind::Nvenc,
            VideoCodec::H264,
            1920,
            1080,
            60,
            30_000,
            vec![AudioTrackKind::Game, AudioTrackKind::Microphone],
            ClipTrigger {
                kind: "hotkey".into(),
                event: None,
                confidence: None,
            },
            30_000,
            12_345_678,
        )
    }

    #[test]
    fn evidence_uses_schema_version_one() {
        assert_eq!(evidence().schema_version, 1);
    }

    #[test]
    fn evidence_has_unique_ids() {
        assert_ne!(evidence().id, evidence().id);
    }

    #[test]
    fn evidence_roundtrips_as_flat_camel_case_json() {
        let record = evidence();
        let json = serde_json::to_string(&record).unwrap();
        assert!(json.contains("\"schemaVersion\":1"));
        assert!(json.contains("\"durationMs\":30000"));
        assert!(json.contains("\"encoder\":\"nvenc\""));
        let back: ClipEvidence = serde_json::from_str(&json).unwrap();
        assert_eq!(back, record);
    }

    #[test]
    fn auto_event_trigger_carries_confidence() {
        let record = ClipEvidence::new(
            evidence().source,
            VideoEncoderKind::Amf,
            VideoCodec::H264,
            2560,
            1440,
            120,
            50_000,
            vec![AudioTrackKind::Game],
            ClipTrigger {
                kind: "auto-event".into(),
                event: Some("kill".into()),
                confidence: Some(HighlightConfidence::Observed),
            },
            15_000,
            8_000_000,
        );
        let json = serde_json::to_string(&record).unwrap();
        assert!(json.contains("\"kind\":\"auto-event\""));
        assert!(json.contains("\"confidence\":\"observed\""));
    }
}
