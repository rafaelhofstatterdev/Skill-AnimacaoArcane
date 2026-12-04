import * as THREE from "three";

const POST_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const POST_FRAGMENT = /* glsl */ `
uniform sampler2D tDiffuse;
uniform vec2 uTexelSize;
uniform float uFrame;
uniform float uPainterlyStrength;
uniform float uEdgeStrength;
uniform float uBloomStrength;
uniform float uHalationStrength;
uniform float uGrainStrength;
uniform vec3 uSplitShadow;
uniform vec3 uSplitHighlight;

varying vec2 vUv;

float luma(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

// Tone mapping ACES Filmic aproximado (Narkowicz)
vec3 acesFilm(vec3 x) {
  float a = 2.51;
  float b = 0.03;
  float c = 2.43;
  float d = 0.59;
  float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

// Kuwahara 4 quadrantes leve com guarda de detalhe para não borrar olhos/bordas finas
vec3 kuwaharaPainterly(vec2 uv) {
  vec3 m[4];
  vec3 s[4];
  for (int i = 0; i < 4; i++) {
    m[i] = vec3(0.0);
    s[i] = vec3(0.0);
  }
  // 4 quadrantes 2x2 deslocados por 1.4 texels (pincelada limpa sem derreter feições)
  vec2 offsets[4];
  offsets[0] = vec2(-1.0, -1.0);
  offsets[1] = vec2( 1.0, -1.0);
  offsets[2] = vec2(-1.0,  1.0);
  offsets[3] = vec2( 1.0,  1.0);

  for (int q = 0; q < 4; q++) {
    vec2 dir = offsets[q] * uTexelSize * 1.35;
    vec3 c0 = texture2D(tDiffuse, uv).rgb;
    vec3 c1 = texture2D(tDiffuse, uv + vec2(dir.x, 0.0)).rgb;
    vec3 c2 = texture2D(tDiffuse, uv + vec2(0.0, dir.y)).rgb;
    vec3 c3 = texture2D(tDiffuse, uv + dir).rgb;
    m[q] = (c0 + c1 + c2 + c3) * 0.25;
    s[q] = (c0*c0 + c1*c1 + c2*c2 + c3*c3) * 0.25 - m[q]*m[q];
  }

  float minVar = 1e6;
  vec3 best = m[0];
  for (int q = 0; q < 4; q++) {
    float v = s[q].r + s[q].g + s[q].b;
    if (v < minVar) {
      minVar = v;
      best = m[q];
    }
  }
  return best;
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  // Aberração cromática radial sutil apenas nos 20% externos da lente
  vec2 fromCenter = vUv - 0.5;
  float r2 = dot(fromCenter, fromCenter);
  vec2 caOffset = fromCenter * r2 * 0.0045;

  vec3 baseCenter = texture2D(tDiffuse, vUv).rgb;
  float rChan = texture2D(tDiffuse, vUv + caOffset).r;
  float bChan = texture2D(tDiffuse, vUv - caOffset).b;
  vec3 chroma = vec3(rChan, baseCenter.g, bChan);

  // Mistura pintura Kuwahara mantendo nitidez onde a variação já é alta
  vec3 painted = kuwaharaPainterly(vUv);
  vec3 color = mix(chroma, painted, uPainterlyStrength);

  // Sobel seletivo em luminância para contorno pictórico sutil
  vec2 d = uTexelSize * 1.1;
  float tl = luma(texture2D(tDiffuse, vUv + vec2(-d.x,  d.y)).rgb);
  float tr = luma(texture2D(tDiffuse, vUv + vec2( d.x,  d.y)).rgb);
  float bl = luma(texture2D(tDiffuse, vUv + vec2(-d.x, -d.y)).rgb);
  float br = luma(texture2D(tDiffuse, vUv + vec2( d.x, -d.y)).rgb);
  float l  = luma(texture2D(tDiffuse, vUv + vec2(-d.x,  0.0)).rgb);
  float r  = luma(texture2D(tDiffuse, vUv + vec2( d.x,  0.0)).rgb);
  float t  = luma(texture2D(tDiffuse, vUv + vec2( 0.0,  d.y)).rgb);
  float b  = luma(texture2D(tDiffuse, vUv + vec2( 0.0, -d.y)).rgb);
  float gx = -tl - 2.0*l - bl + tr + 2.0*r + br;
  float gy = -tl - 2.0*t - tr + bl + 2.0*b + br;
  float edgeMag = smoothstep(0.18, 0.55, sqrt(gx*gx + gy*gy));
  color *= (1.0 - edgeMag * uEdgeStrength);

  // Bloom seletivo + Halation quente ao redor de altas luzes (HDR > 0.85)
  vec3 bloomAccum = vec3(0.0);
  vec3 halationAccum = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    float ang = float(i) * 0.785398;
    vec2 dir = vec2(cos(ang), sin(ang));
    vec3 s1 = texture2D(tDiffuse, vUv + dir * uTexelSize * 6.0).rgb;
    vec3 s2 = texture2D(tDiffuse, vUv + dir * uTexelSize * 14.0).rgb;
    float w1 = max(0.0, luma(s1) - 0.82);
    float w2 = max(0.0, luma(s2) - 0.88);
    bloomAccum += s1 * w1 + s2 * w2 * 0.65;
    halationAccum += vec3(1.0, 0.34, 0.14) * (w1 * 0.5 + w2 * 0.85);
  }
  color += (bloomAccum / 8.0) * uBloomStrength;
  color += (halationAccum / 8.0) * uHalationStrength;

  // Tone mapping ACES + Split-toning (sombra vs destaque)
  color = acesFilm(color);
  float lum = luma(color);
  color = mix(color * uSplitShadow, color, smoothstep(0.0, 0.45, lum));
  color += uSplitHighlight * smoothstep(0.55, 1.0, lum) * 0.12;

  // Vinheta orgânica cinematográfica
  float vig = 1.0 - smoothstep(0.32, 0.92, r2 * 2.1);
  color *= mix(0.68, 1.0, vig);

  // Grão fílmico determinístico 24 fps
  float grain = (hash12(gl_FragCoord.xy + vec2(uFrame * 17.3, uFrame * 41.7)) - 0.5) * uGrainStrength;
  color = clamp(color + grain, 0.0, 1.0);

  gl_FragColor = vec4(color, 1.0);
}
`;

