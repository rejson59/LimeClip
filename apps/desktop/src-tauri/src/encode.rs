//! Video encoding (OpenH264) and MP4 muxing.
//!
//! The pipeline is deliberately boring:
//!   GDI frame (BGRA) -> YUV420 -> H.264 Annex-B NALs -> length-prefixed
//!   samples -> `mp4::Mp4Writer` (avc1, 4-byte NAL length).
//!
//! On top of that sits a rolling [`ClipBuffer`] that keeps every encoded
//! access unit for the last `buffer_seconds` so a hotkey press can write a
//! clip from the past without re-encoding anything.

use std::collections::VecDeque;
use std::fs::File;
use std::io::{BufWriter, Cursor, Write};
use std::path::Path;
use std::time::{Duration, Instant};

use mp4::{AvcConfig, Bytes, Mp4Config, Mp4Sample, Mp4Writer, TrackConfig};
use openh264::encoder::{
    BitRate, Complexity, Encoder, EncoderConfig, FrameRate, FrameType, IntraFramePeriod, Level,
    Profile, RateControlMode, SpsPpsStrategy, UsageType, VuiConfig,
};
use openh264::formats::{BgraSliceU8, YUVBuffer};
use openh264::{OpenH264API, Timestamp};

use crate::capture::Frame;
use crate::settings::{BUFFER_MAX_BYTES, CAPTURE_MAX_HEIGHT, CAPTURE_MAX_WIDTH};

/// How many seconds of video one GOP (one keyframe interval) should cover.
const GOP_SECONDS: u32 = 2;

#[derive(Debug, thiserror::Error)]
pub enum EncodeError {
    #[error("h264 encoder failed: {0}")]
    Encoder(String),
    #[error("mp4 muxer failed: {0}")]
    Mux(String),
    #[error("io: {0}")]
    Io(#[from] std::io::Error),
    #[error("not enough frames buffered to write a clip")]
    NotEnoughFrames,
    #[error("frame dimensions must be even and match the encoder")]
    BadDimensions,
    #[error("encoder has not produced SPS/PPS yet")]
    MissingParameterSets,
}

/// One encoded access unit, already in MP4 length-prefixed form.
#[derive(Debug, Clone)]
pub struct EncodedSample {
    /// Presentation time relative to buffer start, in milliseconds.
    pub start_ms: u64,
    pub duration_ms: u32,
    pub is_sync: bool,
    pub bytes: Vec<u8>,
}

/// Wraps a single openh264 encoder instance sized to one resolution.
pub struct VideoEncoder {
    encoder: Encoder,
    width: usize,
    height: usize,
    frame_duration_ms: u32,
    next_pts_ms: u64,
    sps: Option<Vec<u8>>,
    pps: Option<Vec<u8>>,
    /// Reused YUV scratch buffer (one allocation per encoder lifetime).
    yuv: YUVBuffer,
}

impl VideoEncoder {
    /// Creates an encoder tuned for real-time screen content.
    pub fn new(width: u32, height: u32, fps: u32, bitrate_kbps: u32) -> Result<Self, EncodeError> {
        let width = (width as usize) & !1;
        let height = (height as usize) & !1;
        if width == 0
            || height == 0
            || width > CAPTURE_MAX_WIDTH as usize
            || height > CAPTURE_MAX_HEIGHT as usize
        {
            return Err(EncodeError::BadDimensions);
        }
        let fps = fps.max(1);
        let gop = (fps * GOP_SECONDS).max(1);
        let config = EncoderConfig::new()
            .bitrate(BitRate::from_bps(bitrate_kbps.saturating_mul(1000)))
            .max_frame_rate(FrameRate::from_hz(fps as f32))
            .usage_type(UsageType::ScreenContentRealTime)
            .rate_control_mode(RateControlMode::Bitrate)
            .sps_pps_strategy(SpsPpsStrategy::ConstantId)
            .profile(Profile::High)
            .level(Level::Level_4_2)
            .complexity(Complexity::Low)
            .intra_frame_period(IntraFramePeriod::from_num_frames(gop))
            .num_threads(2)
            .skip_frames(true)
            .vui(VuiConfig::bt709());

        let encoder = Encoder::with_api_config(OpenH264API::from_source(), config)
            .map_err(|e| EncodeError::Encoder(e.to_string()))?;

        Ok(Self {
            encoder,
            width,
            height,
            frame_duration_ms: ((1000.0 / fps as f64).round() as u32).max(1),
            next_pts_ms: 0,
            sps: None,
            pps: None,
            yuv: YUVBuffer::new(width, height),
        })
    }

