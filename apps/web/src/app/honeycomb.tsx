/**
 * Honeycomb texture generator.
 *
 * Produces a seamless SVG tile of SMALL single-line flat-top hexagons.
 * The same tile is used as the texture of the hero "hologram wall" and of
 * every feature hologram, so the whole page shares one honeycomb language.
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

const TILE_R = 10; // small cells
export const HONEY_TILE_WIDTH = 3 * TILE_R; // 30
export const HONEY_TILE_HEIGHT = Number((Math.sqrt(3) * TILE_R).toFixed(2)); // 17.32

function honeyTileSvg(r: number): string {
  const tileW = 3 * r;
  const tileH = Number((Math.sqrt(3) * r).toFixed(2));
  const polys = buildCells(r)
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
    `<svg xmlns="http://www.w3.org/2000/svg" width="${tileW}" height="${tileH}" viewBox="0 0 ${tileW} ${tileH}">` +
    `<defs><clipPath id="c"><rect width="${tileW}" height="${tileH}"/></clipPath></defs>` +
    `<g clip-path="url(#c)">${polys}</g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/** CSS `url(...)` of the seamless small-cell honeycomb tile. */
export const HONEY_TILE_URI = honeyTileSvg(TILE_R);
