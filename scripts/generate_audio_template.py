#!/usr/bin/env python3
"""
Primitivas de síntese procedural de áudio cinematográfico (48 kHz estéreo, 16-bit WAV)
para sincronizar batidas, silêncios dramáticos, impactos e acordes aos frames exatos.
"""

import argparse
import wave
from pathlib import Path
import numpy as np


SR = 48000


def envelope_ar(t: np.ndarray, t0: float, attack: float, decay: float) -> np.ndarray:
    rel = t - t0
    out = np.zeros_like(t)
    ma = (rel >= 0.0) & (rel < attack)
    md = rel >= attack
    if attack > 0:
        out[ma] = rel[ma] / attack
    out[md] = np.exp(-(rel[md] - attack) / max(1e-4, decay))
    return out


def add_metallic_hit(buf_l: np.ndarray, buf_r: np.ndarray, t: np.ndarray, hit_t: float, gain: float = 0.4) -> None:
    env = envelope_ar(t, hit_t, 0.002, 0.35)
    clang = (
        0.52 * np.sin(2 * np.pi * 220.0 * t)
        + 0.38 * np.sin(2 * np.pi * 518.0 * t)
        + 0.25 * np.sin(2 * np.pi * 1140.0 * t)
    ) * env
    sub = np.sin(2 * np.pi * (110.0 * np.exp(-7.0 * np.maximum(0.0, t - hit_t))) * t) * env * 0.45
    buf_l += (clang * 1.02 + sub) * gain
    buf_r += (clang * 0.96 + sub) * gain


def add_explosion_boom(buf_l: np.ndarray, buf_r: np.ndarray, t: np.ndarray, rng: np.random.Generator, hit_t: float) -> None:
    boom_env = envelope_ar(t, hit_t, 0.005, 0.55)
    pitch = 135.0 * np.exp(-6.5 * np.maximum(0.0, t - hit_t)) + 38.0
    boom = np.sin(2 * np.pi * pitch * np.maximum(0.0, t - hit_t)) * boom_env * 0.85
    noise = rng.normal(0.0, 1.0, len(t))
    blast = np.convolve(noise, np.ones(10) / 10.0, mode="same") * envelope_ar(t, hit_t, 0.004, 0.25) * 0.65
    buf_l += boom + blast
    buf_r += boom + blast


def save_wav_stereo(left: np.ndarray, right: np.ndarray, out_path: Path) -> None:
    stereo = np.stack([left, right], axis=1)
    peak = np.max(np.abs(stereo))
    if peak > 0:
        stereo = np.tanh(stereo / max(1.0, peak * 0.85)) * 0.84
    pcm = np.clip(stereo * 32767.0, -32768, 32767).astype(np.int16)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(out_path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate procedural synced 48kHz WAV.")
    parser.add_argument("-d", "--duration", type=float, default=10.0)
    parser.add_argument("-o", "--out", default="out/audio_10s.wav")
    args = parser.parse_args()

    rng = np.random.default_rng(1917)
    n = int(SR * args.duration)
    t = np.linspace(0.0, args.duration, n, endpoint=False)
    left = np.zeros(n, dtype=np.float64)
    right = np.zeros(n, dtype=np.float64)

    # Exemplo base: drone inicial + impactos + acorde final
    drone_env = np.clip(t / 0.4, 0.0, 1.0) * np.clip((args.duration * 0.55 - t) / 0.25, 0.0, 1.0)
    drone = (0.20 * np.sin(2 * np.pi * 55.0 * t) + 0.12 * np.sin(2 * np.pi * 82.4 * t)) * drone_env
    left += drone
    right += drone
    add_metallic_hit(left, right, t, args.duration * 0.58)
    add_explosion_boom(left, right, t, rng, args.duration * 0.60)

    out_path = Path(args.out)
    save_wav_stereo(left, right, out_path)
    print(f"[audio] Saved {out_path} ({args.duration}s @ {SR}Hz)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
