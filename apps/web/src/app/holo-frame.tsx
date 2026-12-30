"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

type Side = "left" | "right";

/**
 * Hologram frame: trapezoid whose ONLY slanted side is cut at 45 degrees
 * ("/" like the slice cut in the logo), with a translucent honeycomb
 * texture that fades from bottom (strong) to top (invisible).
 *
 * The cut length must equal the frame height to stay a true 45 deg, so the
 * height is measured and published as `--holo-h` (mapped to `--sk` in CSS).
 *
 * Layers (outer -> inner):
 *   .holo-wrap   clipped trapezoid + thin gradient rim (background)
 *   .holo-frame  inset 1.5px, clipped trapezoid, dark glass base
 *   .holo-cells  honeycomb tile, masked by the bottom-up gradient
 *   .holo-wash   lime tint, same gradient as the cells and the rim
 *   .holo-shine  slow scan bar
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

    const sync = () => {
      const h = frame.getBoundingClientRect().height;
      if (h > 0) wrap.style.setProperty("--holo-h", `${Math.round(h)}px`);
    };

    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(frame);
    return () => ro.disconnect();
  }, []);

  const style = { "--holo-h": "240px" } as CSSProperties;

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
