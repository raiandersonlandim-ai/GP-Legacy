import * as THREE from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { WeatherMode } from './particles';

export interface LensDirtFrameInput {
  isActiveScene: boolean;
  weather: WeatherMode;
  isOffRoad: boolean;
  isOnCurb: boolean;
  inWaterPuddle: boolean;
  inSlipstream: boolean;
  speedRatio: number;
  cameraMode: string;
  trackId: string;
  sunGlare: number;
}

export interface LensDirtOverlayRenderer {
  scene: THREE.Scene;
  camera: THREE.OrthographicCamera;
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  dispose: () => void;
}

function seededNoise(seed: number): number {
  const s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * Generates a 512x512 procedural RGBA lens-dirt texture:
 * - R: soft optical smudges, streaks & bokeh dust circles (catches bright light / sun glare)
 * - G: particulate dust / mud / gravel splatter concentrated toward edges
 * - B: crisp water droplets & rain beads (refractive highlights in wet conditions)
 * - A: fine micro-scratches & optical film variation
 */
function createProceduralLensDirtTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  const gCanvas = document.createElement('canvas');
  gCanvas.width = size;
  gCanvas.height = size;
  const gCtx = gCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d')!;

  const aCanvas = document.createElement('canvas');
  aCanvas.width = size;
  aCanvas.height = size;
  const aCtx = aCanvas.getContext('2d')!;

  rCtx.fillStyle = '#000';
  rCtx.fillRect(0, 0, size, size);
  gCtx.fillStyle = '#000';
  gCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#000';
  bCtx.fillRect(0, 0, size, size);
  aCtx.fillStyle = '#000';
  aCtx.fillRect(0, 0, size, size);

  // 1. R Channel: Soft optical smudges + out-of-focus bokeh dust spots
  const vig = rCtx.createRadialGradient(
    size * 0.5,
    size * 0.5,
    size * 0.18,
    size * 0.5,
    size * 0.5,
    size * 0.62
  );
  vig.addColorStop(0, 'rgba(255,255,255,0.03)');
  vig.addColorStop(0.55, 'rgba(255,255,255,0.12)');
  vig.addColorStop(1, 'rgba(255,255,255,0.34)');
  rCtx.fillStyle = vig;
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 42; i++) {
    const cx = seededNoise(i * 3.1 + 1.7) * size;
    const cy = seededNoise(i * 5.7 + 2.3) * size;
    const rad = 16 + seededNoise(i * 7.9 + 4.1) * 58;
    const alpha = 0.06 + seededNoise(i * 11.3) * 0.14;
    const grad = rCtx.createRadialGradient(cx, cy, rad * 0.1, cx, cy, rad);
    grad.addColorStop(0, `rgba(255,255,255,${alpha.toFixed(3)})`);
    grad.addColorStop(0.7, `rgba(255,255,255,${(alpha * 0.55).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    rCtx.fillStyle = grad;
    rCtx.beginPath();
    rCtx.arc(cx, cy, rad, 0, Math.PI * 2);
    rCtx.fill();
  }

  // Bokeh hexagonal/circular lens dust rings
  for (let i = 0; i < 65; i++) {
    const cx = seededNoise(i * 13.7 + 9.2) * size;
    const cy = seededNoise(i * 17.3 + 4.8) * size;
    const rad = 4 + seededNoise(i * 19.1) * 18;
    const alpha = 0.07 + seededNoise(i * 23.9) * 0.16;
    const grad = rCtx.createRadialGradient(cx, cy, rad * 0.35, cx, cy, rad);
    grad.addColorStop(0, `rgba(255,255,255,${(alpha * 0.45).toFixed(3)})`);
    grad.addColorStop(0.78, `rgba(255,255,255,${alpha.toFixed(3)})`);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    rCtx.fillStyle = grad;
    rCtx.beginPath();
    rCtx.arc(cx, cy, rad, 0, Math.PI * 2);
    rCtx.fill();
  }

  // 2. G Channel: Off-road dirt / mud / sand splatters biased toward outer frame
  const dirtVig = gCtx.createRadialGradient(
    size * 0.5,
    size * 0.5,
    size * 0.16,
    size * 0.5,
    size * 0.5,
    size * 0.65
  );
  dirtVig.addColorStop(0, 'rgba(255,255,255,0.02)');
  dirtVig.addColorStop(0.5, 'rgba(255,255,255,0.22)');
  dirtVig.addColorStop(1, 'rgba(255,255,255,0.72)');
  gCtx.fillStyle = dirtVig;
  gCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 240; i++) {
    const angle = seededNoise(i * 2.9 + 0.5) * Math.PI * 2;
    const distNorm = 0.22 + Math.pow(seededNoise(i * 4.3 + 1.1), 0.72) * 0.48;
    const cx = size * 0.5 + Math.cos(angle) * size * distNorm;
    const cy = size * 0.5 + Math.sin(angle) * size * distNorm;
    const rad = 2.5 + seededNoise(i * 8.7 + 3.3) * 19;
    const alpha = 0.12 + seededNoise(i * 12.1 + 5.9) * 0.48;
    const grad = gCtx.createRadialGradient(cx, cy, 0, cx, cy, rad);
    grad.addColorStop(0, `rgba(255,255,255,${alpha.toFixed(3)})`);
    grad.addColorStop(0.6, `rgba(255,255,255,${(alpha * 0.65).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    gCtx.fillStyle = grad;
    gCtx.beginPath();
    gCtx.arc(cx, cy, rad, 0, Math.PI * 2);
    gCtx.fill();
  }

  // Fine gritty specks across lens
  for (let i = 0; i < 700; i++) {
    const cx = seededNoise(i * 21.1 + 7.4) * size;
    const cy = seededNoise(i * 29.3 + 2.8) * size;
    const dx = (cx - size * 0.5) / (size * 0.5);
    const dy = (cy - size * 0.5) / (size * 0.5);
    const radial = Math.min(1, Math.hypot(dx, dy));
    if (radial < 0.25 && seededNoise(i * 31.7) < 0.72) continue;
    const rad = 0.8 + seededNoise(i * 37.9) * 3.1;
    const alpha = (0.18 + seededNoise(i * 41.3) * 0.62) * (0.35 + 0.65 * radial);
    gCtx.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
    gCtx.beginPath();
    gCtx.arc(cx, cy, rad, 0, Math.PI * 2);
    gCtx.fill();
  }

  // 3. B Channel: Subtle fine rain mist & micro-beads (avoid large harsh circular rings)
  for (let i = 0; i < 220; i++) {
    const cx = seededNoise(i * 6.3 + 14.1) * size;
    const cy = seededNoise(i * 9.7 + 22.7) * size;
    const rad = 1.4 + Math.pow(seededNoise(i * 11.9 + 5.1), 1.9) * 5.8;
    const dx = (cx - size * 0.5) / (size * 0.5);
    const dy = (cy - size * 0.5) / (size * 0.5);
    const radial = Math.min(1, Math.hypot(dx, dy));
    const strength = 0.16 + 0.34 * radial + seededNoise(i * 15.1) * 0.12;
    const grad = bCtx.createRadialGradient(
      cx - rad * 0.20,
      cy - rad * 0.20,
      rad * 0.05,
      cx,
      cy,
      rad
    );
    grad.addColorStop(0, `rgba(255,255,255,${(strength * 0.22).toFixed(3)})`);
    grad.addColorStop(0.62, `rgba(255,255,255,${(strength * 0.48).toFixed(3)})`);
    grad.addColorStop(0.86, `rgba(255,255,255,${Math.min(0.65, strength).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    bCtx.fillStyle = grad;
    bCtx.beginPath();
    bCtx.arc(cx, cy, rad, 0, Math.PI * 2);
    bCtx.fill();
  }

  // 4. A Channel: Subtle diagonal wiper/cleaning micro-streaks
  aCtx.lineCap = 'round';
  for (let i = 0; i < 56; i++) {
    const x0 = seededNoise(i * 4.7 + 8.1) * size;
    const y0 = seededNoise(i * 6.9 + 3.5) * size;
    const len = 35 + seededNoise(i * 8.3) * 110;
    const ang = -0.35 + (seededNoise(i * 10.1) - 0.5) * 0.35;
    aCtx.strokeStyle = `rgba(255,255,255,${(0.05 + seededNoise(i * 13.3) * 0.14).toFixed(3)})`;
    aCtx.lineWidth = 1 + seededNoise(i * 15.7) * 3.5;
    aCtx.beginPath();
    aCtx.moveTo(x0, y0);
    aCtx.lineTo(x0 + Math.cos(ang) * len, y0 + Math.sin(ang) * len);
    aCtx.stroke();
  }

  const rData = rCtx.getImageData(0, 0, size, size).data;
  const gData = gCtx.getImageData(0, 0, size, size).data;
  const bData = bCtx.getImageData(0, 0, size, size).data;
  const aData = aCtx.getImageData(0, 0, size, size).data;
  const outImg = ctx.createImageData(size, size);
  const out = outImg.data;

  for (let p = 0; p < size * size * 4; p += 4) {
    out[p] = rData[p];
    out[p + 1] = gData[p];
    out[p + 2] = bData[p];
    out[p + 3] = aData[p];
  }
  ctx.putImageData(outImg, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

const LENS_DIRT_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const LENS_DIRT_COMPOSER_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform sampler2D tLensDirt;
  uniform float uTime;
  uniform float uAspect;
  uniform float uBaseAmount;
  uniform float uRainAmount;
  uniform float uOffRoadDirt;
  uniform float uSpeedRatio;
  uniform float uSunGlare;
  uniform vec3 uDirtTint;
  varying vec2 vUv;

  vec2 aspectCorrectedUv(vec2 uv, float aspect) {
    vec2 centered = uv - 0.5;
    if (aspect > 1.0) {
      centered.x *= min(aspect, 1.85) / 1.45;
    } else {
      centered.y /= max(aspect, 0.55);
    }
    return clamp(centered + 0.5, 0.0, 1.0);
  }

  void main() {
    vec2 lensUv = aspectCorrectedUv(vUv, uAspect);
    float edgeDist = length((vUv - 0.5) * vec2(1.05, 1.0));
    float edgeMask = smoothstep(0.14, 0.78, edgeDist);

    // Subtle rain droplet advection along lens (gravity + airflow at speed)
    vec2 rainUvA = clamp(lensUv + vec2(0.0, uTime * (0.015 + uSpeedRatio * 0.025)), 0.0, 1.0);
    rainUvA.y = fract(rainUvA.y * 1.15);
    vec2 rainUvB = clamp(vec2(1.0 - lensUv.x, fract(lensUv.y * 0.92 + uTime * 0.012 + 0.37)), 0.0, 1.0);

    vec4 dirtTex = texture2D(tLensDirt, lensUv);
    float smudge = dirtTex.r;
    float grit = dirtTex.g;
    float microStreak = dirtTex.a;
    float dropA = texture2D(tLensDirt, rainUvA).b;
    float dropB = texture2D(tLensDirt, rainUvB).b;
    float droplets = clamp(dropA * 0.72 + dropB * 0.52, 0.0, 1.0);

    // Droplet refraction offset on scene sample when raining
    vec2 centerDir = normalize(vUv - 0.5 + vec2(1e-4));
    vec2 refractOffset = centerDir * droplets * uRainAmount * (0.004 + 0.005 * edgeMask);
    vec4 sceneCol = texture2D(tDiffuse, clamp(vUv - refractOffset, 0.0, 1.0));

    // Soft neighborhood luminance tap for optical glare scatter on dirty lens
    vec2 texelStep = vec2(0.012, 0.012 * max(1.0, uAspect));
    vec3 blurTap = (
      texture2D(tDiffuse, clamp(vUv + vec2(texelStep.x, texelStep.y), 0.0, 1.0)).rgb +
      texture2D(tDiffuse, clamp(vUv + vec2(-texelStep.x, texelStep.y), 0.0, 1.0)).rgb +
      texture2D(tDiffuse, clamp(vUv + vec2(texelStep.x, -texelStep.y), 0.0, 1.0)).rgb +
      texture2D(tDiffuse, clamp(vUv + vec2(-texelStep.x, -texelStep.y), 0.0, 1.0)).rgb
    ) * 0.25;

    float localLuma = dot(blurTap, vec3(0.2126, 0.7152, 0.0722));
    float brightGlare = smoothstep(0.46, 1.05, localLuma) + uSunGlare * 0.55;

    // 1. Optical smudge & streak glare scatter
    float opticalStrength = uBaseAmount + uRainAmount * 0.32 + uOffRoadDirt * 0.42;
    float smudgeScatter = (smudge * 0.85 + microStreak * 0.65) * brightGlare * opticalStrength;
    vec3 glareColor = mix(blurTap, vec3(1.0, 0.96, 0.88), uSunGlare * 0.45);
    vec3 col = sceneCol.rgb + glareColor * smudgeScatter * 0.62;

    // 2. Subtle wet lens mist & soft refractive sheen
    float dropletRim = smoothstep(0.32, 0.88, droplets) * uRainAmount;
    float mistFilm = uRainAmount * (0.025 + 0.08 * edgeMask) * (0.35 + smudge * 0.65);
    vec3 rainTint = mix(vec3(0.78, 0.86, 0.94), glareColor, 0.45);
    col = mix(col, rainTint, clamp(mistFilm, 0.0, 0.16));
    col += rainTint * dropletRim * (0.07 + 0.14 * localLuma + 0.12 * uSunGlare);

    // 3. Off-road mud / sand / grass grime splatters
    float offRoadMask = smoothstep(0.16, 0.78, grit + smudge * 0.28) * uOffRoadDirt;
    float gritOpacity = clamp(offRoadMask * (0.36 + 0.48 * edgeMask), 0.0, 0.68);
    vec3 litDirt = uDirtTint * (0.42 + 0.58 * localLuma) + glareColor * brightGlare * 0.18;
    col = mix(col, litDirt, gritOpacity);

    gl_FragColor = vec4(col, sceneCol.a);
  }
`;

const LENS_DIRT_OVERLAY_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D tLensDirt;
  uniform float uTime;
  uniform float uAspect;
  uniform float uBaseAmount;
  uniform float uRainAmount;
  uniform float uOffRoadDirt;
  uniform float uSpeedRatio;
  uniform float uSunGlare;
  uniform vec3 uDirtTint;
  varying vec2 vUv;

  vec2 aspectCorrectedUv(vec2 uv, float aspect) {
    vec2 centered = uv - 0.5;
    if (aspect > 1.0) {
      centered.x *= min(aspect, 1.85) / 1.45;
    } else {
      centered.y /= max(aspect, 0.55);
    }
    return clamp(centered + 0.5, 0.0, 1.0);
  }

  void main() {
    vec2 lensUv = aspectCorrectedUv(vUv, uAspect);
    float edgeDist = length((vUv - 0.5) * vec2(1.05, 1.0));
    float edgeMask = smoothstep(0.14, 0.78, edgeDist);

    vec2 rainUvA = clamp(lensUv + vec2(0.0, uTime * (0.015 + uSpeedRatio * 0.025)), 0.0, 1.0);
    rainUvA.y = fract(rainUvA.y * 1.15);
    vec2 rainUvB = clamp(vec2(1.0 - lensUv.x, fract(lensUv.y * 0.92 + uTime * 0.012 + 0.37)), 0.0, 1.0);

    vec4 dirtTex = texture2D(tLensDirt, lensUv);
    float smudge = dirtTex.r;
    float grit = dirtTex.g;
    float microStreak = dirtTex.a;
    float dropA = texture2D(tLensDirt, rainUvA).b;
    float dropB = texture2D(tLensDirt, rainUvB).b;
    float droplets = clamp(dropA * 0.72 + dropB * 0.52, 0.0, 1.0);

    // Soft optical smudge haze (stronger when facing bright sun)
    float smudgeAlpha =
      (smudge * 0.75 + microStreak * 0.55) *
      (uBaseAmount * (0.25 + uSunGlare * 0.95) + uRainAmount * 0.14 + uOffRoadDirt * 0.12) *
      (0.35 + 0.65 * edgeMask);
    vec3 smudgeCol = mix(vec3(0.75, 0.80, 0.88), vec3(1.0, 0.95, 0.82), uSunGlare);

    // Subtle wet lens mist highlights
    float dropAlpha = smoothstep(0.32, 0.88, droplets) * uRainAmount * (0.08 + 0.10 * edgeMask);
    vec3 dropCol = mix(vec3(0.80, 0.88, 0.96), vec3(0.96, 0.98, 1.0), 0.45 + 0.30 * uSunGlare);

    // Off-road mud / sand / gravel splatter
    float dirtAlpha =
      smoothstep(0.16, 0.78, grit + smudge * 0.26) *
      uOffRoadDirt *
      (0.32 + 0.44 * edgeMask);

    float totalAlpha = clamp(smudgeAlpha + dropAlpha + dirtAlpha, 0.0, 0.74);
    if (totalAlpha <= 0.002) {
      discard;
    }

    vec3 outCol =
      (smudgeCol * smudgeAlpha + dropCol * dropAlpha + uDirtTint * dirtAlpha) /
      max(0.0001, smudgeAlpha + dropAlpha + dirtAlpha);

    gl_FragColor = vec4(outCol, totalAlpha);
  }
`;

function resolveOffRoadDirtTint(trackId: string, outColor: THREE.Color): void {
  if (trackId === 'yas_marina') {
    // Desert sand & dust
    outColor.set('#c49b60');
  } else if (trackId === 'monaco' || trackId === 'marina_bay') {
    // Street circuit brake dust & rubber grime
    outColor.set('#3f4654');
  } else {
    // Grass / mud / gravel runoff
    outColor.set('#56472c');
  }
}

export class LensDirtController {
  public readonly texture: THREE.CanvasTexture;
  public readonly overlay: LensDirtOverlayRenderer;

  private baseAmount = 0;
  private rainAmount = 0;
  private offRoadDirt = 0;
  private speedRatio = 0;
  private sunGlare = 0;
  private elapsedTime = 0;
  private aspect = 16 / 9;
  private readonly dirtTint = new THREE.Color('#56472c');
  private readonly targetDirtTint = new THREE.Color('#56472c');
  private readonly attachedPasses = new Set<ShaderPass>();
  private readonly attachedCompositePasses = new Set<ShaderPass>();

  constructor() {
    this.texture = createProceduralLensDirtTexture();

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const geo = new THREE.PlaneGeometry(2, 2);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        tLensDirt: { value: this.texture },
        uTime: { value: 0 },
        uAspect: { value: this.aspect },
        uBaseAmount: { value: 0 },
        uRainAmount: { value: 0 },
        uOffRoadDirt: { value: 0 },
        uSpeedRatio: { value: 0 },
        uSunGlare: { value: 0 },
        uDirtTint: { value: this.dirtTint },
      },
      vertexShader: LENS_DIRT_VERTEX_SHADER,
      fragmentShader: LENS_DIRT_OVERLAY_FRAGMENT_SHADER,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    scene.add(mesh);

    this.overlay = {
      scene,
      camera,
      mesh,
      dispose: () => {
        geo.dispose();
        mat.dispose();
      },
    };
  }

  public createShaderPass(): ShaderPass {
    const pass = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null },
        tLensDirt: { value: this.texture },
        uTime: { value: this.elapsedTime },
        uAspect: { value: this.aspect },
        uBaseAmount: { value: this.baseAmount },
        uRainAmount: { value: this.rainAmount },
        uOffRoadDirt: { value: this.offRoadDirt },
        uSpeedRatio: { value: this.speedRatio },
        uSunGlare: { value: this.sunGlare },
        uDirtTint: { value: this.dirtTint.clone() },
      },
      vertexShader: LENS_DIRT_VERTEX_SHADER,
      fragmentShader: LENS_DIRT_COMPOSER_FRAGMENT_SHADER,
    });
    this.attachedPasses.add(pass);
    return pass;
  }

  public unregisterShaderPass(pass: ShaderPass | null): void {
    if (pass) {
      this.attachedPasses.delete(pass);
    }
  }

  public attachCompositePass(pass: ShaderPass | null): void {
    if (!pass) return;
    if (pass.uniforms?.tLensDirt) {
      pass.uniforms.tLensDirt.value = this.texture;
    }
    this.attachedCompositePasses.add(pass);
    this.syncCompositePass(pass);
  }

  public detachCompositePass(pass: ShaderPass | null): void {
    if (pass) {
      this.attachedCompositePasses.delete(pass);
    }
  }

  private syncCompositePass(pass: ShaderPass): void {
    const u = pass.uniforms;
    if (!u) return;
    if (u.tLensDirt && u.tLensDirt.value !== this.texture) {
      u.tLensDirt.value = this.texture;
    }
    if (u.uLensDirtEnabled) {
      u.uLensDirtEnabled.value = this.hasVisibleEffect() ? 1.0 : 0.0;
    }
    if (u.uTime) u.uTime.value = this.elapsedTime;
    if (u.uAspect) u.uAspect.value = this.aspect;
    if (u.uBaseAmount) u.uBaseAmount.value = this.baseAmount;
    if (u.uRainAmount) u.uRainAmount.value = this.rainAmount;
    if (u.uOffRoadDirt) u.uOffRoadDirt.value = this.offRoadDirt;
    if (u.uSpeedRatio) u.uSpeedRatio.value = this.speedRatio;
    if (u.uSunGlare) u.uSunGlare.value = this.sunGlare;
    if (u.uDirtTint) (u.uDirtTint.value as THREE.Color).copy(this.dirtTint);
  }

  public setAspect(width: number, height: number): void {
    this.aspect = Math.max(0.4, width / Math.max(1, height));
  }

  public update(delta: number, input: LensDirtFrameInput): void {
    const dt = Math.min(0.1, Math.max(0.001, delta));
    this.elapsedTime += dt;

    if (!input.isActiveScene) {
      this.baseAmount = THREE.MathUtils.damp(this.baseAmount, 0, 8, dt);
      this.rainAmount = THREE.MathUtils.damp(this.rainAmount, 0, 8, dt);
      this.offRoadDirt = THREE.MathUtils.damp(this.offRoadDirt, 0, 8, dt);
      this.speedRatio = THREE.MathUtils.damp(this.speedRatio, 0, 8, dt);
      this.sunGlare = THREE.MathUtils.damp(this.sunGlare, 0, 8, dt);
      this.syncUniforms();
      return;
    }

    const camWeight =
      input.cameraMode === 'cockpit'
        ? 1.15
        : input.cameraMode === 'tcam'
        ? 1.08
        : input.cameraMode === 'low_chase'
        ? 1.0
        : input.cameraMode === 'chase'
        ? 0.88
        : input.cameraMode === 'far'
        ? 0.65
        : 0.72;

    const spd = THREE.MathUtils.clamp(input.speedRatio, 0, 1.15);
    const isRain = input.weather === 'rain';

    const targetBase = 0.065 * camWeight;
    const rawRainTarget = isRain
      ? (0.44 + 0.34 * spd + (input.inSlipstream ? 0.24 : 0) + (input.inWaterPuddle ? 0.3 : 0)) *
        camWeight
      : input.inWaterPuddle
      ? 0.26 * camWeight
      : 0;
    const targetRain = THREE.MathUtils.clamp(rawRainTarget, 0, 1.0);

    let targetOffRoad = this.offRoadDirt;
    let offRoadLambda = isRain ? 0.55 : 0.24;
    if (input.isOffRoad && spd > 0.06) {
      targetOffRoad = THREE.MathUtils.clamp((0.52 + 0.48 * spd) * camWeight, 0, 1.0);
      offRoadLambda = 3.2;
    } else if (input.isOnCurb && spd > 0.22) {
      targetOffRoad = Math.max(this.offRoadDirt, THREE.MathUtils.clamp(0.22 * spd * camWeight, 0, 0.35));
      offRoadLambda = 1.6;
    } else {
      targetOffRoad = 0;
    }

    this.baseAmount = THREE.MathUtils.damp(this.baseAmount, targetBase, 5, dt);
    this.rainAmount = THREE.MathUtils.damp(
      this.rainAmount,
      targetRain,
      targetRain > this.rainAmount ? 3.8 : 1.5,
      dt
    );
    this.offRoadDirt = THREE.MathUtils.damp(this.offRoadDirt, targetOffRoad, offRoadLambda, dt);
    this.speedRatio = THREE.MathUtils.damp(this.speedRatio, spd, 6, dt);
    this.sunGlare = THREE.MathUtils.damp(
      this.sunGlare,
      THREE.MathUtils.clamp(input.sunGlare, 0, 1),
      6,
      dt
    );

    resolveOffRoadDirtTint(input.trackId, this.targetDirtTint);
    this.dirtTint.lerp(this.targetDirtTint, 1 - Math.exp(-4 * dt));

    this.syncUniforms();
  }

  public hasVisibleEffect(): boolean {
    return this.baseAmount > 0.004 || this.rainAmount > 0.005 || this.offRoadDirt > 0.005;
  }

  private syncUniforms(): void {
    const ovU = this.overlay.mesh.material.uniforms;
    ovU.uTime.value = this.elapsedTime;
    ovU.uAspect.value = this.aspect;
    ovU.uBaseAmount.value = this.baseAmount;
    ovU.uRainAmount.value = this.rainAmount;
    ovU.uOffRoadDirt.value = this.offRoadDirt;
    ovU.uSpeedRatio.value = this.speedRatio;
    ovU.uSunGlare.value = this.sunGlare;
    (ovU.uDirtTint.value as THREE.Color).copy(this.dirtTint);

    this.attachedPasses.forEach((pass) => {
      const u = pass.uniforms;
      if (!u) return;
      u.uTime.value = this.elapsedTime;
      u.uAspect.value = this.aspect;
      u.uBaseAmount.value = this.baseAmount;
      u.uRainAmount.value = this.rainAmount;
      u.uOffRoadDirt.value = this.offRoadDirt;
      u.uSpeedRatio.value = this.speedRatio;
      u.uSunGlare.value = this.sunGlare;
      (u.uDirtTint.value as THREE.Color).copy(this.dirtTint);
      pass.enabled = this.hasVisibleEffect();
    });

    this.attachedCompositePasses.forEach((pass) => {
      this.syncCompositePass(pass);
    });
  }

  public dispose(): void {
    this.attachedPasses.clear();
    this.attachedCompositePasses.clear();
    this.overlay.dispose();
    this.texture.dispose();
  }
}
