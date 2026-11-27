import * as THREE from 'three';
import {
  buildCar3D,
  CarMeshComponents,
  CHARACTERS,
  setCarShadowCasting,
  STORY_ERA_CARS,
  updateCarVisuals,
} from './carBuilder';
import { getTrackControlPoints } from './trackBuilder';
import {
  AtmosphericSkyRig,
  buildOutdoorEnvironmentTexture,
  createAtmosphericSkyDome,
} from './sceneryArchitecture';
import { CharacterDef } from '../types/game';

export const OPENING_CINEMATIC_DURATION_SEC = 28;

export interface OpeningMirrorRect {
  left: number;
  top: number;
  width: number;
  height: number;
  glBottom: number;
}

export function computeOpeningMirrorRect(
  viewportWidth: number,
  viewportHeight: number
): OpeningMirrorRect {
  const width = Math.round(Math.min(288, Math.max(176, viewportWidth * 0.24)));
  const height = Math.round(width * 0.34);
  const left = Math.round((viewportWidth - width) * 0.5);
  const top = Math.round(Math.max(48, Math.min(74, viewportHeight * 0.095)));
  const glBottom = Math.max(0, viewportHeight - top - height);
  return { left, top, width, height, glBottom };
}

export type OpeningPhaseId =
  | 'rain_pack'
  | 'cockpit_intro'
  | 'mclaren_overtakes'
  | 'cockpit_mirror_pass'
  | 'finale_fade';

export interface OpeningFrameState {
  elapsedSec: number;
  phase: OpeningPhaseId;
  isFirstPerson: boolean;
  showRearview: boolean;
  wiperPhase: number;
  fadeAlpha: number;
  showLogo: boolean;
  finished: boolean;
  cameraSpeedKmh: number;
  buffetIntensity: number;
}

export interface OpeningCinematicWorld {
  root: THREE.Group;
  update: (
    dt: number,
    camera: THREE.PerspectiveCamera,
    rearCamera: THREE.PerspectiveCamera | null
  ) => OpeningFrameState;
  dispose: () => void;
}

interface SpringState {
  pos: number;
  vel: number;
}

interface CarPhysicsState {
  s: number;
  lat: number;
  latVel: number;
  speedMps: number;
  targetSpeedMps: number;
  accelMps2: number;
  yawSlipRad: number;
  steerAngle: number;
  rpm: number;
  gear: number;
  brakeIntensity: number;
  brakeTemp: number;
  draftBoost: number;
  curbHit: number;
  pitchSpring: SpringState;
  rollSpring: SpringState;
  heaveSpring: SpringState;
}

interface CinematicCarEntry {
  id: string;
  mesh: CarMeshComponents;
  isMcLaren: boolean;
  isCameraCar: boolean;
  phys: CarPhysicsState;
  sprayGeo: THREE.BufferGeometry;
  sprayPositions: Float32Array;
  sprayVel: Float32Array;
  sprayLife: Float32Array;
  sprayCursor: number;
  sparkGeo: THREE.BufferGeometry;
  sparkPositions: Float32Array;
  sparkVel: Float32Array;
  sparkLife: Float32Array;
  sparkCursor: number;
}

function stepSpring(spring: SpringState, target: number, stiffness: number, damping: number, dt: number): number {
  const force = -stiffness * (spring.pos - target);
  const dampForce = -damping * spring.vel;
  spring.vel += (force + dampForce) * dt;
  spring.pos += spring.vel * dt;
  return spring.pos;
}

function disposeHierarchy(obj: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  obj.traverse((child) => {
    const mesh = child as THREE.Mesh | THREE.Points;
    if (mesh.geometry) {
      geometries.add(mesh.geometry);
    }
    const rawMat = (mesh as THREE.Mesh).material;
    if (rawMat) {
      const matList = Array.isArray(rawMat) ? rawMat : [rawMat];
      for (const m of matList) {
        materials.add(m);
        const rec = m as unknown as Record<string, unknown>;
        for (const val of Object.values(rec)) {
          if (val && (val as THREE.Texture).isTexture) {
            textures.add(val as THREE.Texture);
          }
        }
      }
    }
  });

  textures.forEach((t) => t.dispose());
  materials.forEach((m) => m.dispose());
  geometries.forEach((g) => g.dispose());
}

function createWetAsphaltMaps(maxAnisotropy: number): {
  colorMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 256;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const cCtx = cCanvas.getContext('2d')!;
  cCtx.fillStyle = '#151a22';
  cCtx.fillRect(0, 0, size, size);

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;
  rCtx.fillStyle = '#303030';
  rCtx.fillRect(0, 0, size, size);

  // Dark rubberized wet racing lines + bright mirror-smooth puddle streaks
  const grooveGrad = cCtx.createLinearGradient(0, 0, size, 0);
  grooveGrad.addColorStop(0, 'rgba(9,12,17,0.52)');
  grooveGrad.addColorStop(0.24, 'rgba(26,33,44,0.34)');
  grooveGrad.addColorStop(0.5, 'rgba(15,20,27,0.56)');
  grooveGrad.addColorStop(0.76, 'rgba(26,33,44,0.34)');
  grooveGrad.addColorStop(1, 'rgba(9,12,17,0.52)');
  cCtx.fillStyle = grooveGrad;
  cCtx.fillRect(0, 0, size, size);

  // White wet-line edge markings
  cCtx.fillStyle = 'rgba(226, 232, 240, 0.42)';
  cCtx.fillRect(6, 0, 5, size);
  cCtx.fillRect(size - 11, 0, 5, size);

  for (let i = 0; i < 140; i++) {
    const px = (Math.sin(i * 41.7) * 0.5 + 0.5) * size;
    const py = (Math.cos(i * 19.3) * 0.5 + 0.5) * size;
    const rw = 10 + (i % 8) * 4;
    const rh = 20 + (i % 5) * 11;
    rCtx.fillStyle = i % 3 === 0 ? 'rgba(6,6,6,0.72)' : 'rgba(64,64,64,0.34)';
    rCtx.beginPath();
    rCtx.ellipse(px, py, rw, rh, 0, 0, Math.PI * 2);
    rCtx.fill();
  }

  for (let i = 0; i < 1100; i++) {
    const gx = (i * 73) % size;
    const gy = (i * 137) % size;
    cCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.038)' : 'rgba(0,0,0,0.09)';
    cCtx.fillRect(gx, gy, 2, 2);
  }

  const colorMap = new THREE.CanvasTexture(cCanvas);
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.repeat.set(1, 86);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(1, 86);
  roughnessMap.anisotropy = maxAnisotropy;

  return { colorMap, roughnessMap };
}

