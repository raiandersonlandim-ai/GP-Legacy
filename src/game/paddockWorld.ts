import * as THREE from 'three';
import {
  CarCustomization,
  GraphicsDetailTier,
  PaddockNpcDef,
  PaddockZoneId,
  StoryChapter,
  StoryCutsceneBeat,
  StoryCutsceneCameraCue,
} from '../types/game';
import {
  animateHumanExpression,
  animateProceduralCharacterLocomotion,
  buildCar3D,
  buildWalkingCharacter3D,
  CarMeshComponents,
  createBrazilianFlagTexture,
  resolveCharacterDef,
  SENNA_KART_DEF,
  updateCarVisuals,
  WalkableCharacterRig,
} from './carBuilder';
import { buildStoryChapterRivals } from '../data/storyChapters';
import {
  getCachedPitBoxBoardTexture,
  getPitBoxLiveries,
  resolveTeamLivery,
} from './teamLiveries';
import { WeatherMode } from './particles';
import { CharacterModelRole, animateGlbPilotRig } from './pilotGlbLoader';
import { InputState } from './physicsEngine';
import { unregisterCharacterLod } from './characterLod';
import {
  AtmosphericSkyRig,
  createAtmosphericSkyDome,
  createBarkTexture,
  createCatchFenceTexture,
  createGrandstandSeatTexture,
  createGroundTerrainTexture,
  createLayeredPineCrownGeometry,
  createModernFacadeTexture,
  createOrganicTreeCrownGeometry,
  createOrganicTreeTrunkGeometry,
  createSculptedMountainGeometry,
  createWaterNormalTexture,
} from './sceneryArchitecture';

export interface StoryWorldBuildOptions {
  sceneryDetail?: GraphicsDetailTier;
  enableShadows?: boolean;
  anisotropy?: number;
  fogDensityScale?: number;
  animateBackgroundCharacters?: boolean;
  onSkyReady?: (sky: AtmosphericSkyRig, weather: WeatherMode, shadowFrustum: number) => void;
}

export interface KartIntroWorld {
  skyDome: AtmosphericSkyRig;
  update: (elapsedSec: number, dt: number, camera: THREE.PerspectiveCamera, actIndex: number) => void;
  dispose: () => void;
}

export interface StoryCutsceneWorld {
  skyDome: AtmosphericSkyRig;
  update: (
    elapsedSec: number,
    dt: number,
    camera: THREE.PerspectiveCamera,
    beat: StoryCutsceneBeat | undefined
  ) => void;
  dispose: () => void;
}

export interface PaddockHubWorld {
  skyDome: AtmosphericSkyRig;
  update: (
    dt: number,
    elapsedSec: number,
    input: InputState,
    camera: THREE.PerspectiveCamera,
    isDialogueOpen: boolean
  ) => void;
  teleportToZone: (zone: PaddockZoneId) => void;
  getNearestNpc: () => PaddockNpcDef | null;
  getCurrentZone: () => PaddockZoneId;
  dispose: () => void;
}

// Reusable scratch vectors for zero-allocation frame loops
const _camGoal = new THREE.Vector3();
const _lookGoal = new THREE.Vector3();
const _tanVec = new THREE.Vector3();
const _rightVec = new THREE.Vector3();
const _lookPt = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);
const _dummy = new THREE.Object3D();

function dampVector3(
  target: THREE.Vector3,
  goal: THREE.Vector3,
  lambda: number,
  dt: number
) {
  target.x = THREE.MathUtils.damp(target.x, goal.x, lambda, dt);
  target.y = THREE.MathUtils.damp(target.y, goal.y, lambda, dt);
  target.z = THREE.MathUtils.damp(target.z, goal.z, lambda, dt);
}

function animateCharacterFaceAndGesture(
  rig: WalkableCharacterRig,
  elapsedSec: number,
  isTalking: boolean,
  blinkSeed = 0
) {
  const ud = rig.headGroup.userData as {
    eyelidL?: THREE.Object3D;
    leftEyeGroup?: THREE.Object3D;
    rightEyeGroup?: THREE.Object3D;
    browL?: THREE.Object3D;
    browR?: THREE.Object3D;
    mouthGroup?: THREE.Object3D;
    visorPivot?: THREE.Object3D;
  };
  if (ud.eyelidL) {
    animateHumanExpression(rig.headGroup, elapsedSec, blinkSeed, isTalking);
  } else {
    const cycle = (elapsedSec + blinkSeed) % 3.8;
    const blinkScaleY = cycle > 3.64 ? 0.16 : 1.0;
    if (ud.leftEyeGroup) ud.leftEyeGroup.scale.y = blinkScaleY;
    if (ud.rightEyeGroup) ud.rightEyeGroup.scale.y = blinkScaleY;

    if (ud.browL && ud.browR) {
      const browLift = isTalking ? 0.024 + Math.sin(elapsedSec * 4.2 + blinkSeed) * 0.0025 : 0.024;
      ud.browL.position.y = browLift;
      ud.browR.position.y = browLift;
    }
    if (ud.mouthGroup) {
      const talkPulse = isTalking ? 0.88 + Math.abs(Math.sin(elapsedSec * 8.5 + blinkSeed)) * 0.48 : 1.0;
      ud.mouthGroup.scale.set(1.0, talkPulse, 1.0);
    }
  }
  if (ud.visorPivot) {
    ud.visorPivot.rotation.x = isTalking ? -0.68 : -0.6;
  }
}

