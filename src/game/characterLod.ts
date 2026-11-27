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

export function registerCharacterLod(
  entry: Omit<CharacterLodEntry, 'currentTier'> & { initialTier?: CharacterLodTier }
): CharacterLodEntry {
  const fullEntry: CharacterLodEntry = {
    root: entry.root,
    tiers: entry.tiers,
    triCounts: {
      high: Math.max(1, entry.triCounts.high),
      medium: Math.max(1, entry.triCounts.medium),
      low: Math.max(1, entry.triCounts.low),
    },
    currentTier: entry.initialTier ?? 'high',
    onTierChange: entry.onTierChange,
  };
  registry.set(entry.root, fullEntry);
  entry.root.userData.characterLodEntry = fullEntry;
  const startTier: CharacterLodTier = isMobileTouchDevice() ? 'low' : fullEntry.currentTier;
  fullEntry.currentTier = startTier === 'high' ? 'medium' : 'high'; // force initial apply
  applyCharacterLodTier(fullEntry, startTier);
  return fullEntry;
}

export function unregisterCharacterLod(root: THREE.Object3D | null | undefined): void {
  if (!root) return;
  registry.delete(root);
}

export function clearCharacterLodRegistry(): void {
  registry.clear();
}

export function getActiveCharacterTriangleCount(): number {
  let total = 0;
  registry.forEach((entry) => {
    if (!isObjectVisibleInTree(entry.root)) return;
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
    if (!root.parent && !isAttachedToActiveScene(root)) {
      toRemove.push(root);
      return;
    }
    if (!isObjectVisibleInTree(root)) {
      return;
    }
    if (forceLow) {
      applyCharacterLodTier(entry, 'low');
      return;
    }
    root.getWorldPosition(_charWorldPos);
    const dist = cameraPos.distanceTo(_charWorldPos);
    const desired: CharacterLodTier =
      dist <= highDist ? 'high' : dist <= medDist ? 'medium' : 'low';
    _candidates.push({ entry, dist, desired });
  });

  for (let i = 0; i < toRemove.length; i++) {
    registry.delete(toRemove[i]);
  }

  if (forceLow || _candidates.length === 0) return;

  _candidates.sort((a, b) => a.dist - b.dist);

  // Reserve minimum Low-tier footprint for remaining characters so closest characters never starve distant ones beyond budget
  let reservedLowRemaining = 0;
  for (let i = 0; i < _candidates.length; i++) {
    reservedLowRemaining += _candidates[i].entry.triCounts.low;
  }

  let usedTris = 0;
  for (let i = 0; i < _candidates.length; i++) {
    const { entry, desired } = _candidates[i];
    reservedLowRemaining -= entry.triCounts.low;
    const availableForThis = budget - usedTris - reservedLowRemaining;

    let chosen: CharacterLodTier = 'low';
    if (desired === 'high') {
      if (entry.triCounts.high <= availableForThis) {
        chosen = 'high';
      } else if (entry.triCounts.medium <= availableForThis) {
        chosen = 'medium';
      } else {
        chosen = 'low';
      }
    } else if (desired === 'medium') {
      if (entry.triCounts.medium <= availableForThis) {
        chosen = 'medium';
      } else {
        chosen = 'low';
      }
    } else {
      chosen = 'low';
    }

    usedTris += entry.triCounts[chosen];
    applyCharacterLodTier(entry, chosen);
  }
}
