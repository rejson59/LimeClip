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
 * Geometry (CSS, clip-path):
 *   right -> polygon(cut 0, 100% 0, 100% 100%, 0 100%, 0 cut)
 *   left  -> polygon(0 0, 100% 0, 100% calc(100% - cut), calc(100% - cut) 100%, 0 100%)
 * where `cut` is the horizontal run of the chamfer. A 45 deg chamfer needs
 * the same run on both axes, so `cut` is derived from the measured height:
 * cut = min(height, 45% of width, 240px) — a true 45 deg that spans the
 * panel height when it is wide (the "wall" look, same as the hero).
 */
export function HoloFrame({
  side = "right",
  children,
}: {
  side?: Side;
  children: ReactNode;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const frame = frameRef.current;
    if (!wrap || !frame) return;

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
      wrap.style.setProperty("--holo-cut", `${cut}px`);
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
    <div ref={wrapRef} className={`holo-wrap holo-wrap--${side}`} style={style}>
      <div ref={frameRef} className="holo-frame">
        <span className="holo-cells" aria-hidden="true" />
        <span className="holo-wash" aria-hidden="true" />
        <span className="holo-shine" aria-hidden="true" />
        <div className="holo-content">{children}</div>
      </div>
    </div>
  );
}
