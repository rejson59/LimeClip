//! LimeClip core library.
//!
//! First working build: GDI capture -> OpenH264 -> rolling in-RAM buffer ->
//! hotkey -> MP4 in the Videos folder, plus a self-hosted auto-updater that
//! verifies the installer's SHA-256 before running it.
//!
//! Everything crossing IPC is plain data with camelCase field names so the UI
//! and the Rust core never drift (`packages/shared/src/capture.ts`).

pub mod capture;
pub mod clip;
pub mod encode;
pub mod hotkey;
pub mod recorder;
pub mod settings;
pub mod update;

use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;

use tauri::{AppHandle, Emitter, Manager, State};

use recorder::{RecorderState, SavedClip, SavedClipMeta};
use settings::{CaptureSettings, CaptureSource, SettingsValidation};

/// Event names emitted to the UI.
pub const EVENT_STATUS: &str = "recorder://status";
pub const EVENT_CLIP_SAVED: &str = "clip://saved";
pub const EVENT_HOTKEY_ERROR: &str = "hotkey://error";

/// App-wide state shared by the commands and the hotkey handler.
pub struct AppState {
    pub recorder: RecorderState,
    /// Settings last applied to the running capture loop.
    pub applied: Mutex<Option<CaptureSettings>>,
    /// Shortcut currently registered with the global-shortcut plugin.
    pub registered: Mutex<Option<String>>,
    /// Set once the hotkey handler has reported a duplicate/capture failure.
    pub shutting_down: AtomicBool,
}

impl Default for AppState {
    fn default() -> Self {
        Self {
            recorder: RecorderState::new(),
            applied: Mutex::new(None),
            registered: Mutex::new(None),
            shutting_down: AtomicBool::new(false),
        }
    }
}

/// Directory where clips are written: `%USERPROFILE%\Videos\LimeClip`.
fn clips_dir(app: &AppHandle) -> PathBuf {
    let base = app
        .path()
        .video_dir()
        .unwrap_or_else(|_| std::env::temp_dir());
    base.join("LimeClip")
}

fn settings_file(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_config_dir().ok().map(|dir| dir.join("settings.json"))
}

fn load_settings(app: &AppHandle) -> Option<CaptureSettings> {
    let path = settings_file(app)?;
    let text = std::fs::read_to_string(path).ok()?;
    serde_json::from_str(&text).ok()
}

fn store_settings(app: &AppHandle, settings: &CaptureSettings) -> Result<(), String> {
    let path = settings_file(app).ok_or("no config directory")?;
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let text = serde_json::to_string_pretty(settings).map_err(|e| e.to_string())?;
    std::fs::write(path, text).map_err(|e| e.to_string())
}

fn default_source() -> CaptureSource {
    CaptureSource {
        kind: settings::CaptureSourceKind::Monitor,
        id: "primary".into(),
        label: "Monitor główny".into(),
    }
}

/// Returns the default capture settings for a fresh install.
#[tauri::command]
fn get_default_settings(source: Option<CaptureSource>) -> CaptureSettings {
    CaptureSettings::defaults(source.unwrap_or_else(default_source))
}

/// Validates settings against the hard limits (no allocation, no side effects).
#[tauri::command]
fn validate_capture_settings(settings: CaptureSettings) -> SettingsValidation {
    settings::validate(&settings)
}

/// Returns the core version so the UI can show it in diagnostics.
#[tauri::command]
fn core_version() -> String {
    env!("CARGO_PKG_VERSION").to_string()
}

/// Loads saved settings, or defaults if this is the first run.
#[tauri::command]
fn load_capture_settings(app: AppHandle) -> CaptureSettings {
    load_settings(&app).unwrap_or_else(|| CaptureSettings::defaults(default_source()))
}

/// Stores settings only when they pass validation.
#[tauri::command]
fn save_capture_settings(app: AppHandle, settings: CaptureSettings) -> Result<SettingsValidation, String> {
    let validation = settings::validate(&settings);
    if validation.ok {
        store_settings(&app, &settings)?;
    }
    Ok(validation)
}

/// Normalises a hotkey string so the UI can show the canonical form.
#[tauri::command]
fn normalize_hotkey(input: String) -> Option<String> {
    hotkey::normalize(&input)
}

#[tauri::command]
fn recorder_status(state: State<'_, AppState>) -> recorder::RecorderStatus {
    state.recorder.status()
}

/// Applies settings: (re)registers the hotkey and starts/stops capture.
#[tauri::command]
fn apply_settings(
    app: AppHandle,
    state: State<'_, AppState>,
    settings: CaptureSettings,
) -> Result<recorder::RecorderStatus, String> {
    let validation = settings::validate(&settings);
    if !validation.ok {
        return Err(validation.errors.join(" · "));
    }

    let canonical = hotkey::normalize_or_default(&settings.hotkey);
    register_hotkey(&app, &state, &canonical)?;

    // Restart the capture loop so new fps/bitrate/buffer length take effect.
    state.recorder.stop();
    state
        .recorder
        .start(settings.clone())
        .map_err(|e| e.to_string())?;
    if let Ok(mut applied) = state.applied.lock() {
        *applied = Some(settings);
    }
    Ok(state.recorder.status())
}

