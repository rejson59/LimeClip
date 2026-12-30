"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

type Side = "left" | "right";

/**
 * Hologram panel: a tab sliding out from behind the screen edge.
 *
 *   side="right"  panel sits on the right, text on the left
 *                 straight side = right screen edge (bleeds past it),
 *                 45 deg cut on the INNER (left) corner, "/" like the logo
 *   side="left"   mirrored: straight side = left screen edge,
 *                 45 deg cut on the INNER (right) corner, same "/" slant
 *
 * Structure (outer -> inner):
 *   .holo-shell   layout box + all holo variables, NOT clipped
 *   .holo-glow    static blurred copy of the panel silhouette, behind it
 *   .holo-edge    emissive hairline along the 45 deg cut
 *   .holo-wrap    clipped trapezoid + glowing rim (gradient background)
 *   .holo-frame   1.5px inset, dark glass, same trapezoid clip
 *   .holo-cells   honeycomb tile, masked bottom-up (strong at the bottom)
 *   .holo-wash    lime tint + bottom-outer corner glow
 *   .holo-raster  horizontal scanlines + slow flicker
 *   .holo-ticks   data ticks along the bottom edge
 *   .holo-shine   slow scan bar sweeping down
 *   .holo-content diagram
 *
 * `cut` is the chamfer run, measured in JS:
 *   cut = min(height, 45% of width, 240px)  -> always a true 45 deg.
 */
export function HoloFrame({
  side = "right",
  children,
}: {
  side?: Side;
  children: ReactNode;
}) {
  const shellRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const shell = shellRef.current;
    const wrap = wrapRef.current;
    const frame = frameRef.current;
    if (!shell || !wrap || !frame) return;

    let raf = 0;
    let last = 0;
    const sync = () => {
      const h = frame.getBoundingClientRect().height;
      const w = wrap.getBoundingClientRect().width;
      if (h <= 0 || w <= 0) return;
      const cut = Math.round(Math.min(h, w * 0.45, 240));
      // the cut also drives content padding, so ignore 1px jitter to keep
      // the ResizeObserver from oscillating
      if (Math.abs(cut - last) < 2) return;
      last = cut;
      shell.style.setProperty("--holo-cut", `${cut}px`);
    };
    const schedule = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(sync);
    };

    schedule();
    const ro = new ResizeObserver(schedule);
    ro.observe(frame);
    ro.observe(wrap);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  const style = { "--holo-cut": "120px" } as CSSProperties;

  return (
    <div
      ref={shellRef}
      className={`holo-shell holo-shell--${side}`}
      style={style}
    >
      <span className="holo-glow" aria-hidden="true">
        <i />
      </span>
      <span className="holo-edge" aria-hidden="true" />
      <div ref={wrapRef} className={`holo-wrap holo-wrap--${side}`}>
        <div ref={frameRef} className="holo-frame">
          <span className="holo-cells" aria-hidden="true" />
          <span className="holo-wash" aria-hidden="true" />
          <span className="holo-raster" aria-hidden="true" />
          <span className="holo-ticks" aria-hidden="true" />
          <span className="holo-shine" aria-hidden="true" />
          <div className="holo-content">{children}</div>
        </div>
      </div>
    </div>
  );
}
