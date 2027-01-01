//! Hotkey parsing and normalisation.
//!
//! The user picks the clip key; nothing is hard-coded to a vendor default.
//! We accept the loose spellings people actually type (`ctrl+shift+c`,
//! `Control+Shift+C`, `ctrl + shift + c`) and hand Tauri's shortcut parser a
//! canonical `Ctrl+Shift+C` form.

use crate::settings::HOTKEY_DEFAULT;

/// Maximum length of a hotkey string accepted from the UI.
const MAX_LEN: usize = 64;

/// Modifier aliases accepted from users, mapped to the canonical token.
///
/// Matching is case-insensitive: people type `ctrl+shift+c`, `Control+Shift+C`
/// and `CTRL+SHIFT+C` for the same combo.
fn canonical_modifier(token: &str) -> Option<&'static str> {
    match token.to_ascii_uppercase().as_str() {
        "CTRL" | "CONTROL" => Some("Ctrl"),
        "SHIFT" => Some("Shift"),
        "ALT" | "OPTION" => Some("Alt"),
        "CMD" | "COMMAND" | "META" | "SUPER" | "WIN" | "WINDOWS" => Some("Super"),
        // On Windows "command" is the Control key; collapse the cross-platform
        // spelling so the parser never has to guess.
        "CMDORCTRL" | "CMDORCONTROL" | "COMMANDORCONTROL" | "COMMANDORCTRL" | "CMDORCMD" => {
            Some("Ctrl")
        }
        _ => None,
    }
}

/// Canonical key token (letters, digits, function keys, named keys).
fn canonical_key(token: &str) -> Option<String> {
    let upper = token.to_ascii_uppercase();
    if upper.len() == 1 && upper.as_bytes()[0].is_ascii_alphanumeric() {
        return Some(upper);
    }
    // Spellings the plugin's own parser accepts: "KEYC", "DIGIT5", "NUM0".
    if let Some(rest) = upper.strip_prefix("KEY") {
        if rest.len() == 1 && rest.as_bytes()[0].is_ascii_alphabetic() {
            return Some(rest.to_string());
        }
    }
    if let Some(rest) = upper.strip_prefix("DIGIT") {
        if rest.len() == 1 && rest.as_bytes()[0].is_ascii_digit() {
            return Some(rest.to_string());
        }
    }
    if let Some(rest) = upper.strip_prefix("NUM") {
        if rest.len() == 1 && rest.as_bytes()[0].is_ascii_digit() {
            return Some(format!("Num{rest}"));
        }
    }
    let mapped = match upper.as_str() {
        "UP" | "ARROWUP" => "Up",
        "DOWN" | "ARROWDOWN" => "Down",
        "LEFT" | "ARROWLEFT" => "Left",
        "RIGHT" | "ARROWRIGHT" => "Right",
        "SPACE" | "SPACEBAR" => "Space",
        "TAB" => "Tab",
        "ENTER" | "RETURN" => "Enter",
        "ESC" | "ESCAPE" => "Escape",
        "BACKSPACE" => "Backspace",
        "DELETE" | "DEL" => "Delete",
        "INSERT" | "INS" => "Insert",
        "HOME" => "Home",
        "END" => "End",
        "PAGEUP" | "PGUP" => "PageUp",
        "PAGEDOWN" | "PGDN" => "PageDown",
        "PRINTSCREEN" | "PRTSC" | "PRTSCN" => "PrintScreen",
        "PAUSE" => "Pause",
        "SCROLLLOCK" => "ScrollLock",
        "NUMLOCK" => "NumLock",
        "CAPSLOCK" => "CapsLock",
        "MINUS" | "-" => "Minus",
        "EQUAL" | "=" => "Equal",
        "BRACKETLEFT" | "[" => "BracketLeft",
        "BRACKETRIGHT" | "]" => "BracketRight",
        "SEMICOLON" | ";" => "Semicolon",
        "QUOTE" | "'" => "Quote",
        "BACKQUOTE" | "`" => "Backquote",
        "BACKSLASH" | "\\" => "Backslash",
        "COMMA" | "," => "Comma",
        "PERIOD" | "." => "Period",
        "SLASH" | "/" => "Slash",
        _ => {
            // F1..F24
            if let Some(rest) = upper.strip_prefix('F') {
                if let Ok(n) = rest.parse::<u8>() {
                    if (1..=24).contains(&n) {
                        return Some(format!("F{n}"));
                    }
                }
            }
            return None;
        }
    };
    Some(mapped.to_string())
}