export class ArcanePostPipeline {
  public readonly renderTarget: THREE.WebGLRenderTarget;
  private readonly quadScene: THREE.Scene;
  private readonly quadCamera: THREE.OrthographicCamera;
  public readonly material: THREE.ShaderMaterial;

  constructor(width: number, height: number) {
    this.renderTarget = new THREE.WebGLRenderTarget(width, height, {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      samples: 0,
    });

    this.material = new THREE.ShaderMaterial({
      vertexShader: POST_VERTEX,
      fragmentShader: POST_FRAGMENT,
      uniforms: {
        tDiffuse: { value: this.renderTarget.texture },
        uTexelSize: { value: new THREE.Vector2(1 / width, 1 / height) },
        uFrame: { value: 0 },
        uPainterlyStrength: { value: 0.45 },
        uEdgeStrength: { value: 0.24 },
        uBloomStrength: { value: 0.65 },
        uHalationStrength: { value: 0.28 },
        uGrainStrength: { value: 0.032 },
        uSplitShadow: { value: new THREE.Vector3(0.88, 0.94, 1.06) },
        uSplitHighlight: { value: new THREE.Vector3(1.06, 0.95, 0.78) },
      },
      depthTest: false,
      depthWrite: false,
    });

    this.quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quadScene = new THREE.Scene();
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    this.quadScene.add(quad);
  }

  public render(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    frameIdx: number
  ): void {
    this.material.uniforms.uFrame.value = frameIdx;
    renderer.setRenderTarget(this.renderTarget);
    renderer.clear();
    renderer.render(scene, camera);

    renderer.setRenderTarget(null);
    renderer.clear();
    renderer.render(this.quadScene, this.quadCamera);
  }
}