    #[cfg(test)]
    pub fn width(&self) -> usize {
        self.width
    }

    #[cfg(test)]
    pub fn height(&self) -> usize {
        self.height
    }

    #[cfg(test)]
    pub fn frame_duration_ms(&self) -> u32 {
        self.frame_duration_ms
    }

    /// SPS/PPS captured from the encoder's parameter-set layer, once seen.
    pub fn parameter_sets(&self) -> Option<(&[u8], &[u8])> {
        match (&self.sps, &self.pps) {
            (Some(sps), Some(pps)) => Some((sps.as_slice(), pps.as_slice())),
            _ => None,
        }
    }

    /// Encodes one BGRA frame and returns its MP4-ready sample.
    ///
    /// The BGRA -> YUV conversion writes into a buffer owned by the encoder,
    /// so a steady 30 fps recording does not allocate per frame.
    pub fn encode(&mut self, frame: &Frame) -> Result<EncodedSample, EncodeError> {
        if frame.width != self.width || frame.height != self.height {
            return Err(EncodeError::BadDimensions);
        }
        let source = BgraSliceU8::new(&frame.bgra, (self.width, self.height));
        self.yuv.read_bgra8(source);
        self.encode_yuv()
    }

    fn encode_yuv(&mut self) -> Result<EncodedSample, EncodeError> {
        let pts = Timestamp::from_millis(self.next_pts_ms);
        let bitstream = self
            .encoder
            .encode_at(&self.yuv, pts)
            .map_err(|e| EncodeError::Encoder(e.to_string()))?;

        let is_sync = matches!(bitstream.frame_type(), FrameType::IDR | FrameType::I);

        let mut payload = Vec::new();
        for layer_idx in 0..bitstream.num_layers() {
            let Some(layer) = bitstream.layer(layer_idx) else {
                continue;
            };
            for nal_idx in 0..layer.nal_count() {
                let Some(raw) = layer.nal_unit(nal_idx) else {
                    continue;
                };
                let body = strip_start_code(raw);
                if body.is_empty() {
                    continue;
                }
                let nal_type = body[0] & 0x1f;
                if !layer.is_video() {
                    // Parameter-set layer: remember SPS (7) and PPS (8) for avcC.
                    match nal_type {
                        7 => self.sps = Some(body.to_vec()),
                        8 => self.pps = Some(body.to_vec()),
                        _ => {}
                    }
                    continue;
                }
                // MP4 stores NAL length as a 4-byte big-endian prefix.
                payload.extend_from_slice(&(body.len() as u32).to_be_bytes());
                payload.extend_from_slice(body);
            }
        }

        if payload.is_empty() {
            return Err(EncodeError::Encoder(
                "encoder produced no video NAL".into(),
            ));
        }

        let sample = EncodedSample {
            start_ms: self.next_pts_ms,
            duration_ms: self.frame_duration_ms,
            is_sync,
            bytes: payload,
        };
        self.next_pts_ms += u64::from(self.frame_duration_ms);
        Ok(sample)
    }