function createSoftParticleTexture(kind: 'spray' | 'rain' | 'spark'): THREE.CanvasTexture {
  const w = kind === 'rain' ? 16 : 64;
  const h = kind === 'rain' ? 96 : 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  if (kind === 'rain') {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, 'rgba(203,230,255,0)');
    grad.addColorStop(0.25, 'rgba(216,238,255,0.62)');
    grad.addColorStop(0.75, 'rgba(241,248,255,0.92)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(w * 0.25, 0, w * 0.5, h);
  } else if (kind === 'spark') {
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 1, w * 0.5, h * 0.5, w * 0.48);
    grad.addColorStop(0, 'rgba(255,250,210,1)');
    grad.addColorStop(0.35, 'rgba(255,175,45,0.85)');
    grad.addColorStop(1, 'rgba(255,80,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  } else {
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 2, w * 0.5, h * 0.5, w * 0.48);
    grad.addColorStop(0, 'rgba(232,242,255,0.68)');
    grad.addColorStop(0.45, 'rgba(206,224,244,0.36)');
    grad.addColorStop(1, 'rgba(180,204,228,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildWetRibbonTrack(
  curve: THREE.CatmullRomCurve3,
  isMobile: boolean,
  maxAnisotropy: number
): {
  trackGroup: THREE.Group;
  wetAsphaltMat: THREE.MeshPhysicalMaterial;
  extraTextures: THREE.Texture[];
} {
  const trackGroup = new THREE.Group();
  trackGroup.name = 'opening_cinematic_track';

  const segments = isMobile ? 220 : 340;
  const halfRoadW = 7.8;
  const curbW = 0.88;
  const apronW = 36;
  const up = new THREE.Vector3(0, 1, 0);

  const roadPositions: number[] = [];
  const roadNormals: number[] = [];
  const roadUvs: number[] = [];
  const roadIndices: number[] = [];

  const apronPositions: number[] = [];
  const apronNormals: number[] = [];
  const apronIndices: number[] = [];

  const curbPositions: number[] = [];
  const curbColors: number[] = [];
  const curbIndices: number[] = [];

  const railLPositions: number[] = [];
  const railRPositions: number[] = [];
  const railIndices: number[] = [];

  const lightDummy = new THREE.Object3D();
  const poleMatrices: THREE.Matrix4[] = [];
  const lampMatrices: THREE.Matrix4[] = [];
  const treeMatrices: THREE.Matrix4[] = [];
  const treeColors: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const t = (i % segments) / segments;
    const pt = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3().crossVectors(tan, up).normalize();

    const pL = pt.clone().addScaledVector(right, -halfRoadW);
    const pR = pt.clone().addScaledVector(right, halfRoadW);
    roadPositions.push(pL.x, pL.y, pL.z, pR.x, pR.y, pR.z);
    roadNormals.push(0, 1, 0, 0, 1, 0);
    roadUvs.push(0, t * 14, 1, t * 14);

    const aL = pt.clone().addScaledVector(right, -(halfRoadW + apronW));
    const aR = pt.clone().addScaledVector(right, halfRoadW + apronW);
    apronPositions.push(aL.x, aL.y - 0.08, aL.z, aR.x, aR.y - 0.08, aR.z);
    apronNormals.push(0, 1, 0, 0, 1, 0);

    const cLOut = pt.clone().addScaledVector(right, -(halfRoadW + curbW));
    const cLIn = pt.clone().addScaledVector(right, -halfRoadW + 0.05);
    const cRIn = pt.clone().addScaledVector(right, halfRoadW - 0.05);
    const cROut = pt.clone().addScaledVector(right, halfRoadW + curbW);
    const isRedStripe = i % 2 === 0;
    const cr = isRedStripe ? 0.85 : 0.92;
    const cg = isRedStripe ? 0.14 : 0.94;
    const cb = isRedStripe ? 0.16 : 0.96;
    curbPositions.push(
      cLOut.x, cLOut.y + 0.025, cLOut.z,
      cLIn.x, cLIn.y + 0.025, cLIn.z,
      cRIn.x, cRIn.y + 0.025, cRIn.z,
      cROut.x, cROut.y + 0.025, cROut.z
    );
    for (let k = 0; k < 4; k++) curbColors.push(cr, cg, cb);

    const wallDist = halfRoadW + 3.2;
    const wL = pt.clone().addScaledVector(right, -wallDist);
    const wR = pt.clone().addScaledVector(right, wallDist);
    railLPositions.push(wL.x, wL.y, wL.z, wL.x, wL.y + 0.95, wL.z);
    railRPositions.push(wR.x, wR.y, wR.z, wR.x, wR.y + 0.95, wR.z);

    if (i < segments && i % (isMobile ? 9 : 6) === 0) {
      const side = i % 12 === 0 ? -1 : 1;
      const poleBase = pt.clone().addScaledVector(right, side * (wallDist + 0.85));
      lightDummy.position.set(poleBase.x, poleBase.y + 3.4, poleBase.z);
      lightDummy.scale.set(1, 1, 1);
      lightDummy.lookAt(pt.x, pt.y + 3.4, pt.z);
      lightDummy.updateMatrix();
      poleMatrices.push(lightDummy.matrix.clone());

      const lampPos = poleBase.clone().addScaledVector(right, -side * 1.1);
      lightDummy.position.set(lampPos.x, poleBase.y + 6.7, lampPos.z);
      lightDummy.updateMatrix();
      lampMatrices.push(lightDummy.matrix.clone());
    }

    // Trackside trees outside guardrails for strong speed parallax in the rain
    if (i < segments && i % (isMobile ? 7 : 4) === 0) {
      for (const side of [-1, 1]) {
        const dist = wallDist + 6.5 + ((i * 13 + (side > 0 ? 7 : 3)) % 14);
        const treePos = pt.clone().addScaledVector(right, side * dist);
        const sFactor = 0.85 + ((i * 7 + (side > 0 ? 1 : 2)) % 5) * 0.12;
        lightDummy.position.set(treePos.x, treePos.y + 4.2 * sFactor, treePos.z);
        lightDummy.rotation.set(0, (i * 0.7) % (Math.PI * 2), 0);
        lightDummy.scale.set(sFactor, sFactor, sFactor);
        lightDummy.updateMatrix();
        treeMatrices.push(lightDummy.matrix.clone());
        const tint = 0.82 + ((i * 11) % 5) * 0.06;
        treeColors.push(0.08 * tint, 0.16 * tint, 0.1 * tint);
      }
    }

    if (i < segments) {
      const base = i * 2;
      roadIndices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
      apronIndices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
      railIndices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);

      const cbBase = i * 4;
      curbIndices.push(cbBase, cbBase + 1, cbBase + 4, cbBase + 1, cbBase + 5, cbBase + 4);
      curbIndices.push(cbBase + 2, cbBase + 3, cbBase + 6, cbBase + 3, cbBase + 7, cbBase + 6);
    }
  }

  const maps = createWetAsphaltMaps(maxAnisotropy);
  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPositions, 3));
  roadGeo.setAttribute('normal', new THREE.Float32BufferAttribute(roadNormals, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
  roadGeo.setIndex(roadIndices);

  const wetAsphaltMat = new THREE.MeshPhysicalMaterial({
    color: '#1c2430',
    map: maps.colorMap,
    roughnessMap: maps.roughnessMap,
    roughness: 0.12,
    metalness: 0.36,
    clearcoat: 0.96,
    clearcoatRoughness: 0.07,
    envMapIntensity: 1.95,
  });
  const roadMesh = new THREE.Mesh(roadGeo, wetAsphaltMat);
  roadMesh.receiveShadow = false;
  roadMesh.castShadow = false;
  trackGroup.add(roadMesh);

  const apronGeo = new THREE.BufferGeometry();
  apronGeo.setAttribute('position', new THREE.Float32BufferAttribute(apronPositions, 3));
  apronGeo.setAttribute('normal', new THREE.Float32BufferAttribute(apronNormals, 3));
  apronGeo.setIndex(apronIndices);
  const apronMesh = new THREE.Mesh(
    apronGeo,
    new THREE.MeshStandardMaterial({
      color: '#0a120d',
      roughness: 0.94,
      metalness: 0.04,
    })
  );
  trackGroup.add(apronMesh);

  const curbGeo = new THREE.BufferGeometry();
  curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbPositions, 3));
  curbGeo.setAttribute('color', new THREE.Float32BufferAttribute(curbColors, 3));
  curbGeo.setIndex(curbIndices);
  curbGeo.computeVertexNormals();
  const curbMesh = new THREE.Mesh(
    curbGeo,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.22,
      metalness: 0.12,
    })
  );
  trackGroup.add(curbMesh);

  const railMat = new THREE.MeshStandardMaterial({
    color: '#526071',
    roughness: 0.34,
    metalness: 0.68,
    side: THREE.DoubleSide,
  });
  const railLGeo = new THREE.BufferGeometry();
  railLGeo.setAttribute('position', new THREE.Float32BufferAttribute(railLPositions, 3));
  railLGeo.setIndex(railIndices);
  railLGeo.computeVertexNormals();
  const railRGeo = new THREE.BufferGeometry();
  railRGeo.setAttribute('position', new THREE.Float32BufferAttribute(railRPositions, 3));
  railRGeo.setIndex(railIndices);
  railRGeo.computeVertexNormals();
  trackGroup.add(new THREE.Mesh(railLGeo, railMat), new THREE.Mesh(railRGeo, railMat));

  if (poleMatrices.length > 0) {
    const poleGeo = new THREE.CylinderGeometry(0.11, 0.16, 6.8, 6);
    const poleMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.5,
      metalness: 0.6,
    });
    const poles = new THREE.InstancedMesh(poleGeo, poleMat, poleMatrices.length);
    poleMatrices.forEach((m, idx) => poles.setMatrixAt(idx, m));
    poles.instanceMatrix.needsUpdate = true;
    poles.computeBoundingSphere();
    trackGroup.add(poles);

    const lampGeo = new THREE.BoxGeometry(1.4, 0.26, 0.55);
    const lampMat = new THREE.MeshBasicMaterial({ color: '#e0f2fe' });
    const lamps = new THREE.InstancedMesh(lampGeo, lampMat, lampMatrices.length);
    lampMatrices.forEach((m, idx) => lamps.setMatrixAt(idx, m));
    lamps.instanceMatrix.needsUpdate = true;
    lamps.computeBoundingSphere();
    trackGroup.add(lamps);
  }

  if (treeMatrices.length > 0) {
    const treeGeo = new THREE.ConeGeometry(2.6, 8.8, 6);
    const treeMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.9,
      metalness: 0.02,
    });
    const trees = new THREE.InstancedMesh(treeGeo, treeMat, treeMatrices.length);
    const c = new THREE.Color();
    treeMatrices.forEach((m, idx) => {
      trees.setMatrixAt(idx, m);
      c.setRGB(treeColors[idx * 3], treeColors[idx * 3 + 1], treeColors[idx * 3 + 2]);
      trees.setColorAt(idx, c);
    });
    trees.instanceMatrix.needsUpdate = true;
    if (trees.instanceColor) trees.instanceColor.needsUpdate = true;
    trees.computeBoundingSphere();
    trackGroup.add(trees);
  }

  return {
    trackGroup,
    wetAsphaltMat,
    extraTextures: [maps.colorMap, maps.roughnessMap],
  };
}

