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
      const cs = getComputedStyle(el);
      // --run: how far the wall keeps going past the screen edge
      // (clamp(40px, 6vw, 96px) — resolved here in px)
      const run = Math.min(96, Math.max(40, window.innerWidth * 0.06));
      const cssW = parseFloat(cs.width) || MAX_W + run;
      const w = Math.min(cssW, MAX_W + run);
      // visible width (the part past the edge is never seen)
      const visible = Math.max(240, w - run);
      // A 45 deg cut needs cut length == wall height. Keep the flat top
      // edge at least ~40% of the visible width so the wall reads as a
      // tab, not a thin wedge, and never let it exceed the hero height.
      const h = Math.min(Math.round(hostH * 0.92), Math.round(visible * 0.6));
      setGeo((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
    };

    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(host);
    return () => ro.disconnect();
  }, [hostSelector]);

  const { w, h } = geo;
  const s = h; // outer cut run == height -> 45 deg
  const rim = 1.5;
  // outer: (s,0) -> (w,0) -> (w,h) -> (0,h); the diagonal is the line x + y = s
  const outer = `polygon(${s}px 0, ${w}px 0, ${w}px ${h}px, 0 ${h}px)`;
  // inner: every edge inset by `rim`; the diagonal stays parallel:
  // x + y = s + rim * sqrt(2), so intersections with the inset edges are
  // at s + rim * (sqrt(2) - 1) along the top / left edges.
  const o = rim * (Math.SQRT2 - 1);
  const inner = `polygon(${(s + o).toFixed(2)}px ${rim}px, ${w - rim}px ${rim}px, ${w - rim}px ${h - rim}px, ${rim}px ${h - rim}px, ${rim}px ${(s + o).toFixed(2)}px)`;

  return (
    <div
      ref={ref}
      className="holo-wall"
      style={{ height: h }}
      aria-hidden="true"
    >
      <div className="holo-wall-glow" aria-hidden="true">
        <i style={{ clipPath: outer }} />
      </div>
      <div className="holo-wall-rim" style={{ clipPath: outer }} />
      <div className="holo-wall-glass" style={{ clipPath: inner }} />
      <div className="holo-wall-pattern" style={{ clipPath: inner }} />
      <div className="holo-wall-raster" style={{ clipPath: inner }} />
    </div>
  );
}
