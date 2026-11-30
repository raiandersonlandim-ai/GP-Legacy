import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CustomDriverProfile, VisorTint } from '../types/game';
import { isMobileTouchDevice } from '../utils/mobileViewport';
import {
  countGeometryTriangles,
  registerCharacterLod,
} from './characterLod';
import {
  TeamLiveryDef,
  drawLiveryEmblem,
  drawMotorBadge,
  drawStylizedSponsorWordmark,
  getTeamTextureReuseKey,
} from './teamLiveries';

export type CharacterModelRole =
  | 'driver'
  | 'mechanic'
  | 'engineer'
  | 'teamPrincipal'
  | 'photographer'
  | 'marshal'
  | 'fan';

export const DEFAULT_PILOT_GLB_URL =
  'https://cdn.jsdelivr.net/gh/raiandersonlandim-ai/MODELO-PILOTO@main/Piloto-v1.glb';

/**
 * Registro centralizado de modelos .glb por papel.
 * Enquanto houver apenas um modelo base, todos apontam para a mesma URL;
 * basta trocar a URL de qualquer papel para usar um .glb dedicado.
 */
export const CHARACTER_MODELS: Record<CharacterModelRole, string> = {
  driver: DEFAULT_PILOT_GLB_URL,
  mechanic: DEFAULT_PILOT_GLB_URL,
  engineer: DEFAULT_PILOT_GLB_URL,
  teamPrincipal: DEFAULT_PILOT_GLB_URL,
  photographer: DEFAULT_PILOT_GLB_URL,
  marshal: DEFAULT_PILOT_GLB_URL,
  fan: DEFAULT_PILOT_GLB_URL,
};

export const CAREER_PILOT_GLB_URL = CHARACTER_MODELS.driver;

export type PilotGlbPoseMode = 'standing' | 'standing_t' | 'f1_seated' | 'kart_seated';
export type GlbCharacterRole =
  | 'driver'
  | 'mechanic_pit_vest'
  | 'team_jacket'
  | 'press_vest'
  | 'casual';

export type CharacterAnimState =
  | 'idle'
  | 'cheer'
  | 'wave'
  | 'talk'
  | 'walk'
  | 'work'
  | 'photo'
  | 'sit';

export interface CareerPilotGlbOptions {
  heightCm?: number;
  anisotropy?: number;
  driver?: CustomDriverProfile;
  helmetOn?: boolean;
  visorOpen?: boolean;
  poseMode?: PilotGlbPoseMode;
  role?: GlbCharacterRole;
  characterRole?: CharacterModelRole;
  animState?: CharacterAnimState;
  seed?: number;
  phaseOffset?: number;
  randomInitialYaw?: boolean;
  randomYawRange?: number;
  isBackgroundStatic?: boolean;
  suitColor?: string;
  secondaryColor?: string;
  pantsColor?: string;
  helmetColor?: string;
  helmetAcc1?: string;
  helmetAcc2?: string;
  helmetPattern?: CustomDriverProfile['helmet']['pattern'];
  gloveColor?: string;
  bootColor?: string;
  skinTone?: string;
  hairStyle?: CustomDriverProfile['hairStyle'];
  hairColor?: string;
  eyeColor?: string;
  faceShape?: CustomDriverProfile['faceShape'];
  bodyType?: 'lean' | 'athletic' | 'muscular' | 'stocky';
  isSenna?: boolean;
  carNumber?: string;
  sponsorText?: string;
  hasCap?: boolean;
  hasHeadset?: boolean;
  hasGoggles?: boolean;
  hasCamera?: boolean;
  hasTablet?: boolean;
  textureDim?: number;
  isHeroPilot?: boolean;
  teamLivery?: TeamLiveryDef;
  headFactory?: (driver: CustomDriverProfile) => THREE.Group;
}

interface GlbBoneBinding {
  proxy: THREE.Group;
  bone: THREE.Bone;
  restLocalQuat: THREE.Quaternion;
  parentQuatInRig: THREE.Quaternion;
  parentQuatInRigInv: THREE.Quaternion;
}

interface DiscoveredRigBones {
  bones: THREE.Bone[];
  skinnedMeshes: THREE.SkinnedMesh[];
  headBone: THREE.Bone | null;
  armLBone: THREE.Bone | null;
  armRBone: THREE.Bone | null;
  forearmLBone: THREE.Bone | null;
  forearmRBone: THREE.Bone | null;
  clavicleLBone: THREE.Bone | null;
  clavicleRBone: THREE.Bone | null;
  spineBone: THREE.Bone | null;
}

interface ModularPilotPivots {
  pelvisPart: THREE.Object3D | null;
  upperBodyPivot: THREE.Group | null;
  headMountPivot: THREE.Group | null;
  visorPivot: THREE.Group | null;
  armLPivot: THREE.Group | null;
  armRPivot: THREE.Group | null;
  forearmLPivot: THREE.Group | null;
  forearmRPivot: THREE.Group | null;
  gloveLObj: THREE.Object3D | null;
  gloveRObj: THREE.Object3D | null;
  hipLPivot: THREE.Group | null;
  hipRPivot: THREE.Group | null;
  kneeLPivot: THREE.Group | null;
  kneeRPivot: THREE.Group | null;
  headSocketCenter: THREE.Vector3;
  headSocketHeight: number;
}

interface CachedGlbModelEntry {
  url: string;
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
  hasSkeleton: boolean;
}

interface GlbAnimationController {
  mixer: THREE.AnimationMixer;
  actions: Partial<Record<CharacterAnimState, THREE.AnimationAction>>;
  activeState: CharacterAnimState | null;
  activeAction: THREE.AnimationAction | null;
}

const gltfLoader = new GLTFLoader();
gltfLoader.setCrossOrigin('anonymous');

// Bounded LRU cache for recolored GLB textures (avoids per-instance pixel loops on 20-car grids)
const MAX_GLB_TEXTURE_CACHE = 84;
const glbTextureCache = new Map<string, THREE.CanvasTexture>();
function getCachedGlbTexture(key: string): THREE.CanvasTexture | undefined {
  const hit = glbTextureCache.get(key);
  if (hit) {
    glbTextureCache.delete(key);
    glbTextureCache.set(key, hit);
  }
  return hit;
}
function storeCachedGlbTexture(key: string, tex: THREE.CanvasTexture): THREE.CanvasTexture {
  tex.userData.isSharedTexture = true;
  tex.userData.isSharedGlbResource = true;
  if (glbTextureCache.size >= MAX_GLB_TEXTURE_CACHE) {
    const oldestKey = glbTextureCache.keys().next().value;
    if (oldestKey !== undefined) {
      glbTextureCache.delete(oldestKey);
    }
  }
  glbTextureCache.set(key, tex);
  return tex;
}

// URL-keyed cache so each unique .glb URL in CHARACTER_MODELS is downloaded & parsed only once
const cachedModelsByUrl = new Map<string, CachedGlbModelEntry>();
const loadingPromisesByUrl = new Map<string, Promise<THREE.Group>>();
const loadErrorsByUrl = new Map<string, { error: unknown; timestamp: number }>();
let nextCharacterInstanceSeed = 1;

const RETRY_COOLDOWN_MS = 15_000;
const DEFAULT_RAW_PILOT_HEIGHT = 4.346;

// Reusable math scratch objects (zero per-frame allocations)
const _vPosA = new THREE.Vector3();
const _vPosB = new THREE.Vector3();
const _vDir = new THREE.Vector3();
const _vTargetDir = new THREE.Vector3();
const _vAxis = new THREE.Vector3();
const _qBoneWorld = new THREE.Quaternion();
const _qParentWorld = new THREE.Quaternion();
const _qDeltaWorld = new THREE.Quaternion();
const _qNewWorld = new THREE.Quaternion();
const _qSync = new THREE.Quaternion();
const _mRigInv = new THREE.Matrix4();
const _cA = new THREE.Color();
const _cB = new THREE.Color();
const _cC = new THREE.Color();

const GLB_TEX_KEYS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'emissiveMap',
  'bumpMap',
  'alphaMap',
  'aoMap',
  'clearcoatNormalMap',
] as const;

function applyTextureMipmapsAndAnisotropy(
  tex: THREE.Texture | null | undefined,
  anisotropy: number
): void {
  if (!tex) return;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.max(tex.anisotropy || 1, Math.max(1, anisotropy));
  tex.needsUpdate = true;
}

function applyMaterialSmoothnessAndMipmaps(
  mat: THREE.Material,
  anisotropy: number
): void {
  const std = mat as THREE.MeshStandardMaterial & { flatShading?: boolean };
  if ('flatShading' in std && std.flatShading) {
    std.flatShading = false;
    std.needsUpdate = true;
  }
  const rec = mat as unknown as Record<string, THREE.Texture | undefined>;
  for (let i = 0; i < GLB_TEX_KEYS.length; i++) {
    const tex = rec[GLB_TEX_KEYS[i]];
    if (tex) applyTextureMipmapsAndAnisotropy(tex, anisotropy);
  }
}

function ensureSmoothGlbGeometry(mesh: THREE.Mesh): void {
  const geom = mesh.geometry;
  if (!geom || geom.userData?.glbSmoothed) return;
  try {
    // Weld duplicated seam/hard-edge vertices on static (non-skinned) meshes while keeping UV islands intact
    if (
      !(mesh as THREE.SkinnedMesh).isSkinnedMesh &&
      geom.attributes.position &&
      geom.attributes.position.count <= 24_000
    ) {
      const srcGeo = geom.index ? geom.toNonIndexed() : geom.clone();
      if (srcGeo.attributes.normal) srcGeo.deleteAttribute('normal');
      if (srcGeo.attributes.tangent) srcGeo.deleteAttribute('tangent');
      const welded = mergeVertices(srcGeo, 1e-4);
      srcGeo.dispose();
      welded.computeVertexNormals();
      welded.userData = { ...geom.userData, glbSmoothed: true, isSharedGlbResource: true };
      mesh.geometry = welded;
      return;
    }
    if (!geom.attributes.normal) {
      geom.computeVertexNormals();
    }
    geom.userData.glbSmoothed = true;
  } catch {
    if (!geom.attributes.normal) {
      geom.computeVertexNormals();
    }
    geom.userData.glbSmoothed = true;
  }
}

function markSharedGlbResources(root: THREE.Object3D): void {
  root.traverse((obj) => {
    obj.userData.isSharedGlbResource = true;
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry) {
      ensureSmoothGlbGeometry(mesh);
      mesh.geometry.userData.isSharedGlbResource = true;
    }
    const mat = (mesh as { material?: THREE.Material | THREE.Material[] }).material;
    if (mat) {
      const list = Array.isArray(mat) ? mat : [mat];
      list.forEach((m) => {
        m.userData.isSharedGlbResource = true;
        applyMaterialSmoothnessAndMipmaps(m, 16);
        const rec = m as unknown as Record<string, THREE.Texture | undefined>;
        for (const key of GLB_TEX_KEYS) {
          const tex = rec[key];
          if (tex) {
            tex.userData.isSharedTexture = true;
            tex.userData.isSharedGlbResource = true;
          }
        }
      });
    }
  });
}

function getSharedAccessoryGeometries() {
  const cache = getSharedAccessoryGeometries as unknown as {
    _geos?: {
      capCrown: THREE.BufferGeometry;
      capBrim: THREE.BufferGeometry;
      headsetEar: THREE.BufferGeometry;
      headsetBand: THREE.BufferGeometry;
      headsetMic: THREE.BufferGeometry;
      goggles: THREE.BufferGeometry;
      belt: THREE.BufferGeometry;
      vestPocket: THREE.BufferGeometry;
      lanyard: THREE.BufferGeometry;
      cameraBody: THREE.BufferGeometry;
      cameraLens: THREE.BufferGeometry;
      cameraGlass: THREE.BufferGeometry;
      cameraFlash: THREE.BufferGeometry;
      tabletBody: THREE.BufferGeometry;
      tabletScreen: THREE.BufferGeometry;
    };
  };
  if (cache._geos) return cache._geos;

  const capBrimGeo = new THREE.BoxGeometry(0.146, 0.009, 0.086, 12, 1, 6);
  const brimPos = capBrimGeo.attributes.position;
  for (let i = 0; i < brimPos.count; i++) {
    const bx = brimPos.getX(i);
    const by = brimPos.getY(i);
    const bz = brimPos.getZ(i);
    const nx = bx / 0.073;
    const nz = (bz + 0.043) / 0.086; // 0 = forehead attach, 1 = front tip
    // Round the front outer corners & curve the visor into a realistic arc
    const roundPull = nx * nx * nz * 0.024;
    const archDrop = -(nx * nx) * 0.017 * (0.35 + 0.65 * nz) - nz * 0.008;
    brimPos.setXYZ(i, bx * (1 - nz * 0.08), by + archDrop, bz - roundPull);
  }
  capBrimGeo.computeVertexNormals();

  const geos = {
    capCrown: new THREE.SphereGeometry(0.089, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52),
    capBrim: capBrimGeo,
    headsetEar: new THREE.CylinderGeometry(0.029, 0.029, 0.024, 24),
    headsetBand: new THREE.TorusGeometry(0.092, 0.007, 8, 24, Math.PI),
    headsetMic: new THREE.CapsuleGeometry(0.005, 0.062, 4, 12),
    goggles: new THREE.BoxGeometry(0.128, 0.034, 0.022),
    belt: new THREE.CylinderGeometry(0.49, 0.49, 0.14, 24),
    vestPocket: new THREE.BoxGeometry(0.2, 0.22, 0.08),
    lanyard: new THREE.BoxGeometry(0.14, 0.21, 0.03),
    cameraBody: new THREE.BoxGeometry(0.18, 0.12, 0.12),
    cameraLens: new THREE.CylinderGeometry(0.048, 0.054, 0.24, 24),
    cameraGlass: new THREE.CircleGeometry(0.042, 24),
    cameraFlash: new THREE.BoxGeometry(0.09, 0.06, 0.04),
    tabletBody: new THREE.BoxGeometry(0.28, 0.02, 0.2),
    tabletScreen: new THREE.PlaneGeometry(0.24, 0.16),
  };
  (Object.values(geos) as THREE.BufferGeometry[]).forEach((g) => {
    g.userData.isSharedGlbResource = true;
  });
  cache._geos = geos;
  return geos;
}

function hashSeed01(seed: number, salt: number): number {
  let x = (Math.imul(seed | 0, 374761393) + Math.imul(salt | 0, 668265263)) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  x = x ^ (x >>> 16);
  return (x >>> 0) / 4294967296;
}

export function getCharacterModelUrl(
  roleOrUrl: CharacterModelRole | string = 'driver'
): string {
  if (roleOrUrl in CHARACTER_MODELS) {
    return CHARACTER_MODELS[roleOrUrl as CharacterModelRole];
  }
  return roleOrUrl || CHARACTER_MODELS.driver;
}

export function getCachedCharacterGlbEntry(
  roleOrUrl: CharacterModelRole | string = 'driver'
): CachedGlbModelEntry | null {
  const url = getCharacterModelUrl(roleOrUrl);
  return cachedModelsByUrl.get(url) ?? null;
}

export function getCachedCharacterGlb(
  roleOrUrl: CharacterModelRole | string = 'driver'
): THREE.Group | null {
  return getCachedCharacterGlbEntry(roleOrUrl)?.scene ?? null;
}

export function hasCharacterGlbRecentlyFailed(
  roleOrUrl: CharacterModelRole | string = 'driver'
): boolean {
  const url = getCharacterModelUrl(roleOrUrl);
  const entry = loadErrorsByUrl.get(url);
  if (!entry) return false;
  return performance.now() - entry.timestamp < RETRY_COOLDOWN_MS;
}

export function getCharacterGlbLoadFailureReason(
  roleOrUrl: CharacterModelRole | string = 'driver'
): string {
  const url = getCharacterModelUrl(roleOrUrl);
  const errEntry = loadErrorsByUrl.get(url);
  if (errEntry) {
    const err = errEntry.error;
    const msg =
      err instanceof Error
        ? err.message
        : typeof err === 'string'
        ? err
        : err && typeof err === 'object' && 'type' in err
        ? String((err as { type?: unknown }).type)
        : String(err);
    return `erro ao carregar .glb (${url}): ${msg}`;
  }
  if (loadingPromisesByUrl.has(url)) {
    return `modelo .glb ainda em download (${url}); fallback temporário ativo`;
  }
  return `modelo .glb ainda não carregado em cache (${url})`;
}

const _loggedFallbackKeys = new Set<string>();
export function logPilotFallback(
  context: string,
  reason: string,
  details?: unknown
): void {
  const key = `${context}::${reason}`;
  if (_loggedFallbackKeys.size < 40 || !_loggedFallbackKeys.has(key)) {
    _loggedFallbackKeys.add(key);
    if (details !== undefined) {
      console.warn(`[PilotFallback] ${context} -> humano procedural. Motivo: ${reason}`, details);
    } else {
      console.warn(`[PilotFallback] ${context} -> humano procedural. Motivo: ${reason}`);
    }
  }
}

export function shouldUseGlbForCharacter(opts: {
  characterRole?: CharacterModelRole;
  isHeroPilot?: boolean;
  isBackgroundStatic?: boolean;
}): { allowed: boolean; reason?: string } {
  const isMobile = isMobileTouchDevice();
  if (!isMobile) {
    return { allowed: true };
  }
  if (opts.isHeroPilot || (!opts.isBackgroundStatic && opts.characterRole === 'driver')) {
    return { allowed: true };
  }
  return {
    allowed: false,
    reason: 'modo celular: NPC de fundo em LOD procedural leve',
  };
}

export function loadCharacterGlb(
  roleOrUrl: CharacterModelRole | string = 'driver'
): Promise<THREE.Group> {
  const url = getCharacterModelUrl(roleOrUrl);
  const cached = cachedModelsByUrl.get(url);
  if (cached) {
    return Promise.resolve(cached.scene);
  }
  const inFlight = loadingPromisesByUrl.get(url);
  if (inFlight) {
    return inFlight;
  }
  const recentErr = loadErrorsByUrl.get(url);
  if (recentErr && performance.now() - recentErr.timestamp < RETRY_COOLDOWN_MS) {
    return Promise.reject(recentErr.error);
  }

  const promise = new Promise<THREE.Group>((resolve, reject) => {
    gltfLoader.load(
      url,
      (gltf) => {
        const rootScene = gltf.scene || gltf.scenes?.[0];
        if (!rootScene) {
          const emptyErr = new Error(
            `Modelo .glb (${url}) carregado sem cena raiz (gltf.scene indefinido).`
          );
          loadErrorsByUrl.set(url, { error: emptyErr, timestamp: performance.now() });
          loadingPromisesByUrl.delete(url);
          console.error('[PilotGlbLoader] Falha ao carregar personagem .glb:', emptyErr);
          reject(emptyErr);
          return;
        }
        markSharedGlbResources(rootScene);
        let hasSkel = false;
        let meshCount = 0;
        rootScene.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) meshCount++;
          if ((o as THREE.SkinnedMesh).isSkinnedMesh || (o as THREE.Bone).isBone) {
            hasSkel = true;
          }
        });
        cachedModelsByUrl.set(url, {
          url,
          scene: rootScene,
          animations: gltf.animations || [],
          hasSkeleton: hasSkel,
        });
        loadErrorsByUrl.delete(url);
        loadingPromisesByUrl.delete(url);
        console.info(
          `[PilotGlbLoader] GLTFLoader carregou ${url} com sucesso (${meshCount} malhas, esqueleto=${hasSkel}, animações=${gltf.animations?.length ?? 0}).`
        );
        resolve(rootScene);
      },
      undefined,
      (error) => {
        loadErrorsByUrl.set(url, { error, timestamp: performance.now() });
        loadingPromisesByUrl.delete(url);
        console.error(`[PilotGlbLoader] Falha no GLTFLoader ao carregar ${url}:`, error);
        reject(error);
      }
    );
  });

  loadingPromisesByUrl.set(url, promise);
  return promise;
}

