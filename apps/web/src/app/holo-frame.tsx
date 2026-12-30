import type { CSSProperties, ReactNode } from "react";
import { HONEY_TILE_URI } from "./honeycomb";

type Side = "left" | "right";

/**
 * Hologram frame: a trapezoid with ONE slanted side and the honeycomb
 * texture inside. `side` picks which edge is slanted so consecutive frames
 * can mirror each other.
 */
export function HoloFrame({
  side = "right",
  children,
}: {
  side?: Side;
  children: ReactNode;
}) {
  const inner: CSSProperties = {
    backgroundImage: HONEY_TILE_URI,
  };
  return (
    <div className={`holo-wrap holo-wrap--${side}`}>
      <div className={`holo-frame holo-frame--${side}`}>
        <div className="holo-inner" style={inner}>
          <span className="holo-shine" aria-hidden="true" />
          {children}
        </div>
      </div>
    </div>
  );
}
