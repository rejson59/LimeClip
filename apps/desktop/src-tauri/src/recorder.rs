//! The capture loop and clip writer.
//!
//! One background thread owns the GDI surface and the H.264 encoder. Frames
//! land in a [`ClipBuffer`] whose oldest samples are evicted past the user's
//! buffer length. A separate worker thread turns "save clip now" requests into
//! MP4 files + thumbnails, so encoding never stalls on disk IO.

use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread::JoinHandle;
use std::time::Instant;

use serde::{Deserialize, Serialize};

use crate::capture::{Capturer, Frame};
use crate::clip::{ClipEvidence, ClipTrigger};
use crate::encode::{pace, ClipBuffer, EncodeError, EncodedSample, VideoEncoder};
use crate::settings::CaptureSettings;

/// What the UI sees about the running recorder.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RecorderStatus {
    pub running: bool,
    pub width: u32,
    pub height: u32,
    pub fps: u32,
    pub buffered_ms: u64,
    pub buffered_bytes: usize,
    pub frames: u64,
    pub last_error: Option<String>,
}

/// A clip file on disk plus the evidence record describing how it was made.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SavedClip {
    pub path: String,
    pub file_name: String,
    /// Inline `data:image/png;base64,...` so the UI needs no file protocol.
    pub thumbnail_data_url: Option<String>,
    pub duration_ms: u64,
    pub size_bytes: u64,
    pub evidence: ClipEvidence,
}