export function preloadAllCharacterModels(): Promise<void> {
  const uniqueUrls = Array.from(new Set(Object.values(CHARACTER_MODELS)));
  return Promise.allSettled(uniqueUrls.map((u) => loadCharacterGlb(u))).then(() => undefined);
}

export function getCachedCareerPilotGlb(): THREE.Group | null {
  return getCachedCharacterGlb('driver');
}

export function hasCareerPilotGlbRecentlyFailed(): boolean {
  return hasCharacterGlbRecentlyFailed('driver');
}

export function loadCareerPilotGlb(): Promise<THREE.Group> {
  return loadCharacterGlb('driver');
}

function detectBoneSide(name: string): 'L' | 'R' | null {
  const lower = name.toLowerCase();
  if (
    /(^|[._\-\s:])left([._\-\s:]|$)|mixamorig:?left|(^|[._\-])l([._\-](upper|fore|lower)?(arm|shoulder|clavicle|hand))|((upper|fore|lower)?(arm|shoulder|clavicle|hand))[._\-]l($|[._\-])/i.test(
      lower
    )
  ) {
    return 'L';
  }
  if (
    /(^|[._\-\s:])right([._\-\s:]|$)|mixamorig:?right|(^|[._\-])r([._\-](upper|fore|lower)?(arm|shoulder|clavicle|hand))|((upper|fore|lower)?(arm|shoulder|clavicle|hand))[._\-]r($|[._\-])/i.test(
      lower
    )
  ) {
    return 'R';
  }
  return null;
}

function discoverRigBones(root: THREE.Object3D): DiscoveredRigBones {
  const boneSet = new Set<THREE.Bone>();
  const skinnedMeshes: THREE.SkinnedMesh[] = [];

  root.traverse((obj) => {
    if ((obj as THREE.Bone).isBone) {
      boneSet.add(obj as THREE.Bone);
    }
    if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
      const sm = obj as THREE.SkinnedMesh;
      skinnedMeshes.push(sm);
      sm.skeleton?.bones?.forEach((b) => boneSet.add(b));
    }
  });

  const bones = Array.from(boneSet);
  let headBone: THREE.Bone | null = null;
  let neckBone: THREE.Bone | null = null;
  let spineBone: THREE.Bone | null = null;
  let armLBone: THREE.Bone | null = null;
  let armRBone: THREE.Bone | null = null;
  let forearmLBone: THREE.Bone | null = null;
  let forearmRBone: THREE.Bone | null = null;
  let clavicleLBone: THREE.Bone | null = null;
  let clavicleRBone: THREE.Bone | null = null;
  const fallbackUpperArms: THREE.Bone[] = [];

  for (const bone of bones) {
    const lower = bone.name.toLowerCase();
    const isEndLeaf = /end$|_end$|\.end$|nub$|leaf$|top$/i.test(lower);

    if (
      !headBone &&
      !isEndLeaf &&
      /\bhead\b|mixamorig:?head|cc_base_head|head/i.test(lower) &&
      !/forehead/i.test(lower)
    ) {
      headBone = bone;
      continue;
    }
    if (!neckBone && !isEndLeaf && /neck/i.test(lower)) {
      neckBone = bone;
      continue;
    }
    if (!spineBone && /spine2|upperchest|chest|spine1|spine/i.test(lower)) {
      spineBone = bone;
    }

    const side = detectBoneSide(bone.name);
    const isHandOrFinger =
      /hand|wrist|thumb|index|middle|ring|pinky|finger|metacarpal|carpal/i.test(lower);
    if (isHandOrFinger || isEndLeaf) continue;

    const isForearm = /forearm|lower[._\-\s]?arm|elbow/i.test(lower);
    const isClavicle =
      /clavicle|collar|shoulder/i.test(lower) && !/upper[._\-\s]?arm/i.test(lower);
    const isUpperArm =
      /upper[._\-\s]?arm|(^|[._\-\s:])arm([._\-\s:]|$)|leftarm|rightarm|arm_[lr]|arm\.[lr]/i.test(
        lower
      );

    if (isForearm) {
      if (side === 'L' && !forearmLBone) forearmLBone = bone;
      else if (side === 'R' && !forearmRBone) forearmRBone = bone;
    } else if (isClavicle) {
      if (side === 'L' && !clavicleLBone) clavicleLBone = bone;
      else if (side === 'R' && !clavicleRBone) clavicleRBone = bone;
    } else if (isUpperArm) {
      if (side === 'L' && !armLBone) armLBone = bone;
      else if (side === 'R' && !armRBone) armRBone = bone;
      else fallbackUpperArms.push(bone);
    }
  }

  if ((!armLBone || !armRBone) && fallbackUpperArms.length > 0) {
    for (const candidate of fallbackUpperArms) {
      candidate.getWorldPosition(_vPosA);
      if (_vPosA.x >= 0 && !armLBone) armLBone = candidate;
      else if (_vPosA.x < 0 && !armRBone) armRBone = candidate;
    }
  }

  if (!armLBone && clavicleLBone) {
    armLBone = clavicleLBone;
    clavicleLBone = null;
  }
  if (!armRBone && clavicleRBone) {
    armRBone = clavicleRBone;
    clavicleRBone = null;
  }

  return {
    bones,
    skinnedMeshes,
    headBone: headBone || neckBone,
    armLBone,
    armRBone,
    forearmLBone,
    forearmRBone,
    clavicleLBone,
    clavicleRBone,
    spineBone,
  };
}

function applyWorldDeltaRotationToBone(
  bone: THREE.Bone,
  deltaWorldQuat: THREE.Quaternion
): void {
  if (!bone.parent) {
    bone.quaternion.premultiply(deltaWorldQuat).normalize();
    return;
  }
  bone.getWorldQuaternion(_qBoneWorld);
  bone.parent.getWorldQuaternion(_qParentWorld);
  _qNewWorld.copy(deltaWorldQuat).multiply(_qBoneWorld);
  bone.quaternion.copy(_qParentWorld.invert().multiply(_qNewWorld)).normalize();
}

function findArmChildBone(
  armBone: THREE.Bone,
  preferredChild: THREE.Bone | null
): THREE.Bone | null {
  if (preferredChild && armBone.children.includes(preferredChild)) {
    return preferredChild;
  }
  const directBoneChild = armBone.children.find(
    (c): c is THREE.Bone => (c as THREE.Bone).isBone
  );
  if (directBoneChild) return directBoneChild;
  return preferredChild;
}

function lowerArmsFromTPose(
  modelRoot: THREE.Object3D,
  discovered: DiscoveredRigBones
): { armLSideSign: number; armRSideSign: number } {
  modelRoot.updateMatrixWorld(true);
  const torsoCenterX = discovered.spineBone
    ? discovered.spineBone.getWorldPosition(_vPosA).x
    : 0;

  const lowerSingleArm = (
    clavicleBone: THREE.Bone | null,
    armBone: THREE.Bone | null,
    forearmBone: THREE.Bone | null,
    defaultSideSign: number
  ): number => {
    if (!armBone) return defaultSideSign;

    const childBone = findArmChildBone(armBone, forearmBone);
    armBone.getWorldPosition(_vPosA);

    let sideSign = defaultSideSign;
    if (childBone) {
      childBone.getWorldPosition(_vPosB);
      _vDir.copy(_vPosB).sub(_vPosA);
      if (_vDir.lengthSq() > 1e-6) {
        _vDir.normalize();
        if (Math.abs(_vDir.x) > 0.12) {
          sideSign = Math.sign(_vDir.x);
        }
      } else {
        _vDir.set(defaultSideSign, 0, 0);
      }
    } else {
      sideSign =
        Math.abs(_vPosA.x - torsoCenterX) > 0.03
          ? Math.sign(_vPosA.x - torsoCenterX)
          : defaultSideSign;
      _vDir.set(sideSign, 0, 0);
    }

    if (_vDir.y > -0.72) {
      if (clavicleBone) {
        _vAxis.set(0, 0, -sideSign);
        _qDeltaWorld.setFromAxisAngle(_vAxis, 0.085);
        applyWorldDeltaRotationToBone(clavicleBone, _qDeltaWorld);
        modelRoot.updateMatrixWorld(true);
      }

      armBone.getWorldPosition(_vPosA);
      if (childBone) {
        childBone.getWorldPosition(_vPosB);
        _vDir.copy(_vPosB).sub(_vPosA);
        if (_vDir.lengthSq() > 1e-6) {
          _vDir.normalize();
        } else {
          _vDir.set(sideSign, 0, 0);
        }
      }

      _vTargetDir.set(sideSign * 0.17, -0.983, 0.07).normalize();
      _qDeltaWorld.setFromUnitVectors(_vDir, _vTargetDir);
      applyWorldDeltaRotationToBone(armBone, _qDeltaWorld);
      modelRoot.updateMatrixWorld(true);

      if (forearmBone) {
        const handChild = forearmBone.children.find(
          (c): c is THREE.Bone => (c as THREE.Bone).isBone
        );
        if (handChild) {
          forearmBone.getWorldPosition(_vPosA);
          handChild.getWorldPosition(_vPosB);
          _vDir.copy(_vPosB).sub(_vPosA);
          if (_vDir.lengthSq() > 1e-6) {
            _vDir.normalize();
            _vTargetDir.set(sideSign * 0.11, -0.94, 0.32).normalize();
            _qDeltaWorld.setFromUnitVectors(_vDir, _vTargetDir);
            applyWorldDeltaRotationToBone(forearmBone, _qDeltaWorld);
            modelRoot.updateMatrixWorld(true);
          }
        }
      }
    }

    return sideSign;
  };

  const armLSideSign = lowerSingleArm(
    discovered.clavicleLBone,
    discovered.armLBone,
    discovered.forearmLBone,
    1
  );
  const armRSideSign = lowerSingleArm(
    discovered.clavicleRBone,
    discovered.armRBone,
    discovered.forearmRBone,
    -1
  );

  return { armLSideSign, armRSideSign };
}

function getQuatRelativeToAncestor(
  node: THREE.Object3D | null,
  ancestor: THREE.Object3D
): THREE.Quaternion {
  const chain: THREE.Object3D[] = [];
  let cur: THREE.Object3D | null = node;
  while (cur && cur !== ancestor) {
    chain.push(cur);
    cur = cur.parent;
  }
  const q = new THREE.Quaternion();
  for (let i = chain.length - 1; i >= 0; i--) {
    q.multiply(chain[i].quaternion);
  }
  return q;
}

function getObjBoxCenterX(obj: THREE.Object3D | null): number {
  if (!obj) return 0;
  const box = new THREE.Box3().setFromObject(obj, true);
  if (box.isEmpty()) return 0;
  return (box.min.x + box.max.x) * 0.5;
}

function assignPairByBox3X(
  a: THREE.Object3D | null,
  b: THREE.Object3D | null
): { leftPlusX: THREE.Object3D | null; rightMinusX: THREE.Object3D | null } {
  if (a && b) {
    return getObjBoxCenterX(a) >= getObjBoxCenterX(b)
      ? { leftPlusX: a, rightMinusX: b }
      : { leftPlusX: b, rightMinusX: a };
  }
  const single = a || b;
  if (!single) return { leftPlusX: null, rightMinusX: null };
  return getObjBoxCenterX(single) >= 0
    ? { leftPlusX: single, rightMinusX: null }
    : { leftPlusX: null, rightMinusX: single };
}

function normalizeGlbNodeName(name: string): string {
  return name
    .toLowerCase()
    .replace(/^driver[:_]?/, '')
    .replace(/[^a-z0-9]/g, '');
}

/**
 * Builds articulated pivots for Piloto-v1.glb's modular DRIVER:* mesh hierarchy
 * (handling Three.js GLTFLoader colon-sanitized names like DRIVERhead_0 -> DRIVER:head_0)
 * using Box3 side detection (+X/-X) and joint pivots at neck, shoulders, waist, and hips.
 * Tolerant: uses whatever limb pieces exist, and only falls back if head OR torso is missing.
 */
