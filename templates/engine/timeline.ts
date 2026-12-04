import { CadenceMode, HoldWindow } from "../core/types";

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash1D(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return (x - Math.floor(x)) * 2.0 - 1.0;
}

export function smoothNoise1D(x: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return hash1D(i) * (1 - u) + hash1D(i + 1) * u;
}

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function easeOutCubic(t: number): number {
  const u = clamp01(t);
  return 1 - Math.pow(1 - u, 3);
}

export function easeInCubic(t: number): number {
  const u = clamp01(t);
  return u * u * u;
}

export function easeInOutQuart(t: number): number {
  const u = clamp01(t);
  return u < 0.5 ? 8 * u * u * u * u : 1 - Math.pow(-2 * u + 2, 4) / 2;
}

/** Curva firme com leve overshoot (4-7%) para poses-chave estilo Fortiche. */
export function overshootOut(t: number, amount = 0.055): number {
  const u = clamp01(t);
  if (u === 0 || u === 1) return u;
  const s = 1.0 + amount * 14.0;
  const x = u - 1;
  return 1 + (s + 1) * x * x * x + s * x * x;
}

/**
 * Avalia o tempo de animação com cadência híbrida Arcane:
 * - Câmera e partículas rápidas sempre rodam em 1s (24 fps).
 * - Atuação/VFX 2D rodam em 2s (12 fps) exceto durante override de alta velocidade.
 * - Hold windows travam o ator por alguns frames antes de impactos ou viradas.
 */
export function evaluateArcaneTime(
  localFrame: number,
  fps: number,
  channel: "camera" | "actor_pose" | "vfx_2d" | "particles_3d",
  mode: CadenceMode,
  angularVelocityRadPerSec = 0,
  holdWindows: HoldWindow[] = []
): number {
  if (channel === "camera" || channel === "particles_3d" || mode === "on_1s") {
    return localFrame / fps;
  }

  for (const h of holdWindows) {
    if (localFrame >= h.startFrame && localFrame <= h.endFrame) {
      return h.startFrame / fps;
    }
  }

  if (mode === "hold") {
    return 0;
  }

  if (angularVelocityRadPerSec > 3.5) {
    return localFrame / fps;
  }

  const quantizedFrame = Math.floor(localFrame / 2) * 2;
  return quantizedFrame / fps;
}