#[tauri::command]
fn stop_recording(state: State<'_, AppState>) -> recorder::RecorderStatus {
    state.recorder.stop();
    state.recorder.status()
}

/// Saves a clip from the rolling buffer right now.
#[tauri::command]
fn save_clip(app: AppHandle, state: State<'_, AppState>) -> Result<SavedClip, String> {
    let settings = state
        .applied
        .lock()
        .ok()
        .and_then(|s| s.clone())
        .unwrap_or_else(|| CaptureSettings::defaults(default_source()));
    let dir = clips_dir(&app);
    let saved = state
        .recorder
        .save_clip(&settings, &dir)
        .map_err(|e| e.to_string())?;
    let _ = app.emit(EVENT_CLIP_SAVED, &saved);
    Ok(saved)
}

#[tauri::command]
fn list_clips(app: AppHandle) -> Vec<SavedClipMeta> {
    recorder::list_clips(&clips_dir(&app))
}

/// Opens a clip in the user's default player.
#[tauri::command]
fn open_clip(path: String) -> Result<(), String> {
    let path = PathBuf::from(path);
    if !path.exists() {
        return Err("clip no longer exists".into());
    }
    open_path(&path)
}

/// Opens Explorer with the clip selected (Windows).
#[tauri::command]
fn reveal_clip_in_folder(path: String) -> Result<(), String> {
    let path = PathBuf::from(path);
    if !path.exists() {
        return Err("clip no longer exists".into());
    }
    reveal_path(&path)
}

#[cfg(windows)]
fn reveal_path(path: &std::path::Path) -> Result<(), String> {
    // `explorer /select,` reports a non-zero exit code even when it succeeds,
    // so only the spawn itself is treated as a failure.
    std::process::Command::new("explorer")
        .arg(format!("/select,{}", path.display()))
        .spawn()
        .map(|_| ())
        .map_err(|e| e.to_string())
}

#[cfg(not(windows))]
fn reveal_path(_path: &std::path::Path) -> Result<(), String> {
    Err("revealing clips is only implemented on Windows".into())
}

#[cfg(windows)]
fn open_path(path: &std::path::Path) -> Result<(), String> {
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::UI::Shell::ShellExecuteW;
    use windows_sys::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

    let wide = |value: &std::ffi::OsStr| -> Vec<u16> {
        value.encode_wide().chain(std::iter::once(0)).collect()
    };
    let operation = wide(std::ffi::OsStr::new("open"));
    let file = wide(path.as_os_str());
    unsafe {
        let result = ShellExecuteW(
            std::ptr::null_mut(),
            operation.as_ptr(),
            file.as_ptr(),
            std::ptr::null(),
            std::ptr::null(),
            SW_SHOWNORMAL,
        );
        if (result as isize) <= 32 {
            return Err(format!("could not open the clip (code {})", result as isize));
        }
    }
    Ok(())
}

#[cfg(not(windows))]
fn open_path(_path: &std::path::Path) -> Result<(), String> {
    Err("opening clips is only implemented on Windows".into())
}

/// Checks GitHub Releases for a newer build (does not download anything).
#[tauri::command]
fn check_for_update() -> update::UpdateStatus {
    update::check(update::CURRENT_VERSION)
}

/// Downloads the installer, verifies its SHA-256, then runs it and exits.
///
/// Called only after the user accepts the update in the UI.
#[tauri::command]
fn install_update(app: AppHandle, url: String, sha256: String, version: String) -> Result<(), String> {
    if !url.starts_with("https://") {
        return Err("update url must use https".into());
    }
    let installer = update::installer_path(&version);
    update::download_installer(&url, &sha256, &installer, &|done, total| {
        let _ = app.emit(
            "update://progress",
            serde_json::json!({ "downloaded": done, "total": total }),
        );
    })
    .map_err(|e| e.to_string())?;

    update::run_installer_and_exit(&installer).map_err(|e| e.to_string())
}