function buildModularStaticPilotPivots(
  modelContainer: THREE.Object3D,
  poseMode: PilotGlbPoseMode
): ModularPilotPivots | null {
  modelContainer.updateMatrixWorld(true);

  const indexedNodes: { obj: THREE.Object3D; rawLower: string; norm: string }[] = [];
  modelContainer.traverse((obj) => {
    if (!obj.name) return;
    indexedNodes.push({
      obj,
      rawLower: obj.name.toLowerCase(),
      norm: normalizeGlbNodeName(obj.name),
    });
  });

  const usedObjs = new Set<THREE.Object3D>();
  const findPart = (
    exactOrSanitizedNames: string[],
    partialTokens: string[] = []
  ): THREE.Object3D | null => {
    // 1. Direct Three.js name lookup (handles both raw and ':' stripped variants)
    for (const candidate of exactOrSanitizedNames) {
      const variants = [candidate, candidate.replace(/:/g, '')];
      for (const v of variants) {
        const direct = modelContainer.getObjectByName(v);
        if (direct && !usedObjs.has(direct)) {
          usedObjs.add(direct);
          return direct;
        }
      }
    }
    // 2. Normalized exact/suffix match (tolerates prefix differences)
    const normCandidates = exactOrSanitizedNames.map(normalizeGlbNodeName);
    for (const entry of indexedNodes) {
      if (usedObjs.has(entry.obj)) continue;
      if (normCandidates.some((c) => entry.norm === c || entry.norm.endsWith(c))) {
        usedObjs.add(entry.obj);
        return entry.obj;
      }
    }
    // 3. Partial substring match
    for (const token of partialTokens) {
      const normToken = normalizeGlbNodeName(token);
      if (!normToken) continue;
      const match = indexedNodes.find(
        (entry) =>
          !usedObjs.has(entry.obj) &&
          (entry.rawLower.includes(token.toLowerCase()) || entry.norm.includes(normToken))
      );
      if (match) {
        usedObjs.add(match.obj);
        return match.obj;
      }
    }
    return null;
  };

  const pelvis = findPart(['DRIVER:polymsh_detached3_20', 'polymsh_detached3_20'], ['pelvis', 'hips']);
  const abdomen = findPart(['DRIVER:polymsh_detached2_13', 'polymsh_detached2_13'], ['abdomen', 'waist']);
  const chest = findPart(
    ['DRIVER:polymsh_detached4_11', 'polymsh_detached4_11'],
    ['chest', 'torso', 'upperbody', 'jacket']
  );
  const hans = findPart(['DRIVER:COLLARE_HANS1_12', 'COLLARE_HANS1_12'], ['hans', 'collar']);

  const headPart = findPart(['DRIVER:head_0', 'head_0'], ['head', 'face', 'rosto']);
  const helmetSub1 = findPart(['DRIVER:HELMET_SUB1_1', 'HELMET_SUB1_1']);
  const helmetSub0 = findPart(['DRIVER:HELMET_SUB0_2', 'HELMET_SUB0_2']);
  const visorGlassObj = findPart(
    ['DRIVER:HELMET_GLASS_SUB1_3', 'HELMET_GLASS_SUB1_3'],
    ['helmet_glass_sub1', 'visor_glass']
  );
  const visorStripObj = findPart(
    ['DRIVER:HELMET_GLASS_SUB0_4', 'HELMET_GLASS_SUB0_4'],
    ['helmet_glass_sub0', 'visor_strip']
  );
  const extraHelmets = indexedNodes
    .filter(
      (e) =>
        !usedObjs.has(e.obj) &&
        (e.rawLower.includes('helmet') || e.rawLower.includes('helemt'))
    )
    .map((e) => {
      usedObjs.add(e.obj);
      return e.obj;
    });
  const helmetParts = [helmetSub1, helmetSub0, visorGlassObj, visorStripObj, ...extraHelmets].filter(
    (o): o is THREE.Object3D => Boolean(o)
  );

  // Identify left (+X) vs right (-X) limb pieces from each mesh's Box3 X position
  const { leftPlusX: upperArmL, rightMinusX: upperArmR } = assignPairByBox3X(
    findPart(['DRIVER:polymsh_detached1_7', 'polymsh_detached1_7'], ['upperarm_l', 'upper_arm']),
    findPart(['DRIVER:polymsh_detached5_10', 'polymsh_detached5_10'], ['upperarm_r', 'upper_arm'])
  );
  const { leftPlusX: forearmL, rightMinusX: forearmR } = assignPairByBox3X(
    findPart(['DRIVER:polymsh_extracted_6', 'polymsh_extracted_6'], ['forearm_l', 'forearm']),
    findPart(['DRIVER:polymsh_extracted4_9', 'polymsh_extracted4_9'], ['forearm_r', 'forearm'])
  );
  const { leftPlusX: gloveL, rightMinusX: gloveR } = assignPairByBox3X(
    findPart(['DRIVER:polymsh_extracted3_5', 'polymsh_extracted3_5'], ['glove_l', 'hand_l', 'glove']),
    findPart(['DRIVER:polymsh_extracted5_8', 'polymsh_extracted5_8'], ['glove_r', 'hand_r', 'glove'])
  );

  const { leftPlusX: thighL, rightMinusX: thighR } = assignPairByBox3X(
    findPart(['DRIVER:Driver_Body_16', 'Driver_Body_16'], ['thigh_l', 'thigh', 'leg_l']),
    findPart(['DRIVER:Driver_Body1_19', 'Driver_Body1_19'], ['thigh_r', 'thigh', 'leg_r'])
  );
  const { leftPlusX: shinL, rightMinusX: shinR } = assignPairByBox3X(
    findPart(['DRIVER:polymsh_extracted8_15', 'polymsh_extracted8_15'], ['shin_l', 'calf_l', 'shin']),
    findPart(['DRIVER:polymsh_extracted6_18', 'polymsh_extracted6_18'], ['shin_r', 'calf_r', 'shin'])
  );
  const { leftPlusX: bootL, rightMinusX: bootR } = assignPairByBox3X(
    findPart(['DRIVER:polymsh_extracted9_14', 'polymsh_extracted9_14'], ['boot_l', 'foot_l', 'boot']),
    findPart(['DRIVER:polymsh_extracted7_17', 'polymsh_extracted7_17'], ['boot_r', 'foot_r', 'boot'])
  );

  // Tolerant validation: only fall back to procedural human if head OR torso is completely missing
  const hasRequiredHead = Boolean(headPart || helmetParts.length > 0);
  const hasRequiredTorso = Boolean(chest || abdomen || pelvis);
  if (!hasRequiredHead || !hasRequiredTorso) {
    const missingPieces = [
      !hasRequiredHead ? 'cabeça (head/helmet)' : null,
      !hasRequiredTorso ? 'tronco (chest/abdomen/pelvis)' : null,
    ]
      .filter(Boolean)
      .join(' e ');
    logPilotFallback(
      'buildModularStaticPilotPivots',
      `peças essenciais ausentes no .glb: ${missingPieces}`,
      {
        foundNodeCount: indexedNodes.length,
        sampleNodes: indexedNodes.slice(0, 10).map((n) => n.obj.name),
      }
    );
    return null;
  }

  if (!upperArmL || !upperArmR || !thighL || !thighR) {
    console.warn('[PilotGlbLoader] Aviso: algumas peças de membros não foram separadas; mantendo .glb com pivôs disponíveis.', {
      upperArmL: Boolean(upperArmL),
      upperArmR: Boolean(upperArmR),
      thighL: Boolean(thighL),
      thighR: Boolean(thighR),
    });
  }

  const headSocketCenter = new THREE.Vector3(0, 1.74, 0.22);
  let headSocketHeight = 0.61;
  if (headPart) {
    const hBox = new THREE.Box3().setFromObject(headPart, true);
    if (!hBox.isEmpty()) {
      hBox.getCenter(headSocketCenter);
      headSocketHeight = Math.max(0.25, hBox.max.y - hBox.min.y);
    }
  }

  let upperBodyPivot: THREE.Group | null = null;
  if (abdomen || chest) {
    const waistRef = abdomen || chest!;
    const wBox = new THREE.Box3().setFromObject(waistRef, true);
    const wCenter = wBox.getCenter(new THREE.Vector3());
    const waistWorld = new THREE.Vector3(wCenter.x, wBox.min.y + 0.06, wCenter.z - 0.04);
    modelContainer.updateMatrixWorld(true);
    modelContainer.worldToLocal(waistWorld);
    upperBodyPivot = new THREE.Group();
    upperBodyPivot.name = 'glb_modular_upperBody_pivot';
    upperBodyPivot.position.copy(waistWorld);
    modelContainer.add(upperBodyPivot);
    upperBodyPivot.updateMatrixWorld(true);
    [abdomen, chest, hans].forEach((part) => {
      if (part) upperBodyPivot!.attach(part);
    });
  }

  const headParent = upperBodyPivot || modelContainer;
  let headMountPivot: THREE.Group | null = null;
  let visorPivot: THREE.Group | null = null;
  if (headPart || helmetParts.length > 0) {
    const headBaseY = headPart
      ? new THREE.Box3().setFromObject(headPart, true).min.y + 0.08
      : headSocketCenter.y - 0.24;
    const headPivotWorld = new THREE.Vector3(
      headSocketCenter.x,
      headBaseY,
      headSocketCenter.z - 0.04
    );
    headParent.updateMatrixWorld(true);
    headParent.worldToLocal(headPivotWorld);
    headMountPivot = new THREE.Group();
    headMountPivot.name = 'glb_modular_head_pivot';
    headMountPivot.position.copy(headPivotWorld);
    headParent.add(headMountPivot);
    headMountPivot.updateMatrixWorld(true);
    if (headPart) headMountPivot.attach(headPart);

    helmetParts.forEach((hp) => {
      if (hp !== visorGlassObj && hp !== visorStripObj) {
        headMountPivot!.attach(hp);
      }
    });

    if (visorGlassObj || visorStripObj) {
      const visorWorld = new THREE.Vector3(
        headSocketCenter.x,
        headSocketCenter.y + 0.05,
        headSocketCenter.z + 0.01
      );
      headMountPivot.updateMatrixWorld(true);
      headMountPivot.worldToLocal(visorWorld);
      visorPivot = new THREE.Group();
      visorPivot.name = 'glb_visor_pivot';
      visorPivot.position.copy(visorWorld);
      headMountPivot.add(visorPivot);
      visorPivot.updateMatrixWorld(true);
      if (visorGlassObj) visorPivot.attach(visorGlassObj);
      if (visorStripObj) visorPivot.attach(visorStripObj);
    }
  }

  const buildArmChain = (
    side: 'L' | 'R',
    upper: THREE.Object3D | null,
    fore: THREE.Object3D | null,
    glove: THREE.Object3D | null
  ): { shoulder: THREE.Group | null; elbow: THREE.Group | null } => {
    if (!upper) return { shoulder: null, elbow: null };
    const uBox = new THREE.Box3().setFromObject(upper, true);
    if (uBox.isEmpty()) return { shoulder: null, elbow: null };
    const shoulderWorld = new THREE.Vector3(
      side === 'L' ? uBox.min.x + 0.11 : uBox.max.x - 0.11,
      uBox.max.y - 0.12,
      (uBox.min.z + uBox.max.z) * 0.5
    );
    headParent.updateMatrixWorld(true);
    headParent.worldToLocal(shoulderWorld);
    const shoulder = new THREE.Group();
    shoulder.name = `glb_modular_arm${side}_pivot`;
    shoulder.position.copy(shoulderWorld);
    headParent.add(shoulder);
    shoulder.updateMatrixWorld(true);
    shoulder.attach(upper);

    let elbow: THREE.Group | null = null;
    if (fore) {
      const fBox = new THREE.Box3().setFromObject(fore, true);
      if (!fBox.isEmpty()) {
        const fCenter = fBox.getCenter(new THREE.Vector3());
        const elbowWorld = new THREE.Vector3(
          side === 'L' ? fBox.min.x + 0.12 : fBox.max.x - 0.12,
          fBox.max.y - 0.08,
          fCenter.z
        );
        shoulder.updateMatrixWorld(true);
        shoulder.worldToLocal(elbowWorld);
        elbow = new THREE.Group();
        elbow.name = `glb_modular_forearm${side}_pivot`;
        elbow.position.copy(elbowWorld);
        shoulder.add(elbow);
        elbow.updateMatrixWorld(true);
        elbow.attach(fore);
        if (glove) elbow.attach(glove);
      } else {
        shoulder.attach(fore);
        if (glove) shoulder.attach(glove);
      }
    } else if (glove) {
      shoulder.attach(glove);
    }

    return { shoulder, elbow };
  };

  const buildLegChain = (
    side: 'L' | 'R',
    thigh: THREE.Object3D | null,
    shin: THREE.Object3D | null,
    boot: THREE.Object3D | null
  ): { hip: THREE.Group | null; knee: THREE.Group | null } => {
    if (!thigh) return { hip: null, knee: null };
    const tBox = new THREE.Box3().setFromObject(thigh, true);
    if (tBox.isEmpty()) return { hip: null, knee: null };
    const tCenter = tBox.getCenter(new THREE.Vector3());
    const hipWorld = new THREE.Vector3(tCenter.x, tBox.max.y - 0.12, tCenter.z);
    modelContainer.updateMatrixWorld(true);
    modelContainer.worldToLocal(hipWorld);
    const hip = new THREE.Group();
    hip.name = `glb_modular_hip${side}_pivot`;
    hip.position.copy(hipWorld);
    modelContainer.add(hip);
    hip.updateMatrixWorld(true);
    hip.attach(thigh);

    let knee: THREE.Group | null = null;
    if (shin) {
      const sBox = new THREE.Box3().setFromObject(shin, true);
      if (!sBox.isEmpty()) {
        const sCenter = sBox.getCenter(new THREE.Vector3());
        const kneeWorld = new THREE.Vector3(sCenter.x, sBox.max.y - 0.08, sCenter.z);
        hip.updateMatrixWorld(true);
        hip.worldToLocal(kneeWorld);
        knee = new THREE.Group();
        knee.name = `glb_modular_knee${side}_pivot`;
        knee.position.copy(kneeWorld);
        hip.add(knee);
        knee.updateMatrixWorld(true);
        knee.attach(shin);
        if (boot) knee.attach(boot);
      } else {
        hip.attach(shin);
        if (boot) hip.attach(boot);
      }
    } else if (boot) {
      hip.attach(boot);
    }

    return { hip, knee };
  };

  const { shoulder: armLPivot, elbow: forearmLPivot } = buildArmChain(
    'L',
    upperArmL,
    forearmL,
    gloveL
  );
  const { shoulder: armRPivot, elbow: forearmRPivot } = buildArmChain(
    'R',
    upperArmR,
    forearmR,
    gloveR
  );
  const { hip: hipLPivot, knee: kneeLPivot } = buildLegChain('L', thighL, shinL, bootL);
  const { hip: hipRPivot, knee: kneeRPivot } = buildLegChain('R', thighR, shinR, bootR);

  // Keep pelvis grounded under modelContainer
  if (pelvis && pelvis.parent !== modelContainer) {
    modelContainer.attach(pelvis);
  }

  if (poseMode === 'f1_seated' || poseMode === 'kart_seated') {
    const isKartPose = poseMode === 'kart_seated';
    // Authentic reclined Formula 1 monocoque (or upright Kart) driving posture:
    // Legs raised forward toward pedals, knees slightly bent, torso reclined back, arms on butterfly wheel
    if (upperBodyPivot) {
      upperBodyPivot.rotation.set(isKartPose ? -0.06 : -0.46, 0, 0);
    }
    if (headMountPivot) {
      headMountPivot.rotation.set(isKartPose ? 0.06 : 0.36, 0, 0);
    }
    if (armLPivot) {
      armLPivot.rotation.set(isKartPose ? -0.78 : -0.84, 0.14, -0.06);
    }
    if (forearmLPivot) {
      forearmLPivot.rotation.set(isKartPose ? -0.58 : -0.76, 0.08, 0.05);
    }
    if (armRPivot) {
      armRPivot.rotation.set(isKartPose ? -0.78 : -0.84, -0.14, 0.06);
    }
    if (forearmRPivot) {
      forearmRPivot.rotation.set(isKartPose ? -0.58 : -0.76, -0.08, -0.05);
    }
    if (hipLPivot) {
      hipLPivot.rotation.set(isKartPose ? -1.72 : -1.82, 0.03, 0.01);
    }
    if (kneeLPivot) {
      kneeLPivot.rotation.set(isKartPose ? 0.28 : 0.28, 0, 0);
    }
    if (hipRPivot) {
      hipRPivot.rotation.set(isKartPose ? -1.72 : -1.82, -0.03, -0.01);
    }
    if (kneeRPivot) {
      kneeRPivot.rotation.set(isKartPose ? 0.28 : 0.28, 0, 0);
    }
  } else if (poseMode === 'standing_t') {
    // T-pose option for Creator inspection when requested
    if (upperBodyPivot) {
      upperBodyPivot.rotation.set(-0.025, 0, 0);
    }
    if (headMountPivot) {
      headMountPivot.rotation.set(0.02, 0, 0);
    }
    if (armLPivot) {
      armLPivot.rotation.set(0, 0, 0);
    }
    if (forearmLPivot) {
      forearmLPivot.rotation.set(0, 0, 0);
    }
    if (armRPivot) {
      armRPivot.rotation.set(0, 0, 0);
    }
    if (forearmRPivot) {
      forearmRPivot.rotation.set(0, 0, 0);
    }
  } else {
    // Natural relaxed athletic standing stance with subtle forward torso/head poise
    if (upperBodyPivot) {
      upperBodyPivot.rotation.set(-0.025, 0.02, 0);
    }
    if (headMountPivot) {
      headMountPivot.rotation.set(0.02, -0.02, 0);
    }
    if (armLPivot) {
      armLPivot.rotation.set(-0.04, 0.03, -0.16);
    }
    if (forearmLPivot) {
      forearmLPivot.rotation.set(-0.18, 0, -0.04);
    }
    if (armRPivot) {
      armRPivot.rotation.set(-0.04, -0.03, 0.16);
    }
    if (forearmRPivot) {
      forearmRPivot.rotation.set(-0.18, 0, 0.04);
    }
    if (hipLPivot) {
      hipLPivot.rotation.set(-0.02, 0.05, 0.015);
    }
    if (kneeLPivot) {
      kneeLPivot.rotation.set(0.04, 0, 0);
    }
    if (hipRPivot) {
      hipRPivot.rotation.set(0.02, -0.05, -0.015);
    }
    if (kneeRPivot) {
      kneeRPivot.rotation.set(0.04, 0, 0);
    }
  }

  return {
    pelvisPart: pelvis || null,
    upperBodyPivot,
    headMountPivot,
    visorPivot,
    armLPivot,
    armRPivot,
    forearmLPivot,
    forearmRPivot,
    gloveLObj: gloveL || null,
    gloveRObj: gloveR || null,
    hipLPivot,
    hipRPivot,
    kneeLPivot,
    kneeRPivot,
    headSocketCenter,
    headSocketHeight,
  };
}

function getGlbVisorMaterialStyle(tint: VisorTint): { color: string; opacity: number } {
  switch (tint) {
    case 'gold':
      return { color: '#eab308', opacity: 0.9 };
    case 'blue':
      return { color: '#2563eb', opacity: 0.85 };
    case 'emerald':
      return { color: '#10b981', opacity: 0.85 };
    case 'clear':
      return { color: '#cbd5e1', opacity: 0.42 };
    default:
      return { color: '#020617', opacity: 0.88 };
  }
}

type PixelMapper = (
  r: number,
  g: number,
  b: number,
  a: number,
  u: number,
  v: number
) => [number, number, number, number];

