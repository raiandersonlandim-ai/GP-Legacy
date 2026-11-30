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
import { unregisterCharacterLod } from './characterLod';

export const OPENING_CINEMATIC_DURATION_SEC = 29;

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
  isSennaCloseup: boolean;
  showCloseupDof: boolean;
  fadeAlpha: number;
  showLogo: boolean;
  finished: boolean;
  cameraSpeedKmh: number;
  speedRatio: number;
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
    if (child.userData?.characterLodEntry) {
      unregisterCharacterLod(child);
    }
    const mesh = child as THREE.Mesh | THREE.Points;
    if (
      mesh.geometry &&
      !mesh.geometry.userData?.isSharedGlbResource &&
      !mesh.geometry.userData?.isSharedGeometry
    ) {
      geometries.add(mesh.geometry);
    }
    const rawMat = (mesh as THREE.Mesh).material;
    if (rawMat) {
      const matList = Array.isArray(rawMat) ? rawMat : [rawMat];
      for (const m of matList) {
        if (!m || m.userData?.isSharedGlbResource || m.userData?.isSharedMaterial) {
          continue;
        }
        materials.add(m);
        const rec = m as unknown as Record<string, unknown>;
        for (const val of Object.values(rec)) {
          if (val && (val as THREE.Texture).isTexture) {
            const tex = val as THREE.Texture;
            if (!tex.userData?.isSharedTexture && !tex.userData?.isSharedGlbResource) {
              textures.add(tex);
            }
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
    const grad = ctx.createLinearGradient(w * 0.68, 0, w * 0.32, h);
    grad.addColorStop(0, 'rgba(218,236,255,0)');
    grad.addColorStop(0.28, 'rgba(224,240,255,0.48)');
    grad.addColorStop(0.74, 'rgba(244,250,255,0.78)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(w * 0.68, 2);
    ctx.lineTo(w * 0.32, h - 2);
    ctx.stroke();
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
  wetAsphaltMat: THREE.MeshStandardMaterial;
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

  const wetAsphaltMat = new THREE.MeshStandardMaterial({
    color: '#1c2430',
    map: maps.colorMap,
    roughnessMap: maps.roughnessMap,
    roughness: 0.14,
    metalness: 0.36,
    envMapIntensity: 1.85,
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
  options: { isMobile: boolean; isHighProfile?: boolean }
): OpeningCinematicWorld {
  const { isMobile } = options;
  const isHighProfile = !isMobile && Boolean(options.isHighProfile);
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
    { id: 'mclaren', def: mclarenDef, isMcLaren: true, isCameraCar: false, startS: 0.012, startLat: -1.55 },
    { id: 'cam_car', def: camCarDef, isMcLaren: false, isCameraCar: true, startS: 0.062, startLat: -1.05 },
    ...rivalIds.map((rid, idx) => ({
      id: `rival_${idx}`,
      def: getCarCharacterById(rid, idx + 1),
      isMcLaren: false,
      isCameraCar: false,
      startS: 0.028 + idx * 0.0068,
      startLat: idx % 2 === 0 ? 1.9 : -2.2,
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
    color: '#e2efff',
    size: isMobile ? 0.44 : 0.52,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });
  const rainPoints = new THREE.Points(rainGeo, rainMat);
  rainPoints.frustumCulled = false;
  root.add(rainPoints);

  scene.add(root);

  let elapsedSec = 0;
  let lastPhase: OpeningPhaseId | null = null;
  let lastSubShot: string = '';
  let camPosInitialized = false;
  let buffetShake = 0;
  let sennaHeadLookBlend = 0;

  // Module/instance reusable vectors (zero GC in loop)
  const _up = new THREE.Vector3(0, 1, 0);
  const _right = new THREE.Vector3();
  const _tan = new THREE.Vector3();
  const _aheadTan = new THREE.Vector3();
  const _fwd = new THREE.Vector3();
  const _mclFwd = new THREE.Vector3();
  const _mclRight = new THREE.Vector3();
  const _pos = new THREE.Vector3();
  const _look = new THREE.Vector3();
  const _camTarget = new THREE.Vector3();
  const _camCurrentPos = new THREE.Vector3();
  const _camCurrentLook = new THREE.Vector3();
  const _rearWheelWorld = new THREE.Vector3();
  const _floorSparkWorld = new THREE.Vector3();
  const _sennaHeadWorld = new THREE.Vector3();
  const _pt = new THREE.Vector3();

  const wrapDeltaS = (fromS: number, toS: number): number => {
    let ds = toS - fromS;
    if (ds < -0.5) ds += 1;
    if (ds > 0.5) ds -= 1;
    return ds;
  };

  // Real longitudinal/lateral vehicle physics + slipstream + suspension ODE + deterministic pairing sync
  const stepVehiclePhysics = (t: number, dt: number) => {
    const baseCruiseMps = 62.5; // ~225 km/h wet pace

    // 1. Update camCar & rivals first so McLaren can compute deterministic pairing relative to camCar
    for (let cIdx = 1; cIdx < cars.length; cIdx++) {
      const entry = cars[cIdx];
      const p = entry.phys;

      _tan.copy(curve.getTangentAt(p.s)).normalize();
      _aheadTan.copy(curve.getTangentAt((p.s + 0.012) % 1)).normalize();
      const curvature = _tan.x * _aheadTan.z - _tan.z * _aheadTan.x;
      const absCurv = Math.abs(curvature);
      const cornerSpeedFactor = 1 - THREE.MathUtils.clamp(absCurv * 1.15, 0, 0.22);

      let desiredSpeed = baseCruiseMps * cornerSpeedFactor;
      let desiredLat = p.lat;

      if (entry.isCameraCar) {
        // Gentle pace + driver tries to keep up when Senna launches at 21.1s+
        const chasePush = THREE.MathUtils.smoothstep(t, 21.1, 22.8) * 8.5;
        desiredSpeed = (baseCruiseMps + 1.5 + chasePush) * cornerSpeedFactor;
        // Stay cleanly left-of-center (-1.05m) during Scene 4 so Senna has clean 2.0m room on right
        const gentleWeave = Math.sin(t * 0.45) * 0.35 * (1 - THREE.MathUtils.smoothstep(t, 14.5, 16.5));
        desiredLat = -1.05 + gentleWeave;
      } else {
        // Rivals stay behind camCar throughout Scene 3 so McLaren passes them cleanly without reaching camCar yet
        const rIdx = Math.max(0, cIdx - 2);
        const baseLats = [2.05, -2.25, 2.35, -1.95];
        const packSpread = (rIdx - 1.5) * 0.45;
        desiredSpeed = (baseCruiseMps - 2.6 + packSpread) * cornerSpeedFactor;
        desiredLat =
          baseLats[rIdx % baseLats.length] + Math.sin(t * 0.62 + rIdx * 1.65) * 0.55;
      }

      let draft = 0;
      for (let oIdx = 0; oIdx < cars.length; oIdx++) {
        if (oIdx === cIdx) continue;
        const other = cars[oIdx];
        const ds = wrapDeltaS(p.s, other.phys.s);
        const gapM = ds * trackLength;
        if (gapM > 5 && gapM < 34 && Math.abs(p.lat - other.phys.lat) < 2.2) {
          draft = Math.max(draft, 1 - (gapM - 5) / 29);
        }
      }
      p.draftBoost = THREE.MathUtils.damp(p.draftBoost, draft, 6, dt);
      desiredSpeed += p.draftBoost * 1.8;

      const speedErr = desiredSpeed - p.speedMps;
      const rawAccel = THREE.MathUtils.clamp(speedErr * 2.2, -24.0, 15.0);
      p.accelMps2 = THREE.MathUtils.damp(p.accelMps2, rawAccel, 7.5, dt);
      p.speedMps = THREE.MathUtils.clamp(p.speedMps + p.accelMps2 * dt, 38, 86);
      p.s = ((p.s + (p.speedMps * dt) / trackLength) % 1 + 1) % 1;

      const latAcc = -14.0 * (p.lat - desiredLat) - 6.0 * p.latVel;
      p.latVel += latAcc * dt;
      p.lat = THREE.MathUtils.clamp(p.lat + p.latVel * dt, -5.4, 5.4);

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
      p.curbHit = THREE.MathUtils.damp(p.curbHit, Math.abs(p.lat) > 4.25 ? 1 : 0, 16, dt);
      const roadBump =
        Math.sin(p.s * trackLength * 0.36 + cIdx) * 0.008 +
        (p.curbHit > 0.5 ? Math.sin(p.s * trackLength * 2.4) * 0.022 : 0);

      const targetPitch = THREE.MathUtils.clamp(-p.accelMps2 * 0.0032, -0.055, 0.048);
      const targetRoll = THREE.MathUtils.clamp(-lateralG * 0.028, -0.065, 0.065);
      const targetHeave = roadBump - Math.min(0.022, (p.speedMps - 50) * 0.0004);
      const pitch = stepSpring(p.pitchSpring, targetPitch, 115, 15, dt);
      const roll = stepSpring(p.rollSpring, targetRoll, 130, 16, dt);
      const heave = stepSpring(p.heaveSpring, targetHeave, 185, 19, dt);

      const kmh = p.speedMps * 3.6;
      const newGear = THREE.MathUtils.clamp(Math.floor((kmh - 70) / 36) + 2, 2, 7);
      p.gear = newGear;
      const gearMinKmh = (newGear - 2) * 36 + 70;
      const gearProgress = THREE.MathUtils.clamp((kmh - gearMinKmh) / 40, 0.25, 1.0);
      p.rpm = THREE.MathUtils.damp(p.rpm, 8400 + gearProgress * 4900, 14, dt);

      const brakingTarget = p.accelMps2 < -1.8 ? THREE.MathUtils.clamp((-p.accelMps2 - 1.5) / 14, 0, 1) : 0;
      p.brakeIntensity = THREE.MathUtils.damp(p.brakeIntensity, brakingTarget, 10, dt);
      p.brakeTemp = THREE.MathUtils.clamp(
        p.brakeTemp + p.brakeIntensity * 420 * dt - (p.speedMps * 0.75 + 25) * dt,
        160,
        920
      );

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
    }

    // 2. Deterministic synchronization for Senna's McLaren relative to camCar & pack
    {
      const entry = mclarenCar;
      const p = entry.phys;

      _tan.copy(curve.getTangentAt(p.s)).normalize();
      _aheadTan.copy(curve.getTangentAt((p.s + 0.012) % 1)).normalize();
      const curvature = _tan.x * _aheadTan.z - _tan.z * _aheadTan.x;
      const absCurv = Math.abs(curvature);
      const cornerSpeedFactor = 1 - THREE.MathUtils.clamp(absCurv * 0.72, 0, 0.14);

      const gapBehindCamM = wrapDeltaS(p.s, camCar.phys.s) * trackLength;
      let desiredSpeed = baseCruiseMps * cornerSpeedFactor;
      let desiredLat = p.lat;
      let noseLiftOffset = 0;

      if (t < 9.5) {
        // Scenes 1 & 2: stays behind pack building momentum
        desiredSpeed = (baseCruiseMps + THREE.MathUtils.smoothstep(t, 6.5, 9.5) * 6.5) * cornerSpeedFactor;
        desiredLat = -1.55 + Math.sin(t * 0.75) * 0.65;
      } else if (t < 15.0) {
        // Scene 3: overtakes rival cars cleanly, WITHOUT passing camCar (remains >= 16m behind camCar)
        const targetGapM = THREE.MathUtils.lerp(42.0, 17.0, THREE.MathUtils.clamp((t - 9.5) / 5.5, 0, 1));
        const gapErrM = gapBehindCamM - targetGapM;
        desiredSpeed = camCar.phys.speedMps + THREE.MathUtils.clamp(gapErrM * 0.75, -6.0, 13.5);
        const weavePhase = (t - 9.5) / 5.5;
        desiredLat = Math.sin(weavePhase * Math.PI * 2.6) * 2.85;
      } else if (t < 17.5) {
        // Scene 4a (15..17.5s): McLaren approaches from rearview/right side closing gap slightly forward of 1st-person eye plane
        const kClose = THREE.MathUtils.smoothstep(t, 15.0, 17.5);
        const targetGapM = THREE.MathUtils.lerp(15.5, -0.55, kClose);
        const gapErrM = gapBehindCamM - targetGapM;
        desiredSpeed = camCar.phys.speedMps + THREE.MathUtils.clamp(gapErrM * 1.65, -2.5, 17.5);
        const approachLat = camCar.phys.lat + THREE.MathUtils.lerp(2.75, 2.02, kClose);
        desiredLat = THREE.MathUtils.clamp(approachLat, -4.6, 4.6);
      } else if (t < 21.1) {
        // Scene 4b (17.5..21.1s, ~3.6s): EXACT side-by-side pairing (~2.0m lateral gap, Senna's helmet ~0.45m ahead of 1st-person eye)
        const targetPairingGapM = -0.55 + Math.sin((t - 17.5) * 2.1) * 0.12;
        const gapErrM = gapBehindCamM - targetPairingGapM;
        desiredSpeed = camCar.phys.speedMps + THREE.MathUtils.clamp(gapErrM * 3.0, -5.0, 5.5);
        desiredLat = THREE.MathUtils.clamp(camCar.phys.lat + 2.02, -4.6, 4.6);
      } else {
        // Scene 4c (21.1..24.0s) & Scene 5 (24.0..29.0s): Explosive launch surge & pull-away!
        const launchT = THREE.MathUtils.smoothstep(t, 21.1, 22.1);
        const escapeT = THREE.MathUtils.smoothstep(t, 22.1, 26.5);
        desiredSpeed =
          camCar.phys.speedMps + 14.5 * launchT + 14.0 * escapeT;
        desiredLat = THREE.MathUtils.lerp(
          camCar.phys.lat + 2.02,
          0.15 + Math.sin(t * 0.45) * 0.45,
          THREE.MathUtils.smoothstep(t, 22.2, 25.0)
        );
        // Subtle aerodynamic nose-lift during initial explosive acceleration burst (21.1..23.5s)
        const noseCurve =
          THREE.MathUtils.smoothstep(t, 21.1, 21.45) *
          (1 - THREE.MathUtils.smoothstep(t, 22.6, 23.9));
        noseLiftOffset = -0.028 * noseCurve;
      }

      const speedErr = desiredSpeed - p.speedMps;
      const maxAccel = t >= 21.1 ? 26.0 : 19.5;
      const rawAccel = THREE.MathUtils.clamp(speedErr * (t >= 17.5 && t < 21.1 ? 4.2 : 2.8), -22.0, maxAccel);
      p.accelMps2 = THREE.MathUtils.damp(p.accelMps2, rawAccel, t >= 21.1 ? 11.0 : 8.5, dt);
      p.speedMps = THREE.MathUtils.clamp(p.speedMps + p.accelMps2 * dt, 40, 99);
      p.s = ((p.s + (p.speedMps * dt) / trackLength) % 1 + 1) % 1;

      // Hard safety guard in Scene 3 so McLaren strictly never passes camCar before 15.0s
      if (t < 15.0) {
        const postGapM = wrapDeltaS(p.s, camCar.phys.s) * trackLength;
        if (postGapM < 15.5) {
          p.s = ((camCar.phys.s - 15.5 / trackLength) % 1 + 1) % 1;
          p.speedMps = Math.min(p.speedMps, camCar.phys.speedMps + 1.5);
        }
      } else if (t >= 17.5 && t < 21.1) {
        // Lock longitudinal sync gently during the 3.6s side-by-side eye-contact sequence (~0.55m forward nose overlap)
        const postGapM = wrapDeltaS(p.s, camCar.phys.s) * trackLength;
        const syncErrM = postGapM - (-0.55);
        if (Math.abs(syncErrM) > 0.22) {
          const correction = THREE.MathUtils.clamp(syncErrM * 0.35, -0.35, 0.35);
          p.s = ((p.s + correction / trackLength) % 1 + 1) % 1;
        }
        if (postGapM > -0.15) {
          p.s = ((camCar.phys.s + 0.15 / trackLength) % 1 + 1) % 1;
        }
      }

      const latStiffness = t >= 17.0 && t < 21.5 ? 24.0 : 19.5;
      const latAcc = -latStiffness * (p.lat - desiredLat) - 7.2 * p.latVel;
      p.latVel += latAcc * dt;
      p.lat = THREE.MathUtils.clamp(p.lat + p.latVel * dt, -5.2, 5.2);

      const lateralG = (p.speedMps * p.speedMps * curvature) / 68 + p.latVel * 0.28;
      const wetSlipTarget = THREE.MathUtils.clamp(
        -lateralG * 0.036 + Math.sin(t * 9.5) * 0.01 * Math.min(1, absCurv * 6),
        -0.12,
        0.12
      );
      p.yawSlipRad = THREE.MathUtils.damp(p.yawSlipRad, wetSlipTarget, 9, dt);
      p.steerAngle = THREE.MathUtils.clamp(
        curvature * 4.2 + p.latVel * 0.065 - p.yawSlipRad * 0.85,
        -0.44,
        0.44
      );
      p.curbHit = THREE.MathUtils.damp(p.curbHit, Math.abs(p.lat) > 4.25 ? 1 : 0, 16, dt);
      const roadBump =
        Math.sin(p.s * trackLength * 0.36) * 0.008 +
        (p.curbHit > 0.5 ? Math.sin(p.s * trackLength * 2.4) * 0.02 : 0);

      const targetPitch =
        THREE.MathUtils.clamp(-p.accelMps2 * 0.0034 + noseLiftOffset, -0.072, 0.048);
      const targetRoll = THREE.MathUtils.clamp(-lateralG * 0.026, -0.06, 0.06);
      const targetHeave = roadBump - Math.min(0.022, (p.speedMps - 50) * 0.0004);
      const pitch = stepSpring(p.pitchSpring, targetPitch, 115, 15, dt);
      const roll = stepSpring(p.rollSpring, targetRoll, 130, 16, dt);
      const heave = stepSpring(p.heaveSpring, targetHeave, 185, 19, dt);

      const kmh = p.speedMps * 3.6;
      const newGear = THREE.MathUtils.clamp(Math.floor((kmh - 70) / 36) + 2, 2, 7);
      p.gear = newGear;
      const gearMinKmh = (newGear - 2) * 36 + 70;
      const gearProgress = THREE.MathUtils.clamp((kmh - gearMinKmh) / 40, 0.25, 1.0);
      p.rpm = THREE.MathUtils.damp(p.rpm, 8600 + gearProgress * 5100, 15, dt);

      const brakingTarget = p.accelMps2 < -1.8 ? THREE.MathUtils.clamp((-p.accelMps2 - 1.5) / 14, 0, 1) : 0;
      p.brakeIntensity = THREE.MathUtils.damp(p.brakeIntensity, brakingTarget, 10, dt);
      p.brakeTemp = THREE.MathUtils.clamp(
        p.brakeTemp + p.brakeIntensity * 420 * dt - (p.speedMps * 0.75 + 25) * dt,
        160,
        920
      );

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

      // Senna helmet head turn toward camCar (on McLaren's left = +Y rotation) during close-up & eye contact (18.6..21.15s)
      const headLookTarget =
        t >= 18.6 && t < 21.15
          ? THREE.MathUtils.smoothstep(t, 18.75, 19.35) *
            (1 - THREE.MathUtils.smoothstep(t, 20.85, 21.15))
          : 0;
      sennaHeadLookBlend = THREE.MathUtils.damp(sennaHeadLookBlend, headLookTarget, 12, dt);
      if (sennaHeadLookBlend > 0.002) {
        entry.mesh.headGroup.rotation.y = THREE.MathUtils.lerp(
          entry.mesh.headGroup.rotation.y,
          0.70,
          sennaHeadLookBlend
        );
        entry.mesh.headGroup.rotation.x = THREE.MathUtils.lerp(
          entry.mesh.headGroup.rotation.x,
          -0.04,
          sennaHeadLookBlend * 0.7
        );
      }
    }

    // 3. Emit velocity-scaled wet rooster-tail spray + heavy launch spray + titanium sparks
    for (let cIdx = 0; cIdx < cars.length; cIdx++) {
      const entry = cars[cIdx];
      const p = entry.phys;
      _pt.copy(curve.getPointAt(p.s));
      _tan.copy(curve.getTangentAt(p.s)).normalize();
      _pos.copy(entry.mesh.root.position);

      const mclLaunchBoost =
        entry.isMcLaren && t >= 21.1 ? 1.0 + THREE.MathUtils.smoothstep(t, 21.1, 21.8) * 1.45 : 1.0;
      const puddleZone = Math.sin(p.s * Math.PI * 14) > 0.55 ? 1.55 : 1.0;
      const speedFactor = THREE.MathUtils.clamp((p.speedMps - 40) / 42, 0.4, 1.45);
      const spawnCount = isMobile
        ? entry.isMcLaren && t >= 21.1
          ? 4
          : 2
        : Math.round((3 + puddleZone * 2) * mclLaunchBoost);

      for (let k = 0; k < spawnCount; k++) {
        const idx = entry.sprayCursor;
        entry.sprayCursor = (entry.sprayCursor + 1) % sprayPerCar;
        const sideWheel = k % 2 === 0 ? entry.mesh.wheelRearLeft : entry.mesh.wheelRearRight;
        sideWheel.getWorldPosition(_rearWheelWorld);
        const p3 = idx * 3;
        entry.sprayPositions[p3] = _rearWheelWorld.x - _tan.x * 0.72 + (Math.random() - 0.5) * 0.52;
        entry.sprayPositions[p3 + 1] = _rearWheelWorld.y + 0.14 + Math.random() * 0.28;
        entry.sprayPositions[p3 + 2] = _rearWheelWorld.z - _tan.z * 0.72 + (Math.random() - 0.5) * 0.52;
        entry.sprayVel[p3] = -_tan.x * (p.speedMps * 0.26 * speedFactor * mclLaunchBoost) + (Math.random() - 0.5) * 3.8;
        entry.sprayVel[p3 + 1] = (2.8 + Math.random() * 3.6) * puddleZone * speedFactor * Math.min(1.65, mclLaunchBoost);
        entry.sprayVel[p3 + 2] = -_tan.z * (p.speedMps * 0.26 * speedFactor * mclLaunchBoost) + (Math.random() - 0.5) * 3.8;
        entry.sprayLife[idx] = (0.58 + Math.random() * 0.46) * puddleZone;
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

      const sparkChance =
        (p.speedMps > 69 ? 0.35 : 0.08) +
        p.curbHit * 0.65 +
        (entry.isMcLaren && t >= 21.1 ? 0.55 : entry.isMcLaren && t > 11 ? 0.22 : 0);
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

    const subSteps = safeDt > 0.022 ? 2 : 1;
    const subDt = safeDt / subSteps;
    for (let s = 0; s < subSteps; s++) {
      stepVehiclePhysics(t, subDt);
    }

    let phase: OpeningPhaseId = 'rain_pack';
    let subShot = 'rain_pack';
    let isFirstPerson = false;
    let showRearview = false;
    let isSennaCloseup = false;

    if (t < 5.2) {
      phase = 'rain_pack';
      subShot = t < 2.8 ? 'pack_front' : 'pack_dolly';
    } else if (t < 9.5) {
      phase = 'cockpit_intro';
      subShot = 'cockpit_intro';
      isFirstPerson = true;
    } else if (t < 15.0) {
      phase = 'mclaren_overtakes';
      subShot = 'mclaren_overtakes';
    } else if (t < 24.0) {
      phase = 'cockpit_mirror_pass';
      if (t >= 18.85 && t < 20.05) {
        // Quick close-up cut on Senna's yellow helmet turning toward camera driver
        isFirstPerson = false;
        isSennaCloseup = true;
        showRearview = false;
        subShot = 'senna_closeup';
      } else {
        isFirstPerson = true;
        showRearview = !isMobile && t < 17.65;
        subShot = t < 17.65 ? 'fp_mirror' : t < 21.1 ? 'fp_eye_contact' : 'fp_launch';
      }
    } else {
      phase = 'finale_fade';
      subShot = 'finale_low_lateral';
    }

    const phaseSwitched = lastPhase !== phase;
    const subShotSwitched = lastSubShot !== subShot;
    lastPhase = phase;
    lastSubShot = subShot;

    camCar.mesh.headGroup.visible = !isFirstPerson;

    // Distant storm lightning flashes illuminating wet reflections briefly
    const flashPulse = (peakTime: number) => {
      const dist = Math.abs(t - peakTime);
      return dist < 0.16 ? 1 - dist / 0.16 : 0;
    };
    const lightning = Math.max(flashPulse(3.8), flashPulse(13.2), flashPulse(20.6));
    rimLight.intensity = 0.72 + lightning * 2.1;
    keyLight.intensity = 1.4 + lightning * 1.4;

    // Aerodynamic wake buffeting & launch shockwave tremor in 1st-person
    const dsPass = Math.abs(wrapDeltaS(camCar.phys.s, mclarenCar.phys.s)) * trackLength;
    const passProximity = phase === 'cockpit_mirror_pass' && dsPass < 15 ? 1 - dsPass / 15 : 0;
    const launchShock =
      phase === 'cockpit_mirror_pass' && t >= 21.1 && t < 23.4
        ? (1 - THREE.MathUtils.smoothstep(t, 21.6, 23.4)) * 1.15
        : 0;
    const targetBuffet =
      passProximity * 0.72 +
      launchShock +
      (isFirstPerson ? camCar.phys.curbHit * 0.45 : 0) +
      (phase === 'mclaren_overtakes' ? 0.22 : 0);
    buffetShake = THREE.MathUtils.damp(buffetShake, targetBuffet, 12, safeDt);

    let activeCarSpeedKmh = camCar.phys.speedMps * 3.6;

    if (phase === 'rain_pack') {
      if (t < 2.8) {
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
        const wave = Math.max(0, 1 - Math.abs(t - 2.15) / 0.65);
        _camCurrentPos.y += Math.sin(t * 58) * 0.032 * wave;
      } else {
        const k = (t - 2.8) / 2.4;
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
    } else if (isSennaCloseup) {
      // Quick telephoto close-up on Senna's yellow helmet looking toward camCar
      activeCarSpeedKmh = mclarenCar.phys.speedMps * 3.6;
      mclarenCar.mesh.root.getWorldDirection(_mclFwd);
      _mclRight.crossVectors(_mclFwd, _up).normalize();
      mclarenCar.mesh.headGroup.getWorldPosition(_sennaHeadWorld);

      const closeVib = Math.sin(t * 52) * 0.003;
      const microSweep = (t - 18.85) * 0.04;
      camera.fov = 25.8 + Math.sin((t - 18.85) * 1.4) * 0.5;
      _camTarget
        .copy(_sennaHeadWorld)
        .addScaledVector(_mclRight, -1.18)
        .addScaledVector(_mclFwd, 1.04 - microSweep)
        .addScaledVector(_up, 0.05 + closeVib);
      _look
        .copy(_sennaHeadWorld)
        .addScaledVector(_mclFwd, 0.05)
        .addScaledVector(_up, 0.02);

      camera.position.copy(_camTarget);
      camera.lookAt(_look);
    } else if (isFirstPerson) {
      // Realistic F1 1st-person helmet cockpit camera: halo hoop/pylon, nose/cockpit sides, steering wheel & 9h/15h hands
      camCar.mesh.root.getWorldDirection(_fwd);
      _right.crossVectors(_fwd, _up).normalize();

      const vibAmp = 0.0028 + buffetShake * 0.011;
      const vibX = (Math.sin(t * 49) + Math.cos(t * 31)) * vibAmp;
      const vibY = (Math.sin(t * 67) + Math.cos(t * 41)) * vibAmp;

      const speedFovBoost = THREE.MathUtils.clamp((camCar.phys.speedMps - 58) * 0.24, 0, 5.5);
      const targetFov = 61.5 + speedFovBoost;
      camera.fov = subShotSwitched ? targetFov : THREE.MathUtils.damp(camera.fov, targetFov, 8, safeDt);

      const suspPitchShift = camCar.phys.pitchSpring.pos * 1.4;
      const suspHeaveShift = camCar.phys.heaveSpring.pos * 0.78;
      _camTarget
        .copy(camCar.mesh.root.position)
        .addScaledVector(_fwd, 0.21 - suspPitchShift)
        .addScaledVector(_up, 0.81 + suspHeaveShift + vibY)
        .addScaledVector(_right, vibX + camCar.phys.rollSpring.pos * 0.55);

      // Forward look shows halo, cockpit & steering wheel; smooth sideways look during side-by-side pairing (17.5..21.15s)
      let lookBlendSide = 0;
      if (phase === 'cockpit_mirror_pass') {
        lookBlendSide =
          THREE.MathUtils.smoothstep(t, 17.65, 18.65) *
          (1 - THREE.MathUtils.smoothstep(t, 20.92, 21.35));
      }

      _look
        .copy(_camTarget)
        .addScaledVector(_fwd, 20)
        .addScaledVector(_up, -1.85 + camCar.phys.pitchSpring.pos * 7.5)
        .addScaledVector(_right, camCar.phys.steerAngle * -1.35);

      if (lookBlendSide > 0.001) {
        mclarenCar.mesh.headGroup.getWorldPosition(_sennaHeadWorld);
        _pos.subVectors(_sennaHeadWorld, _camTarget);
        const fwdProj = _pos.dot(_fwd);
        const rightProj = _pos.dot(_right);
        const upProj = _pos.dot(_up);
        const safeFwd = Math.max(fwdProj, Math.abs(rightProj) * 0.45, 0.65);
        _sennaHeadWorld
          .copy(_camTarget)
          .addScaledVector(_fwd, safeFwd)
          .addScaledVector(_right, rightProj)
          .addScaledVector(_up, upProj);
        _look.lerp(_sennaHeadWorld, lookBlendSide * 0.90);
      }

      camera.position.copy(_camTarget);
      camera.lookAt(_look);
      camera.rotateZ(-camCar.phys.rollSpring.pos * 0.65);

      if (showRearview && rearCamera) {
        rearCamera.fov = 46;
        rearCamera.position
          .copy(camCar.mesh.root.position)
          .addScaledVector(_fwd, -0.18)
          .addScaledVector(_up, 1.14 + suspHeaveShift);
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
      const sweep = Math.sin(((t - 9.5) / 5.5) * Math.PI * 1.2);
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
      // Scene 5 (24..29s): Low, lateral external camera tracking Senna's McLaren pulling away
      activeCarSpeedKmh = mclarenCar.phys.speedMps * 3.6;
      mclarenCar.mesh.root.getWorldDirection(_fwd);
      _right.crossVectors(_fwd, _up).normalize();
      const k = THREE.MathUtils.clamp((t - 24.0) / 5.0, 0, 1);
      camera.fov = THREE.MathUtils.damp(camera.fov, 37, 6, safeDt);
      _camTarget
        .copy(mclarenCar.mesh.root.position)
        .addScaledVector(_fwd, -3.4 - k * 14.5)
        .addScaledVector(_right, 3.6 - k * 1.6)
        .addScaledVector(_up, 0.62 + k * 0.24);
      _look
        .copy(mclarenCar.mesh.root.position)
        .addScaledVector(_fwd, 3.2)
        .addScaledVector(_up, 0.46);

      if (phaseSwitched || subShotSwitched) {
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

    const fadeAlpha = THREE.MathUtils.smoothstep(t, 25.8, 27.6);
    const showLogo = t >= 26.2;
    const finished = t >= OPENING_CINEMATIC_DURATION_SEC;

    return {
      elapsedSec: t,
      phase,
      isFirstPerson,
      showRearview,
      isSennaCloseup,
      showCloseupDof: isSennaCloseup && isHighProfile,
      fadeAlpha,
      showLogo,
      finished,
      cameraSpeedKmh: Math.round(activeCarSpeedKmh),
      speedRatio: THREE.MathUtils.clamp(activeCarSpeedKmh / 270, 0.35, 1.2),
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
