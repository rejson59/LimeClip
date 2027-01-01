/**
 * Turns a focused text field into a hotkey recorder.
 *
 * The browser only understands a limited set of modifiers, and it must never
 * fire the real system shortcut while recording. We listen with `capture` and
 * `preventDefault`, build a "Ctrl+Shift+C" style string and hand it to the
 * optional validator so the core stays the single source of truth.
 */
const MODIFIER_KEYS = new Set([
  "Control",
  "Shift",
  "Alt",
  "Meta",
  "OS",
  "CapsLock",
  "AltGraph",
]);

const KEY_NAMES: Record<string, string> = {
  " ": "Space",
  ArrowUp: "Up",
  ArrowDown: "Down",
  ArrowLeft: "Left",
  ArrowRight: "Right",
  Escape: "Escape",
  Enter: "Enter",
  Tab: "Tab",
  Backspace: "Backspace",
  Delete: "Delete",
  Insert: "Insert",
  Home: "Home",
  End: "End",
  PageUp: "PageUp",
  PageDown: "PageDown",
  PrintScreen: "PrintScreen",
  Pause: "Pause",
  ScrollLock: "ScrollLock",
  NumLock: "NumLock",
  Minus: "Minus",
  Equal: "Equal",
  BracketLeft: "BracketLeft",
  BracketRight: "BracketRight",
  Semicolon: "Semicolon",
  Quote: "Quote",
  Backquote: "Backquote",
  Backslash: "Backslash",
  Comma: "Comma",
  Period: "Period",
  Slash: "Slash",
};

/** Maps a browser `KeyboardEvent.code`/`key` to the core's key token. */
export function keyToken(event: KeyboardEvent): string | null {
  const code = event.code;
  if (code.startsWith("Key") && code.length === 4) {
    return code.slice(3).toUpperCase();
  }
  if (code.startsWith("Digit") && code.length === 6) {
    return code.slice(5);
  }
  if (code.startsWith("Numpad") && code.length === 7) {
    return `Num${code.slice(6)}`;
  }
  if (/^F([1-9]|1[0-9]|2[0-4])$/.test(code)) {
    return code;
  }
  if (code in KEY_NAMES) {
    return KEY_NAMES[code] ?? null;
  }
  const named = KEY_NAMES[event.key];
  if (named) return named;
  if (event.key.length === 1 && /[a-z0-9]/i.test(event.key)) {
    return event.key.toUpperCase();
  }
  return null;
}

/** Builds a canonical combo from a keydown event, or null if incomplete. */
export function comboFromEvent(event: KeyboardEvent): string | null {
  if (MODIFIER_KEYS.has(event.key)) return null;
  const token = keyToken(event);
  if (!token) return null;

  const parts: string[] = [];
  if (event.ctrlKey) parts.push("Ctrl");
  if (event.shiftKey) parts.push("Shift");
  if (event.altKey) parts.push("Alt");
  if (event.metaKey) parts.push("Super");
  if (parts.length === 0) {
    // A bare key would swallow normal typing when registered globally.
    return null;
  }
  parts.push(token);
  return parts.join("+");
}

/**
 * Attaches recording behaviour to `input`.
 *
 * @param input      the text field that shows the hotkey
 * @param onCapture  called with a candidate combo; return the accepted value
 *                   (already normalised) or null when it is invalid. While
 *                   recording, the input is readOnly so the user cannot type.
 * @param validate   async normaliser backed by the core; used as a fallback
 */
export function attachHotkeyInput(
  input: HTMLInputElement,
  onCapture: (combo: string) => Promise<string | null>,
): void {
  let recording = false;

  const start = (): void => {
    recording = true;
    input.readOnly = true;
    input.dataset.recording = "true";
    input.classList.add("recording");
  };

  const stop = (): void => {
    recording = false;
    input.readOnly = false;
    delete input.dataset.recording;
    input.classList.remove("recording");
  };

  input.addEventListener("focus", start);
  input.addEventListener("blur", stop);

  input.addEventListener(
    "keydown",
    (event) => {
      if (!recording) return;
      event.preventDefault();
      event.stopPropagation();

      if (event.key === "Escape") {
        stop();
        input.blur();
        return;
      }

      const combo = comboFromEvent(event);
      if (!combo) return;

      void onCapture(combo).then((accepted) => {
        if (!accepted) return;
        input.value = accepted;
        input.dataset.valid = "true";
        stop();
        input.blur();
      });
    },
    { capture: true },
  );
}
