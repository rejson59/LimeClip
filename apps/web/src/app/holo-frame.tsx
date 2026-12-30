"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

type Side = "left" | "right";

/**
 * Hologram frame: trapezoid whose ONLY slanted side is cut at 45 degrees
 * (the same angle as the slice cut in the logo), with the honeycomb texture
 * inside. The cut length must equal the frame height to stay a true 45 deg,
 * so the height is measured and published as `--holo-h`.
 *
 * `side` picks which edge carries the diagonal:
 *   right -> top-right corner stays square, bottom-right is cut away
 *   left  -> top-left stays square, bottom-left is cut away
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
    <div
      ref={wrapRef}
      className={`holo-wrap holo-wrap--${side}`}
      style={style}
    >
      <div ref={frameRef} className={`holo-frame holo-frame--${side}`}>
        <div className="holo-inner">
          <span className="holo-shine" aria-hidden="true" />
          {children}
        </div>
      </div>
    </div>
  );
}
