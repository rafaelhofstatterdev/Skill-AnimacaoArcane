import * as THREE from "three";

const MATTE_VERTEX = /* glsl */ `
uniform sampler2D uColorMap;
uniform float uDepthStrength;
uniform float uCurveDepth;
uniform vec4 uWindRegion;     // x0, y0, x1, y1 em UV
uniform float uWindTime;      // tempo quantizado on 2s
uniform float uWindAmp;
uniform vec4 uBreathRegion;   // cx, cy, rx, ry em UV
uniform float uBreathAmp;
uniform float uBreathPhase;
uniform float uVibration;

varying vec2 vUv;
varying vec3 vWorldPos;
varying float vWindMask;

float lumaOf(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

void main() {
  vUv = uv;
  vec3 pos = position;

  vec4 texSample = texture2D(uColorMap, uv);
  float lum = lumaOf(texSample.rgb);

  float edgeCurve = -uCurveDepth * ((uv.x - 0.5) * (uv.x - 0.5) + (uv.y - 0.5) * (uv.y - 0.5));
  pos.z += lum * uDepthStrength * texSample.a + edgeCurve;

  float wx = smoothstep(uWindRegion.x, uWindRegion.x + 0.04, uv.x) *
             (1.0 - smoothstep(uWindRegion.z - 0.02, uWindRegion.z, uv.x));
  float wy = smoothstep(uWindRegion.y, uWindRegion.y + 0.03, uv.y) *
             (1.0 - smoothstep(uWindRegion.w - 0.03, uWindRegion.w, uv.y));
  float windMask = wx * wy;
  vWindMask = windMask;

  if (uWindAmp > 0.0001 && windMask > 0.001) {
    float pin = smoothstep(uWindRegion.x, uWindRegion.x + 0.07, uv.x);
    float w1 = sin(uv.x * 22.0 - uWindTime * 6.5 + uv.y * 4.5);
    float w2 = cos(uv.x * 40.0 - uWindTime * 9.8 - uv.y * 6.8) * 0.45;
    pos.z += windMask * pin * uWindAmp * (w1 + w2);
    pos.y += windMask * pin * uWindAmp * 0.36 * sin(uv.x * 16.0 - uWindTime * 5.2);
  }

  if (uBreathAmp > 0.0001) {
    vec2 d = (uv - uBreathRegion.xy) / max(uBreathRegion.zw, vec2(0.01));
    float bMask = exp(-dot(d, d) * 1.4);
    pos.y += bMask * uBreathAmp * uBreathPhase;
    pos.z += bMask * uBreathAmp * 0.65 * uBreathPhase;
  }

  if (uVibration > 0.0001) {
    pos.y += sin(uv.x * 38.0 + uWindTime * 48.0) * uVibration;
  }

  vec4 worldPos = modelMatrix * vec4(pos, 1.0);
  vWorldPos = worldPos.xyz;
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const MATTE_FRAGMENT = /* glsl */ `
uniform sampler2D uColorMap;
uniform vec2 uTexelSize;
uniform vec3 uDynamicLightDir;
uniform vec3 uDynamicLightColor;
uniform float uDynamicLightAmp;
uniform vec3 uAmbientTint;
uniform float uExposure;
uniform float uOpacity;
uniform float uBoilAmp;
uniform float uBoilStep;
uniform float uFlashWhite;
uniform vec3 uFogColor;
uniform float uFogStrength;

varying vec2 vUv;
varying vec3 vWorldPos;
varying float vWindMask;