    /// Asks the encoder for an IDR on the next frame.
    pub fn force_keyframe(&mut self) {
        self.encoder.force_intra_frame();
    }
}

/// Strips a 3- or 4-byte Annex-B start code from an openh264 NAL unit.
pub fn strip_start_code(nal: &[u8]) -> &[u8] {
    if nal.starts_with(&[0, 0, 0, 1]) {
        &nal[4..]
    } else if nal.starts_with(&[0, 0, 1]) {
        &nal[3..]
    } else {
        nal
    }
}

/// Splits an Annex-B buffer into NAL payloads without start codes.
pub fn split_annex_b(stream: &[u8]) -> Vec<&[u8]> {
    let mut units = Vec::new();
    let mut i = 0;
    let mut unit_start: Option<usize> = None;
    while i + 2 < stream.len() {
        let four = i + 3 < stream.len()
            && stream[i] == 0
            && stream[i + 1] == 0
            && stream[i + 2] == 0
            && stream[i + 3] == 1;
        let three = stream[i] == 0 && stream[i + 1] == 0 && stream[i + 2] == 1;
        if four || three {
            if let Some(start) = unit_start {
                units.push(&stream[start..i]);
            }
            i += if four { 4 } else { 3 };
            unit_start = Some(i);
        } else {
            i += 1;
        }
    }
    if let Some(start) = unit_start {
        units.push(&stream[start..]);
    }
    units
}

/// Pulls the SPS and PPS out of a stream of Annex-B NALs.
pub fn extract_parameter_sets(annex_b: &[u8]) -> Option<(Vec<u8>, Vec<u8>)> {
    let mut sps = None;
    let mut pps = None;
    for nal in split_annex_b(annex_b) {
        if nal.is_empty() {
            continue;
        }
        match nal[0] & 0x1f {
            7 => sps = Some(nal.to_vec()),
            8 => pps = Some(nal.to_vec()),
            _ => {}
        }
    }
    match (sps, pps) {
        (Some(sps), Some(pps)) => Some((sps, pps)),
        _ => None,
    }
}

/// Rolling in-RAM buffer of encoded samples, bounded by time and bytes.
pub struct ClipBuffer {
    samples: VecDeque<EncodedSample>,
    total_bytes: usize,
    buffer_ms: u64,
}

impl ClipBuffer {
    pub fn new(buffer_seconds: u32) -> Self {
        Self {
            samples: VecDeque::new(),
            total_bytes: 0,
            buffer_ms: u64::from(buffer_seconds) * 1000,
        }
    }

    pub fn len(&self) -> usize {
        self.samples.len()
    }

    pub fn is_empty(&self) -> bool {
        self.samples.is_empty()
    }

    pub fn total_bytes(&self) -> usize {
        self.total_bytes
    }

    /// Total duration of the buffered samples, in milliseconds.
    pub fn buffered_ms(&self) -> u64 {
        self.samples
            .iter()
            .map(|s| u64::from(s.duration_ms))
            .sum()
    }

    /// Appends a sample and evicts old ones beyond the time or memory cap.
    pub fn push(&mut self, sample: EncodedSample) {
        self.total_bytes += sample.bytes.len();
        self.samples.push_back(sample);
        self.evict();
    }

    fn evict(&mut self) {
        while let Some(span) = self.buffered_span_ms() {
            let too_long = span > self.buffer_ms;
            let too_big = self.total_bytes > BUFFER_MAX_BYTES;
            if !too_long && !too_big {
                break;
            }
            if let Some(evicted) = self.samples.pop_front() {
                self.total_bytes -= evicted.bytes.len();
            }
        }
    }

    /// Time span from the oldest to the end of the newest buffered sample.
    fn buffered_span_ms(&self) -> Option<u64> {
        let front = self.samples.front()?;
        let back = self.samples.back()?;
        Some((back.start_ms + u64::from(back.duration_ms)).saturating_sub(front.start_ms))
    }

