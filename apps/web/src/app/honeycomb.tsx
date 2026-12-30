/**
 * Honeycomb hologram: SMALL single-line hexagons on a proper flat-top lattice,
 * with a few lit cells for the sci-fi glass effect. Geometry is computed here
 * so the tiling is exact. Rendered in ONE place only (hero).
 */
const R = 17; // circumradius of one hexagon (small cells)
const TILE_W = 3 * R; // 51
const TILE_H = Math.sqrt(3) * R; // ~29.44

function hexPoints(cx: number, cy: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i += 1) {
    const angle = (Math.PI / 3) * i; // flat-top: vertex at 0 deg (right)
    pts.push(
      `${(cx + R * Math.cos(angle)).toFixed(2)},${(cy + R * Math.sin(angle)).toFixed(2)}`,
    );
  }
  return pts.join(" ");
}

type Cell = { cx: number; cy: number; lit: 0 | 1 | 2 };

// Lattice: columns every 1.5R, rows every TILE_H, odd columns offset by TILE_H/2.
// Draw a margin of cells so cells crossing the tile edge are complete.
const CELLS: Cell[] = (() => {
  const out: Cell[] = [];
  for (let ix = -1; ix <= 2; ix += 1) {
    for (let iy = -1; iy <= 3; iy += 1) {
      const cx = ix * 1.5 * R;
      const cy = iy * TILE_H + (Math.abs(ix) % 2 === 1 ? TILE_H / 2 : 0);
      const lit = ((ix * 7 + iy * 13) % 11 + 11) % 11;
      out.push({ cx, cy, lit: lit < 2 ? 2 : lit < 5 ? 1 : 0 });
    }
  }
  return out;
})();

export function Honeycomb({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      aria-hidden="true"
      focusable="false"
      width="100%"
      height="100%"
      viewBox="0 0 1440 760"
      preserveAspectRatio="xMidYMin slice"
    >
      <defs>
        <pattern
          id="honey"
          width={TILE_W}
          height={TILE_H}
          patternUnits="userSpaceOnUse"
        >
          {CELLS.map((c, i) => (
            <polygon
              key={i}
              points={hexPoints(c.cx, c.cy)}
              fill={
                c.lit === 2
                  ? "rgba(155,255,61,0.14)"
                  : c.lit === 1
                    ? "rgba(155,255,61,0.05)"
                    : "none"
              }
              stroke="#9bff3d"
              strokeOpacity={c.lit === 2 ? 0.85 : 0.42}
              strokeWidth="1"
              strokeLinejoin="round"
            />
          ))}
        </pattern>
        <radialGradient id="honeyFade" cx="64%" cy="26%" r="66%">
          <stop offset="0%" stopColor="#9bff3d" stopOpacity="1" />
          <stop offset="42%" stopColor="#9bff3d" stopOpacity="0.72" />
          <stop offset="78%" stopColor="#9bff3d" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#9bff3d" stopOpacity="0" />
        </radialGradient>
        <mask id="honeyMask">
          <rect width="1440" height="760" fill="url(#honeyFade)" />
        </mask>
      </defs>
      <rect width="1440" height="760" fill="url(#honey)" mask="url(#honeyMask)" />
    </svg>
  );
}