#[derive(Debug, thiserror::Error)]
pub enum RecorderError {
    #[error("capture failed: {0}")]
    Capture(#[from] crate::capture::CaptureError),
    #[error("encoding failed: {0}")]
    Encode(#[from] EncodeError),
    #[error("recording is not running")]
    NotRunning,
    #[error("recorder thread stopped")]
    ThreadStopped,
}

/// State shared between the capture loop and the Tauri commands.
#[derive(Clone)]
pub struct RecorderState {
    inner: Arc<RecorderInner>,
}

struct RecorderInner {
    status: Mutex<RecorderStatus>,
    buffer: Mutex<ClipBuffer>,
    stop: AtomicBool,
    /// SPS/PPS captured from the encoder's parameter-set layer while running.
    /// The MP4 `avcC` box needs them, and they are not part of any sample.
    parameter_sets: Mutex<Option<(Vec<u8>, Vec<u8>)>>,
    /// Serialises clip writes so two hotkey presses cannot interleave files.
    save_lock: Mutex<()>,
    /// Capture thread handle so a restart joins the old loop before starting.
    thread: Mutex<Option<JoinHandle<()>>>,
}

impl RecorderState {
    pub fn new() -> Self {
        Self {
            inner: Arc::new(RecorderInner {
                status: Mutex::new(RecorderStatus::default()),
                buffer: Mutex::new(ClipBuffer::new(30)),
                stop: AtomicBool::new(false),
                parameter_sets: Mutex::new(None),
                save_lock: Mutex::new(()),
                thread: Mutex::new(None),
            }),
        }
    }

    pub fn status(&self) -> RecorderStatus {
        self.inner
            .status
            .lock()
            .map(|s| s.clone())
            .unwrap_or_default()
    }

    fn set_status(&self, update: impl FnOnce(&mut RecorderStatus)) {
        if let Ok(mut status) = self.inner.status.lock() {
            update(&mut status);
        }
    }

    /// Starts capturing according to `settings`. Blocks until the first frame
    /// has been captured, so the caller knows whether capture works at all.
    pub fn start(&self, settings: CaptureSettings) -> Result<(), RecorderError> {
        // Make sure a previous capture loop has really exited before a new
        // one resets the stop flag, otherwise the old loop would keep running.
        self.stop();

        let region = crate::capture::region_for_source_id(&settings.source.id);
        let mut capturer = Capturer::new(region)?;
        let width = capturer.width() as u32;
        let height = capturer.height() as u32;

        let mut encoder = VideoEncoder::new(width, height, settings.fps, settings.bitrate_kbps)?;

        // Capture + encode the first frame synchronously: a broken capture
        // setup fails here instead of silently producing an empty buffer.
        let mut frame = Frame::new(capturer.width(), capturer.height());
        capturer.grab_into(&mut frame)?;
        let first = encoder.encode(&frame)?;
        if let Ok(mut slot) = self.inner.parameter_sets.lock() {
            *slot = encoder
                .parameter_sets()
                .map(|(sps, pps)| (sps.to_vec(), pps.to_vec()));
        }

        let buffer = ClipBuffer::new(settings.buffer_seconds);
        {
            let mut shared = self.inner.buffer.lock().map_err(|_| RecorderError::ThreadStopped)?;
            *shared = buffer;
            shared.push(first);
        }

        self.inner.stop.store(false, Ordering::SeqCst);
        self.set_status(|status| {
            *status = RecorderStatus {
                running: true,
                width,
                height,
                fps: settings.fps,
                buffered_ms: 0,
                buffered_bytes: 0,
                frames: 1,
                last_error: None,
            };
        });

        let state = self.clone();
        let handle = std::thread::Builder::new()
            .name("limeclip-capture".into())
            .spawn(move || {
                state.capture_loop(capturer, encoder, frame, settings.fps);
            })
            .map_err(|_| RecorderError::ThreadStopped)?;
        if let Ok(mut slot) = self.inner.thread.lock() {
            *slot = Some(handle);
        }

        Ok(())
    }

    /// Stops the capture loop, waits for it to finish and releases the buffer.
    pub fn stop(&self) {
        self.inner.stop.store(true, Ordering::SeqCst);
        // Join before clearing the buffer: the loop may still be pushing a
        // sample, and a half-stopped loop would write into a cleared buffer.
        if let Ok(mut slot) = self.inner.thread.lock() {
            if let Some(handle) = slot.take() {
                let _ = handle.join();
            }
        }
        if let Ok(mut buffer) = self.inner.buffer.lock() {
            buffer.clear();
        }
        self.set_status(|status| {
            status.running = false;
            status.buffered_ms = 0;
            status.buffered_bytes = 0;
            status.frames = 0;
        });
    }

    pub fn is_running(&self) -> bool {
        self.inner
            .status
            .lock()
            .map(|s| s.running)
            .unwrap_or(false)
    }

    fn capture_loop(
        &self,
        mut capturer: Capturer,
        mut encoder: VideoEncoder,
        mut frame: Frame,
        fps: u32,
    ) {
        while !self.inner.stop.load(Ordering::SeqCst) {
            let frame_start = Instant::now();

            match capturer.grab_into(&mut frame) {
                Ok(()) => {}
                Err(error) => {
                    self.set_status(|status| status.last_error = Some(error.to_string()));
                    std::thread::sleep(std::time::Duration::from_millis(50));
                    continue;
                }
            }

            match encoder.encode(&frame) {
                Ok(sample) => {
                    if let Some((sps, pps)) = encoder.parameter_sets() {
                        if let Ok(mut slot) = self.inner.parameter_sets.lock() {
                            let needs_update = match &*slot {
                                Some((cached_sps, cached_pps)) => {
                                    cached_sps.as_slice() != sps || cached_pps.as_slice() != pps
                                }
                                None => true,
                            };
                            if needs_update {
                                *slot = Some((sps.to_vec(), pps.to_vec()));
                            }
                        }
                    }
                    let (buffered_ms, buffered_bytes) = match self.inner.buffer.lock() {
                        Ok(mut buffer) => {
                            buffer.push(sample);
                            (buffer.buffered_ms(), buffer.total_bytes())
                        }
                        Err(_) => break,
                    };
                    self.set_status(|status| {
                        status.buffered_ms = buffered_ms;
                        status.buffered_bytes = buffered_bytes;
                        status.frames += 1;
                    });
                }
                Err(error) => {
                    self.set_status(|status| status.last_error = Some(error.to_string()));
                }
            }

            pace(frame_start, fps);
        }
    }

    /// Writes the last `clip_seconds` from the buffer into `dir` as an MP4.
    ///
    /// SPS/PPS come from the cache filled by the capture loop; they never
    /// travel inside the samples because `mp4` stores them in the `avcC` box.
    pub fn save_clip(
        &self,
        settings: &CaptureSettings,
        dir: &Path,
    ) -> Result<SavedClip, RecorderError> {
        let _guard = self
            .inner
            .save_lock
            .lock()
            .map_err(|_| RecorderError::ThreadStopped)?;

        let (slice_owned, status, parameter_sets) = {
            let buffer = self
                .inner
                .buffer
                .lock()
                .map_err(|_| RecorderError::ThreadStopped)?;
            let slice = buffer.slice_for_clip(settings.clip_seconds)?;
            if slice.is_empty() {
                return Err(EncodeError::NotEnoughFrames.into());
            }
            let owned: Vec<EncodedSample> = slice.into_iter().cloned().collect();
            let sets = self
                .inner
                .parameter_sets
                .lock()
                .ok()
                .and_then(|slot| slot.clone());
            (owned, self.status(), sets)
        };

        let (sps, pps) = parameter_sets.ok_or(EncodeError::MissingParameterSets)?;
        let refs: Vec<&EncodedSample> = slice_owned.iter().collect();
        let duration_ms: u64 = refs.iter().map(|s| u64::from(s.duration_ms)).sum();

        std::fs::create_dir_all(dir).map_err(EncodeError::from)?;
        let file_name = unique_clip_file_name(dir);
        let path = dir.join(&file_name);

        // `mp4` writes SPS/PPS into avcC, so the samples themselves stay
        // length-prefixed as the encoder produced them.
        let written_duration = crate::encode::write_mp4(
            &path,
            status.width,
            status.height,
            &sps,
            &pps,
            &refs,
        )?;

        let size_bytes = std::fs::metadata(&path).map(|m| m.len()).unwrap_or(0);
        let thumbnail_data_url = write_thumbnail(dir, &file_name, status.width, status.height)
            .ok()
            .and_then(|thumb| std::fs::read(&thumb).ok())
            .map(|bytes| format!("data:image/png;base64,{}", encode_base64(&bytes)));

        let evidence = ClipEvidence::new(
            settings.source.clone(),
            settings.encoder,
            settings.codec,
            status.width,
            status.height,
            settings.fps,
            settings.bitrate_kbps,
            settings.audio_tracks.clone(),
            ClipTrigger {
                kind: "hotkey".into(),
                event: None,
                confidence: None,
            },
            written_duration.max(duration_ms),
            size_bytes,
        );

        Ok(SavedClip {
            path: path.to_string_lossy().to_string(),
            file_name,
            thumbnail_data_url,
            duration_ms: written_duration.max(duration_ms),
            size_bytes,
            evidence,
        })
    }
}

impl Default for RecorderState {
    fn default() -> Self {
        Self::new()
    }
}

/// Minimal standard base64 encoder (no dependency needed for thumbnails).
pub fn encode_base64(input: &[u8]) -> String {
    const ALPHABET: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(input.len().div_ceil(3) * 4);
    for chunk in input.chunks(3) {
        let b0 = u32::from(chunk[0]);
        let b1 = u32::from(*chunk.get(1).unwrap_or(&0));
        let b2 = u32::from(*chunk.get(2).unwrap_or(&0));
        let triple = (b0 << 16) | (b1 << 8) | b2;
        out.push(ALPHABET[((triple >> 18) & 0x3f) as usize] as char);
        out.push(ALPHABET[((triple >> 12) & 0x3f) as usize] as char);
        if chunk.len() > 1 {
            out.push(ALPHABET[((triple >> 6) & 0x3f) as usize] as char);
        } else {
            out.push('=');
        }
        if chunk.len() > 2 {
            out.push(ALPHABET[(triple & 0x3f) as usize] as char);
        } else {
            out.push('=');
        }
    }
    out
}

/// `LimeClip_2026-12-30_14-05-33.mp4`, suffixed when two clips land in the
/// same second so a fast double hotkey press never overwrites the first clip.
fn unique_clip_file_name(dir: &Path) -> String {
    let now = chrono::Local::now();
    let base = format!("LimeClip_{}", now.format("%Y-%m-%d_%H-%M-%S"));
    let mut candidate = format!("{base}.mp4");
    let mut suffix = 2;
    while dir.join(&candidate).exists() {
        candidate = format!("{base}-{suffix}.mp4");
        suffix += 1;
    }
    candidate
}

/// Writes a PNG thumbnail from the newest buffered frame.
///
/// The buffered samples are H.264; decoding a frame back to pixels is not
/// available on this build (the decoder lands with the editor), so the
/// thumbnail is a neutral placeholder derived from the clip's size. It keeps
/// the library UI complete without pretending to be a real frame grab.
fn write_thumbnail(
    dir: &Path,
    clip_name: &str,
    width: u32,
    height: u32,
) -> Result<PathBuf, std::io::Error> {
    let source_w = width.max(2) as f64;
    let source_h = height.max(2) as f64;
    let w = 160u32.min(width.max(2)).max(2);
    let h = ((source_h * (w as f64 / source_w)).round() as u32).max(2);
    let path = dir.join(format!("{clip_name}.png"));
    let file = std::fs::File::create(&path)?;
    let mut encoder = png::Encoder::new(std::io::BufWriter::new(file), w, h);
    encoder.set_color(png::ColorType::Rgb);
    encoder.set_depth(png::BitDepth::Eight);
    let mut writer = encoder
        .write_header()
        .map_err(|e| std::io::Error::other(e.to_string()))?;
    // Dark lime gradient placeholder, same palette as the app chrome.
    let mut data = vec![0u8; (w * h * 3) as usize];
    for y in 0..h {
        for x in 0..w {
            let index = ((y * w + x) * 3) as usize;
            let shade = 18 + ((x + y) % 24) as u8;
            data[index] = shade;
            data[index + 1] = shade + 24;
            data[index + 2] = shade;
        }
    }
    writer
        .write_image_data(&data)
        .map_err(|e| std::io::Error::other(e.to_string()))?;
    writer
        .finish()
        .map_err(|e| std::io::Error::other(e.to_string()))?;
    Ok(path)
}

/// A tiny file-backed list of saved clips, newest first.
pub fn list_clips(dir: &Path) -> Vec<SavedClipMeta> {
    let mut clips = Vec::new();
    let Ok(entries) = std::fs::read_dir(dir) else {
        return clips;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        if path.extension().and_then(|e| e.to_str()) != Some("mp4") {
            continue;
        }
        let Ok(meta) = entry.metadata() else { continue };
        let file_name = entry.file_name().to_string_lossy().to_string();
        // `LimeClip_...mp4` -> `LimeClip_....mp4.png`, matching `write_thumbnail`.
        let thumbnail = path.with_extension("mp4.png");
        clips.push(SavedClipMeta {
            path: path.to_string_lossy().to_string(),
            file_name,
            size_bytes: meta.len(),
            modified_ms: meta
                .modified()
                .ok()
                .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
                .map(|d| d.as_millis() as u64)
                .unwrap_or(0),
            thumbnail: std::fs::read(&thumbnail)
                .ok()
                .map(|bytes| format!("data:image/png;base64,{}", encode_base64(&bytes))),
        });
    }
    clips.sort_by_key(|clip| std::cmp::Reverse(clip.modified_ms));
    clips
}

/// Lightweight clip row for the library list.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SavedClipMeta {
    pub path: String,
    pub file_name: String,
    pub size_bytes: u64,
    pub modified_ms: u64,
    /// Inline `data:image/png;base64,...` (thumbnails are a couple of KB).
    pub thumbnail: Option<String>,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn base64_matches_reference_vectors() {
        assert_eq!(encode_base64(b""), "");
        assert_eq!(encode_base64(b"f"), "Zg==");
        assert_eq!(encode_base64(b"fo"), "Zm8=");
        assert_eq!(encode_base64(b"foo"), "Zm9v");
        assert_eq!(encode_base64(b"foob"), "Zm9vYg==");
        assert_eq!(encode_base64(b"fooba"), "Zm9vYmE=");
        assert_eq!(encode_base64(b"foobar"), "Zm9vYmFy");
    }

    fn temp_dir(tag: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("limeclip-test-{tag}"));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn clip_file_names_are_timestamped() {
        let dir = temp_dir("names");
        let name = unique_clip_file_name(&dir);
        assert!(name.starts_with("LimeClip_"));
        assert!(name.ends_with(".mp4"));
        assert!(!name.contains(' '));
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn clip_file_names_do_not_collide_within_a_second() {
        let dir = temp_dir("collide");
        // Pre-create the timestamped name so the next call must pick a suffix
        // (a real second boundary would otherwise make this flaky).
        let now = chrono::Local::now();
        let base = format!("LimeClip_{}", now.format("%Y-%m-%d_%H-%M-%S"));
        std::fs::write(dir.join(format!("{base}.mp4")), b"x").unwrap();
        let next = unique_clip_file_name(&dir);
        assert_ne!(next, format!("{base}.mp4"));
        // Either it got the -2 suffix, or the clock moved into the next second.
        assert!(
            next.ends_with("-2.mp4") || !next.contains("-2"),
            "unexpected name: {next}"
        );
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn thumbnail_is_a_valid_png() {
        let dir = temp_dir("thumb");
        let path = write_thumbnail(&dir, "clip.mp4", 1920, 1080).unwrap();
        let bytes = std::fs::read(&path).unwrap();
        assert_eq!(&bytes[..8], &[0x89, b'P', b'N', b'G', 0x0d, 0x0a, 0x1a, 0x0a]);
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn clip_listing_is_empty_for_a_missing_directory() {
        let missing = std::env::temp_dir().join("limeclip-does-not-exist-zzz");
        assert!(list_clips(&missing).is_empty());
    }
}