float lumaOf(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  vec2 uv = vUv;

  if (uBoilAmp > 0.0001) {
    float n1 = hash21(floor(uv * 28.0) + vec2(uBoilStep * 1.7, uBoilStep * 3.1)) - 0.5;
    float n2 = hash21(floor(uv * 28.0) + vec2(uBoilStep * 4.3, uBoilStep * 0.9)) - 0.5;
    uv += vec2(n1, n2) * uBoilAmp;
  }

  vec4 texel = texture2D(uColorMap, clamp(uv, 0.0, 1.0));
  float outAlpha = texel.a * uOpacity;
  if (outAlpha < 0.015) discard;

  vec3 base = texel.rgb;

  float lL = lumaOf(texture2D(uColorMap, clamp(uv - vec2(uTexelSize.x * 2.0, 0.0), 0.0, 1.0)).rgb);
  float lR = lumaOf(texture2D(uColorMap, clamp(uv + vec2(uTexelSize.x * 2.0, 0.0), 0.0, 1.0)).rgb);
  float lD = lumaOf(texture2D(uColorMap, clamp(uv - vec2(0.0, uTexelSize.y * 2.0), 0.0, 1.0)).rgb);
  float lU = lumaOf(texture2D(uColorMap, clamp(uv + vec2(0.0, uTexelSize.y * 2.0), 0.0, 1.0)).rgb);
  vec3 pseudoN = normalize(vec3((lL - lR) * 2.8, (lD - lU) * 2.8, 0.25));

  float ndl = max(dot(pseudoN, normalize(uDynamicLightDir)), 0.0);
  vec3 relit = base * uAmbientTint * uExposure;
  relit += base * uDynamicLightColor * ndl * uDynamicLightAmp;

  if (vWindMask > 0.01) {
    relit += vec3(0.42, 0.12, 0.03) * vWindMask * ndl * 0.85;
  }

  relit = mix(relit, uFogColor, clamp(uFogStrength, 0.0, 0.6));
  relit = mix(relit, vec3(1.5, 1.44, 1.32), clamp(uFlashWhite, 0.0, 1.0));

  gl_FragColor = vec4(relit, outAlpha);
}
`;

export interface Matte25DOptions {
  texture: THREE.Texture;
  depthStrength?: number;
  curveDepth?: number;
  exposure?: number;
  opacity?: number;
  transparent?: boolean;
  depthWrite?: boolean;
  blending?: THREE.Blending;
  ambientTint?: string;
  dynamicLightDir?: THREE.Vector3;
  dynamicLightColor?: string;
  dynamicLightAmp?: number;
  fogColor?: string;
  fogStrength?: number;
}

export function createMatte25DMaterial(opts: Matte25DOptions): THREE.ShaderMaterial {
  const img = opts.texture.image as { width?: number; height?: number } | undefined;
  const w = img?.width ?? 1280;
  const h = img?.height ?? 720;

  return new THREE.ShaderMaterial({
    vertexShader: MATTE_VERTEX,
    fragmentShader: MATTE_FRAGMENT,
    transparent: opts.transparent ?? false,
    depthWrite: opts.depthWrite ?? !(opts.transparent ?? false),
    blending: opts.blending ?? THREE.NormalBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColorMap: { value: opts.texture },
      uTexelSize: { value: new THREE.Vector2(1 / w, 1 / h) },
      uDepthStrength: { value: opts.depthStrength ?? 0.4 },
      uCurveDepth: { value: opts.curveDepth ?? 0.3 },
      uWindRegion: { value: new THREE.Vector4(0, 0, 0, 0) },
      uWindTime: { value: 0 },
      uWindAmp: { value: 0 },
      uBreathRegion: { value: new THREE.Vector4(0.45, 0.35, 0.25, 0.25) },
      uBreathAmp: { value: 0 },
      uBreathPhase: { value: 0 },
      uVibration: { value: 0 },
      uDynamicLightDir: {
        value: (opts.dynamicLightDir ?? new THREE.Vector3(0.7, -0.3, 0.6)).clone().normalize(),
      },
      uDynamicLightColor: { value: new THREE.Color(opts.dynamicLightColor ?? "#FF9233") },
      uDynamicLightAmp: { value: opts.dynamicLightAmp ?? 0.0 },
      uAmbientTint: { value: new THREE.Color(opts.ambientTint ?? "#FFFFFF") },
      uExposure: { value: opts.exposure ?? 1.0 },
      uOpacity: { value: opts.opacity ?? 1.0 },
      uBoilAmp: { value: 0.0 },
      uBoilStep: { value: 0.0 },
      uFlashWhite: { value: 0.0 },
      uFogColor: { value: new THREE.Color(opts.fogColor ?? "#101822") },
      uFogStrength: { value: opts.fogStrength ?? 0.0 },
    },
  });
}
