import * as THREE from 'three';

export interface Particle {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  size: number;
  growthRate: number;
  drag: number;
  gravity: number;
  baseAlpha: number;
  color: THREE.Color;
}

export type WeatherMode = 'clear' | 'rain' | 'monaco_sun' | 'sunset' | 'night' | 'fog';

export interface ParticleProfileConfig {
  densityScale: number;
  allowFogMist: boolean;
  simpleOnly: boolean;
}

interface PointParticleSlot {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  growthRate: number;
  drag: number;
  gravity: number;
  baseAlpha: number;
  r: number;
  g: number;
  b: number;
}

interface SparkSlot {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  length: number;
  width: number;
  drag: number;
  gravity: number;
  floorY: number;
  r0: number;
  g0: number;
  b0: number;
  r1: number;
  g1: number;
  b1: number;
}

interface DebrisSlot {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  sx: number;
  sy: number;
  sz: number;
  life: number;
  maxLife: number;
  floorY: number;
}

interface SplashSlot {
  x: number;
  y: number;
  z: number;
  rotZ: number;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  r: number;
  g: number;
  b: number;
}

function createFallbackTexture(): THREE.DataTexture {
  const data = new Uint8Array([255, 255, 255, 255]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createProceduralSpriteTexture(
  mode: 'smoke' | 'ember' | 'spark_streak' | 'rain' | 'splash'
): THREE.Texture {
  if (typeof document === 'undefined') {
    return createFallbackTexture();
  }
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return createFallbackTexture();
  }

  if (mode === 'smoke') {
    // Multi-lobe procedural 64x64 volumetric smoke puff
    ctx.clearRect(0, 0, 64, 64);
    const lobes = [
      { x: 32, y: 32, r: 29, a: 0.56 },
      { x: 24, y: 27, r: 19, a: 0.42 },
      { x: 41, y: 29, r: 18, a: 0.40 },
      { x: 28, y: 40, r: 17, a: 0.38 },
      { x: 39, y: 39, r: 16, a: 0.34 },
      { x: 32, y: 21, r: 15, a: 0.30 },
      { x: 20, y: 34, r: 14, a: 0.28 },
    ];
    for (let i = 0; i < lobes.length; i++) {
      const l = lobes[i];
      const grad = ctx.createRadialGradient(l.x, l.y, 1, l.x, l.y, l.r);
      grad.addColorStop(0.0, `rgba(255,255,255,${l.a})`);
      grad.addColorStop(0.45, `rgba(255,255,255,${(l.a * 0.58).toFixed(3)})`);
      grad.addColorStop(0.82, `rgba(255,255,255,${(l.a * 0.14).toFixed(3)})`);
      grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (mode === 'ember') {
    // Hot glowing brake ember / flame orb
    const grad = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
    grad.addColorStop(0.0, 'rgba(255,255,255,1.0)');
    grad.addColorStop(0.24, 'rgba(255,240,210,0.92)');
    grad.addColorStop(0.55, 'rgba(255,165,90,0.42)');
    grad.addColorStop(1.0, 'rgba(255,90,20,0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  } else if (mode === 'spark_streak') {
    // Crisp horizontal velocity-aligned bright streak (orange halo -> white-hot core)
    ctx.clearRect(0, 0, 64, 64);
    const outer = ctx.createLinearGradient(2, 32, 62, 32);
    outer.addColorStop(0.0, 'rgba(255,120,24,0.0)');
    outer.addColorStop(0.25, 'rgba(255,160,64,0.75)');
    outer.addColorStop(0.65, 'rgba(255,235,190,0.98)');
    outer.addColorStop(0.9, 'rgba(255,255,255,1.0)');
    outer.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = outer;
    ctx.beginPath();
    ctx.ellipse(32, 32, 30, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();

    const core = ctx.createLinearGradient(8, 32, 60, 32);
    core.addColorStop(0.0, 'rgba(255,255,255,0.0)');
    core.addColorStop(0.35, 'rgba(255,255,255,0.88)');
    core.addColorStop(0.85, 'rgba(255,255,255,1.0)');
    core.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.ellipse(34, 32, 26, 3.4, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (mode === 'splash') {
    // Delicate irregular asphalt raindrop ripple + faint micro-droplet specks
    ctx.clearRect(0, 0, 64, 64);
    const ringGrad = ctx.createRadialGradient(32, 32, 10, 32, 32, 26);
    ringGrad.addColorStop(0.0, 'rgba(220,238,255,0.0)');
    ringGrad.addColorStop(0.55, 'rgba(225,242,255,0.16)');
    ringGrad.addColorStop(0.76, 'rgba(235,246,255,0.52)');
    ringGrad.addColorStop(0.90, 'rgba(225,242,255,0.14)');
    ringGrad.addColorStop(1.0, 'rgba(225,242,255,0.0)');
    ctx.fillStyle = ringGrad;
    ctx.beginPath();
    ctx.arc(32, 32, 26, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(240,248,255,0.52)';
    const speckAngles = [0.4, 1.45, 2.7, 4.1, 5.3];
    for (let i = 0; i < speckAngles.length; i++) {
      const a = speckAngles[i];
      const r = 21 + (i % 3) * 3;
      ctx.beginPath();
      ctx.arc(32 + Math.cos(a) * r, 32 + Math.sin(a) * r, 1.15, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Fine naturally slanted tapered rain streaks (no thick vertical rectangles)
    ctx.clearRect(0, 0, 64, 64);
    ctx.lineCap = 'round';
    const streaks = [
      { x0: 36, y0: 4, x1: 27, y1: 60, w: 1.55, a: 0.78 },
      { x0: 21, y0: 12, x1: 14, y1: 54, w: 1.1, a: 0.42 },
      { x0: 50, y0: 9, x1: 43, y1: 50, w: 1.0, a: 0.36 },
    ];
    for (let i = 0; i < streaks.length; i++) {
      const s = streaks[i];
      const grad = ctx.createLinearGradient(s.x0, s.y0, s.x1, s.y1);
      grad.addColorStop(0.0, 'rgba(240,248,255,0.0)');
      grad.addColorStop(0.28, `rgba(232,244,255,${(s.a * 0.65).toFixed(3)})`);
      grad.addColorStop(0.72, `rgba(245,251,255,${s.a.toFixed(3)})`);
      grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = s.w;
      ctx.beginPath();
      ctx.moveTo(s.x0, s.y0);
      ctx.lineTo(s.x1, s.y1);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSkidTexture(): THREE.Texture {
  if (typeof document === 'undefined') {
    return createFallbackTexture();
  }
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return createFallbackTexture();
  const grad = ctx.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0.0, 'rgba(10,12,16,0.0)');
  grad.addColorStop(0.25, 'rgba(10,12,16,0.88)');
  grad.addColorStop(0.75, 'rgba(10,12,16,0.88)');
  grad.addColorStop(1.0, 'rgba(10,12,16,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(8, 0, 48, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createShardGeometry(): THREE.BufferGeometry {
  // Compact 8-triangle angular shard (used for both carbon debris and grass blades via non-uniform scale)
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array([
    // Top face & bevels
    -0.5, 0.14, -0.35,
     0.48, 0.10, -0.18,
     0.18, 0.12,  0.52,
    -0.42, 0.08,  0.34,
    // Bottom face
    -0.44, -0.12, -0.30,
     0.44, -0.10, -0.14,
     0.14, -0.10,  0.48,
    -0.38, -0.12,  0.30,
  ]);
  const indices = [
    0, 1, 2, 0, 2, 3, // top
    4, 6, 5, 4, 7, 6, // bottom
    0, 4, 5, 0, 5, 1, // side 1
    1, 5, 6, 1, 6, 2, // side 2
    2, 6, 7, 2, 7, 3, // side 3
    3, 7, 4, 3, 4, 0, // side 4
  ];
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createPerParticlePointsMaterial(options: {
  map: THREE.Texture;
  blending: THREE.Blending;
  opacity?: number;
}): THREE.PointsMaterial {
  const mat = new THREE.PointsMaterial({
    size: 1.0,
    map: options.map,
    vertexColors: true,
    transparent: true,
    opacity: options.opacity ?? 1.0,
    blending: options.blending,
    depthWrite: false,
    sizeAttenuation: true,
  });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        'uniform float size;',
        `uniform float size;\nattribute float pSize;\nattribute float pAlpha;\nvarying float vPAlpha;`
      )
      .replace(
        'gl_PointSize = size;',
        `gl_PointSize = size * pSize;\nvPAlpha = pAlpha;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vPAlpha;')
      .replace(
        'vec4 diffuseColor = vec4( diffuse, opacity );',
        'vec4 diffuseColor = vec4( diffuse, opacity * vPAlpha );'
      );
  };
  return mat;
}

export class ParticleSystem {
  public group: THREE.Group;

  // Pool 1 (1 draw call): Volumetric tire smoke, off-road dust, rain spray, damage/crowd smoke
  private smokePoints: THREE.Points;
  private smokeGeo: THREE.BufferGeometry;
  private smokeMat: THREE.PointsMaterial;
  private smokePositions: Float32Array;
  private smokeColors: Float32Array;
  private smokeSizes: Float32Array;
  private smokeAlphas: Float32Array;
  private readonly maxSmoke = 460;
  private smokePool: PointParticleSlot[] = [];
  private smokeActive = 0;
  private smokeEvictCursor = 0;

  // Pool 2 (1 draw call): Velocity-aligned glowing spark streaks (underfloor high-speed + impacts)
  private sparkInst: THREE.InstancedMesh;
  private sparkGeo: THREE.PlaneGeometry;
  private sparkMat: THREE.MeshBasicMaterial;
  private readonly maxSparks = 240;
  private sparkPool: SparkSlot[] = [];
  private sparkActive = 0;
  private sparkEvictCursor = 0;

  // Pool 3 (1 draw call): Additive brake disc embers, boost flames & backfire flashes
  private fxPoints: THREE.Points;
  private fxGeo: THREE.BufferGeometry;
  private fxMat: THREE.PointsMaterial;
  private fxPositions: Float32Array;
  private fxColors: Float32Array;
  private fxSizes: Float32Array;
  private fxAlphas: Float32Array;
  private readonly maxFx = 220;
  private fxPool: PointParticleSlot[] = [];
  private fxActive = 0;
  private fxEvictCursor = 0;

  // Pool 4 (1 draw call): Carbon collision fragments & off-road grass blades
  private debrisInst: THREE.InstancedMesh;
  private debrisGeo: THREE.BufferGeometry;
  private debrisMat: THREE.MeshLambertMaterial;
  private readonly maxDebris = 128;
  private debrisPool: DebrisSlot[] = [];
  private debrisActive = 0;
  private debrisEvictCursor = 0;

  // Pool 5 (1 draw call): Ground raindrop splashes on asphalt
  private splashInst: THREE.InstancedMesh;
  private splashGeo: THREE.PlaneGeometry;
  private splashMat: THREE.MeshBasicMaterial;
  private readonly maxSplashes = 160;
  private splashPool: SplashSlot[] = [];
  private splashActive = 0;
  private splashEvictCursor = 0;
  private splashSpawnAccum = 0;

  // Pool 6 (1 draw call): Dynamic rubber skid marks ring buffer
  private skidInst: THREE.InstancedMesh;
  private skidGeo: THREE.PlaneGeometry;
  private skidMat: THREE.MeshBasicMaterial;
  private readonly maxSkids = 420;
  private skidCursor = 0;

  // Pool 7 (1 draw call): Weather raindrops or atmospheric mist
  private weatherPoints: THREE.Points;
  private weatherGeo: THREE.BufferGeometry;
  private weatherMat: THREE.PointsMaterial;
  private weatherPositions: Float32Array;
  private readonly maxWeather = 720;
  private weatherActiveCount = 0;
  private weatherType: WeatherMode = 'clear';
  private rainIntensity = 1.0;

  // Textures owned by this system
  private smokeSpriteTex: THREE.Texture;
  private emberSpriteTex: THREE.Texture;
  private sparkStreakTex: THREE.Texture;
  private splashSpriteTex: THREE.Texture;
  private rainSpriteTex: THREE.Texture;
  private skidTex: THREE.Texture;

  // Profile / density controls
  private densityScale = 1.0;
  private allowFogMist = true;
  private simpleOnly = false;
  private emitCounter = 0;

  // Camera & frustum culling state (zero per-frame heap allocations)
  private hasCamera = false;
  private camPos = new THREE.Vector3();
  private camFwd = new THREE.Vector3(0, 0, -1);
  private frustum = new THREE.Frustum();
  private projScreenMat = new THREE.Matrix4();
  private camMatInv = new THREE.Matrix4();
  private readonly maxEmitDistSq = 115 * 115;
  private readonly maxSimDistSq = 130 * 130;
  private readonly nearBubbleDistSq = 24 * 24;

  // Pre-allocated scratch helpers (zero per-frame allocation)
  private _tmpColor = new THREE.Color();
  private _tmpSphere = new THREE.Sphere();
  private _tmpMat = new THREE.Matrix4();
  private _tmpPos = new THREE.Vector3();
  private _tmpQuat = new THREE.Quaternion();
  private _tmpEuler = new THREE.Euler();
  private _tmpScale = new THREE.Vector3();
  private _tmpSkidDummy = new THREE.Object3D();

  // Pre-allocated palette constants
  private static readonly COL_SMOKE = new THREE.Color('#dce3ec');
  private static readonly COL_LOCKUP = new THREE.Color('#e5ebf3');
  private static readonly COL_SPRAY = new THREE.Color('#d8effc');
  private static readonly COL_DAMAGE = new THREE.Color('#334155');
  private static readonly COL_SPARK_ORANGE = new THREE.Color('#ff7a18');
  private static readonly COL_SPARK_WHITE = new THREE.Color('#fffdf5');
  private static readonly COL_EMBER_HOT = new THREE.Color('#ff6b1a');
  private static readonly COL_EMBER_CORE = new THREE.Color('#fde047');
  private static readonly COL_FLAME_A = new THREE.Color('#38bdf8');
  private static readonly COL_FLAME_B = new THREE.Color('#fef08a');
  private static readonly COL_CARBON_A = new THREE.Color('#111827');
  private static readonly COL_CARBON_B = new THREE.Color('#1f2937');
  private static readonly COL_CARBON_C = new THREE.Color('#334155');
  private static readonly COL_GRASS_A = new THREE.Color('#3f6212');
  private static readonly COL_GRASS_B = new THREE.Color('#4d7c0f');
  private static readonly COL_GRASS_C = new THREE.Color('#65a30d');
  private static readonly COL_SPLASH = new THREE.Color('#e0f2fe');

  constructor() {
    this.group = new THREE.Group();

    this.smokeSpriteTex = createProceduralSpriteTexture('smoke');
    this.emberSpriteTex = createProceduralSpriteTexture('ember');
    this.sparkStreakTex = createProceduralSpriteTexture('spark_streak');
    this.splashSpriteTex = createProceduralSpriteTexture('splash');
    this.rainSpriteTex = createProceduralSpriteTexture('rain');
    this.skidTex = createSkidTexture();

    // Pre-allocate fixed struct pools (zero runtime heap churn)
    for (let i = 0; i < this.maxSmoke; i++) {
      this.smokePool.push({
        x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
        life: 0, maxLife: 1, size: 1, growthRate: 1, drag: 1, gravity: 0,
        baseAlpha: 0.5, r: 1, g: 1, b: 1,
      });
    }
    for (let i = 0; i < this.maxSparks; i++) {
      this.sparkPool.push({
        x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
        life: 0, maxLife: 0.2, length: 0.4, width: 0.06, drag: 1.5, gravity: 10, floorY: 0,
        r0: 1, g0: 0.5, b0: 0.1, r1: 1, g1: 1, b1: 1,
      });
    }
    for (let i = 0; i < this.maxFx; i++) {
      this.fxPool.push({
        x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
        life: 0, maxLife: 0.25, size: 0.6, growthRate: -0.5, drag: 2, gravity: 4,
        baseAlpha: 0.9, r: 1, g: 0.5, b: 0.1,
      });
    }
    for (let i = 0; i < this.maxDebris; i++) {
      this.debrisPool.push({
        x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
        rx: 0, ry: 0, rz: 0, vrx: 0, vry: 0, vrz: 0,
        sx: 1, sy: 1, sz: 1, life: 0, maxLife: 1, floorY: 0,
      });
    }
    for (let i = 0; i < this.maxSplashes; i++) {
      this.splashPool.push({
        x: 0, y: 0, z: 0, rotZ: 0, life: 0, maxLife: 0.22,
        startScale: 0.15, endScale: 0.55, r: 0.88, g: 0.95, b: 1,
      });
    }

    // 1. Smoke Points (1 draw call)
    this.smokeGeo = new THREE.BufferGeometry();
    this.smokePositions = new Float32Array(this.maxSmoke * 3);
    this.smokeColors = new Float32Array(this.maxSmoke * 3);
    this.smokeSizes = new Float32Array(this.maxSmoke);
    this.smokeAlphas = new Float32Array(this.maxSmoke);
    const sPosA = new THREE.BufferAttribute(this.smokePositions, 3);
    sPosA.setUsage(THREE.DynamicDrawUsage);
    const sColA = new THREE.BufferAttribute(this.smokeColors, 3);
    sColA.setUsage(THREE.DynamicDrawUsage);
    const sSizeA = new THREE.BufferAttribute(this.smokeSizes, 1);
    sSizeA.setUsage(THREE.DynamicDrawUsage);
    const sAlphaA = new THREE.BufferAttribute(this.smokeAlphas, 1);
    sAlphaA.setUsage(THREE.DynamicDrawUsage);
    this.smokeGeo.setAttribute('position', sPosA);
    this.smokeGeo.setAttribute('color', sColA);
    this.smokeGeo.setAttribute('pSize', sSizeA);
    this.smokeGeo.setAttribute('pAlpha', sAlphaA);
    this.smokeGeo.setDrawRange(0, 0);
    this.smokeMat = createPerParticlePointsMaterial({
      map: this.smokeSpriteTex,
      blending: THREE.NormalBlending,
      opacity: 0.82,
    });
    this.smokePoints = new THREE.Points(this.smokeGeo, this.smokeMat);
    this.smokePoints.frustumCulled = false;
    this.smokePoints.visible = false;
    this.smokePoints.renderOrder = 4;
    this.group.add(this.smokePoints);

    // 2. High-Speed Spark Streaks InstancedMesh (1 draw call)
    this.sparkGeo = new THREE.PlaneGeometry(1, 1);
    this.sparkMat = new THREE.MeshBasicMaterial({
      map: this.sparkStreakTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.sparkInst = new THREE.InstancedMesh(this.sparkGeo, this.sparkMat, this.maxSparks);
    this.sparkInst.frustumCulled = false;
    this.sparkInst.visible = false;
    this.sparkInst.count = 0;
    this.sparkInst.renderOrder = 6;
    this.sparkInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < this.maxSparks; i++) {
      this.sparkInst.setColorAt(i, ParticleSystem.COL_SPARK_ORANGE);
    }
    if (this.sparkInst.instanceColor) {
      this.sparkInst.instanceColor.setUsage(THREE.DynamicDrawUsage);
      this.sparkInst.instanceColor.needsUpdate = true;
    }
    this.group.add(this.sparkInst);

    // 3. Additive Brake Embers / Flames / Backfire Points (1 draw call)
    this.fxGeo = new THREE.BufferGeometry();
    this.fxPositions = new Float32Array(this.maxFx * 3);
    this.fxColors = new Float32Array(this.maxFx * 3);
    this.fxSizes = new Float32Array(this.maxFx);
    this.fxAlphas = new Float32Array(this.maxFx);
    const fPosA = new THREE.BufferAttribute(this.fxPositions, 3);
    fPosA.setUsage(THREE.DynamicDrawUsage);
    const fColA = new THREE.BufferAttribute(this.fxColors, 3);
    fColA.setUsage(THREE.DynamicDrawUsage);
    const fSizeA = new THREE.BufferAttribute(this.fxSizes, 1);
    fSizeA.setUsage(THREE.DynamicDrawUsage);
    const fAlphaA = new THREE.BufferAttribute(this.fxAlphas, 1);
    fAlphaA.setUsage(THREE.DynamicDrawUsage);
    this.fxGeo.setAttribute('position', fPosA);
    this.fxGeo.setAttribute('color', fColA);
    this.fxGeo.setAttribute('pSize', fSizeA);
    this.fxGeo.setAttribute('pAlpha', fAlphaA);
    this.fxGeo.setDrawRange(0, 0);
    this.fxMat = createPerParticlePointsMaterial({
      map: this.emberSpriteTex,
      blending: THREE.AdditiveBlending,
      opacity: 0.96,
    });
    this.fxPoints = new THREE.Points(this.fxGeo, this.fxMat);
    this.fxPoints.frustumCulled = false;
    this.fxPoints.visible = false;
    this.fxPoints.renderOrder = 5;
    this.group.add(this.fxPoints);

    // 4. Pooled Carbon Fragments & Grass Blades InstancedMesh (1 draw call, no shadows, zero material churn)
    this.debrisGeo = createShardGeometry();
    this.debrisMat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
    });
    this.debrisInst = new THREE.InstancedMesh(this.debrisGeo, this.debrisMat, this.maxDebris);
    this.debrisInst.frustumCulled = false;
    this.debrisInst.castShadow = false;
    this.debrisInst.receiveShadow = false;
    this.debrisInst.visible = false;
    this.debrisInst.count = 0;
    this.debrisInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < this.maxDebris; i++) {
      this.debrisInst.setColorAt(i, ParticleSystem.COL_CARBON_A);
    }
    if (this.debrisInst.instanceColor) {
      this.debrisInst.instanceColor.setUsage(THREE.DynamicDrawUsage);
      this.debrisInst.instanceColor.needsUpdate = true;
    }
    this.group.add(this.debrisInst);

    // 5. Asphalt Rain Splashes InstancedMesh (1 draw call)
    this.splashGeo = new THREE.PlaneGeometry(1, 1);
    this.splashMat = new THREE.MeshBasicMaterial({
      map: this.splashSpriteTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.splashInst = new THREE.InstancedMesh(this.splashGeo, this.splashMat, this.maxSplashes);
    this.splashInst.frustumCulled = false;
    this.splashInst.visible = false;
    this.splashInst.count = 0;
    this.splashInst.renderOrder = 3;
    this.splashInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < this.maxSplashes; i++) {
      this.splashInst.setColorAt(i, ParticleSystem.COL_SPLASH);
    }
    if (this.splashInst.instanceColor) {
      this.splashInst.instanceColor.setUsage(THREE.DynamicDrawUsage);
      this.splashInst.instanceColor.needsUpdate = true;
    }
    this.group.add(this.splashInst);

    // 6. Dynamic Skid Marks Ring Buffer (1 draw call)
    this.skidGeo = new THREE.PlaneGeometry(0.42, 1.35);
    this.skidGeo.rotateX(-Math.PI / 2);
    this.skidMat = new THREE.MeshBasicMaterial({
      map: this.skidTex,
      color: '#090d16',
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.skidInst = new THREE.InstancedMesh(this.skidGeo, this.skidMat, this.maxSkids);
    this.skidInst.frustumCulled = false;
    this.skidInst.renderOrder = 2;
    this.skidInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this._tmpSkidDummy.position.set(0, -9999, 0);
    this._tmpSkidDummy.scale.set(0, 0, 0);
    this._tmpSkidDummy.updateMatrix();
    for (let i = 0; i < this.maxSkids; i++) {
      this.skidInst.setMatrixAt(i, this._tmpSkidDummy.matrix);
    }
    this.skidInst.instanceMatrix.needsUpdate = true;
    this.group.add(this.skidInst);

    // 7. Fixed-buffer Weather Points (1 draw call)
    this.weatherGeo = new THREE.BufferGeometry();
    this.weatherPositions = new Float32Array(this.maxWeather * 3);
    const wPosA = new THREE.BufferAttribute(this.weatherPositions, 3);
    wPosA.setUsage(THREE.DynamicDrawUsage);
    this.weatherGeo.setAttribute('position', wPosA);
    this.weatherGeo.setDrawRange(0, 0);
    this.weatherMat = new THREE.PointsMaterial({
      map: this.rainSpriteTex,
      color: 0xbae6fd,
      size: 1.0,
      transparent: true,
      opacity: 0.62,
      blending: THREE.NormalBlending,
      depthWrite: false,
    });
    this.weatherPoints = new THREE.Points(this.weatherGeo, this.weatherMat);
    this.weatherPoints.frustumCulled = false;
    this.weatherPoints.visible = false;
    this.group.add(this.weatherPoints);
  }

  public setProfileConfig(config: ParticleProfileConfig) {
    const nextDensity = THREE.MathUtils.clamp(config.densityScale, 0, 1.25);
    const densityChanged = Math.abs(nextDensity - this.densityScale) >= 0.05;
    const fogChanged = config.allowFogMist !== this.allowFogMist;
    const simpleChanged = config.simpleOnly !== this.simpleOnly;

    this.densityScale = nextDensity;
    this.allowFogMist = config.allowFogMist;
    this.simpleOnly = config.simpleOnly;

    if (this.densityScale <= 0) {
      this.clearActivePools();
    } else if (this.simpleOnly && (this.debrisActive > 0 || this.splashActive > 0)) {
      this.debrisActive = 0;
      this.debrisInst.count = 0;
      this.debrisInst.visible = false;
      this.splashActive = 0;
      this.splashInst.count = 0;
      this.splashInst.visible = false;
    }

    if (densityChanged || fogChanged || simpleChanged) {
      this.refreshWeatherLayer();
    }
  }

  public setDensityScale(scale: number) {
    const clamped = THREE.MathUtils.clamp(scale, 0, 1.45);
    const changed = Math.abs(clamped - this.densityScale) >= 0.05;
    this.densityScale = clamped;
    if (this.densityScale <= 0) {
      this.clearActivePools();
    }
    if (changed) {
      this.refreshWeatherLayer();
    }
  }

  public setRainIntensity(intensity: number) {
    const clamped = THREE.MathUtils.clamp(intensity, 0.5, 2.0);
    if (Math.abs(clamped - this.rainIntensity) >= 0.1) {
      this.rainIntensity = clamped;
      if (this.weatherType === 'rain') {
        this.refreshWeatherLayer();
      }
    }
  }

  public getRainIntensity(): number {
    return this.rainIntensity;
  }

  private clearActivePools() {
    this.smokeActive = 0;
    this.sparkActive = 0;
    this.fxActive = 0;
    this.debrisActive = 0;
    this.splashActive = 0;
    this.smokePoints.visible = false;
    this.smokeGeo.setDrawRange(0, 0);
    this.sparkInst.visible = false;
    this.sparkInst.count = 0;
    this.fxPoints.visible = false;
    this.fxGeo.setDrawRange(0, 0);
    this.debrisInst.visible = false;
    this.debrisInst.count = 0;
    this.splashInst.visible = false;
    this.splashInst.count = 0;
    this.weatherPoints.visible = false;
    this.weatherActiveCount = 0;
    this.weatherGeo.setDrawRange(0, 0);
  }

  private shouldThrottle(multiplier: number = 1.0): boolean {
    if (this.densityScale <= 0) return true;
    const eff = this.densityScale * multiplier;
    if (eff >= 0.98) return false;
    this.emitCounter = (this.emitCounter + 1) % 100;
    return this.emitCounter >= Math.max(1, Math.round(eff * 100));
  }

  private isWithinCameraView(x: number, y: number, z: number, padRadius: number = 4.5): boolean {
    if (!this.hasCamera) return true;
    const dx = x - this.camPos.x;
    const dy = y - this.camPos.y;
    const dz = z - this.camPos.z;
    const distSq = dx * dx + dy * dy + dz * dz;
    if (distSq > this.maxEmitDistSq) return false;
    if (distSq <= this.nearBubbleDistSq) return true;
    this._tmpSphere.center.set(x, y, z);
    this._tmpSphere.radius = padRadius;
    return this.frustum.intersectsSphere(this._tmpSphere);
  }

  private isPosWithinCameraView(pos: THREE.Vector3, padRadius: number = 4.5): boolean {
    return this.isWithinCameraView(pos.x, pos.y, pos.z, padRadius);
  }

  private allocSmokeSlot(): PointParticleSlot {
    const cap = Math.max(1, Math.min(this.maxSmoke, Math.round(this.maxSmoke * Math.min(1, this.densityScale + 0.15))));
    if (this.smokeActive < cap) {
      return this.smokePool[this.smokeActive++];
    }
    this.smokeEvictCursor = (this.smokeEvictCursor + 1) % cap;
    return this.smokePool[this.smokeEvictCursor];
  }

  private allocSparkSlot(): SparkSlot {
    const cap = Math.max(1, Math.min(this.maxSparks, Math.round(this.maxSparks * Math.min(1, this.densityScale + 0.2))));
    if (this.sparkActive < cap) {
      return this.sparkPool[this.sparkActive++];
    }
    this.sparkEvictCursor = (this.sparkEvictCursor + 1) % cap;
    return this.sparkPool[this.sparkEvictCursor];
  }

  private allocFxSlot(): PointParticleSlot {
    const cap = Math.max(1, Math.min(this.maxFx, Math.round(this.maxFx * Math.min(1, this.densityScale + 0.2))));
    if (this.fxActive < cap) {
      return this.fxPool[this.fxActive++];
    }
    this.fxEvictCursor = (this.fxEvictCursor + 1) % cap;
    return this.fxPool[this.fxEvictCursor];
  }

  private allocDebrisSlotIdx(): number {
    const cap = Math.max(1, Math.min(this.maxDebris, Math.round(this.maxDebris * Math.min(1, this.densityScale + 0.2))));
    if (this.debrisActive < cap) {
      return this.debrisActive++;
    }
    this.debrisEvictCursor = (this.debrisEvictCursor + 1) % cap;
    return this.debrisEvictCursor;
  }

  private allocSplashSlot(): SplashSlot {
    const cap = Math.max(1, Math.min(this.maxSplashes, Math.round(this.maxSplashes * Math.min(1, this.densityScale + 0.15))));
    if (this.splashActive < cap) {
      return this.splashPool[this.splashActive++];
    }
    this.splashEvictCursor = (this.splashEvictCursor + 1) % cap;
    return this.splashPool[this.splashEvictCursor];
  }

  private refreshWeatherLayer() {
    const type = this.weatherType;
    if (this.densityScale <= 0 || type === 'clear' || type === 'monaco_sun') {
      this.weatherActiveCount = 0;
      this.weatherPoints.visible = false;
      this.weatherGeo.setDrawRange(0, 0);
      return;
    }

    // Medium (30%) disables atmospheric fog/mist; Mobile simpleOnly skips weather fog & mist
    if (type === 'fog' && !this.allowFogMist) {
      this.weatherActiveCount = 0;
      this.weatherPoints.visible = false;
      this.weatherGeo.setDrawRange(0, 0);
      return;
    }
    if (this.simpleOnly) {
      this.weatherActiveCount = 0;
      this.weatherPoints.visible = false;
      this.weatherGeo.setDrawRange(0, 0);
      return;
    }

    const rainBoost = type === 'rain' ? THREE.MathUtils.clamp(this.rainIntensity, 0.85, 1.35) : 1.0;
    const count = Math.min(
      this.maxWeather,
      Math.max(0, Math.round(this.maxWeather * this.densityScale * rainBoost))
    );
    this.weatherActiveCount = count;

    for (let i = 0; i < count; i++) {
      this.weatherPositions[i * 3 + 0] = (Math.random() - 0.5) * 140;
      this.weatherPositions[i * 3 + 1] = Math.random() * 40;
      this.weatherPositions[i * 3 + 2] = (Math.random() - 0.5) * 140;
    }
    (this.weatherGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    this.weatherGeo.setDrawRange(0, count);

    if (type === 'rain') {
      this.weatherMat.map = this.rainSpriteTex;
      this.weatherMat.color.setHex(0xdbeafe);
      this.weatherMat.size = this.rainIntensity > 1.2 ? 1.05 : 0.90;
      this.weatherMat.opacity = this.rainIntensity > 1.2 ? 0.44 : 0.36;
    } else if (type === 'fog') {
      this.weatherMat.map = this.smokeSpriteTex;
      this.weatherMat.color.setHex(0xe2e8f0);
      this.weatherMat.size = 2.6;
      this.weatherMat.opacity = 0.26;
    } else if (type === 'sunset') {
      this.weatherMat.map = this.smokeSpriteTex;
      this.weatherMat.color.setHex(0xfed7aa);
      this.weatherMat.size = 0.55;
      this.weatherMat.opacity = 0.24;
    } else {
      // night
      this.weatherMat.map = this.smokeSpriteTex;
      this.weatherMat.color.setHex(0x7dd3fc);
      this.weatherMat.size = 0.55;
      this.weatherMat.opacity = 0.24;
    }
    this.weatherMat.needsUpdate = true;
    this.weatherPoints.visible = count > 0;
  }

  public initWeather(type: WeatherMode) {
    this.weatherType = type;
    this.refreshWeatherLayer();
  }

  public emitSkidMark(
    pos: THREE.Vector3,
    yaw: number,
    length: number = 1.35,
    width: number = 0.42
  ) {
    if (this.densityScale <= 0) return;
    if (this.densityScale < 0.45 && this.shouldThrottle()) return;
    if (!this.isPosWithinCameraView(pos, 5)) return;

    this._tmpSkidDummy.position.set(pos.x, pos.y + 0.04, pos.z);
    this._tmpSkidDummy.rotation.set(0, yaw, 0);
    this._tmpSkidDummy.scale.set(width / 0.42, 1, Math.max(0.7, length / 1.35));
    this._tmpSkidDummy.updateMatrix();
    this.skidInst.setMatrixAt(this.skidCursor, this._tmpSkidDummy.matrix);
    this.skidInst.instanceMatrix.needsUpdate = true;
    this.skidCursor = (this.skidCursor + 1) % this.maxSkids;
  }

  /**
   * Underfloor titanium spark streaks — emitted ONLY at high speed (speedNorm >= 0.78).
   */
  public emitFloorSparks(pos: THREE.Vector3, dir: THREE.Vector3, speedNorm: number) {
    if (this.densityScale <= 0 || speedNorm < 0.78) return;
    if (!this.isPosWithinCameraView(pos, 4)) return;
    if (this.shouldThrottle(speedNorm > 0.92 ? 1.25 : 0.9)) return;

    const count = this.simpleOnly ? 1 : speedNorm > 0.94 ? 3 : 2;
    const speedFactor = THREE.MathUtils.clamp((speedNorm - 0.78) / 0.25, 0.2, 1.0);
    for (let i = 0; i < count; i++) {
      const s = this.allocSparkSlot();
      s.x = pos.x + (Math.random() - 0.5) * 0.65;
      s.y = pos.y + 0.09 + Math.random() * 0.06;
      s.z = pos.z + (Math.random() - 0.5) * 0.65;
      s.vx = -dir.x * (9.5 + Math.random() * 6.5) + (Math.random() - 0.5) * 3.4;
      s.vy = 1.1 + Math.random() * 2.2 * speedFactor;
      s.vz = -dir.z * (9.5 + Math.random() * 6.5) + (Math.random() - 0.5) * 3.4;
      s.life = 0;
      s.maxLife = 0.14 + Math.random() * 0.11;
      s.length = 0.42 + speedFactor * 0.55 + Math.random() * 0.28;
      s.width = 0.055 + Math.random() * 0.03;
      s.drag = 1.8;
      s.gravity = 11.5;
      s.floorY = pos.y + 0.03;
      // Orange -> bright white-hot streak
      s.r0 = ParticleSystem.COL_SPARK_ORANGE.r;
      s.g0 = ParticleSystem.COL_SPARK_ORANGE.g;
      s.b0 = ParticleSystem.COL_SPARK_ORANGE.b;
      s.r1 = ParticleSystem.COL_SPARK_WHITE.r;
      s.g1 = ParticleSystem.COL_SPARK_WHITE.g;
      s.b1 = ParticleSystem.COL_SPARK_WHITE.b;
    }
  }

  public emitDriftSmoke(
    pos: THREE.Vector3,
    dir: THREE.Vector3,
    isSparks: boolean = false,
    intensity: number = 1.0,
    speedNorm: number = 0.85
  ) {
    if (this.densityScale <= 0) return;
    if (!this.isPosWithinCameraView(pos, 4.5)) return;

    if (isSparks) {
      this.emitFloorSparks(pos, dir, speedNorm);
      return;
    }

    const clampedInt = THREE.MathUtils.clamp(intensity, 0.5, 2.0);
    if (this.shouldThrottle(clampedInt)) return;

    const puffs = this.simpleOnly ? 1 : clampedInt > 1.25 ? 2 : 1;
    const c = ParticleSystem.COL_SMOKE;
    for (let i = 0; i < puffs; i++) {
      const p = this.allocSmokeSlot();
      p.x = pos.x + (Math.random() - 0.5) * 0.65;
      p.y = pos.y + 0.18 + Math.random() * 0.08;
      p.z = pos.z + (Math.random() - 0.5) * 0.65;
      p.vx = -dir.x * (0.9 + Math.random() * 0.8) + (Math.random() - 0.5) * 1.6;
      p.vy = 0.55 + Math.random() * 0.9;
      p.vz = -dir.z * (0.9 + Math.random() * 0.8) + (Math.random() - 0.5) * 1.6;
      p.life = 0;
      p.maxLife = 0.68 + clampedInt * 0.14;
      p.size = 1.25 + clampedInt * 0.25;
      p.growthRate = 2.6 + clampedInt * 0.5;
      p.drag = 2.1;
      p.gravity = -0.48;
      p.baseAlpha = Math.min(0.78, 0.44 + clampedInt * 0.16);
      p.r = c.r;
      p.g = c.g;
      p.b = c.b;
    }
  }

  public emitOffroadDust(
    pos: THREE.Vector3,
    dir: THREE.Vector3,
    tintHex: string = '#a8844c',
    isGrass: boolean = false
  ) {
    if (this.densityScale <= 0) return;
    if (!this.isPosWithinCameraView(pos, 4.5)) return;
    if (this.shouldThrottle()) return;

    this._tmpColor.set(tintHex);
    const p = this.allocSmokeSlot();
    p.x = pos.x + (Math.random() - 0.5) * 0.7;
    p.y = pos.y + 0.2;
    p.z = pos.z + (Math.random() - 0.5) * 0.7;
    p.vx = -dir.x * 2.8 + (Math.random() - 0.5) * 2.4;
    p.vy = 1.15 + Math.random() * 1.45;
    p.vz = -dir.z * 2.8 + (Math.random() - 0.5) * 2.4;
    p.life = 0;
    p.maxLife = 0.74;
    p.size = 1.48;
    p.growthRate = 2.85;
    p.drag = 2.4;
    p.gravity = 1.15;
    p.baseAlpha = 0.54;
    p.r = this._tmpColor.r;
    p.g = this._tmpColor.g;
    p.b = this._tmpColor.b;

    // Emit flying grass blades / turf clods when leaving track onto grass (disabled on simple mobile mode)
    if (isGrass && !this.simpleOnly) {
      const grassCount = this.densityScale >= 0.85 ? 2 : 1;
      for (let i = 0; i < grassCount; i++) {
        const idx = this.allocDebrisSlotIdx();
        const d = this.debrisPool[idx];
        const col =
          i === 0
            ? ParticleSystem.COL_GRASS_A
            : Math.random() > 0.5
            ? ParticleSystem.COL_GRASS_B
            : ParticleSystem.COL_GRASS_C;
        d.x = pos.x + (Math.random() - 0.5) * 1.1;
        d.y = pos.y + 0.12;
        d.z = pos.z + (Math.random() - 0.5) * 1.1;
        d.vx = -dir.x * (4.5 + Math.random() * 3.5) + (Math.random() - 0.5) * 3.8;
        d.vy = 2.2 + Math.random() * 3.2;
        d.vz = -dir.z * (4.5 + Math.random() * 3.5) + (Math.random() - 0.5) * 3.8;
        d.rx = Math.random() * Math.PI;
        d.ry = Math.random() * Math.PI;
        d.rz = Math.random() * Math.PI;
        d.vrx = (Math.random() - 0.5) * 16;
        d.vry = (Math.random() - 0.5) * 16;
        d.vrz = (Math.random() - 0.5) * 16;
        d.sx = 0.14;
        d.sy = 0.12;
        d.sz = 0.42;
        d.life = 0;
        d.maxLife = 0.58 + Math.random() * 0.25;
        d.floorY = pos.y + 0.04;
        this.debrisInst.setColorAt(idx, col);
        if (this.debrisInst.instanceColor) this.debrisInst.instanceColor.needsUpdate = true;
      }
    }
  }

  public emitRainSpray(pos: THREE.Vector3, dir: THREE.Vector3, heavyRain: boolean = false) {
    if (this.densityScale <= 0) return;
    if (!this.isPosWithinCameraView(pos, 5.5)) return;

    const effHeavy = heavyRain || this.rainIntensity > 1.2;
    const throttleBoost = effHeavy ? 1.45 : 1.0;
    if (this.shouldThrottle(throttleBoost)) return;

    const puffs = this.simpleOnly ? 1 : effHeavy ? 2 : 1;
    const c = ParticleSystem.COL_SPRAY;
    const speedBack = effHeavy ? -9.5 : -7.5;
    for (let i = 0; i < puffs; i++) {
      const p = this.allocSmokeSlot();
      p.x = pos.x - dir.x * 1.45 + (Math.random() - 0.5) * 1.05;
      p.y = pos.y + 0.26 + Math.random() * 0.12;
      p.z = pos.z - dir.z * 1.45 + (Math.random() - 0.5) * 1.05;
      p.vx = dir.x * speedBack + (Math.random() - 0.5) * (effHeavy ? 3.2 : 2.2);
      p.vy = (effHeavy ? 1.85 : 1.35) + Math.random() * (effHeavy ? 2.1 : 1.3);
      p.vz = dir.z * speedBack + (Math.random() - 0.5) * (effHeavy ? 3.2 : 2.2);
      p.life = 0;
      p.maxLife = effHeavy ? 0.52 : 0.42;
      p.size = effHeavy ? 1.68 : 1.32;
      p.growthRate = effHeavy ? 3.25 : 2.55;
      p.drag = 2.4;
      p.gravity = 2.0;
      p.baseAlpha = effHeavy ? 0.56 : 0.42;
      p.r = c.r;
      p.g = c.g;
      p.b = c.b;
    }
  }

  public emitWaterSplash(pos: THREE.Vector3, count: number = 14) {
    if (this.densityScale <= 0) return;
    if (!this.isPosWithinCameraView(pos, 5)) return;

    const n = Math.max(2, Math.round(count * this.densityScale));
    for (let i = 0; i < n; i++) {
      const angle = (i / n) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 2.8 + Math.random() * 5.2;
      const p = this.allocSmokeSlot();
      const light = i % 2 === 0;
      p.x = pos.x;
      p.y = pos.y + 0.28;
      p.z = pos.z;
      p.vx = Math.cos(angle) * spd;
      p.vy = 2.6 + Math.random() * 4.4;
      p.vz = Math.sin(angle) * spd;
      p.life = 0;
      p.maxLife = 0.48 + Math.random() * 0.22;
      p.size = 1.45 + Math.random() * 0.65;
      p.growthRate = 1.6;
      p.drag = 1.8;
      p.gravity = 9.5;
      p.baseAlpha = 0.56;
      p.r = light ? 0.878 : 0.576;
      p.g = light ? 0.949 : 0.773;
      p.b = light ? 0.996 : 0.992;
    }
  }

  public emitTireLockupSmoke(pos: THREE.Vector3, dir: THREE.Vector3, intensity: number = 1.0) {
    if (this.densityScale <= 0) return;
    if (!this.isPosWithinCameraView(pos, 4.5)) return;

    const clampedInt = THREE.MathUtils.clamp(intensity, 0.5, 2.0);
    if (this.shouldThrottle(clampedInt)) return;

    const puffs = this.simpleOnly ? 1 : clampedInt > 1.1 ? 2 : 1;
    const c = ParticleSystem.COL_LOCKUP;
    for (let i = 0; i < puffs; i++) {
      const p = this.allocSmokeSlot();
      p.x = pos.x + (Math.random() - 0.5) * 0.45;
      p.y = pos.y + 0.22;
      p.z = pos.z + (Math.random() - 0.5) * 0.45;
      p.vx = -dir.x * 2.5 + (Math.random() - 0.5) * 1.5;
      p.vy = 0.9 + Math.random() * 1.1;
      p.vz = -dir.z * 2.5 + (Math.random() - 0.5) * 1.5;
      p.life = 0;
      p.maxLife = 0.62 + clampedInt * 0.14;
      p.size = 1.28 + clampedInt * 0.22;
      p.growthRate = 2.45 + clampedInt * 0.45;
      p.drag = 2.15;
      p.gravity = -0.45;
      p.baseAlpha = Math.min(0.84, 0.54 + clampedInt * 0.16);
      p.r = c.r;
      p.g = c.g;
      p.b = c.b;
    }
  }

  /**
   * Glowing orange-red embers emitted near brake discs under heavy braking.
   */
  public emitBrakeEmber(pos: THREE.Vector3, dir: THREE.Vector3, intensity: number = 1.0) {
    if (this.densityScale <= 0 || this.simpleOnly) return;
    if (!this.isPosWithinCameraView(pos, 3.5)) return;
    if (this.shouldThrottle(intensity)) return;

    const count = intensity > 1.2 && this.densityScale >= 0.6 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const f = this.allocFxSlot();
      const hotCore = Math.random() > 0.65;
      const col = hotCore ? ParticleSystem.COL_EMBER_CORE : ParticleSystem.COL_EMBER_HOT;
      f.x = pos.x + (Math.random() - 0.5) * 0.16;
      f.y = pos.y + (Math.random() - 0.5) * 0.12;
      f.z = pos.z + (Math.random() - 0.5) * 0.16;
      f.vx = -dir.x * (2.6 + Math.random() * 2.8) + (Math.random() - 0.5) * 1.6;
      f.vy = 0.45 + Math.random() * 1.3;
      f.vz = -dir.z * (2.6 + Math.random() * 2.8) + (Math.random() - 0.5) * 1.6;
      f.life = 0;
      f.maxLife = 0.18 + Math.random() * 0.14;
      f.size = 0.48 + intensity * 0.16;
      f.growthRate = -0.8;
      f.drag = 2.8;
      f.gravity = 5.5;
      f.baseAlpha = 0.95;
      f.r = col.r;
      f.g = col.g;
      f.b = col.b;
    }
  }

  public emitBoostFlame(pos: THREE.Vector3, dir: THREE.Vector3) {
    if (this.densityScale <= 0) return;
    if (!this.isPosWithinCameraView(pos, 3.5)) return;
    if (this.shouldThrottle()) return;

    const f = this.allocFxSlot();
    const col = Math.random() > 0.35 ? ParticleSystem.COL_FLAME_A : ParticleSystem.COL_FLAME_B;
    f.x = pos.x - dir.x * 1.8;
    f.y = pos.y;
    f.z = pos.z - dir.z * 1.8;
    f.vx = -dir.x * 14 + (Math.random() - 0.5) * 1.5;
    f.vy = (Math.random() - 0.5) * 0.7;
    f.vz = -dir.z * 14 + (Math.random() - 0.5) * 1.5;
    f.life = 0;
    f.maxLife = 0.18;
    f.size = 1.35;
    f.growthRate = -2.0;
    f.drag = 3.0;
    f.gravity = 0;
    f.baseAlpha = 0.92;
    f.r = col.r;
    f.g = col.g;
    f.b = col.b;
  }

  public emitBackfireFlash(pos: THREE.Vector3, dir: THREE.Vector3) {
    if (this.densityScale <= 0) return;
    if (!this.isPosWithinCameraView(pos, 3.5)) return;

    const f = this.allocFxSlot();
    const col = ParticleSystem.COL_SPARK_ORANGE;
    f.x = pos.x - dir.x * 1.85;
    f.y = pos.y + 0.24;
    f.z = pos.z - dir.z * 1.85;
    f.vx = -dir.x * 10 + (Math.random() - 0.5) * 1.2;
    f.vy = 0.3;
    f.vz = -dir.z * 10 + (Math.random() - 0.5) * 1.2;
    f.life = 0;
    f.maxLife = 0.14;
    f.size = 1.15;
    f.growthRate = 2.2;
    f.drag = 4.5;
    f.gravity = 0;
    f.baseAlpha = 0.95;
    f.r = col.r;
    f.g = col.g;
    f.b = col.b;
  }

  public emitImpactSparks(pos: THREE.Vector3, count: number = 8) {
    if (this.densityScale <= 0) return;
    if (!this.isPosWithinCameraView(pos, 4.5)) return;

    const n = Math.max(1, Math.round(count * Math.max(0.35, this.densityScale)));
    for (let i = 0; i < n; i++) {
      const s = this.allocSparkSlot();
      s.x = pos.x + (Math.random() - 0.5) * 0.25;
      s.y = pos.y + 0.08;
      s.z = pos.z + (Math.random() - 0.5) * 0.25;
      s.vx = (Math.random() - 0.5) * 11;
      s.vy = Math.random() * 5.6 + 1.6;
      s.vz = (Math.random() - 0.5) * 11;
      s.life = 0;
      s.maxLife = 0.2 + Math.random() * 0.15;
      s.length = 0.38 + Math.random() * 0.42;
      s.width = 0.055 + Math.random() * 0.025;
      s.drag = 1.8;
      s.gravity = 13.0;
      s.floorY = Math.max(0.03, pos.y - 0.32);
      s.r0 = ParticleSystem.COL_SPARK_ORANGE.r;
      s.g0 = ParticleSystem.COL_SPARK_ORANGE.g;
      s.b0 = ParticleSystem.COL_SPARK_ORANGE.b;
      s.r1 = ParticleSystem.COL_SPARK_WHITE.r;
      s.g1 = ParticleSystem.COL_SPARK_WHITE.g;
      s.b1 = ParticleSystem.COL_SPARK_WHITE.b;
    }
  }

  public emitDamageSmoke(pos: THREE.Vector3) {
    if (this.densityScale <= 0) return;
    if (!this.isPosWithinCameraView(pos, 4.5)) return;
    if (this.shouldThrottle()) return;

    const p = this.allocSmokeSlot();
    const c = ParticleSystem.COL_DAMAGE;
    p.x = pos.x + (Math.random() - 0.5) * 0.4;
    p.y = pos.y + 0.75;
    p.z = pos.z + (Math.random() - 0.5) * 0.4;
    p.vx = (Math.random() - 0.5) * 1.2;
    p.vy = 2.6 + Math.random() * 1.2;
    p.vz = (Math.random() - 0.5) * 1.2;
    p.life = 0;
    p.maxLife = 0.92;
    p.size = 1.45;
    p.growthRate = 2.4;
    p.drag = 1.6;
    p.gravity = -0.8;
    p.baseAlpha = 0.62;
    p.r = c.r;
    p.g = c.g;
    p.b = c.b;
  }

  public emitCrowdSmoke(pos: THREE.Vector3, colorHex: string = '#22c55e') {
    if (this.densityScale <= 0 || this.simpleOnly) return;
    if (!this.isPosWithinCameraView(pos, 16)) return;

    const n = Math.max(1, Math.round(4 * this.densityScale));
    this._tmpColor.set(colorHex);
    for (let i = 0; i < n; i++) {
      const p = this.allocSmokeSlot();
      p.x = pos.x + (Math.random() - 0.5) * 8;
      p.y = pos.y + 5 + Math.random() * 2;
      p.z = pos.z + (Math.random() - 0.5) * 14;
      p.vx = (Math.random() - 0.5) * 1.8;
      p.vy = 4.2 + Math.random() * 2.2;
      p.vz = (Math.random() - 0.5) * 1.8;
      p.life = 0;
      p.maxLife = 1.8 + Math.random() * 0.7;
      p.size = 3.4;
      p.growthRate = 1.8;
      p.drag = 1.4;
      p.gravity = -0.4;
      p.baseAlpha = 0.48;
      p.r = this._tmpColor.r;
      p.g = this._tmpColor.g;
      p.b = this._tmpColor.b;
    }
  }

  /**
   * Pooled carbon-fiber & bodywork collision fragments rendered in 1 draw call.
   */
  public spawnDebris(pos: THREE.Vector3, colorHex: string, count: number = 4) {
    if (this.densityScale <= 0 || this.simpleOnly) return;
    if (!this.isPosWithinCameraView(pos, 6)) return;

    const n = Math.max(1, Math.round(count * Math.max(0.4, this.densityScale)));
    this._tmpColor.set(colorHex);

    for (let i = 0; i < n; i++) {
      const idx = this.allocDebrisSlotIdx();
      const d = this.debrisPool[idx];
      // Mostly dark woven carbon shards + occasional painted bodywork shard
      const col =
        i % 3 === 0
          ? this._tmpColor
          : i % 2 === 0
          ? ParticleSystem.COL_CARBON_A
          : ParticleSystem.COL_CARBON_B;

      d.x = pos.x + (Math.random() - 0.5) * 0.35;
      d.y = pos.y + 0.35;
      d.z = pos.z + (Math.random() - 0.5) * 0.35;
      d.vx = (Math.random() - 0.5) * 15;
      d.vy = 3.8 + Math.random() * 6.2;
      d.vz = (Math.random() - 0.5) * 15;
      d.rx = Math.random() * Math.PI;
      d.ry = Math.random() * Math.PI;
      d.rz = Math.random() * Math.PI;
      d.vrx = (Math.random() - 0.5) * 16;
      d.vry = (Math.random() - 0.5) * 16;
      d.vrz = (Math.random() - 0.5) * 16;

      // Carbon shard proportions
      const varShape = i % 3;
      d.sx = varShape === 0 ? 0.34 : varShape === 1 ? 0.22 : 0.42;
      d.sy = varShape === 1 ? 0.16 : 0.14;
      d.sz = varShape === 0 ? 0.44 : varShape === 1 ? 0.32 : 0.28;
      d.life = 0;
      d.maxLife = 1.9 + Math.random() * 0.5;
      d.floorY = pos.y + 0.05;

      this.debrisInst.setColorAt(idx, col);
      if (this.debrisInst.instanceColor) this.debrisInst.instanceColor.needsUpdate = true;
    }
  }

  private isParticleCulled(x: number, y: number, z: number): boolean {
    if (!this.hasCamera) return false;
    const dx = x - this.camPos.x;
    const dy = y - this.camPos.y;
    const dz = z - this.camPos.z;
    const distSq = dx * dx + dy * dy + dz * dz;
    if (distSq > this.maxSimDistSq) return true;
    if (distSq <= this.nearBubbleDistSq) return false;
    this._tmpSphere.center.set(x, y, z);
    this._tmpSphere.radius = 6.0;
    return !this.frustum.intersectsSphere(this._tmpSphere);
  }

  private updatePointPool(
    pool: PointParticleSlot[],
    activeCount: number,
    positions: Float32Array,
    colors: Float32Array,
    sizes: Float32Array,
    alphas: Float32Array,
    geo: THREE.BufferGeometry,
    points: THREE.Points,
    deltaTime: number
  ): number {
    let i = 0;
    while (i < activeCount) {
      const p = pool[i];
      p.life += deltaTime;
      if (p.life >= p.maxLife || this.isParticleCulled(p.x, p.y, p.z)) {
        activeCount--;
        if (i < activeCount) {
          // Swap active slot contents in-place (zero allocation)
          const last = pool[activeCount];
          pool[activeCount] = p;
          pool[i] = last;
        }
        continue;
      }
      const damp = Math.exp(-p.drag * deltaTime);
      p.vx *= damp;
      p.vy = p.vy * damp - p.gravity * deltaTime;
      p.vz *= damp;
      p.x += p.vx * deltaTime;
      p.y += p.vy * deltaTime;
      p.z += p.vz * deltaTime;
      p.size = Math.max(0.08, p.size + p.growthRate * deltaTime);

      const i3 = i * 3;
      positions[i3 + 0] = p.x;
      positions[i3 + 1] = p.y;
      positions[i3 + 2] = p.z;
      colors[i3 + 0] = p.r;
      colors[i3 + 1] = p.g;
      colors[i3 + 2] = p.b;
      sizes[i] = p.size;

      const lifeT = p.life / p.maxLife;
      const fadeIn = lifeT < 0.12 ? lifeT / 0.12 : 1.0;
      const fadeOut = Math.pow(Math.max(0, 1.0 - lifeT), 1.45);
      alphas[i] = Math.max(0, p.baseAlpha * fadeIn * fadeOut);
      i++;
    }

    geo.setDrawRange(0, activeCount);
    points.visible = activeCount > 0;
    if (activeCount > 0) {
      (geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (geo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
      (geo.attributes.pSize as THREE.BufferAttribute).needsUpdate = true;
      (geo.attributes.pAlpha as THREE.BufferAttribute).needsUpdate = true;
    }
    return activeCount;
  }

  private updateSparks(deltaTime: number) {
    let active = this.sparkActive;
    const pool = this.sparkPool;
    const te = this._tmpMat.elements;
    const cx = this.camPos.x;
    const cy = this.camPos.y;
    const cz = this.camPos.z;

    let i = 0;
    while (i < active) {
      const s = pool[i];
      s.life += deltaTime;
      if (s.life >= s.maxLife || this.isParticleCulled(s.x, s.y, s.z)) {
        active--;
        if (i < active) {
          pool[i] = pool[active];
          pool[active] = s;
        }
        continue;
      }

      const damp = Math.exp(-s.drag * deltaTime);
      s.vx *= damp;
      s.vy = s.vy * damp - s.gravity * deltaTime;
      s.vz *= damp;
      s.x += s.vx * deltaTime;
      s.y += s.vy * deltaTime;
      s.z += s.vz * deltaTime;

      if (s.y < s.floorY) {
        s.y = s.floorY;
        s.vy = Math.abs(s.vy) * 0.42;
      }

      const lifeT = s.life / s.maxLife;
      const fade = 1.0 - lifeT * lifeT;

      // Velocity direction for streak alignment
      const spd = Math.hypot(s.vx, s.vy, s.vz) || 1;
      const dx = s.vx / spd;
      const dy = s.vy / spd;
      const dz = s.vz / spd;

      // Vector from particle toward camera for billboarding width axis
      let tx = cx - s.x;
      let ty = cy - s.y;
      let tz = cz - s.z;
      const tLen = Math.hypot(tx, ty, tz) || 1;
      tx /= tLen;
      ty /= tLen;
      tz /= tLen;

      // side = normalize(cross(toCam, dir))
      let sx = ty * dz - tz * dy;
      let sy = tz * dx - tx * dz;
      let sz = tx * dy - ty * dx;
      const sLen = Math.hypot(sx, sy, sz);
      if (sLen < 1e-4) {
        sx = 1; sy = 0; sz = 0;
      } else {
        sx /= sLen; sy /= sLen; sz /= sLen;
      }

      // normal = cross(dir, side)
      const nx = dy * sz - dz * sy;
      const ny = dz * sx - dx * sz;
      const nz = dx * sy - dy * sx;

      const curLen = s.length * (0.45 + 0.55 * fade);
      const curWid = s.width * (0.5 + 0.5 * fade);

      te[0] = dx * curLen;  te[4] = sx * curWid; te[8] = nx;  te[12] = s.x;
      te[1] = dy * curLen;  te[5] = sy * curWid; te[9] = ny;  te[13] = s.y;
      te[2] = dz * curLen;  te[6] = sz * curWid; te[10] = nz; te[14] = s.z;
      te[3] = 0;            te[7] = 0;           te[11] = 0;  te[15] = 1;
      this.sparkInst.setMatrixAt(i, this._tmpMat);

      // Orange -> bright white-hot core gradient over spark speed/life
      const whiteMix = THREE.MathUtils.clamp((1.0 - lifeT) * 1.15, 0, 1);
      this._tmpColor.setRGB(
        THREE.MathUtils.lerp(s.r0, s.r1, whiteMix) * (0.6 + 0.8 * fade),
        THREE.MathUtils.lerp(s.g0, s.g1, whiteMix) * (0.6 + 0.8 * fade),
        THREE.MathUtils.lerp(s.b0, s.b1, whiteMix) * (0.6 + 0.8 * fade)
      );
      this.sparkInst.setColorAt(i, this._tmpColor);
      i++;
    }

    this.sparkActive = active;
    this.sparkInst.count = active;
    this.sparkInst.visible = active > 0;
    if (active > 0) {
      this.sparkInst.instanceMatrix.needsUpdate = true;
      if (this.sparkInst.instanceColor) this.sparkInst.instanceColor.needsUpdate = true;
    }
  }

  private updateDebris(deltaTime: number) {
    let active = this.debrisActive;
    const pool = this.debrisPool;
    const instColor = this.debrisInst.instanceColor;

    let i = 0;
    while (i < active) {
      const d = pool[i];
      d.life += deltaTime;
      if (d.life >= d.maxLife || this.isParticleCulled(d.x, d.y, d.z)) {
        active--;
        if (i < active) {
          pool[i] = pool[active];
          pool[active] = d;
          if (instColor) {
            // Preserve swapped instance color cleanly without allocating
            const a3 = i * 3;
            const b3 = active * 3;
            const arr = instColor.array as Float32Array;
            arr[a3] = arr[b3];
            arr[a3 + 1] = arr[b3 + 1];
            arr[a3 + 2] = arr[b3 + 2];
            instColor.needsUpdate = true;
          }
        }
        continue;
      }

      d.vy -= 18 * deltaTime;
      d.x += d.vx * deltaTime;
      d.y += d.vy * deltaTime;
      d.z += d.vz * deltaTime;
      d.rx += d.vrx * deltaTime;
      d.ry += d.vry * deltaTime;
      d.rz += d.vrz * deltaTime;
      if (d.y < d.floorY) {
        d.y = d.floorY;
        d.vy = Math.abs(d.vy) * 0.42;
        d.vx *= 0.72;
        d.vz *= 0.72;
      }

      const lifeT = d.life / d.maxLife;
      const shrink = lifeT > 0.78 ? Math.max(0.05, 1.0 - (lifeT - 0.78) / 0.22) : 1.0;

      this._tmpPos.set(d.x, d.y, d.z);
      this._tmpEuler.set(d.rx, d.ry, d.rz);
      this._tmpQuat.setFromEuler(this._tmpEuler);
      this._tmpScale.set(d.sx * shrink, d.sy * shrink, d.sz * shrink);
      this._tmpMat.compose(this._tmpPos, this._tmpQuat, this._tmpScale);
      this.debrisInst.setMatrixAt(i, this._tmpMat);
      i++;
    }

    this.debrisActive = active;
    this.debrisInst.count = active;
    this.debrisInst.visible = active > 0;
    if (active > 0) {
      this.debrisInst.instanceMatrix.needsUpdate = true;
    }
  }

  private updateRainSplashes(deltaTime: number, centerPos: THREE.Vector3) {
    if (this.weatherType === 'rain' && this.densityScale > 0 && !this.simpleOnly) {
      const ratePerSec = 110 * this.densityScale * THREE.MathUtils.clamp(this.rainIntensity, 0.85, 1.65);
      this.splashSpawnAccum += ratePerSec * deltaTime;
      const spawnCount = Math.min(8, Math.floor(this.splashSpawnAccum));
      this.splashSpawnAccum -= spawnCount;

      const anchorX = this.hasCamera ? this.camPos.x + this.camFwd.x * 26 : centerPos.x;
      const anchorZ = this.hasCamera ? this.camPos.z + this.camFwd.z * 26 : centerPos.z;
      const baseY = centerPos.y + 0.04;

      for (let sIdx = 0; sIdx < spawnCount; sIdx++) {
        const sx = anchorX + (Math.random() - 0.5) * 46;
        const sz = anchorZ + (Math.random() - 0.5) * 46;
        if (!this.isWithinCameraView(sx, baseY, sz, 2.0)) continue;
        const sp = this.allocSplashSlot();
        sp.x = sx;
        sp.y = baseY;
        sp.z = sz;
        sp.rotZ = Math.random() * Math.PI * 2;
        sp.life = 0;
        sp.maxLife = 0.16 + Math.random() * 0.08;
        sp.startScale = 0.07;
        sp.endScale = (0.19 + Math.random() * 0.11) * (this.rainIntensity > 1.2 ? 1.18 : 1.0);
        sp.r = ParticleSystem.COL_SPLASH.r;
        sp.g = ParticleSystem.COL_SPLASH.g;
        sp.b = ParticleSystem.COL_SPLASH.b;
      }
    }

    let active = this.splashActive;
    const pool = this.splashPool;
    const te = this._tmpMat.elements;
    let i = 0;
    while (i < active) {
      const sp = pool[i];
      sp.life += deltaTime;
      if (sp.life >= sp.maxLife || this.isParticleCulled(sp.x, sp.y, sp.z)) {
        active--;
        if (i < active) {
          pool[i] = pool[active];
          pool[active] = sp;
        }
        continue;
      }

      const lifeT = sp.life / sp.maxLife;
      const scale = THREE.MathUtils.lerp(sp.startScale, sp.endScale, lifeT);
      const cosZ = Math.cos(sp.rotZ) * scale;
      const sinZ = Math.sin(sp.rotZ) * scale;

      // Ground-aligned XZ ring rotation (-PI/2 around X + Z spin) with zero allocations
      te[0] = cosZ;  te[4] = -sinZ; te[8] = 0;  te[12] = sp.x;
      te[1] = 0;     te[5] = 0;     te[9] = 1;  te[13] = sp.y;
      te[2] = -sinZ; te[6] = -cosZ; te[10] = 0; te[14] = sp.z;
      te[3] = 0;     te[7] = 0;     te[11] = 0; te[15] = 1;
      this.splashInst.setMatrixAt(i, this._tmpMat);

      const fade = 1.0 - lifeT;
      this._tmpColor.setRGB(sp.r * fade, sp.g * fade, sp.b * fade);
      this.splashInst.setColorAt(i, this._tmpColor);
      i++;
    }

    this.splashActive = active;
    this.splashInst.count = active;
    this.splashInst.visible = active > 0;
    if (active > 0) {
      this.splashInst.instanceMatrix.needsUpdate = true;
      if (this.splashInst.instanceColor) this.splashInst.instanceColor.needsUpdate = true;
    }
  }

  public update(deltaTime: number, centerPos: THREE.Vector3, camera?: THREE.Camera) {
    if (camera) {
      this.hasCamera = true;
      this.camPos.copy(camera.position);
      camera.getWorldDirection(this.camFwd);
      if (camera.matrixWorldInverse) {
        this.projScreenMat.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      } else {
        this.camMatInv.copy(camera.matrixWorld).invert();
        this.projScreenMat.multiplyMatrices(camera.projectionMatrix, this.camMatInv);
      }
      this.frustum.setFromProjectionMatrix(this.projScreenMat);
    } else {
      this.hasCamera = false;
      this.camPos.copy(centerPos);
    }

    if (this.densityScale <= 0 || deltaTime <= 0) {
      return;
    }

    const dt = Math.min(0.06, deltaTime);

    if (this.smokeActive > 0) {
      this.smokeActive = this.updatePointPool(
        this.smokePool,
        this.smokeActive,
        this.smokePositions,
        this.smokeColors,
        this.smokeSizes,
        this.smokeAlphas,
        this.smokeGeo,
        this.smokePoints,
        dt
      );
    }

    if (this.sparkActive > 0) {
      this.updateSparks(dt);
    }

    if (this.fxActive > 0) {
      this.fxActive = this.updatePointPool(
        this.fxPool,
        this.fxActive,
        this.fxPositions,
        this.fxColors,
        this.fxSizes,
        this.fxAlphas,
        this.fxGeo,
        this.fxPoints,
        dt
      );
    }

    if (this.debrisActive > 0 && !this.simpleOnly) {
      this.updateDebris(dt);
    }

    if (this.weatherType === 'rain' || this.splashActive > 0) {
      this.updateRainSplashes(dt, centerPos);
    }

    if (this.weatherActiveCount > 0 && this.weatherPoints.visible) {
      const isRain = this.weatherType === 'rain';
      const rainSpeed = isRain ? 40 * THREE.MathUtils.clamp(this.rainIntensity, 0.85, 1.45) : 2.8;
      const anchorX = this.hasCamera ? this.camPos.x + this.camFwd.x * 36 : centerPos.x;
      const anchorZ = this.hasCamera ? this.camPos.z + this.camFwd.z * 36 : centerPos.z;
      const wPos = this.weatherPositions;

      for (let i = 0; i < this.weatherActiveCount; i++) {
        const i3 = i * 3;
        let x = wPos[i3 + 0];
        let y = wPos[i3 + 1];
        let z = wPos[i3 + 2];

        if (isRain) {
          y -= dt * rainSpeed;
          x -= dt * 6.5 * this.rainIntensity;
          z -= dt * 2.2 * this.rainIntensity;
          if (y < centerPos.y - 2) {
            y = centerPos.y + 38 + Math.random() * 6;
            x = anchorX + (Math.random() - 0.5) * 120;
            z = anchorZ + (Math.random() - 0.5) * 120;
          }
        } else {
          y -= dt * 2.8;
          x += Math.sin(y * 0.15) * dt;
          if (y < centerPos.y - 2) {
            y = centerPos.y + 34;
            x = anchorX + (Math.random() - 0.5) * 120;
            z = anchorZ + (Math.random() - 0.5) * 120;
          }
        }

        wPos[i3 + 0] = x;
        wPos[i3 + 1] = y;
        wPos[i3 + 2] = z;
      }
      (this.weatherGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  public getActiveStats() {
    return {
      smoke: this.smokeActive,
      sparks: this.sparkActive,
      fx: this.fxActive,
      debris: this.debrisActive,
      splashes: this.splashActive,
      weather: this.weatherActiveCount,
      enabled: this.densityScale > 0,
      simpleOnly: this.simpleOnly,
      allowFogMist: this.allowFogMist,
    };
  }

  public dispose() {
    this.smokeGeo.dispose();
    this.smokeMat.dispose();
    this.sparkGeo.dispose();
    this.sparkMat.dispose();
    this.sparkInst.dispose();
    this.fxGeo.dispose();
    this.fxMat.dispose();
    this.debrisGeo.dispose();
    this.debrisMat.dispose();
    this.debrisInst.dispose();
    this.splashGeo.dispose();
    this.splashMat.dispose();
    this.splashInst.dispose();
    this.skidGeo.dispose();
    this.skidMat.dispose();
    this.skidInst.dispose();
    this.weatherGeo.dispose();
    this.weatherMat.dispose();
    this.smokeSpriteTex.dispose();
    this.emberSpriteTex.dispose();
    this.sparkStreakTex.dispose();
    this.splashSpriteTex.dispose();
    this.rainSpriteTex.dispose();
    this.skidTex.dispose();
  }
}