    /// Picks the tail of the buffer for a clip of `clip_seconds`, starting at
    /// the newest keyframe that still covers the window so the file is
    /// immediately decodable.
    pub fn slice_for_clip(&self, clip_seconds: u32) -> Result<Vec<&EncodedSample>, EncodeError> {
        let Some(back) = self.samples.back() else {
            return Err(EncodeError::NotEnoughFrames);
        };
        let end_ms = back.start_ms + u64::from(back.duration_ms);
        let wanted_start = end_ms.saturating_sub(u64::from(clip_seconds) * 1000);

        // The newest keyframe at or before the window start keeps the clip at
        // least as long as requested; if every keyframe is newer, start at
        // the oldest one present.
        let start_index = self
            .samples
            .iter()
            .rposition(|s| s.is_sync && s.start_ms <= wanted_start)
            .or_else(|| self.samples.iter().position(|s| s.is_sync))
            .unwrap_or(0);

        let slice: Vec<&EncodedSample> = self.samples.iter().skip(start_index).collect();
        if slice.is_empty() {
            return Err(EncodeError::NotEnoughFrames);
        }
        Ok(slice)
    }

    /// Drops every buffered sample (used when recording is paused).
    pub fn clear(&mut self) {
        self.samples.clear();
        self.total_bytes = 0;
    }
}

fn mp4_config() -> Result<Mp4Config, EncodeError> {
    let fourcc = |s: &str| str::parse::<mp4::FourCC>(s).map_err(|e| EncodeError::Mux(format!("{e:?}")));
    Ok(Mp4Config {
        major_brand: fourcc("isom")?,
        minor_version: 512,
        compatible_brands: vec![fourcc("isom")?, fourcc("iso2")?, fourcc("avc1")?, fourcc("mp41")?],
        timescale: 1000,
    })
}

/// Writes a list of encoded samples to a single-track H.264 MP4 at `path`.
/// Returns the clip duration in milliseconds.
pub fn write_mp4(
    path: &Path,
    width: u32,
    height: u32,
    sps: &[u8],
    pps: &[u8],
    samples: &[&EncodedSample],
) -> Result<u64, EncodeError> {
    let file = File::create(path)?;
    write_mp4_to(BufWriter::new(file), width, height, sps, pps, samples)
}

/// Same as [`write_mp4`] but into any `Write + Seek` target.
pub fn write_mp4_to<W: Write + std::io::Seek>(
    target: W,
    width: u32,
    height: u32,
    sps: &[u8],
    pps: &[u8],
    samples: &[&EncodedSample],
) -> Result<u64, EncodeError> {
    if samples.is_empty() {
        return Err(EncodeError::NotEnoughFrames);
    }
    let config = mp4_config()?;
    let mut writer =
        Mp4Writer::write_start(target, &config).map_err(|e| EncodeError::Mux(format!("{e:?}")))?;

    let avc = AvcConfig {
        width: width as u16,
        height: height as u16,
        seq_param_set: sps.to_vec(),
        pic_param_set: pps.to_vec(),
    };
    let mut track = TrackConfig::from(avc);
    track.timescale = 1000;
    writer
        .add_track(&track)
        .map_err(|e| EncodeError::Mux(format!("{e:?}")))?;

    // Rebase the timeline so the clip starts at zero.
    let base_ms = samples[0].start_ms;
    let mut total_duration_ms: u64 = 0;
    for sample in samples {
        let start = sample.start_ms.saturating_sub(base_ms);
        let mp4_sample = Mp4Sample {
            start_time: start,
            duration: sample.duration_ms,
            rendering_offset: 0,
            is_sync: sample.is_sync,
            bytes: Bytes::from(sample.bytes.clone()),
        };
        writer
            .write_sample(1, &mp4_sample)
            .map_err(|e| EncodeError::Mux(format!("{e:?}")))?;
        total_duration_ms = start + u64::from(sample.duration_ms);
    }

    writer
        .write_end()
        .map_err(|e| EncodeError::Mux(format!("{e:?}")))?;
    Ok(total_duration_ms)
}

/// Writes an MP4 into memory (used by tests).
pub fn write_mp4_vec(
    width: u32,
    height: u32,
    sps: &[u8],
    pps: &[u8],
    samples: &[&EncodedSample],
) -> Result<Vec<u8>, EncodeError> {
    let mut cursor = Cursor::new(Vec::<u8>::new());
    write_mp4_to(&mut cursor, width, height, sps, pps, samples)?;
    Ok(cursor.into_inner())
}

/// Sleeps the remainder of one frame budget so the capture stays at `fps`.
pub fn pace(frame_start: Instant, fps: u32) {
    let budget = Duration::from_micros(1_000_000 / u64::from(fps.max(1)));
    if let Some(rest) = budget.checked_sub(frame_start.elapsed()) {
        std::thread::sleep(rest);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample(start_ms: u64, is_sync: bool, size: usize) -> EncodedSample {
        EncodedSample {
            start_ms,
            duration_ms: 100,
            is_sync,
            bytes: vec![0u8; size],
        }
    }

    #[test]
    fn strips_four_byte_start_code() {
        assert_eq!(strip_start_code(&[0, 0, 0, 1, 0x67, 0x42]), &[0x67, 0x42]);
    }

    #[test]
    fn strips_three_byte_start_code() {
        assert_eq!(strip_start_code(&[0, 0, 1, 0x68, 0xce]), &[0x68, 0xce]);
    }

    #[test]
    fn keeps_payload_without_start_code() {
        assert_eq!(strip_start_code(&[0x65, 0x88]), &[0x65, 0x88]);
    }

    #[test]
    fn splits_annex_b_access_unit() {
        let stream = [
            0, 0, 0, 1, 0x67, 1, 0, 0, 1, 0x68, 2, 0, 0, 0, 1, 0x65, 3, 4,
        ];
        let units = split_annex_b(&stream);
        assert_eq!(units.len(), 3);
        assert_eq!(units[0], &[0x67, 1]);
        assert_eq!(units[1], &[0x68, 2]);
        assert_eq!(units[2], &[0x65, 3, 4]);
    }

    #[test]
    fn extracts_sps_and_pps() {
        let stream = [0, 0, 0, 1, 0x67, 0x42, 0, 0, 1, 0x68, 0xce, 0, 0, 1, 0x65, 9];
        let (sps, pps) = extract_parameter_sets(&stream).unwrap();
        assert_eq!(sps, vec![0x67, 0x42]);
        assert_eq!(pps, vec![0x68, 0xce]);
    }

    #[test]
    fn buffer_evicts_by_time() {
        let mut buffer = ClipBuffer::new(1);
        for i in 0..30u64 {
            buffer.push(sample(i * 100, i % 10 == 0, 10));
        }
        assert!(buffer.len() <= 11, "kept {} samples", buffer.len());
        let first = buffer.samples.front().unwrap().start_ms;
        let last = buffer.samples.back().unwrap().start_ms;
        assert!(last - first <= 1000);
    }

    #[test]
    fn buffer_evicts_by_bytes() {
        let mut buffer = ClipBuffer::new(600);
        let chunk = BUFFER_MAX_BYTES / 4;
        for i in 0..20u64 {
            buffer.push(sample(i * 100, true, chunk));
        }
        assert!(buffer.total_bytes() <= BUFFER_MAX_BYTES);
    }

    #[test]
    fn slice_starts_on_a_keyframe() {
        let mut buffer = ClipBuffer::new(10);
        for i in 0..100u64 {
            buffer.push(sample(i * 100, i % 20 == 0, 5));
        }
        let slice = buffer.slice_for_clip(2).unwrap();
        assert!(slice[0].is_sync);
        assert!(!slice.is_empty());
        // A 2s window over 100ms samples must keep at least 2 seconds.
        let kept_ms: u64 = slice.iter().map(|s| u64::from(s.duration_ms)).sum();
        assert!(kept_ms >= 2000, "kept {kept_ms} ms");
    }

    #[test]
    fn empty_buffer_has_nothing_to_slice() {
        let buffer = ClipBuffer::new(10);
        assert!(matches!(
            buffer.slice_for_clip(5),
            Err(EncodeError::NotEnoughFrames)
        ));
    }
}