fn register_hotkey(app: &AppHandle, state: &AppState, shortcut: &str) -> Result<(), String> {
    use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut};

    let manager = app.global_shortcut();
    let shortcut: Shortcut = shortcut
        .parse()
        .map_err(|e| format!("invalid hotkey {shortcut:?}: {e}"))?;

    let previous = state.registered.lock().ok().and_then(|s| s.clone());
    // `Shortcut` has no `PartialEq`; compare its numeric id.
    if let Some(previous) = previous.as_deref() {
        if let Ok(current) = previous.parse::<Shortcut>() {
            if current.id() == shortcut.id() && manager.is_registered(shortcut) {
                return Ok(());
            }
        }
    }

    // Register the new key first so a failed bind leaves the old one working.
    manager
        .register(shortcut)
        .map_err(|e| format!("cannot bind {shortcut}: {e}"))?;
    if let Some(previous) = previous {
        if let Ok(old) = previous.parse::<Shortcut>() {
            // `Shortcut` has no `PartialEq`; its numeric id is the identity.
            if old.id() != shortcut.id() {
                let _ = manager.unregister(old);
            }
        }
    }
    if let Ok(mut slot) = state.registered.lock() {
        *slot = Some(shortcut.to_string());
    }
    Ok(())
}

/// Handles a hotkey press: writes a clip and tells the UI.
fn on_hotkey(app: &AppHandle, state: &AppState) {
    let settings = state
        .applied
        .lock()
        .ok()
        .and_then(|s| s.clone())
        .unwrap_or_else(|| CaptureSettings::defaults(default_source()));
    let dir = clips_dir(app);
    match state.recorder.save_clip(&settings, &dir) {
        Ok(saved) => {
            let _ = app.emit(EVENT_CLIP_SAVED, &saved);
        }
        Err(error) => {
            let _ = app.emit(EVENT_HOTKEY_ERROR, error.to_string());
        }
    }
}

pub fn run() {
    tauri::Builder::default()
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, _shortcut, event| {
                    if event.state() != tauri_plugin_global_shortcut::ShortcutState::Pressed {
                        return;
                    }
                    // `state::<AppState>()` borrows from the `AppHandle` value, so
                    // the handle must outlive the guard (`app` is already a `&`).
                    let state = app.state::<AppState>();
                    on_hotkey(app, &state);
                })
                .build(),
        )
        .manage(AppState::default())
        .invoke_handler(tauri::generate_handler![
            get_default_settings,
            validate_capture_settings,
            core_version,
            load_capture_settings,
            save_capture_settings,
            normalize_hotkey,
            recorder_status,
            apply_settings,
            stop_recording,
            save_clip,
            list_clips,
            open_clip,
            reveal_clip_in_folder,
            check_for_update,
            install_update,
        ])
        .setup(|app| {
            let handle = app.handle().clone();
            let state = app.state::<AppState>();

            // Restore the last configuration and start buffering immediately
            // so the first hotkey press already has video to save.
            let settings =
                load_settings(&handle).unwrap_or_else(|| CaptureSettings::defaults(default_source()));
            let canonical = hotkey::normalize_or_default(&settings.hotkey);
            if let Err(error) = register_hotkey(&handle, &state, &canonical) {
                let _ = handle.emit(EVENT_HOTKEY_ERROR, error);
            }
            if settings.always_record {
                if let Err(error) = state.recorder.start(settings.clone()) {
                    let _ = handle.emit(EVENT_HOTKEY_ERROR, format!("capture failed: {error}"));
                }
            }
            if let Ok(mut applied) = state.applied.lock() {
                *applied = Some(settings);
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { .. } = event {
                // Bind the handle first: the state guard borrows from it.
                let handle = window.app_handle().clone();
                let state = handle.state::<AppState>();
                if state.shutting_down.swap(true, Ordering::SeqCst) {
                    return;
                }
                // Release the capture thread and the bound hotkey on exit so
                // the next launch can bind the same key immediately.
                state.recorder.stop();
                let registered = state.registered.lock().ok().and_then(|s| s.clone());
                if let Some(current) = registered {
                    if let Ok(shortcut) = current.parse::<tauri_plugin_global_shortcut::Shortcut>() {
                        use tauri_plugin_global_shortcut::GlobalShortcutExt;
                        let _ = handle.global_shortcut().unregister(shortcut);
                    }
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running LimeClip");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn default_source_is_the_primary_monitor() {
        let source = default_source();
        assert_eq!(source.id, "primary");
        assert_eq!(source.kind, settings::CaptureSourceKind::Monitor);
    }

    #[test]
    fn default_settings_from_command_pass_validation() {
        let settings = get_default_settings(None);
        assert!(settings::validate(&settings).ok);
    }

    #[test]
    fn settings_are_listed_with_the_expected_default_encoder() {
        let settings = get_default_settings(None);
        assert_eq!(settings.encoder, settings::VideoEncoderKind::OpenH264);
        assert_eq!(settings.hotkey, settings::HOTKEY_DEFAULT);
    }

    #[test]
    fn hotkey_normalisation_is_exposed_to_the_ui() {
        assert_eq!(normalize_hotkey("shift+ctrl+f9".into()).as_deref(), Some("Ctrl+Shift+F9"));
        assert_eq!(normalize_hotkey("".into()), None);
    }
}
