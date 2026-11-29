import * as THREE from 'three';
import { ResolvedGraphicsProfile } from './graphicsProfile';
import { isMobileTouchDevice } from '../utils/mobileViewport';

export type CharacterLodTier = 'high' | 'medium' | 'low';

export interface CharacterLodEntry {
  root: THREE.Object3D;
  tiers: {
    high: THREE.Object3D[];
    medium: THREE.Object3D[];
    low: THREE.Object3D[];
  };
  triCounts: {
    high: number;
    medium: number;
    low: number;
  };
  currentTier: CharacterLodTier;
  isHero?: boolean;
  minTier?: CharacterLodTier;
  onTierChange?: (tier: CharacterLodTier) => void;
}

const registry = new Map<THREE.Object3D, CharacterLodEntry>();
const _charWorldPos = new THREE.Vector3();

function isAttachedToActiveScene(obj: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if ((cur as THREE.Scene).isScene) return true;
    cur = cur.parent;
  }
  return false;
}

function isObjectVisibleInTree(obj: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (!cur.visible) return false;
    cur = cur.parent;
  }
  return true;
}

export function countGeometryTriangles(root: THREE.Object3D): number {
  let total = 0;
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    const geo = mesh.geometry;
    if (geo.index) {
      total += Math.floor(geo.index.count / 3);
    } else if (geo.attributes.position) {
      total += Math.floor(geo.attributes.position.count / 3);
    }
  });
  return total;
}

export function countObjectsTriangles(objects: THREE.Object3D[]): number {
  let sum = 0;
  for (let i = 0; i < objects.length; i++) {
    sum += countGeometryTriangles(objects[i]);
  }
  return sum;
}

export function applyCharacterLodTier(
  entry: CharacterLodEntry,
  tier: CharacterLodTier
): void {
  const { high, medium, low } = entry.tiers;
  for (let i = 0; i < high.length; i++) high[i].visible = tier === 'high';
  for (let i = 0; i < medium.length; i++) medium[i].visible = tier === 'medium';
  for (let i = 0; i < low.length; i++) low[i].visible = tier === 'low';
  if (entry.currentTier !== tier) {
    entry.currentTier = tier;
    entry.root.userData.activeCharacterLod = tier;
    entry.onTierChange?.(tier);
  }
}

const TIER_RANK: Record<CharacterLodTier, number> = {
  low: 0,
  medium: 1,
  high: 2,
};

function maxLodTier(a: CharacterLodTier, b?: CharacterLodTier): CharacterLodTier {
  if (!b) return a;
  return TIER_RANK[a] >= TIER_RANK[b] ? a : b;
}

export function registerCharacterLod(
  entry: Omit<CharacterLodEntry, 'currentTier'> & { initialTier?: CharacterLodTier }
): CharacterLodEntry {
  const defaultFloor: CharacterLodTier | undefined =
    entry.minTier ?? (entry.isHero ? 'medium' : undefined);
  const fullEntry: CharacterLodEntry = {
    root: entry.root,
    tiers: entry.tiers,
    triCounts: {
      high: Math.max(1, entry.triCounts.high),
      medium: Math.max(1, entry.triCounts.medium),
      low: Math.max(1, entry.triCounts.low),
    },
    currentTier: entry.initialTier ?? 'high',
    isHero: Boolean(entry.isHero),
    minTier: defaultFloor,
    onTierChange: entry.onTierChange,
  };
  registry.set(entry.root, fullEntry);
  entry.root.userData.characterLodEntry = fullEntry;
  const startTier: CharacterLodTier =
    entry.isHero || entry.minTier === 'high'
      ? 'high'
      : isMobileTouchDevice()
      ? maxLodTier('low', defaultFloor)
      : maxLodTier(fullEntry.currentTier, defaultFloor);
  fullEntry.currentTier = startTier === 'high' ? 'medium' : 'high'; // force initial apply
  applyCharacterLodTier(fullEntry, startTier);
  return fullEntry;
}

export function unregisterCharacterLod(root: THREE.Object3D | null | undefined): void {
  if (!root) return;
  registry.delete(root);
  if (root.userData?.characterLodEntry) {
    delete root.userData.characterLodEntry;
  }
}

