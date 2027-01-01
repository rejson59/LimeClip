/**
 * Typed bridge to the Rust core.
 *
 * The Tauri global API is injected by the runtime (`app.withGlobalTauri: true`),
 * so no bundler or `@tauri-apps/api` dependency is required. When the page is
 * opened in a plain browser (dev preview, screenshots) every call degrades to
 * an in-memory mock instead of throwing.
 */
import {
  defaultCaptureSettings,
  validateCaptureSettings,
  type CaptureSettings,
  type SettingsValidation,
} from "./vendor/shared/capture.ts";

export interface RecorderStatus {
  running: boolean;
  width: number;
  height: number;
  fps: number;
  bufferedMs: number;
  bufferedBytes: number;
  frames: number;
  lastError: string | null;
}

export interface ClipEvidence {
  schemaVersion: 1;
  id: string;
  createdAt: string;
  durationMs: number;
  source: CaptureSettings["source"];
  encoder: CaptureSettings["encoder"];
  codec: CaptureSettings["codec"];
  width: number;
  height: number;
  fps: number;
  bitrateKbps: number;
  audioTracks: CaptureSettings["audioTracks"];
  trigger: { kind: string; event?: string; confidence?: string };
  sizeBytes: number;
}

export interface SavedClip {
  path: string;
  fileName: string;
  thumbnailDataUrl: string | null;
  durationMs: number;
  sizeBytes: number;
  evidence: ClipEvidence;
}

export interface SavedClipMeta {
  path: string;
  fileName: string;
  sizeBytes: number;
  modifiedMs: number;
  thumbnail: string | null;
}

export interface UpdateStatus {
  currentVersion: string;
  latestVersion: string;
  available: boolean;
  url: string | null;
  notes: string;
  sha256: string | null;
  error: string | null;
}

interface TauriEvent<T> {
  payload: T;
}

interface TauriGlobal {
  core: {
    invoke<T>(command: string, args?: Record<string, unknown>): Promise<T>;
  };
  event: {
    listen<T>(name: string, handler: (event: TauriEvent<T>) => void): Promise<() => void>;
  };
}

declare global {
  interface Window {
    __TAURI__?: TauriGlobal;
  }
}

/** True when running inside the Tauri webview. */
export function hasCore(): boolean {
  return typeof window !== "undefined" && Boolean(window.__TAURI__?.core?.invoke);
}

interface MockState {
  settings: CaptureSettings;
  status: RecorderStatus;
  clips: SavedClipMeta[];
}

const mockState: MockState = {
  settings: defaultCaptureSettings({ kind: "monitor", id: "primary", label: "Monitor główny" }),
  status: {
    running: true,
    width: 1920,
    height: 1080,
    fps: 30,
    bufferedMs: 12_000,
    bufferedBytes: 4_100_000,
    frames: 360,
    lastError: null,
  },
  clips: [],
};

async function invoke<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  const core = window.__TAURI__?.core;
  if (!core) {
    return mockInvoke(command, args) as T;
  }
  return core.invoke<T>(command, args);
}

function mockInvoke(command: string, args?: Record<string, unknown>): unknown {
  switch (command) {
    case "core_version":
      return "0.1.0-preview";
    case "get_default_settings":
      return defaultCaptureSettings(
        (args?.source as CaptureSettings["source"] | undefined) ?? mockState.settings.source,
      );
    case "load_capture_settings":
      return mockState.settings;
    case "validate_capture_settings":
      return validateCaptureSettings(args?.settings as CaptureSettings);
    case "normalize_hotkey":
      return args?.input ? String(args.input) : null;
    case "recorder_status":
      return mockState.status;
    case "apply_settings":
      mockState.settings = args?.settings as CaptureSettings;
      mockState.status = { ...mockState.status, running: mockState.settings.alwaysRecord };
      return mockState.status;
    case "stop_recording":
      mockState.status = { ...mockState.status, running: false };
      return mockState.status;
    case "list_clips":
      return mockState.clips;
    case "open_clip":
    case "reveal_clip_in_folder":
    case "save_capture_settings":
      return command === "save_capture_settings"
        ? validateCaptureSettings(args?.settings as CaptureSettings)
        : undefined;
    case "save_clip":
      return {
        path: "",
        fileName: "preview.mp4",
        thumbnailDataUrl: null,
        durationMs: 30_000,
        sizeBytes: 0,
      };
    case "check_for_update":
      return {
        currentVersion: "0.1.0",
        latestVersion: "0.1.0",
        available: false,
        url: null,
        notes: "",
        sha256: null,
        error: null,
      } satisfies UpdateStatus;
    default:
      throw new Error(`command not available outside Tauri: ${command}`);
  }
}

export const core = {
  version: (): Promise<string> => invoke("core_version"),
  loadSettings: (): Promise<CaptureSettings> => invoke("load_capture_settings"),
  validateSettings: (settings: CaptureSettings): Promise<SettingsValidation> =>
    invoke("validate_capture_settings", { settings }),
  saveSettings: (settings: CaptureSettings): Promise<SettingsValidation> =>
    invoke("save_capture_settings", { settings }),
  normalizeHotkey: (input: string): Promise<string | null> =>
    invoke("normalize_hotkey", { input }),
  status: (): Promise<RecorderStatus> => invoke("recorder_status"),
  apply: (settings: CaptureSettings): Promise<RecorderStatus> =>
    invoke("apply_settings", { settings }),
  stop: (): Promise<RecorderStatus> => invoke("stop_recording"),
  saveClip: (): Promise<SavedClip> => invoke("save_clip"),
  listClips: (): Promise<SavedClipMeta[]> => invoke("list_clips"),
  openClip: (path: string): Promise<void> => invoke("open_clip", { path }),
  revealClip: (path: string): Promise<void> => invoke("reveal_clip_in_folder", { path }),
  checkUpdate: (): Promise<UpdateStatus> => invoke("check_for_update"),
  installUpdate: (url: string, sha256: string, version: string): Promise<void> =>
    invoke("install_update", { url, sha256, version }),
  /** Subscribes to a core event; returns an unsubscribe function. */
  async on<T>(name: string, handler: (payload: T) => void): Promise<() => void> {
    const events = window.__TAURI__?.event;
    if (!events) return () => {};
    return events.listen<T>(name, (event) => handler(event.payload));
  },
};
