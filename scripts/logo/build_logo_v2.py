#!/usr/bin/env python3
"""Build the LimeClip logo (final) from the selected v1 artwork.

Steps (deterministic, numpy + Pillow only):
  1. Measure the generated v1 background colour and separate the lime slice
     (bright) from its glow halo (dim, green).
  2. Re-composite the slice onto a PURE black background (0, 0, 0).
  3. Trim the skin/albedo ring off the STRAIGHT CUT edge: the generated art
     carries the green skin + white pith band across the flat bottom too.
     The slice is cut on the flesh line (CUT_LINE), so the flat edge shows
     pure flesh (wedges + membranes) and only the rind cross-section at the
     two corners. A synthetic glow replaces the old bottom halo.
  4. Rotate the slice upside down and tilt it ~45 degrees around the centre.

Orientation: the v1 slice is a dome (flat edge down). The final mark is the
dome upside down, tilted 45 degrees — rotation ROTATION_DEG from the source.
   225 deg = tilt one way (rejected v2)
   135 deg = tilt the other way (CHOSEN final logo)
"""

from __future__ import annotations

import sys
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

SRC = "assets/logo/limeclip-logo-source.png"
OUT = "assets/logo/limeclip-logo.png"
ROTATION_DEG = 135.0

SLICE_LOW = 120.0   # luminance below -> background/halo
SLICE_HIGH = 180.0  # luminance above -> solid slice
GLOW_BIAS = 3.0     # margin below which residual texture is clipped to black
GLOW_SIGMA = 45.0   # px, fade distance of the halo on the 2048 canvas
GLOW_GAIN = 5.0     # envelope gain: halo fades to 0 away from the slice

CUT_LINE = 1190.0   # y of the flat cut edge = last flesh row of the source
CUT_FEATHER = 1.5   # px, anti-alias width of the new cut
HALO_SYNTH = 0.36   # synthetic bottom halo gain (calibrated to the v1 halo)
LIME = np.array([155.0, 243.0, 47.0], dtype=np.float32)


def smoothstep(lo: float, hi: float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - lo) / (hi - lo), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def main() -> int:
    im = Image.open(SRC).convert("RGB")
    a = np.asarray(im).astype(np.float32)
    h, w, _ = a.shape
    lum = a.max(2)
    yy = np.arange(h, dtype=np.float32)[:, None]

    ring = np.concatenate([
        a[:60].reshape(-1, 3), a[-60:].reshape(-1, 3),
        a[:, :60].reshape(-1, 3), a[:, -60:].reshape(-1, 3),
    ])
    bg = np.median(ring, axis=0)
    print(f"canvas {w}x{h} measured bg {bg.round(1).tolist()}")

    mask_orig = smoothstep(SLICE_LOW, SLICE_HIGH, lum)
    glow_orig = np.clip(a - bg - GLOW_BIAS, 0.0, 255.0)

    # -- step 3: cut the skin/pith band off the straight edge --------------
    ys, xs = np.nonzero(lum > 100)
    print(f"source slice bbox x[{xs.min()},{xs.max()}] "
          f"y[{ys.min()},{ys.max()}], cut at y={CUT_LINE:g}")
    cutw = 1.0 - smoothstep(CUT_LINE - CUT_FEATHER, CUT_LINE + CUT_FEATHER, yy)
    mask = mask_orig * cutw

    # halo above the cut comes from the source; below the cut it is synthesised
    above = 1.0 - smoothstep(CUT_LINE - 2.0, CUT_LINE + 2.0, yy)
    below = 1.0 - above
    m_img = Image.fromarray((mask * 255.0).round().astype(np.uint8), "L")
    env = np.asarray(
        m_img.filter(ImageFilter.GaussianBlur(GLOW_SIGMA))
    ).astype(np.float32) / 255.0
    # fade the source halo to black away from the slice (kills bg texture)
    fade = np.clip(env * GLOW_GAIN, 0.0, 1.0)
    halo_synth = env[..., None] * HALO_SYNTH * LIME * (1.0 - mask[..., None])
    # fade the synthetic halo to zero well before the canvas border
    xx = np.arange(w, dtype=np.float32)[None, :]
    edge = np.minimum(np.minimum(xx, (w - 1) - xx),
                      np.minimum(yy, (h - 1) - yy))
    halo_synth *= smoothstep(60.0, 300.0, edge)[..., None]

    out = a * mask[..., None]
    out += glow_orig * (1.0 - mask_orig[..., None]) * above[..., None] \
        * fade[..., None]
    out += halo_synth * below[..., None]
    out = np.clip(out, 0.0, 255.0)

    clean = Image.fromarray(out.round().astype(np.uint8), "RGB")
    clean_path = Path(tempfile.gettempdir()) / "limeclip-logo-clean.png"
    clean.save(clean_path)
    print(f"intermediate clean canvas -> {clean_path}")

    # -- step 4: rotate, recentre, save ------------------------------------
    rot = clean.rotate(-ROTATION_DEG, resample=Image.BICUBIC, center=(w / 2, h / 2))
    rot_arr = np.asarray(rot)
    canvas = np.zeros((h, w, 3), np.uint8)
    lit = rot_arr.max(2) > 0
    canvas[lit] = rot_arr[lit]

    lum2 = canvas.max(2)
    ys, xs = np.nonzero(lum2 > 40)
    dx = w // 2 - (int(xs.min()) + int(xs.max())) // 2
    dy = h // 2 - (int(ys.min()) + int(ys.max())) // 2
    shifted = np.zeros_like(canvas)
    src_y0, src_y1 = max(0, -dy), min(h, h - dy)
    src_x0, src_x1 = max(0, -dx), min(w, w - dx)
    shifted[src_y0 + dy:src_y1 + dy, src_x0 + dx:src_x1 + dx] = \
        canvas[src_y0:src_y1, src_x0:src_x1]

    Image.fromarray(shifted, "RGB").save(OUT, optimize=True)
    print(f"wrote {OUT} (rotation {ROTATION_DEG:g} deg, recentred by {dx},{dy})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
