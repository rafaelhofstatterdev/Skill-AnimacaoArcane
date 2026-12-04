#!/usr/bin/env python3
"""
Sobrepõe grade normalizada (0.0..1.0 a cada 0.05/0.10) nas pranchas pintadas
para mapear coordenadas exatas de pivôs, olhos, armas e camadas RGBA.

Uso:
  python3 scripts/debug_grid.py public/art/s01.png public/art/s02.png -o out/debug_coords_grid.png
"""

import argparse
import math
from pathlib import Path
from PIL import Image, ImageDraw


def main() -> int:
    parser = argparse.ArgumentParser(description="Overlay 0..1 coordinate grids on paintings.")
    parser.add_argument("images", nargs="+", help="Input PNG/JPG painting paths")
    parser.add_argument("-o", "--out", default="out/debug_coords_grid.png", help="Output grid PNG path")
    args = parser.parse_args()

    files = [Path(p) for p in args.images]
    cw, ch = 880, 492
    pad = 12
    cols = 2 if len(files) > 1 else 1
    rows = math.ceil(len(files) / cols)
    canvas = Image.new(
        "RGB",
        (cols * cw + (cols + 1) * pad, rows * ch + (rows + 1) * pad),
        (18, 20, 24),
    )

    for idx, fp in enumerate(files):
        im = Image.open(fp).convert("RGB").resize((cw, ch), Image.Resampling.LANCZOS)
        draw = ImageDraw.Draw(im)
        for k in range(1, 20):
            t = k * 0.05
            is_major = k % 2 == 0
            x = int(t * cw)
            y = int(t * ch)
            if is_major:
                col = (255, 220, 80)
                draw.line([(x, 0), (x, ch)], fill=col, width=1)
                draw.line([(0, y), (cw, y)], fill=col, width=1)
                draw.text((x + 2, 4), f"{t:.1f}", fill=(255, 240, 120))
                draw.text((4, y + 2), f"{t:.1f}", fill=(255, 240, 120))
            else:
                col = (120, 200, 255)
                for d in range(0, ch, 10):
                    draw.point((x, d), fill=col)
                for d in range(0, cw, 10):
                    draw.point((d, y), fill=col)
        draw.text((8, ch - 18), fp.name, fill=(255, 255, 255))
        r, c = idx // cols, idx % cols
        canvas.paste(im, (pad + c * (cw + pad), pad + r * (ch + pad)))

    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(out_path, format="PNG")
    print(f"[debug_grid] Saved {out_path} ({len(files)} images)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