function createSeededRandom(seedInit: number): () => number {
  let s = seedInit >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let cachedRainDropPointTex: THREE.CanvasTexture | null = null;
function getSharedRainDropPointTexture(): THREE.CanvasTexture {
  if (cachedRainDropPointTex) return cachedRainDropPointTex;
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(16, 4, 16, 60);
  grad.addColorStop(0.0, 'rgba(224,242,254,0.0)');
  grad.addColorStop(0.25, 'rgba(224,242,254,0.65)');
  grad.addColorStop(0.7, 'rgba(186,230,253,0.92)');
  grad.addColorStop(1.0, 'rgba(186,230,253,0.0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(16, 32, 3.2, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData = { isSharedTexture: true, isSharedGlbResource: true };
  tex.needsUpdate = true;
  cachedRainDropPointTex = tex;
  return tex;
}

function disposeGroupTree(root: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  root.traverse((obj) => {
    if (obj.userData?.characterLodEntry) {
      unregisterCharacterLod(obj);
    }
    const mesh = obj as THREE.Mesh;
    if (
      mesh.geometry &&
      !mesh.geometry.userData?.isSharedGlbResource &&
      !mesh.geometry.userData?.isSharedGeometry &&
      !geometries.has(mesh.geometry)
    ) {
      geometries.add(mesh.geometry);
    }
    const mat = (mesh as { material?: THREE.Material | THREE.Material[] }).material;
    if (mat) {
      const mats = Array.isArray(mat) ? mat : [mat];
      mats.forEach((m) => {
        if (!m || m.userData?.isSharedGlbResource || m.userData?.isSharedMaterial) return;
        if (!materials.has(m)) {
          materials.add(m);
          const rec = m as unknown as Record<string, unknown>;
          for (const key of [
            'map',
            'normalMap',
            'roughnessMap',
            'metalnessMap',
            'bumpMap',
            'emissiveMap',
            'alphaMap',
            'aoMap',
            'clearcoatNormalMap',
          ]) {
            const val = rec[key];
            if (val && typeof (val as THREE.Texture).dispose === 'function') {
              const tex = val as THREE.Texture;
              if (!tex.userData?.isSharedTexture && !tex.userData?.isSharedGlbResource) {
                textures.add(tex);
              }
            }
          }
        }
      });
    }
  });

  geometries.forEach((g) => g.dispose());
  textures.forEach((t) => t.dispose());
  materials.forEach((m) => m.dispose());
}

function getDetailRatio(detail: GraphicsDetailTier = 'high'): number {
  if (detail === 'extreme') return 1.3;
  if (detail === 'ultra') return 1.05;
  if (detail === 'high') return 0.85;
  if (detail === 'medium') return 0.62;
  if (detail === 'low') return 0.4;
  return 0.28;
}

function createAsphaltTileTexture(
  wet = false,
  withLaneLines = false,
  darkKart = false
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = darkKart
    ? wet
      ? '#111111'
      : '#1a1a1a'
    : wet
    ? '#1a1a1a'
    : '#262626';
  ctx.fillRect(0, 0, size, size);

  // Subtle darker rubberized racing groove down the center
  const groove = ctx.createLinearGradient(0, 0, size, 0);
  groove.addColorStop(0, 'rgba(0,0,0,0)');
  groove.addColorStop(0.28, darkKart ? 'rgba(6,6,6,0.42)' : 'rgba(10,10,10,0.34)');
  groove.addColorStop(0.5, darkKart ? 'rgba(3,3,3,0.52)' : 'rgba(6,6,6,0.42)');
  groove.addColorStop(0.72, darkKart ? 'rgba(6,6,6,0.42)' : 'rgba(10,10,10,0.34)');
  groove.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = groove;
  ctx.fillRect(0, 0, size, size);

  // Fine mineral asphalt aggregate grain
  const rand = createSeededRandom(wet ? 918273 : 123457);
  for (let i = 0; i < 8500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = darkKart
      ? wet
        ? 10 + rand() * 20
        : 16 + rand() * 24
      : wet
      ? 14 + rand() * 30
      : 26 + rand() * 38;
    const vi = v | 0;
    ctx.fillStyle = `rgb(${vi},${vi},${vi})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle longitudinal paving seams
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 2;
  [128, 256, 384].forEach((x) => {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size);
    ctx.stroke();
  });

  if (withLaneLines) {
    ctx.fillStyle = darkKart ? 'rgba(248, 250, 252, 0.85)' : 'rgba(248, 250, 252, 0.72)';
    ctx.fillRect(10, 0, 12, size);
    ctx.fillRect(size - 22, 0, 12, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStudioFloorTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#090e1a';
  ctx.fillRect(0, 0, size, size);

  // Technical garage tile grid
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= size; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  // Fine epoxy flake grain
  const rand = createSeededRandom(44091);
  for (let i = 0; i < 2400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createZoneSignTexture(title: string, accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;
  const bgGrad = ctx.createLinearGradient(0, 0, 768, 0);
  bgGrad.addColorStop(0, '#070b14');
  bgGrad.addColorStop(0.5, '#0f172a');
  bgGrad.addColorStop(1, '#070b14');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 768, 160);

  // Architectural accent bar + subtle inner hairline
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 16, 160);
  ctx.fillRect(752, 0, 16, 160);
  ctx.fillStyle = accent;
  ctx.fillRect(16, 146, 736, 6);
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 8, 732, 134);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 42px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title.slice(0, 34), 384, 78);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBriefingMapTexture(year: string, trackId: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#040914';
  ctx.fillRect(0, 0, 768, 384);

  // Subtle telemetry grid
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.1)';
  ctx.lineWidth = 1;
  for (let gx = 32; gx < 768; gx += 48) {
    ctx.beginPath();
    ctx.moveTo(gx, 16);
    ctx.lineTo(gx, 368);
    ctx.stroke();
  }
  for (let gy = 32; gy < 384; gy += 48) {
    ctx.beginPath();
    ctx.moveTo(16, gy);
    ctx.lineTo(752, gy);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(12, 12, 744, 360);

  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`TELEMETRIA DE PISTA · ${year}`, 36, 56);

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 20px monospace';
  ctx.fillText(`CIRCUITO: ${trackId.toUpperCase()}`, 36, 92);

  // Multi-sector track map
  ctx.beginPath();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 18;
  ctx.moveTo(160, 275);
  ctx.bezierCurveTo(135, 165, 315, 130, 385, 210);
  ctx.bezierCurveTo(455, 290, 545, 125, 650, 180);
  ctx.bezierCurveTo(705, 215, 635, 330, 440, 310);
  ctx.closePath();
  ctx.stroke();

  ctx.beginPath();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 7;
  ctx.moveTo(160, 275);
  ctx.bezierCurveTo(135, 165, 315, 130, 385, 210);
  ctx.bezierCurveTo(455, 290, 545, 125, 650, 180);
  ctx.bezierCurveTo(705, 215, 635, 330, 440, 310);
  ctx.closePath();
  ctx.stroke();

  // Sector dots
  [
    [160, 275, '#22c55e'],
    [385, 210, '#38bdf8'],
    [650, 180, '#f43f5e'],
  ].forEach(([sx, sy, scol]) => {
    ctx.fillStyle = scol as string;
    ctx.beginPath();
    ctx.arc(sx as number, sy as number, 9, 0, Math.PI * 2);
    ctx.fill();
  });

  // Telemetry bars
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 15px monospace';
  ctx.fillText('SETOR 1 · RITMO DE CORRIDA', 36, 304);
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(36, 314, 240, 12);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(36, 334, 175, 10);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCheckeredLineTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const sq = 16;
  for (let y = 0; y < 64; y += sq) {
    for (let x = 0; x < 256; x += sq) {
      ctx.fillStyle = ((x / sq + y / sq) | 0) % 2 === 0 ? '#f8fafc' : '#0f172a';
      ctx.fillRect(x, y, sq, sq);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCrossedGrassGeometry(): THREE.BufferGeometry {
  const planeA = new THREE.PlaneGeometry(0.95, 0.58);
  const planeB = new THREE.PlaneGeometry(0.95, 0.58);
  planeB.rotateY(Math.PI * 0.5);
  const posA = planeA.attributes.position.array as Float32Array;
  const posB = planeB.attributes.position.array as Float32Array;
  const mergedPos = new Float32Array(posA.length + posB.length);
  mergedPos.set(posA, 0);
  mergedPos.set(posB, posA.length);
  const vCols = new Float32Array(mergedPos.length);
  for (let k = 0; k < mergedPos.length / 3; k++) {
    const shade = mergedPos[k * 3 + 1] > 0 ? 1.0 : 0.4;
    vCols[k * 3] = shade;
    vCols[k * 3 + 1] = shade;
    vCols[k * 3 + 2] = shade;
  }
  const idxA = Array.from(planeA.index!.array);
  const idxB = Array.from(planeB.index!.array).map((v) => v + 4);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(mergedPos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(vCols, 3));
  geo.setIndex([...idxA, ...idxB]);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  planeA.dispose();
  planeB.dispose();
  return geo;
}

/**
 * Builds a displaced, vertex-colored 3D terrain mesh around a story/paddock stage
 * so hills, embankments, and valleys give real depth instead of flat green planes.
 */
function buildSculptedStageTerrain(params: {
  themeId: string;
  halfExtent: number;
  segs: number;
  anisotropy: number;
  heightFn: (x: number, z: number) => { y: number; corridorBlend: number };
  hillAmp: number;
  terrainTexThemeId?: string;
  colorPaletteOverride?: { corridor: string; valley: string; ridge: string };
}): THREE.Mesh {
  const {
    themeId,
    halfExtent,
    segs,
    anisotropy,
    heightFn,
    hillAmp,
    terrainTexThemeId,
    colorPaletteOverride,
  } = params;
  const vertCount = (segs + 1) * (segs + 1);
  const positions = new Float32Array(vertCount * 3);
  const colors = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);

  const isUrban = !colorPaletteOverride && (themeId === 'monaco' || themeId === 'marina_bay');
  const isDesert = !colorPaletteOverride && (themeId === 'zandvoort' || themeId === 'yas_marina');
  const colCorridor = new THREE.Color(
    colorPaletteOverride?.corridor ?? (isUrban ? '#383f4a' : isDesert ? '#756248' : '#2d3b27')
  );
  const colValley = new THREE.Color(
    colorPaletteOverride?.valley ??
      (isUrban ? '#4b535e' : isDesert ? '#917a59' : themeId === 'cota' ? '#63533b' : '#3d4f34')
  );
  const colRidge = new THREE.Color(
    colorPaletteOverride?.ridge ??
      (isUrban ? '#7e8691' : isDesert ? '#ab936f' : themeId === 'spa' ? '#334530' : '#4f6343')
  );
  const tmpCol = new THREE.Color();

  let ptr = 0;
  let uvPtr = 0;
  for (let iz = 0; iz <= segs; iz++) {
    const vz = iz / segs;
    const sz = vz * 2 - 1;
    const wz = Math.sign(sz) * Math.pow(Math.abs(sz), 1.32) * halfExtent;
    for (let ix = 0; ix <= segs; ix++) {
      const vx = ix / segs;
      const sx = vx * 2 - 1;
      const wx = Math.sign(sx) * Math.pow(Math.abs(sx), 1.32) * halfExtent;

      const { y, corridorBlend } = heightFn(wx, wz);
      positions[ptr] = wx;
      positions[ptr + 1] = y;
      positions[ptr + 2] = wz;

      const elevMix = THREE.MathUtils.clamp((y + 2) / Math.max(8, hillAmp), 0, 1);
      tmpCol.copy(colValley).lerp(colRidge, elevMix);
      tmpCol.lerp(colCorridor, corridorBlend * 0.55);
      colors[ptr] = tmpCol.r;
      colors[ptr + 1] = tmpCol.g;
      colors[ptr + 2] = tmpCol.b;

      uvs[uvPtr] = wx * 0.045;
      uvs[uvPtr + 1] = wz * 0.045;

      ptr += 3;
      uvPtr += 2;
    }
  }

  const indices: number[] = [];
  const stride = segs + 1;
  for (let iz = 0; iz < segs; iz++) {
    for (let ix = 0; ix < segs; ix++) {
      const a = iz * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();

  const tex = createGroundTerrainTexture(terrainTexThemeId || themeId, { texSize: 512, anisotropy });
  tex.repeat.set(1, 1);
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    vertexColors: true,
    roughness: isUrban ? 0.8 : 0.94,
    metalness: 0.03,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.updateMatrix();
  mesh.matrixAutoUpdate = false;
  return mesh;
}

/**
 * Adds a distant 360-degree mountain ridge ring using InstancedMesh.
 */
function addMountainHorizonRing(
  root: THREE.Group,
  themeId: string,
  radiusMin: number,
  radiusMax: number,
  count: number
) {
  const mountainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.02,
  });
  const mtnInst = new THREE.InstancedMesh(
    createSculptedMountainGeometry(themeId),
    mountainMat,
    count
  );
  for (let m = 0; m < count; m++) {
    const angle = (m / count) * Math.PI * 2;
    const hScale = 0.48 + ((m * 29) % 7) * 0.08;
    const sxScale = 0.68 + (m % 2) * 0.16;
    const szScale = 0.68 + ((m + 1) % 2) * 0.16;
    const mtnFootprintR = 138 * 1.48 * 1.48 * Math.max(sxScale, szScale);
    const safeMinDist = Math.max(radiusMin, mtnFootprintR + 135);
    const safeMaxDist = Math.max(safeMinDist + 95, radiusMax + 120);
    const dist = safeMinDist + (m % 3) * ((safeMaxDist - safeMinDist) * 0.45);
    _dummy.position.set(Math.cos(angle) * dist, 22 * hScale - 16, Math.sin(angle) * dist);
    _dummy.scale.set(sxScale, hScale, szScale);
    _dummy.rotation.set(0, angle + 0.4, 0);
    _dummy.updateMatrix();
    mtnInst.setMatrixAt(m, _dummy.matrix);
  }
  mtnInst.instanceMatrix.needsUpdate = true;
  mtnInst.computeBoundingSphere();
  mtnInst.updateMatrix();
  mtnInst.matrixAutoUpdate = false;
  root.add(mtnInst);
}

/**
 * Adds a detailed multi-tier covered grandstand with FIA catch fence, structural columns & crowd.
 */
function addDetailedGrandstand(params: {
  root: THREE.Group;
  position: THREE.Vector3;
  rotationY: number;
  length: number;
  seatColor: string;
  canopyColor: string;
  anisotropy: number;
  enableShadows: boolean;
  isNight?: boolean;
  crowdCount?: number;
}) {
  const {
    root,
    position,
    rotationY,
    length,
    seatColor,
    canopyColor,
    anisotropy,
    enableShadows,
    isNight = false,
    crowdCount = 54,
  } = params;

  const standGroup = new THREE.Group();
  standGroup.position.copy(position);
  standGroup.rotation.y = rotationY;

  const concreteMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.72 });
  const seatTex = createGrandstandSeatTexture(seatColor);
  seatTex.anisotropy = anisotropy;
  const seatMat = new THREE.MeshStandardMaterial({ map: seatTex, roughness: 0.56, metalness: 0.06 });
  const postMat = new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.72, roughness: 0.32 });

  // 3 stepped seating tiers (local -X faces the track, +X rises backward)
  const tier1 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.5, length), seatMat);
  tier1.position.set(-2.3, 0.75, 0);
  const tier2 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.8, length), seatMat);
  tier2.position.set(0.2, 1.4, 0);
  const tier3 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 4.2, length), concreteMat);
  tier3.position.set(2.7, 2.1, 0);
  tier3.castShadow = enableShadows;
  tier3.receiveShadow = true;

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.6, length + 0.4), concreteMat);
  backWall.position.set(4.1, 2.8, 0);
  backWall.castShadow = enableShadows;

  const canopy = new THREE.Mesh(
    new THREE.BoxGeometry(9.6, 0.38, length + 1.2),
    new THREE.MeshStandardMaterial({ color: canopyColor, roughness: 0.36 })
  );
  canopy.position.set(0.1, 6.2, 0);
  canopy.castShadow = enableShadows;

  const fascia = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.75, length + 1.3),
    new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.32, metalness: 0.65 })
  );
  fascia.position.set(-4.6, 6.05, 0);

  standGroup.add(tier1, tier2, tier3, backWall, canopy, fascia);

  // Rear structural steel columns supporting roof canopy
  const colGeo = new THREE.CylinderGeometry(0.18, 0.22, 6.2, 8);
  const colInst = new THREE.InstancedMesh(colGeo, postMat, 4);
  [-0.42, -0.14, 0.14, 0.42].forEach((zf, idx) => {
    _dummy.position.set(3.85, 3.1, zf * length);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    colInst.setMatrixAt(idx, _dummy.matrix);
  });
  colInst.instanceMatrix.needsUpdate = true;
  colInst.computeBoundingSphere();
  standGroup.add(colInst);

  // Overhead grandstand strip light at night/rain
  if (isNight) {
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(0.25, 0.18, length - 1.5),
      new THREE.MeshBasicMaterial({ color: '#fef9c3' })
    );
    strip.position.set(-4.3, 5.85, 0);
    standGroup.add(strip);
  }

  // FIA diamond catch fence in front of tier 1
  const fenceTex = createCatchFenceTexture();
  fenceTex.anisotropy = anisotropy;
  const fenceMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(length + 0.8, 2.3),
    new THREE.MeshStandardMaterial({
      map: fenceTex,
      transparent: true,
      alphaTest: 0.35,
      metalness: 0.8,
      roughness: 0.28,
      side: THREE.DoubleSide,
    })
  );
  fenceMesh.rotation.y = Math.PI * 0.5;
  fenceMesh.position.set(-3.9, 1.85, 0);
  standGroup.add(fenceMesh);

  // Crowd spectators instanced along seating tiers with varied builds, outfits, hair & caps
  if (crowdCount > 0) {
    const mergePaddockParts = (
      parts: { geo: THREE.BufferGeometry; color: string }[]
    ): THREE.BufferGeometry => {
      const nonIdx = parts.map((p) => ({
        geo: p.geo.index ? p.geo.toNonIndexed() : p.geo,
        col: new THREE.Color(p.color),
      }));
      let totalVerts = 0;
      for (const p of nonIdx) totalVerts += p.geo.attributes.position.count;
      const posArr = new Float32Array(totalVerts * 3);
      const normArr = new Float32Array(totalVerts * 3);
      const colArr = new Float32Array(totalVerts * 3);
      let off = 0;
      for (const p of nonIdx) {
        if (!p.geo.attributes.normal) p.geo.computeVertexNormals();
        const cnt = p.geo.attributes.position.count;
        posArr.set(p.geo.attributes.position.array as Float32Array, off * 3);
        normArr.set(p.geo.attributes.normal.array as Float32Array, off * 3);
        for (let v = 0; v < cnt; v++) {
          const ci = (off + v) * 3;
          colArr[ci] = p.col.r;
          colArr[ci + 1] = p.col.g;
          colArr[ci + 2] = p.col.b;
        }
        off += cnt;
        p.geo.dispose();
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
      g.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
      g.computeBoundingSphere();
      return g;
    };

    const specs = [
      { w: 0.40, d: 0.23, cheer: true, hood: false, skin: '#e0ac69', hair: '#1c1917', pants: '#1e3a5f', cap: '#dc2626' },
      { w: 0.46, d: 0.27, cheer: false, hood: true, skin: '#f1c27d', hair: '#5c3a21', pants: '#1e293b', cap: '' },
      { w: 0.36, d: 0.21, cheer: true, hood: false, skin: '#c68642', hair: '#171717', pants: '#334155', cap: '#facc15' },
      { w: 0.43, d: 0.24, cheer: false, hood: false, skin: '#8d5524', hair: '#0f172a', pants: '#475569', cap: '' },
    ];
    const bodyMat = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.74 });
    const detailMat = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.66 });
    const palette = [
      new THREE.Color('#facc15'),
      new THREE.Color('#16a34a'),
      new THREE.Color('#ef4444'),
      new THREE.Color('#38bdf8'),
      new THREE.Color('#f97316'),
      new THREE.Color('#f8fafc'),
    ];

    const maxPerArch = Math.ceil(crowdCount / specs.length) + 4;
    const bodyInsts: THREE.InstancedMesh[] = [];
    const detailInsts: THREE.InstancedMesh[] = [];
    const counts: number[] = [];

    specs.forEach((sp) => {
      const bParts: { geo: THREE.BufferGeometry; color: string }[] = [];
      const torso = new THREE.BoxGeometry(sp.w, 0.44, sp.d);
      torso.translate(0, 0.14, 0);
      bParts.push({ geo: torso, color: '#ffffff' });
      if (sp.hood) {
        const hood = new THREE.CylinderGeometry(0.13, 0.16, 0.12, 8);
        hood.rotateX(0.42);
        hood.translate(0, 0.36, -0.09);
        bParts.push({ geo: hood, color: '#e4e4e7' });
      }
      const armL = new THREE.CylinderGeometry(0.058, 0.048, 0.36, 6);
      const armR = new THREE.CylinderGeometry(0.058, 0.048, 0.36, 6);
      if (sp.cheer) {
        armL.rotateZ(-2.5);
        armL.translate(-sp.w * 0.58 - 0.06, 0.46, 0.05);
        armR.rotateZ(2.5);
        armR.translate(sp.w * 0.58 + 0.06, 0.46, 0.05);
      } else {
        armL.rotateZ(0.24);
        armL.translate(-sp.w * 0.56 - 0.02, 0.18, 0.04);
        armR.rotateZ(-0.24);
        armR.translate(sp.w * 0.56 + 0.02, 0.18, 0.04);
      }
      bParts.push({ geo: armL, color: '#f4f4f5' }, { geo: armR, color: '#f4f4f5' });

      const dParts: { geo: THREE.BufferGeometry; color: string }[] = [];
      const legL = new THREE.BoxGeometry(0.14, 0.28, 0.18);
      legL.translate(-sp.w * 0.26, -0.18, 0.06);
      const legR = new THREE.BoxGeometry(0.14, 0.28, 0.18);
      legR.translate(sp.w * 0.26, -0.18, 0.06);
      const head = new THREE.SphereGeometry(0.135, 8, 6);
      head.scale(0.92, 1.05, 0.98);
      head.translate(0, 0.50, 0.01);
      dParts.push(
        { geo: legL, color: sp.pants },
        { geo: legR, color: sp.pants },
        { geo: head, color: sp.skin }
      );
      if (sp.cap) {
        const capDome = new THREE.SphereGeometry(0.142, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.55);
        capDome.translate(0, 0.52, 0.01);
        const brim = new THREE.BoxGeometry(0.19, 0.025, 0.13);
        brim.translate(0, 0.535, 0.11);
        dParts.push({ geo: capDome, color: sp.cap }, { geo: brim, color: sp.cap });
      } else {
        const hair = new THREE.SphereGeometry(0.142, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.62);
        hair.translate(0, 0.52, 0);
        dParts.push({ geo: hair, color: sp.hair });
      }

      bodyInsts.push(new THREE.InstancedMesh(mergePaddockParts(bParts), bodyMat, maxPerArch));
      detailInsts.push(new THREE.InstancedMesh(mergePaddockParts(dParts), detailMat, maxPerArch));
      counts.push(0);
    });

    const rand = createSeededRandom(Math.round(length * 100));
    const perRow = Math.max(1, Math.floor(crowdCount / 3));
    for (let i = 0; i < crowdCount; i++) {
      const row = Math.min(2, Math.floor(i / perRow));
      const col = i % perRow;
      const zOff = ((col + 0.5) / perRow - 0.5) * (length - 2.2);
      const xOff = -2.3 + row * 2.45 + (rand() - 0.5) * 0.35;
      const yOff = 1.65 + row * 1.28;
      const v = i % specs.length;
      const slot = counts[v]++;
      _dummy.position.set(xOff, yOff, zOff);
      _dummy.rotation.set(0, -Math.PI * 0.5 + (rand() - 0.5) * 0.5, 0);
      _dummy.scale.setScalar(0.88 + rand() * 0.24);
      _dummy.updateMatrix();
      bodyInsts[v].setMatrixAt(slot, _dummy.matrix);
      detailInsts[v].setMatrixAt(slot, _dummy.matrix);
      bodyInsts[v].setColorAt(slot, palette[(i + row) % palette.length]);
    }
    for (let v = 0; v < specs.length; v++) {
      const bInst = bodyInsts[v];
      const dInst = detailInsts[v];
      bInst.count = counts[v];
      dInst.count = counts[v];
      bInst.instanceMatrix.needsUpdate = true;
      dInst.instanceMatrix.needsUpdate = true;
      if (bInst.instanceColor) bInst.instanceColor.needsUpdate = true;
      bInst.computeBoundingSphere();
      dInst.computeBoundingSphere();
      standGroup.add(bInst, dInst);
    }
  }

  root.add(standGroup);
}

/**
 * Populates instanced trees, pines, cypresses, bushes, and grass tufts firmly seated on terrain height.
 */
function populateInstancedFlora(params: {
  root: THREE.Group;
  themeId: string;
  heightFn: (x: number, z: number) => number;
  canPlaceFn: (x: number, z: number, radius: number) => boolean;
  areaRadius: number;
  detail: GraphicsDetailTier;
  enableShadows: boolean;
  anisotropy: number;
  seed: number;
}) {
  const {
    root,
    themeId,
    heightFn,
    canPlaceFn,
    areaRadius,
    detail,
    enableShadows,
    anisotropy,
    seed,
  } = params;
  const ratio = getDetailRatio(detail);
  const rand = createSeededRandom(seed);
  const isUrban = themeId === 'monaco' || themeId === 'marina_bay';
  const isMediterranean = themeId === 'monaco' || themeId === 'monza' || themeId === 'imola';
  const isSakura = themeId === 'suzuka';

  const barkTex = createBarkTexture();
  barkTex.anisotropy = anisotropy;
  const trunkMat = new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.92 });

  // 1. Deciduous Trees
  const targetDeciduous = Math.round((isUrban ? 36 : 95) * ratio);
  if (targetDeciduous > 0) {
    const trunkGeo = createOrganicTreeTrunkGeometry(3.1, 0.3, 0.56);
    const crownGeo = createOrganicTreeCrownGeometry();
    const crownMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.0,
    });
    const tints = isSakura
      ? [
          new THREE.Color('#27472b'),
          new THREE.Color('#1f3b23'),
          new THREE.Color('#b88b98'),
          new THREE.Color('#425229'),
        ]
      : themeId === 'cota' || themeId === 'hungaroring'
      ? [new THREE.Color('#44542b'), new THREE.Color('#536334'), new THREE.Color('#28472b')]
      : [new THREE.Color('#254228'), new THREE.Color('#1f3821'), new THREE.Color('#325433')];

    const trunkMats: THREE.Matrix4[] = [];
    const crownMats: THREE.Matrix4[] = [];
    const crownCols: THREE.Color[] = [];

    for (let i = 0; i < targetDeciduous * 4 && trunkMats.length < targetDeciduous; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = 12 + Math.pow(rand(), 0.72) * (areaRadius - 14);
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      const sc = 0.72 + rand() * 0.75;
      if (!canPlaceFn(x, z, 2.5 * sc)) continue;
      const y = heightFn(x, z);
      const rotY = rand() * Math.PI * 2;

      _dummy.position.set(x, y + 1.45 * sc, z);
      _dummy.rotation.set(0, rotY, 0);
      _dummy.scale.setScalar(sc);
      _dummy.updateMatrix();
      trunkMats.push(_dummy.matrix.clone());

      _dummy.position.set(x, y + 4.15 * sc, z);
      _dummy.scale.set(sc * 1.05, sc * 1.2, sc * 1.05);
      _dummy.updateMatrix();
      crownMats.push(_dummy.matrix.clone());
      crownCols.push(tints[trunkMats.length % tints.length]);
    }

    if (trunkMats.length > 0) {
      const tInst = new THREE.InstancedMesh(trunkGeo, trunkMat, trunkMats.length);
      const cInst = new THREE.InstancedMesh(crownGeo, crownMat, crownMats.length);
      cInst.castShadow = enableShadows && detail !== 'low' && detail !== 'very_low';
      trunkMats.forEach((m, idx) => tInst.setMatrixAt(idx, m));
      crownMats.forEach((m, idx) => {
        cInst.setMatrixAt(idx, m);
        cInst.setColorAt(idx, crownCols[idx]);
      });
      tInst.instanceMatrix.needsUpdate = true;
      cInst.instanceMatrix.needsUpdate = true;
      if (cInst.instanceColor) cInst.instanceColor.needsUpdate = true;
      tInst.computeBoundingSphere();
      cInst.computeBoundingSphere();
      tInst.matrixAutoUpdate = false;
      cInst.matrixAutoUpdate = false;
      root.add(tInst, cInst);
    }
  }

  // 2. Layered Pine Trees or Mediterranean Cypresses
  const targetPines = Math.round((isUrban ? 18 : 65) * ratio);
  if (targetPines > 0) {
    const pTrunkGeo = createOrganicTreeTrunkGeometry(3.3, 0.24, 0.44);
    const pCrownGeo = isMediterranean
      ? new THREE.ConeGeometry(1.15, 7.6, 8)
      : createLayeredPineCrownGeometry();
    const pCrownMat = new THREE.MeshStandardMaterial({
      color: isMediterranean ? '#1f3624' : '#1b3826',
      vertexColors: !isMediterranean,
      roughness: 0.9,
      metalness: 0.0,
    });
    const ptMats: THREE.Matrix4[] = [];
    const pcMats: THREE.Matrix4[] = [];

    for (let i = 0; i < targetPines * 4 && ptMats.length < targetPines; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = 16 + Math.pow(rand(), 0.78) * (areaRadius - 18);
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      const sc = 0.75 + rand() * 0.65;
      if (!canPlaceFn(x, z, 2.0 * sc)) continue;
      const y = heightFn(x, z);
      const rotY = rand() * Math.PI * 2;

      _dummy.position.set(x, y + 1.5 * sc, z);
      _dummy.rotation.set(0, rotY, 0);
      _dummy.scale.setScalar(sc);
      _dummy.updateMatrix();
      ptMats.push(_dummy.matrix.clone());

      _dummy.position.set(x, y + (isMediterranean ? 4.8 : 4.9) * sc, z);
      _dummy.updateMatrix();
      pcMats.push(_dummy.matrix.clone());
    }

    if (ptMats.length > 0) {
      const ptInst = new THREE.InstancedMesh(pTrunkGeo, trunkMat, ptMats.length);
      const pcInst = new THREE.InstancedMesh(pCrownGeo, pCrownMat, pcMats.length);
      pcInst.castShadow = enableShadows && detail !== 'low' && detail !== 'very_low';
      ptMats.forEach((m, idx) => ptInst.setMatrixAt(idx, m));
      pcMats.forEach((m, idx) => pcInst.setMatrixAt(idx, m));
      ptInst.instanceMatrix.needsUpdate = true;
      pcInst.instanceMatrix.needsUpdate = true;
      ptInst.computeBoundingSphere();
      pcInst.computeBoundingSphere();
      ptInst.matrixAutoUpdate = false;
      pcInst.matrixAutoUpdate = false;
      root.add(ptInst, pcInst);
    }
  }

  // 3. Trackside Bushes & Wildflower Shrubs
  const targetShrubs = Math.round(90 * ratio);
  if (targetShrubs > 0) {
    const shrubGeo = new THREE.IcosahedronGeometry(0.75, 1);
    const shrubMat = new THREE.MeshStandardMaterial({ roughness: 0.9 });
    const shrubPalette = [
      new THREE.Color('#2f5232'),
      new THREE.Color('#264528'),
      new THREE.Color('#3b5e3b'),
      new THREE.Color(isSakura ? '#ba8c9a' : '#8f7d3f'),
    ];
    const sMats: THREE.Matrix4[] = [];
    const sCols: THREE.Color[] = [];
    for (let i = 0; i < targetShrubs * 4 && sMats.length < targetShrubs; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = 8 + rand() * Math.min(85, areaRadius - 8);
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      const sc = 0.65 + rand() * 0.55;
      if (!canPlaceFn(x, z, 1.0 * sc)) continue;
      const y = heightFn(x, z);
      _dummy.position.set(x, y + 0.34 * sc, z);
      _dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      _dummy.scale.set(sc * 1.25, sc * 0.72, sc);
      _dummy.updateMatrix();
      sMats.push(_dummy.matrix.clone());
      sCols.push(shrubPalette[sMats.length % shrubPalette.length]);
    }
    if (sMats.length > 0) {
      const sInst = new THREE.InstancedMesh(shrubGeo, shrubMat, sMats.length);
      sMats.forEach((m, idx) => {
        sInst.setMatrixAt(idx, m);
        sInst.setColorAt(idx, sCols[idx]);
      });
      sInst.instanceMatrix.needsUpdate = true;
      if (sInst.instanceColor) sInst.instanceColor.needsUpdate = true;
      sInst.computeBoundingSphere();
      sInst.matrixAutoUpdate = false;
      root.add(sInst);
    }
  }

  // 4. Verge Crossed-Quad Grass Tufts (breaks up foreground ground near camera)
  const targetGrass = Math.round((detail === 'low' ? 60 : 180) * ratio);
  if (targetGrass > 0) {
    const grassGeo = createCrossedGrassGeometry();
    const grassMat = new THREE.MeshStandardMaterial({
      color: themeId === 'cota' || themeId === 'zandvoort' ? '#84cc16' : '#3a8833',
      vertexColors: true,
      roughness: 0.88,
      side: THREE.DoubleSide,
    });
    const gMats: THREE.Matrix4[] = [];
    for (let i = 0; i < targetGrass * 4 && gMats.length < targetGrass; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = 7 + rand() * Math.min(72, areaRadius - 8);
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      if (!canPlaceFn(x, z, 0.55)) continue;
      const y = heightFn(x, z);
      const sc = 0.8 + rand() * 0.55;
      _dummy.position.set(x, y + 0.24 * sc, z);
      _dummy.rotation.set(0, rand() * Math.PI, 0);
      _dummy.scale.setScalar(sc);
      _dummy.updateMatrix();
      gMats.push(_dummy.matrix.clone());
    }
    if (gMats.length > 0) {
      const gInst = new THREE.InstancedMesh(grassGeo, grassMat, gMats.length);
      gMats.forEach((m, idx) => gInst.setMatrixAt(idx, m));
      gInst.instanceMatrix.needsUpdate = true;
      gInst.computeBoundingSphere();
      gInst.matrixAutoUpdate = false;
      root.add(gInst);
    }
  }
}

/**
 * Adds sculpted hillside rock outcrops & closer verge boulder accents so slopes
 * and foreground perimeters never look flat or barren.
 */
function populateInstancedRocksAndVerges(params: {
  root: THREE.Group;
  themeId: string;
  heightFn: (x: number, z: number) => number;
  canPlaceFn: (x: number, z: number, radius: number) => boolean;
  areaRadius: number;
  detail: GraphicsDetailTier;
  enableShadows: boolean;
  seed: number;
}) {
  const { root, themeId, heightFn, canPlaceFn, areaRadius, detail, enableShadows, seed } = params;
  if (detail === 'low') return;
  const ratio = getDetailRatio(detail);
  const rand = createSeededRandom(seed);
  const targetRocks = Math.round(42 * ratio);
  if (targetRocks <= 0) return;

  const rockGeo = new THREE.DodecahedronGeometry(0.95, 1);
  const posAttr = rockGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const vz = posAttr.getZ(i);
    const jitter = 0.82 + 0.24 * Math.sin(vx * 3.1 + vz * 2.7 + vy * 1.9);
    posAttr.setXYZ(i, vx * jitter, vy * 0.72 * jitter, vz * jitter);
  }
  rockGeo.computeVertexNormals();

  const rockColor =
    themeId === 'monaco' || themeId === 'imola'
      ? '#94a3b8'
      : themeId === 'zandvoort'
      ? '#a8a29e'
      : '#64748b';
  const rockMat = new THREE.MeshStandardMaterial({
    color: rockColor,
    roughness: 0.9,
    metalness: 0.06,
  });
  const rockTints = [
    new THREE.Color('#cbd5e1'),
    new THREE.Color('#94a3b8'),
    new THREE.Color('#78716c'),
  ];

  const rockMats: THREE.Matrix4[] = [];
  const rockCols: THREE.Color[] = [];
  for (let i = 0; i < targetRocks * 4 && rockMats.length < targetRocks; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = 11 + Math.pow(rand(), 0.7) * Math.min(130, areaRadius - 12);
    const x = Math.cos(ang) * dist;
    const z = Math.sin(ang) * dist;
    const sc = 0.75 + rand() * 1.65;
    if (!canPlaceFn(x, z, 1.35 * sc)) continue;
    const y = heightFn(x, z);
    _dummy.position.set(x, y + 0.28 * sc, z);
    _dummy.rotation.set(rand() * 0.4, rand() * Math.PI * 2, rand() * 0.4);
    _dummy.scale.set(sc * (0.9 + rand() * 0.5), sc * (0.65 + rand() * 0.35), sc * (0.9 + rand() * 0.5));
    _dummy.updateMatrix();
    rockMats.push(_dummy.matrix.clone());
    rockCols.push(rockTints[rockMats.length % rockTints.length]);
  }

  if (rockMats.length > 0) {
    const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockMats.length);
    rockInst.castShadow = enableShadows && detail !== 'medium';
    rockInst.receiveShadow = true;
    rockMats.forEach((m, idx) => {
      rockInst.setMatrixAt(idx, m);
      rockInst.setColorAt(idx, rockCols[idx]);
    });
    rockInst.instanceMatrix.needsUpdate = true;
    if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
    rockInst.computeBoundingSphere();
    rockInst.matrixAutoUpdate = false;
    root.add(rockInst);
  }
}

/**
 * Adds instanced stadium floodlight masts around the circuit perimeter.
 */
function addFloodlightMasts(
  root: THREE.Group,
  positions: { x: number; y: number; z: number; yaw: number }[],
  glowColor = '#fef9c3'
) {
  if (positions.length === 0) return;
  const poleMat = new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.74, roughness: 0.3 });
  const headMat = new THREE.MeshStandardMaterial({
    color: glowColor,
    emissive: glowColor,
    emissiveIntensity: 1.05,
    roughness: 0.25,
  });
  const poleInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.3, 15, 8), poleMat, positions.length);
  const headInst = new THREE.InstancedMesh(new THREE.BoxGeometry(3.2, 1.2, 0.5), headMat, positions.length);
  positions.forEach((p, idx) => {
    _dummy.position.set(p.x, p.y + 7.5, p.z);
    _dummy.rotation.set(0, p.yaw, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    poleInst.setMatrixAt(idx, _dummy.matrix);

    _dummy.position.set(p.x, p.y + 15.1, p.z);
    _dummy.rotation.set(0.32, p.yaw, 0);
    _dummy.updateMatrix();
    headInst.setMatrixAt(idx, _dummy.matrix);
  });
  poleInst.instanceMatrix.needsUpdate = true;
  headInst.instanceMatrix.needsUpdate = true;
  poleInst.computeBoundingSphere();
  headInst.computeBoundingSphere();
  poleInst.matrixAutoUpdate = false;
  headInst.matrixAutoUpdate = false;
  root.add(poleInst, headInst);
}

interface KartCircuitInfrastructure {
  kartCurve: THREE.CatmullRomCurve3;
  roadY: number;
  halfW: number;
  flags: THREE.Mesh[];
  straightShowcasePos: THREE.Vector3;
}

/**
 * Builds an authentic Kartódromo circuit with dark asphalt, red-and-white zebras,
 * raised concrete guides, lush green grass surround, 3-tier stacked tire barriers,
 * perimeter safety fencing, and recessed terrain so hills never bury the asphalt.
 */
function buildKartCircuitInfrastructure(params: {
  root: THREE.Group;
  detail: GraphicsDetailTier;
  enableShadows: boolean;
  anisotropy: number;
  ratio: number;
  isRain: boolean;
  isFog: boolean;
  isNight: boolean;
  bannerText: string;
  shedSignText: string;
  seed: number;
  extraFlatSpots?: { x: number; z: number; radius: number }[];
  zOffset?: number;
  hideDefaultPitShed?: boolean;
  hideDefaultApron?: boolean;
  grandstandPos?: [number, number, number];
  grandstandRotY?: number;
}): KartCircuitInfrastructure {
  const {
    root,
    detail,
    enableShadows,
    anisotropy,
    ratio,
    isRain,
    isFog,
    isNight,
    bannerText,
    shedSignText,
    seed,
    extraFlatSpots = [],
    zOffset = 0,
    hideDefaultPitShed = false,
    hideDefaultApron = false,
    grandstandPos,
    grandstandRotY,
  } = params;

  const roadY = 0.12;
  const halfW = 4.6;
  const segs = 180;

  const kartPts = [
    new THREE.Vector3(-4, roadY, 22 + zOffset),
    new THREE.Vector3(24, roadY, 22 + zOffset),
    new THREE.Vector3(36, roadY, 8 + zOffset),
    new THREE.Vector3(28, roadY, -14 + zOffset),
    new THREE.Vector3(10, roadY, -14 + zOffset),
    new THREE.Vector3(-10, roadY, -24 + zOffset),
    new THREE.Vector3(-30, roadY, -14 + zOffset),
    new THREE.Vector3(-32, roadY, 10 + zOffset),
    new THREE.Vector3(-18, roadY, 22 + zOffset),
  ];
  const kartCurve = new THREE.CatmullRomCurve3(kartPts, true, 'catmullrom', 0.5);
  const curveSamples = kartCurve.getSpacedPoints(160);

  const getDistToKartTrack = (x: number, z: number): number => {
    let minSq = Infinity;
    for (let i = 0; i < curveSamples.length; i++) {
      const p = curveSamples[i];
      const dx = x - p.x;
      const dz = z - p.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < minSq) minSq = dSq;
    }
    return Math.sqrt(minSq);
  };

  // Recessed corridor under track (-0.34) & broad flat green campus basin (-0.04)
  // guarantee zero coarse terrain triangles can ever intersect asphalt (y = +0.12).
  const kartTerrainHeight = (x: number, z: number): { y: number; corridorBlend: number } => {
    const dist = getDistToKartTrack(x, z);
    let effectiveDist = dist;
    for (let i = 0; i < extraFlatSpots.length; i++) {
      const sp = extraFlatSpots[i];
      const sd = Math.hypot(x - sp.x, z - sp.z) - sp.radius;
      if (sd < effectiveDist) effectiveDist = Math.max(0, sd);
    }

    const trenchDepth = -0.34;
    const basinY = -0.04;

    if (effectiveDist <= halfW + 4.4) {
      return { y: trenchDepth, corridorBlend: 1 };
    }
    if (effectiveDist <= halfW + 9.2) {
      const t = (effectiveDist - (halfW + 4.4)) / 4.8;
      const smooth = t * t * (3 - 2 * t);
      return {
        y: THREE.MathUtils.lerp(trenchDepth, basinY, smooth),
        corridorBlend: 1,
      };
    }

    // Keep entire kartódromo campus flat out to generous margin so triangles spanning borders stay <= -0.04
    const boxOverflow = Math.max(0, Math.abs(x) - 56, Math.abs(z - zOffset) - 44);
    const campusOut = Math.min(boxOverflow, Math.max(0, effectiveDist - (halfW + 18)));
    const tOut = THREE.MathUtils.clamp(campusOut / 24, 0, 1);
    const smoothOut = tOut * tOut * (3 - 2 * tOut);
    const farMix = THREE.MathUtils.clamp((campusOut - 28) / 130, 0, 1);
    const noise =
      Math.sin(x * 0.028 + z * 0.022) * 4.8 +
      Math.cos(z * 0.045 - x * 0.032) * 2.6 +
      Math.sin((x - z) * 0.015) * 3.6;
    const hill = Math.max(0.2, (noise + 4.2 + farMix * 15.0) * (0.45 + farMix * 0.72));

    return {
      y: THREE.MathUtils.lerp(basinY, hill, smoothOut),
      corridorBlend: 1 - smoothOut,
    };
  };

  const terrainSegs =
    detail === 'extreme'
      ? 92
      : detail === 'ultra'
      ? 76
      : detail === 'high'
      ? 66
      : detail === 'medium'
      ? 50
      : 36;

  const terrainMesh = buildSculptedStageTerrain({
    themeId: 'interlagos',
    terrainTexThemeId: 'interlagos',
    halfExtent: 260,
    segs: terrainSegs,
    anisotropy,
    heightFn: kartTerrainHeight,
    hillAmp: 22,
    colorPaletteOverride: {
      corridor: '#263d24',
      valley: '#2f4a2b',
      ridge: '#3e5936',
    },
  });
  root.add(terrainMesh);
  addMountainHorizonRing(root, 'interlagos', 290, 380, 18);

  // Lush green grass lawn covering the kartódromo infield & perimeter (13.5 cm below roadY, above -0.04 basin)
  const grassTex = createGroundTerrainTexture('interlagos', { texSize: 512, anisotropy });
  grassTex.wrapS = THREE.RepeatWrapping;
  grassTex.wrapT = THREE.RepeatWrapping;
  grassTex.repeat.set(16, 14);

  const roadPos: number[] = [];
  const roadUvs: number[] = [];
  const roadIdx: number[] = [];

  const curbPos: number[] = [];
  const curbColors: number[] = [];
  const curbIdx: number[] = [];

  const guidePos: number[] = [];
  const guideColors: number[] = [];
  const guideIdx: number[] = [];

  const zebraRed = new THREE.Color('#dc2626');
  const zebraWhite = new THREE.Color('#f8fafc');
  const guideTopCol = new THREE.Color('#e2e8f0');
  const guideSideCol = new THREE.Color('#94a3b8');

  const curbW = 0.85;
  const guideW = 0.42;

  const pL = new THREE.Vector3();
  const pR = new THREE.Vector3();

  for (let i = 0; i <= segs; i++) {
    const t = (i % segs) / segs;
    const p = kartCurve.getPointAt(t);
    const tan = kartCurve.getTangentAt(t).normalize();
    const right = new THREE.Vector3().crossVectors(tan, _worldUp).normalize();

    // 1. Dark Asphalt Ribbon (separate top vs skirt vertices for crisp +Y rain reflections)
    pL.copy(p).addScaledVector(right, -halfW);
    pR.copy(p).addScaledVector(right, halfW);
    roadPos.push(
      pL.x, roadY, pL.z, // 0: top L
      pR.x, roadY, pR.z, // 1: top R
      pL.x, roadY, pL.z, // 2: skirt top L
      pL.x, -0.1, pL.z,  // 3: skirt bot L
      pR.x, roadY, pR.z, // 4: skirt top R
      pR.x, -0.1, pR.z   // 5: skirt bot R
    );
    roadUvs.push(
      0, i * 0.25,
      1, i * 0.25,
      0, i * 0.25,
      0, i * 0.25,
      1, i * 0.25,
      1, i * 0.25
    );
    if (i < segs) {
      const b = i * 6;
      // Top face (upward +Y normal: (pR0 - pL0) x (pL1 - pL0) = +Y)
      roadIdx.push(b, b + 1, b + 6, b + 1, b + 7, b + 6);
      // Left edge skirt (-right normal)
      roadIdx.push(b + 2, b + 8, b + 3, b + 8, b + 9, b + 3);
      // Right edge skirt (+right normal)
      roadIdx.push(b + 4, b + 5, b + 10, b + 5, b + 11, b + 10);
    }

    // 2. Red & White Zebras (slightly raised angled curbs along both sides)
    const zL1 = p.clone().addScaledVector(right, -halfW - curbW);
    const zL2 = p.clone().addScaledVector(right, -halfW);
    const zR1 = p.clone().addScaledVector(right, halfW);
    const zR2 = p.clone().addScaledVector(right, halfW + curbW);
    curbPos.push(
      zL1.x, roadY + 0.035, zL1.z, // 0: outer-left top
      zL2.x, roadY + 0.005, zL2.z, // 1: inner-left top
      zR1.x, roadY + 0.005, zR1.z, // 2: inner-right top
      zR2.x, roadY + 0.035, zR2.z  // 3: outer-right top
    );
    const isAlt = Math.floor(i / 2) % 2 === 0;
    const zCol = isAlt ? zebraRed : zebraWhite;
    for (let k = 0; k < 4; k++) curbColors.push(zCol.r, zCol.g, zCol.b);
    if (i < segs) {
      const cb = i * 4;
      // Upward +Y winding
      curbIdx.push(cb, cb + 1, cb + 4, cb + 1, cb + 5, cb + 4);
      curbIdx.push(cb + 2, cb + 3, cb + 6, cb + 3, cb + 7, cb + 6);
    }

    // 3. Raised Concrete Guides ("Guias") framing outer edge of zebras
    const guL1 = p.clone().addScaledVector(right, -halfW - curbW - guideW);
    const guL2 = p.clone().addScaledVector(right, -halfW - curbW);
    const guR1 = p.clone().addScaledVector(right, halfW + curbW);
    const guR2 = p.clone().addScaledVector(right, halfW + curbW + guideW);
    const guideTopY = roadY + 0.065;
    const guideBotY = -0.06;
    guidePos.push(
      guL1.x, guideBotY, guL1.z, // 0: L outer base
      guL1.x, guideTopY, guL1.z, // 1: L outer top
      guL2.x, guideTopY, guL2.z, // 2: L inner top
      guR1.x, guideTopY, guR1.z, // 3: R inner top
      guR2.x, guideTopY, guR2.z, // 4: R outer top
      guR2.x, guideBotY, guR2.z  // 5: R outer base
    );
    guideColors.push(
      guideSideCol.r, guideSideCol.g, guideSideCol.b,
      guideTopCol.r, guideTopCol.g, guideTopCol.b,
      guideTopCol.r, guideTopCol.g, guideTopCol.b,
      guideTopCol.r, guideTopCol.g, guideTopCol.b,
      guideTopCol.r, guideTopCol.g, guideTopCol.b,
      guideSideCol.r, guideSideCol.g, guideSideCol.b
    );
    if (i < segs) {
      const gb = i * 6;
      // Left outer vertical face (-right)
      guideIdx.push(gb + 1, gb + 7, gb, gb + 7, gb + 6, gb);
      // Left top face (+Y)
      guideIdx.push(gb + 1, gb + 2, gb + 7, gb + 2, gb + 8, gb + 7);
      // Right top face (+Y)
      guideIdx.push(gb + 3, gb + 4, gb + 9, gb + 4, gb + 10, gb + 9);
      // Right outer vertical face (+right)
      guideIdx.push(gb + 4, gb + 5, gb + 10, gb + 5, gb + 11, gb + 10);
    }
  }

  const grassGeo = new THREE.PlaneGeometry(118, zOffset !== 0 ? 128 : 88).rotateX(-Math.PI / 2);
  const grassMesh = new THREE.Mesh(
    grassGeo,
    new THREE.MeshStandardMaterial({
      map: grassTex,
      color: '#258a3f',
      roughness: 0.92,
      metalness: 0.02,
    })
  );
  grassMesh.name = 'kartodromo_grama';
  grassMesh.position.set(0, -0.015, zOffset * 0.55);
  grassMesh.receiveShadow = true;
  root.add(grassMesh);

  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPos, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
  roadGeo.setIndex(roadIdx);
  roadGeo.computeVertexNormals();

  const asphaltTex = createAsphaltTileTexture(isRain || isFog, true, true);
  asphaltTex.repeat.set(1, 26);
  asphaltTex.anisotropy = anisotropy;
  const roadMesh = new THREE.Mesh(
    roadGeo,
    new THREE.MeshStandardMaterial({
      map: asphaltTex,
      color: isRain ? '#cbd5e1' : '#e2e8f0',
      roughness: isRain ? 0.22 : isFog ? 0.45 : 0.78,
      metalness: isRain ? 0.26 : 0.06,
      envMapIntensity: isRain ? 1.2 : 0.7,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  roadMesh.name = 'kartodromo_asfalto';
  roadMesh.receiveShadow = true;
  root.add(roadMesh);

  const curbGeo = new THREE.BufferGeometry();
  curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbPos, 3));
  curbGeo.setAttribute('color', new THREE.Float32BufferAttribute(curbColors, 3));
  curbGeo.setIndex(curbIdx);
  curbGeo.computeVertexNormals();
  const curbMesh = new THREE.Mesh(
    curbGeo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38 })
  );
  curbMesh.name = 'kartodromo_zebras';
  curbMesh.receiveShadow = true;
  root.add(curbMesh);

  const guideGeo = new THREE.BufferGeometry();
  guideGeo.setAttribute('position', new THREE.Float32BufferAttribute(guidePos, 3));
  guideGeo.setAttribute('color', new THREE.Float32BufferAttribute(guideColors, 3));
  guideGeo.setIndex(guideIdx);
  guideGeo.computeVertexNormals();
  const guideMesh = new THREE.Mesh(
    guideGeo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65 })
  );
  guideMesh.name = 'kartodromo_guias';
  guideMesh.receiveShadow = true;
  guideMesh.castShadow = enableShadows;
  root.add(guideMesh);

  // Checkered finish line across main kart straight
  const finishTex = createCheckeredLineTexture();
  finishTex.anisotropy = anisotropy;
  const finishLine = new THREE.Mesh(
    new THREE.PlaneGeometry(halfW * 1.92, 1.85).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: finishTex, roughness: isRain ? 0.28 : 0.55 })
  );
  finishLine.position.set(1.5, roadY + 0.015, 22 + zOffset);
  finishLine.rotation.y = Math.PI * 0.5;
  finishLine.receiveShadow = true;
  root.add(finishLine);

  // Standing rain puddles along wet kart circuit
  if (isRain || isFog) {
    const puddleMat = new THREE.MeshStandardMaterial({
      color: '#1e3a8a',
      roughness: 0.05,
      metalness: 0.78,
      transparent: true,
      opacity: isRain ? 0.52 : 0.28,
      depthWrite: false,
    });
    const puddleTs = [0.06, 0.18, 0.33, 0.49, 0.64, 0.79, 0.91];
    const puddleInst = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 14), puddleMat, puddleTs.length);
    puddleTs.forEach((ptT, idx) => {
      const p = kartCurve.getPointAt(ptT);
      const tan = kartCurve.getTangentAt(ptT).normalize();
      const right = new THREE.Vector3().crossVectors(tan, _worldUp).normalize();
      const lat = ((idx % 3) - 1) * 1.4;
      const rad = 1.65 + (idx % 2) * 0.85;
      _dummy.position.copy(p).addScaledVector(right, lat);
      _dummy.position.y = roadY + 0.014;
      _dummy.rotation.set(-Math.PI / 2, 0, 0);
      _dummy.scale.set(rad * 1.3, rad, 1);
      _dummy.updateMatrix();
      puddleInst.setMatrixAt(idx, _dummy.matrix);
    });
    puddleInst.instanceMatrix.needsUpdate = true;
    puddleInst.computeBoundingSphere();
    puddleInst.matrixAutoUpdate = false;
    root.add(puddleInst);
  }

  // Stacked Tire Barriers ("Pneus Empilhados") in red/white/dark rubber along corners & runoffs
  const isNearFlatSpot = (px: number, pz: number, margin: number) => {
    if (!hideDefaultApron && px > -18 && px < 14 && pz > 4 + zOffset && pz < 18.5 + zOffset) {
      return true; // Open pit & showcase apron
    }
    for (let i = 0; i < extraFlatSpots.length; i++) {
      const sp = extraFlatSpots[i];
      if (Math.hypot(px - sp.x, pz - sp.z) < sp.radius + margin) return true;
    }
    return false;
  };

  const tireMat = new THREE.MeshStandardMaterial({ roughness: 0.86, metalness: 0.08 });
  const stackPositions: { pos: THREE.Vector3; col: THREE.Color }[] = [];
  const tColRed = new THREE.Color('#dc2626');
  const tColWhite = new THREE.Color('#f8fafc');
  const tColDark = new THREE.Color('#18181b');
  const tireOffset = halfW + curbW + guideW + 0.72;

  for (let i = 0; i < 84; i++) {
    const t = i / 84;
    const p = kartCurve.getPointAt(t);
    const tan = kartCurve.getTangentAt(t).normalize();
    const right = new THREE.Vector3().crossVectors(tan, _worldUp).normalize();
    for (const side of [1, -1]) {
      // Continuous tire walls on outer bends & alternate sections on straights
      if (side === -1 && i % 2 !== 0) continue;
      const bPos = p.clone().addScaledVector(right, side * tireOffset);
      if (getDistToKartTrack(bPos.x, bPos.z) < halfW + curbW + guideW + 0.25) continue;
      if (isNearFlatSpot(bPos.x, bPos.z, 1.5)) continue;
      const clusterColor =
        Math.floor(i / 2) % 3 === 0 ? tColRed : Math.floor(i / 2) % 3 === 1 ? tColWhite : tColDark;
      for (let tier = 0; tier < 3; tier++) {
        const tierCol = tier === 1 && clusterColor === tColRed ? tColWhite : clusterColor;
        stackPositions.push({
          pos: new THREE.Vector3(bPos.x, 0.13 + tier * 0.26, bPos.z),
          col: tierCol,
        });
      }
    }
  }
  if (stackPositions.length > 0) {
    const tireGeo = new THREE.TorusGeometry(0.34, 0.14, 8, 14).rotateX(Math.PI / 2);
    const tireInst = new THREE.InstancedMesh(tireGeo, tireMat, stackPositions.length);
    tireInst.castShadow = enableShadows && detail !== 'very_low';
    tireInst.receiveShadow = true;
    stackPositions.forEach((tp, idx) => {
      _dummy.position.copy(tp.pos);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      tireInst.setMatrixAt(idx, _dummy.matrix);
      tireInst.setColorAt(idx, tp.col);
    });
    tireInst.instanceMatrix.needsUpdate = true;
    if (tireInst.instanceColor) tireInst.instanceColor.needsUpdate = true;
    tireInst.computeBoundingSphere();
    tireInst.matrixAutoUpdate = false;
    root.add(tireInst);
  }

  // Perimeter Safety Fence ("Cerca") with steel posts, rails & translucent catch-mesh
  const fenceOffset = halfW + curbW + guideW + 1.55;
  const fencePostTransforms: { x: number; z: number; yaw: number }[] = [];
  const fenceMeshPos: number[] = [];
  const fenceMeshUvs: number[] = [];
  const fenceMeshIdx: number[] = [];
  const railTransforms: { x: number; z: number; yaw: number; len: number }[] = [];

  for (const side of [1, -1]) {
    const segCount = 64;
    let prevValid: THREE.Vector3 | null = null;
    for (let i = 0; i <= segCount; i++) {
      const t = (i % segCount) / segCount;
      const p = kartCurve.getPointAt(t);
      const tan = kartCurve.getTangentAt(t).normalize();
      const right = new THREE.Vector3().crossVectors(tan, _worldUp).normalize();
      const fPt = p.clone().addScaledVector(right, side * fenceOffset);
      const valid =
        getDistToKartTrack(fPt.x, fPt.z) >= halfW + curbW + guideW + 0.9 &&
        !(side === -1 && isNearFlatSpot(fPt.x, fPt.z, 2.2));
      if (!valid) {
        prevValid = null;
        continue;
      }
      const yaw = Math.atan2(tan.x, tan.z);
      if (i < segCount) {
        fencePostTransforms.push({ x: fPt.x, z: fPt.z, yaw });
      }
      if (prevValid) {
        const dx = fPt.x - prevValid.x;
        const dz = fPt.z - prevValid.z;
        const spanLen = Math.hypot(dx, dz);
        if (spanLen > 0.4 && spanLen < 9.5) {
          const base = fenceMeshPos.length / 3;
          fenceMeshPos.push(
            prevValid.x, 0.08, prevValid.z,
            prevValid.x, 1.52, prevValid.z,
            fPt.x, 0.08, fPt.z,
            fPt.x, 1.52, fPt.z
          );
          fenceMeshUvs.push(0, 0, 0, 1, spanLen * 0.45, 0, spanLen * 0.45, 1);
          fenceMeshIdx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
          railTransforms.push({
            x: (prevValid.x + fPt.x) * 0.5,
            z: (prevValid.z + fPt.z) * 0.5,
            yaw: Math.atan2(dx, dz),
            len: spanLen,
          });
        }
      }
      prevValid = fPt;
    }
  }

  if (fencePostTransforms.length > 0) {
    const postMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.72, roughness: 0.34 });
    const postInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.055, 0.065, 1.62, 6),
      postMat,
      fencePostTransforms.length
    );
    fencePostTransforms.forEach((fp, idx) => {
      _dummy.position.set(fp.x, 0.78, fp.z);
      _dummy.rotation.set(0, fp.yaw, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      postInst.setMatrixAt(idx, _dummy.matrix);
    });
    postInst.instanceMatrix.needsUpdate = true;
    postInst.computeBoundingSphere();
    postInst.matrixAutoUpdate = false;
    root.add(postInst);
  }

  if (railTransforms.length > 0) {
    const railMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.75, roughness: 0.32 });
    const railInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.06, 0.07, 1.0),
      railMat,
      railTransforms.length * 2
    );
    railTransforms.forEach((rl, idx) => {
      _dummy.position.set(rl.x, 1.5, rl.z);
      _dummy.rotation.set(0, rl.yaw, 0);
      _dummy.scale.set(1, 1, rl.len);
      _dummy.updateMatrix();
      railInst.setMatrixAt(idx * 2, _dummy.matrix);

      _dummy.position.set(rl.x, 0.78, rl.z);
      _dummy.updateMatrix();
      railInst.setMatrixAt(idx * 2 + 1, _dummy.matrix);
    });
    railInst.instanceMatrix.needsUpdate = true;
    railInst.computeBoundingSphere();
    railInst.matrixAutoUpdate = false;
    root.add(railInst);
  }

  if (fenceMeshPos.length > 0) {
    const fenceTex = createCatchFenceTexture();
    fenceTex.wrapS = THREE.RepeatWrapping;
    fenceTex.wrapT = THREE.RepeatWrapping;
    fenceTex.anisotropy = anisotropy;
    const fenceGeo = new THREE.BufferGeometry();
    fenceGeo.setAttribute('position', new THREE.Float32BufferAttribute(fenceMeshPos, 3));
    fenceGeo.setAttribute('uv', new THREE.Float32BufferAttribute(fenceMeshUvs, 2));
    fenceGeo.setIndex(fenceMeshIdx);
    fenceGeo.computeVertexNormals();
    const fenceMesh = new THREE.Mesh(
      fenceGeo,
      new THREE.MeshStandardMaterial({
        map: fenceTex,
        transparent: true,
        alphaTest: 0.35,
        metalness: 0.75,
        roughness: 0.3,
        side: THREE.DoubleSide,
      })
    );
    root.add(fenceMesh);
  }

  // Tiered covered Kartódromo grandstand overlooking main straight
  const resolvedGsPos = grandstandPos ?? [2, 0.02, 35.0 + zOffset];
  const resolvedGsRot = grandstandRotY ?? -Math.PI * 0.5;
  addDetailedGrandstand({
    root,
    position: new THREE.Vector3(resolvedGsPos[0], resolvedGsPos[1], resolvedGsPos[2]),
    rotationY: resolvedGsRot,
    length: 26,
    seatColor: '#16a34a',
    canopyColor: '#15803d',
    anisotropy,
    enableShadows,
    isNight: isNight || isRain,
    crowdCount: Math.round(48 * ratio),
  });

  if (!hideDefaultPitShed) {
    // Kartódromo Pit Shed & Timing Control Pavilion in infield (facing +Z toward main straight)
    const pitShed = new THREE.Group();
    pitShed.position.set(-12.5, 0.02, 6.2 + zOffset);
    pitShed.rotation.y = 0.08;
    const shedBody = new THREE.Mesh(
      new THREE.BoxGeometry(10.5, 3.6, 5.2),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.62 })
    );
    shedBody.position.y = 1.8;
    shedBody.castShadow = enableShadows;
    shedBody.receiveShadow = true;
    const shedRoof = new THREE.Mesh(
      new THREE.BoxGeometry(11.4, 0.45, 6.2),
      new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.44 })
    );
    shedRoof.position.y = 3.8;
    const shedAwning = new THREE.Mesh(
      new THREE.BoxGeometry(11.2, 0.14, 2.8),
      new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.65, roughness: 0.38 })
    );
    shedAwning.position.set(0, 3.25, 3.85);
    shedAwning.rotation.x = 0.12;
    shedAwning.castShadow = enableShadows;
    pitShed.add(shedAwning);
    for (const px of [-5.1, -1.7, 1.7, 5.1]) {
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.07, 3.1, 8),
        new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.72, roughness: 0.35 })
      );
      pillar.position.set(px, 1.55, 5.1);
      pitShed.add(pillar);
    }
    const shedSignTex = createZoneSignTexture(shedSignText, '#facc15');
    shedSignTex.anisotropy = anisotropy;
    const shedSign = new THREE.Mesh(
      new THREE.PlaneGeometry(8.2, 1.15),
      new THREE.MeshStandardMaterial({
        map: shedSignTex,
        emissiveMap: shedSignTex,
        emissive: '#fef3c7',
        emissiveIntensity: 0.42,
        roughness: 0.45,
      })
    );
    shedSign.position.set(0, 3.05, 2.62);
    pitShed.add(shedBody, shedRoof, shedSign);
    for (let b = -1; b <= 1; b++) {
      const bayDoor = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 2.2, 0.18),
        new THREE.MeshStandardMaterial({ color: '#0f172a', emissive: '#f59e0b', emissiveIntensity: 0.34 })
      );
      bayDoor.position.set(b * 3.1, 1.15, 2.58);
      pitShed.add(bayDoor);

      const pendantBulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 10, 8),
        new THREE.MeshStandardMaterial({
          color: '#fef3c7',
          emissive: '#fbbf24',
          emissiveIntensity: 1.15,
        })
      );
      pendantBulb.position.set(b * 3.1, 2.95, 3.65);
      pitShed.add(pendantBulb);
    }

    if (detail !== 'very_low') {
      const toolbox = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.78, 0.52),
        new THREE.MeshStandardMaterial({ color: '#b91c1c', metalness: 0.45, roughness: 0.42 })
      );
      toolbox.position.set(-3.9, 0.39, 3.45);
      toolbox.castShadow = enableShadows;
      pitShed.add(toolbox);

      const fuelMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.42, metalness: 0.28 });
      [-2.4, -1.95].forEach((fx) => {
        const can = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.46, 0.2), fuelMat);
        can.position.set(fx, 0.23, 3.6);
        pitShed.add(can);
      });

      const spareTireMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.86 });
      const spareTireGeo = new THREE.TorusGeometry(0.22, 0.09, 8, 16).rotateX(Math.PI / 2);
      for (let st = 0; st < 4; st++) {
        const stMesh = new THREE.Mesh(spareTireGeo, spareTireMat);
        stMesh.position.set(4.15, 0.1 + st * 0.16, 3.7);
        pitShed.add(stMesh);
      }

      const standMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.7, roughness: 0.32 });
      const kartStand = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.52, 0.85), standMat);
      kartStand.position.set(1.2, 0.26, 3.85);
      const spareKartBody = new THREE.Mesh(
        new THREE.BoxGeometry(1.55, 0.18, 0.92),
        new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.38, metalness: 0.22 })
      );
      spareKartBody.position.set(1.2, 0.62, 3.85);
      pitShed.add(kartStand, spareKartBody);
    }

    if (detail !== 'low' && detail !== 'very_low') {
      const shedLight = new THREE.PointLight('#fbbf24', 10, 22, 1.8);
      shedLight.position.set(0, 2.75, 4.1);
      pitShed.add(shedLight);
    }
    root.add(pitShed);
  }

  if (!hideDefaultApron) {
    // Paved infield apron pad connecting pit shed / podium / showcase safely below roadY
    const apronPad = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 12).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({
        color: '#1b222d',
        roughness: isRain ? 0.28 : 0.82,
        metalness: isRain ? 0.22 : 0.05,
      })
    );
    apronPad.position.set(-4.5, roadY - 0.006, 12.2 + zOffset);
    apronPad.receiveShadow = true;
    root.add(apronPad);
  }

  // Distant skyline buildings behind hills
  const spTex = createModernFacadeTexture('#1e293b', '#0f172a', '#38bdf8', true);
  spTex.anisotropy = anisotropy;
  const spCount = 16;
  const spInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(11, 38, 11),
    new THREE.MeshStandardMaterial({
      map: spTex,
      emissiveMap: spTex,
      emissive: new THREE.Color('#93c5fd'),
      emissiveIntensity: 0.24,
      roughness: 0.35,
    }),
    spCount
  );
  for (let i = 0; i < spCount; i++) {
    const ang = -2.2 + i * 0.14;
    const dist = 195 + (i % 3) * 28;
    const h = 0.65 + (i % 4) * 0.32;
    _dummy.position.set(Math.cos(ang) * dist, 15 * h - 2, Math.sin(ang) * dist);
    _dummy.scale.set(0.85 + (i % 2) * 0.35, h, 0.85);
    _dummy.rotation.set(0, ang, 0);
    _dummy.updateMatrix();
    spInst.setMatrixAt(i, _dummy.matrix);
  }
  spInst.instanceMatrix.needsUpdate = true;
  spInst.computeBoundingSphere();
  spInst.matrixAutoUpdate = false;
  root.add(spInst);

  // Stadium floodlight masts around the kart track
  addFloodlightMasts(root, [
    { x: -16, y: 0, z: 31.0 + zOffset, yaw: 0.2 },
    { x: 18, y: 0, z: 31.0 + zOffset, yaw: -0.2 },
    { x: 43, y: 0, z: 6 + zOffset, yaw: -1.4 },
    { x: -40, y: 0, z: -8 + zOffset, yaw: 1.4 },
    { x: -4, y: 0, z: -31 + zOffset, yaw: 3.1 },
  ]);

  // Start/Finish Kartódromo Timing Arch spanning straightaway at (1.5, 22 + zOffset)
  const kartArchMat = new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.72, roughness: 0.34 });
  const kPostL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.8, 0.45), kartArchMat);
  kPostL.position.set(1.5, 2.4, 22 + zOffset - halfW - 1.3);
  const kPostR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.8, 0.45), kartArchMat);
  kPostR.position.set(1.5, 2.4, 22 + zOffset + halfW + 1.3);
  const kBridge = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.2, (halfW + 1.6) * 2), kartArchMat);
  kBridge.position.set(1.5, 4.4, 22 + zOffset);
  const kBannerTex = createZoneSignTexture(bannerText, '#facc15');
  kBannerTex.anisotropy = anisotropy;
  const kBanner = new THREE.Mesh(
    new THREE.PlaneGeometry((halfW + 0.9) * 2, 1.0),
    new THREE.MeshStandardMaterial({
      map: kBannerTex,
      emissiveMap: kBannerTex,
      emissive: '#fef9c3',
      emissiveIntensity: 0.32,
      roughness: 0.45,
      side: THREE.DoubleSide,
    })
  );
  kBanner.position.set(1.86, 4.4, 22 + zOffset);
  kBanner.rotation.y = Math.PI * 0.5;
  root.add(kPostL, kPostR, kBridge, kBanner);

  // Populate trees, pines, shrubs, rocks, and grass tufts outside track, curbs & aprons
  const kartCanPlace = (x: number, z: number, r: number) => {
    if (getDistToKartTrack(x, z) < halfW + curbW + guideW + r + 2.8) return false;
    if (Math.hypot(x - resolvedGsPos[0], z - resolvedGsPos[2]) < 16 + r) return false; // grandstand
    if (!hideDefaultPitShed && Math.hypot(x + 12.5, z - (6.2 + zOffset)) < 9.5 + r) return false; // kart shed
    if (!hideDefaultApron && x > -17 && x < 8.5 && z > 6 + zOffset && z < 19 + zOffset) return false; // paved apron
    for (let i = 0; i < extraFlatSpots.length; i++) {
      const sp = extraFlatSpots[i];
      if (Math.hypot(x - sp.x, z - sp.z) < sp.radius + r + 1.5) return false;
    }
    return true;
  };
  populateInstancedFlora({
    root,
    themeId: 'interlagos',
    heightFn: (x, z) => kartTerrainHeight(x, z).y,
    canPlaceFn: kartCanPlace,
    areaRadius: 175,
    detail,
    enableShadows,
    anisotropy,
    seed,
  });
  populateInstancedRocksAndVerges({
    root,
    themeId: 'interlagos',
    heightFn: (x, z) => kartTerrainHeight(x, z).y,
    canPlaceFn: kartCanPlace,
    areaRadius: 165,
    detail,
    enableShadows,
    seed: seed + 92,
  });

  // Brazilian flags waving along grandstand/straightaway border
  const flagTex = createBrazilianFlagTexture();
  flagTex.anisotropy = anisotropy;
  const flagMat = new THREE.MeshStandardMaterial({
    map: flagTex,
    side: THREE.DoubleSide,
    roughness: 0.5,
  });
  const flags: THREE.Mesh[] = [];
  for (let i = -2; i <= 2; i++) {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 5.2, 6),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.8 })
    );
    pole.position.set(i * 4.5 + 1.5, 2.6, 29.5 + zOffset);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.35), flagMat);
    flag.position.set(i * 4.5 + 2.6, 4.4, 29.5 + zOffset);
    root.add(pole, flag);
    flags.push(flag);
  }

  return {
    kartCurve,
    roadY,
    halfW,
    flags,
    straightShowcasePos: new THREE.Vector3(3.5, roadY, 12.2 + zOffset),
  };
}

/**
 * 3D Animated Prologue Scene: Young Ayrton Senna racing his kart in Interlagos under rain
 * transitioning to his 1984 Toleman TG184 F1 debut — real kartódromo asphalt, red/white zebras,
 * concrete guides, green grass surround, stacked tire walls & perimeter catch fencing.
 */
export function buildKartIntroWorld(
  scene: THREE.Scene,
  options?: StoryWorldBuildOptions
): KartIntroWorld {
  const root = new THREE.Group();
  root.name = 'story_kart_intro_world';

  const detail = options?.sceneryDetail ?? 'high';
  const enableShadows = options?.enableShadows ?? true;
  const anisotropy = options?.anisotropy ?? 8;
  const ratio = getDetailRatio(detail);

  const prevBg = scene.background;
  const prevFog = scene.fog;

  const skyDome = createAtmosphericSkyDome('interlagos', 'rain');
  root.add(skyDome.mesh);
  scene.background = skyDome.horizonColor.clone();
  scene.fog = new THREE.FogExp2(skyDome.fogColor.getHex(), 0.0052 * (options?.fogDensityScale ?? 1));
  options?.onSkyReady?.(skyDome, 'rain', 48);

  const ground = scene.getObjectByName('world_ground') as THREE.Mesh | undefined;
  if (ground) {
    ground.visible = false;
  }

  const infra = buildKartCircuitInfrastructure({
    root,
    detail,
    enableShadows,
    anisotropy,
    ratio,
    isRain: true,
    isFog: false,
    isNight: true,
    bannerText: 'INTERLAGOS · GP KARTING',
    shedSignText: 'KARTÓDROMO INTERLAGOS · 1973',
    seed: 197307,
    extraFlatSpots: [{ x: 3.5, z: 12.2, radius: 5.5 }],
  });
  const { kartCurve, roadY, halfW, flags, straightShowcasePos } = infra;

  // Retro trackside timing blackboard in pit apron
  const timingStand = new THREE.Group();
  timingStand.position.set(-2.5, roadY, 14.5);
  timingStand.rotation.y = -0.28;
  const boardTex = createZoneSignTexture('VOLTA 14 · 48.2s · CHUVA', '#f8fafc');
  boardTex.anisotropy = anisotropy;
  const boardFace = new THREE.Mesh(
    new THREE.BoxGeometry(1.65, 0.92, 0.09),
    new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.68 })
  );
  boardFace.position.y = 1.35;
  const boardPostL = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.04, 1.4, 6),
    new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.6 })
  );
  boardPostL.position.set(-0.68, 0.7, 0);
  const boardPostR = boardPostL.clone();
  boardPostR.position.x = 0.68;
  timingStand.add(boardFace, boardPostL, boardPostR);
  root.add(timingStand);

  // Animated trackside preparer cheering near pit apron (Milton da Silva 1973 style)
  const dadRig = buildWalkingCharacter3D({
    suitColor: '#e2e8f0',
    secondaryColor: '#166534',
    isSenna: false,
    carNumber: ' ',
    helmetOff: true,
    hairStyle: 'swept',
    hairColor: '#475569',
    skinTone: '#d69970',
    characterRole: 'mechanic',
    animState: 'cheer',
    randomInitialYaw: true,
    isBackgroundStatic: true,
    isHeroPilot: false,
    seed: 501,
  });
  dadRig.root.position.set(-1.2, roadY, 14.2);
  dadRig.root.rotation.y = 0.35;
  root.add(dadRig.root);

  const sennaKart: CarMeshComponents = buildCar3D(SENNA_KART_DEF, undefined, undefined, {
    isPlayerCar: true,
    carIndex: 0,
  });
  root.add(sennaKart.root);

  const rivalKart = buildCar3D(
    {
      ...SENNA_KART_DEF,
      id: 'rival_kart',
      name: 'Kart Rival',
      color: '#ef4444',
      secondaryColor: '#f8fafc',
      helmetColor: '#38bdf8',
      helmetStripes: false,
      carNumber: '19',
    },
    undefined,
    undefined,
    { isPlayerCar: false, carIndex: 5 }
  );
  root.add(rivalKart.root);

  const tolemanDef = resolveCharacterDef('senna_toleman');
  const tolemanShowcase = buildCar3D(tolemanDef, undefined, undefined, {
    isPlayerCar: true,
    carIndex: 1,
  });
  tolemanShowcase.root.position.set(straightShowcasePos.x, roadY, straightShowcasePos.z);
  tolemanShowcase.root.rotation.y = Math.PI * 0.45;
  root.add(tolemanShowcase.root);

  const rainCount = Math.round(420 * ratio);
  const rainPos = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    rainPos[i * 3] = (Math.random() - 0.5) * 75;
    rainPos[i * 3 + 1] = Math.random() * 22;
    rainPos[i * 3 + 2] = (Math.random() - 0.5) * 75;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainPts = new THREE.Points(
    rainGeo,
    new THREE.PointsMaterial({
      map: getSharedRainDropPointTexture(),
      color: '#bae6fd',
      size: 0.34,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    })
  );
  root.add(rainPts);

  scene.add(root);

  let splineT = 0.04;
  let introClock = 0;
  const currentLook = new THREE.Vector3(0, 0.7, 22);
  const _rivalRight = new THREE.Vector3();
  const _heroPos = new THREE.Vector3();
  const _rivalPos = new THREE.Vector3();

  const update = (
    elapsedSec: number,
    dt: number,
    camera: THREE.PerspectiveCamera,
    actIndex: number
  ) => {
    const inOvertakeApex = actIndex === 1 && splineT > 0.32 && splineT < 0.52;
    const simDt = inOvertakeApex ? dt * 0.45 : dt;
    introClock += simDt;

    skyDome.update(elapsedSec, camera.position);
    splineT = (splineT + simDt * 0.088) % 1;
    const p = kartCurve.getPointAt(splineT);
    const tan = kartCurve.getTangentAt(splineT).normalize();
    _rightVec.crossVectors(tan, _worldUp).normalize();
    const lookAheadT = (splineT + 0.03) % 1;
    const lookTan = kartCurve.getTangentAt(lookAheadT).normalize();
    const steerHint = THREE.MathUtils.clamp(
      tan.x * lookTan.z - tan.z * lookTan.x,
      -0.45,
      0.45
    ) * 2.4;

    // Keep both karts cleanly inside the dark asphalt lanes (-halfW..+halfW)
    const maxLane = halfW - 1.3;
    const heroLat = THREE.MathUtils.clamp(Math.sin(introClock * 0.9) * 0.85, -maxLane, maxLane);
    _heroPos.copy(p).addScaledVector(_rightVec, heroLat);
    _heroPos.y = roadY;
    sennaKart.root.position.copy(_heroPos);
    _lookPt.copy(_heroPos).add(tan);
    sennaKart.root.lookAt(_lookPt);
    updateCarVisuals(sennaKart, steerHint, 28, false, simDt, {
      suspensionRoll: steerHint * 0.08,
      driverMode: 'race',
      animProgress: 1,
    });

    const rivalOffsetT = actIndex === 1 ? -0.016 + Math.sin(introClock * 0.7) * 0.02 : -0.038;
    const rT = (splineT + rivalOffsetT + 1) % 1;
    const rp = kartCurve.getPointAt(rT);
    const rtan = kartCurve.getTangentAt(rT).normalize();
    _rivalRight.crossVectors(rtan, _worldUp).normalize();
    const rivalLat = THREE.MathUtils.clamp(heroLat > 0 ? -1.45 : 1.45, -maxLane, maxLane);
    _rivalPos.copy(rp).addScaledVector(_rivalRight, rivalLat);
    _rivalPos.y = roadY;
    rivalKart.root.position.copy(_rivalPos);
    _lookPt.copy(_rivalPos).add(rtan);
    rivalKart.root.lookAt(_lookPt);
    updateCarVisuals(rivalKart, steerHint * 0.8, 27, false, simDt, {
      driverMode: 'race',
      animProgress: 1,
    });

    if (dadRig.root.userData?.isGlbPilot) {
      dadRig.armR.rotation.x = THREE.MathUtils.damp(dadRig.armR.rotation.x, 0, 10, dt);
      dadRig.armL.rotation.x = THREE.MathUtils.damp(dadRig.armL.rotation.x, 0, 10, dt);
      dadRig.headGroup.rotation.y = THREE.MathUtils.damp(dadRig.headGroup.rotation.y, 0, 10, dt);
      animateGlbPilotRig(dadRig.root, introClock, {
        dt: simDt,
        state: 'cheer',
        controlArms: true,
        controlHead: true,
        controlLegs: true,
      });
    } else {
      animateProceduralCharacterLocomotion(dadRig, introClock, simDt, {
        state: 'cheer',
        isSpeaking: true,
        phaseOffset: 1.3,
      });
    }
    animateCharacterFaceAndGesture(dadRig, introClock, true, 1.3);

    const posArr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < rainCount; i++) {
      let ry = posArr.getY(i) - simDt * 22;
      if (ry < 0.2) ry = 22;
      posArr.setY(i, ry);
    }
    posArr.needsUpdate = true;

    flags.forEach((fl, idx) => {
      fl.rotation.y = Math.sin(introClock * 4.5 + idx) * 0.25;
    });

    if (actIndex === 0) {
      // Camera tracks cleanly over the asphalt ahead/beside young Senna's kart
      const camLat = THREE.MathUtils.clamp(heroLat + 1.2 + Math.sin(introClock * 0.55) * 0.7, -3.1, 3.1);
      _camGoal
        .copy(p)
        .addScaledVector(tan, 3.6)
        .addScaledVector(_rightVec, camLat)
        .add(_tanVec.set(0, 1.22, 0));
      _lookGoal.copy(_heroPos).add(_tanVec.set(0, 0.58, 0));
      camera.fov = THREE.MathUtils.damp(camera.fov, 44, 5, dt);
    } else if (actIndex === 1) {
      // Low chase shot strictly over the dark asphalt following the overtake
      const camLat = THREE.MathUtils.clamp(-0.9 + Math.cos(introClock * 0.65) * 0.9, -2.9, 2.9);
      _camGoal
        .copy(p)
        .addScaledVector(tan, -4.3)
        .addScaledVector(_rightVec, camLat)
        .add(_tanVec.set(0, 1.38, 0));
      _lookGoal.copy(_heroPos).addScaledVector(tan, 1.6).add(_tanVec.set(0, 0.52, 0));
      camera.fov = THREE.MathUtils.damp(camera.fov, inOvertakeApex ? 42 : 52, 5, dt);
    } else {
      const orbit = introClock * 0.52;
      _camGoal
        .copy(tolemanShowcase.root.position)
        .add(_tanVec.set(Math.cos(orbit) * 5.2, 2.0 + Math.sin(orbit * 0.7) * 0.28, Math.sin(orbit) * 5.2));
      _lookGoal.copy(tolemanShowcase.root.position).add(_tanVec.set(0, 0.78, 0));
      camera.fov = THREE.MathUtils.damp(camera.fov, 47, 5, dt);
    }
    camera.updateProjectionMatrix();
    dampVector3(camera.position, _camGoal, 6.2, dt);
    dampVector3(currentLook, _lookGoal, 7.2, dt);
    camera.lookAt(currentLook);
  };

  const dispose = () => {
    scene.remove(root);
    scene.background = prevBg;
    scene.fog = prevFog;
    if (ground) {
      ground.visible = true;
    }
    skyDome.dispose();
    disposeGroupTree(root);
  };

  return { skyDome, update, dispose };
}

/**
 * Dynamic 3D Chapter Cutscene Stage used between every Story Mode race:
 * biome-matched sculpted 3D terrain, mountains, trees, pit garage complex,
 * race control tower, tiered covered grandstands, catch fences, floodlights,
 * wet puddles, and animated 3D characters + cars.
 */
export function buildStoryChapterCutsceneWorld(
  scene: THREE.Scene,
  chapter: StoryChapter,
  phase: 'intro' | 'conclusion',
  customization: CarCustomization,
  options?: StoryWorldBuildOptions
): StoryCutsceneWorld {
  const root = new THREE.Group();
  root.name = `story_chapter_cutscene_${phase}`;

  const detail = options?.sceneryDetail ?? 'high';
  const enableShadows = options?.enableShadows ?? true;
  const anisotropy = options?.anisotropy ?? 8;
  const ratio = getDetailRatio(detail);
  const themeId = chapter.trackId || 'interlagos';

  const prevBg = scene.background;
  const prevFog = scene.fog;

  const isRain = chapter.weather === 'rain';
  const isFog = chapter.weather === 'fog';
  const isSunset = chapter.weather === 'sunset';

  const skyDome = createAtmosphericSkyDome(themeId, chapter.weather);
  const isNight = skyDome.isNight;
  root.add(skyDome.mesh);

  const baseFogDensity = isFog ? 0.0052 : isRain ? 0.0032 : isSunset ? 0.0016 : 0.0014;
  scene.background = skyDome.horizonColor.clone();
  scene.fog = new THREE.FogExp2(skyDome.fogColor.getHex(), baseFogDensity * (options?.fogDensityScale ?? 1));
  options?.onSkyReady?.(skyDome, chapter.weather, 34);

  const ground = scene.getObjectByName('world_ground') as THREE.Mesh | undefined;
  if (ground) {
    ground.visible = false;
  }

  const isKartChapter = chapter.categoryTier === 'kart';

  // Sculpted Biome Terrain around the main straightaway & pit complex
  const isUrbanHarbor = !isKartChapter && (themeId === 'monaco' || themeId === 'marina_bay');
  const hillAmp =
    themeId === 'spa' || themeId === 'nurburgring' || themeId === 'red_bull_ring'
      ? 36
      : themeId === 'monaco'
      ? 32
      : 22;

  const stageTerrainHeight = (x: number, z: number): { y: number; corridorBlend: number } => {
    const absX = Math.abs(x);
    const corridorEdge = x < 0 ? 22 : 17; // Extra flat apron on -X pit garage side
    const tOut = THREE.MathUtils.clamp((absX - corridorEdge) / 26, 0, 1);
    const smoothOut = tOut * tOut * (3 - 2 * tOut);
    const farMix = THREE.MathUtils.clamp((absX - 40) / 140, 0, 1);
    const wave =
      Math.sin(x * 0.025 + z * 0.02) * 0.6 +
      Math.cos(z * 0.032 - x * 0.018) * 0.4;

    let h = Math.max(-1.2, (wave * 0.5 + 0.42 + farMix * 0.75) * hillAmp * 0.65);
    if (themeId === 'monaco') {
      // Steep Riviera hillside on +X side, Port Hercule sea basin on -X far side
      if (x > 16) {
        h = 1.5 + (x - 16) * 0.24 + Math.abs(wave) * 7.5;
      } else if (x < -42) {
        h = -4.2;
      } else {
        h = 0.0;
      }
    }
    // Keep recessed trench directly under asphalt corridor so coarse triangles cannot poke through
    const flatY = absX < 10 ? -0.18 : -0.04;
    return {
      y: THREE.MathUtils.lerp(flatY, h, smoothOut),
      corridorBlend: 1 - smoothOut,
    };
  };

  let kartInfra: KartCircuitInfrastructure | null = null;
  let flags: THREE.Mesh[] = [];

  if (isKartChapter) {
    kartInfra = buildKartCircuitInfrastructure({
      root,
      detail,
      enableShadows,
      anisotropy,
      ratio,
      isRain,
      isFog,
      isNight,
      bannerText: `${chapter.year} · ${chapter.title.toUpperCase()}`,
      shedSignText:
        chapter.chapterNumber === 1
          ? 'KARTÓDROMO INTERLAGOS · 1973'
          : 'MUNDIAL DE KART · CIK-FIA',
      seed: 197300 + chapter.chapterNumber * 97,
      extraFlatSpots: [{ x: -3.5, z: 13.8, radius: 5.0 }],
    });
    flags = kartInfra.flags;
  } else {

  const terrainSegs =
    detail === 'extreme'
      ? 92
      : detail === 'ultra'
      ? 76
      : detail === 'high'
      ? 66
      : detail === 'medium'
      ? 50
      : 36;
  const terrainMesh = buildSculptedStageTerrain({
    themeId,
    halfExtent: 260,
    segs: terrainSegs,
    anisotropy,
    heightFn: stageTerrainHeight,
    hillAmp,
  });
  root.add(terrainMesh);
  addMountainHorizonRing(root, themeId, 280, 370, 18);

  // Track straightaway asphalt + rubber groove + curbs + pit apron
  const asphaltTex = createAsphaltTileTexture(isRain || isFog, true);
  asphaltTex.repeat.set(1, 20);
  asphaltTex.anisotropy = anisotropy;
  const roadMat = new THREE.MeshStandardMaterial({
    map: asphaltTex,
    roughness: isRain ? 0.22 : isFog ? 0.48 : 0.78,
    metalness: isRain ? 0.3 : 0.08,
    envMapIntensity: isRain ? 1.25 : 0.75,
  });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(14, 180).rotateX(-Math.PI / 2), roadMat);
  road.position.y = 0.04;
  road.receiveShadow = true;
  root.add(road);

  // Pit-lane apron beside pit wall (-X)
  const pitApron = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 140).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({
      color: '#1b2432',
      roughness: isRain ? 0.24 : 0.76,
      metalness: isRain ? 0.26 : 0.06,
    })
  );
  pitApron.position.set(-14.2, 0.03, 0);
  pitApron.receiveShadow = true;
  root.add(pitApron);

  // Checkered Start/Finish Line across straight
  const finishTex = createCheckeredLineTexture();
  finishTex.anisotropy = anisotropy;
  const finishStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(13.6, 2.2).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: finishTex, roughness: isRain ? 0.28 : 0.68 })
  );
  finishStrip.position.set(0, 0.05, -8.5);
  finishStrip.receiveShadow = true;
  root.add(finishStrip);

  // Wet puddles on rain/fog stages (InstancedMesh)
  if (isRain || isFog) {
    const pMat = new THREE.MeshStandardMaterial({
      color: '#1e3a8a',
      roughness: 0.05,
      metalness: 0.78,
      transparent: true,
      opacity: isRain ? 0.54 : 0.3,
      depthWrite: false,
    });
    const puddleCoords = [
      [-2.8, -22, 2.2],
      [3.1, -6.5, 2.6],
      [-3.4, 11.5, 2.4],
      [2.4, 26, 2.8],
      [-1.8, -38, 2.1],
    ];
    const pInst = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 14), pMat, puddleCoords.length);
    puddleCoords.forEach(([px, pz, rad], idx) => {
      _dummy.position.set(px, 0.052, pz);
      _dummy.rotation.set(-Math.PI / 2, 0, 0);
      _dummy.scale.set(rad, rad * 1.45, 1);
      _dummy.updateMatrix();
      pInst.setMatrixAt(idx, _dummy.matrix);
    });
    pInst.instanceMatrix.needsUpdate = true;
    pInst.computeBoundingSphere();
    pInst.matrixAutoUpdate = false;
    root.add(pInst);
  }

  // Instanced Curbs + Guardrails + Steel H-posts
  const curbCol1 =
    themeId === 'interlagos' ? '#16a34a' : themeId === 'monza' ? '#16a34a' : '#dc2626';
  const curbCol2 = themeId === 'interlagos' ? '#facc15' : '#f8fafc';
  const curbInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.95, 0.09, 3.85),
    new THREE.MeshStandardMaterial({ roughness: 0.45 }),
    76
  );
  const c1 = new THREE.Color(curbCol1);
  const c2 = new THREE.Color(curbCol2);
  let cIdx = 0;
  for (let z = -74; z <= 74; z += 4) {
    const col = Math.floor(z / 4) % 2 === 0 ? c1 : c2;
    for (const sideX of [-7.45, 7.45]) {
      _dummy.position.set(sideX, 0.05, z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      curbInst.setMatrixAt(cIdx, _dummy.matrix);
      curbInst.setColorAt(cIdx, col);
      cIdx++;
    }
  }
  curbInst.count = cIdx;
  curbInst.instanceMatrix.needsUpdate = true;
  if (curbInst.instanceColor) curbInst.instanceColor.needsUpdate = true;
  curbInst.computeBoundingSphere();
  curbInst.matrixAutoUpdate = false;
  root.add(curbInst);

  // Outer Armco barrier wall + H-posts (+X side) & Pit Wall (-X side)
  const pitWall = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 1.15, 130),
    new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.52, metalness: 0.25 })
  );
  pitWall.position.set(-8.6, 0.58, 0);
  pitWall.castShadow = enableShadows;
  pitWall.receiveShadow = true;
  root.add(pitWall);

  const outerArmco = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.95, 160),
    new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.68, roughness: 0.34 })
  );
  outerArmco.position.set(8.6, 0.52, 0);
  outerArmco.castShadow = enableShadows;
  root.add(outerArmco);

  // Detailed Start/Timing Gantry with 5 Red Lights + Chapter Banner
  const gantryMat = new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.75, roughness: 0.32 });
  const postL = new THREE.Mesh(new THREE.BoxGeometry(0.7, 6.2, 0.7), gantryMat);
  postL.position.set(-8.2, 3.1, -12);
  postL.castShadow = enableShadows;
  const postR = new THREE.Mesh(new THREE.BoxGeometry(0.7, 6.2, 0.7), gantryMat);
  postR.position.set(8.2, 3.1, -12);
  postR.castShadow = enableShadows;
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(17.4, 1.85, 0.8), gantryMat);
  bridge.position.set(0, 5.4, -12);
  bridge.castShadow = enableShadows;
  root.add(postL, postR, bridge);

  const bannerTex = createZoneSignTexture(
    `${chapter.year} · ${chapter.title.toUpperCase()}`,
    '#facc15'
  );
  bannerTex.anisotropy = anisotropy;
  const banner = new THREE.Mesh(
    new THREE.PlaneGeometry(14.8, 1.5),
    new THREE.MeshStandardMaterial({
      map: bannerTex,
      emissiveMap: bannerTex,
      emissive: '#fef3c7',
      emissiveIntensity: 0.34,
      roughness: 0.45,
      side: THREE.DoubleSide,
    })
  );
  banner.position.set(0, 5.4, -11.55);
  root.add(banner);

  // 5 F1 Start Light Pods on the gantry
  const lightBulbMat = new THREE.MeshStandardMaterial({
    color: '#d94848',
    emissive: '#d94848',
    emissiveIntensity: 1.18,
    roughness: 0.25,
  });
  const lightBoxMat = new THREE.MeshStandardMaterial({
    color: '#090d16',
    roughness: 0.62,
    metalness: 0.35,
  });
  for (let l = -2; l <= 2; l++) {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.15, 0.32), lightBoxMat);
    pod.position.set(l * 1.45, 4.3, -11.65);
    const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.22, 12), lightBulbMat);
    bulb.position.set(l * 1.45, 4.3, -11.46);
    root.add(pod, bulb);
  }

  // Pit Garage Complex & Race Control Tower on -X side (behind pit apron x = -22)
  const garageBody = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 5.2, 56),
    new THREE.MeshStandardMaterial({ color: '#d6d3d1', roughness: 0.68, metalness: 0.08 })
  );
  garageBody.position.set(-22.2, 2.6, -4);
  garageBody.castShadow = enableShadows;
  garageBody.receiveShadow = true;
  const garageRoof = new THREE.Mesh(
    new THREE.BoxGeometry(8.6, 0.6, 58),
    new THREE.MeshStandardMaterial({
      color: chapter.carPrimaryColorOverride || '#b91c1c',
      roughness: 0.44,
    })
  );
  garageRoof.position.set(-22.0, 5.45, -4);
  root.add(garageBody, garageRoof);

  const cutsceneHeroDef = resolveCharacterDef(chapter.carId);
  const cutsceneHeroCustom: CarCustomization = {
    ...customization,
    primaryColor: chapter.carPrimaryColorOverride || cutsceneHeroDef.color,
    secondaryColor: chapter.carSecondaryColorOverride || cutsceneHeroDef.secondaryColor,
    carNumber: chapter.carNumberOverride || cutsceneHeroDef.carNumber,
    sponsorText: undefined,
  };
  const cutsceneLivery = resolveTeamLivery(cutsceneHeroDef, cutsceneHeroCustom);
  const cutsceneBoxLiveries = getPitBoxLiveries(true, cutsceneLivery, chapter.year);

  const bayInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.25, 3.5, 5.4),
    new THREE.MeshStandardMaterial({
      color: '#111827',
      emissive: '#f59e0b',
      emissiveIntensity: isRain || isFog || isSunset || isNight ? 0.42 : 0.14,
      roughness: 0.62,
    }),
    6
  );
  for (let b = 0; b < 6; b++) {
    _dummy.position.set(-18.55, 1.8, -24 + b * 8);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    bayInst.setMatrixAt(b, _dummy.matrix);
  }
  bayInst.instanceMatrix.needsUpdate = true;
  bayInst.computeBoundingSphere();
  bayInst.matrixAutoUpdate = false;
  root.add(bayInst);

  // 80s/90s Team-Branded Pit Box Header & Garage Wall Sponsor Boards (1024x512 cached per team)
  const bayHeaderGeo = new THREE.BoxGeometry(0.14, 0.72, 5.3);
  const bayWallGeo = new THREE.BoxGeometry(0.08, 2.5, 4.9);
  for (let b = 0; b < 6; b++) {
    const bayLiv = cutsceneBoxLiveries[b === 3 ? 3 : b];
    const headerMesh = new THREE.Mesh(
      bayHeaderGeo,
      new THREE.MeshStandardMaterial({
        map: getCachedPitBoxBoardTexture(bayLiv, 'header', anisotropy),
        roughness: 0.52,
        metalness: 0.08,
      })
    );
    headerMesh.position.set(-18.36, 4.02, -24 + b * 8);
    root.add(headerMesh);

    if (detail !== 'very_low' || b === 3) {
      const wallMesh = new THREE.Mesh(
        bayWallGeo,
        new THREE.MeshStandardMaterial({
          map: getCachedPitBoxBoardTexture(bayLiv, 'garage_wall', anisotropy),
          roughness: 0.6,
          metalness: 0.08,
        })
      );
      wallMesh.position.set(-18.4, 1.8, -24 + b * 8);
      root.add(wallMesh);
    }
  }

  // Period garage apron props: red tool trolley, spare tire stacks, wing rack & pit board
  if (detail !== 'very_low') {
    const garageProps = new THREE.Group();
    const cartMat = new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.45, metalness: 0.35 });
    const toolCart = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.95, 0.65), cartMat);
    toolCart.position.set(-16.4, 0.48, -1.8);
    toolCart.castShadow = enableShadows;
    garageProps.add(toolCart);

    const bottleMat = new THREE.MeshStandardMaterial({ color: '#0ea5e9', metalness: 0.55, roughness: 0.32 });
    const airBottle = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.15, 10), bottleMat);
    airBottle.position.set(-16.1, 0.58, -0.9);
    garageProps.add(airBottle);

    const wingRack = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 1.35, 1.7),
      new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.65, roughness: 0.38 })
    );
    wingRack.position.set(-16.8, 0.68, 2.2);
    const spareWing = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.12, 1.55),
      new THREE.MeshStandardMaterial({
        color: chapter.carPrimaryColorOverride || '#dc2626',
        roughness: 0.35,
        metalness: 0.25,
      })
    );
    spareWing.position.set(-16.5, 0.95, 2.2);
    garageProps.add(wingRack, spareWing);

    const stackTireGeo = new THREE.TorusGeometry(0.3, 0.13, 8, 16).rotateX(Math.PI / 2);
    const stackTireMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.88 });
    for (let t = 0; t < 4; t++) {
      const tireMesh = new THREE.Mesh(stackTireGeo, stackTireMat);
      tireMesh.position.set(-15.5, 0.14 + t * 0.22, -4.4);
      garageProps.add(tireMesh);
    }

    // Vintage Pit Board at pit wall edge
    const pitBoardTex = createZoneSignTexture(
      `P1 · ${chapter.year} · BOX`,
      chapter.carPrimaryColorOverride || '#facc15'
    );
    pitBoardTex.anisotropy = anisotropy;
    const pitBoard = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.85, 1.25),
      new THREE.MeshStandardMaterial({ map: pitBoardTex, roughness: 0.55 })
    );
    pitBoard.position.set(-8.6, 1.72, 1.6);
    garageProps.add(pitBoard);

    root.add(garageProps);
  }

  // Race Control Observation Tower at Pit Exit (-X, z = -38) — vintage 70s-90s concrete & amber glass
  const towerFacadeTex = createModernFacadeTexture('#475569', '#334155', '#f59e0b', isRain || isSunset || isNight);
  towerFacadeTex.anisotropy = anisotropy;
  const ctrlShaft = new THREE.Mesh(
    new THREE.BoxGeometry(6.0, 14, 6.0),
    new THREE.MeshStandardMaterial({ map: towerFacadeTex, roughness: 0.72, metalness: 0.08 })
  );
  ctrlShaft.position.set(-22.5, 7, -38);
  ctrlShaft.castShadow = enableShadows;
  const ctrlDeck = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 2.8, 7.2),
    new THREE.MeshStandardMaterial({
      color: '#475569',
      roughness: 0.24,
      metalness: 0.55,
      emissive: '#f59e0b',
      emissiveIntensity: isRain || isSunset || isNight ? 0.24 : 0.06,
    })
  );
  ctrlDeck.position.set(-22.5, 13.8, -38);
  root.add(ctrlShaft, ctrlDeck);

  // Tiered Covered Grandstands on +X side (two stands along main straight)
  const standAccent =
    themeId === 'interlagos' || themeId === 'imola'
      ? '#16a34a'
      : themeId === 'suzuka' || themeId === 'monza'
      ? '#dc2626'
      : '#2563eb';
  const standCanopy =
    themeId === 'interlagos' || themeId === 'imola'
      ? '#16a34a'
      : themeId === 'monaco'
      ? '#e2e8f0'
      : '#dc2626';

  addDetailedGrandstand({
    root,
    position: new THREE.Vector3(15.6, 0.02, 4),
    rotationY: 0,
    length: 34,
    seatColor: standAccent,
    canopyColor: standCanopy,
    anisotropy,
    enableShadows,
    isNight: isNight || isRain || isSunset,
    crowdCount: Math.round(54 * ratio),
  });
  addDetailedGrandstand({
    root,
    position: new THREE.Vector3(15.6, 0.02, -38),
    rotationY: 0,
    length: 30,
    seatColor: standAccent,
    canopyColor: standCanopy,
    anisotropy,
    enableShadows,
    isNight: isNight || isRain || isSunset,
    crowdCount: Math.round(42 * ratio),
  });

  // Circuit-specific Architectural Landmarks in the background
  if (isUrbanHarbor) {
    // Riviera / Marina City Buildings flanking hillside & background
    const urbanTex = createModernFacadeTexture('#f3e5cc', '#1e3a5f', '#facc15', isNight || isRain);
    urbanTex.anisotropy = anisotropy;
    const urbanMat = new THREE.MeshStandardMaterial({ map: urbanTex, roughness: 0.5, metalness: 0.18 });
    const urbanInst = new THREE.InstancedMesh(new THREE.BoxGeometry(12, 22, 12), urbanMat, 18);
    for (let i = 0; i < 18; i++) {
      const bx = 28 + (i % 3) * 18;
      const bz = -72 + i * 9.5;
      const h = 0.65 + (i % 4) * 0.25;
      const by = stageTerrainHeight(bx, bz).y;
      _dummy.position.set(bx, by + 10 * h, bz);
      _dummy.scale.set(1, h, 0.9 + (i % 2) * 0.3);
      _dummy.rotation.set(0, 0.05 * (i % 3), 0);
      _dummy.updateMatrix();
      urbanInst.setMatrixAt(i, _dummy.matrix);
    }
    urbanInst.instanceMatrix.needsUpdate = true;
    urbanInst.computeBoundingSphere();
    urbanInst.matrixAutoUpdate = false;
    root.add(urbanInst);

    if (themeId === 'monaco') {
      const waterNormal = createWaterNormalTexture(256);
      waterNormal.anisotropy = anisotropy;
      const harborWater = new THREE.Mesh(
        new THREE.PlaneGeometry(180, 320).rotateX(-Math.PI / 2),
        new THREE.MeshStandardMaterial({
          color: '#0369a1',
          normalMap: waterNormal,
          normalScale: new THREE.Vector2(0.45, 0.45),
          roughness: 0.08,
          metalness: 0.78,
        })
      );
      harborWater.position.set(-130, -1.8, 0);
      root.add(harborWater);
    }
  } else if (themeId === 'silverstone') {
    // Distant horizon wind turbines
    const turbInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.4, 0.75, 36, 8),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35 }),
      4
    );
    for (let w = 0; w < 4; w++) {
      const wx = 85 + w * 24;
      const wz = -95 + w * 28;
      _dummy.position.set(wx, stageTerrainHeight(wx, wz).y + 18, wz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      turbInst.setMatrixAt(w, _dummy.matrix);
    }
    turbInst.instanceMatrix.needsUpdate = true;
    turbInst.computeBoundingSphere();
    turbInst.matrixAutoUpdate = false;
    root.add(turbInst);
  } else if (themeId === 'suzuka') {
    // Iconic Suzuka Horizon Ferris Wheel grounded on steel A-frame supports + spokes + gondolas
    const fwX = 78;
    const fwZ = -85;
    const fwBaseY = stageTerrainHeight(fwX, fwZ).y;
    const fwRadius = 24;
    const fwCenterY = fwBaseY + fwRadius + 5.5;
    const fwGroup = new THREE.Group();
    fwGroup.position.set(fwX, fwBaseY, fwZ);
    fwGroup.rotation.y = -0.5;

    const steelMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      metalness: 0.78,
      roughness: 0.28,
    });
    const wheel = new THREE.Mesh(
      new THREE.TorusGeometry(fwRadius, 0.75, 10, 32),
      new THREE.MeshStandardMaterial({
        color: '#f8fafc',
        emissive: '#f472b6',
        emissiveIntensity: 0.45,
        roughness: 0.28,
      })
    );
    wheel.position.y = fwRadius + 5.5;
    fwGroup.add(wheel);

    // Steel A-frame legs anchored firmly into terrain
    const legLen = Math.hypot(12.5, fwRadius + 5.5);
    const legTilt = Math.atan2(12.5, fwRadius + 5.5);
    for (const sideZ of [-2.4, 2.4]) {
      for (const sgn of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.72, legLen, 8), steelMat);
        leg.position.set(sgn * 6.2, (fwRadius + 5.5) * 0.5, sideZ);
        leg.rotation.z = sgn * legTilt;
        fwGroup.add(leg);
      }
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 5.2, 12).rotateX(Math.PI / 2), steelMat);
    hub.position.y = fwRadius + 5.5;
    fwGroup.add(hub);

    const spokeGeo = new THREE.CylinderGeometry(0.14, 0.14, fwRadius * 2, 6);
    for (let sp = 0; sp < 6; sp++) {
      const spoke = new THREE.Mesh(spokeGeo, steelMat);
      spoke.position.y = fwRadius + 5.5;
      spoke.rotation.z = (sp * Math.PI) / 6;
      fwGroup.add(spoke);
    }

    const podMat = new THREE.MeshStandardMaterial({
      color: '#f472b6',
      emissive: '#fbcfe8',
      emissiveIntensity: 0.22,
      roughness: 0.35,
    });
    const podInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.9, 2.2, 1.9), podMat, 12);
    for (let g = 0; g < 12; g++) {
      const ang = (g / 12) * Math.PI * 2;
      _dummy.position.set(Math.cos(ang) * fwRadius, fwCenterY - fwBaseY + Math.sin(ang) * fwRadius, 0);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      podInst.setMatrixAt(g, _dummy.matrix);
    }
    podInst.instanceMatrix.needsUpdate = true;
    podInst.computeBoundingSphere();
    podInst.matrixAutoUpdate = false;
    fwGroup.add(podInst);
    root.add(fwGroup);
  }

  // Pit wall team command canopy & telemetry stands (-X side, behind pitWall)
  const pitCanopy = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 0.18, 12),
    new THREE.MeshStandardMaterial({
      color: chapter.carPrimaryColorOverride || '#dc2626',
      roughness: 0.35,
      metalness: 0.3,
    })
  );
  pitCanopy.position.set(-10.1, 2.55, 2.0);
  pitCanopy.castShadow = enableShadows;
  root.add(pitCanopy);
  [-3.2, 2.0, 7.2].forEach((pz) => {
    const stanchion = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.1, 2.55, 6),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.75, roughness: 0.3 })
    );
    stanchion.position.set(-9.1, 1.28, pz);
    root.add(stanchion);
  });

  // Trackside distance marker boards (100m / 50m) along straight
  const markerTex100 = createZoneSignTexture('100m', '#f8fafc');
  const markerTex50 = createZoneSignTexture('50m', '#facc15');
  [
    { z: -48, tex: markerTex100 },
    { z: -26, tex: markerTex50 },
  ].forEach((mk) => {
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 1.15, 2.0),
      new THREE.MeshStandardMaterial({ map: mk.tex, roughness: 0.45 })
    );
    board.position.set(9.15, 1.05, mk.z);
    root.add(board);
  });

  // Stadium floodlight masts along straightaway
  addFloodlightMasts(root, [
    { x: -19, y: 0, z: -48, yaw: 1.4 },
    { x: -19, y: 0, z: 22, yaw: 1.4 },
    { x: 19, y: 0, z: -20, yaw: -1.4 },
    { x: 19, y: 0, z: 32, yaw: -1.4 },
  ]);

  // Populate trees, pines, shrubs, rocks, and grass tufts outside straightaway + pit buildings
  const cutsceneCanPlace = (x: number, z: number, r: number) => {
    if (Math.abs(x) < 11.5 + r) return false; // main road + curbs
    if (x < 0 && x > -28 - r && Math.abs(z) < 46 + r) return false; // pit lane + garages + control tower
    if (x > 0 && x < 23 + r && z > -56 && z < 26) return false; // grandstands
    if (themeId === 'monaco' && x < -40) return false; // harbor water
    return true;
  };
  populateInstancedFlora({
    root,
    themeId,
    heightFn: (x, z) => stageTerrainHeight(x, z).y,
    canPlaceFn: cutsceneCanPlace,
    areaRadius: 175,
    detail,
    enableShadows,
    anisotropy,
    seed: 198800 + chapter.chapterNumber * 97,
  });
  populateInstancedRocksAndVerges({
    root,
    themeId,
    heightFn: (x, z) => stageTerrainHeight(x, z).y,
    canPlaceFn: cutsceneCanPlace,
    areaRadius: 168,
    detail,
    enableShadows,
    seed: 198899 + chapter.chapterNumber * 97,
  });

  // Waving Brazilian flags lining the straight
  const flagTex = createBrazilianFlagTexture();
  flagTex.anisotropy = anisotropy;
  const flagMat = new THREE.MeshStandardMaterial({
    map: flagTex,
    side: THREE.DoubleSide,
    roughness: 0.5,
  });
  for (let i = -2; i <= 2; i++) {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 5.2, 6),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.7 })
    );
    pole.position.set(10.8, 2.6, i * 6.2 + 2);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.3), flagMat);
    flag.position.set(10.8, 4.4, i * 6.2 + 3.05);
    flag.rotation.y = Math.PI * 0.5;
    root.add(pole, flag);
    flags.push(flag);
  }
  } // end non-kart F1 stage infrastructure

  // Hero Car & Primary Rival Car
  const heroCharDef = resolveCharacterDef(chapter.carId);
  const heroCustom: CarCustomization = {
    ...customization,
    primaryColor: chapter.carPrimaryColorOverride || heroCharDef.color,
    secondaryColor: chapter.carSecondaryColorOverride || heroCharDef.secondaryColor,
    carNumber: chapter.carNumberOverride || heroCharDef.carNumber,
    sponsorText: undefined,
  };
  const chapterHeroLivery = resolveTeamLivery(heroCharDef, heroCustom);
  const initSurfaceY = kartInfra ? kartInfra.roadY : 0.08;
  const heroCar: CarMeshComponents = buildCar3D(heroCharDef, heroCustom, undefined, {
    isPlayerCar: true,
    carIndex: 0,
  });
  if (kartInfra) {
    heroCar.root.position.set(1.2, initSurfaceY, 21.1);
    heroCar.root.rotation.y = Math.PI * 0.5;
  } else {
    heroCar.root.position.set(0, 0.08, 0);
  }
  root.add(heroCar.root);

  const chapterRivals = buildStoryChapterRivals(chapter, 8);
  const rivalDef = chapterRivals[0] || {
    ...SENNA_KART_DEF,
    id: 'rival_kart_story',
    color: '#ef4444',
    secondaryColor: '#f8fafc',
    helmetColor: '#38bdf8',
    helmetStripes: false,
    carNumber: '19',
  };
  const chapterRivalLivery = resolveTeamLivery(rivalDef);

  const rivalCar: CarMeshComponents = buildCar3D(rivalDef, undefined, undefined, {
    isPlayerCar: false,
    carIndex: 5,
  });
  if (kartInfra) {
    rivalCar.root.position.set(-4.5, initSurfaceY, 23.2);
    rivalCar.root.rotation.y = Math.PI * 0.5;
  } else {
    rivalCar.root.position.set(3.2, 0.08, 2.8);
  }
  root.add(rivalCar.root);

  // 3D Animated Senna + Chief Engineer/Rival + Podium Stage
  const chapterEraYear = parseInt(chapter.year, 10) || 1988;
  const sennaRig: WalkableCharacterRig = buildWalkingCharacter3D({
    suitColor: heroCharDef.suitColor || heroCustom.primaryColor,
    secondaryColor: heroCustom.secondaryColor,
    isSenna: true,
    carNumber: heroCustom.carNumber,
    visorOpen: true,
    eraYear: chapterEraYear,
    characterRole: 'driver',
    animState: 'idle',
    isHeroPilot: true,
    teamLivery: chapterHeroLivery,
    seed: 601,
  });
  if (kartInfra) {
    sennaRig.root.position.set(-1.3, initSurfaceY, 22.8);
    sennaRig.root.rotation.y = 0.85;
  } else {
    sennaRig.root.position.set(-2.2, 0.06, 0.8);
    sennaRig.root.rotation.y = 0.65;
  }
  root.add(sennaRig.root);

  const npcData = chapter.npcs[0];
  const partnerIsRival = npcData?.id === 'npc_rival' || Boolean(npcData?.helmetColor);
  const partnerRig: WalkableCharacterRig = buildWalkingCharacter3D({
    suitColor: npcData?.shirtColor || '#e2e8f0',
    secondaryColor: chapter.carSecondaryColorOverride || '#1e293b',
    isSenna: false,
    helmetColor: npcData?.helmetColor,
    helmetOff: !npcData?.helmetColor,
    visorOpen: true,
    hairStyle: 'swept',
    hairColor: '#4b382d',
    eraYear: chapterEraYear,
    carNumber: partnerIsRival ? rivalDef.carNumber : ' ',
    characterRole: npcData?.helmetColor ? 'driver' : 'engineer',
    animState: 'talk',
    randomInitialYaw: true,
    teamLivery: partnerIsRival ? chapterRivalLivery : chapterHeroLivery,
    seed: 602,
    isHeroPilot: true,
    isBackgroundStatic: options?.animateBackgroundCharacters === false,
  });
  if (kartInfra) {
    partnerRig.root.position.set(-2.5, initSurfaceY, 23.6);
    partnerRig.root.rotation.y = 2.45;
  } else {
    partnerRig.root.position.set(-3.4, 0.06, 2.0);
    partnerRig.root.rotation.y = 2.4;
  }
  root.add(partnerRig.root);

  const podiumStage = new THREE.Group();
  podiumStage.position.set(-4.6, 0.05, -3.5);
  const p1Step = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 1.0, 1.75),
    new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.34, metalness: 0.48 })
  );
  p1Step.position.y = 0.5;
  p1Step.castShadow = enableShadows;
  const p2Step = new THREE.Mesh(
    new THREE.BoxGeometry(1.45, 0.68, 1.45),
    new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.42, metalness: 0.36 })
  );
  p2Step.position.set(-1.62, 0.34, 0.15);
  p2Step.castShadow = enableShadows;
  const p3Step = new THREE.Mesh(
    new THREE.BoxGeometry(1.45, 0.46, 1.45),
    new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.48, metalness: 0.32 })
  );
  p3Step.position.set(1.62, 0.23, 0.15);
  p3Step.castShadow = enableShadows;

  const backdropTex = createZoneSignTexture(
    `GRANDE PRÊMIO · ${chapter.year} · PÓDIO`,
    '#facc15'
  );
  backdropTex.anisotropy = anisotropy;
  const podiumBackdrop = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 2.3, 0.22),
    new THREE.MeshStandardMaterial({ map: backdropTex, roughness: 0.52 })
  );
  podiumBackdrop.position.set(0, 2.05, -1.05);
  podiumBackdrop.castShadow = enableShadows;

  const trophyCup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.14, 0.62, 14),
    new THREE.MeshStandardMaterial({ color: '#fde047', metalness: 0.92, roughness: 0.12 })
  );
  trophyCup.position.set(0.55, 1.31, 0.35);

  const champagneBottle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.08, 0.38, 10),
    new THREE.MeshStandardMaterial({ color: '#14532d', roughness: 0.22, metalness: 0.18 })
  );
  champagneBottle.position.set(-0.55, 1.19, 0.42);
  podiumStage.add(p1Step, p2Step, p3Step, podiumBackdrop, trophyCup, champagneBottle);

  // Press camera tripod facing podium + dramatic spotlight (only on >= medium detail)
  if (detail !== 'very_low') {
    const tripodPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.05, 1.25, 6),
      new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.72, roughness: 0.35 })
    );
    tripodPole.position.set(1.85, 0.62, 2.6);
    const cameraBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.2, 0.36),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.42, metalness: 0.4 })
    );
    cameraBody.position.set(1.85, 1.32, 2.6);
    cameraBody.rotation.y = 0.55;
    podiumStage.add(tripodPole, cameraBody);
  }

  if (detail !== 'low' && detail !== 'very_low') {
    const podiumSpot = new THREE.SpotLight('#fde68a', 18, 22, Math.PI / 4, 0.55, 1.5);
    podiumSpot.position.set(0.4, 5.4, 3.4);
    podiumSpot.target.position.set(0, 1.1, 0);
    podiumStage.add(podiumSpot, podiumSpot.target);

    const heroAccentLight = new THREE.PointLight('#fed7aa', 9, 18, 1.6);
    heroAccentLight.position.set(isKartChapter ? 0 : -2.5, 3.2, isKartChapter ? 23.5 : 2.8);
    root.add(heroAccentLight);
  }
  root.add(podiumStage);

  // Rain particles when weather is rain
  let rainGeo: THREE.BufferGeometry | null = null;
  if (isRain) {
    const rainCount = Math.round(360 * ratio);
    const arr = new Float32Array(rainCount * 3);
    const spanX = isKartChapter ? 84 : 44;
    const spanZ = isKartChapter ? 66 : 60;
    for (let i = 0; i < rainCount; i++) {
      arr[i * 3] = (Math.random() - 0.5) * spanX;
      arr[i * 3 + 1] = Math.random() * 18;
      arr[i * 3 + 2] = (Math.random() - 0.5) * spanZ;
    }
    rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const pts = new THREE.Points(
      rainGeo,
      new THREE.PointsMaterial({
        map: getSharedRainDropPointTexture(),
        color: '#bae6fd',
        size: 0.32,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
      })
    );
    root.add(pts);
  }

  scene.add(root);

  const surfaceY = kartInfra ? kartInfra.roadY : 0.08;
  const currentLook = new THREE.Vector3(0, 0.8, kartInfra ? 22 : 0);
  let lastBeatId: string | null = null;
  let beatElapsed = 0;
  let simClock = 0;
  let rollZ = 0;
  let kartSplineT = 0.05;
  const _kHeroPos = new THREE.Vector3();
  const _kRivalPos = new THREE.Vector3();
  const _kRivalRight = new THREE.Vector3();

  const update = (
    elapsedSec: number,
    dt: number,
    camera: THREE.PerspectiveCamera,
    beat: StoryCutsceneBeat | undefined
  ) => {
    skyDome.update(elapsedSec, camera.position);
    const cue: StoryCutsceneCameraCue =
      beat?.cameraCue || (phase === 'conclusion' ? 'podium_salute' : 'hero_close');
    const beatId = beat?.id || cue;

    if (beatId !== lastBeatId) {
      lastBeatId = beatId;
      beatElapsed = 0;
      rollZ = -18;
      kartSplineT = 0.04;
    }
    beatElapsed += dt;

    // Dramatic slow-motion on key moments (start launch, overtake apex, victory celebration)
    const isSlowMoMoment =
      Boolean(beat?.slowMo) ||
      cue === 'victory_lap' ||
      (cue === 'rival_faceoff' && beatElapsed >= 1.1 && beatElapsed <= 4.6) ||
      (cue === 'grid_sweep' && beatElapsed <= 2.4) ||
      (cue === 'podium_salute' && beatElapsed <= 2.2);
    const slowScale =
      cue === 'rival_faceoff'
        ? isSlowMoMoment
          ? 0.36
          : 0.9
        : cue === 'victory_lap'
        ? 0.46
        : cue === 'grid_sweep' && isSlowMoMoment
        ? 0.42
        : cue === 'podium_salute' && isSlowMoMoment
        ? 0.55
        : 1.0;
    const simDt = dt * slowScale;
    simClock += simDt;

    flags.forEach((fl, idx) => {
      fl.rotation.z = Math.sin(simClock * 4.2 + idx * 0.7) * 0.18;
    });
    trophyCup.rotation.y = simClock * 1.4;

    if (rainGeo) {
      const posAttr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        let ry = posAttr.getY(i) - simDt * 24;
        if (ry < 0.2) ry = 18;
        posAttr.setY(i, ry);
      }
      posAttr.needsUpdate = true;
    }

    const isTrackMoving =
      cue === 'low_tracking' || cue === 'rival_faceoff' || cue === 'victory_lap';

    if (kartInfra) {
      const { kartCurve, halfW } = kartInfra;
      const maxLane = halfW - 1.3;

      if (isTrackMoving) {
        const speedNorm = cue === 'victory_lap' ? 0.068 : 0.092;
        kartSplineT = (kartSplineT + simDt * speedNorm) % 1;
        const p = kartCurve.getPointAt(kartSplineT);
        const tan = kartCurve.getTangentAt(kartSplineT).normalize();
        _rightVec.crossVectors(tan, _worldUp).normalize();

        const heroLat = THREE.MathUtils.clamp(
          cue === 'rival_faceoff'
            ? -1.2 + THREE.MathUtils.smoothstep(beatElapsed, 0.8, 3.8) * 2.25
            : Math.sin(simClock * 1.1) * 0.65,
          -maxLane,
          maxLane
        );
        _kHeroPos.copy(p).addScaledVector(_rightVec, heroLat);
        _kHeroPos.y = surfaceY;
        heroCar.root.position.copy(_kHeroPos);
        _lookPt.copy(_kHeroPos).add(tan);
        heroCar.root.lookAt(_lookPt);

        const lookAheadT = (kartSplineT + 0.03) % 1;
        const lookTan = kartCurve.getTangentAt(lookAheadT).normalize();
        const steerHint = THREE.MathUtils.clamp(
          tan.x * lookTan.z - tan.z * lookTan.x,
          -0.45,
          0.45
        ) * 2.2;
        updateCarVisuals(
          heroCar,
          steerHint,
          cue === 'victory_lap' ? 28 : 40,
          false,
          simDt,
          {
            driverMode: cue === 'victory_lap' ? 'celebrating' : 'race',
            animProgress: 1,
          }
        );

        rivalCar.root.visible = cue !== 'victory_lap';
        const passDeltaT =
          cue === 'rival_faceoff'
            ? 0.014 - THREE.MathUtils.smoothstep(beatElapsed, 0.9, 4.4) * 0.036
            : -0.034;
        const rT = (kartSplineT + passDeltaT + 1) % 1;
        const rp = kartCurve.getPointAt(rT);
        const rtan = kartCurve.getTangentAt(rT).normalize();
        _kRivalRight.crossVectors(rtan, _worldUp).normalize();
        const rivalLat = THREE.MathUtils.clamp(
          cue === 'rival_faceoff' ? -1.45 : 1.35,
          -maxLane,
          maxLane
        );
        _kRivalPos.copy(rp).addScaledVector(_kRivalRight, rivalLat);
        _kRivalPos.y = surfaceY;
        rivalCar.root.position.copy(_kRivalPos);
        _lookPt.copy(_kRivalPos).add(rtan);
        rivalCar.root.lookAt(_lookPt);
        updateCarVisuals(rivalCar, steerHint * 0.75, 38, false, simDt, {
          driverMode: 'race',
          animProgress: 1,
        });

        sennaRig.root.visible = false;
        partnerRig.root.visible = false;
        podiumStage.visible = false;

        if (cue === 'low_tracking') {
          const camLat = THREE.MathUtils.clamp(heroLat + Math.sin(beatElapsed * 0.55) * 0.9, -2.9, 2.9);
          _camGoal
            .copy(p)
            .addScaledVector(tan, -4.3)
            .addScaledVector(_rightVec, camLat)
            .add(_tanVec.set(0, 1.08, 0));
          _lookGoal.copy(_kHeroPos).addScaledVector(tan, 1.4).add(_tanVec.set(0, 0.56, 0));
          camera.fov = THREE.MathUtils.damp(camera.fov, 50, 5, dt);
        } else if (cue === 'rival_faceoff') {
          const camLat = THREE.MathUtils.clamp(1.2 + Math.sin(beatElapsed * 0.35) * 0.9, -2.9, 2.9);
          _camGoal
            .copy(p)
            .addScaledVector(tan, 4.5)
            .addScaledVector(_rightVec, camLat)
            .add(_tanVec.set(0, 1.32, 0));
          _lookGoal.copy(_kHeroPos).lerp(_kRivalPos, 0.35).add(_tanVec.set(0, 0.55, 0));
          camera.fov = THREE.MathUtils.damp(camera.fov, isSlowMoMoment ? 42 : 48, 5, dt);
        } else {
          // victory_lap over asphalt
          const camLat = THREE.MathUtils.clamp(Math.sin(beatElapsed * 0.45) * 2.1, -3.0, 3.0);
          _camGoal
            .copy(p)
            .addScaledVector(tan, 3.8)
            .addScaledVector(_rightVec, camLat)
            .add(_tanVec.set(0, 1.48, 0));
          _lookGoal.copy(_kHeroPos).add(_tanVec.set(0, 0.72, 0));
          camera.fov = THREE.MathUtils.damp(camera.fov, 44, 5, dt);
        }
      } else if (cue === 'podium_salute') {
        heroCar.root.position.set(1.8, surfaceY, 21.6);
        heroCar.root.rotation.y = Math.PI * 0.42;
        updateCarVisuals(heroCar, 0.2, 0, false, simDt, {
          driverMode: 'race',
          animProgress: 1,
        });
        rivalCar.root.visible = false;
        podiumStage.visible = true;
        podiumStage.position.set(-3.5, surfaceY - 0.02, 14.8);
        podiumStage.rotation.y = 0;

        sennaRig.root.visible = true;
        sennaRig.root.position.set(-3.5, surfaceY + 0.98, 14.8);
        sennaRig.root.rotation.y = 0.25;
        if (sennaRig.root.userData?.isGlbPilot) {
          sennaRig.armL.rotation.x = THREE.MathUtils.damp(sennaRig.armL.rotation.x, 0, 10, dt);
          sennaRig.armR.rotation.x = THREE.MathUtils.damp(sennaRig.armR.rotation.x, 0, 10, dt);
          sennaRig.headGroup.rotation.y = THREE.MathUtils.damp(sennaRig.headGroup.rotation.y, 0, 10, dt);
          animateGlbPilotRig(sennaRig.root, elapsedSec, {
            dt: simDt,
            state: 'cheer',
            controlArms: true,
            controlHead: true,
            controlLegs: true,
          });
        } else {
          animateProceduralCharacterLocomotion(sennaRig, elapsedSec, simDt, {
            state: 'cheer',
            isSpeaking: true,
            phaseOffset: 0.7,
          });
        }
        animateCharacterFaceAndGesture(sennaRig, elapsedSec, true, 0.7);
        partnerRig.root.visible = false;

        // Camera positioned right over the dark asphalt straightaway looking across kart & podium
        const drift = Math.sin(simClock * 0.36) * 1.4;
        _camGoal.set(-0.8 + drift, 2.18, 24.8);
        _lookGoal.set(-2.6, 1.45, 16.2);
        camera.fov = THREE.MathUtils.damp(camera.fov, 43, 5, dt);
      } else if (cue === 'face_closeup') {
        heroCar.root.position.set(0.6, surfaceY, 21.3);
        heroCar.root.rotation.y = Math.PI * 0.5;
        updateCarVisuals(heroCar, -0.15, 0, false, simDt, {
          driverMode: 'race',
          animProgress: 1,
        });
        rivalCar.root.visible = false;
        podiumStage.visible = false;

        sennaRig.root.visible = true;
        sennaRig.root.position.set(-1.6, surfaceY, 22.8);
        sennaRig.root.rotation.y = 0.35;
        if (sennaRig.root.userData?.isGlbPilot) {
          sennaRig.armL.rotation.x = THREE.MathUtils.damp(sennaRig.armL.rotation.x, 0, 10, dt);
          sennaRig.armR.rotation.x = THREE.MathUtils.damp(sennaRig.armR.rotation.x, 0, 10, dt);
          sennaRig.headGroup.rotation.x = THREE.MathUtils.damp(sennaRig.headGroup.rotation.x, 0, 10, dt);
          sennaRig.headGroup.rotation.y = THREE.MathUtils.damp(sennaRig.headGroup.rotation.y, 0, 10, dt);
          animateGlbPilotRig(sennaRig.root, elapsedSec, {
            dt: simDt,
            state: 'talk',
            controlArms: true,
            controlHead: true,
          });
        } else {
          animateProceduralCharacterLocomotion(sennaRig, elapsedSec, simDt, {
            state: 'talk',
            isSpeaking: true,
            phaseOffset: 0.4,
          });
        }
        animateCharacterFaceAndGesture(sennaRig, elapsedSec, true, 0.4);
        partnerRig.root.visible = false;

        // Close-up camera over the dark asphalt straightaway
        const pushIn = THREE.MathUtils.clamp(beatElapsed * 0.06, 0, 0.32);
        const swayX = Math.sin(beatElapsed * 0.45) * 0.22;
        _camGoal.set(
          sennaRig.root.position.x + 0.42 + swayX,
          1.58,
          sennaRig.root.position.z + 1.48 - pushIn
        );
        _lookGoal.set(
          sennaRig.root.position.x,
          1.52,
          sennaRig.root.position.z + 0.05
        );
        camera.fov = THREE.MathUtils.damp(camera.fov, 35, 5, dt);
      } else {
        // paddock_talk, hero_close, grid_sweep on kartódromo asphalt straightaway
        heroCar.root.position.set(1.2, surfaceY, 21.1);
        heroCar.root.rotation.y = Math.PI * 0.5;
        updateCarVisuals(heroCar, -0.18, 0, false, simDt, {
          driverMode: 'race',
          animProgress: 1,
        });

        rivalCar.root.visible = cue === 'grid_sweep';
        rivalCar.root.position.set(-4.5, surfaceY, 23.2);
        rivalCar.root.rotation.y = Math.PI * 0.5;

        podiumStage.visible = false;
        sennaRig.root.visible = true;
        sennaRig.root.position.set(-1.3, surfaceY, 22.8);
        sennaRig.root.rotation.y = 0.85;
        if (sennaRig.root.userData?.isGlbPilot) {
          sennaRig.armL.rotation.x = THREE.MathUtils.damp(sennaRig.armL.rotation.x, 0, 10, dt);
          sennaRig.armR.rotation.x = THREE.MathUtils.damp(sennaRig.armR.rotation.x, 0, 10, dt);
          sennaRig.headGroup.rotation.y = THREE.MathUtils.damp(sennaRig.headGroup.rotation.y, 0, 10, dt);
          animateGlbPilotRig(sennaRig.root, elapsedSec, {
            dt: simDt,
            state: cue === 'paddock_talk' ? 'talk' : 'idle',
            controlArms: true,
            controlHead: true,
          });
        } else {
          animateProceduralCharacterLocomotion(sennaRig, elapsedSec, simDt, {
            state: cue === 'paddock_talk' ? 'talk' : 'idle',
            isSpeaking: cue === 'paddock_talk',
            phaseOffset: 0.4,
          });
        }
        animateCharacterFaceAndGesture(sennaRig, elapsedSec, cue === 'paddock_talk', 0.4);

        partnerRig.root.visible = true;
        partnerRig.root.position.set(-2.5, surfaceY, 23.6);
        partnerRig.root.rotation.y = 2.45;
        if (partnerRig.root.userData?.isGlbPilot) {
          partnerRig.armL.rotation.x = THREE.MathUtils.damp(partnerRig.armL.rotation.x, 0, 10, dt);
          partnerRig.armR.rotation.x = THREE.MathUtils.damp(partnerRig.armR.rotation.x, 0, 10, dt);
          partnerRig.headGroup.rotation.y = THREE.MathUtils.damp(partnerRig.headGroup.rotation.y, 0, 10, dt);
          animateGlbPilotRig(partnerRig.root, elapsedSec, {
            dt: simDt,
            state: cue === 'paddock_talk' ? 'talk' : 'idle',
            controlArms: true,
            controlHead: true,
          });
        } else {
          animateProceduralCharacterLocomotion(partnerRig, elapsedSec, simDt, {
            state: cue === 'paddock_talk' ? 'talk' : 'idle',
            isSpeaking: cue === 'paddock_talk',
            phaseOffset: 1.9,
          });
        }
        animateCharacterFaceAndGesture(partnerRig, elapsedSec, cue === 'paddock_talk', 1.9);

        if (cue === 'paddock_talk') {
          const dollyX = Math.sin(beatElapsed * 0.38) * 0.95;
          _camGoal.set(0.1 + dollyX, 1.56, 25.4);
          _lookGoal.set(-1.6, 1.24, 22.6);
          camera.fov = THREE.MathUtils.damp(camera.fov, 41, 5, dt);
        } else if (cue === 'grid_sweep') {
          const sweep = Math.sin(beatElapsed * 0.42) * 3.2;
          _camGoal.set(5.2 - beatElapsed * 0.25, 2.05, 22.0 + sweep * 0.65);
          _lookGoal.set(-1.8, 0.78, 22.0);
          camera.fov = THREE.MathUtils.damp(camera.fov, 46, 5, dt);
        } else {
          const orbit = simClock * 0.34;
          _camGoal.set(
            heroCar.root.position.x + Math.cos(orbit) * 3.6,
            1.45 + Math.sin(orbit * 0.7) * 0.2,
            heroCar.root.position.z + Math.sin(orbit) * 3.2
          );
          _lookGoal.set(heroCar.root.position.x, 0.68, heroCar.root.position.z);
          camera.fov = THREE.MathUtils.damp(camera.fov, 43, 5, dt);
        }
      }
    } else {
      if (isTrackMoving) {
        const speedScale = cue === 'victory_lap' ? 12 : 17;
        rollZ = ((rollZ + simDt * speedScale + 38) % 76) - 38;
        const latOffset =
          cue === 'rival_faceoff'
            ? THREE.MathUtils.smoothstep(beatElapsed, 0.8, 3.8) * 0.85 - 0.55
            : Math.sin(simClock * 1.2) * 0.25;
        heroCar.root.position.set(latOffset, 0.08, rollZ);
        heroCar.root.rotation.y = cue === 'rival_faceoff' ? 0.03 : 0;
        updateCarVisuals(
          heroCar,
          Math.sin(simClock * 1.2) * 0.08,
          cue === 'victory_lap' ? 28 : 42,
          false,
          simDt,
          {
            driverMode: cue === 'victory_lap' ? 'celebrating' : 'race',
            animProgress: 1,
          }
        );

        rivalCar.root.visible = cue !== 'victory_lap';
        // Rival starts slightly ahead on rival_faceoff, then Senna overtakes smoothly
        const passDelta =
          cue === 'rival_faceoff'
            ? 2.8 - THREE.MathUtils.smoothstep(beatElapsed, 0.9, 4.4) * 6.2
            : -5.5;
        rivalCar.root.position.set(2.55, 0.08, rollZ + passDelta);
        rivalCar.root.rotation.y = 0;
        updateCarVisuals(rivalCar, 0, 40, false, simDt, {
          driverMode: 'race',
          animProgress: 1,
        });

        sennaRig.root.visible = false;
        partnerRig.root.visible = false;
        podiumStage.visible = false;
      } else if (cue === 'podium_salute') {
        heroCar.root.position.set(1.8, 0.08, -1.2);
        heroCar.root.rotation.y = 0.45;
        updateCarVisuals(heroCar, 0.2, 0, false, simDt, {
          driverMode: 'race',
          animProgress: 1,
        });
        rivalCar.root.visible = false;
        podiumStage.visible = true;

        sennaRig.root.visible = true;
        sennaRig.root.position.set(-4.6, 1.05, -3.5);
        sennaRig.root.rotation.y = 0.45;
        if (sennaRig.root.userData?.isGlbPilot) {
          sennaRig.armL.rotation.x = THREE.MathUtils.damp(sennaRig.armL.rotation.x, 0, 10, dt);
          sennaRig.armR.rotation.x = THREE.MathUtils.damp(sennaRig.armR.rotation.x, 0, 10, dt);
          sennaRig.headGroup.rotation.y = THREE.MathUtils.damp(sennaRig.headGroup.rotation.y, 0, 10, dt);
          animateGlbPilotRig(sennaRig.root, elapsedSec, {
            dt: simDt,
            state: 'cheer',
            controlArms: true,
            controlHead: true,
            controlLegs: true,
          });
        } else {
          animateProceduralCharacterLocomotion(sennaRig, elapsedSec, simDt, {
            state: 'cheer',
            isSpeaking: true,
            phaseOffset: 0.7,
          });
        }
        animateCharacterFaceAndGesture(sennaRig, elapsedSec, true, 0.7);
        partnerRig.root.visible = false;
      } else if (cue === 'face_closeup') {
        heroCar.root.position.set(0.7, 0.08, -0.6);
        heroCar.root.rotation.y = 0.4;
        updateCarVisuals(heroCar, -0.15, 0, false, simDt, {
          driverMode: 'race',
          animProgress: 1,
        });
        rivalCar.root.visible = false;
        podiumStage.visible = false;

        sennaRig.root.visible = true;
        sennaRig.root.position.set(-2.1, 0.06, 1.2);
        sennaRig.root.rotation.y = 0.35;
        if (sennaRig.root.userData?.isGlbPilot) {
          sennaRig.armL.rotation.x = THREE.MathUtils.damp(sennaRig.armL.rotation.x, 0, 10, dt);
          sennaRig.armR.rotation.x = THREE.MathUtils.damp(sennaRig.armR.rotation.x, 0, 10, dt);
          sennaRig.headGroup.rotation.x = THREE.MathUtils.damp(sennaRig.headGroup.rotation.x, 0, 10, dt);
          sennaRig.headGroup.rotation.y = THREE.MathUtils.damp(sennaRig.headGroup.rotation.y, 0, 10, dt);
          animateGlbPilotRig(sennaRig.root, elapsedSec, {
            dt: simDt,
            state: 'talk',
            controlArms: true,
            controlHead: true,
          });
        } else {
          animateProceduralCharacterLocomotion(sennaRig, elapsedSec, simDt, {
            state: 'talk',
            isSpeaking: true,
            phaseOffset: 0.4,
          });
        }
        animateCharacterFaceAndGesture(sennaRig, elapsedSec, true, 0.4);
        partnerRig.root.visible = false;
      } else {
        heroCar.root.position.set(0.4, 0.08, 0);
        heroCar.root.rotation.y = 0.35;
        updateCarVisuals(heroCar, -0.18, 0, false, simDt, {
          driverMode: 'race',
          animProgress: 1,
        });

        rivalCar.root.visible = cue === 'grid_sweep';
        rivalCar.root.position.set(-3.2, 0.08, -5.8);
        rivalCar.root.rotation.y = 0.35;

        podiumStage.visible = false;
        sennaRig.root.visible = true;
        sennaRig.root.position.set(-2.1, 0.06, 1.2);
        sennaRig.root.rotation.y = 0.85;
        if (sennaRig.root.userData?.isGlbPilot) {
          sennaRig.armL.rotation.x = THREE.MathUtils.damp(sennaRig.armL.rotation.x, 0, 10, dt);
          sennaRig.armR.rotation.x = THREE.MathUtils.damp(sennaRig.armR.rotation.x, 0, 10, dt);
          sennaRig.headGroup.rotation.y = THREE.MathUtils.damp(sennaRig.headGroup.rotation.y, 0, 10, dt);
          animateGlbPilotRig(sennaRig.root, elapsedSec, {
            dt: simDt,
            state: cue === 'paddock_talk' ? 'talk' : 'idle',
            controlArms: true,
            controlHead: true,
          });
        } else {
          animateProceduralCharacterLocomotion(sennaRig, elapsedSec, simDt, {
            state: cue === 'paddock_talk' ? 'talk' : 'idle',
            isSpeaking: cue === 'paddock_talk',
            phaseOffset: 0.4,
          });
        }
        animateCharacterFaceAndGesture(sennaRig, elapsedSec, cue === 'paddock_talk', 0.4);

        partnerRig.root.visible = true;
        partnerRig.root.position.set(-3.35, 0.06, 2.35);
        partnerRig.root.rotation.y = 2.45;
        if (partnerRig.root.userData?.isGlbPilot) {
          partnerRig.armL.rotation.x = THREE.MathUtils.damp(partnerRig.armL.rotation.x, 0, 10, dt);
          partnerRig.armR.rotation.x = THREE.MathUtils.damp(partnerRig.armR.rotation.x, 0, 10, dt);
          partnerRig.headGroup.rotation.y = THREE.MathUtils.damp(partnerRig.headGroup.rotation.y, 0, 10, dt);
          animateGlbPilotRig(partnerRig.root, elapsedSec, {
            dt: simDt,
            state: cue === 'paddock_talk' ? 'talk' : 'idle',
            controlArms: true,
            controlHead: true,
          });
        } else {
          animateProceduralCharacterLocomotion(partnerRig, elapsedSec, simDt, {
            state: cue === 'paddock_talk' ? 'talk' : 'idle',
            isSpeaking: cue === 'paddock_talk',
            phaseOffset: 1.9,
          });
        }
        animateCharacterFaceAndGesture(partnerRig, elapsedSec, cue === 'paddock_talk', 1.9);
      }

      if (cue === 'face_closeup') {
        // Intimate cinema close-up on Senna's face/visor with subtle dolly push-in
        const pushIn = THREE.MathUtils.clamp(beatElapsed * 0.06, 0, 0.32);
        const swayX = Math.sin(beatElapsed * 0.45) * 0.22;
        _camGoal.set(
          sennaRig.root.position.x + 0.42 + swayX,
          1.58,
          sennaRig.root.position.z + 1.38 - pushIn
        );
        _lookGoal.set(
          sennaRig.root.position.x,
          1.52,
          sennaRig.root.position.z + 0.05
        );
        camera.fov = THREE.MathUtils.damp(camera.fov, 34, 5, dt);
      } else if (cue === 'hero_close') {
        const orbit = simClock * 0.34;
        _camGoal.set(
          heroCar.root.position.x + Math.cos(orbit) * 4.4,
          1.48 + Math.sin(orbit * 0.7) * 0.22,
          heroCar.root.position.z + Math.sin(orbit) * 4.4
        );
        _lookGoal.set(heroCar.root.position.x, 0.68, heroCar.root.position.z);
        camera.fov = THREE.MathUtils.damp(camera.fov, 43, 5, dt);
      } else if (cue === 'paddock_talk') {
        // Smooth lateral travelling track across Senna and chief engineer/rival
        const dollyX = Math.sin(beatElapsed * 0.38) * 1.1;
        _camGoal.set(-0.7 + dollyX, 1.54, 4.55);
        _lookGoal.set(-2.55, 1.24, 1.65);
        camera.fov = THREE.MathUtils.damp(camera.fov, 40, 5, dt);
      } else if (cue === 'grid_sweep') {
        // Low crane travelling sweep along the starting grid
        const sweep = Math.sin(beatElapsed * 0.42) * 3.6;
        _camGoal.set(4.4 + sweep, 2.25 - THREE.MathUtils.clamp(beatElapsed * 0.08, 0, 0.4), 7.4 - beatElapsed * 0.25);
        _lookGoal.set(-0.6, 0.78, -1.6);
        camera.fov = THREE.MathUtils.damp(camera.fov, 46, 5, dt);
      } else if (cue === 'low_tracking') {
        const sideGlide = Math.sin(beatElapsed * 0.5) * 0.85;
        _camGoal.set(-3.3 + sideGlide, 0.98, heroCar.root.position.z + 4.5);
        _lookGoal.set(heroCar.root.position.x, 0.62, heroCar.root.position.z + 1.1);
        camera.fov = THREE.MathUtils.damp(camera.fov, 52, 5, dt);
      } else if (cue === 'rival_faceoff') {
        const orbitAngle = (beatElapsed - 2.0) * 0.16;
        _camGoal.set(
          4.3 + Math.sin(orbitAngle) * 1.4,
          1.32,
          heroCar.root.position.z + 4.9 - Math.cos(orbitAngle) * 0.6
        );
        _lookGoal.set(1.15, 0.68, heroCar.root.position.z + 0.9);
        camera.fov = THREE.MathUtils.damp(camera.fov, isSlowMoMoment ? 42 : 49, 5, dt);
      } else if (cue === 'victory_lap') {
        const arc = beatElapsed * 0.42;
        _camGoal.set(
          heroCar.root.position.x + Math.cos(arc) * 4.4,
          1.58,
          heroCar.root.position.z + Math.sin(arc) * 4.4 + 2.2
        );
        _lookGoal.set(heroCar.root.position.x, 0.85, heroCar.root.position.z + 0.4);
        camera.fov = THREE.MathUtils.damp(camera.fov, 44, 5, dt);
      } else {
        // podium_salute gentle arc around the 3-step podium & trophy
        const drift = Math.sin(simClock * 0.36) * 1.35;
        _camGoal.set(-2.3 + drift, 2.35, 2.1);
        _lookGoal.set(-4.1, 1.55, -3.2);
        camera.fov = THREE.MathUtils.damp(camera.fov, 42, 5, dt);
      }
    }

    camera.updateProjectionMatrix();
    dampVector3(camera.position, _camGoal, 6.0, dt);
    dampVector3(currentLook, _lookGoal, 7.0, dt);
    camera.lookAt(currentLook);
  };

  const dispose = () => {
    scene.remove(root);
    scene.background = prevBg;
    scene.fog = prevFog;
    if (ground) {
      ground.visible = true;
    }
    skyDome.dispose();
    disposeGroupTree(root);
  };

  return { skyDome, update, dispose };
}

const ZONE_CENTERS: Record<PaddockZoneId, THREE.Vector3> = {
  garagem: new THREE.Vector3(0, 0, -4.5),
  boxes: new THREE.Vector3(14, 0, -5.5),
  paddock: new THREE.Vector3(-13.5, 0, 9.5),
  briefing: new THREE.Vector3(13.5, 0, 11.5),
  podio: new THREE.Vector3(0, 0, 16.5),
};

/**
 * Walkable 3D Hub connecting 5 explorable environments between Story Mode races:
 * Garage, Pit Lane / Boxes, Paddock, Briefing Room, and Podium Stage —
 * surrounded by sculpted circuit hills, grandstands, trees, and active trackside backdrop.
 */
export function buildPaddockHubWorld(
  scene: THREE.Scene,
  chapter: StoryChapter,
  customization: CarCustomization,
  options?: StoryWorldBuildOptions
): PaddockHubWorld {
  const root = new THREE.Group();
  root.name = 'story_paddock_hub_world';

  const detail = options?.sceneryDetail ?? 'high';
  const enableShadows = options?.enableShadows ?? true;
  const anisotropy = options?.anisotropy ?? 8;
  const ratio = getDetailRatio(detail);
  const themeId = chapter.trackId || 'interlagos';
  const isRain = chapter.weather === 'rain';
  const isFog = chapter.weather === 'fog';

  const prevBg = scene.background;
  const prevFog = scene.fog;

  const skyDome = createAtmosphericSkyDome(themeId, chapter.weather);
  root.add(skyDome.mesh);
  scene.background = skyDome.horizonColor.clone();
  scene.fog = new THREE.FogExp2(skyDome.fogColor.getHex(), 0.0024 * (options?.fogDensityScale ?? 1));
  options?.onSkyReady?.(skyDome, chapter.weather, 38);

  const ground = scene.getObjectByName('world_ground') as THREE.Mesh | undefined;
  if (ground) {
    ground.visible = false;
  }

  const isKartHub = chapter.categoryTier === 'kart';
  let hubKartInfra: KartCircuitInfrastructure | null = null;

  if (isKartHub) {
    hubKartInfra = buildKartCircuitInfrastructure({
      root,
      detail,
      enableShadows,
      anisotropy,
      ratio,
      isRain,
      isFog,
      isNight: skyDome.isNight,
      bannerText: `${chapter.year} · ${chapter.title.toUpperCase()}`,
      shedSignText:
        chapter.chapterNumber === 1
          ? 'KARTÓDROMO INTERLAGOS · 1973'
          : 'MUNDIAL DE KART · CIK-FIA',
      seed: 197300 + chapter.chapterNumber * 97,
      zOffset: -48,
      grandstandPos: [2, 0.02, -39],
      grandstandRotY: Math.PI * 0.5,
      hideDefaultPitShed: true,
      hideDefaultApron: true,
      extraFlatSpots: [{ x: 0, z: 3, radius: 34 }],
    });
  } else {
    const paddockHeight = (x: number, z: number): { y: number; corridorBlend: number } => {
      const dx = Math.max(0, Math.abs(x) - 31);
      const dz = Math.max(0, Math.abs(z) - 29);
      const distOut = Math.hypot(dx, dz);
      const tOut = THREE.MathUtils.clamp(distOut / 28, 0, 1);
      const smoothOut = tOut * tOut * (3 - 2 * tOut);
      const farMix = THREE.MathUtils.clamp(distOut / 125, 0, 1);
      const noise =
        Math.sin(x * 0.025 + z * 0.02) * 7.5 +
        Math.cos(z * 0.03 - x * 0.022) * 4.5;
      const h = Math.max(-0.5, noise + 4.5 + farMix * 18);
      return {
        y: THREE.MathUtils.lerp(-0.08, h, smoothOut),
        corridorBlend: 1 - smoothOut,
      };
    };

    const terrainMesh = buildSculptedStageTerrain({
      themeId,
      halfExtent: 250,
      segs:
        detail === 'extreme'
          ? 86
          : detail === 'ultra'
          ? 72
          : detail === 'high'
          ? 62
          : detail === 'medium'
          ? 48
          : 34,
      anisotropy,
      heightFn: paddockHeight,
      hillAmp: 24,
    });
    root.add(terrainMesh);
    addMountainHorizonRing(root, themeId, 275, 360, 18);

    // Visible active race track ribbon & pit wall beyond z = -16
    const backdropRoad = new THREE.Mesh(
      new THREE.PlaneGeometry(240, 14).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({
        map: createAsphaltTileTexture(isRain, true),
        roughness: isRain ? 0.45 : 0.78,
      })
    );
    backdropRoad.position.set(0, 0.02, -23.5);
    backdropRoad.receiveShadow = true;
    root.add(backdropRoad);

    const backdropWall = new THREE.Mesh(
      new THREE.BoxGeometry(78, 1.15, 0.65),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.55 })
    );
    backdropWall.position.set(0, 0.58, -16.2);
    root.add(backdropWall);

    addDetailedGrandstand({
      root,
      position: new THREE.Vector3(0, 0.02, -37),
      rotationY: -Math.PI * 0.5,
      length: 48,
      seatColor: '#16a34a',
      canopyColor: '#0f172a',
      anisotropy,
      enableShadows,
      isNight: skyDome.isNight || isRain,
      crowdCount: Math.round(62 * ratio),
    });

    addFloodlightMasts(root, [
      { x: -30, y: 0, z: -26, yaw: 0.6 },
      { x: 30, y: 0, z: -26, yaw: -0.6 },
      { x: -30, y: 0, z: 26, yaw: 2.5 },
      { x: 30, y: 0, z: 26, yaw: -2.5 },
    ]);

    const paddockCanPlace = (x: number, z: number, r: number) => {
      if (Math.abs(x) < 34 + r && z > -46 - r && z < 32 + r) return false;
      return true;
    };
    populateInstancedFlora({
      root,
      themeId,
      heightFn: (x, z) => paddockHeight(x, z).y,
      canPlaceFn: paddockCanPlace,
      areaRadius: 170,
      detail,
      enableShadows,
      anisotropy,
      seed: 199103 + chapter.chapterNumber * 71,
    });
    populateInstancedRocksAndVerges({
      root,
      themeId,
      heightFn: (x, z) => paddockHeight(x, z).y,
      canPlaceFn: paddockCanPlace,
      areaRadius: 165,
      detail,
      enableShadows,
      seed: 199199 + chapter.chapterNumber * 71,
    });
  }

  const surfaceY = isKartHub && hubKartInfra ? hubKartInfra.roadY : 0;

  // Satin-matte Paddock Courtyard Paving (prevents harsh white specular mirror glare in rain)
  const floorTex = createAsphaltTileTexture(isRain);
  floorTex.repeat.set(16, 16);
  floorTex.anisotropy = anisotropy;
  const floorMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(isKartHub ? 54 : 60, isKartHub ? 40 : 56).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({
      map: floorTex,
      color: '#cbd5e1',
      roughness: isRain ? 0.56 : 0.78,
      metalness: 0.06,
      envMapIntensity: 0.36,
    })
  );
  floorMesh.position.set(0, isKartHub ? surfaceY - 0.004 : 0, isKartHub ? 3.2 : 0);
  floorMesh.receiveShadow = true;
  root.add(floorMesh);

  // Resolve era car & 80s/90s team livery
  const chapterCarDef = resolveCharacterDef(chapter.carId);
  const hubHeroCustom: CarCustomization = {
    ...customization,
    primaryColor: chapter.carPrimaryColorOverride || chapterCarDef.color,
    secondaryColor: chapter.carSecondaryColorOverride || chapterCarDef.secondaryColor,
    carNumber: chapter.carNumberOverride || chapterCarDef.carNumber,
    sponsorText: undefined,
  };
  const hubTeamLivery = resolveTeamLivery(chapterCarDef, hubHeroCustom);
  const teamAccentHex = chapter.carPrimaryColorOverride || chapterCarDef.color || '#facc15';
  const hubRivals = buildStoryChapterRivals(chapter, 4);
  const hubRivalDef = hubRivals[0] || chapterCarDef;
  const hubRivalLivery = resolveTeamLivery(hubRivalDef);

  // Subtle painted courtyard pedestrian walkways & center roundabout compass connecting all 5 zones
  const walkwayMat = new THREE.MeshStandardMaterial({
    color: '#334155',
    roughness: 0.82,
    metalness: 0.05,
  });
  const laneTrimMat = new THREE.MeshStandardMaterial({
    color: '#e2e8f0',
    roughness: 0.65,
  });
  const yellowTrimMat = new THREE.MeshStandardMaterial({
    color: '#facc15',
    roughness: 0.52,
  });

  // Main North-South promenade (Garage -> Podium) & East-West corridor (Paddock -> Briefing)
  const nsWalkway = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.014, 19.0), walkwayMat);
  nsWalkway.position.set(0, surfaceY + 0.007, 6.2);
  nsWalkway.receiveShadow = true;
  const ewWalkway = new THREE.Mesh(new THREE.BoxGeometry(27.0, 0.014, 2.8), walkwayMat);
  ewWalkway.position.set(0, surfaceY + 0.007, 4.5);
  ewWalkway.receiveShadow = true;
  const boxConnector = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.014, 2.4), walkwayMat);
  boxConnector.position.set(7.5, surfaceY + 0.007, -3.5);
  boxConnector.receiveShadow = true;
  root.add(nsWalkway, ewWalkway, boxConnector);

  [-1.65, 1.65].forEach((ox) => {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.018, 18.8), laneTrimMat);
    strip.position.set(ox, surfaceY + 0.009, 6.2);
    root.add(strip);
  });

  // Illuminated low courtyard walkway bollards (safe clear of walking lanes)
  const bollardBodyMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.65, roughness: 0.35 });
  const bollardLampMat = new THREE.MeshStandardMaterial({
    color: '#fef3c7',
    emissive: '#fbbf24',
    emissiveIntensity: 1.05,
  });
  [
    [-2.1, 0.5],
    [2.1, 0.5],
    [-2.1, 8.8],
    [2.1, 8.8],
    [-8.5, 6.2],
    [8.5, 6.2],
  ].forEach(([bx, bz]) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.68, 10), bollardBodyMat);
    post.position.set(bx, surfaceY + 0.34, bz);
    post.castShadow = enableShadows;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.12, 10), bollardLampMat);
    cap.position.set(bx, surfaceY + 0.66, bz);
    root.add(post, cap);
  });

  if (isKartHub) {
    const kartEdgeLine = new THREE.Mesh(
      new THREE.BoxGeometry(54, 0.02, 0.28),
      yellowTrimMat
    );
    kartEdgeLine.position.set(0, surfaceY + 0.006, -15.8);
    root.add(kartEdgeLine);

    const kPadTireGeo = new THREE.TorusGeometry(0.32, 0.13, 8, 14).rotateX(Math.PI / 2);
    const kPadTireMat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.08 });
    const kPadTires = new THREE.InstancedMesh(kPadTireGeo, kPadTireMat, 36 * 2);
    const colRed = new THREE.Color('#dc2626');
    const colWhite = new THREE.Color('#f8fafc');
    let kti = 0;
    for (let tx = -24; tx <= 24; tx += 1.4) {
      if (kti + 2 > 72) break;
      const col = Math.floor((tx + 24) / 1.4) % 2 === 0 ? colRed : colWhite;
      for (let tier = 0; tier < 2; tier++) {
        _dummy.position.set(tx, surfaceY + 0.12 + tier * 0.24, -16.25);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        kPadTires.setMatrixAt(kti, _dummy.matrix);
        kPadTires.setColorAt(kti, col);
        kti++;
      }
    }
    kPadTires.count = kti;
    kPadTires.instanceMatrix.needsUpdate = true;
    if (kPadTires.instanceColor) kPadTires.instanceColor.needsUpdate = true;
    kPadTires.computeBoundingSphere();
    kPadTires.matrixAutoUpdate = false;
    root.add(kPadTires);
  } else {
    // Trackside catch-fence & sponsor rail above the pit wall
    const catchFenceTex = createCatchFenceTexture();
    const fenceWall = new THREE.Mesh(
      new THREE.PlaneGeometry(76, 2.2),
      new THREE.MeshStandardMaterial({
        map: catchFenceTex,
        transparent: true,
        alphaTest: 0.25,
        side: THREE.DoubleSide,
      })
    );
    fenceWall.position.set(0, surfaceY + 2.25, -16.2);
    root.add(fenceWall);
  }

  // === ZONE 1: GARAGEM DA EQUIPE (ARCHITECTURAL PIT BAY) ===
  const studioFloorTex = createStudioFloorTexture();
  studioFloorTex.anisotropy = anisotropy;
  const garageFloor = new THREE.Mesh(
    new THREE.BoxGeometry(14.0, 0.06, 12.0),
    new THREE.MeshStandardMaterial({
      map: studioFloorTex,
      color: '#e2e8f0',
      roughness: 0.55,
      metalness: 0.16,
    })
  );
  garageFloor.position.set(0, surfaceY + 0.03, -7.2);
  garageFloor.receiveShadow = true;
  root.add(garageFloor);

  // Team-colored bay perimeter border & hero car pit pad
  const bayBorderMat = new THREE.MeshStandardMaterial({
    color: teamAccentHex,
    roughness: 0.4,
    emissive: teamAccentHex,
    emissiveIntensity: 0.18,
  });
  [-6.85, 6.85].forEach((bx) => {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.065, 11.8), bayBorderMat);
    line.position.set(bx, surfaceY + 0.034, -7.2);
    root.add(line);
  });
  const carPad = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.072, 5.4),
    new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.45, metalness: 0.25 })
  );
  carPad.position.set(0, surfaceY + 0.036, -7.2);
  carPad.rotation.y = 0.26;
  carPad.receiveShadow = true;
  root.add(carPad);

  const wallMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.55, metalness: 0.25 });
  const steelMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.35, metalness: 0.78 });
  const glassWallMat = new THREE.MeshStandardMaterial({
    color: '#93c5fd',
    transparent: true,
    opacity: 0.24,
    roughness: 0.12,
    metalness: 0.1,
  });

  const garageBackWall = new THREE.Mesh(new THREE.BoxGeometry(14.2, 4.9, 0.42), wallMat);
  garageBackWall.position.set(0, surfaceY + 2.45, -13.1);
  garageBackWall.castShadow = enableShadows;
  garageBackWall.receiveShadow = true;
  root.add(garageBackWall);

  // Side architectural steel columns + glazed bay partitions
  [-6.9, 6.9].forEach((sx) => {
    [-12.8, -7.5, -2.0].forEach((sz) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.9, 0.28), steelMat);
      col.position.set(sx, surfaceY + 2.45, sz);
      col.castShadow = enableShadows;
      root.add(col);
    });
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.8, 10.6), glassWallMat);
    sideGlass.position.set(sx, surfaceY + 2.55, -7.4);
    const sideWainscot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.15, 10.8), wallMat);
    sideWainscot.position.set(sx, surfaceY + 0.58, -7.4);
    root.add(sideGlass, sideWainscot);
  });

  // Overhead canopy roof + structural cross-beams + recessed light panels
  const garageRoofCanopy = new THREE.Mesh(
    new THREE.BoxGeometry(14.6, 0.32, 11.8),
    new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.42, metalness: 0.48 })
  );
  garageRoofCanopy.position.set(0, surfaceY + 4.95, -7.4);
  garageRoofCanopy.castShadow = enableShadows;
  root.add(garageRoofCanopy);

  // Front fascia header band with crisp era signage
  const fasciaBeam = new THREE.Mesh(
    new THREE.BoxGeometry(14.6, 0.72, 0.36),
    new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.4, metalness: 0.5 })
  );
  fasciaBeam.position.set(0, surfaceY + 4.55, -1.65);
  const fasciaAccent = new THREE.Mesh(new THREE.BoxGeometry(14.6, 0.1, 0.4), bayBorderMat);
  fasciaAccent.position.set(0, surfaceY + 4.2, -1.65);
  root.add(fasciaBeam, fasciaAccent);

  const garageSignTex = createZoneSignTexture(
    `GARAGEM ${chapter.year} · ${chapter.title.toUpperCase()}`,
    '#facc15'
  );
  garageSignTex.anisotropy = anisotropy;
  const garageSign = new THREE.Mesh(
    new THREE.PlaneGeometry(8.8, 1.65),
    new THREE.MeshStandardMaterial({
      map: garageSignTex,
      emissive: '#ffffff',
      emissiveMap: garageSignTex,
      emissiveIntensity: 0.65,
      roughness: 0.35,
    })
  );
  garageSign.position.set(0, surfaceY + 3.55, -12.84);
  root.add(garageSign);

  // Overhead illuminated ceiling trusses & light banks
  const lightTubeMat = new THREE.MeshStandardMaterial({
    color: '#fffbeb',
    emissive: '#fef3c7',
    emissiveIntensity: 1.25,
    roughness: 0.2,
  });
  [-9.8, -6.5, -3.4].forEach((lz) => {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.18, 0.28), steelMat);
    beam.position.set(0, surfaceY + 4.72, lz);
    const tubeL = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.08, 0.18), lightTubeMat);
    tubeL.position.set(-2.9, surfaceY + 4.62, lz);
    const tubeR = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.08, 0.18), lightTubeMat);
    tubeR.position.set(2.9, surfaceY + 4.62, lz);
    root.add(beam, tubeL, tubeR);
  });

  // Warm key PointLight inside the garage bay so car + Senna pop even in rain/fog
  const garageLight = new THREE.PointLight('#fff4d6', isRain ? 18 : 13, 22, 1.45);
  garageLight.position.set(0, surfaceY + 4.2, -6.2);
  root.add(garageLight);

  // Mechanics tool chests, spare tire rack, nitrogen bottles & telemetry cart
  const chestMat = new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.38, metalness: 0.48 });
  const drawerTrimMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.25, metalness: 0.85 });
  [-5.6, 5.6].forEach((cx) => {
    const cabinet = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.35, 2.6), chestMat);
    cabinet.position.set(cx, surfaceY + 0.68, -9.2);
    cabinet.castShadow = enableShadows;
    root.add(cabinet);
    for (let d = 0; d < 4; d++) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.04, 2.2), drawerTrimMat);
      strip.position.set(cx, surfaceY + 0.32 + d * 0.26, -9.2);
      root.add(strip);
    }
  });

  // Spare tire rack on right back wall + telemetry monitor cart on left
  const tireMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.88 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.72, roughness: 0.28 });
  for (let t = 0; t < 4; t++) {
    const spareTire = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.14, 10, 18), tireMat);
    spareTire.rotation.y = Math.PI / 2;
    spareTire.position.set(4.1 + t * 0.34, surfaceY + 0.5, -11.9);
    spareTire.castShadow = enableShadows;
    const spareRim = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.22, 12).rotateZ(Math.PI / 2), rimMat);
    spareRim.position.copy(spareTire.position);
    root.add(spareTire, spareRim);
  }
  const rackRail = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.08, 0.5), steelMat);
  rackRail.position.set(4.62, surfaceY + 0.14, -11.9);
  root.add(rackRail);

  // Telemetry monitor cart on left side of bay
  const cartStand = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.25, 0.65), steelMat);
  cartStand.position.set(-4.9, surfaceY + 0.62, -6.2);
  cartStand.castShadow = enableShadows;
  const cartScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.82, 0.48),
    new THREE.MeshStandardMaterial({ color: '#020617', emissive: '#38bdf8', emissiveIntensity: 0.9 })
  );
  cartScreen.position.set(-4.9, surfaceY + 1.52, -5.88);
  cartScreen.rotation.y = 0.42;
  root.add(cartStand, cartScreen);

  const garageSponsorWall = new THREE.Mesh(
    new THREE.PlaneGeometry(7.6, 2.25),
    new THREE.MeshStandardMaterial({
      map: getCachedPitBoxBoardTexture(hubTeamLivery, 'garage_wall', anisotropy),
      roughness: 0.5,
      metalness: 0.08,
    })
  );
  garageSponsorWall.position.set(0, surfaceY + 1.38, -12.83);
  root.add(garageSponsorWall);

  const heroCarComp = buildCar3D(chapterCarDef, hubHeroCustom, undefined, {
    isPlayerCar: true,
    carIndex: 0,
  });
  heroCarComp.root.position.set(0, surfaceY + 0.08, -7.2);
  heroCarComp.root.rotation.y = 0.26;
  root.add(heroCarComp.root);

  // === ZONE 2: BOXES / PIT LANE ===
  const pitApron = new THREE.Mesh(
    new THREE.BoxGeometry(11.8, 0.06, 14.2),
    new THREE.MeshStandardMaterial({ color: '#273244', roughness: 0.68 })
  );
  pitApron.position.set(14.5, surfaceY + 0.03, -6.0);
  pitApron.receiveShadow = true;
  root.add(pitApron);

  const pitStripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.07, 14.2),
    new THREE.MeshStandardMaterial({
      color: '#facc15',
      emissive: '#eab308',
      emissiveIntensity: 0.25,
      roughness: 0.48,
    })
  );
  pitStripe.position.set(9.1, surfaceY + 0.04, -6.0);
  root.add(pitStripe);

  // Painted Pit Box stop markings
  [-8.0, -4.0].forEach((pz) => {
    const stopLine = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.068, 0.22), bayBorderMat);
    stopLine.position.set(14.5, surfaceY + 0.035, pz);
    root.add(stopLine);
  });

  // Overhead Pit Gantry Boom Truss
  const gantryPillar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.4, 0.45), steelMat);
  gantryPillar.position.set(17.8, surfaceY + 2.2, -11.6);
  gantryPillar.castShadow = enableShadows;
  const gantryArm = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.26, 0.38), steelMat);
  gantryArm.position.set(14.5, surfaceY + 4.2, -11.6);
  const gantryLamp = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.1, 0.2), lightTubeMat);
  gantryLamp.position.set(14.5, surfaceY + 4.05, -11.6);
  root.add(gantryPillar, gantryArm, gantryLamp);

  const pitLight = new THREE.PointLight('#e0f2fe', isRain ? 13 : 9, 18, 1.5);
  pitLight.position.set(14.2, surfaceY + 3.8, -6.5);
  root.add(pitLight);

  const pitSignTex = createZoneSignTexture('BOXES & PIT LANE', '#ef4444');
  const pitSign = new THREE.Mesh(
    new THREE.PlaneGeometry(6.8, 1.55),
    new THREE.MeshStandardMaterial({
      map: pitSignTex,
      emissive: '#ffffff',
      emissiveMap: pitSignTex,
      emissiveIntensity: 0.65,
      roughness: 0.35,
    })
  );
  pitSign.position.set(14.5, surfaceY + 3.05, -12.6);
  root.add(pitSign);

  const pitTeamBoxHeader = new THREE.Mesh(
    new THREE.BoxGeometry(6.8, 1.65, 0.22),
    new THREE.MeshStandardMaterial({
      map: getCachedPitBoxBoardTexture(hubTeamLivery, 'header', anisotropy),
      roughness: 0.5,
      metalness: 0.1,
    })
  );
  pitTeamBoxHeader.position.set(14.5, surfaceY + 1.25, -12.75);
  root.add(pitTeamBoxHeader);

  if (detail !== 'very_low') {
    const pitWallStand = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 1.15, 0.42),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.45, metalness: 0.5 })
    );
    pitWallStand.position.set(11.4, surfaceY + 0.58, -11.4);
    const pitScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 0.85),
      new THREE.MeshStandardMaterial({
        color: '#020617',
        emissive: '#0ea5e9',
        emissiveIntensity: 0.85,
        roughness: 0.25,
      })
    );
    pitScreen.position.set(11.4, surfaceY + 0.74, -11.18);
    const pitCanopy = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.12, 1.4),
      steelMat
    );
    pitCanopy.position.set(11.4, surfaceY + 2.35, -11.4);
    const pitPoleL = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.3, 8), steelMat);
    pitPoleL.position.set(10.0, surfaceY + 1.15, -11.4);
    const pitPoleR = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.3, 8), steelMat);
    pitPoleR.position.set(12.8, surfaceY + 1.15, -11.4);
    root.add(pitWallStand, pitScreen, pitCanopy, pitPoleL, pitPoleR);
  }

  for (let i = 0; i < 4; i++) {
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.16, 10, 18), tireMat);
    tire.rotation.x = Math.PI / 2;
    tire.position.set(17.5, surfaceY + 0.18 + i * 0.32, -8.5);
    tire.castShadow = enableShadows;
    root.add(tire);
  }
  const fuelTower = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.45, 2.9, 12),
    new THREE.MeshStandardMaterial({ color: '#dc2626', metalness: 0.6, roughness: 0.3 })
  );
  fuelTower.position.set(17.6, surfaceY + 1.45, -5.0);
  fuelTower.castShadow = enableShadows;
  const fuelTopCap = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.18, 12), steelMat);
  fuelTopCap.position.set(17.6, surfaceY + 2.9, -5.0);
  root.add(fuelTower, fuelTopCap);

  // === ZONE 3: PADDOCK & HOSPITALITY (TWO-TIER TEAM MOTORHOME & BISTRO PATIO) ===
  const hospitalityTex = createModernFacadeTexture('#f8fafc', '#0ea5e9', teamAccentHex, true);
  hospitalityTex.anisotropy = anisotropy;
  const hospitality = new THREE.Mesh(
    new THREE.BoxGeometry(9.6, 3.6, 5.4),
    new THREE.MeshStandardMaterial({ map: hospitalityTex, roughness: 0.42, metalness: 0.18 })
  );
  hospitality.position.set(-15.5, surfaceY + 1.8, 14.5);
  hospitality.castShadow = enableShadows;
  root.add(hospitality);

  // Upper observation lounge + railing
  const upperLounge = new THREE.Mesh(
    new THREE.BoxGeometry(6.8, 2.0, 3.8),
    new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.45, metalness: 0.35 })
  );
  upperLounge.position.set(-15.5, surfaceY + 4.6, 15.1);
  const hospitalityStripe = new THREE.Mesh(
    new THREE.BoxGeometry(9.8, 0.48, 5.6),
    new THREE.MeshStandardMaterial({ color: teamAccentHex, roughness: 0.4 })
  );
  hospitalityStripe.position.set(-15.5, surfaceY + 3.65, 14.5);
  const upperRail = new THREE.Mesh(
    new THREE.BoxGeometry(9.5, 0.65, 0.08),
    glassWallMat
  );
  upperRail.position.set(-15.5, surfaceY + 4.18, 11.82);
  root.add(upperLounge, hospitalityStripe, upperRail);

  // Warm glazed entrance & awning
  const glassFront = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 2.2),
    new THREE.MeshStandardMaterial({
      color: '#fef3c7',
      emissive: '#f59e0b',
      emissiveIntensity: 0.42,
      roughness: 0.2,
    })
  );
  glassFront.position.set(-15.5, surfaceY + 1.35, 11.78);
  glassFront.rotation.y = Math.PI;
  root.add(glassFront);

  const paddockSignTex = createZoneSignTexture('PADDOCK & HOSPITALITY', '#22c55e');
  const paddockSign = new THREE.Mesh(
    new THREE.PlaneGeometry(6.4, 1.45),
    new THREE.MeshStandardMaterial({
      map: paddockSignTex,
      emissive: '#ffffff',
      emissiveMap: paddockSignTex,
      emissiveIntensity: 0.62,
      roughness: 0.35,
    })
  );
  paddockSign.position.set(-15.5, surfaceY + 4.85, 11.75);
  root.add(paddockSign);

  // Warm Hospitality Patio Light
  const paddockLight = new THREE.PointLight('#fde68a', isRain ? 12 : 8, 18, 1.5);
  paddockLight.position.set(-12.5, surfaceY + 3.4, 11.5);
  root.add(paddockLight);

  // Patio cafe table & parasol + timber deck
  const patioDeck = new THREE.Mesh(
    new THREE.BoxGeometry(8.8, 0.08, 4.4),
    new THREE.MeshStandardMaterial({ color: '#451a03', roughness: 0.78 })
  );
  patioDeck.position.set(-14.2, surfaceY + 0.04, 10.6);
  patioDeck.receiveShadow = true;
  root.add(patioDeck);

  const patioPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 2.55, 8),
    drawerTrimMat
  );
  patioPole.position.set(-11.0, surfaceY + 1.28, 12.5);
  const patioTop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 0.95, 0.08, 16),
    new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35 })
  );
  patioTop.position.set(-11.0, surfaceY + 0.85, 12.5);
  const patioUmbrella = new THREE.Mesh(
    new THREE.ConeGeometry(1.95, 0.72, 12),
    new THREE.MeshStandardMaterial({
      color: chapter.carPrimaryColorOverride || '#16a34a',
      roughness: 0.55,
      side: THREE.DoubleSide,
    })
  );
  patioUmbrella.position.set(-11.0, surfaceY + 2.6, 12.5);
  patioUmbrella.castShadow = enableShadows;
  root.add(patioPole, patioTop, patioUmbrella);

  const planterMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.65 });
  const bushPotMat = new THREE.MeshStandardMaterial({ color: '#166534', roughness: 0.85 });
  [
    [-7.4, -2.5],
    [7.4, -2.5],
    [-9.5, 16.0],
    [-19.2, 10.4],
  ].forEach(([px, pz]) => {
    const pot = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.6, 1.1), planterMat);
    pot.position.set(px, surfaceY + 0.3, pz);
    const shrub = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 1), bushPotMat);
    shrub.position.set(px, surfaceY + 0.88, pz);
    root.add(pot, shrub);
  });

  // === ZONE 4: SALA DE REUNIÕES / BRIEFING ===
  const briefingDeck = new THREE.Mesh(
    new THREE.BoxGeometry(10.8, 0.14, 9.6),
    new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.45, metalness: 0.25 })
  );
  briefingDeck.position.set(14.0, surfaceY + 0.07, 12.0);
  briefingDeck.receiveShadow = true;
  root.add(briefingDeck);

  const briefTable = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 0.78, 2.2),
    new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.28, metalness: 0.55 })
  );
  briefTable.position.set(14.0, surfaceY + 0.46, 12.0);
  briefTable.castShadow = enableShadows;
  root.add(briefTable);

  // Strategy chairs around briefing table
  [-1.2, 0, 1.2].forEach((cx) => {
    const chairSeat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.48, 0.55), wallMat);
    chairSeat.position.set(14.0 + cx, surfaceY + 0.32, 10.4);
    root.add(chairSeat);
  });

  const briefMapTex = createBriefingMapTexture(chapter.year, chapter.trackId);
  briefMapTex.anisotropy = anisotropy;
  const briefWall = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 3.6, 0.34),
    new THREE.MeshStandardMaterial({ color: '#020617', roughness: 0.55 })
  );
  briefWall.position.set(14.0, surfaceY + 1.8, 16.5);
  const briefScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(6.6, 3.1),
    new THREE.MeshStandardMaterial({
      map: briefMapTex,
      emissive: '#ffffff',
      emissiveMap: briefMapTex,
      emissiveIntensity: 0.78,
      roughness: 0.28,
    })
  );
  briefScreen.position.set(14.0, surfaceY + 1.9, 16.31);
  briefScreen.rotation.y = Math.PI;
  root.add(briefWall, briefScreen);

  const briefLight = new THREE.PointLight('#bae6fd', isRain ? 11 : 8, 16, 1.5);
  briefLight.position.set(14.0, surfaceY + 3.5, 13.0);
  root.add(briefLight);

  // === ZONE 5: PÓDIO DE CAMPEÕES ===
  const podiumDeck = new THREE.Mesh(
    new THREE.BoxGeometry(8.2, 0.14, 4.4),
    new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45, metalness: 0.35 })
  );
  podiumDeck.position.set(0, surfaceY + 0.07, 18.0);
  podiumDeck.receiveShadow = true;
  root.add(podiumDeck);

  const podiumSteps = [
    { x: 0, h: 1.05, col: '#facc15' },
    { x: -1.75, h: 0.74, col: '#cbd5e1' },
    { x: 1.75, h: 0.54, col: '#d97706' },
  ];
  podiumSteps.forEach((st) => {
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(1.58, st.h, 1.65),
      new THREE.MeshStandardMaterial({ color: st.col, roughness: 0.32, metalness: 0.58 })
    );
    step.position.set(st.x, surfaceY + 0.14 + st.h * 0.5, 18.0);
    step.castShadow = enableShadows;
    root.add(step);
  });

  // Sculpted multi-part Championship Trophy Cup
  const trophyGroup = new THREE.Group();
  trophyGroup.position.set(0, surfaceY + 1.24, 18.0);
  const goldMat = new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.92, roughness: 0.14 });
  const trophyBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.14, 16), wallMat);
  trophyBase.position.y = 0.07;
  const trophyStem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.24, 12), goldMat);
  trophyStem.position.y = 0.26;
  const trophyBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.11, 0.32, 18), goldMat);
  trophyBowl.position.y = 0.52;
  trophyGroup.add(trophyBase, trophyStem, trophyBowl);
  root.add(trophyGroup);

  const podiumSignTex = createZoneSignTexture('PÓDIO OFICIAL', '#eab308');
  const podiumBackdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(7.0, 1.65),
    new THREE.MeshStandardMaterial({
      map: podiumSignTex,
      emissive: '#ffffff',
      emissiveMap: podiumSignTex,
      emissiveIntensity: 0.68,
      roughness: 0.35,
      side: THREE.DoubleSide,
    })
  );
  podiumBackdrop.position.set(0, surfaceY + 2.85, 19.6);
  podiumBackdrop.rotation.y = Math.PI;
  root.add(podiumBackdrop);

  // Podium arch & flanking Brazilian flag
  [-3.6, 3.6].forEach((px) => {
    const archCol = new THREE.Mesh(new THREE.BoxGeometry(0.25, 3.9, 0.25), steelMat);
    archCol.position.set(px, surfaceY + 1.95, 19.6);
    root.add(archCol);
  });
  const archTop = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.28, 0.32), steelMat);
  archTop.position.set(0, surfaceY + 3.9, 19.6);
  root.add(archTop);

  const brFlagTex = createBrazilianFlagTexture();
  const brFlag = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 1.15),
    new THREE.MeshStandardMaterial({ map: brFlagTex, roughness: 0.6, side: THREE.DoubleSide })
  );
  brFlag.position.set(-4.6, surfaceY + 3.0, 18.5);
  const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 3.8, 8), drawerTrimMat);
  flagPole.position.set(-5.45, surfaceY + 1.9, 18.5);
  root.add(brFlag, flagPole);

  const podiumLight = new THREE.PointLight('#fde047', isRain ? 13 : 9, 16, 1.5);
  podiumLight.position.set(0, surfaceY + 3.5, 17.2);
  root.add(podiumLight);

  // === ANIMATED TRACKSIDE RACE CARS ON BACKGROUND STRAIGHT (ALIVE GRAND PRIX ATMOSPHERE) ===
  const tracksideRacers: { root: THREE.Group; speed: number; xPos: number }[] = [];
  if (!isKartHub && detail !== 'very_low') {
    hubRivals.slice(0, 2).forEach((rivalDef, rIdx) => {
      const carComp = buildCar3D(rivalDef, undefined, undefined, {
        isPlayerCar: false,
        carIndex: rIdx + 1,
      });
      carComp.root.position.set(-85 + rIdx * 65, 0.06, rIdx === 0 ? -21.8 : -25.2);
      carComp.root.rotation.y = Math.PI * 0.5;
      root.add(carComp.root);
      tracksideRacers.push({
        root: carComp.root,
        speed: 44 + rIdx * 7,
        xPos: -85 + rIdx * 65,
      });
    });
  }

  // === WALKABLE SENNA + ANIMATED NPCs ===
  const hubEraYear = parseInt(chapter.year, 10) || 1988;
  const sennaWalkRig: WalkableCharacterRig = buildWalkingCharacter3D({
    suitColor: chapterCarDef.suitColor || chapterCarDef.color,
    secondaryColor: chapter.carSecondaryColorOverride || chapterCarDef.secondaryColor,
    isSenna: true,
    visorOpen: true,
    eraYear: hubEraYear,
    carNumber: chapter.carNumberOverride || chapterCarDef.carNumber,
    characterRole: 'driver',
    animState: 'idle',
    isHeroPilot: true,
    teamLivery: hubTeamLivery,
    seed: 700,
  });
  sennaWalkRig.root.position.set(ZONE_CENTERS.garagem.x, surfaceY, ZONE_CENTERS.garagem.z);
  sennaWalkRig.root.rotation.y = Math.PI; // Face the hero car & garage interior on arrival
  root.add(sennaWalkRig.root);

  const npcHairStyles: ('short' | 'swept' | 'buzz' | 'curly')[] = ['swept', 'short', 'buzz', 'curly'];
  const npcHairColors = ['#475569', '#292524', '#713f12', '#1f2937'];
  const npcEntries: {
    def: PaddockNpcDef;
    rig: WalkableCharacterRig;
    ring: THREE.Mesh;
    baseRotY: number;
  }[] = chapter.npcs.map((npc, idx) => {
    const npcRole: CharacterModelRole = npc.helmetColor
      ? 'driver'
      : /fot|press|jornal|imprensa/i.test(npc.role)
      ? 'photographer'
      : /chefe|diretor|team|principal/i.test(npc.role)
      ? 'teamPrincipal'
      : /mec|pit/i.test(npc.role)
      ? 'mechanic'
      : 'engineer';
    const isRivalNpc = npc.id === 'npc_rival' || Boolean(npc.helmetColor);
    const rig = buildWalkingCharacter3D({
      suitColor: npc.shirtColor,
      secondaryColor: idx === 1 ? '#facc15' : '#1e293b',
      isSenna: false,
      helmetColor: npc.helmetColor,
      helmetOff: !npc.helmetColor,
      visorOpen: Boolean(npc.helmetColor),
      hairStyle: npcHairStyles[idx % npcHairStyles.length],
      hairColor: npcHairColors[idx % npcHairColors.length],
      eraYear: hubEraYear,
      carNumber: isRivalNpc ? hubRivalDef.carNumber : ' ',
      characterRole: npcRole,
      animState: 'idle',
      randomInitialYaw: true,
      teamLivery: isRivalNpc
        ? hubRivalLivery
        : npcRole === 'photographer'
        ? undefined
        : hubTeamLivery,
      seed: 710 + idx,
      isHeroPilot: false,
      isBackgroundStatic: options?.animateBackgroundCharacters === false && idx > 0,
      hasCap: npcRole === 'mechanic' && idx % 2 === 1,
      hasHeadset: npcRole === 'engineer' || npcRole === 'mechanic',
      hasCamera: npcRole === 'photographer',
      hasTablet: npcRole === 'engineer',
    });
    rig.root.userData.defaultIdleState = npcRole === 'photographer' ? 'photo' : 'idle';
    rig.root.position.set(npc.position[0], surfaceY + npc.position[1], npc.position[2]);
    rig.root.rotation.y = npc.rotationY;
    root.add(rig.root);

    const ringGeo = new THREE.RingGeometry(0.62, 0.74, 28);
    ringGeo.rotateX(-Math.PI / 2);
    const ring = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: '#facc15',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.28,
      })
    );
    ring.position.set(npc.position[0], surfaceY + 0.05, npc.position[2]);
    root.add(ring);

    return { def: npc, rig, ring, baseRotY: npc.rotationY };
  });

  scene.add(root);

  const solidBoxes: readonly [number, number, number, number][] = [
    [0, -7.2, 1.65, 2.85], // hero race car
    [-5.6, -9.2, 0.9, 1.6], // left garage cabinet
    [5.6, -9.2, 0.9, 1.6], // right garage cabinet
    [-4.9, -6.2, 0.75, 0.65], // telemetry monitor cart
    [4.6, -11.9, 1.1, 0.6], // spare tire rack
    [-15.5, 14.5, 5.1, 3.1], // hospitality building
    [14.0, 12.0, 2.5, 1.45], // briefing table
    [14.0, 16.5, 3.85, 0.65], // briefing video wall
    [0, 18.0, 3.1, 1.35], // podium steps
  ];
  const solidCircles: [number, number, number][] = [
    [17.6, -5.0, 0.95], // fuel tower
    [17.5, -8.5, 0.95], // tire stack
    [-11.0, 12.5, 1.25], // hospitality patio table
    [-7.4, -2.5, 0.9], // planter left
    [7.4, -2.5, 0.9], // planter right
    [-9.5, 16.0, 0.9], // planter paddock
    [-19.2, 10.4, 0.9], // planter hospitality west
  ];
  npcEntries.forEach((entry) => {
    solidCircles.push([entry.rig.root.position.x, entry.rig.root.position.z, 0.85]);
  });

  let walkPhase = 0;
  let velX = 0;
  let velZ = 0;
  let turnLean = 0;
  let nearestNpc: PaddockNpcDef | null = null;
  let currentZone: PaddockZoneId = 'garagem';
  const currentLook = new THREE.Vector3(0, 1.45, -7.2);

  const detectZone = (pos: THREE.Vector3): PaddockZoneId => {
    let best: PaddockZoneId = 'garagem';
    let bestDist = Infinity;
    (Object.keys(ZONE_CENTERS) as PaddockZoneId[]).forEach((z) => {
      const d = pos.distanceTo(ZONE_CENTERS[z]);
      if (d < bestDist) {
        bestDist = d;
        best = z;
      }
    });
    return best;
  };

  const update = (
    dt: number,
    elapsedSec: number,
    input: InputState,
    camera: THREE.PerspectiveCamera,
    isDialogueOpen: boolean
  ) => {
    const safeDt = THREE.MathUtils.clamp(dt, 0.001, 0.05);
    skyDome.update(elapsedSec, camera.position);

    for (const racer of tracksideRacers) {
      racer.xPos += racer.speed * safeDt;
      if (racer.xPos > 110) racer.xPos = -110;
      racer.root.position.x = racer.xPos;
    }

    const maxWalkSpeed = 4.65;
    let moveX = 0;
    let moveZ = 0;

    if (!isDialogueOpen) {
      if (input.forward) moveZ -= 1;
      if (input.backward) moveZ += 1;
      if (input.left) moveX -= 1;
      if (input.right) moveX += 1;
    }

    const hasInput = moveX !== 0 || moveZ !== 0;
    const len = hasInput ? Math.hypot(moveX, moveZ) || 1 : 1;
    const targetVx = hasInput ? (moveX / len) * maxWalkSpeed : 0;
    const targetVz = hasInput ? (moveZ / len) * maxWalkSpeed : 0;
    const accelLambda = hasInput ? 11.5 : 14.5;
    velX = THREE.MathUtils.damp(velX, targetVx, accelLambda, safeDt);
    velZ = THREE.MathUtils.damp(velZ, targetVz, accelLambda, safeDt);

    const prevX = sennaWalkRig.root.position.x;
    const prevZ = sennaWalkRig.root.position.z;
    const velMag = Math.hypot(velX, velZ);
    if (velMag > 0.04) {
      sennaWalkRig.root.position.x = THREE.MathUtils.clamp(
        prevX + velX * safeDt,
        -22,
        21
      );
      sennaWalkRig.root.position.z = THREE.MathUtils.clamp(
        prevZ + velZ * safeDt,
        -11.5,
        19.5
      );

      // Push character out of solid 3D paddock structures, hero car, props & NPCs
      for (let i = 0; i < solidBoxes.length; i++) {
        const [bx, bz, hw, hd] = solidBoxes[i];
        const dx = sennaWalkRig.root.position.x - bx;
        const dz = sennaWalkRig.root.position.z - bz;
        if (Math.abs(dx) < hw && Math.abs(dz) < hd) {
          const penX = hw - Math.abs(dx);
          const penZ = hd - Math.abs(dz);
          if (penX < penZ) {
            sennaWalkRig.root.position.x += (dx >= 0 ? 1 : -1) * penX;
            velX = 0;
          } else {
            sennaWalkRig.root.position.z += (dz >= 0 ? 1 : -1) * penZ;
            velZ = 0;
          }
        }
      }
      for (let i = 0; i < solidCircles.length; i++) {
        const [cx, cz, cr] = solidCircles[i];
        const dx = sennaWalkRig.root.position.x - cx;
        const dz = sennaWalkRig.root.position.z - cz;
        const distSq = dx * dx + dz * dz;
        if (distSq < cr * cr && distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          sennaWalkRig.root.position.x = cx + (dx / dist) * cr;
          sennaWalkRig.root.position.z = cz + (dz / dist) * cr;
        }
      }
    } else {
      velX = 0;
      velZ = 0;
    }

    const movedDist = Math.hypot(
      sennaWalkRig.root.position.x - prevX,
      sennaWalkRig.root.position.z - prevZ
    );
    const actualSpeed = movedDist / safeDt;

    let targetTurnLean = 0;
    if (hasInput || actualSpeed > 0.25) {
      const dirX = hasInput ? moveX / len : (sennaWalkRig.root.position.x - prevX);
      const dirZ = hasInput ? moveZ / len : (sennaWalkRig.root.position.z - prevZ);
      if (Math.hypot(dirX, dirZ) > 1e-4) {
        const targetRot = Math.atan2(dirX, dirZ);
        let diff = targetRot - sennaWalkRig.root.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        sennaWalkRig.root.rotation.y += diff * Math.min(1, safeDt * 11);
        targetTurnLean = THREE.MathUtils.clamp(-diff * 0.28, -0.18, 0.18);
      }
    }
    turnLean = THREE.MathUtils.damp(turnLean, targetTurnLean, 10, safeDt);

    // Synchronize stride phase 1:1 with true ground displacement (prevents foot sliding & wall moonwalking)
    if (movedDist > 1e-4) {
      walkPhase += movedDist * (Math.PI / 0.72);
    }
    const isActuallyWalking = actualSpeed > 0.22;

    if (sennaWalkRig.root.userData?.isGlbPilot) {
      animateGlbPilotRig(sennaWalkRig.root, elapsedSec, {
        dt: safeDt,
        state: isActuallyWalking ? 'walk' : 'idle',
        walkPhase,
        walkSpeed: actualSpeed,
        turnLean,
        controlArms: true,
        controlHead: true,
        controlLegs: true,
      });
    } else {
      animateProceduralCharacterLocomotion(sennaWalkRig, elapsedSec, safeDt, {
        state: isActuallyWalking ? 'walk' : 'idle',
        walkPhase,
        walkSpeed: actualSpeed,
        turnLean,
      });
    }

    currentZone = detectZone(sennaWalkRig.root.position);

    let closest: PaddockNpcDef | null = null;
    let closestDist = 4.2;
    npcEntries.forEach((entry, idx) => {
      const d = sennaWalkRig.root.position.distanceTo(entry.rig.root.position);
      const isClose = d < closestDist;
      const ringMat = entry.ring.material as THREE.MeshBasicMaterial;
      const isNpcGlb = Boolean(entry.rig.root.userData?.isGlbPilot);
      const defaultState =
        (entry.rig.root.userData?.defaultIdleState as 'photo' | 'idle' | undefined) ?? 'idle';
      if (isClose) {
        closestDist = d;
        closest = entry.def;
      }
      if (d < 4.5) {
        ringMat.color.set('#34d399');
        ringMat.opacity = 0.65 + Math.sin(elapsedSec * 4.0) * 0.15;
        entry.ring.scale.setScalar(1.08 + Math.sin(elapsedSec * 4.0) * 0.04);
        const dx = sennaWalkRig.root.position.x - entry.rig.root.position.x;
        const dz = sennaWalkRig.root.position.z - entry.rig.root.position.z;
        const lookYaw = Math.atan2(dx, dz);
        let rotDiff = lookYaw - entry.rig.root.rotation.y;
        while (rotDiff > Math.PI) rotDiff -= Math.PI * 2;
        while (rotDiff < -Math.PI) rotDiff += Math.PI * 2;
        entry.rig.root.rotation.y += rotDiff * Math.min(1, safeDt * 6);
        const npcState = isDialogueOpen ? 'talk' : 'wave';
        if (isNpcGlb) {
          entry.rig.armR.rotation.x = THREE.MathUtils.damp(entry.rig.armR.rotation.x, 0, 8, safeDt);
          entry.rig.headGroup.rotation.y = THREE.MathUtils.damp(entry.rig.headGroup.rotation.y, 0, 8, safeDt);
          animateGlbPilotRig(entry.rig.root, elapsedSec, {
            dt: safeDt,
            state: npcState,
            controlArms: true,
            controlHead: true,
            controlLegs: true,
          });
        } else {
          animateProceduralCharacterLocomotion(entry.rig, elapsedSec, safeDt, {
            state: npcState,
            isSpeaking: isDialogueOpen,
            phaseOffset: idx * 0.9,
          });
        }
        animateCharacterFaceAndGesture(entry.rig, elapsedSec, isDialogueOpen, idx * 0.9);
      } else {
        ringMat.color.set('#facc15');
        ringMat.opacity = 0.22;
        entry.ring.scale.setScalar(1.0);
        entry.rig.root.rotation.y = THREE.MathUtils.damp(
          entry.rig.root.rotation.y,
          entry.baseRotY,
          4,
          safeDt
        );
        if (isNpcGlb) {
          entry.rig.armR.rotation.x = THREE.MathUtils.damp(entry.rig.armR.rotation.x, 0, 8, safeDt);
          entry.rig.headGroup.rotation.y = THREE.MathUtils.damp(entry.rig.headGroup.rotation.y, 0, 8, safeDt);
          animateGlbPilotRig(entry.rig.root, elapsedSec, {
            dt: safeDt,
            state: defaultState,
            controlArms: true,
            controlHead: true,
            controlLegs: true,
          });
        } else {
          animateProceduralCharacterLocomotion(entry.rig, elapsedSec, safeDt, {
            state: defaultState,
            isSpeaking: false,
            phaseOffset: idx * 0.9,
          });
        }
        animateCharacterFaceAndGesture(entry.rig, elapsedSec, false, idx * 0.9);
      }
    });
    animateCharacterFaceAndGesture(sennaWalkRig, elapsedSec, false, 0.2);
    nearestNpc = closest;

    trophyGroup.rotation.y = elapsedSec * 0.85;

    // Cinematic, horizon-balanced third-person paddock camera framing
    if (currentZone === 'podio') {
      _camGoal.set(
        sennaWalkRig.root.position.x + 1.4,
        surfaceY + 2.65,
        sennaWalkRig.root.position.z - 5.2
      );
      _lookGoal.set(0, surfaceY + 1.55, 18.0);
    } else if (currentZone === 'briefing') {
      _camGoal.set(
        sennaWalkRig.root.position.x - 1.5,
        surfaceY + 2.75,
        sennaWalkRig.root.position.z - 4.8
      );
      _lookGoal.set(14.0, surfaceY + 1.65, 15.2);
    } else if (currentZone === 'paddock') {
      _camGoal.set(
        sennaWalkRig.root.position.x + 2.4,
        surfaceY + 2.85,
        sennaWalkRig.root.position.z - 5.2
      );
      _lookGoal.set(-14.2, surfaceY + 1.6, 13.5);
    } else {
      _camGoal.set(
        sennaWalkRig.root.position.x + 0.85,
        surfaceY + 2.85,
        sennaWalkRig.root.position.z + 6.3
      );
      _lookGoal.set(
        sennaWalkRig.root.position.x * 0.65,
        surfaceY + 1.45,
        sennaWalkRig.root.position.z - 2.6
      );
    }
    camera.fov = THREE.MathUtils.damp(camera.fov, 52, 6, safeDt);
    camera.updateProjectionMatrix();
    dampVector3(camera.position, _camGoal, 6.2, safeDt);
    dampVector3(currentLook, _lookGoal, 7.2, safeDt);
    camera.lookAt(currentLook);
  };

  const teleportToZone = (zone: PaddockZoneId) => {
    const dest = ZONE_CENTERS[zone];
    sennaWalkRig.root.position.set(dest.x, surfaceY, dest.z);
    velX = 0;
    velZ = 0;
    turnLean = 0;
    if (zone === 'podio' || zone === 'briefing' || zone === 'paddock') {
      sennaWalkRig.root.rotation.y = 0;
    } else {
      sennaWalkRig.root.rotation.y = Math.PI;
    }
    currentZone = zone;
  };

  const dispose = () => {
    scene.remove(root);
    scene.background = prevBg;
    scene.fog = prevFog;
    if (ground) {
      ground.visible = true;
    }
    skyDome.dispose();
    disposeGroupTree(root);
  };

  return {
    skyDome,
    update,
    teleportToZone,
    getNearestNpc: () => nearestNpc,
    getCurrentZone: () => currentZone,
    dispose,
  };
}

/**
 * Architectural Motorsport Pit-Garage & Wind-Tunnel Studio Stage for Menu Showrooms
 * (Car Select, Career Driver Creator, and Career Hub) — frames subjects with depth
 * without ever blocking the +Z camera orbit.
 */
export function buildShowroomStudioStage(params: {
  accentColor: string;
  compact?: boolean;
  fullCircle?: boolean;
  anisotropy?: number;
}): THREE.Group {
  const { accentColor, compact = false, fullCircle = false, anisotropy = 8 } = params;
  const stage = new THREE.Group();
  stage.name = 'showroom_architectural_backdrop';

  const floorTex = createStudioFloorTexture();
  floorTex.anisotropy = anisotropy;
  // Satin-matte racing pit epoxy floor (eliminates harsh mirror blowout while keeping soft depth)
  const floorDisk = new THREE.Mesh(
    new THREE.CircleGeometry(compact ? 14 : 24, 56).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.62,
      metalness: 0.08,
      envMapIntensity: 0.42,
    })
  );
  floorDisk.position.y = 0.01;
  floorDisk.receiveShadow = true;
  stage.add(floorDisk);

  // Subtle floor ring + crisp pit-box boundary tape lines
  const floorAccentRing = new THREE.Mesh(
    new THREE.RingGeometry(compact ? 2.45 : 4.2, compact ? 2.54 : 4.3, 56).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: accentColor, transparent: true, opacity: 0.48 })
  );
  floorAccentRing.position.y = 0.015;
  stage.add(floorAccentRing);

  if (!compact) {
    const tapeMat = new THREE.MeshBasicMaterial({ color: '#cbd5e1', transparent: true, opacity: 0.36 });
    const accentTapeMat = new THREE.MeshBasicMaterial({ color: accentColor, transparent: true, opacity: 0.55 });
    [
      { x: -3.25, z: 0, w: 0.08, l: 7.4, mat: tapeMat },
      { x: 3.25, z: 0, w: 0.08, l: 7.4, mat: tapeMat },
      { x: 0, z: 3.65, w: 6.58, l: 0.1, mat: accentTapeMat },
      { x: 0, z: -3.65, w: 6.58, l: 0.1, mat: tapeMat },
    ].forEach((line) => {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(line.w, line.l).rotateX(-Math.PI / 2), line.mat);
      strip.position.set(line.x, 0.014, line.z);
      stage.add(strip);
    });
  }

  // Architectural Pit-Garage Bay Wall Panels & Carbon Rib Pillars
  const wallR = compact ? 5.8 : 11.4;
  const wallH = compact ? 4.2 : 5.8;
  const panelMat = new THREE.MeshStandardMaterial({
    color: '#111827',
    roughness: 0.64,
    metalness: 0.22,
    envMapIntensity: 0.48,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    roughness: 0.48,
    metalness: 0.32,
  });
  const ribMat = new THREE.MeshBasicMaterial({ color: accentColor });

  const startDeg = fullCircle ? 0 : -116;
  const endDeg = fullCircle ? 330 : 116;
  const stepDeg = fullCircle ? 30 : 29;

  const panelW = compact ? 1.85 : 3.55;
  const panelGeo = new THREE.BoxGeometry(panelW, wallH, 0.28);
  const headerGeo = new THREE.BoxGeometry(panelW * 0.96, 0.36, 0.34);
  const ribGeo = new THREE.BoxGeometry(0.06, wallH * 0.82, 0.34);

  for (let deg = startDeg; deg <= endDeg; deg += stepDeg) {
    // Camera is at +Z looking toward -Z; back arc sits on -Z (cos = -1 at deg=0)
    const rad = (deg * Math.PI) / 180;
    const x = Math.sin(rad) * wallR;
    const z = -Math.cos(rad) * wallR;
    const panel = new THREE.Mesh(panelGeo, panelMat);
    panel.position.set(x, wallH * 0.5, z);
    panel.lookAt(0, wallH * 0.5, 0);
    stage.add(panel);

    const header = new THREE.Mesh(headerGeo, trimMat);
    header.position.set(x * 0.99, wallH - 0.32, z * 0.99);
    header.lookAt(0, wallH - 0.32, 0);
    stage.add(header);

    const rib = new THREE.Mesh(ribGeo, ribMat);
    rib.position.set(x * 0.982, wallH * 0.46, z * 0.982);
    rib.lookAt(0, wallH * 0.46, 0);
    stage.add(rib);
  }

  // Overhead GT7-style Rectangular Softbox Diffuser Rig + Studio Ring
  const trussRadius = compact ? 2.6 : 5.4;
  const trussY = compact ? 3.5 : 4.9;
  const frameMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.46, roughness: 0.42 });
  const diffuserMat = new THREE.MeshBasicMaterial({ color: '#f1f5f9' });

  if (compact) {
    const trussRing = new THREE.Mesh(
      new THREE.TorusGeometry(trussRadius, 0.08, 10, 36).rotateX(Math.PI / 2),
      frameMat
    );
    trussRing.position.y = trussY;
    const lightRing = new THREE.Mesh(
      new THREE.TorusGeometry(trussRadius * 0.92, 0.04, 8, 36).rotateX(Math.PI / 2),
      diffuserMat
    );
    lightRing.position.y = trussY - 0.08;
    stage.add(trussRing, lightRing);
  } else {
    // 3 overhead rectangular linear diffuser bays for clean automotive highlights along bodywork
    [-2.4, 0, 2.4].forEach((bx) => {
      const bankFrame = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 7.6), frameMat);
      bankFrame.position.set(bx, trussY, 0);
      const bankPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 7.2).rotateX(Math.PI / 2), diffuserMat);
      bankPanel.position.set(bx, trussY - 0.075, 0);
      stage.add(bankFrame, bankPanel);
    });
    [-3.4, 3.4].forEach((bz) => {
      const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.16, 0.18), frameMat);
      crossBeam.position.set(0, trussY + 0.1, bz);
      stage.add(crossBeam);
    });
  }

  // Pit-Garage Equipment Props behind turntable (-Z) for authentic GT7 motorsport atmosphere
  if (!compact) {
    const tireMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.88, metalness: 0.04 });
    const stackOffsets = [
      [-6.8, -6.2],
      [6.8, -6.2],
    ];
    stackOffsets.forEach(([sx, sz], sideIdx) => {
      for (let t = 0; t < 3; t++) {
        const tire = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.16, 10, 18), tireMat);
        tire.rotation.x = Math.PI / 2;
        tire.position.set(sx, 0.17 + t * 0.32, sz);
        stage.add(tire);
      }
      const chest = new THREE.Mesh(
        new THREE.BoxGeometry(1.55, 1.15, 0.82),
        new THREE.MeshStandardMaterial({ color: '#991b1b', roughness: 0.44, metalness: 0.28 })
      );
      chest.position.set(sx * 0.72, 0.58, sz - 1.1);
      chest.lookAt(0, 0.58, 0);
      stage.add(chest);

      const chestTop = new THREE.Mesh(
        new THREE.BoxGeometry(1.58, 0.06, 0.86),
        new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.38, metalness: 0.45 })
      );
      chestTop.position.set(sx * 0.72, 1.18, sz - 1.1);
      chestTop.lookAt(0, 1.18, 0);
      stage.add(chestTop);

      // Telemetry engineer monitor cart on left rear corner
      if (sideIdx === 0) {
        const cartStand = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.35, 0.65), frameMat);
        cartStand.position.set(-4.1, 0.68, -7.8);
        cartStand.lookAt(0, 0.68, 0);
        const screenFrame = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.62, 0.08), frameMat);
        screenFrame.position.set(-4.1, 1.72, -7.8);
        screenFrame.lookAt(0, 1.72, 0);
        const screenGlow = new THREE.Mesh(
          new THREE.PlaneGeometry(0.94, 0.52),
          new THREE.MeshBasicMaterial({ color: '#0284c7' })
        );
        screenGlow.position.set(-4.06, 1.72, -7.75);
        screenGlow.lookAt(0, 1.72, 0);
        stage.add(cartStand, screenFrame, screenGlow);
      }
    });
  }

  return stage;
}
