/**
 * Capture contracts shared between the Rust core, the desktop UI and the web.
 * All limits are hard bounds: the core rejects out-of-range values BEFORE
 * allocating buffers or starting an encoder.
 */

export type CaptureSourceKind = "monitor" | "window" | "game";

export interface CaptureSource {
  kind: CaptureSourceKind;
  /** Monitor index (0-based), window handle or game process id. */
  id: string;
  /** Human readable title for the UI ("Monitor 1", "Valorant"). */
  label: string;
}

export type VideoEncoderKind =
  | "nvenc"
  | "amf"
  | "quicksync"
  | "cpu-x264"
  /** Bundled software encoder used by the first public build. */
  | "openh264";

export type VideoCodec = "h264" | "hevc" | "av1";

export type AudioTrackKind = "game" | "microphone" | "voice-chat";

/** Hard limits of the retro buffer (seconds). */
export const BUFFER_SECONDS_MIN = 15;
export const BUFFER_SECONDS_MAX = 600;
export const BUFFER_SECONDS_DEFAULT = 30;

/** Hard limits of clip length (seconds). */
export const CLIP_SECONDS_MIN = 5;
export const CLIP_SECONDS_MAX = 600;
export const CLIP_SECONDS_DEFAULT = 30;

/** Hard limits of capture settings. */
export const FPS_MIN = 30;
export const FPS_MAX = 144;
export const FPS_DEFAULT = 60;

export const BITRATE_KBPS_MIN = 2_000;
export const BITRATE_KBPS_MAX = 120_000;
export const BITRATE_KBPS_DEFAULT = 12_000;

/** Default global hotkey; the user can rebind it in Settings. */
export const HOTKEY_DEFAULT = "Ctrl+Shift+C";
export const HOTKEY_MAX_LEN = 64;

/** Maximum size of a clip file that may be uploaded (bytes): 2 GiB. */
export const CLIP_UPLOAD_MAX_BYTES = 2 * 1024 * 1024 * 1024;

/** Maximum length of an uploaded clip (seconds): 10 minutes. */
export const CLIP_UPLOAD_MAX_SECONDS = 600;

export interface CaptureSettings {
  source: CaptureSource;
  /** Global hotkey that saves a clip, e.g. "Ctrl+Shift+C". */
  hotkey: string;
  /** Seconds kept in the rolling buffer. */
  bufferSeconds: number;
  /** Seconds saved by one clip hotkey press. */
  clipSeconds: number;
  fps: number;
  bitrateKbps: number;
  encoder: VideoEncoderKind;
  codec: VideoCodec;
  /** Record audio tracks. */
  audioTracks: AudioTrackKind[];
  /** Keep the buffer in RAM or on disk. */
  bufferStorage: "ram" | "disk";
  /** Always record in the background unless the user turns it off. */
  alwaysRecord: boolean;
}

export interface SettingsValidation {
  ok: boolean;
  /** One entry per invalid field, in the shape "<field>: <reason>". */
  errors: string[];
}

function inRange(value: number, min: number, max: number): boolean {
  return Number.isFinite(value) && value >= min && value <= max;
}

function isInt(value: number): boolean {
  return Number.isInteger(value);
}

/** Validates capture settings against the hard limits. Pure, no allocation. */
export function validateCaptureSettings(
  settings: CaptureSettings,
): SettingsValidation {
  const errors: string[] = [];

  if (!settings.source || !settings.source.id) {
    errors.push("source: missing capture source");
  }
  if (typeof settings.hotkey !== "string" || settings.hotkey.trim() === "") {
    errors.push("hotkey: missing global hotkey");
  } else if ([...settings.hotkey].length > HOTKEY_MAX_LEN) {
    errors.push(`hotkey: at most ${HOTKEY_MAX_LEN} characters`);
  }
  if (!inRange(settings.bufferSeconds, BUFFER_SECONDS_MIN, BUFFER_SECONDS_MAX)) {
    errors.push(
      `bufferSeconds: must be ${BUFFER_SECONDS_MIN}-${BUFFER_SECONDS_MAX}`,
    );
  }
  if (!inRange(settings.clipSeconds, CLIP_SECONDS_MIN, CLIP_SECONDS_MAX)) {
    errors.push(`clipSeconds: must be ${CLIP_SECONDS_MIN}-${CLIP_SECONDS_MAX}`);
  }
  if (settings.clipSeconds > settings.bufferSeconds) {
    errors.push("clipSeconds: cannot exceed bufferSeconds");
  }
  if (!inRange(settings.fps, FPS_MIN, FPS_MAX) || !isInt(settings.fps)) {
    errors.push(`fps: must be an integer ${FPS_MIN}-${FPS_MAX}`);
  }
  if (
    !inRange(settings.bitrateKbps, BITRATE_KBPS_MIN, BITRATE_KBPS_MAX) ||
    !isInt(settings.bitrateKbps)
  ) {
    errors.push(
      `bitrateKbps: must be an integer ${BITRATE_KBPS_MIN}-${BITRATE_KBPS_MAX}`,
    );
  }
  if (settings.bufferStorage !== "ram" && settings.bufferStorage !== "disk") {
    errors.push("bufferStorage: must be 'ram' or 'disk'");
  }

  return { ok: errors.length === 0, errors };
}

/** Default settings for a fresh install (sensible, lightweight). */
export function defaultCaptureSettings(
  source: CaptureSource,
): CaptureSettings {
  return {
    source,
    hotkey: HOTKEY_DEFAULT,
    bufferSeconds: BUFFER_SECONDS_DEFAULT,
    clipSeconds: CLIP_SECONDS_DEFAULT,
    fps: FPS_DEFAULT,
    bitrateKbps: BITRATE_KBPS_DEFAULT,
    encoder: "openh264",
    codec: "h264",
    audioTracks: [],
    bufferStorage: "ram",
    alwaysRecord: true,
  };
}