function createRecoloredGlbTexture(
  sourceTex: THREE.Texture | null | undefined,
  mapper: PixelMapper,
  anisotropy: number,
  maxDim = 512,
  cacheKey?: string,
  postPainter?: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): THREE.CanvasTexture | null {
  if (cacheKey) {
    const cached = getCachedGlbTexture(cacheKey);
    if (cached) return cached;
  }

  const img = sourceTex?.image as
    | HTMLImageElement
    | HTMLCanvasElement
    | ImageBitmap
    | undefined;
  if (!img) return null;

  const srcW = (img as { width?: number }).width || 512;
  const srcH = (img as { height?: number }).height || 512;
  const scale = Math.min(1, maxDim / Math.max(srcW, srcH, 1));
  const w = Math.max(16, Math.round(srcW * scale));
  const h = Math.max(16, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.drawImage(img as CanvasImageSource, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  for (let y = 0; y < h; y++) {
    const v = y / Math.max(1, h - 1);
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const u = x / Math.max(1, w - 1);
      const [nr, ng, nb, na] = mapper(
        data[idx],
        data[idx + 1],
        data[idx + 2],
        data[idx + 3],
        u,
        v
      );
      data[idx] = Math.max(0, Math.min(255, nr));
      data[idx + 1] = Math.max(0, Math.min(255, ng));
      data[idx + 2] = Math.max(0, Math.min(255, nb));
      data[idx + 3] = Math.max(0, Math.min(255, na));
    }
  }
  ctx.putImageData(imgData, 0, 0);
  if (postPainter) {
    postPainter(ctx, w, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = sourceTex?.colorSpace || THREE.SRGBColorSpace;
  tex.flipY = sourceTex ? sourceTex.flipY : false;
  tex.wrapS = sourceTex?.wrapS ?? THREE.RepeatWrapping;
  tex.wrapT = sourceTex?.wrapT ?? THREE.RepeatWrapping;
  if (sourceTex && 'channel' in sourceTex) {
    tex.channel = sourceTex.channel;
  }
  applyTextureMipmapsAndAnisotropy(tex, anisotropy);
  if (cacheKey) {
    return storeCachedGlbTexture(cacheKey, tex);
  }
  return tex;
}

function createVisorStripTexture(
  accentHex: string,
  sponsorText: string,
  sourceTex: THREE.Texture | null | undefined,
  anisotropy: number,
  cacheKey?: string
): THREE.CanvasTexture {
  if (cacheKey) {
    const cached = getCachedGlbTexture(cacheKey);
    if (cached) return cached;
  }

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = accentHex || '#0f172a';
  ctx.fillRect(0, 0, 512, 128);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.fillRect(0, 96, 512, 32);

  if (sponsorText.trim()) {
    const bgCol = _cA.set(accentHex || '#0f172a');
    const bgLum = 0.299 * bgCol.r + 0.587 * bgCol.g + 0.114 * bgCol.b;
    ctx.fillStyle = bgLum > 0.55 ? '#0f172a' : '#f8fafc';
    ctx.font = '900 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(sponsorText.trim().slice(0, 14).toUpperCase(), 256, 62);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = sourceTex ? sourceTex.flipY : false;
  tex.wrapS = sourceTex?.wrapS ?? THREE.ClampToEdgeWrapping;
  tex.wrapT = sourceTex?.wrapT ?? THREE.ClampToEdgeWrapping;
  applyTextureMipmapsAndAnisotropy(tex, anisotropy);
  if (cacheKey) {
    return storeCachedGlbTexture(cacheKey, tex);
  }
  return tex;
}

const DIVERSE_SKIN_TONES = ['#f1c4a3', '#dfa378', '#c6865c', '#e6b894', '#8d5524'];
const DIVERSE_HAIR_COLORS = ['#1c1410', '#3a2618', '#0f172a', '#5e4328', '#713f12'];
const DIVERSE_HAIR_STYLES: CustomDriverProfile['hairStyle'][] = [
  'short',
  'buzz',
  'curly',
  'swept',
];

function resolveCharacterModelRole(options?: CareerPilotGlbOptions): CharacterModelRole {
  if (options?.characterRole) return options.characterRole;
  switch (options?.role) {
    case 'mechanic_pit_vest':
      return 'mechanic';
    case 'press_vest':
      return 'photographer';
    case 'team_jacket':
      return 'engineer';
    case 'casual':
      return 'fan';
    default:
      return 'driver';
  }
}

function resolveGlbVisualRole(
  characterRole: CharacterModelRole,
  explicitRole?: GlbCharacterRole
): GlbCharacterRole {
  if (explicitRole) return explicitRole;
  switch (characterRole) {
    case 'mechanic':
    case 'marshal':
      return 'mechanic_pit_vest';
    case 'photographer':
      return 'press_vest';
    case 'engineer':
    case 'teamPrincipal':
      return 'team_jacket';
    case 'fan':
      return 'casual';
    default:
      return 'driver';
  }
}

function resolveEffectiveDriverProfile(
  options: CareerPilotGlbOptions | undefined,
  seed: number,
  characterRole: CharacterModelRole
): CustomDriverProfile {
  if (options?.driver) return options.driver;
  const isSenna = Boolean(options?.isSenna);
  const suitPrimary = options?.suitColor || (isSenna ? '#dc2626' : '#0284c7');
  const suitSecondary = options?.secondaryColor || (isSenna ? '#facc15' : '#f8fafc');
  const helmetBase = options?.helmetColor || (isSenna ? '#facc15' : suitPrimary);
  const helmetAcc1 = options?.helmetAcc1 || (isSenna ? '#16a34a' : suitSecondary);
  const helmetAcc2 = options?.helmetAcc2 || (isSenna ? '#1e3a8a' : '#0f172a');
  const rawBody = options?.bodyType;
  const mappedBody: CustomDriverProfile['bodyType'] =
    rawBody === 'stocky' ? 'muscular' : rawBody || 'athletic';

  const fallbackSkin =
    DIVERSE_SKIN_TONES[Math.floor(hashSeed01(seed, 3) * DIVERSE_SKIN_TONES.length)] || '#dfa378';
  const fallbackHairColor =
    DIVERSE_HAIR_COLORS[Math.floor(hashSeed01(seed, 4) * DIVERSE_HAIR_COLORS.length)] || '#261b14';
  const fallbackHairStyle =
    DIVERSE_HAIR_STYLES[Math.floor(hashSeed01(seed, 5) * DIVERSE_HAIR_STYLES.length)] || 'short';

  const variedHeightCm =
    options?.heightCm ??
    (characterRole === 'driver' && isSenna
      ? 175
      : Math.round(175 * (0.95 + hashSeed01(seed, 1) * 0.1)));

  return {
    firstName: isSenna ? 'Ayrton' : 'Driver',
    lastName: isSenna ? 'Senna' : 'GP',
    nickname: isSenna ? 'Senna' : 'Pilot',
    nationality: 'Brasil',
    countryCode: 'BR',
    flagColors: ['#16a34a', '#facc15', '#1d4ed8'],
    startingAge: 24,
    faceShape: options?.faceShape || 'oval',
    skinTone: options?.skinTone || (isSenna ? '#dfa378' : fallbackSkin),
    hairStyle: options?.hairStyle || (isSenna ? 'curly' : fallbackHairStyle),
    hairColor: options?.hairColor || (isSenna ? '#261b14' : fallbackHairColor),
    eyeColor: options?.eyeColor || '#3b2010',
    heightCm: variedHeightCm,
    bodyType: mappedBody,
    helmet: {
      baseColor: helmetBase,
      accentColor1: helmetAcc1,
      accentColor2: helmetAcc2,
      pattern: options?.helmetPattern || (isSenna ? 'bands' : 'chevron'),
      visorTint: 'smoke',
      sponsorText: options?.sponsorText || (isSenna ? 'NACIONAL' : ''),
      showFlag: true,
      showNumber: true,
    },
    suit: {
      primaryColor: suitPrimary,
      secondaryColor: suitSecondary,
      sleeveStyle: 'striped',
      gloveColor: options?.gloveColor || (isSenna ? '#f8fafc' : suitPrimary),
      bootColor: options?.bootColor || '#0f172a',
      sponsorText: options?.sponsorText || '',
      showDriverName: false,
      showFlag: false,
    },
    carNumber: options?.carNumber || '12',
  };
}

function attachNonDriverHeadAccessories(
  headTarget: THREE.Object3D,
  options: CareerPilotGlbOptions | undefined,
  characterRole: CharacterModelRole,
  accentHex: string
): void {
  const geos = getSharedAccessoryGeometries();
  const useCap = Boolean(options?.hasCap);
  const useHeadset = Boolean(
    options?.hasHeadset ?? (characterRole === 'mechanic' || characterRole === 'marshal')
  );
  const useGoggles = Boolean(options?.hasGoggles);

  if (useCap) {
    const capMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.62 });
    const capCrown = new THREE.Mesh(geos.capCrown, capMat);
    capCrown.scale.set(0.95, 0.98, 1.15);
    capCrown.position.set(0, 0.076, -0.004);
    const brim = new THREE.Mesh(geos.capBrim, capMat);
    brim.position.set(0, 0.080, 0.088);
    brim.rotation.x = 0.08;
    headTarget.add(capCrown, brim);
  }
  if (useHeadset) {
    const hsMat = new THREE.MeshStandardMaterial({
      color: '#020617',
      roughness: 0.4,
      metalness: 0.4,
    });
    const earL = new THREE.Mesh(geos.headsetEar, hsMat);
    earL.rotation.z = Math.PI / 2;
    earL.position.set(-0.088, 0.036, -0.008);
    const earR = new THREE.Mesh(geos.headsetEar, hsMat);
    earR.rotation.z = Math.PI / 2;
    earR.position.set(0.088, 0.036, -0.008);
    const band = new THREE.Mesh(geos.headsetBand, hsMat);
    band.position.set(0, 0.048, -0.004);
    const mic = new THREE.Mesh(geos.headsetMic, hsMat);
    mic.rotation.x = Math.PI / 2;
    mic.position.set(-0.062, 0.002, 0.072);
    mic.userData.glbHighOnly = true;
    headTarget.add(earL, earR, band, mic);
  }
  if (useGoggles) {
    const goggles = new THREE.Mesh(
      geos.goggles,
      new THREE.MeshStandardMaterial({
        color: '#e0f2fe',
        transparent: true,
        opacity: 0.55,
        roughness: 0.1,
        metalness: 0.15,
      })
    );
    goggles.position.set(0, 0.054, 0.094);
    goggles.userData.glbHighOnly = true;
    headTarget.add(goggles);
  }
}

function customizeGlbPilotAppearance(
  modelContainer: THREE.Object3D,
  pivots: ModularPilotPivots,
  driver: CustomDriverProfile,
  helmetOn: boolean,
  anisotropy: number,
  headFactory?: (driver: CustomDriverProfile) => THREE.Group,
  options?: CareerPilotGlbOptions,
  characterRole: CharacterModelRole = 'driver',
  visualRole: GlbCharacterRole = 'driver'
): THREE.Group | null {
  const role: GlbCharacterRole = visualRole;
  const isMechanicWorkwear = role === 'mechanic_pit_vest';
  const isPressVest = role === 'press_vest';
  const isNonRacer = characterRole !== 'driver' || role !== 'driver';
  const effectiveHelmetOn = characterRole === 'driver' ? helmetOn : false;
  const texDim = options?.textureDim ?? (options?.driver || options?.teamLivery ? 512 : 256);

  const suitPrimary = _cA.set(driver.suit.primaryColor || '#dc2626').clone();
  const suitSecondary = _cB.set(driver.suit.secondaryColor || '#f8fafc').clone();
  const gloveCol = _cC
    .set(
      isMechanicWorkwear
        ? '#111827'
        : isNonRacer
        ? driver.skinTone
        : driver.suit.gloveColor || '#f8fafc'
    )
    .clone();
  const bootCol = new THREE.Color(isNonRacer ? '#090d16' : driver.suit.bootColor || '#0f172a');
  const pantsCol = new THREE.Color(
    options?.pantsColor || (isNonRacer ? '#0f172a' : driver.suit.primaryColor || '#dc2626')
  );
  const helmetBase = new THREE.Color(driver.helmet.baseColor || '#facc15');
  const helmetAcc1 = new THREE.Color(driver.helmet.accentColor1 || '#16a34a');
  const helmetAcc2 = new THREE.Color(driver.helmet.accentColor2 || '#1d4ed8');
  const skinCol = new THREE.Color(driver.skinTone || '#dfa378');

  let suitTexCache: THREE.CanvasTexture | null = null;
  let pantsTexCache: THREE.CanvasTexture | null = null;
  let forearmTexCache: THREE.CanvasTexture | null = null;
  let bootTexCache: THREE.CanvasTexture | null = null;
  let gloveTexCache: THREE.CanvasTexture | null = null;
  let helmetTexCache: THREE.CanvasTexture | null = null;
  let faceTexCache: THREE.CanvasTexture | null = null;
  let stripTexCache: THREE.CanvasTexture | null = null;

  const mapSuitPixel = (
    targetMain: THREE.Color,
    targetAccent: THREE.Color,
    r: number,
    g: number,
    b: number,
    a: number
  ): [number, number, number, number] => {
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    const sat = maxC > 0 ? (maxC - minC) / maxC : 0;

    if (lum < 0.14) {
      return [r, g, b, a];
    }
    const shade = THREE.MathUtils.clamp(lum * 1.18, 0.28, 1.14);
    const useAccent = sat > 0.34 && lum > 0.22;
    const base = useAccent ? targetAccent : targetMain;
    return [
      Math.round(base.r * 255 * shade),
      Math.round(base.g * 255 * shade),
      Math.round(base.b * 255 * shade),
      a,
    ];
  };

  const sleeveStyle = driver.suit.sleeveStyle;

  const hasCustomDriverProfile = Boolean(options?.driver && characterRole === 'driver');
  const shouldUseCustomHead = !effectiveHelmetOn && Boolean(headFactory && pivots.headMountPivot);

  modelContainer.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;

    const origMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    if (!origMat) return;
    const matNameLower = (origMat.name || '').toLowerCase();
    // GLTFLoader places mesh (Object_*) under the DRIVER* parent group, so inspect mesh, parent, and material names
    const meshNorm = normalizeGlbNodeName(mesh.name || '');
    const parentNorm = normalizeGlbNodeName(mesh.parent?.name || '');
    const matchesExactOrSuffix = (key: string) =>
      meshNorm === key ||
      meshNorm.endsWith(key) ||
      parentNorm === key ||
      parentNorm.endsWith(key);

    const isHelmetMesh =
      parentNorm.includes('helmet') ||
      parentNorm.includes('helemt') ||
      meshNorm.includes('helmet') ||
      matNameLower.includes('helemt') ||
      matNameLower.includes('helmet');
    const isFaceMesh =
      matchesExactOrSuffix('head0') ||
      /\bhead\b/i.test(`${mesh.name || ''} ${mesh.parent?.name || ''}`) ||
      matNameLower.includes('driver_face') ||
      matNameLower.includes('face');
    const isVisorGlass =
      matchesExactOrSuffix('helmetglasssub13') ||
      parentNorm.includes('helmetglasssub1') ||
      matNameLower === 'rt_helmet_glass';
    const isVisorStrip =
      matchesExactOrSuffix('helmetglasssub04') ||
      parentNorm.includes('helmetglasssub0') ||
      matNameLower === 'rt_helmet_strip';
    const isHelmetShell =
      parentNorm.includes('helmetsub0') ||
      parentNorm.includes('helmetsub1') ||
      matNameLower === 'rt_helemt' ||
      matNameLower === 'rt_helemt_trasparent';
    const isBoot =
      matchesExactOrSuffix('polymshextracted914') ||
      matchesExactOrSuffix('polymshextracted717') ||
      parentNorm.includes('boot');
    const isGlove =
      matchesExactOrSuffix('polymshextracted35') ||
      matchesExactOrSuffix('polymshextracted58') ||
      matNameLower === 'rt_gloves';
    const isForearm =
      matchesExactOrSuffix('polymshextracted6') ||
      matchesExactOrSuffix('polymshextracted49') ||
      parentNorm.includes('forearm');
    const isPantsPart =
      matchesExactOrSuffix('driverbody16') ||
      matchesExactOrSuffix('driverbody119') ||
      matchesExactOrSuffix('polymshextracted815') ||
      matchesExactOrSuffix('polymshextracted618') ||
      matchesExactOrSuffix('polymshdetached320');
    const isHans =
      parentNorm.includes('collarehans') ||
      parentNorm.includes('hans') ||
      matNameLower === 'rt_hans';

    if (isHans && isNonRacer) {
      mesh.visible = false;
      return;
    }

    if (!effectiveHelmetOn && isHelmetMesh) {
      mesh.visible = false;
      return;
    }
    if (!effectiveHelmetOn && isFaceMesh) {
      // Hide DRIVER:head_0 only when mounting custom sculpted headFactory; otherwise keep RT_DRIVER_Face visible
      mesh.visible = !shouldUseCustomHead;
      if (!mesh.visible) return;
    }
    if (effectiveHelmetOn && (isHelmetMesh || isFaceMesh)) {
      mesh.visible = true;
    }

    const std = origMat.clone() as THREE.MeshStandardMaterial;
    delete std.userData.isSharedGlbResource;
    applyMaterialSmoothnessAndMipmaps(std, anisotropy);

    // For role/team variants outside the player Creator, preserve RT_DRIVER_Face, helmet, visor, gloves, and HANS untouched
    if (!hasCustomDriverProfile && (isVisorGlass || isVisorStrip || isHelmetShell || isFaceMesh || isGlove || isHans)) {
      mesh.material = std;
      return;
    }

    if (isVisorGlass) {
      const visorStyle = getGlbVisorMaterialStyle(driver.helmet.visorTint);
      const visorMat = new THREE.MeshStandardMaterial({
        name: 'custom_glb_visor',
        color: visorStyle.color,
        roughness: 0.08,
        metalness: 0.48,
        transparent: true,
        opacity: options?.visorOpen ? Math.min(0.45, visorStyle.opacity) : visorStyle.opacity,
        envMapIntensity: 1.15,
      });
      mesh.material = visorMat;
      return;
    }

    if (isVisorStrip) {
      const sKey = `strip|${driver.helmet.accentColor1}|${driver.helmet.sponsorText}|${texDim}`;
      if (!stripTexCache) {
        stripTexCache = createVisorStripTexture(
          driver.helmet.accentColor1 || '#0f172a',
          driver.helmet.sponsorText || '',
          std.map,
          anisotropy,
          sKey
        );
      }
      std.map = stripTexCache;
      std.color.set('#ffffff');
      std.roughness = 0.28;
      std.needsUpdate = true;
      mesh.material = std;
      return;
    }

    if (isHelmetShell) {
      const pat = driver.helmet.pattern;
      const hKey = `helmet|${driver.helmet.baseColor}|${driver.helmet.accentColor1}|${driver.helmet.accentColor2}|${pat}|${texDim}`;
      if (!helmetTexCache && std.map) {
        helmetTexCache = createRecoloredGlbTexture(
          std.map,
          (r, g, b, a, u, v) => {
            const maxC = Math.max(r, g, b);
            const minC = Math.min(r, g, b);
            const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
            const sat = maxC > 0 ? (maxC - minC) / maxC : 0;
            if (lum < 0.15) return [r, g, b, a];

            let target = helmetBase;
            if (sat > 0.26 && lum > 0.2) {
              if (pat === 'split') {
                target = u < 0.5 ? helmetAcc1 : helmetAcc2;
              } else if (pat === 'chevron') {
                target = v > 0.48 ? helmetAcc2 : helmetAcc1;
              } else {
                target = r > b ? helmetAcc1 : helmetAcc2;
              }
            } else {
              if (pat === 'bands' && v > 0.44 && v < 0.58) {
                target = helmetAcc1;
              } else if (pat === 'bands' && v >= 0.58 && v < 0.67) {
                target = helmetAcc2;
              } else if (pat === 'split' && u > 0.52) {
                target = helmetAcc1;
              } else if (
                pat === 'chevron' &&
                Math.abs(v - 0.5 - Math.abs(u - 0.5) * 0.45) < 0.08
              ) {
                target = helmetAcc1;
              } else if (
                pat === 'star' &&
                (u - 0.5) * (u - 0.5) + (v - 0.42) * (v - 0.42) < 0.022
              ) {
                target = helmetAcc2;
              } else if (
                pat === 'flames' &&
                v > 0.58 + Math.sin(u * Math.PI * 6) * 0.08
              ) {
                target = helmetAcc1;
              }
            }

            const shade = THREE.MathUtils.clamp(lum * 1.15, 0.35, 1.15);
            return [
              Math.round(target.r * 255 * shade),
              Math.round(target.g * 255 * shade),
              Math.round(target.b * 255 * shade),
              a,
            ];
          },
          anisotropy,
          texDim,
          hKey
        );
      }
      if (helmetTexCache) {
        std.map = helmetTexCache;
      }
      std.color.set('#ffffff');
      std.roughness = 0.22;
      std.metalness = 0.14;
      std.envMapIntensity = 0.92;
      std.needsUpdate = true;
      mesh.material = std;
      return;
    }

    if (isFaceMesh) {
      const fKey = `face|${driver.skinTone}|${texDim}`;
      if (!faceTexCache && std.map) {
        faceTexCache = createRecoloredGlbTexture(
          std.map,
          (r, g, b, a) => {
            const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
            const maxC = Math.max(r, g, b);
            const minC = Math.min(r, g, b);
            const sat = maxC > 0 ? (maxC - minC) / maxC : 0;
            if (lum < 0.18 || (lum > 0.82 && sat < 0.12)) {
              return [r, g, b, a];
            }
            const shade = THREE.MathUtils.clamp(lum * 1.12, 0.32, 1.12);
            return [
              Math.round(skinCol.r * 255 * shade),
              Math.round(skinCol.g * 255 * shade),
              Math.round(skinCol.b * 255 * shade),
              a,
            ];
          },
          anisotropy,
          texDim,
          fKey
        );
      }
      if (faceTexCache) std.map = faceTexCache;
      std.color.set('#ffffff');
      std.needsUpdate = true;
      mesh.material = std;
      return;
    }

    if (isGlove) {
      const gHex = `#${gloveCol.getHexString()}`;
      const gKey = `glove|${gHex}|${driver.suit.secondaryColor}|${texDim}`;
      if (!gloveTexCache && std.map) {
        gloveTexCache = createRecoloredGlbTexture(
          std.map,
          (r, g, b, a) => mapSuitPixel(gloveCol, suitSecondary, r, g, b, a),
          anisotropy,
          texDim,
          gKey
        );
      }
      if (gloveTexCache) std.map = gloveTexCache;
      std.color.set('#ffffff');
      std.needsUpdate = true;
      mesh.material = std;
      return;
    }

    if (isBoot) {
      const bHex = `#${bootCol.getHexString()}`;
      const bKey = `boot|${bHex}|${driver.suit.secondaryColor}|${texDim}`;
      if (!bootTexCache && std.map) {
        bootTexCache = createRecoloredGlbTexture(
          std.map,
          (r, g, b, a) => mapSuitPixel(bootCol, suitSecondary, r, g, b, a),
          anisotropy,
          texDim,
          bKey
        );
      }
      if (bootTexCache) std.map = bootTexCache;
      std.color.set('#ffffff');
      std.needsUpdate = true;
      mesh.material = std;
      return;
    }

    if (isHans) {
      std.color.set('#1e293b');
      std.roughness = 0.34;
      std.metalness = 0.2;
      std.needsUpdate = true;
      mesh.material = std;
      return;
    }

    // Separate cargo/work pants for mechanics, engineers, press, and casual characters
    if (isNonRacer && isPantsPart) {
      const pHex = `#${pantsCol.getHexString()}`;
      const pKey = `pants|${pHex}|${texDim}`;
      if (!pantsTexCache && std.map) {
        pantsTexCache = createRecoloredGlbTexture(
          std.map,
          (r, g, b, a) => {
            const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
            if (lum < 0.13) return [r, g, b, a];
            const shade = THREE.MathUtils.clamp(lum * 1.08, 0.3, 1.08);
            return [
              Math.round(pantsCol.r * 255 * shade),
              Math.round(pantsCol.g * 255 * shade),
              Math.round(pantsCol.b * 255 * shade),
              a,
            ];
          },
          anisotropy,
          texDim,
          pKey
        );
      }
      if (pantsTexCache) std.map = pantsTexCache;
      std.color.set('#ffffff');
      std.roughness = 0.72;
      std.needsUpdate = true;
      mesh.material = std;
      return;
    }

    // Short-sleeve exposed skin forearms for pit mechanics!
    if (isMechanicWorkwear && isForearm) {
      const fKey = `skin_forearm|${driver.skinTone}|${texDim}`;
      if (!forearmTexCache && std.map) {
        forearmTexCache = createRecoloredGlbTexture(
          std.map,
          (r, g, b, a) => {
            const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
            const shade = THREE.MathUtils.clamp(0.76 + lum * 0.34, 0.52, 1.12);
            return [
              Math.round(skinCol.r * 255 * shade),
              Math.round(skinCol.g * 255 * shade),
              Math.round(skinCol.b * 255 * shade),
              a,
            ];
          },
          anisotropy,
          texDim,
          fKey
        );
      }
      if (forearmTexCache) std.map = forearmTexCache;
      std.color.set('#ffffff');
      std.roughness = 0.62;
      std.needsUpdate = true;
      mesh.material = std;
      return;
    }

    if (isForearm && sleeveStyle !== 'solid' && !isNonRacer) {
      const faKey = `forearm|${driver.suit.primaryColor}|${driver.suit.secondaryColor}|${sleeveStyle}|${texDim}`;
      if (!forearmTexCache && std.map) {
        forearmTexCache = createRecoloredGlbTexture(
          std.map,
          (r, g, b, a, _u, v) => {
            const isCuffBand =
              (sleeveStyle === 'cuffed' && v > 0.65) ||
              (sleeveStyle === 'striped' && v > 0.35 && v < 0.62);
            return mapSuitPixel(
              isCuffBand ? suitSecondary : suitPrimary,
              suitSecondary,
              r,
              g,
              b,
              a
            );
          },
          anisotropy,
          texDim,
          faKey
        );
      }
      if (forearmTexCache) std.map = forearmTexCache;
      std.color.set('#ffffff');
      std.needsUpdate = true;
      mesh.material = std;
      return;
    }

    // Main chest / shirt / utility vest / jacket / racing suit
    const livery = options?.teamLivery;
    const liveryKey = livery ? getTeamTextureReuseKey(livery) : 'none';
    const mainKey = `chest|${role}|${driver.suit.primaryColor}|${driver.suit.secondaryColor}|${liveryKey}|${texDim}`;
    if (!suitTexCache && std.map) {
      suitTexCache = createRecoloredGlbTexture(
        std.map,
        (r, g, b, a, _u, v) => {
          if (isMechanicWorkwear) {
            // Polo shirt underneath + team utility vest + bright safety stripe band
            const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
            if (lum < 0.13) return [r, g, b, a];
            const shade = THREE.MathUtils.clamp(lum * 1.15, 0.32, 1.12);
            if (v > 0.44 && v < 0.52) {
              // High-vis lime reflective safety stripe across mechanic vest
              return [
                Math.round(0.75 * 255 * shade),
                Math.round(0.95 * 255 * shade),
                Math.round(0.39 * 255 * shade),
                a,
              ];
            }
            const base = v > 0.30 && v < 0.68 ? suitSecondary : suitPrimary;
            return [
              Math.round(base.r * 255 * shade),
              Math.round(base.g * 255 * shade),
              Math.round(base.b * 255 * shade),
              a,
            ];
          }
          return mapSuitPixel(suitPrimary, suitSecondary, r, g, b, a);
        },
        anisotropy,
        texDim,
        mainKey,
        livery
          ? (ctx, w, h) => {
              // Overlay subtle stylized team sponsor, emblem & motor patches onto suit/mechanic texture
              const patches = [
                { cx: w * 0.28, cy: h * 0.36 },
                { cx: w * 0.72, cy: h * 0.36 },
                { cx: w * 0.5, cy: h * 0.64 },
              ];
              patches.forEach(({ cx, cy }) => {
                drawStylizedSponsorWordmark(
                  ctx,
                  livery.sponsors.primary,
                  cx,
                  cy,
                  w * 0.24,
                  h * 0.08,
                  '#0b101b',
                  '#f8fafc',
                  livery.colors.accent,
                  true
                );
                drawLiveryEmblem(
                  ctx,
                  livery.emblem,
                  cx - w * 0.09,
                  cy + h * 0.08,
                  Math.min(w, h) * 0.024,
                  livery.colors.secondary,
                  livery.colors.accent
                );
                drawMotorBadge(
                  ctx,
                  livery.engine,
                  cx + w * 0.04,
                  cy + h * 0.08,
                  w * 0.14,
                  h * 0.045,
                  '#0b101b',
                  livery.colors.accent
                );
              });
            }
          : undefined
      );
    }
    if (suitTexCache) std.map = suitTexCache;
    std.color.set('#ffffff');
    std.roughness = isNonRacer ? 0.64 : 0.56;
    std.needsUpdate = true;
    mesh.material = std;
  });

  // Add subtle 3D utility belt / vest pockets / credential lanyard using shared geometries (High LOD detail)
  const accessoryGeos = getSharedAccessoryGeometries();
  if ((isMechanicWorkwear || isPressVest) && pivots.upperBodyPivot) {
    const beltMat = new THREE.MeshStandardMaterial({ color: '#090d16', roughness: 0.72 });
    const belt = new THREE.Mesh(accessoryGeos.belt, beltMat);
    belt.scale.z = 0.72;
    belt.position.set(0, 0.08, 0.02);
    belt.userData.glbHighOnly = true;
    pivots.upperBodyPivot.add(belt);

    const pocketMat = new THREE.MeshStandardMaterial({
      color: isPressVest ? '#334155' : driver.suit.secondaryColor || '#f59e0b',
      roughness: 0.6,
    });
    [-0.24, 0.24].forEach((px) => {
      const pocket = new THREE.Mesh(accessoryGeos.vestPocket, pocketMat);
      pocket.position.set(px, 0.34, 0.36);
      pocket.userData.glbHighOnly = true;
      pivots.upperBodyPivot!.add(pocket);
    });
  }

  if (
    (characterRole === 'teamPrincipal' ||
      characterRole === 'engineer' ||
      characterRole === 'photographer') &&
    pivots.upperBodyPivot
  ) {
    const badgeColor =
      characterRole === 'photographer'
        ? '#38bdf8'
        : characterRole === 'teamPrincipal'
        ? '#facc15'
        : '#f8fafc';
    const lanyard = new THREE.Mesh(
      accessoryGeos.lanyard,
      new THREE.MeshStandardMaterial({ color: badgeColor, roughness: 0.35 })
    );
    lanyard.position.set(0.11, 0.56, 0.35);
    lanyard.userData.glbHighOnly = true;
    pivots.upperBodyPivot.add(lanyard);
  }

  // Cover shoulder and hip joint seams cleanly with anatomical 24-seg fabric-mapped caps/cuffs
  try {
    const seamGeos = getSharedGlbSeamGeometries();
    const fabricMaps = getSharedGlbSuitFabricMaps(anisotropy);
    const shoulderCoverMat = new THREE.MeshStandardMaterial({
      color: suitPrimary,
      normalMap: fabricMaps.normalMap,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughnessMap: fabricMaps.roughnessMap,
      roughness: isNonRacer ? 0.64 : 0.56,
      metalness: 0.05,
    });
    const hipCoverMat = new THREE.MeshStandardMaterial({
      color: isNonRacer ? pantsCol : suitPrimary,
      normalMap: fabricMaps.normalMap,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughnessMap: fabricMaps.roughnessMap,
      roughness: isNonRacer ? 0.72 : 0.56,
      metalness: 0.04,
    });

    const addShoulderSeamCover = (armPivot: THREE.Group | null, sideSign: -1 | 1) => {
      if (!armPivot) return;
      const cap = new THREE.Mesh(seamGeos.shoulderBall, shoulderCoverMat);
      cap.scale.set(1.05, 0.92, 0.98);
      cap.position.set(sideSign * 0.03, -0.02, 0);
      cap.castShadow = true;
      const cuff = new THREE.Mesh(seamGeos.shoulderCuff, shoulderCoverMat);
      cuff.rotation.z = sideSign * 0.22;
      cuff.position.set(sideSign * 0.06, -0.09, 0);
      cuff.userData.glbHighOnly = true;
      armPivot.add(cap, cuff);
    };
    addShoulderSeamCover(pivots.armLPivot, 1);
    addShoulderSeamCover(pivots.armRPivot, -1);

    const addHipSeamCover = (hipPivot: THREE.Group | null, sideSign: -1 | 1) => {
      if (!hipPivot) return;
      const hipCap = new THREE.Mesh(seamGeos.hipBall, hipCoverMat);
      hipCap.scale.set(1.06, 0.9, 1.04);
      hipCap.position.set(sideSign * 0.02, -0.04, 0);
      hipCap.castShadow = true;
      const hipCuff = new THREE.Mesh(seamGeos.hipCuff, hipCoverMat);
      hipCuff.position.set(0, -0.1, 0);
      hipCuff.userData.glbHighOnly = true;
      hipPivot.add(hipCap, hipCuff);
    };
    addHipSeamCover(pivots.hipLPivot, 1);
    addHipSeamCover(pivots.hipRPivot, -1);

    if (pivots.pelvisPart && pivots.pelvisPart.parent) {
      const pelvisSkirt = new THREE.Mesh(seamGeos.pelvisBridge, hipCoverMat);
      pelvisSkirt.scale.set(1.05, 1.0, 0.74);
      pelvisSkirt.userData.glbHighOnly = true;
      const pBox = new THREE.Box3().setFromObject(pivots.pelvisPart, true);
      if (!pBox.isEmpty()) {
        const pCenter = pBox.getCenter(new THREE.Vector3());
        pivots.pelvisPart.parent.updateMatrixWorld(true);
        pivots.pelvisPart.parent.worldToLocal(pCenter);
        pelvisSkirt.position.set(pCenter.x, pCenter.y - 0.05, pCenter.z);
        pivots.pelvisPart.parent.add(pelvisSkirt);
      }
    }
  } catch {
    // Non-critical seam covers; base .glb continues unaffected
  }

  // Open visor cleanly when requested
  if (effectiveHelmetOn && options?.visorOpen && pivots.visorPivot) {
    pivots.visorPivot.rotation.x = -0.62;
  }

  // When helmet is OFF, mount realistic sculpted head + hair + eyes + optional cap/headset/goggles
  if (!effectiveHelmetOn && headFactory && pivots.headMountPivot) {
    const customHead = headFactory(driver);
    customHead.name = 'glb_custom_realistic_head';
    attachNonDriverHeadAccessories(
      customHead,
      options,
      characterRole,
      driver.suit.secondaryColor || driver.helmet.accentColor1 || '#facc15'
    );
    const rawHeadScale = THREE.MathUtils.clamp(pivots.headSocketHeight / 0.245, 2.15, 2.75);
    customHead.scale.setScalar(rawHeadScale);
    const localSocket = new THREE.Vector3(
      pivots.headSocketCenter.x,
      pivots.headSocketCenter.y - pivots.headSocketHeight * 0.15,
      pivots.headSocketCenter.z - 0.01
    );
    pivots.headMountPivot.updateMatrixWorld(true);
    pivots.headMountPivot.worldToLocal(localSocket);
    customHead.position.copy(localSocket);
    pivots.headMountPivot.add(customHead);
    return customHead;
  }

  return null;
}