function getCarCharacterById(id: string, fallbackIndex: number): CharacterDef {
  return (
    STORY_ERA_CARS.find((c) => c.id === id) ||
    CHARACTERS.find((c) => c.id === id) ||
    CHARACTERS[fallbackIndex % CHARACTERS.length]
  );
}

export function buildOpeningCinematicWorld(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  options: { isMobile: boolean }
): OpeningCinematicWorld {
  const { isMobile } = options;
  const root = new THREE.Group();
  root.name = 'opening_cinematic_root';

  const prevBackground = scene.background;
  const prevFog = scene.fog;
  const prevEnv = scene.environment;

  const skyRig: AtmosphericSkyRig = createAtmosphericSkyDome('donington', 'rain');
  skyRig.zenithColor.set('#0c121b');
  skyRig.midColor.set('#1c2635');
  skyRig.horizonColor.set('#334155');
  skyRig.fogColor.set('#18212c');
  root.add(skyRig.mesh);

  const envTex = buildOutdoorEnvironmentTexture(renderer, skyRig, isMobile ? 128 : 256);
  scene.background = new THREE.Color('#131922');
  scene.fog = new THREE.FogExp2('#18212c', 0.0046);
  if (envTex) {
    scene.environment = envTex;
  }

  // 3-point rainy atmospheric lighting rig (key + hemisphere + crisp rim for wet clearcoat)
  const hemi = new THREE.HemisphereLight('#94a3b8', '#0f172a', 1.08);
  const keyLight = new THREE.DirectionalLight('#cbd5e1', 1.4);
  keyLight.position.set(60, 95, -45);
  keyLight.castShadow = false;
  const rimLight = new THREE.DirectionalLight('#bae6fd', 0.72);
  rimLight.position.set(-70, 35, 65);
  rimLight.castShadow = false;
  root.add(hemi, keyLight, rimLight);

  const rawPoints = getTrackControlPoints('donington');
  const curve = new THREE.CatmullRomCurve3(rawPoints, true, 'catmullrom', 0.32);
  const trackLength = Math.max(100, curve.getLength());
  const maxAniso = Math.min(8, renderer.capabilities?.getMaxAnisotropy?.() || 1);
  const { trackGroup, extraTextures } = buildWetRibbonTrack(curve, isMobile, maxAniso);
  root.add(trackGroup);

  const mclarenDef = getCarCharacterById('senna_mp4', 0);
  const camCarDef = getCarCharacterById('nitro_f1_26', 0);
  const rivalIds = isMobile
    ? ['silver_f1_26', 'brasil_f1_26']
    : ['silver_f1_26', 'brasil_f1_26', 'papaya_f1_26', 'rosso_f1_26'];

  const carDefs: { id: string; def: CharacterDef; isMcLaren: boolean; isCameraCar: boolean; startS: number; startLat: number }[] = [
    { id: 'mclaren', def: mclarenDef, isMcLaren: true, isCameraCar: false, startS: 0.009, startLat: -1.6 },
    { id: 'cam_car', def: camCarDef, isMcLaren: false, isCameraCar: true, startS: 0.049, startLat: 0.1 },
    ...rivalIds.map((rid, idx) => ({
      id: `rival_${idx}`,
      def: getCarCharacterById(rid, idx + 1),
      isMcLaren: false,
      isCameraCar: false,
      startS: 0.030 + idx * 0.0078,
      startLat: idx % 2 === 0 ? 2.2 : -2.25,
    })),
  ];

  const sprayTex = createSoftParticleTexture('spray');
  const rainTex = createSoftParticleTexture('rain');
  const sparkTex = createSoftParticleTexture('spark');

  const sprayPerCar = isMobile ? 38 : 76;
  const sprayMat = new THREE.PointsMaterial({
    map: sprayTex,
    size: isMobile ? 1.65 : 1.95,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
    blending: THREE.NormalBlending,
    color: '#d4e2f1',
  });

  const sparksPerCar = isMobile ? 8 : 16;
  const sparkMat = new THREE.PointsMaterial({
    map: sparkTex,
    size: isMobile ? 0.32 : 0.38,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    color: '#fbbf24',
  });

  const cars: CinematicCarEntry[] = carDefs.map((entry, idx) => {
    const mesh = buildCar3D(entry.def, undefined, undefined, {
      isPlayerCar: entry.isMcLaren || entry.isCameraCar,
      carIndex: idx,
    });
    setCarShadowCasting(mesh, false);
    mesh.brakeLights.forEach((bl) => {
      const m = bl.material as THREE.MeshStandardMaterial;
      m.color.setHex(0xff2222);
      m.emissive.setHex(0xff1e1e);
      m.emissiveIntensity = 1.95;
    });
    root.add(mesh.root);

    const sprayPositions = new Float32Array(sprayPerCar * 3);
    const sprayVel = new Float32Array(sprayPerCar * 3);
    const sprayLife = new Float32Array(sprayPerCar);
    for (let i = 0; i < sprayPerCar; i++) {
      sprayPositions[i * 3 + 1] = -999;
      sprayLife[i] = 0;
    }
    const sprayGeo = new THREE.BufferGeometry();
    sprayGeo.setAttribute('position', new THREE.BufferAttribute(sprayPositions, 3));
    const sprayPoints = new THREE.Points(sprayGeo, sprayMat);
    sprayPoints.frustumCulled = false;
    root.add(sprayPoints);

    const sparkPositions = new Float32Array(sparksPerCar * 3);
    const sparkVel = new Float32Array(sparksPerCar * 3);
    const sparkLife = new Float32Array(sparksPerCar);
    for (let i = 0; i < sparksPerCar; i++) {
      sparkPositions[i * 3 + 1] = -999;
      sparkLife[i] = 0;
    }
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
    const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
    sparkPoints.frustumCulled = false;
    root.add(sparkPoints);

    return {
      id: entry.id,
      mesh,
      isMcLaren: entry.isMcLaren,
      isCameraCar: entry.isCameraCar,
      phys: {
        s: entry.startS,
        lat: entry.startLat,
        latVel: 0,
        speedMps: 63,
        targetSpeedMps: 64,
        accelMps2: 0,
        yawSlipRad: 0,
        steerAngle: 0,
        rpm: 10800,
        gear: 5,
        brakeIntensity: 0,
        brakeTemp: 180,
        draftBoost: 0,
        curbHit: 0,
        pitchSpring: { pos: 0, vel: 0 },
        rollSpring: { pos: 0, vel: 0 },
        heaveSpring: { pos: 0, vel: 0 },
      },
      sprayGeo,
      sprayPositions,
      sprayVel,
      sprayLife,
      sprayCursor: 0,
      sparkGeo,
      sparkPositions,
      sparkVel,
      sparkLife,
      sparkCursor: 0,
    };
  });

  const mclarenCar = cars[0];
  const camCar = cars[1];
  const rivalCars = cars.slice(2);

  // Falling rain streaks centered around the active camera
  const rainCount = isMobile ? 280 : 680;
  const rainPositions = new Float32Array(rainCount * 3);
  const rainSpanX = 36;
  const rainSpanY = 18;
  const rainSpanZ = 36;
  for (let i = 0; i < rainCount; i++) {
    rainPositions[i * 3] = (Math.random() - 0.5) * rainSpanX;
    rainPositions[i * 3 + 1] = Math.random() * rainSpanY - 2;
    rainPositions[i * 3 + 2] = (Math.random() - 0.5) * rainSpanZ;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainMat = new THREE.PointsMaterial({
    map: rainTex,
    color: '#dbeafe',
    size: isMobile ? 0.54 : 0.64,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
  });
  const rainPoints = new THREE.Points(rainGeo, rainMat);
  rainPoints.frustumCulled = false;
  root.add(rainPoints);

  scene.add(root);

  let elapsedSec = 0;
  let lastPhase: OpeningPhaseId | null = null;
  let camPosInitialized = false;
  let buffetShake = 0;

  // Module/instance reusable vectors (zero GC in loop)
  const _up = new THREE.Vector3(0, 1, 0);
  const _right = new THREE.Vector3();
  const _tan = new THREE.Vector3();
  const _aheadTan = new THREE.Vector3();
  const _fwd = new THREE.Vector3();
  const _pos = new THREE.Vector3();
  const _look = new THREE.Vector3();
  const _camTarget = new THREE.Vector3();
  const _camCurrentPos = new THREE.Vector3();
  const _camCurrentLook = new THREE.Vector3();
  const _rearWheelWorld = new THREE.Vector3();
  const _floorSparkWorld = new THREE.Vector3();
  const _pt = new THREE.Vector3();

  const wrapDeltaS = (fromS: number, toS: number): number => {
    let ds = toS - fromS;
    if (ds < -0.5) ds += 1;
    if (ds > 0.5) ds -= 1;
    return ds;
  };

  // Real longitudinal/lateral vehicle physics + slipstream + suspension ODE
  const stepVehiclePhysics = (t: number, dt: number) => {
    const baseCruiseMps = 62.5; // ~225 km/h wet pace

    // Compute desired pace & lateral racing line for each car based on cinematic narrative
    for (let cIdx = 0; cIdx < cars.length; cIdx++) {
      const entry = cars[cIdx];
      const p = entry.phys;

      // Track curvature ahead (drives braking into corners, lateral G roll, and slip angle)
      _tan.copy(curve.getTangentAt(p.s)).normalize();
      _aheadTan.copy(curve.getTangentAt((p.s + 0.012) % 1)).normalize();
      const curvature = _tan.x * _aheadTan.z - _tan.z * _aheadTan.x;
      const absCurv = Math.abs(curvature);
      const cornerSpeedFactor = 1 - THREE.MathUtils.clamp(absCurv * 1.15, 0, 0.22);

      let desiredSpeed = baseCruiseMps * cornerSpeedFactor;
      let desiredLat = p.lat;

      if (entry.isMcLaren) {
        // McLaren surges from behind pack with slipstream drafts, overtakes rivals 10..15s, passes camCar 18..21s, pulls away 22..28s
        const surgeStage1 = THREE.MathUtils.smoothstep(t, 8.8, 14.8);
        const surgeStage2 = THREE.MathUtils.smoothstep(t, 15.0, 21.5);
        const escapeStage = THREE.MathUtils.smoothstep(t, 21.4, 27.5);
        desiredSpeed =
          (baseCruiseMps + surgeStage1 * 12.5 + surgeStage2 * 9.5 + escapeStage * 11.0) *
          (1 - THREE.MathUtils.clamp(absCurv * 0.72, 0, 0.14));

        if (t < 9.5) {
          desiredLat = -1.6 + Math.sin(t * 0.75) * 0.75;
        } else if (t < 15.2) {
          const k = (t - 9.5) / 5.7;
          desiredLat = Math.sin(k * Math.PI * 3.1) * 3.15;
        } else if (t < 22.0) {
          desiredLat =
            camCar.phys.lat +
            THREE.MathUtils.smoothstep(t, 15.5, 17.6) * 3.15 -
            THREE.MathUtils.smoothstep(t, 20.1, 21.9) * 2.3;
        } else {
          desiredLat = Math.sin(t * 0.45) * 0.7;
        }
      } else if (entry.isCameraCar) {
        const pushPhase =
          THREE.MathUtils.smoothstep(t, 17.5, 19.8) * 5.0 -
          THREE.MathUtils.smoothstep(t, 20.0, 22.2) * 8.5;
        desiredSpeed = (baseCruiseMps + 1.8 + pushPhase) * cornerSpeedFactor;
        desiredLat =
          Math.sin(t * 0.52) * 0.85 -
          THREE.MathUtils.smoothstep(t, 16.4, 19.2) * 1.45 +
          THREE.MathUtils.smoothstep(t, 19.9, 22.0) * 0.75;
      } else {
        const rIdx = Math.max(0, cIdx - 2);
        const baseLats = [2.25, -2.35, 2.55, -2.0];
        const packSpread = (rIdx - 1.5) * 0.4;
        desiredSpeed = (baseCruiseMps - 0.6 + packSpread) * cornerSpeedFactor;
        desiredLat =
          baseLats[rIdx % baseLats.length] + Math.sin(t * 0.62 + rIdx * 1.65) * 0.65;
      }

      // Slipstream wake detection: check if a car is 8m..34m directly ahead in similar lateral lane
      let draft = 0;
      for (let oIdx = 0; oIdx < cars.length; oIdx++) {
        if (oIdx === cIdx) continue;
        const other = cars[oIdx];
        const ds = wrapDeltaS(p.s, other.phys.s);
        const gapM = ds * trackLength;
        if (gapM > 5 && gapM < 36 && Math.abs(p.lat - other.phys.lat) < 2.2) {
          draft = Math.max(draft, 1 - (gapM - 5) / 31);
        }
      }
      p.draftBoost = THREE.MathUtils.damp(p.draftBoost, draft, 6, dt);
      desiredSpeed += p.draftBoost * (entry.isMcLaren ? 5.2 : 2.1);

      // Longitudinal force integration (engine thrust vs aerodynamic drag + wet rolling resistance)
      const speedErr = desiredSpeed - p.speedMps;
      const maxAccel = entry.isMcLaren ? 18.5 : 14.5;
      const maxBrake = -24.0;
      const rawAccel = THREE.MathUtils.clamp(speedErr * 2.2, maxBrake, maxAccel);
      p.accelMps2 = THREE.MathUtils.damp(p.accelMps2, rawAccel, 7.5, dt);
      p.speedMps = THREE.MathUtils.clamp(p.speedMps + p.accelMps2 * dt, 38, 94);

      // Braking intensity & glowing brake discs
      const brakingTarget = p.accelMps2 < -1.8 ? THREE.MathUtils.clamp((-p.accelMps2 - 1.5) / 14, 0, 1) : 0;
      p.brakeIntensity = THREE.MathUtils.damp(p.brakeIntensity, brakingTarget, 10, dt);
      p.brakeTemp = THREE.MathUtils.clamp(
        p.brakeTemp + p.brakeIntensity * 420 * dt - (p.speedMps * 0.75 + 25) * dt,
        160,
        920
      );

      // Advance along track spline
      p.s = ((p.s + (p.speedMps * dt) / trackLength) % 1 + 1) % 1;

      // Lateral spring-damper lane tracking + wet tire slip physics
      const latStiffness = entry.isMcLaren ? 19.5 : 14.0;
      const latDamping = entry.isMcLaren ? 6.8 : 6.0;
      const latAcc = -latStiffness * (p.lat - desiredLat) - latDamping * p.latVel;
      p.latVel += latAcc * dt;
      p.lat = THREE.MathUtils.clamp(p.lat + p.latVel * dt, -5.6, 5.6);

      // Wet cornering slip angle & realistic counter-steer
      const lateralG = (p.speedMps * p.speedMps * curvature) / 68 + p.latVel * 0.28;
      const wetSlipTarget = THREE.MathUtils.clamp(
        -lateralG * 0.042 + Math.sin(t * 9.5 + cIdx) * 0.012 * Math.min(1, absCurv * 6),
        -0.14,
        0.14
      );
      p.yawSlipRad = THREE.MathUtils.damp(p.yawSlipRad, wetSlipTarget, 9, dt);
      p.steerAngle = THREE.MathUtils.clamp(
        curvature * 4.2 + p.latVel * 0.065 - p.yawSlipRad * 0.85,
        -0.44,
        0.44
      );

      // Curb rumble impulse when wheels touch outer edges (|lat| > 4.2m) or wet road micro-bumps
      const onCurb = Math.abs(p.lat) > 4.25 ? 1 : 0;
      p.curbHit = THREE.MathUtils.damp(p.curbHit, onCurb, 16, dt);
      const roadBump =
        Math.sin(p.s * trackLength * 0.36 + cIdx) * 0.008 +
        (onCurb ? Math.sin(p.s * trackLength * 2.4) * 0.022 : 0);

      // 3-DOF Spring-Damper Suspension (Pitch, Roll, Heave)
      const targetPitch = THREE.MathUtils.clamp(-p.accelMps2 * 0.0032, -0.055, 0.048);
      const targetRoll = THREE.MathUtils.clamp(-lateralG * 0.028, -0.065, 0.065);
      const targetHeave = roadBump - Math.min(0.022, (p.speedMps - 50) * 0.0004);
      const pitch = stepSpring(p.pitchSpring, targetPitch, 115, 15, dt);
      const roll = stepSpring(p.rollSpring, targetRoll, 130, 16, dt);
      const heave = stepSpring(p.heaveSpring, targetHeave, 185, 19, dt);

      // Realistic 7-speed F1 RPM curve
      const kmh = p.speedMps * 3.6;
      const newGear = THREE.MathUtils.clamp(Math.floor((kmh - 70) / 36) + 2, 2, 7);
      p.gear = newGear;
      const gearMinKmh = (newGear - 2) * 36 + 70;
      const gearProgress = THREE.MathUtils.clamp((kmh - gearMinKmh) / 40, 0.25, 1.0);
      const targetRpm = 8400 + gearProgress * 4900;
      p.rpm = THREE.MathUtils.damp(p.rpm, targetRpm, 14, dt);

      // Sync 3D chassis transform with track frame + yaw slip angle
      _pt.copy(curve.getPointAt(p.s));
      _tan.copy(curve.getTangentAt(p.s)).normalize();
      _right.crossVectors(_tan, _up).normalize();

      _pos.copy(_pt).addScaledVector(_right, p.lat);
      entry.mesh.root.position.copy(_pos);
      _look.copy(_pos).add(_tan);
      entry.mesh.root.lookAt(_look);
      entry.mesh.root.rotateY(p.yawSlipRad);

      updateCarVisuals(entry.mesh, p.steerAngle, p.speedMps, p.brakeIntensity > 0.25, dt, {
        rpm: p.rpm,
        suspensionPitch: pitch,
        suspensionRoll: roll,
        suspensionHeave: heave,
        brakeIntensity: p.brakeIntensity,
        brakeTemp: p.brakeTemp,
        driverMode: 'race',
        animProgress: 1,
      });

      // Emit velocity-scaled wet rooster-tail spray + puddle surges
      const puddleZone = Math.sin(p.s * Math.PI * 14) > 0.55 ? 1.55 : 1.0;
      const speedFactor = THREE.MathUtils.clamp((p.speedMps - 40) / 42, 0.4, 1.35);
      const spawnCount = isMobile ? 2 : Math.round(3 + puddleZone * 2);
      for (let k = 0; k < spawnCount; k++) {
        const idx = entry.sprayCursor;
        entry.sprayCursor = (entry.sprayCursor + 1) % sprayPerCar;
        const sideWheel = k % 2 === 0 ? entry.mesh.wheelRearLeft : entry.mesh.wheelRearRight;
        sideWheel.getWorldPosition(_rearWheelWorld);
        const p3 = idx * 3;
        entry.sprayPositions[p3] = _rearWheelWorld.x - _tan.x * 0.72 + (Math.random() - 0.5) * 0.48;
        entry.sprayPositions[p3 + 1] = _rearWheelWorld.y + 0.14 + Math.random() * 0.24;
        entry.sprayPositions[p3 + 2] = _rearWheelWorld.z - _tan.z * 0.72 + (Math.random() - 0.5) * 0.48;
        entry.sprayVel[p3] = -_tan.x * (p.speedMps * 0.24 * speedFactor) + (Math.random() - 0.5) * 3.6;
        entry.sprayVel[p3 + 1] = (2.8 + Math.random() * 3.4) * puddleZone * speedFactor;
        entry.sprayVel[p3 + 2] = -_tan.z * (p.speedMps * 0.24 * speedFactor) + (Math.random() - 0.5) * 3.6;
        entry.sprayLife[idx] = (0.58 + Math.random() * 0.42) * puddleZone;
      }

      for (let i = 0; i < sprayPerCar; i++) {
        if (entry.sprayLife[i] <= 0) continue;
        entry.sprayLife[i] -= dt;
        const p3 = i * 3;
        if (entry.sprayLife[i] <= 0) {
          entry.sprayPositions[p3 + 1] = -999;
        } else {
          entry.sprayPositions[p3] += entry.sprayVel[p3] * dt;
          entry.sprayPositions[p3 + 1] += entry.sprayVel[p3 + 1] * dt;
          entry.sprayPositions[p3 + 2] += entry.sprayVel[p3 + 2] * dt;
          entry.sprayVel[p3 + 1] -= 5.6 * dt;
        }
      }
      (entry.sprayGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;

      // Titanium skid-block sparks under high downforce compression or curb strike
      const sparkChance =
        (p.speedMps > 69 ? 0.35 : 0.08) + p.curbHit * 0.65 + (entry.isMcLaren && t > 11 ? 0.25 : 0);
      if (Math.random() < sparkChance) {
        const sIdx = entry.sparkCursor;
        entry.sparkCursor = (entry.sparkCursor + 1) % sparksPerCar;
        _floorSparkWorld.copy(_pos).addScaledVector(_tan, -1.15);
        const s3 = sIdx * 3;
        entry.sparkPositions[s3] = _floorSparkWorld.x + (Math.random() - 0.5) * 0.55;
        entry.sparkPositions[s3 + 1] = _floorSparkWorld.y + 0.09;
        entry.sparkPositions[s3 + 2] = _floorSparkWorld.z + (Math.random() - 0.5) * 0.55;
        entry.sparkVel[s3] = -_tan.x * (p.speedMps * 0.34) + (Math.random() - 0.5) * 4.2;
        entry.sparkVel[s3 + 1] = 0.8 + Math.random() * 2.1;
        entry.sparkVel[s3 + 2] = -_tan.z * (p.speedMps * 0.34) + (Math.random() - 0.5) * 4.2;
        entry.sparkLife[sIdx] = 0.22 + Math.random() * 0.18;
      }

      for (let i = 0; i < sparksPerCar; i++) {
        if (entry.sparkLife[i] <= 0) continue;
        entry.sparkLife[i] -= dt;
        const s3 = i * 3;
        if (entry.sparkLife[i] <= 0) {
          entry.sparkPositions[s3 + 1] = -999;
        } else {
          entry.sparkPositions[s3] += entry.sparkVel[s3] * dt;
          entry.sparkPositions[s3 + 1] += entry.sparkVel[s3 + 1] * dt;
          entry.sparkPositions[s3 + 2] += entry.sparkVel[s3 + 2] * dt;
          entry.sparkVel[s3 + 1] -= 9.8 * dt;
          if (entry.sparkPositions[s3 + 1] < _pos.y + 0.04) {
            entry.sparkPositions[s3 + 1] = _pos.y + 0.04;
            entry.sparkVel[s3 + 1] = Math.abs(entry.sparkVel[s3 + 1]) * 0.45;
          }
        }
      }
      (entry.sparkGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    }
  };

  // Run 25 warm-up physics ticks so cars start in authentic speed/suspension state
  for (let i = 0; i < 25; i++) {
    stepVehiclePhysics(0.016, 0.016);
  }

  const update = (
    dt: number,
    camera: THREE.PerspectiveCamera,
    rearCamera: THREE.PerspectiveCamera | null
  ): OpeningFrameState => {
    const safeDt = THREE.MathUtils.clamp(dt, 1 / 120, 0.05);
    elapsedSec = Math.min(OPENING_CINEMATIC_DURATION_SEC, elapsedSec + safeDt);
    const t = elapsedSec;

    // Sub-step physics at <= 1/60s for rock-solid suspension & lateral spring accuracy
    const subSteps = safeDt > 0.022 ? 2 : 1;
    const subDt = safeDt / subSteps;
    for (let s = 0; s < subSteps; s++) {
      stepVehiclePhysics(t, subDt);
    }

    let phase: OpeningPhaseId = 'rain_pack';
    let isFirstPerson = false;
    let showRearview = false;

    if (t < 6) {
      phase = 'rain_pack';
    } else if (t < 10) {
      phase = 'cockpit_intro';
      isFirstPerson = true;
    } else if (t < 15) {
      phase = 'mclaren_overtakes';
    } else if (t < 22) {
      phase = 'cockpit_mirror_pass';
      isFirstPerson = true;
      showRearview = !isMobile;
    } else {
      phase = 'finale_fade';
    }

    const phaseSwitched = lastPhase !== phase;
    lastPhase = phase;

    camCar.mesh.headGroup.visible = !isFirstPerson;

    // Distant storm lightning flashes illuminating wet reflections briefly
    const flashPulse = (peakTime: number) => {
      const dist = Math.abs(t - peakTime);
      return dist < 0.16 ? (1 - dist / 0.16) : 0;
    };
    const lightning = Math.max(flashPulse(4.2), flashPulse(13.4), flashPulse(19.6));
    rimLight.intensity = 0.72 + lightning * 2.1;
    keyLight.intensity = 1.4 + lightning * 1.4;

    // Calculate physical aerodynamic wake buffeting when McLaren blasts past camCar (~18.4..21.2s)
    const dsPass = Math.abs(wrapDeltaS(camCar.phys.s, mclarenCar.phys.s)) * trackLength;
    const passProximity = phase === 'cockpit_mirror_pass' && dsPass < 14 ? 1 - dsPass / 14 : 0;
    const targetBuffet =
      passProximity * 0.85 +
      (isFirstPerson ? camCar.phys.curbHit * 0.45 : 0) +
      (phase === 'mclaren_overtakes' ? 0.22 : 0);
    buffetShake = THREE.MathUtils.damp(buffetShake, targetBuffet, 12, safeDt);

    let activeCarSpeedKmh = camCar.phys.speedMps * 3.6;

    if (phase === 'rain_pack') {
      if (t < 3.1) {
        // Low trackside camera looking back as the rainy pack thunders toward the lens
        const anchorS = ((camCar.phys.s + 0.02 - t * 0.0038) % 1 + 1) % 1;
        _pt.copy(curve.getPointAt(anchorS));
        _tan.copy(curve.getTangentAt(anchorS)).normalize();
        _right.crossVectors(_tan, _up).normalize();
        _camTarget.copy(_pt).addScaledVector(_right, -5.5);
        _camTarget.y = _pt.y + 0.58;
        _look.set(
          camCar.mesh.root.position.x,
          camCar.mesh.root.position.y + 0.52,
          camCar.mesh.root.position.z
        );
        camera.fov = 38;
        if (!camPosInitialized || phaseSwitched) {
          _camCurrentPos.copy(_camTarget);
          _camCurrentLook.copy(_look);
          camPosInitialized = true;
        } else {
          _camCurrentPos.lerp(_camTarget, 1 - Math.exp(-9 * safeDt));
          _camCurrentLook.lerp(_look, 1 - Math.exp(-12 * safeDt));
        }
        // Subtle aero shockwave shake as pack passes close around t=2.2..3.0
        const wave = Math.max(0, 1 - Math.abs(t - 2.45) / 0.7);
        _camCurrentPos.y += Math.sin(t * 58) * 0.032 * wave;
      } else {
        // Low travelling dolly alongside the wet pack at tire height
        const k = (t - 3.1) / 2.9;
        const sFocus = ((THREE.MathUtils.lerp(camCar.phys.s - 0.008, camCar.phys.s + 0.004, k) % 1) + 1) % 1;
        _pt.copy(curve.getPointAt(sFocus));
        _tan.copy(curve.getTangentAt(sFocus)).normalize();
        _right.crossVectors(_tan, _up).normalize();
        _camTarget
          .copy(_pt)
          .addScaledVector(_right, -6.1 + k * 1.05)
          .addScaledVector(_tan, 3.8);
        _camTarget.y = _pt.y + 0.74;
        _look.set(
          camCar.mesh.root.position.x,
          camCar.mesh.root.position.y + 0.5,
          camCar.mesh.root.position.z
        );
        camera.fov = 44;
        _camCurrentPos.lerp(_camTarget, 1 - Math.exp(-7 * safeDt));
        _camCurrentLook.lerp(_look, 1 - Math.exp(-10 * safeDt));
      }
      camera.position.copy(_camCurrentPos);
      camera.lookAt(_camCurrentLook);
    } else if (phase === 'cockpit_intro' || phase === 'cockpit_mirror_pass') {
      // First-person cockpit camera driven by real suspension pitch, heave, curb vibration, and lateral G head-lean
      camCar.mesh.root.getWorldDirection(_fwd);
      _right.crossVectors(_fwd, _up).normalize();

      const vibAmp = 0.003 + buffetShake * 0.009;
      const vibX = (Math.sin(t * 47) + Math.cos(t * 29)) * vibAmp;
      const vibY = (Math.sin(t * 63) + Math.cos(t * 37)) * vibAmp;

      // Dynamic speed-sensitive FOV + brake/accel pitch reaction
      const speedFovBoost = THREE.MathUtils.clamp((camCar.phys.speedMps - 58) * 0.24, 0, 5.5);
      camera.fov = THREE.MathUtils.damp(camera.fov, 57.5 + speedFovBoost, 8, safeDt);

      const suspPitchShift = camCar.phys.pitchSpring.pos * 1.8;
      const suspHeaveShift = camCar.phys.heaveSpring.pos * 0.85;
      _camTarget
        .copy(camCar.mesh.root.position)
        .addScaledVector(_fwd, 0.05 - suspPitchShift)
        .addScaledVector(_up, 0.87 + suspHeaveShift + vibY)
        .addScaledVector(_right, vibX + camCar.phys.rollSpring.pos * 0.7);

      const sideGlance =
        phase === 'cockpit_mirror_pass'
          ? Math.sin(THREE.MathUtils.clamp((t - 17.7) / 2.8, 0, 1) * Math.PI) * 3.95
          : 0;
      _look
        .copy(_camTarget)
        .addScaledVector(_fwd, 22)
        .addScaledVector(_up, -2.1 + camCar.phys.pitchSpring.pos * 8)
        .addScaledVector(_right, sideGlance + camCar.phys.steerAngle * -1.45);

      camera.position.copy(_camTarget);
      camera.lookAt(_look);

      if (showRearview && rearCamera) {
        rearCamera.fov = 46;
        rearCamera.position
          .copy(camCar.mesh.root.position)
          .addScaledVector(_fwd, 0.32)
          .addScaledVector(_up, 0.96 + suspHeaveShift);
        _look
          .copy(rearCamera.position)
          .addScaledVector(_fwd, -26)
          .addScaledVector(_up, -0.45);
        rearCamera.lookAt(_look);
        rearCamera.updateProjectionMatrix();
      }
    } else if (phase === 'mclaren_overtakes') {
      activeCarSpeedKmh = mclarenCar.phys.speedMps * 3.6;
      mclarenCar.mesh.root.getWorldDirection(_fwd);
      _right.crossVectors(_fwd, _up).normalize();
      const sweep = Math.sin(((t - 10) / 5) * Math.PI * 1.2);
      camera.fov = THREE.MathUtils.damp(
        camera.fov,
        42 + THREE.MathUtils.clamp((mclarenCar.phys.speedMps - 64) * 0.35, 0, 6),
        6,
        safeDt
      );
      _camTarget
        .copy(mclarenCar.mesh.root.position)
        .addScaledVector(_fwd, -4.6 + sweep * 1.05)
        .addScaledVector(_right, -2.4 + sweep * 3.6)
        .addScaledVector(_up, 1.32);
      _look
        .copy(mclarenCar.mesh.root.position)
        .addScaledVector(_fwd, 4.4)
        .addScaledVector(_up, 0.56);

      if (phaseSwitched) {
        _camCurrentPos.copy(_camTarget);
        _camCurrentLook.copy(_look);
      } else {
        _camCurrentPos.lerp(_camTarget, 1 - Math.exp(-8.5 * safeDt));
        _camCurrentLook.lerp(_look, 1 - Math.exp(-12 * safeDt));
      }
      camera.position.copy(_camCurrentPos);
      camera.lookAt(_camCurrentLook);
    } else {
      activeCarSpeedKmh = mclarenCar.phys.speedMps * 3.6;
      mclarenCar.mesh.root.getWorldDirection(_fwd);
      _right.crossVectors(_fwd, _up).normalize();
      const k = THREE.MathUtils.clamp((t - 22) / 6, 0, 1);
      camera.fov = THREE.MathUtils.damp(camera.fov, 38, 6, safeDt);
      _camTarget
        .copy(mclarenCar.mesh.root.position)
        .addScaledVector(_fwd, -5.2 - k * 15.5)
        .addScaledVector(_right, 1.3 - k * 0.8)
        .addScaledVector(_up, 1.12 + k * 0.45);
      _look
        .copy(mclarenCar.mesh.root.position)
        .addScaledVector(_fwd, 2.5)
        .addScaledVector(_up, 0.55);

      if (phaseSwitched) {
        _camCurrentPos.copy(_camTarget);
        _camCurrentLook.copy(_look);
      } else {
        _camCurrentPos.lerp(_camTarget, 1 - Math.exp(-7.5 * safeDt));
        _camCurrentLook.lerp(_look, 1 - Math.exp(-10 * safeDt));
      }
      camera.position.copy(_camCurrentPos);
      camera.lookAt(_camCurrentLook);
    }

    camera.updateProjectionMatrix();
    skyRig.update(t, camera.position);

    // Animate falling rain volume around active camera
    rainPoints.position.set(camera.position.x, camera.position.y - 3.5, camera.position.z);
    const rPos = rainGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < rainCount; i++) {
      let y = rPos.getY(i) - safeDt * 26;
      let z = rPos.getZ(i) - safeDt * 6.5;
      if (y < -2) {
        y = rainSpanY - 2;
        z = (Math.random() - 0.5) * rainSpanZ;
      }
      if (z < -rainSpanZ * 0.5) z += rainSpanZ;
      rPos.setY(i, y);
      rPos.setZ(i, z);
    }
    rPos.needsUpdate = true;

    const fadeAlpha = THREE.MathUtils.smoothstep(t, 23.6, 26.2);
    const showLogo = t >= 24.4;
    const finished = t >= OPENING_CINEMATIC_DURATION_SEC;

    return {
      elapsedSec: t,
      phase,
      isFirstPerson,
      showRearview,
      wiperPhase: (t * 1.45) % 1,
      fadeAlpha,
      showLogo,
      finished,
      cameraSpeedKmh: Math.round(activeCarSpeedKmh),
      buffetIntensity: buffetShake,
    };
  };

  const dispose = () => {
    scene.remove(root);
    scene.background = prevBackground;
    scene.fog = prevFog;
    scene.environment = prevEnv;
    if (envTex) envTex.dispose();
    extraTextures.forEach((tex) => tex.dispose());
    sprayTex.dispose();
    rainTex.dispose();
    sparkTex.dispose();
    rainMat.dispose();
    sprayMat.dispose();
    sparkMat.dispose();
    disposeHierarchy(root);
  };

  return {
    root,
    update,
    dispose,
  };
}
