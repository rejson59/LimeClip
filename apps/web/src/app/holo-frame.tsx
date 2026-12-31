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
 * `bleed={false}` keeps the panel inside the column (no overhang past the
 * screen edge) — used for the floating hero window, which sits in the page
 * layout rather than sliding in from the side.
 *
 * Structure (outer -> inner):
 *   .holo-shell   layout box + all holo variables, NOT clipped
 *   .holo-glow    static blurred copy of the panel silhouette, behind it
 *   .holo-wrap    clipped trapezoid + glowing rim (gradient background)
 *   .holo-frame   1.5px inset, dark glass, same trapezoid clip
 *   .holo-cells   honeycomb tile, masked bottom-up (strong at the bottom)
 *   .holo-wash    lime tint + bottom-outer corner glow
 *   .holo-raster  horizontal scanlines + slow flicker
 *   .holo-shine   slow scan bar sweeping down
 *   .holo-content diagram
 *
 * `cut` is the chamfer run, measured in JS:
 *   cut = min(height, 45% of width, 240px)  -> always a true 45 deg.
 */
export function HoloFrame({
  side = "right",
  bleed = true,
  cutMax = 240,
  children,
}: {
  side?: Side;
  bleed?: boolean;
  cutMax?: number;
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
      // the chamfer must stay a true 45 deg cut: never taller than height,
      // never wider than 45% of the panel, never more than cutMax.
      // On narrow columns the tab's content padding is uniform (18px each
      // side at <=700px), and the diagonal only clears the content when
      // padding-left + padding-top >= cut: cap it at 36px there.
      const cap = bleed ? cutMax : w < 620 ? Math.min(cutMax, 36) : cutMax;
      const cut = Math.round(Math.min(h, w * 0.45, cap));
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
  }, [cutMax, bleed]);

  const style = { "--holo-cut": "120px" } as CSSProperties;

  return (
    <div
      ref={shellRef}
      className={`holo-shell holo-shell--${side}${bleed ? "" : " holo-shell--fit"}`}
      style={style}
    >
      <span className="holo-glow" aria-hidden="true">
        <i />
      </span>
      <div ref={wrapRef} className={`holo-wrap holo-wrap--${side}`}>
        <div ref={frameRef} className="holo-frame">
          <span className="holo-cells" aria-hidden="true" />
          <span className="holo-wash" aria-hidden="true" />
          <span className="holo-raster" aria-hidden="true" />
          <span className="holo-shine" aria-hidden="true" />
          <div className="holo-content">{children}</div>
        </div>
      </div>
    </div>
  );
}
