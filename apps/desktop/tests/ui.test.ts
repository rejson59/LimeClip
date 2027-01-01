import { test } from "node:test";
import assert from "node:assert/strict";

import { formatBytes, formatRelative, storage } from "../src/ui/format.ts";
import { comboFromEvent, keyToken } from "../src/ui/hotkey-input.ts";

/** Minimal KeyboardEvent stand-in (the real one is not available under Node). */
function keyEvent(
  code: string,
  key: string,
  mods: { ctrl?: boolean; shift?: boolean; alt?: boolean; meta?: boolean } = {},
): KeyboardEvent {
  return {
    code,
    key,
    ctrlKey: Boolean(mods.ctrl),
    shiftKey: Boolean(mods.shift),
    altKey: Boolean(mods.alt),
    metaKey: Boolean(mods.meta),
  } as KeyboardEvent;
}

test("bytes are formatted for the clip list", () => {
  assert.equal(formatBytes(0), "0 MB");
  assert.equal(formatBytes(512 * 1024), "512 KB");
  assert.equal(formatBytes(5 * 1024 * 1024), "5.0 MB");
  assert.equal(formatBytes(3 * 1024 * 1024 * 1024), "3.00 GB");
});

test("relative timestamps describe the recent past", () => {
  const now = Date.now();
  assert.equal(formatRelative(now), "teraz");
  assert.equal(formatRelative(now - 5 * 60_000), "5 min temu");
  assert.equal(formatRelative(now - 3 * 3_600_000), "3 godz. temu");
  assert.equal(formatRelative(0), "");
});

test("storage survives an unavailable localStorage", () => {
  // Under Node there is no localStorage at all; helpers must not throw.
  assert.equal(storage.get("missing"), null);
  storage.set("limeclip.test", "dark");
});

test("hotkey recorder builds canonical combos", () => {
  assert.equal(comboFromEvent(keyEvent("KeyC", "c", { ctrl: true, shift: true })), "Ctrl+Shift+C");
  assert.equal(comboFromEvent(keyEvent("F9", "F9", { alt: true })), "Alt+F9");
  assert.equal(comboFromEvent(keyEvent("PrintScreen", "PrintScreen", { ctrl: true })), "Ctrl+PrintScreen");
  assert.equal(comboFromEvent(keyEvent("Digit5", "5", { ctrl: true })), "Ctrl+5");
  assert.equal(comboFromEvent(keyEvent("ArrowUp", "ArrowUp", { ctrl: true })), "Ctrl+Up");
  assert.equal(comboFromEvent(keyEvent("Numpad3", "3", { ctrl: true })), "Ctrl+Num3");
});

test("a bare key or a lone modifier is never a global hotkey", () => {
  assert.equal(comboFromEvent(keyEvent("KeyC", "c")), null);
  assert.equal(comboFromEvent(keyEvent("ControlLeft", "Control", { ctrl: true })), null);
  assert.equal(comboFromEvent(keyEvent("ShiftLeft", "Shift", { shift: true })), null);
});

test("key tokens cover letters, digits and function keys", () => {
  assert.equal(keyToken(keyEvent("KeyA", "a")), "A");
  assert.equal(keyToken(keyEvent("Digit7", "7")), "7");
  assert.equal(keyToken(keyEvent("F12", "F12")), "F12");
  assert.equal(keyToken(keyEvent("Space", " ")), "Space");
  assert.equal(keyToken(keyEvent("Escape", "Escape")), "Escape");
});
