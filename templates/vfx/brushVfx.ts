import { mulberry32 } from "../engine/timeline";

export interface BrushStampSet {
  smokeDark: HTMLCanvasElement;
  fireOuter: HTMLCanvasElement;
  fireMid: HTMLCanvasElement;
  fireCore: HTMLCanvasElement;
  emberWarm: HTMLCanvasElement;
  emberCool: HTMLCanvasElement;
}

/**
 * Gera carimbo irregular de guache/fumaça com bordas secas e textura de cerda (zero círculo vetorial liso).
 */
function makeGouachePuffStamp(
  baseRgb: [number, number, number],
  edgeRgb: [number, number, number],
  size: number,
  seed: number
): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  const rand = mulberry32(seed);
  const cx = size * 0.5;
  const cy = size * 0.5;

  // Camada externa irregular com pinceladas sobrepostas
  for (let i = 0; i < 26; i++) {
    const ang = (i / 26) * Math.PI * 2 + (rand() - 0.5) * 0.35;
    const dist = (0.1 + rand() * 0.24) * size;
    const rx = (0.14 + rand() * 0.16) * size;
    const ry = (0.10 + rand() * 0.14) * size;
    ctx.save();
    ctx.translate(cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist);
    ctx.rotate(ang + (rand() - 0.5) * 0.6);
    ctx.fillStyle = `rgba(${edgeRgb[0]},${edgeRgb[1]},${edgeRgb[2]},${0.32 + rand() * 0.35})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Núcleo denso de tinta
  for (let i = 0; i < 18; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = rand() * 0.14 * size;
    const rx = (0.13 + rand() * 0.14) * size;
    const ry = (0.10 + rand() * 0.12) * size;
    ctx.save();
    ctx.translate(cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist);
    ctx.rotate(rand() * Math.PI);
    ctx.fillStyle = `rgba(${baseRgb[0]},${baseRgb[1]},${baseRgb[2]},${0.55 + rand() * 0.35})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Riscos secos internos para textura de cerda
  ctx.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 18; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 10 + rand() * 24;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rand() * Math.PI);
    ctx.fillStyle = `rgba(0,0,0,${0.08 + rand() * 0.18})`;
    ctx.fillRect(-len * 0.5, -1, len, 2);
    ctx.restore();
  }
  ctx.globalCompositeOperation = "source-over";
  return c;
}

function makeEmberStamp(coreHex: string, haloRgba: string, size = 48): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  const half = size * 0.5;
  const g = ctx.createRadialGradient(half, half, 1, half, half, half);
  g.addColorStop(0, coreHex);
  g.addColorStop(0.35, haloRgba);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

export function createBrushStamps(): BrushStampSet {
  return {
    smokeDark: makeGouachePuffStamp([26, 20, 22], [14, 12, 16], 160, 11),
    fireOuter: makeGouachePuffStamp([222, 68, 28], [168, 36, 18], 160, 22),
    fireMid: makeGouachePuffStamp([255, 204, 72], [244, 134, 34], 140, 33),
    fireCore: makeGouachePuffStamp([255, 250, 220], [255, 226, 130], 110, 44),
    emberWarm: makeEmberStamp("#FFF3C4", "rgba(255,132,36,0.55)"),
    emberCool: makeEmberStamp("#D6F3FF", "rgba(92,172,216,0.45)"),
  };
}

/**
 * Desenha um traço caligráfico de pincel seco (espessura variável e falhas de cerda)
 * em vez de linhas vetoriais uniformes.
 */
export function strokeDryBrushCurve(
  ctx: CanvasRenderingContext2D,
  points: Array<[number, number]>,
  color: string,
  baseWidth: number,
  seed: number,
  alpha = 0.9
): void {
  if (points.length < 2) return;
  const rand = mulberry32(seed);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineCap = "round";

  const bristles = 5;
  for (let b = 0; b < bristles; b++) {
    const offScale = (b - (bristles - 1) * 0.5) * (baseWidth * 0.22);
    ctx.globalAlpha = alpha * (0.45 + rand() * 0.55);
    ctx.lineWidth = Math.max(1.0, baseWidth * (0.18 + rand() * 0.28));
    ctx.beginPath();
    for (let i = 0; i < points.length; i++) {
      const [px, py] = points[i];
      const jitterX = (rand() - 0.5) * baseWidth * 0.28 + offScale;
      const jitterY = (rand() - 0.5) * baseWidth * 0.28 + offScale * 0.6;
      if (i === 0) ctx.moveTo(px + jitterX, py + jitterY);
      else ctx.lineTo(px + jitterX, py + jitterY);
    }
    ctx.stroke();
  }
  ctx.restore();
}
