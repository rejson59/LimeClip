//! LimeClip core library.
//!
//! Phase 0 exposes the validated settings and clip-evidence contracts over
//! Tauri IPC. The capture engine (Desktop Duplication + hardware encoders)
//! lands in Phase 1 and will live in its own modules behind these commands.

pub mod clip;
pub mod settings;

use settings::{CaptureSettings, CaptureSource, SettingsValidation};

/// Returns the default capture settings for a fresh install.
#[tauri::command]
fn get_default_settings(source: CaptureSource) -> CaptureSettings {
    CaptureSettings::defaults(source)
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

pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            get_default_settings,
            validate_capture_settings,
            core_version,
        ])
        .run(tauri::generate_context!())
        .expect("error while running LimeClip");
}