function getSharedGlbSuitFabricMaps(anisotropy = 8): {
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const cache = getSharedGlbSuitFabricMaps as unknown as {
    _maps?: { normalMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture };
  };
  if (cache._maps) return cache._maps;

  const size = 64;
  const nCanvas = document.createElement('canvas');
  nCanvas.width = size;
  nCanvas.height = size;
  const nCtx = nCanvas.getContext('2d')!;
  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  const nImg = nCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const weaveA = Math.sin((x + y) * 0.785);
      const weaveB = Math.cos((x - y) * 0.785);
      nImg.data[idx] = Math.round(128 + weaveA * 22);
      nImg.data[idx + 1] = Math.round(128 + weaveB * 22);
      nImg.data[idx + 2] = 242;
      nImg.data[idx + 3] = 255;

      const rough = Math.round(138 + (weaveA * 0.5 + weaveB * 0.5) * 28);
      rImg.data[idx] = rough;
      rImg.data[idx + 1] = rough;
      rImg.data[idx + 2] = rough;
      rImg.data[idx + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const normalMap = new THREE.CanvasTexture(nCanvas);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(6, 6);
  applyTextureMipmapsAndAnisotropy(normalMap, anisotropy);
  normalMap.userData.isSharedTexture = true;
  normalMap.userData.isSharedGlbResource = true;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(6, 6);
  applyTextureMipmapsAndAnisotropy(roughnessMap, anisotropy);
  roughnessMap.userData.isSharedTexture = true;
  roughnessMap.userData.isSharedGlbResource = true;

  cache._maps = { normalMap, roughnessMap };
  return cache._maps;
}

function getSharedGlbSeamGeometries() {
  const cache = getSharedGlbSeamGeometries as unknown as {
    _geos?: {
      shoulderBall: THREE.BufferGeometry;
      shoulderCuff: THREE.BufferGeometry;
      hipBall: THREE.BufferGeometry;
      hipCuff: THREE.BufferGeometry;
      pelvisBridge: THREE.BufferGeometry;
    };
  };
  if (cache._geos) return cache._geos;
  const geos = {
    shoulderBall: new THREE.SphereGeometry(0.24, 24, 14),
    shoulderCuff: new THREE.CylinderGeometry(0.22, 0.19, 0.24, 24),
    hipBall: new THREE.SphereGeometry(0.27, 24, 14),
    hipCuff: new THREE.CylinderGeometry(0.26, 0.23, 0.26, 24),
    pelvisBridge: new THREE.CylinderGeometry(0.46, 0.44, 0.26, 24),
  };
  (Object.values(geos) as THREE.BufferGeometry[]).forEach((g) => {
    g.userData.isSharedGlbResource = true;
  });
  cache._geos = geos;
  return geos;
}

function buildGlbLowLodSilhouette(
  driver: CustomDriverProfile,
  poseMode: PilotGlbPoseMode,
  helmetOn: boolean
): THREE.Group {
  const low = new THREE.Group();
  low.name = 'glb_low_lod_silhouette';
  const isSeated = poseMode === 'f1_seated' || poseMode === 'kart_seated';
  const suitMat = new THREE.MeshStandardMaterial({
    color: driver.suit.primaryColor || '#dc2626',
    roughness: 0.6,
    metalness: 0.06,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: driver.suit.secondaryColor || '#f8fafc',
    roughness: 0.54,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: driver.suit.bootColor || '#0f172a',
    roughness: 0.72,
  });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: driver.suit.gloveColor || '#1e293b',
    roughness: 0.65,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: driver.skinTone || '#dfa378',
    roughness: 0.62,
  });

  const buildHeadAssembly = (centerY: number, zOff: number) => {
    const headPivot = new THREE.Group();
    headPivot.position.set(0, centerY, zOff);

    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.066, 0.12, 10),
      helmetOn ? suitMat : skinMat
    );
    neck.position.set(0, -0.105, -0.005);
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.088, 0.026, 8, 14),
      accentMat
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, -0.135, 0);
    headPivot.add(neck, collar);

    if (helmetOn) {
      const helmetMat = new THREE.MeshStandardMaterial({
        color: driver.helmet.baseColor || '#facc15',
        roughness: 0.28,
        metalness: 0.16,
      });
      const visorMat = new THREE.MeshStandardMaterial({
        color: '#0b1220',
        roughness: 0.14,
        metalness: 0.68,
      });
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.138, 12, 10), helmetMat);
      dome.scale.set(0.95, 1.04, 1.08);
      dome.position.set(0, 0.02, 0);
      const chin = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.106, 0.10, 12), helmetMat);
      chin.scale.set(0.96, 1, 1.12);
      chin.position.set(0, -0.045, 0.02);
      const visor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.135, 0.132, 0.068, 12, 1, false, -1.08, 2.16),
        visorMat
      );
      visor.position.set(0, 0.018, 0.018);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.06, 0.24), accentMat);
      stripe.position.set(0, 0.138, -0.01);
      headPivot.add(dome, chin, visor, stripe);
    } else {
      const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.114, 12, 10), skinMat);
      cranium.scale.set(0.92, 1.08, 0.98);
      cranium.position.set(0, 0.02, 0);
      const hairMat = new THREE.MeshStandardMaterial({
        color: driver.hairColor || '#292524',
        roughness: 0.8,
      });
      const hairCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.119, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
        hairMat
      );
      hairCap.scale.set(0.95, 1.05, 1.02);
      hairCap.position.set(0, 0.034, -0.01);
      hairCap.rotation.x = -0.18;
      const eyeMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.35 });
      [-0.036, 0.036].forEach((ex) => {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 6), eyeMat);
        eye.position.set(ex, 0.028, 0.098);
        headPivot.add(eye);
      });
      headPivot.add(cranium, hairCap);
    }
    low.add(headPivot);
  };

  if (isSeated) {
    const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.28, 6, 10), suitMat);
    chest.scale.set(1.16, 1.0, 0.72);
    chest.position.set(0, 0.26, -0.02);
    chest.rotation.x = poseMode === 'kart_seated' ? -0.06 : -0.44;
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.07, 10), accentMat);
    belt.scale.set(1.06, 1, 0.74);
    belt.position.set(0, 0.09, 0.02);
    low.add(chest, belt);
    [-1, 1].forEach((s) => {
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.066, 8, 8), suitMat);
      shoulder.position.set(s * 0.18, 0.38, -0.02);
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.28, 4, 8), suitMat);
      arm.rotation.x = Math.PI * 0.44;
      arm.position.set(s * 0.19, 0.33, 0.16);
      const glove = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 6), gloveMat);
      glove.position.set(s * 0.17, 0.31, 0.32);
      low.add(shoulder, arm, glove);
    });
    buildHeadAssembly(0.55, 0.03);
  } else {
    const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.155, 0.22, 10), suitMat);
    pelvis.scale.set(1.04, 1, 0.74);
    pelvis.position.set(0, 0.85, 0);
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.168, 0.065, 10), accentMat);
    belt.scale.set(1.04, 1, 0.75);
    belt.position.set(0, 0.94, 0);
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.155, 0.50, 12), suitMat);
    torso.scale.set(1.06, 1, 0.68);
    torso.position.set(0, 1.18, 0);
    const chestStripe = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.24), accentMat);
    chestStripe.position.set(0, 1.24, 0.02);
    low.add(pelvis, belt, torso, chestStripe);

    [-1, 1].forEach((s) => {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.64, 6, 10), suitMat);
      leg.position.set(s * 0.102, 0.48, 0);
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.10, 0.21), bootMat);
      boot.position.set(s * 0.102, 0.05, 0.036);
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 8), suitMat);
      shoulder.position.set(s * 0.225, 1.38, 0);
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.44, 4, 8), suitMat);
      arm.position.set(s * 0.235, 1.13, 0.01);
      arm.rotation.z = s * -0.06;
      const glove = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 6), gloveMat);
      glove.position.set(s * 0.245, 0.86, 0.02);
      low.add(leg, boot, shoulder, arm, glove);
    });
    buildHeadAssembly(1.56, 0);
  }
  low.visible = false;
  return low;
}