/// Parses and canonicalises a user-supplied hotkey.
///
/// Returns `None` when the string is empty, too long, or contains an unknown
/// token, so the caller can keep the previous valid hotkey instead of
/// registering garbage.
pub fn normalize(input: &str) -> Option<String> {
    if input.chars().count() > MAX_LEN {
        return None;
    }
    let parts: Vec<&str> = input.split('+').map(str::trim).filter(|p| !p.is_empty()).collect();
    if parts.is_empty() {
        return None;
    }

    let mut modifiers: Vec<&'static str> = Vec::new();
    let mut key: Option<String> = None;

    for token in &parts {
        if let Some(m) = canonical_modifier(token) {
            // Modifiers must come before the key ("Ctrl+C+Shift" is invalid).
            if key.is_some() {
                return None;
            }
            if !modifiers.contains(&m) {
                modifiers.push(m);
            }
            continue;
        }
        if key.is_some() {
            return None;
        }
        key = Some(canonical_key(token)?);
    }

    let key = key?;
    if modifiers.is_empty() {
        // A bare key would swallow normal typing (e.g. "C"); require a modifier.
        return None;
    }

    // Stable order so "Shift+Ctrl+C" and "Ctrl+Shift+C" compare equal.
    let ordered: Vec<&str> = ["Ctrl", "Shift", "Alt", "Super"]
        .iter()
        .copied()
        .filter(|m| modifiers.contains(m))
        .collect();

    let mut out = ordered.join("+");
    out.push('+');
    out.push_str(&key);
    Some(out)
}

/// Normalises `input`, falling back to the default hotkey when invalid.
pub fn normalize_or_default(input: &str) -> String {
    normalize(input).unwrap_or_else(|| HOTKEY_DEFAULT.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn canonicalises_modifier_order_and_spelling() {
        assert_eq!(normalize("shift+ctrl+c").as_deref(), Some("Ctrl+Shift+C"));
        assert_eq!(normalize("Control + Shift + C").as_deref(), Some("Ctrl+Shift+C"));
        assert_eq!(normalize("ctrl+shift+KEYC").as_deref(), Some("Ctrl+Shift+C"));
    }

    #[test]
    fn accepts_function_and_named_keys() {
        assert_eq!(normalize("ctrl+f9").as_deref(), Some("Ctrl+F9"));
        assert_eq!(normalize("alt+printscreen").as_deref(), Some("Alt+PrintScreen"));
        assert_eq!(normalize("ctrl+shift+left").as_deref(), Some("Ctrl+Shift+Left"));
    }

    #[test]
    fn rejects_bare_keys_and_unknown_tokens() {
        assert_eq!(normalize("C"), None);
        assert_eq!(normalize("ctrl+banana"), None);
        assert_eq!(normalize(""), None);
        assert_eq!(normalize("ctrl+shift"), None);
    }

    #[test]
    fn rejects_key_before_modifier() {
        assert_eq!(normalize("c+ctrl+shift"), None);
    }

    #[test]
    fn fallback_is_the_default_hotkey() {
        assert_eq!(normalize_or_default("nonsense"), HOTKEY_DEFAULT);
        assert_eq!(normalize_or_default("ctrl+shift+c"), "Ctrl+Shift+C");
    }

    #[test]
    fn default_hotkey_is_not_the_vendor_default() {
        // Medal uses F8; our default must differ and be configurable.
        assert_ne!(HOTKEY_DEFAULT.to_ascii_uppercase(), "F8");
        assert!(normalize(HOTKEY_DEFAULT).is_some());
    }
}
