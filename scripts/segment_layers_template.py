#!/usr/bin/env python3
"""
Biblioteca e template para decompor pranchas pintadas (16:9) em camadas RGBA independentes
com bordas suaves (feathered alpha), separação cromática segura e inpainting de fundo.

Adapte os polígonos normalizados (lidos em out/debug_coords_grid.png) para o seu projeto.
"""

from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter


def load_rgb(path: Path) -> np.ndarray:
    return np.array(Image.open(path).convert("RGB"), dtype=np.uint8)


def poly_mask(h: int, w: int, pts_norm: list[tuple[float, float]], feather: float = 4.0) -> np.ndarray:
    m = Image.new("L", (w, h), 0)
    draw = ImageDraw.Draw(m)
    draw.polygon([(p[0] * w, p[1] * h) for p in pts_norm], fill=255)
    if feather > 0:
        m = m.filter(ImageFilter.GaussianBlur(radius=feather))
    return np.array(m, dtype=np.float32) / 255.0


def ellipse_mask(
    h: int, w: int, cx: float, cy: float, rx: float, ry: float, feather: float = 4.0
) -> np.ndarray:
    m = Image.new("L", (w, h), 0)
    draw = ImageDraw.Draw(m)
    draw.ellipse([(cx - rx) * w, (cy - ry) * h, (cx + rx) * w, (cy + ry) * h], fill=255)
    if feather > 0:
        m = m.filter(ImageFilter.GaussianBlur(radius=feather))
    return np.array(m, dtype=np.float32) / 255.0


def blur_mask(mask: np.ndarray, radius: float) -> np.ndarray:
    im = Image.fromarray(np.clip(mask * 255.0, 0, 255).astype(np.uint8), mode="L")
    return np.array(im.filter(ImageFilter.GaussianBlur(radius=radius)), dtype=np.float32) / 255.0


def inpaint_diffusion(
    rgb: np.ndarray,
    hole_mask: np.ndarray,
    blur_sigma: float = 14.0,
    darken_hole: float = 1.0,
) -> np.ndarray:
    """
    Preenche áreas removidas interpolando pelas 3 direções (esq->dir, dir->esq, cima->baixo)
    para evitar buracos pretos quando personagens ou objetos frontais se movem.
    """
    h, w, _ = rgb.shape
    out = rgb.astype(np.float32).copy()
    valid = hole_mask < 0.30

    acc = np.zeros_like(out)
    w_sum = np.zeros((h, w, 1), dtype=np.float32)

    for direction in (1, -1):
        xs = range(w) if direction == 1 else range(w - 1, -1, -1)
        last = np.zeros((h, 3), dtype=np.float32)
        dist = np.full((h,), 1e4, dtype=np.float32)
        for x in xs:
            v = valid[:, x]
            last[v] = out[v, x]
            dist[v] = 0.0
            dist[~v] += 1.0
            wt = 1.0 / (1.0 + dist * dist * 0.015)
            acc[:, x] += last * wt[:, None]
            w_sum[:, x, 0] += wt

    last_row = np.zeros((w, 3), dtype=np.float32)
    dist_y = np.full((w,), 1e4, dtype=np.float32)
    for y in range(h):
        v = valid[y, :]
        last_row[v] = out[y, v]
        dist_y[v] = 0.0
        dist_y[~v] += 1.0
        wt = 0.9 / (1.0 + dist_y * dist_y * 0.02)
        acc[y, :] += last_row * wt[:, None]
        w_sum[y, :, 0] += wt

    filled = (acc / np.maximum(w_sum, 1e-5)) * darken_hole
    filled_blur = np.array(
        Image.fromarray(np.clip(filled, 0, 255).astype(np.uint8)).filter(
            ImageFilter.GaussianBlur(radius=blur_sigma)
        ),
        dtype=np.float32,
    )
    blend = np.clip(hole_mask[..., None], 0.0, 1.0)
    return np.clip(out * (1.0 - blend) + filled_blur * blend, 0, 255).astype(np.uint8)


def split_neon_colors_on_black(rgb: np.ndarray) -> dict[str, np.ndarray]:
    """
    Separa traços neon carmesim, ouro e azul-cobalto sobre fundo preto.
    REGRA CRÍTICA: sempre dar clip(0,1) em CADA fator antes de multiplicar
    (evita negativo * negativo = positivo) e usar g*1.65 para separar carmesim de ouro.
    """
    f = rgb.astype(np.float32)
    r, g, b = f[..., 0], f[..., 1], f[..., 2]
    cmax = np.maximum(np.maximum(r, g), b)
    gate = np.clip((cmax - 30.0) / 34.0, 0.0, 1.0)

    red = np.clip((r - g * 1.65 - 12.0) / 32.0, 0.0, 1.0) * np.clip((r - b * 1.4 - 18.0) / 32.0, 0.0, 1.0) * gate
    gold = np.clip((r - b - 46.0) / 42.0, 0.0, 1.0) * np.clip((g - 52.0) / 45.0, 0.0, 1.0) * (1.0 - red) * gate
    blue = np.clip((b - r - 24.0) / 36.0, 0.0, 1.0) * np.clip((b - g - 12.0) / 30.0, 0.0, 1.0) * gate
    return {"red": blur_mask(red, 0.6), "gold": blur_mask(gold, 0.6), "blue": blur_mask(blue, 0.6)}


def save_rgba(rgb: np.ndarray, alpha: np.ndarray, out_path: Path) -> Path:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    a = np.clip(alpha * 255.0, 0, 255).astype(np.uint8)
    Image.fromarray(np.dstack([rgb, a]), mode="RGBA").save(out_path, format="PNG")
    return out_path


def save_rgb(rgb: np.ndarray, out_path: Path) -> Path:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(rgb, mode="RGB").save(out_path, format="PNG")
    return out_path


def build_preview(layer_paths: list[Path], out_preview: Path) -> None:
    cols = 4
    cw, ch = 420, 236
    pad, hdr = 8, 22
    rows = max(1, (len(layer_paths) + cols - 1) // cols)
    canvas = Image.new("RGB", (cols * cw + (cols + 1) * pad, rows * (ch + hdr) + (rows + 1) * pad), (22, 24, 28))
    draw = ImageDraw.Draw(canvas)

    checker = Image.new("RGB", (cw, ch), (40, 44, 52))
    cdraw = ImageDraw.Draw(checker)
    for y in range(0, ch, 16):
        for x in range(0, cw, 16):
            if ((x // 16) + (y // 16)) % 2 == 0:
                cdraw.rectangle([x, y, x + 15, y + 15], fill=(58, 62, 72))

    for i, p in enumerate(layer_paths):
        r, c = i // cols, i % cols
        x = pad + c * (cw + pad)
        y = pad + r * (ch + hdr + pad)
        draw.text((x + 4, y + 3), p.name, fill=(235, 225, 195))
        im = Image.open(p).convert("RGBA")
        im.thumbnail((cw, ch), Image.Resampling.LANCZOS)
        tile = checker.copy()
        tile.paste(im, ((cw - im.width) // 2, (ch - im.height) // 2), im)
        canvas.paste(tile, (x, y + hdr))

    out_preview.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(out_preview, format="PNG")
    print(f"[segment] Saved preview {out_preview} ({len(layer_paths)} layers)")