function matchClipForAnimState(
  animations: THREE.AnimationClip[],
  state: CharacterAnimState
): THREE.AnimationClip | undefined {
  if (animations.length === 0) return undefined;
  const patterns: Record<CharacterAnimState, RegExp> = {
    idle: /idle|stand|breath|wait/i,
    cheer: /cheer|celebrate|victory|win|jump|fist/i,
    wave: /wave|salute|greet/i,
    talk: /talk|speak|chat|convers/i,
    walk: /walk|stride|jog|run/i,
    work: /work|repair|wrench|pit|kneel|mechanic/i,
    photo: /photo|camera|aim|shoot|idle/i,
    sit: /sit|drive|cockpit|seat/i,
  };
  return (
    animations.find((c) => patterns[state].test(c.name)) ||
    animations.find((c) => patterns.idle.test(c.name)) ||
    animations[0]
  );
}

export function createCareerPilotGlbRig(
  options?: CareerPilotGlbOptions
): THREE.Group | null {
  const characterRole = resolveCharacterModelRole(options);
  const visualRole = resolveGlbVisualRole(characterRole, options?.role);
  const cachedEntry = getCachedCharacterGlbEntry(characterRole);
  if (!cachedEntry) {
    logPilotFallback(
      `createCareerPilotGlbRig(${characterRole})`,
      getCharacterGlbLoadFailureReason(characterRole)
    );
    return null;
  }

  const seed = options?.seed ?? nextCharacterInstanceSeed++;
  const phaseOffset =
    options?.phaseOffset ?? hashSeed01(seed, 11) * Math.PI * 2;
  const speedScale = 0.88 + hashSeed01(seed, 12) * 0.24;
  const clonedModel = SkeletonUtils.clone(cachedEntry.scene) as THREE.Group;
  const anisotropy = options?.anisotropy ?? 8;
  const poseMode: PilotGlbPoseMode = options?.poseMode ?? 'standing';
  const helmetOn = characterRole === 'driver' ? (options?.helmetOn ?? true) : false;
  const resolvedDriver = resolveEffectiveDriverProfile(options, seed, characterRole);
  const resolvedHeightCm = options?.heightCm ?? resolvedDriver.heightCm;

  clonedModel.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
        mesh.frustumCulled = false;
      }
      mesh.geometry && ensureSmoothGlbGeometry(mesh);
      const origMat = mesh.material;
      const origMats = Array.isArray(origMat) ? origMat : [origMat];
      const clonedMats = origMats.map((m) => {
        if (!m) return m;
        const std = m.clone() as THREE.MeshStandardMaterial;
        delete std.userData.isSharedGlbResource;
        applyMaterialSmoothnessAndMipmaps(std, anisotropy);
        const matName = (std.name || '').toLowerCase();
        if ('envMapIntensity' in std) {
          if (matName.includes('glass') || matName.includes('visor')) {
            std.roughness = Math.min(std.roughness ?? 0.5, 0.16);
            std.metalness = Math.max(std.metalness ?? 0, 0.28);
            std.envMapIntensity = 1.05;
          } else if (matName.includes('helemt') || matName.includes('helmet')) {
            std.roughness = Math.min(std.roughness ?? 0.5, 0.28);
            std.envMapIntensity = 0.85;
          } else if (std.envMapIntensity === undefined || std.envMapIntensity === 1) {
            std.envMapIntensity = 0.72;
          }
        }
        // When a future skeletal .glb uses a single cloth/suit material, tint only cloth (never skin or helmet)
        const isSkinMat = matName.includes('face') || matName.includes('skin');
        const isHelmetMat =
          matName.includes('helemt') ||
          matName.includes('helmet') ||
          matName.includes('glass') ||
          matName.includes('visor');
        if (
          cachedEntry.hasSkeleton &&
          !isSkinMat &&
          !isHelmetMat &&
          (matName.includes('suit') || matName.includes('cloth') || matName.includes('shirt'))
        ) {
          std.color.set(resolvedDriver.suit.primaryColor || '#0284c7');
        }
        return std;
      });
      mesh.material = Array.isArray(origMat) ? clonedMats : clonedMats[0];
    }
  });

  const rig = new THREE.Group();
  const modelContainer = new THREE.Group();
  modelContainer.name = 'glb_pilot_model';
  modelContainer.add(clonedModel);
  rig.add(modelContainer);

  rig.updateMatrixWorld(true);
  const discovered = discoverRigBones(clonedModel);
  const hasSkeleton =
    discovered.bones.length > 0 &&
    Boolean(discovered.headBone || discovered.armLBone || discovered.armRBone);

  let armLSideSign = 1;
  let armRSideSign = -1;
  let modularPivots: ModularPilotPivots | null = null;
  let customHeadGroup: THREE.Group | null = null;

  let uprightCenterX = 0;
  let uprightCenterZ = 0;
  if (hasSkeleton) {
    const sides = lowerArmsFromTPose(modelContainer, discovered);
    armLSideSign = sides.armLSideSign;
    armRSideSign = sides.armRSideSign;
  } else {
    // Measure raw standing height & pelvis center before bending legs for seated mode
    const uprightBox = new THREE.Box3().setFromObject(modelContainer, true);
    const uprightSize = uprightBox.getSize(new THREE.Vector3());
    const uprightCenter = uprightBox.getCenter(new THREE.Vector3());
    uprightCenterX = uprightCenter.x;
    uprightCenterZ = uprightCenter.z;
    modelContainer.userData.uprightRawHeight = uprightSize.y || DEFAULT_RAW_PILOT_HEIGHT;

    modularPivots = buildModularStaticPilotPivots(modelContainer, poseMode);
    if (!modularPivots) {
      return null;
    }
    customHeadGroup = customizeGlbPilotAppearance(
      modelContainer,
      modularPivots,
      resolvedDriver,
      helmetOn,
      anisotropy,
      options?.headFactory,
      options,
      characterRole,
      visualRole
    );
  }

  discovered.skinnedMeshes.forEach((sm) => {
    sm.skeleton?.update();
  });
  modelContainer.updateMatrixWorld(true);

  const rawBox = new THREE.Box3().setFromObject(modelContainer, true);
  const rawSize = rawBox.getSize(new THREE.Vector3());
  const refRawHeight =
    (modelContainer.userData.uprightRawHeight as number | undefined) || rawSize.y;

  const isSeatedMode = poseMode === 'f1_seated' || poseMode === 'kart_seated';

  if (Number.isFinite(refRawHeight) && refRawHeight > 0.01) {
    const heightScale = resolvedHeightCm
      ? THREE.MathUtils.clamp(resolvedHeightCm / 175, 0.92, 1.09)
      : 0.95 + hashSeed01(seed, 1) * 0.1;
    const targetHeight = 1.75 * heightScale;
    const uniformScale = targetHeight / refRawHeight;

    const bodyType = resolvedDriver.bodyType || 'athletic';
    const baseWidth = bodyType === 'muscular' ? 1.08 : bodyType === 'lean' ? 0.93 : 1.0;
    const baseDepth = bodyType === 'muscular' ? 1.06 : bodyType === 'lean' ? 0.95 : 1.0;
    const organicWidthJitter =
      characterRole === 'driver' && options?.driver ? 1.0 : 0.96 + hashSeed01(seed, 2) * 0.08;
    const organicDepthJitter =
      characterRole === 'driver' && options?.driver ? 1.0 : 0.96 + hashSeed01(seed, 6) * 0.08;
    const widthFactor = baseWidth * organicWidthJitter;
    const depthFactor = baseDepth * organicDepthJitter;

    modelContainer.scale.set(
      uniformScale * widthFactor,
      uniformScale,
      uniformScale * depthFactor
    );
    modelContainer.updateMatrixWorld(true);

    if (options?.randomInitialYaw && !isSeatedMode) {
      const yawRange = options.randomYawRange ?? 0.34;
      modelContainer.rotation.y += (hashSeed01(seed, 7) - 0.5) * 2 * yawRange;
      modelContainer.updateMatrixWorld(true);
    }

    const scaledBox = new THREE.Box3().setFromObject(modelContainer, true);
    const scaledCenter = scaledBox.getCenter(new THREE.Vector3());
    const anchorZ =
      isSeatedMode && !hasSkeleton
        ? uprightCenterZ * uniformScale * depthFactor
        : scaledCenter.z;
    const anchorX =
      isSeatedMode && !hasSkeleton
        ? uprightCenterX * uniformScale * widthFactor
        : scaledCenter.x;
    if (
      Number.isFinite(scaledBox.min.y) &&
      Number.isFinite(anchorX) &&
      Number.isFinite(anchorZ)
    ) {
      modelContainer.position.x -= anchorX;
      modelContainer.position.y -= scaledBox.min.y;
      modelContainer.position.z -= anchorZ;
    }
  }

  rig.updateMatrixWorld(true);
  _mRigInv.copy(rig.matrixWorld).invert();

  const bindings: GlbBoneBinding[] = [];
  let headGroup: THREE.Group;
  let armL: THREE.Group;
  let armR: THREE.Group;
  let legL: THREE.Group;
  let legR: THREE.Group;
  let torso: THREE.Group;
  let seatedTorsoBaseRotX = 0;

  if (!hasSkeleton && modularPivots) {
    // Wrap real articulated GLB pivots into rig-space groups matching the game's -X=L / +X=R convention.
    // In Piloto-v1.glb (+Z facing), modularPivots.armRPivot & hipRPivot sit on -X,
    // while modularPivots.armLPivot & hipLPivot sit on +X.
    const wrapPivotAtWorld = (
      name: string,
      targetPivot: THREE.Object3D | null,
      parentContainer: THREE.Object3D,
      fallbackPos: THREE.Vector3
    ): THREE.Group => {
      const wrapper = new THREE.Group();
      wrapper.name = name;
      parentContainer.add(wrapper);
      parentContainer.updateMatrixWorld(true);
      if (targetPivot) {
        targetPivot.getWorldPosition(_vPosA);
        parentContainer.worldToLocal(_vPosA);
        wrapper.position.copy(_vPosA);
        wrapper.updateMatrixWorld(true);
        wrapper.attach(targetPivot);
      } else {
        wrapper.position.copy(fallbackPos);
      }
      return wrapper;
    };

    legL = wrapPivotAtWorld(
      'legL',
      modularPivots.hipRPivot,
      rig,
      new THREE.Vector3(-0.11, 0.85, 0)
    );
    legR = wrapPivotAtWorld(
      'legR',
      modularPivots.hipLPivot,
      rig,
      new THREE.Vector3(0.11, 0.85, 0)
    );
    torso = wrapPivotAtWorld(
      'torso',
      modularPivots.upperBodyPivot,
      rig,
      new THREE.Vector3(0, 0.9, 0)
    );

    if (isSeatedMode && modularPivots.upperBodyPivot) {
      // Transfer torso recline pitch onto torso wrapper so updateDriverAnimation() sits driver upright smoothly
      seatedTorsoBaseRotX = modularPivots.upperBodyPivot.rotation.x;
      torso.rotation.x = seatedTorsoBaseRotX;
      modularPivots.upperBodyPivot.rotation.x = 0;
      torso.updateMatrixWorld(true);
    }

    armL = wrapPivotAtWorld(
      'armL',
      modularPivots.armRPivot,
      torso,
      new THREE.Vector3(-0.24, 0.44, 0)
    );
    armR = wrapPivotAtWorld(
      'armR',
      modularPivots.armLPivot,
      torso,
      new THREE.Vector3(0.24, 0.44, 0)
    );
    headGroup = wrapPivotAtWorld(
      'headGroup',
      modularPivots.headMountPivot,
      torso,
      new THREE.Vector3(0, 0.62, 0)
    );

    const bindArmGripMetadata = (
      armGroup: THREE.Group,
      elbowPivot: THREE.Group | null,
      gloveObj: THREE.Object3D | null
    ) => {
      armGroup.userData.elbowPivot = elbowPivot;
      armGroup.userData.gloveObj = gloveObj;
      if (elbowPivot) {
        elbowPivot.userData.baseRotX = elbowPivot.rotation.x;
        elbowPivot.userData.baseRotY = elbowPivot.rotation.y;
        elbowPivot.userData.baseRotZ = elbowPivot.rotation.z;
      }
      if (gloveObj) {
        rig.updateMatrixWorld(true);
        const gBox = new THREE.Box3().setFromObject(gloveObj, true);
        if (!gBox.isEmpty()) {
          gBox.getCenter(_vPosA);
          // Piloto-v1.glb glove mesh has wrist cuff at max.y and fingertips at min.y;
          // palm grip sits slightly below geometric AABB center.
          _vPosA.y = THREE.MathUtils.lerp(gBox.min.y, gBox.max.y, 0.44);
        } else {
          gloveObj.getWorldPosition(_vPosA);
        }
        const host = elbowPivot || armGroup;
        host.worldToLocal(_vPosA);
        armGroup.userData.gloveCenterLocal = _vPosA.clone();
      }
    };
    // Note Piloto-v1.glb (+Z facing): armL (-X) holds armRPivot/forearmRPivot/gloveR; armR (+X) holds armLPivot/forearmLPivot/gloveL
    bindArmGripMetadata(armL, modularPivots.forearmRPivot, modularPivots.gloveRObj);
    bindArmGripMetadata(armR, modularPivots.forearmLPivot, modularPivots.gloveLObj);

    if (customHeadGroup) {
      headGroup.userData = {
        ...headGroup.userData,
        ...customHeadGroup.userData,
      };
    }
    if (modularPivots.visorPivot) {
      headGroup.userData.visorPivot = modularPivots.visorPivot;
    }
  } else {
    const createProxyGroup = (
      name: 'headGroup' | 'armL' | 'armR',
      bone: THREE.Bone | null,
      fallbackPos: THREE.Vector3
    ): THREE.Group => {
      const group = new THREE.Group();
      group.name = name;
      if (bone) {
        bone.getWorldPosition(_vPosA).applyMatrix4(_mRigInv);
        group.position.copy(_vPosA);
        const parentQuatInRig = getQuatRelativeToAncestor(bone.parent, rig);
        bindings.push({
          proxy: group,
          bone,
          restLocalQuat: bone.quaternion.clone(),
          parentQuatInRig,
          parentQuatInRigInv: parentQuatInRig.clone().invert(),
        });
        group.userData.connectedBoneName = bone.name;
      } else {
        group.position.copy(fallbackPos);
      }
      rig.add(group);
      return group;
    };

    headGroup = createProxyGroup(
      'headGroup',
      discovered.headBone,
      new THREE.Vector3(0, isSeatedMode ? 0.62 : 1.56, 0)
    );
    if (customHeadGroup) {
      headGroup.userData = {
        ...headGroup.userData,
        ...customHeadGroup.userData,
      };
    }
    armL = createProxyGroup(
      'armL',
      discovered.armRBone,
      new THREE.Vector3(-0.24, 1.34, 0)
    );
    armR = createProxyGroup(
      'armR',
      discovered.armLBone,
      new THREE.Vector3(0.24, 1.34, 0)
    );
    legL = new THREE.Group();
    legL.name = 'legL';
    legL.position.set(-0.11, 0.85, 0);
    legR = new THREE.Group();
    legR.name = 'legR';
    legR.position.set(0.11, 0.85, 0);
    torso = new THREE.Group();
    torso.name = 'torso';
    torso.position.set(0, 0.9, 0);
    rig.add(legL, legR, torso);
  }

  const initialAnimState: CharacterAnimState =
    options?.animState ?? (isSeatedMode ? 'sit' : 'idle');

  // Optional AnimationMixer when the .glb contains skeletal animation clips
  let animController: GlbAnimationController | null = null;
  if (hasSkeleton && cachedEntry.animations.length > 0) {
    const mixer = new THREE.AnimationMixer(clonedModel);
    const actions: Partial<Record<CharacterAnimState, THREE.AnimationAction>> = {};
    const allStates: CharacterAnimState[] = [
      'idle',
      'cheer',
      'wave',
      'talk',
      'walk',
      'work',
      'photo',
      'sit',
    ];
    for (const st of allStates) {
      const clip = matchClipForAnimState(cachedEntry.animations, st);
      if (clip) {
        actions[st] = mixer.clipAction(clip);
      }
    }
    const startAction = actions[initialAnimState] || actions.idle || null;
    if (startAction) {
      startAction.play();
    }
    animController = {
      mixer,
      actions,
      activeState: initialAnimState,
      activeAction: startAction,
    };
  }

  // Optional direct hand accessories when instantiated outside raceCeremony (e.g. photographer/engineer)
  if (options?.hasCamera) {
    const geos = getSharedAccessoryGeometries();
    const camBody = new THREE.Mesh(
      geos.cameraBody,
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.4, metalness: 0.35 })
    );
    camBody.position.set(0.0, -0.42, 0.2);
    const lens = new THREE.Mesh(
      geos.cameraLens,
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.28, metalness: 0.55 })
    );
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0.0, -0.42, 0.34);
    const glass = new THREE.Mesh(
      geos.cameraGlass,
      new THREE.MeshStandardMaterial({ color: '#38bdf8', metalness: 0.9, roughness: 0.08 })
    );
    glass.position.set(0.0, -0.42, 0.462);
    const flash = new THREE.Mesh(
      geos.cameraFlash,
      new THREE.MeshStandardMaterial({
        color: '#94a3b8',
        emissive: '#ffffff',
        emissiveIntensity: 0.0,
        roughness: 0.22,
      })
    );
    flash.name = 'camera_flash_lens';
    flash.position.set(0, -0.33, 0.22);
    armR.add(camBody, lens, glass, flash);
  }
  if (options?.hasTablet) {
    const geos = getSharedAccessoryGeometries();
    const tab = new THREE.Mesh(
      geos.tabletBody,
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.4 })
    );
    const screen = new THREE.Mesh(
      geos.tabletScreen,
      new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#0284c7',
        emissiveIntensity: 0.85,
        roughness: 0.18,
      })
    );
    screen.rotation.x = -Math.PI / 2;
    screen.position.y = 0.012;
    tab.add(screen);
    tab.position.set(0.04, -0.46, 0.16);
    tab.rotation.x = -0.35;
    armL.add(tab);
  }

  torso.userData.basePosY = torso.position.y;

  rig.userData = {
    ...rig.userData,
    headGroup,
    armL,
    armR,
    legL,
    legR,
    torso,
    visorPivot: modularPivots?.visorPivot || null,
    seatedTorsoBaseRotX,
    isGlbPilot: true,
    hasSkeleton,
    characterRole,
    visualRole,
    poseMode,
    animState: initialAnimState,
    animPhaseOffset: phaseOffset,
    animSpeedScale: speedScale,
    isBackgroundStatic: Boolean(options?.isBackgroundStatic),
    glbModelContainer: modelContainer,
    glbModularPivots: modularPivots,
    glbAnimController: animController,
    glbBaseModelX: modelContainer.position.x,
    glbBaseModelY: modelContainer.position.y,
    glbBaseModelRotY: modelContainer.rotation.y,
    glbBaseScaleY: modelContainer.scale.y,
    glbBaseTorsoRotX: modularPivots?.upperBodyPivot?.rotation.x ?? 0,
    glbBaseTorsoRotY: modularPivots?.upperBodyPivot?.rotation.y ?? 0,
    glbBaseHeadRotX: modularPivots?.headMountPivot?.rotation.x ?? 0,
    glbBaseHeadRotY: modularPivots?.headMountPivot?.rotation.y ?? 0,
    glbBaseArmLX: modularPivots?.armLPivot?.rotation.x ?? 0,
    glbBaseArmLY: modularPivots?.armLPivot?.rotation.y ?? 0,
    glbBaseArmLZ: modularPivots?.armLPivot?.rotation.z ?? 0,
    glbBaseArmRX: modularPivots?.armRPivot?.rotation.x ?? 0,
    glbBaseArmRY: modularPivots?.armRPivot?.rotation.y ?? 0,
    glbBaseArmRZ: modularPivots?.armRPivot?.rotation.z ?? 0,
    glbBaseForearmLX: modularPivots?.forearmLPivot?.rotation.x ?? 0,
    glbBaseForearmRX: modularPivots?.forearmRPivot?.rotation.x ?? 0,
    glbBaseHipLX: modularPivots?.hipLPivot?.rotation.x ?? 0,
    glbBaseHipLY: modularPivots?.hipLPivot?.rotation.y ?? 0,
    glbBaseHipLZ: modularPivots?.hipLPivot?.rotation.z ?? 0,
    glbBaseHipRX: modularPivots?.hipRPivot?.rotation.x ?? 0,
    glbBaseHipRY: modularPivots?.hipRPivot?.rotation.y ?? 0,
    glbBaseHipRZ: modularPivots?.hipRPivot?.rotation.z ?? 0,
    glbBaseKneeLX: modularPivots?.kneeLPivot?.rotation.x ?? 0,
    glbBaseKneeRX: modularPivots?.kneeRPivot?.rotation.x ?? 0,
    glbBindings: bindings,
    armLSideSign,
    armRSideSign,
  };

  // Register 3-level LOD on GLB character (distinct High/Med detail & lightweight Low silhouette >40m or mobile)
  try {
    const lowSilhouette = buildGlbLowLodSilhouette(resolvedDriver, poseMode, helmetOn);
    rig.add(lowSilhouette);
    rig.userData.lowSilhouette = lowSilhouette;

    const headLodTiers = customHeadGroup?.userData?.headLodTiers as
      | { high?: THREE.Object3D; medium?: THREE.Object3D; low?: THREE.Object3D }
      | undefined;
    if (headLodTiers?.low) {
      headLodTiers.low.visible = false;
    }

    const highOnlyObjs: THREE.Object3D[] = [];
    const medOnlyObjs: THREE.Object3D[] = [];
    const sharedGlbObjs: THREE.Object3D[] = [];

    if (headLodTiers?.high) highOnlyObjs.push(headLodTiers.high);
    if (headLodTiers?.medium) medOnlyObjs.push(headLodTiers.medium);

    const isInsideNode = (obj: THREE.Object3D, ancestor: THREE.Object3D | undefined): boolean => {
      if (!ancestor) return false;
      let cur: THREE.Object3D | null = obj;
      while (cur) {
        if (cur === ancestor) return true;
        cur = cur.parent;
      }
      return false;
    };

    rig.traverse((o) => {
      if (isInsideNode(o, lowSilhouette) || !(o as THREE.Mesh).isMesh || !o.visible) return;
      if (
        isInsideNode(o, headLodTiers?.high) ||
        isInsideNode(o, headLodTiers?.medium) ||
        isInsideNode(o, headLodTiers?.low)
      ) {
        return;
      }
      if (o.userData?.glbHighOnly) {
        highOnlyObjs.push(o);
      } else {
        sharedGlbObjs.push(o);
      }
    });

    let sharedTris = 0;
    for (let i = 0; i < sharedGlbObjs.length; i++) {
      sharedTris += countGeometryTriangles(sharedGlbObjs[i]);
    }
    let highExtraTris = 0;
    for (let i = 0; i < highOnlyObjs.length; i++) {
      highExtraTris += countGeometryTriangles(highOnlyObjs[i]);
    }
    let medExtraTris = 0;
    for (let i = 0; i < medOnlyObjs.length; i++) {
      medExtraTris += countGeometryTriangles(medOnlyObjs[i]);
    }

    const highTris = Math.max(1445, sharedTris + highExtraTris);
    const medTris = Math.max(1200, sharedTris + medExtraTris);
    const lowTris = Math.max(120, countGeometryTriangles(lowSilhouette));

    const isHeroGlb = Boolean(options?.isHeroPilot);
    registerCharacterLod({
      root: rig,
      tiers: {
        high: highOnlyObjs,
        medium: medOnlyObjs,
        low: [lowSilhouette],
      },
      triCounts: {
        high: highTris,
        medium: medTris,
        low: lowTris,
      },
      initialTier: 'high',
      isHero: isHeroGlb,
      minTier: isHeroGlb ? 'high' : !options?.isBackgroundStatic ? 'medium' : undefined,
      onTierChange: (tier) => {
        const showShared = tier !== 'low';
        for (let i = 0; i < sharedGlbObjs.length; i++) {
          sharedGlbObjs[i].visible = showShared;
        }
      },
    });
  } catch {
    // Keep GLB always visible if LOD registration fails
  }

  return rig;
}

