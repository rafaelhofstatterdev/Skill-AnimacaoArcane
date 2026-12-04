#!/usr/bin/env python3
"""
Verifica tecnicamente o MP4 gerado (ffprobe, Y, contraste, RB, mean_mad por segmento)
e gera as 3 pranchas obrigatórias de inspeção visual:
  - verification_shots.png
  - verification_impact_strip.png
  - verification_motion_proof.png

Uso:
  python3 scripts/verify_output.py out/video.mp4
"""

import argparse
import json
import subprocess
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont


def probe(path: Path) -> dict:
    res = subprocess.run(
        ["ffprobe", "-v", "error", "-show_format", "-show_streams", "-of", "json", str(path)],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        check=True,
    )
    return json.loads(res.stdout.decode("utf-8"))


def decode_all_frames(path: Path, w: int, h: int) -> np.ndarray:
    res = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        check=True,
    )
    fb = w * h * 3
    n = len(res.stdout) // fb
    return np.frombuffer(res.stdout[: n * fb], dtype=np.uint8).reshape((n, h, w, 3))


def make_grid(frames: np.ndarray, indices: list[int], labels: list[str], cols: int, title: str, out_path: Path) -> None:
    cell_w, cell_h, hdr, pad, top = 430, 242, 24, 8, 38
    rows = max(1, (len(indices) + cols - 1) // cols)
    canvas = Image.new("RGB", (cols * cell_w + (cols + 1) * pad, top + rows * (cell_h + hdr + pad) + pad), (15, 16, 20))
    draw = ImageDraw.Draw(canvas)
    font = ImageFont.load_default()
    draw.text((pad, 10), title, fill=(240, 226, 195), font=font)

    for k, (idx, lbl) in enumerate(zip(indices, labels)):
        r, c = k // cols, k % cols
        x = pad + c * (cell_w + pad)
        y = top + r * (cell_h + hdr + pad)
        draw.rectangle([x, y, x + cell_w, y + hdr], fill=(28, 30, 36))
        draw.text((x + 6, y + 6), lbl, fill=(230, 232, 238), font=font)
        im = Image.fromarray(frames[idx]).resize((cell_w, cell_h), Image.Resampling.LANCZOS)
        canvas.paste(im, (x, y + hdr))

    out_path.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(out_path, format="PNG")


def main() -> int:
    parser = argparse.ArgumentParser(description="Verify rendered Arcane-style MP4 and emit inspection grids.")
    parser.add_argument("video", help="Path to rendered MP4")
    parser.add_argument("--out-dir", default="out", help="Directory to write verification PNGs")
    args = parser.parse_args()

    video_path = Path(args.video)
    out_dir = Path(args.out_dir)
    if not video_path.exists():
        print(f"Missing video: {video_path}", file=sys.stderr)
        return 1

    meta = probe(video_path)
    vstream = next(s for s in meta["streams"] if s["codec_type"] == "video")
    astream = next((s for s in meta["streams"] if s["codec_type"] == "audio"), None)
    w, h = int(vstream["width"]), int(vstream["height"])
    dur = float(meta["format"]["duration"])
    print(f"[verify] {video_path.name}: {w}x{h} fps={vstream['r_frame_rate']} dur={dur:.3f}s audio={astream['codec_name'] if astream else 'NONE'}")

    frames = decode_all_frames(video_path, w, h)
    n = len(frames)
    # Área ativa cinemascope se 1280x720 (y=85..635)
    active = (frames[:, 85:635, :, :] if h == 720 else frames).astype(np.float32)

    # Divisão em 5 segmentos iguais caso o roteiro não seja passado
    seg_len = max(1, n // 5)
    for k in range(5):
        s0 = k * seg_len
        s1 = n if k == 4 else (k + 1) * seg_len
        seg = active[s0:s1]
        luma = 0.2126 * seg[..., 0] + 0.7152 * seg[..., 1] + 0.0722 * seg[..., 2]
        p5, p95 = float(np.percentile(luma, 5)), float(np.percentile(luma, 95))
        rb = float((seg[..., 0] - seg[..., 2]).mean())
        mads = np.abs(seg[1:] - seg[:-1]).mean(axis=(1, 2, 3)) if len(seg) > 1 else np.array([0.0])
        print(f"  Seg{k+1} (F{s0:03d}-F{s1-1:03d}): Y={luma.mean():5.1f} contrast={p95-p5:5.1f} RB={rb:+5.1f} mean_mad={mads.mean():5.2f} max_mad={mads.max():6.2f}")

    sample_idx = [min(n - 1, int(i * (n - 1) / 19)) for i in range(20)]
    sample_lbl = [
        f"F{idx:04d} t={idx/24:.2f}s Y={(0.2126*active[idx,...,0]+0.7152*active[idx,...,1]+0.0722*active[idx,...,2]).mean():.0f}"
        for idx in sample_idx
    ]
    make_grid(frames, sample_idx, sample_lbl, 4, f"Amostra Geral ({video_path.name})", out_dir / "verification_shots.png")

    # Tira 1:1 ao redor do ponto de maior movimento (pico de MAD)
    all_mads = np.abs(active[1:] - active[:-1]).mean(axis=(1, 2, 3)) if n > 1 else np.array([0.0])
    peak_f = int(np.argmax(all_mads)) + 1
    strip_start = max(0, min(n - 16, peak_f - 6))
    strip_idx = list(range(strip_start, min(n, strip_start + 16)))
    strip_lbl = [f"F{idx:04d} dMAD={float(all_mads[idx-1]) if idx>0 else 0.0:.1f}" for idx in strip_idx]
    make_grid(frames, strip_idx, strip_lbl, 4, f"Tira 1:1 Pico de Acao (F{strip_start}-F{strip_idx[-1]})", out_dir / "verification_impact_strip.png")

    # Prova de movimento em 4 blocos (4 quadros por bloco)
    motion_idx = [min(n - 1, int(i * (n - 1) / 15)) for i in range(16)]
    motion_lbl = [f"F{idx:04d} dMAD={float(all_mads[idx-1]) if idx>0 else 0.0:.1f}" for idx in motion_idx]
    make_grid(frames, motion_idx, motion_lbl, 4, f"Prova de Movimento ({video_path.name})", out_dir / "verification_motion_proof.png")
    print(f"[verify] Saved verification sheets in {out_dir}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
