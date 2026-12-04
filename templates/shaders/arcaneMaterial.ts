import * as THREE from "three";

export interface ArcaneMaterialOptions {
  color: string;
  shadowTint?: string;
  keyDir?: THREE.Vector3;
  keyColor?: string;
  fillColor?: string;
  rimColor?: string;
  fogColor?: string;
  fogDensity?: number;
  brushMap: THREE.Texture;
  brushScale?: number;
  isSkin?: boolean;
  metallic?: number;
  emissive?: string;
  emissiveStrength?: number;
  rimPower?: number;
  rimStrength?: number;
  contourOnly?: boolean;
  contourColor?: string;
  side?: THREE.Side;
}

const VERTEX_SHADER = /* glsl */ `
varying vec3 vNormalW;
varying vec3 vWorldPos;
varying vec2 vUv;

void main() {
  vUv = uv;
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vWorldPos = worldPos.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const FRAGMENT_SHADER = /* glsl */ `
uniform vec3 uBaseColor;
uniform vec3 uShadowTint;
uniform vec3 uKeyDir;
uniform vec3 uKeyColor;
uniform vec3 uFillColor;
uniform vec3 uRimColor;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform sampler2D uBrushMap;
uniform float uBrushScale;
uniform float uIsSkin;
uniform float uMetallic;
uniform vec3 uEmissive;
uniform float uEmissiveStrength;
uniform float uRimPower;
uniform float uRimStrength;
uniform float uContourOnly;
uniform vec3 uContourColor;

varying vec3 vNormalW;
varying vec3 vWorldPos;
varying vec2 vUv;

void main() {
  vec3 N = normalize(vNormalW);
  vec3 V = normalize(cameraPosition - vWorldPos);
  vec3 L = normalize(uKeyDir);

  // Amostragem triplanar de pinceladas para funcionar em qualquer malha 3D/Extrude
  vec3 w = abs(N);
  w = pow(w, vec3(4.0));
  w /= max(w.x + w.y + w.z, 0.0001);
  vec3 bx = texture2D(uBrushMap, vWorldPos.zy * uBrushScale).rgb;
  vec3 by = texture2D(uBrushMap, vWorldPos.xz * uBrushScale).rgb;
  vec3 bz = texture2D(uBrushMap, vWorldPos.xy * uBrushScale).rgb;
  vec3 brushSample = bx * w.x + by * w.y + bz * w.z;

  float brushStroke = brushSample.g - 0.5;
  float brushWarmth = brushSample.r - 0.5;

  if (uContourOnly > 0.5) {
    float ndv = max(dot(N, V), 0.0);
    float edge = 1.0 - smoothstep(0.10, 0.36 + brushStroke * 0.10, ndv);
    vec3 col = mix(vec3(0.015, 0.012, 0.025), uContourColor * (1.45 + brushStroke * 0.4), edge);
    gl_FragColor = vec4(col, 1.0);
    return;
  }

  // Perturbação direcional da normal para quebrar suavidade artificial do 3D
  vec3 tangentPerturb = normalize(vec3(0.75, 0.45, -0.45));
  vec3 Np = normalize(N + tangentPerturb * (brushStroke * 0.22));

  float ndl = dot(Np, L);
  float termEdge = 0.03 + brushStroke * 0.11;
  float diffuseBand = smoothstep(termEdge - 0.16, termEdge + 0.16, ndl);

  // Variação pictórica sutil no albedo por pincelada
  vec3 paintedAlbedo = uBaseColor * (1.0 + brushWarmth * 0.12);
  paintedAlbedo += vec3(0.03, 0.01, -0.02) * brushWarmth;

  // Subsurface Scattering falso quente na faixa do terminador em pele
  float sssBand = uIsSkin * exp(-pow((ndl - 0.02) / 0.18, 2.0));
  vec3 sssColor = vec3(0.92, 0.30, 0.18) * sssBand * 0.46;

  // Sombras sempre coloridas (nunca cinza neutro) + fill direcional oposto
  float fillFactor = 0.35 + 0.65 * max(dot(Np, normalize(-L + vec3(0.0, 0.5, 0.3))), 0.0);
  vec3 shaded = paintedAlbedo * uShadowTint + paintedAlbedo * uFillColor * fillFactor * 0.45;
  vec3 lit = paintedAlbedo * uKeyColor * (0.42 + 0.85 * diffuseBand);
  vec3 baseShading = mix(shaded, lit, diffuseBand) + sssColor;

  // Especularidade estilizada (bloqueada em pele, pronunciada em metal gasto)
  vec3 H = normalize(L + V);
  float specExp = mix(22.0, 44.0, uMetallic);
  float specRaw = pow(max(dot(Np, H), 0.0), specExp);
  float specMask = smoothstep(0.42, 0.62, specRaw + brushStroke * 0.08);
  vec3 specCol = mix(uKeyColor, paintedAlbedo * 1.4 + uKeyColor * 0.6, uMetallic);
  vec3 spec = specCol * specMask * mix(0.07, 0.55, uMetallic);

  // Rim Light estilo Fortiche: forte e direcional (mais intensa contra a luz)
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), uRimPower);
  float rimMask = smoothstep(0.38, 0.62, fresnel + brushStroke * 0.09);
  float backBias = smoothstep(-0.55, 0.55, dot(V, -L));
  vec3 rim = uRimColor * rimMask * uRimStrength * (0.38 + 0.85 * backBias);

  vec3 color = baseShading + spec + rim + uEmissive * uEmissiveStrength;

  // Neblina exponencial atmosférica separando FG / MG / BG
  float dist = length(cameraPosition - vWorldPos);
  float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 1.35));
  color = mix(color, uFogColor, clamp(fogFactor, 0.0, 0.92));

  gl_FragColor = vec4(color, 1.0);
}
`;

export function createArcaneMaterial(opts: ArcaneMaterialOptions): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    side: opts.side ?? THREE.FrontSide,
    uniforms: {
      uBaseColor: { value: new THREE.Color(opts.color) },
      uShadowTint: { value: new THREE.Color(opts.shadowTint ?? "#141829") },
      uKeyDir: { value: (opts.keyDir ?? new THREE.Vector3(0.6, 0.7, 0.5)).clone().normalize() },
      uKeyColor: { value: new THREE.Color(opts.keyColor ?? "#FFE0B2") },
      uFillColor: { value: new THREE.Color(opts.fillColor ?? "#1F3042") },
      uRimColor: { value: new THREE.Color(opts.rimColor ?? "#89C2D9") },
      uFogColor: { value: new THREE.Color(opts.fogColor ?? "#0F1D2B") },
      uFogDensity: { value: opts.fogDensity ?? 0.04 },
      uBrushMap: { value: opts.brushMap },
      uBrushScale: { value: opts.brushScale ?? 0.85 },
      uIsSkin: { value: opts.isSkin ? 1.0 : 0.0 },
      uMetallic: { value: opts.metallic ?? 0.15 },
      uEmissive: { value: new THREE.Color(opts.emissive ?? "#000000") },
      uEmissiveStrength: { value: opts.emissiveStrength ?? 0.0 },
      uRimPower: { value: opts.rimPower ?? 2.8 },
      uRimStrength: { value: opts.rimStrength ?? 1.0 },
      uContourOnly: { value: opts.contourOnly ? 1.0 : 0.0 },
      uContourColor: { value: new THREE.Color(opts.contourColor ?? "#E62E2D") },
    },
  });
}
