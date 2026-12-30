"use client";

import { useEffect, useRef, useState } from "react";

type Geo = { w: number; h: number };

const MAX_W = 820;

/**
 * The hero hologram: a translucent lime "tab" sliding in from behind the
 * right edge of the screen. Geometry is computed on resize so the slant is
 * ALWAYS 45 degrees in screen pixels (cut length == wall height), the same
 * angle as the slice cut in the logo:
 *
 *   (s, 0) ──────────── (W, 0)   ← top edge starts at x = s
 *      \                  │
 *       \  honeycomb      │      ← right side is the screen edge (90 deg)
 *        \  wall          │
 *   (0, H) ──────────── (W, H)
 *
 * The honeycomb grid, the lime tint and the rim share one vertical gradient:
 * strong at the bottom, fading to transparent toward the top.
 */
export function HologramWall({ hostSelector = ".hero" }: { hostSelector?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [geo, setGeo] = useState<Geo>({ w: 520, h: 420 });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const host = el.closest(hostSelector) ?? el.parentElement;
    if (!host) return;

    const sync = () => {
      const hostH = host.getBoundingClientRect().height;
      const cssW = parseFloat(getComputedStyle(el).width) || MAX_W;
      const w = Math.min(cssW, MAX_W);
      // A 45 deg cut needs cut length == wall height. Keep the flat top
      // edge at least ~40% of the width so the wall reads as a tab, not a
      // thin wedge, and never let it exceed the hero height.
      const h = Math.min(Math.round(hostH * 0.92), Math.round(w * 0.6));
      setGeo((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
    };

    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(host);
    return () => ro.disconnect();
  }, [hostSelector]);

  const { w, h } = geo;
  const s = h; // 45 deg
  const rim = 1.5;
  const outer = `polygon(${s}px 0, ${w}px 0, ${w}px ${h}px, 0 ${h}px)`;
  const inner = `polygon(${s}px ${rim}px, ${w - rim}px ${rim}px, ${w - rim}px ${h - rim}px, ${rim}px ${h - rim}px)`;

  return (
    <div
      ref={ref}
      className="holo-wall"
      style={{ height: h }}
      aria-hidden="true"
    >
      <div className="holo-wall-rim" style={{ clipPath: outer }} />
      <div className="holo-wall-pattern" style={{ clipPath: inner }} />
    </div>
  );
}