export function createWalkableGlbCharacterRig(options: CareerPilotGlbOptions): {
  root: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  headGroup: THREE.Group;
  torso: THREE.Group;
} | null {
  const root = createCareerPilotGlbRig({
    ...options,
    poseMode: options.poseMode ?? 'standing',
    textureDim: options.textureDim ?? (options.teamLivery ? 512 : 256),
  });
  if (!root) return null;
  return {
    root,
    legL: root.userData.legL as THREE.Group,
    legR: root.userData.legR as THREE.Group,
    armL: root.userData.armL as THREE.Group,
    armR: root.userData.armR as THREE.Group,
    headGroup: root.userData.headGroup as THREE.Group,
    torso: root.userData.torso as THREE.Group,
  };
}

export function createCrewGlbPersonRig(options: CareerPilotGlbOptions): {
  root: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  head: THREE.Group;
  torso: THREE.Group;
} | null {
  const root = createCareerPilotGlbRig({
    ...options,
    poseMode: options.poseMode ?? 'standing',
    textureDim: options.textureDim ?? (options.teamLivery ? 512 : 256),
  });
  if (!root) return null;
  return {
    root,
    armL: root.userData.armL as THREE.Group,
    armR: root.userData.armR as THREE.Group,
    head: root.userData.headGroup as THREE.Group,
    torso: root.userData.torso as THREE.Group,
  };
}

export function createCockpitGlbDriverParts(options: CareerPilotGlbOptions): {
  visualRoot: THREE.Group;
  torsoMesh: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  headGroup: THREE.Group;
  visorPivot: THREE.Group;
  baseTorsoRotX: number;
  glbPivots: ModularPilotPivots | null;
} | null {
  const poseMode: PilotGlbPoseMode =
    options.poseMode === 'kart_seated' ? 'kart_seated' : 'f1_seated';
  const rig = createCareerPilotGlbRig({
    ...options,
    heightCm: options.heightCm ?? (poseMode === 'kart_seated' ? 140 : 148),
    characterRole: 'driver',
    role: 'driver',
    poseMode,
    helmetOn: true,
    textureDim: options.textureDim ?? 256,
  });
  if (!rig) return null;

  rig.updateMatrixWorld(true);
  const headGroup = rig.userData.headGroup as THREE.Group;
  const armL = rig.userData.armL as THREE.Group;
  const armR = rig.userData.armR as THREE.Group;
  const torsoMesh = rig.userData.torso as THREE.Group;
  const baseTorsoRotX = (rig.userData.seatedTorsoBaseRotX as number) ?? -0.46;
  const glbPivots = (rig.userData.glbModularPivots as ModularPilotPivots | null) ?? null;

  let visorPivot = rig.userData.visorPivot as THREE.Group | null;
  if (!visorPivot) {
    visorPivot = new THREE.Group();
    visorPivot.name = 'visorPivot';
    headGroup.add(visorPivot);
  } else {
    visorPivot.name = 'visorPivot';
  }

  // Align the GLB driver helmet center directly onto buildCar3D's headGroup cockpit anchor (0, 0.055, 0.015)
  headGroup.getWorldPosition(_vPosA);
  rig.worldToLocal(_vPosA);
  const lowSilhouette = rig.userData.lowSilhouette as THREE.Object3D | undefined;
  if (lowSilhouette) {
    lowSilhouette.position.set(_vPosA.x, _vPosA.y - 0.56, _vPosA.z - 0.01);
  }
  const visualRoot = new THREE.Group();
  visualRoot.name = 'glb_cockpit_driver_root';
  rig.position.set(-_vPosA.x, -_vPosA.y - 0.03, -_vPosA.z + 0.01);
  visualRoot.add(rig);

  return {
    visualRoot,
    torsoMesh,
    armL,
    armR,
    headGroup,
    visorPivot,
    baseTorsoRotX,
    glbPivots,
  };
}

export function syncGlbPilotBoneBindings(rig: THREE.Object3D): void {
  const bindings = rig.userData?.glbBindings as GlbBoneBinding[] | undefined;
  if (!bindings || bindings.length === 0) return;
  for (let i = 0; i < bindings.length; i++) {
    const b = bindings[i];
    _qSync
      .copy(b.parentQuatInRigInv)
      .multiply(b.proxy.quaternion)
      .multiply(b.parentQuatInRig)
      .multiply(b.restLocalQuat);
    b.bone.quaternion.copy(_qSync);
  }
}

export interface AnimateGlbRigOptions {
  dt?: number;
  state?: CharacterAnimState;
  walkPhase?: number;
  walkSpeed?: number;
  turnLean?: number;
  controlArms?: boolean;
  controlHead?: boolean;
  controlLegs?: boolean;
  isBackgroundStatic?: boolean;
}

export function setCharacterAnimState(
  rig: THREE.Object3D | null | undefined,
  state: CharacterAnimState
): void {
  if (!rig) return;
  rig.userData.animState = state;
}

