import * as THREE from "three";
import { mulberry32 } from "../engine/timeline";

/**
 * Gera textura procedural de pinceladas direcionais (óleo/guache Fortiche) em Canvas 512x512.
 * R: direção / variação quente-fria; G: altura da pincelada para perturbar normal; B: micro-grão de tela.
 */
export function createBrushTexture(seed = 42): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const rand = mulberry32(seed);

  ctx.fillStyle = "rgb(128,128,128)";
  ctx.fillRect(0, 0, size, size);

  // Pinceladas largas de base (bloqueio pictórico)
  for (let i = 0; i < 650; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 26 + rand() * 68;
    const wid = 6 + rand() * 14;
    const ang = -0.38 + (rand() - 0.5) * 0.55;
    const val = Math.floor(85 + rand() * 86);
    const r = Math.max(0, Math.min(255, val + Math.floor((rand() - 0.5) * 28)));
    const g = val;
    const b = Math.max(0, Math.min(255, val + Math.floor((rand() - 0.5) * 24)));

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.fillStyle = `rgba(${r},${g},${b},0.35)`;
    ctx.beginPath();
    ctx.roundRect(-len * 0.5, -wid * 0.5, len, wid, wid * 0.4);
    ctx.fill();
    ctx.restore();
  }

  // Pinceladas finas de cerda (direcionalidade visível no terminador e áreas médias)
  for (let i = 0; i < 1600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 14 + rand() * 34;
    const wid = 1.4 + rand() * 3.0;
    const ang = -0.35 + (rand() - 0.5) * 0.42;
    const bright = rand() > 0.5 ? Math.floor(165 + rand() * 80) : Math.floor(25 + rand() * 70);

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.fillStyle = `rgba(${bright},${bright},${bright},0.28)`;
    ctx.fillRect(-len * 0.5, -wid * 0.5, len, wid);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Gera pintura de fundo da Aurora Socialista (céu e nuvens pintadas a pincel + gradiente dramático).
 */
export function createDawnSkyTexture(seed = 1917): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const rand = mulberry32(seed);

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, "#101826");
  grad.addColorStop(0.32, "#2A2438");
  grad.addColorStop(0.58, "#7D2C26");
  grad.addColorStop(0.78, "#D4692E");
  grad.addColorStop(0.92, "#F6C86E");
  grad.addColorStop(1.0, "#FFF2C2");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Nuvens em faixas horizontais pintadas com pincel largo
  for (let i = 0; i < 420; i++) {
    const y = rand() * h * 0.85;
    const x = rand() * w;
    const rx = 35 + rand() * 140;
    const ry = 6 + rand() * 20;
    const nearHorizon = y / h;
    let color = "rgba(42, 34, 58, 0.25)";
    if (nearHorizon > 0.65) {
      color = rand() > 0.45 ? "rgba(255, 224, 140, 0.24)" : "rgba(218, 86, 46, 0.28)";
    } else if (nearHorizon > 0.42) {
      color = rand() > 0.5 ? "rgba(182, 68, 48, 0.25)" : "rgba(68, 38, 56, 0.28)";
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((rand() - 0.5) * 0.14);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Halo solar pintado central-esquerdo
  const sunX = w * 0.5;
  const sunY = h * 0.82;
  const sunGrad = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 260);
  sunGrad.addColorStop(0.0, "rgba(255, 251, 224, 0.95)");
  sunGrad.addColorStop(0.25, "rgba(255, 214, 118, 0.65)");
  sunGrad.addColorStop(0.65, "rgba(228, 96, 44, 0.22)");
  sunGrad.addColorStop(1.0, "rgba(228, 96, 44, 0.0)");
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
