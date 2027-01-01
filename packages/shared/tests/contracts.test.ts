import { test } from "node:test";
import assert from "node:assert/strict";

import {
  BUFFER_SECONDS_DEFAULT,
  BUFFER_SECONDS_MAX,
  BUFFER_SECONDS_MIN,
  CLIP_SECONDS_DEFAULT,
  CLIP_SECONDS_MAX,
  CLIP_SECONDS_MIN,
  FPS_DEFAULT,
  FPS_MAX,
  FPS_MIN,
  BITRATE_KBPS_DEFAULT,
  BITRATE_KBPS_MAX,
  BITRATE_KBPS_MIN,
  HOTKEY_DEFAULT,
  HOTKEY_MAX_LEN,
  defaultCaptureSettings,
  validateCaptureSettings,
  type CaptureSettings,
} from "../src/capture.ts";
import {
  SHARE_LINK_MAX_TTL_DAYS,
  SHARE_LINK_SLIDING_DAYS,
  SHARE_LINK_TTL_DAYS,
  extendShareLinkOnView,
  isShareLinkActive,
  newShareLink,
} from "../src/clip.ts";

const source = { kind: "monitor" as const, id: "0", label: "Monitor 1" };

test("limits are internally consistent", () => {
  assert.ok(BUFFER_SECONDS_MIN <= BUFFER_SECONDS_DEFAULT);
  assert.ok(BUFFER_SECONDS_DEFAULT <= BUFFER_SECONDS_MAX);
  assert.ok(CLIP_SECONDS_MIN <= CLIP_SECONDS_DEFAULT);
  assert.ok(CLIP_SECONDS_DEFAULT <= CLIP_SECONDS_MAX);
  assert.ok(FPS_MIN <= FPS_DEFAULT && FPS_DEFAULT <= FPS_MAX);
  assert.ok(BITRATE_KBPS_MIN <= BITRATE_KBPS_DEFAULT);
  assert.ok(BITRATE_KBPS_DEFAULT <= BITRATE_KBPS_MAX);
});

test("default capture settings pass validation", () => {
  const settings = defaultCaptureSettings(source);
  assert.equal(settings.alwaysRecord, true);
  assert.equal(settings.bufferSeconds, BUFFER_SECONDS_DEFAULT);
  assert.equal(validateCaptureSettings(settings).ok, true);
});

test("buffer and clip bounds are enforced before allocation", () => {
  const base = defaultCaptureSettings(source);
  const tooShort: CaptureSettings = { ...base, bufferSeconds: 5 };
  const tooLong: CaptureSettings = { ...base, bufferSeconds: 601 };
  const clipLongerThanBuffer: CaptureSettings = {
    ...base,
    bufferSeconds: 30,
    clipSeconds: 45,
  };
  assert.equal(validateCaptureSettings(tooShort).ok, false);
  assert.equal(validateCaptureSettings(tooLong).ok, false);
  const overlap = validateCaptureSettings(clipLongerThanBuffer);
  assert.equal(overlap.ok, false);
  assert.ok(overlap.errors.some((e) => e.startsWith("clipSeconds:")));
});

test("fps and bitrate must be integers inside limits", () => {
  const base = defaultCaptureSettings(source);
  const badFps: CaptureSettings = { ...base, fps: 59.94 };
  const badBitrate: CaptureSettings = { ...base, bitrateKbps: 100 };
  assert.equal(validateCaptureSettings(badFps).ok, false);
  assert.equal(validateCaptureSettings(badBitrate).ok, false);
});

test("capture source and buffer storage are validated", () => {
  const base = defaultCaptureSettings(source);
  const noSource = { ...base, source: undefined } as unknown as CaptureSettings;
  const badStorage = { ...base, bufferStorage: "tape" } as unknown as
    CaptureSettings;
  assert.equal(validateCaptureSettings(noSource).ok, false);
  assert.equal(validateCaptureSettings(badStorage).ok, false);
});

test("the clip hotkey is required and bounded", () => {
  const base = defaultCaptureSettings(source);
  assert.equal(base.hotkey, HOTKEY_DEFAULT);
  const empty = { ...base, hotkey: "  " };
  assert.equal(validateCaptureSettings(empty).ok, false);
  const tooLong = { ...base, hotkey: "x".repeat(HOTKEY_MAX_LEN + 1) };
  assert.equal(validateCaptureSettings(tooLong).ok, false);
  const custom = { ...base, hotkey: "Ctrl+Shift+F9" };
  assert.equal(validateCaptureSettings(custom).ok, true);
});

test("new share link lasts SHARE_LINK_TTL_DAYS", () => {
  const created = new Date("2026-01-01T00:00:00.000Z");
  const link = newShareLink(created);
  assert.equal(link.extensions, 0);
  assert.equal(link.revoked, false);
  const days = (Date.parse(link.expiresAt) - created.getTime()) / 86_400_000;
  assert.equal(days, SHARE_LINK_TTL_DAYS);
  assert.equal(isShareLinkActive(link, new Date("2026-01-10T00:00:00.000Z")), true);
  assert.equal(isShareLinkActive(link, new Date("2026-01-16T00:00:00.000Z")), false);
});

test("a view extends the link, capped at the maximum lifetime", () => {
  const created = new Date("2026-01-01T00:00:00.000Z");
  let link = newShareLink(created);

  for (let i = 0; i < 5; i += 1) {
    const viewAt = new Date(Date.parse(link.expiresAt) - 86_400_000);
    link = extendShareLinkOnView(link, viewAt);
  }

  assert.equal(link.extensions, 3);
  const lifetimeDays =
    (Date.parse(link.expiresAt) - created.getTime()) / 86_400_000;
  assert.equal(SHARE_LINK_SLIDING_DAYS, SHARE_LINK_TTL_DAYS);
  assert.equal(lifetimeDays, SHARE_LINK_MAX_TTL_DAYS);
});

test("expired and revoked links never extend", () => {
  const created = new Date("2026-01-01T00:00:00.000Z");
  const link = newShareLink(created);
  const afterExpiry = new Date("2026-03-01T00:00:00.000Z");
  assert.deepEqual(extendShareLinkOnView(link, afterExpiry), link);

  const revoked = { ...link, revoked: true };
  const beforeExpiry = new Date("2026-01-05T00:00:00.000Z");
  assert.deepEqual(extendShareLinkOnView(revoked, beforeExpiry), revoked);
});