export function animateGlbPilotRig(
  rig: THREE.Object3D,
  timeSec: number,
  animOptions?: AnimateGlbRigOptions
): void {
  const isStatic =
    animOptions?.isBackgroundStatic ?? Boolean(rig.userData?.isBackgroundStatic);
  if (isStatic) return;

  const phaseOffset = (rig.userData?.animPhaseOffset as number) ?? 0;
  const speedScale = (rig.userData?.animSpeedScale as number) ?? 1.0;
  const safeTime = Number.isFinite(timeSec) ? timeSec : 0;
  const t = safeTime * speedScale + phaseOffset;
  const rawDt = animOptions?.dt;
  const dt = Number.isFinite(rawDt) ? THREE.MathUtils.clamp(rawDt!, 0.001, 0.1) : 0.016;
  const state: CharacterAnimState =
    animOptions?.state ?? (rig.userData?.animState as CharacterAnimState) ?? 'idle';
  rig.userData.animState = state;

  const controlArms = animOptions?.controlArms ?? true;
  const controlHead = animOptions?.controlHead ?? true;
  const controlLegs = animOptions?.controlLegs ?? true;
  const hasSkeleton = Boolean(rig.userData?.hasSkeleton);

  // 1. Skeletal GLB with AnimationMixer clips
  const controller = rig.userData?.glbAnimController as GlbAnimationController | undefined;
  if (hasSkeleton && controller) {
    if (controller.activeState !== state) {
      const nextAction = controller.actions[state] || controller.actions.idle || null;
      if (nextAction && nextAction !== controller.activeAction) {
        controller.activeAction?.fadeOut(0.25);
        nextAction.reset().fadeIn(0.25).play();
        controller.activeAction = nextAction;
      }
      controller.activeState = state;
    }
    controller.mixer.update(dt);
    return;
  }

  if (hasSkeleton) {
    const headGroup = rig.getObjectByName('headGroup');
    const armL = rig.getObjectByName('armL');
    const armR = rig.getObjectByName('armR');
    if (headGroup && controlHead) {
      headGroup.rotation.y = Math.sin(t * 0.85) * 0.11;
      headGroup.rotation.x = Math.sin(t * 0.55) * 0.04;
    }
    if (armL && armR && controlArms) {
      const breathe = Math.sin(t * 1.9) * 0.025;
      const sideL = (rig.userData?.armLSideSign as number) || 1;
      const sideR = (rig.userData?.armRSideSign as number) || -1;
      if (state === 'cheer') {
        armL.rotation.x = -2.2 + Math.sin(t * 5.2) * 0.2;
        armR.rotation.x = -2.2 + Math.cos(t * 5.2) * 0.2;
      } else {
        armL.rotation.x = 0;
        armR.rotation.x = 0;
      }
      armL.rotation.z = sideL * (0.02 + breathe);
      armR.rotation.z = sideR * (0.02 + breathe);
    }
    syncGlbPilotBoneBindings(rig);
    return;
  }

  // 2. Non-skeletal modular GLB (Piloto-v1.glb): procedural articulated animation with smooth damping
  const poseMode = (rig.userData?.poseMode as PilotGlbPoseMode) || 'standing';
  const pivots = rig.userData?.glbModularPivots as ModularPilotPivots | undefined;
  const modelContainer = rig.userData?.glbModelContainer as THREE.Object3D | undefined;
  const smoothLambda = state === 'walk' || state === 'cheer' || state === 'work' ? 12.0 : 9.0;
  const dampRot = (obj: THREE.Object3D | null | undefined, tx: number, ty: number, tz: number) => {
    if (!obj) return;
    obj.rotation.x = THREE.MathUtils.damp(obj.rotation.x, tx, smoothLambda, dt);
    obj.rotation.y = THREE.MathUtils.damp(obj.rotation.y, ty, smoothLambda, dt);
    obj.rotation.z = THREE.MathUtils.damp(obj.rotation.z, tz, smoothLambda, dt);
  };

  const baseModelX = (rig.userData?.glbBaseModelX as number) ?? 0;
  const baseModelY = (rig.userData?.glbBaseModelY as number) ?? 0;
  const baseModelRotY = (rig.userData?.glbBaseModelRotY as number) ?? 0;
  const baseScaleY = (rig.userData?.glbBaseScaleY as number) ?? 1;

  const isSeatedState =
    state === 'sit' || poseMode === 'f1_seated' || poseMode === 'kart_seated';

  if (isSeatedState) {
    const isKartPose = poseMode === 'kart_seated';
    const seatedTorsoBaseRotX = (rig.userData?.seatedTorsoBaseRotX as number) ?? 0;
    const baseUpperBodyX =
      Math.abs(seatedTorsoBaseRotX) > 1e-4 ? 0 : isKartPose ? -0.06 : -0.46;
    const breatheSit = Math.sin(t * 2.1);
    const steerFeel = Math.sin(t * 1.15) * 0.085 + Math.sin(t * 2.45) * 0.025;
    if (pivots?.upperBodyPivot) {
      dampRot(
        pivots.upperBodyPivot,
        baseUpperBodyX + breatheSit * 0.014,
        steerFeel * 0.14 + Math.sin(t * 0.6) * 0.016,
        -steerFeel * 0.18 + Math.sin(t * 0.85) * 0.01
      );
    }
    if (pivots?.headMountPivot && controlHead) {
      const targetHeadX =
        (isKartPose ? 0.06 : 0.36) + Math.sin(t * 0.55) * 0.032 - breatheSit * 0.008;
      const targetHeadY =
        Math.sin(t * 0.72) * 0.105 + Math.sin(t * 0.28) * 0.045 + steerFeel * 0.38;
      const targetHeadZ = -steerFeel * 0.28 + Math.sin(t * 0.45) * 0.02;
      dampRot(pivots.headMountPivot, targetHeadX, targetHeadY, targetHeadZ);
    }
    if (pivots && controlArms) {
      // Opposing wheel-grip micro-corrections with authentic elbow articulation
      dampRot(
        pivots.armLPivot,
        (isKartPose ? -0.78 : -0.84) + steerFeel * 0.45 + breatheSit * 0.012,
        0.14 + steerFeel * 0.16,
        -0.06 + steerFeel * 0.34
      );
      dampRot(
        pivots.forearmLPivot,
        (isKartPose ? -0.58 : -0.76) - steerFeel * 0.32,
        0.08 + steerFeel * 0.14,
        0.05 + steerFeel * 0.18
      );
      dampRot(
        pivots.armRPivot,
        (isKartPose ? -0.78 : -0.84) - steerFeel * 0.45 + breatheSit * 0.012,
        -0.14 + steerFeel * 0.16,
        0.06 + steerFeel * 0.34
      );
      dampRot(
        pivots.forearmRPivot,
        (isKartPose ? -0.58 : -0.76) + steerFeel * 0.32,
        -0.08 + steerFeel * 0.14,
        -0.05 + steerFeel * 0.18
      );
    }
    if (pivots && controlLegs) {
      const pedalMicro = Math.sin(t * 1.4) * 0.025;
      dampRot(pivots.hipLPivot, isKartPose ? -1.72 : -1.82, 0.03, 0.01);
      dampRot(pivots.kneeLPivot, (isKartPose ? 0.28 : 0.28) + pedalMicro, 0, 0);
      dampRot(pivots.hipRPivot, isKartPose ? -1.72 : -1.82, -0.03, -0.01);
      dampRot(pivots.kneeRPivot, (isKartPose ? 0.28 : 0.28) - pedalMicro * 0.6, 0, 0);
    }
    return;
  }

  const breathe = Math.sin(t * 2.05) * 0.72 + Math.sin(t * 4.1 + 0.6) * 0.28;
  const sway = Math.sin(t * 0.78) * 0.72 + Math.sin(t * 0.34 + 1.1) * 0.28;
  const slowLook = Math.sin(t * 0.56) * 0.085 + Math.sin(t * 0.21 + 0.7) * 0.055;
  const walkSpeedVal = animOptions?.walkSpeed ?? (state === 'walk' ? 4.2 : 0);
  const turnLean = THREE.MathUtils.clamp(animOptions?.turnLean ?? 0, -0.22, 0.22);

  let walkMem = rig.userData._glbWalkMem as { walkBlend: number; walkPhase: number } | undefined;
  if (!walkMem) {
    walkMem = { walkBlend: state === 'walk' ? 1 : 0, walkPhase: animOptions?.walkPhase ?? t * 7.2 };
    rig.userData._glbWalkMem = walkMem;
  }
  const targetWalkBlend =
    state === 'walk' ? THREE.MathUtils.clamp(walkSpeedVal / 4.2, 0.32, 1.15) : 0;
  walkMem.walkBlend = THREE.MathUtils.damp(walkMem.walkBlend, targetWalkBlend, 11.0, dt);
  if (animOptions?.walkPhase !== undefined) {
    walkMem.walkPhase = animOptions.walkPhase;
  } else if (state === 'walk') {
    walkMem.walkPhase += dt * Math.max(4.8, walkSpeedVal * 2.15);
  }
  const walkPhase = walkMem.walkPhase;
  const w = walkMem.walkBlend;

  // Whole-body breathing, athletic weight transfer & grounded stride bounce
  if (modelContainer) {
    const breathLift =
      state === 'cheer'
        ? Math.max(0, Math.sin(t * 4.8)) * 0.036 + Math.max(0, Math.cos(t * 9.6)) * 0.008
        : state === 'walk' || w > 0.05
        ? ((1 - Math.cos(walkPhase * 2.0)) * 0.015) * w + ((breathe * 0.5 + 0.5) * 0.009) * (1 - w)
        : state === 'work'
        ? -0.045 + Math.sin(t * 4.2) * 0.01
        : state === 'photo'
        ? -0.02 + Math.sin(t * 2.4) * 0.004
        : (breathe * 0.5 + 0.5) * 0.009;
    const swayAmp =
      state === 'work' ? 0.012 : state === 'photo' ? 0.008 : state === 'walk' || w > 0.05 ? 0.018 : 0.028;
    const swaySignal =
      state === 'walk' || w > 0.05 ? Math.sin(walkPhase) * w + sway * (1 - w) : sway;
    const targetY = baseModelY + breathLift;
    const targetX = baseModelX + swaySignal * swayAmp;
    const targetScaleY = baseScaleY * (1 + breathe * 0.0075);
    const targetRotZ =
      swaySignal * (state === 'idle' ? 0.022 : state === 'walk' || w > 0.05 ? 0.026 : 0.014) +
      turnLean * 0.25 * w;
    const targetRotY =
      baseModelRotY +
      (state === 'photo'
        ? slowLook * 0.36
        : state === 'work'
        ? slowLook * 0.35
        : state === 'walk' || w > 0.05
        ? Math.sin(walkPhase) * 0.045 * w + slowLook * (1 - w)
        : slowLook);

    modelContainer.position.y = THREE.MathUtils.damp(modelContainer.position.y, targetY, smoothLambda, dt);
    modelContainer.position.x = THREE.MathUtils.damp(modelContainer.position.x, targetX, smoothLambda, dt);
    modelContainer.scale.y = THREE.MathUtils.damp(modelContainer.scale.y, targetScaleY, smoothLambda, dt);
    modelContainer.rotation.z = THREE.MathUtils.damp(modelContainer.rotation.z, targetRotZ, smoothLambda, dt);
    modelContainer.rotation.y = THREE.MathUtils.damp(modelContainer.rotation.y, targetRotY, smoothLambda, dt);
  }

  if (pivots && pivots.headMountPivot) {
    const baseTorsoX = (rig.userData?.glbBaseTorsoRotX as number) ?? -0.032;
    const baseTorsoY = (rig.userData?.glbBaseTorsoRotY as number) ?? 0.02;
    const baseHeadX = (rig.userData?.glbBaseHeadRotX as number) ?? 0.026;
    const baseHeadY = (rig.userData?.glbBaseHeadRotY as number) ?? -0.02;

    if (pivots.upperBodyPivot) {
      let torsoPitch = baseTorsoX + breathe * 0.024;
      let torsoYaw = baseTorsoY + Math.sin(t * 0.58) * 0.065 + Math.sin(t * 0.27) * 0.035;
      let torsoRoll = -sway * 0.032; // Counter-balance weight shift like a grounded athlete
      if (state === 'work') {
        torsoPitch = 0.24 + Math.sin(t * 4.4) * 0.045;
        torsoYaw = Math.sin(t * 1.65) * 0.085;
        torsoRoll = Math.sin(t * 2.2) * 0.03;
      } else if (state === 'talk') {
        torsoPitch = 0.045 + Math.sin(t * 2.3) * 0.028;
        torsoYaw = 0.04 + Math.sin(t * 1.25) * 0.11 + Math.sin(t * 2.1) * 0.035;
        torsoRoll = sway * 0.028;
      } else if (state === 'wave') {
        torsoPitch = -0.035 + breathe * 0.02;
        torsoYaw = -0.07 + Math.sin(t * 1.4) * 0.065;
        torsoRoll = -0.04;
      } else if (state === 'cheer') {
        torsoPitch = -0.075 + Math.sin(t * 4.8) * 0.04;
        torsoYaw = Math.sin(t * 2.0) * 0.11;
        torsoRoll = Math.sin(t * 2.5) * 0.045;
      } else if (state === 'photo') {
        torsoPitch = 0.11 + Math.sin(t * 1.4) * 0.02;
        torsoYaw = Math.sin(t * 0.72) * 0.07;
        torsoRoll = 0.03;
      } else if (state === 'walk' || w > 0.05) {
        torsoPitch =
          (0.06 + (1 - Math.cos(walkPhase * 2.0)) * 0.015) * w + torsoPitch * (1 - w);
        torsoYaw = -Math.sin(walkPhase) * 0.125 * w + torsoYaw * (1 - w);
        torsoRoll = (-Math.cos(walkPhase) * 0.03 + turnLean * 0.42) * w + torsoRoll * (1 - w);
      }
      dampRot(pivots.upperBodyPivot, torsoPitch, torsoYaw, torsoRoll);
    }

    if (controlHead) {
      let headYaw = baseHeadY + Math.sin(t * 0.78) * 0.14 + Math.sin(t * 0.31 + 0.9) * 0.08;
      let headPitch = baseHeadX + Math.sin(t * 0.54) * 0.045;
      let headRoll = Math.sin(t * 0.62) * 0.042;
      if (state === 'talk') {
        headYaw = Math.sin(t * 1.45) * 0.17 + Math.sin(t * 2.6) * 0.04;
        headPitch = 0.02 + Math.sin(t * 3.4) * 0.065;
        headRoll = Math.sin(t * 1.7) * 0.055;
      } else if (state === 'wave') {
        headYaw = 0.06 + Math.sin(t * 1.55) * 0.14;
        headPitch = -0.05 + Math.sin(t * 2.2) * 0.035;
        headRoll = -0.045;
      } else if (state === 'cheer') {
        headYaw = Math.sin(t * 2.1) * 0.26;
        headPitch = -0.14 + Math.sin(t * 4.5) * 0.05;
        headRoll = Math.sin(t * 2.4) * 0.055;
      } else if (state === 'photo') {
        headYaw = Math.sin(t * 0.85) * 0.065;
        headPitch = -0.05 + Math.sin(t * 1.5) * 0.025;
        headRoll = -0.055; // Framing viewfinder tilt
      } else if (state === 'work') {
        headYaw = Math.sin(t * 1.75) * 0.13;
        headPitch = 0.04 + Math.sin(t * 3.1) * 0.03;
        headRoll = Math.sin(t * 1.9) * 0.035;
      } else if (state === 'walk' || w > 0.05) {
        headYaw = Math.sin(t * 1.15) * 0.065 * w + headYaw * (1 - w);
        headPitch = (-0.02 + Math.sin(walkPhase * 2) * 0.015) * w + headPitch * (1 - w);
        headRoll = (-Math.cos(walkPhase) * 0.02 - turnLean * 0.25) * w + headRoll * (1 - w);
      }
      dampRot(pivots.headMountPivot, headPitch, headYaw, headRoll);
    }

    if (controlArms) {
      const baseArmLX = (rig.userData?.glbBaseArmLX as number) ?? -0.04;
      const baseArmLZ = (rig.userData?.glbBaseArmLZ as number) ?? -0.19;
      const baseArmRX = (rig.userData?.glbBaseArmRX as number) ?? -0.04;
      const baseArmRZ = (rig.userData?.glbBaseArmRZ as number) ?? 0.19;
      const baseForeLX = (rig.userData?.glbBaseForearmLX as number) ?? -0.26;
      const baseForeRX = (rig.userData?.glbBaseForearmRX as number) ?? -0.26;

      // Piloto-v1.glb internal armLPivot is +X arm and armRPivot is -X arm
      if (poseMode === 'standing_t' && state === 'idle' && w < 0.05) {
        dampRot(pivots.armLPivot, 0, 0, breathe * 0.015);
        dampRot(pivots.armRPivot, 0, 0, -breathe * 0.015);
        dampRot(pivots.forearmLPivot, 0, 0, 0);
        dampRot(pivots.forearmRPivot, 0, 0, 0);
      } else if (state === 'cheer') {
        const pulse = Math.sin(t * 5.2) * 0.78 + Math.sin(t * 8.1) * 0.22;
        const alt = Math.cos(t * 5.2) * 0.78 + Math.sin(t * 7.4 + 1.2) * 0.22;
        dampRot(pivots.armLPivot, -2.36 + pulse * 0.26, 0.12, 0.25 + pulse * 0.07);
        dampRot(pivots.armRPivot, -2.26 + alt * 0.26, -0.12, -0.25 - alt * 0.07);
        dampRot(pivots.forearmLPivot, -0.34 - Math.max(0, pulse) * 0.22, 0.05, -0.06);
        dampRot(pivots.forearmRPivot, -0.34 - Math.max(0, alt) * 0.22, -0.05, 0.06);
      } else if (state === 'wave') {
        const wave = Math.sin(t * 5.8) * 0.8 + Math.sin(t * 9.2) * 0.2;
        const foreWave = Math.sin(t * 5.8 - 0.55);
        dampRot(pivots.armLPivot, -2.14, 0.12, 0.34 + wave * 0.22);
        dampRot(pivots.forearmLPivot, -0.46, 0.06, foreWave * 0.28);
        dampRot(pivots.armRPivot, baseArmRX - 0.08, -0.05, baseArmRZ + breathe * 0.03);
        dampRot(pivots.forearmRPivot, baseForeRX - 0.18, 0, -0.06);
      } else if (state === 'talk') {
        const gest = Math.sin(t * 3.4) * 0.7 + Math.sin(t * 5.7 + 0.5) * 0.3;
        const gest2 = Math.cos(t * 2.4) * 0.72 + Math.sin(t * 4.3) * 0.28;
        dampRot(pivots.armLPivot, -0.54 + gest * 0.24, 0.16, -0.1 + gest * 0.06);
        dampRot(pivots.forearmLPivot, -0.82 + Math.sin(t * 3.4 - 0.45) * 0.25, 0.08, 0.08);
        dampRot(pivots.armRPivot, -0.28 + gest2 * 0.14, -0.09, 0.14);
        dampRot(pivots.forearmRPivot, -0.62 + gest2 * 0.16, -0.04, -0.06);
      } else if (state === 'work') {
        const drill = Math.sin(t * 8.6) * 0.7 + Math.sin(t * 14.5) * 0.3;
        const impactVib = Math.sin(t * 28.0) * 0.032;
        dampRot(pivots.armLPivot, -0.86 + drill * 0.16 + impactVib, 0.15, -0.07);
        dampRot(pivots.forearmLPivot, -0.58 - drill * 0.14, 0.08, 0.05);
        dampRot(pivots.armRPivot, -0.80 - drill * 0.14 + impactVib, -0.15, 0.07);
        dampRot(pivots.forearmRPivot, -0.60 + drill * 0.12, -0.08, -0.05);
      } else if (state === 'photo') {
        const snap = Math.max(0, Math.sin(t * 2.4)) * 0.055;
        dampRot(pivots.armLPivot, -1.24 + snap, 0.22, -0.08);
        dampRot(pivots.forearmLPivot, -1.06 - snap * 0.7, 0.06, 0.14);
        dampRot(pivots.armRPivot, -1.16 + snap, -0.22, 0.08);
        dampRot(pivots.forearmRPivot, -0.98 - snap * 0.7, -0.06, -0.14);
      } else if (state === 'walk' || w > 0.05) {
        const stride = Math.sin(walkPhase) * 0.48 * w;
        const elbowLagL = (-0.34 - Math.max(0, stride) * 0.34 - Math.max(0, -stride) * 0.08) * w + (baseForeLX - 0.08) * (1 - w);
        const elbowLagR = (-0.34 - Math.max(0, -stride) * 0.34 - Math.max(0, stride) * 0.08) * w + (baseForeRX - 0.03) * (1 - w);
        dampRot(pivots.armLPivot, -stride * 0.78 - 0.04, 0.04, THREE.MathUtils.lerp(baseArmLZ, -0.13, w));
        dampRot(pivots.armRPivot, stride * 0.78 - 0.04, -0.04, THREE.MathUtils.lerp(baseArmRZ, 0.13, w));
        dampRot(pivots.forearmLPivot, elbowLagL, 0.03, 0.04);
        dampRot(pivots.forearmRPivot, elbowLagR, -0.03, -0.04);
      } else {
        // 'idle': natural asymmetric driver poise with gentle shoulder & elbow breathing
        const armSwing = Math.sin(t * 1.18) * 0.055 + Math.sin(t * 0.52) * 0.025;
        dampRot(pivots.armLPivot, baseArmLX - 0.06 + armSwing, 0.05, baseArmLZ - breathe * 0.026);
        dampRot(pivots.armRPivot, baseArmRX - 0.02 - armSwing * 0.85, -0.04, baseArmRZ + breathe * 0.026);
        dampRot(pivots.forearmLPivot, baseForeLX - 0.08 + breathe * 0.035, 0.04, -0.04);
        dampRot(pivots.forearmRPivot, baseForeRX - 0.03 - breathe * 0.028, -0.03, 0.04);
      }
    }

    // Leg motion: opposing stride + double-knee swing/stance flexion in 'walk', grounded athletic stance in 'idle'
    if (controlLegs) {
      const baseHipLX = (rig.userData?.glbBaseHipLX as number) ?? -0.02;
      const baseHipLY = (rig.userData?.glbBaseHipLY as number) ?? 0.05;
      const baseHipLZ = (rig.userData?.glbBaseHipLZ as number) ?? 0.015;
      const baseHipRX = (rig.userData?.glbBaseHipRX as number) ?? 0.02;
      const baseHipRY = (rig.userData?.glbBaseHipRY as number) ?? -0.05;
      const baseHipRZ = (rig.userData?.glbBaseHipRZ as number) ?? -0.015;
      const baseKneeLX = (rig.userData?.glbBaseKneeLX as number) ?? 0.04;
      const baseKneeRX = (rig.userData?.glbBaseKneeRX as number) ?? 0.04;

      if (state === 'walk' || w > 0.05) {
        const s = Math.sin(walkPhase);
        const c = Math.cos(walkPhase);
        const stanceL = Math.max(0, -Math.sin(walkPhase + 0.55)) * 0.14;
        const stanceR = Math.max(0, Math.sin(walkPhase + 0.55)) * 0.14;
        const kneeL = Math.max(0.06, -c * 0.60 + 0.14 + stanceL) * w + baseKneeLX * (1 - w);
        const kneeR = Math.max(0.06, c * 0.60 + 0.14 + stanceR) * w + baseKneeRX * (1 - w);
        dampRot(pivots.hipLPivot, s * 0.48 * w - 0.04 * w + baseHipLX * (1 - w), THREE.MathUtils.lerp(baseHipLY, 0.03, w), baseHipLZ);
        dampRot(pivots.hipRPivot, -s * 0.48 * w - 0.04 * w + baseHipRX * (1 - w), THREE.MathUtils.lerp(baseHipRY, -0.03, w), baseHipRZ);
        dampRot(pivots.kneeLPivot, kneeL, 0, 0);
        dampRot(pivots.kneeRPivot, kneeR, 0, 0);
      } else if (state === 'cheer') {
        const jump = Math.max(0, Math.sin(t * 4.8));
        dampRot(pivots.hipLPivot, -0.14 * (1 - jump) - 0.04, 0.06, 0.035);
        dampRot(pivots.hipRPivot, -0.10 * (1 - jump), -0.06, -0.035);
        dampRot(pivots.kneeLPivot, 0.24 * (1 - jump) + 0.04, 0, 0);
        dampRot(pivots.kneeRPivot, 0.18 * (1 - jump) + 0.04, 0, 0);
      } else if (state === 'work') {
        dampRot(pivots.hipLPivot, -0.26, 0.08, 0.04);
        dampRot(pivots.hipRPivot, -0.12, -0.08, -0.04);
        dampRot(pivots.kneeLPivot, 0.42, 0, 0);
        dampRot(pivots.kneeRPivot, 0.24, 0, 0);
      } else if (state === 'photo') {
        dampRot(pivots.hipLPivot, -0.14, 0.06, 0.03);
        dampRot(pivots.hipRPivot, -0.08, -0.06, -0.03);
        dampRot(pivots.kneeLPivot, 0.24, 0, 0);
        dampRot(pivots.kneeRPivot, 0.14, 0, 0);
      } else {
        // Weight shift onto one leg while the unloaded knee softens slightly
        const weightShift = sway * 0.045;
        dampRot(pivots.hipLPivot, baseHipLX - 0.02 + weightShift, baseHipLY, baseHipLZ + sway * 0.018);
        dampRot(pivots.hipRPivot, baseHipRX - 0.02 - weightShift, baseHipRY, baseHipRZ + sway * 0.018);
        dampRot(pivots.kneeLPivot, baseKneeLX + Math.max(0, -weightShift) * 1.8 + 0.02, 0, 0);
        dampRot(pivots.kneeRPivot, baseKneeRX + Math.max(0, weightShift) * 1.8 + 0.02, 0, 0);
      }
    }
    return;
  }

  // 3. Fallback animation on un-articulated model container
  if (modelContainer) {
    modelContainer.position.y = THREE.MathUtils.damp(
      modelContainer.position.y,
      baseModelY + Math.max(0, breathe) * 0.008,
      smoothLambda,
      dt
    );
    modelContainer.scale.y = THREE.MathUtils.damp(
      modelContainer.scale.y,
      baseScaleY * (1 + breathe * 0.008),
      smoothLambda,
      dt
    );
    modelContainer.rotation.y = THREE.MathUtils.damp(
      modelContainer.rotation.y,
      baseModelRotY + slowLook,
      smoothLambda,
      dt
    );
    modelContainer.rotation.z = THREE.MathUtils.damp(
      modelContainer.rotation.z,
      sway * 0.018,
      smoothLambda,
      dt
    );
  }
}
