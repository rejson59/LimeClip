/**
 * Clip contracts: the evidence record produced by the capture core and the
 * share-link policies used by the web.
 *
 * Evidence semantics (from the REA tool-design skill): every clip carries
 * where it came from, when, how it was encoded, and how confident we are.
 */

import type {
  AudioTrackKind,
  CaptureSource,
  VideoCodec,
  VideoEncoderKind,
} from "./capture.ts";

export type ClipVisibility = "private" | "unlisted" | "public";

export type HighlightConfidence = "observed" | "inferred" | "uncertain";

export interface ClipTrigger {
  /** What caused the clip to be saved. */
  kind: "hotkey" | "auto-event" | "voice" | "bookmark" | "manual";
  /** Game event name for auto-clips, e.g. "kill", "ace", "clutch". */
  event?: string;
  /** Confidence for heuristic triggers (auto-event, voice). */
  confidence?: HighlightConfidence;
}

/** Metadata stored with every saved clip. */
export interface ClipEvidence {
  schemaVersion: 1;
  id: string;
  createdAt: string;
  durationMs: number;
  source: CaptureSource;
  encoder: VideoEncoderKind;
  codec: VideoCodec;
  width: number;
  height: number;
  fps: number;
  bitrateKbps: number;
  audioTracks: AudioTrackKind[];
  trigger: ClipTrigger;
  /** Size of the saved file in bytes. */
  sizeBytes: number;
}

/** Hard limits for share links. */
export const SHARE_LINK_TTL_DAYS = 14;
/** A link is extended by this many days every time it is viewed. */
export const SHARE_LINK_SLIDING_DAYS = 14;

export const SHARE_LINK_MAX_EXTENSIONS = 3;
export const SHARE_LINK_MAX_TTL_DAYS =
  SHARE_LINK_TTL_DAYS * (SHARE_LINK_MAX_EXTENSIONS + 1);

export interface ShareLinkPolicy {
  createdAt: string;
  /** Current expiry; extended on every view up to the cap. */
  expiresAt: string;
  /** Number of times the link was extended by a view. */
  extensions: number;
  revoked: boolean;
}

/** Returns the expiry for a brand-new share link. */
export function newShareLink(createdAt: Date): ShareLinkPolicy {
  return {
    createdAt: createdAt.toISOString(),
    expiresAt:
      new Date(createdAt.getTime() + SHARE_LINK_TTL_DAYS * 86_400_000)
        .toISOString(),
    extensions: 0,
    revoked: false,
  };
}

/**
 * "Smart expiry": a view extends the link by SHARE_LINK_SLIDING_DAYS,
 * capped at SHARE_LINK_MAX_TTL_DAYS from creation. Expired or revoked links
 * never extend. Pure function — the caller persists the result.
 */
export function extendShareLinkOnView(
  policy: ShareLinkPolicy,
  viewedAt: Date,
): ShareLinkPolicy {
  if (policy.revoked) return policy;
  if (viewedAt.getTime() > Date.parse(policy.expiresAt)) return policy;
  if (policy.extensions >= SHARE_LINK_MAX_EXTENSIONS) return policy;

  const createdMs = Date.parse(policy.createdAt);
  const capMs = createdMs + SHARE_LINK_MAX_TTL_DAYS * 86_400_000;
  const extendedMs = Math.min(
    Date.parse(policy.expiresAt) + SHARE_LINK_SLIDING_DAYS * 86_400_000,
    capMs,
  );

  return {
    ...policy,
    expiresAt: new Date(extendedMs).toISOString(),
    extensions: policy.extensions + 1,
  };
}

export function isShareLinkActive(
  policy: ShareLinkPolicy,
  now: Date,
): boolean {
  return !policy.revoked && now.getTime() <= Date.parse(policy.expiresAt);
}