export function clearCharacterLodRegistry(): void {
  registry.forEach((_entry, root) => {
    if (root.userData?.characterLodEntry) {
      delete root.userData.characterLodEntry;
    }
  });
  registry.clear();
}

export function getActiveCharacterTriangleCount(): number {
  let total = 0;
  registry.forEach((entry) => {
    if (!isAttachedToActiveScene(entry.root) || !isObjectVisibleInTree(entry.root)) return;
    total += entry.triCounts[entry.currentTier];
  });
  return total;
}

interface SortableLodCandidate {
  entry: CharacterLodEntry;
  dist: number;
  desired: CharacterLodTier;
}

const _candidates: SortableLodCandidate[] = [];

/**
 * Updates 3-level character LOD (high <= 15m, medium <= 40m, low > 40m; mobile = Low only)
 * and strictly enforces scene-wide active character triangle budget (150k Ultra / 80k High / 30k Medium).
 */
export function updateCharacterLODs(
  cameraPos: THREE.Vector3,
  profile?: ResolvedGraphicsProfile | null
): void {
  if (registry.size === 0) return;

  const forceLow =
    Boolean(profile?.forceLowCharacterLod) || isMobileTouchDevice();
  const highDist = profile?.characterLodHighDist ?? 15;
  const medDist = profile?.characterLodMediumDist ?? 40;
  const budget = profile?.characterTriangleBudget ?? 80_000;

  _candidates.length = 0;
  const toRemove: THREE.Object3D[] = [];

  registry.forEach((entry, root) => {
    if (!isAttachedToActiveScene(root)) {
      if (!root.parent) {
        toRemove.push(root);
      }
      return;
    }
    if (!isObjectVisibleInTree(root)) {
      return;
    }
    root.getWorldPosition(_charWorldPos);
    const dist = cameraPos.distanceTo(_charWorldPos);
    if (forceLow) {
      let mobileTier: CharacterLodTier = 'low';
      if (entry.minTier === 'high' || (entry.isHero && dist <= 14)) {
        mobileTier = 'high';
      } else if (entry.isHero || entry.minTier === 'medium') {
        mobileTier = 'medium';
      }
      applyCharacterLodTier(entry, maxLodTier(mobileTier, entry.minTier));
      return;
    }
    const desired: CharacterLodTier = maxLodTier(
      dist <= highDist ? 'high' : dist <= medDist ? 'medium' : 'low',
      entry.minTier
    );
    _candidates.push({ entry, dist, desired });
  });

  for (let i = 0; i < toRemove.length; i++) {
    unregisterCharacterLod(toRemove[i]);
  }

  if (forceLow || _candidates.length === 0) return;

  _candidates.sort((a, b) => a.dist - b.dist);

  // Reserve minimum tier footprint for remaining characters so closest characters never starve distant ones beyond budget
  let reservedFloorRemaining = 0;
  for (let i = 0; i < _candidates.length; i++) {
    const floorTier = _candidates[i].entry.minTier ?? 'low';
    reservedFloorRemaining += _candidates[i].entry.triCounts[floorTier];
  }

  let usedTris = 0;
  for (let i = 0; i < _candidates.length; i++) {
    const { entry, desired } = _candidates[i];
    const floorTier = entry.minTier ?? 'low';
    reservedFloorRemaining -= entry.triCounts[floorTier];
    const availableForThis = budget - usedTris - reservedFloorRemaining;

    let chosen: CharacterLodTier = floorTier;
    if (desired === 'high') {
      if (entry.triCounts.high <= availableForThis || floorTier === 'high') {
        chosen = 'high';
      } else if (entry.triCounts.medium <= availableForThis || floorTier === 'medium') {
        chosen = 'medium';
      } else {
        chosen = 'low';
      }
    } else if (desired === 'medium') {
      if (entry.triCounts.medium <= availableForThis || floorTier === 'medium') {
        chosen = 'medium';
      } else {
        chosen = 'low';
      }
    } else {
      chosen = floorTier;
    }

    usedTris += entry.triCounts[chosen];
    applyCharacterLodTier(entry, maxLodTier(chosen, entry.minTier));
  }
}
