/**
 * Honeycomb generators.
 *
 *  - `Honeycomb`  — big hologram mesh in the hero (small single-line hexagons).
 *  - `HONEY_TILE_URI` — the same lattice as a tiny seamless SVG tile, used as
 *    the texture inside every `HoloFrame`.
 *
 * Geometry is computed here so the tiling is exact (flat-top hexagons).
 */

type Cell = { cx: number; cy: number; lit: 0 | 1 | 2 };

function buildCells(r: number): Cell[] {
  const tileH = Math.sqrt(3) * r;
  const out: Cell[] = [];
  for (let ix = -1; ix <= 2; ix += 1) {
    for (let iy = -1; iy <= 3; iy += 1) {
      const cx = ix * 1.5 * r;
      const cy = iy * tileH + (Math.abs(ix) % 2 === 1 ? tileH / 2 : 0);
      const lit = (((ix * 7 + iy * 13) % 11) + 11) % 11;
      out.push({ cx, cy, lit: lit < 2 ? 2 : lit < 5 ? 1 : 0 });
    }
  }
  return out;
}

function hexPoints(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i += 1) {
    const angle = (Math.PI / 3) * i;
    pts.push(
      `${(cx + r * Math.cos(angle)).toFixed(2)},${(cy + r * Math.sin(angle)).toFixed(2)}`,
    );
  }
  return pts.join(" ");
}

/* ------------------------------------------------------------------ */
/* Seamless tile for the hologram texture (one small cell, r = 10)     */
/* ------------------------------------------------------------------ */
function honeyTileSvg(): string {
  const r = 10;
  const tileW = 3 * r; // 30
  const tileH = Math.sqrt(3) * r; // 17.32
  const cells = buildCells(r);
  const polys = cells
    .map((c) => {
      const fill =
        c.lit === 2
          ? "rgba(155,255,61,0.16)"
          : c.lit === 1
            ? "rgba(155,255,61,0.06)"
            : "none";
      const op = c.lit === 2 ? 0.75 : 0.4;
      return `<polygon points="${hexPoints(c.cx, c.cy, r)}" fill="${fill}" stroke="#9bff3d" stroke-opacity="${op}" stroke-width="0.9"/>`;
    })
    .join("");
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${tileW}" height="${tileH.toFixed(2)}" viewBox="0 0 ${tileW} ${tileH.toFixed(2)}">` +
    `<defs><clipPath id="c"><rect width="${tileW}" height="${tileH.toFixed(2)}"/></clipPath></defs>` +
    `<g clip-path="url(#c)">${polys}</g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/** CSS `url(...)` of the seamless honeycomb texture (single small cells). */
export const HONEY_TILE_URI = honeyTileSvg();

/* ------------------------------------------------------------------ */
/* Hero hologram                                                        */
/* ------------------------------------------------------------------ */
const R = 17;
const TILE_W = 3 * R;
const TILE_H = Math.sqrt(3) * R;
const CELLS = buildCells(R);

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
              points={hexPoints(c.cx, c.cy, R)}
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
