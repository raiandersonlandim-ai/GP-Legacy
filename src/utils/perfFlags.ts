import * as THREE from 'three';

export type PerfCategory = 'crowd' | 'trees' | 'buildings' | 'terrain';

export interface PerfFlags {
  debug: boolean;
  noShadows: boolean;
  noSSAO: boolean;
  noBloom: boolean;
  noPost: boolean;
  noCrowd: boolean;
  noTrees: boolean;
  noBuildings: boolean;
  noParticles: boolean;
  noAI: boolean;
  noTerrain: boolean;
  noHUD: boolean;
}

function parseBoolParam(qs: URLSearchParams, name: string): boolean {
  if (!qs.has(name)) return false;
  const val = (qs.get(name) ?? '').trim().toLowerCase();
  return val !== '0' && val !== 'false' && val !== 'off';
}

export function readPerfFlags(): PerfFlags {
  if (typeof window === 'undefined') {
    return {
      debug: false,
      noShadows: false,
      noSSAO: false,
      noBloom: false,
      noPost: false,
      noCrowd: false,
      noTrees: false,
      noBuildings: false,
      noParticles: false,
      noAI: false,
      noTerrain: false,
      noHUD: false,
    };
  }
  try {
    const qs = new URLSearchParams(window.location.search);
    return {
      debug: parseBoolParam(qs, 'debug') || qs.get('debugPerf') === '1',
      noShadows: parseBoolParam(qs, 'noShadows'),
      noSSAO: parseBoolParam(qs, 'noSSAO'),
      noBloom: parseBoolParam(qs, 'noBloom'),
      noPost: parseBoolParam(qs, 'noPost'),
      noCrowd: parseBoolParam(qs, 'noCrowd'),
      noTrees: parseBoolParam(qs, 'noTrees'),
      noBuildings: parseBoolParam(qs, 'noBuildings'),
      noParticles: parseBoolParam(qs, 'noParticles'),
      noAI: parseBoolParam(qs, 'noAI'),
      noTerrain: parseBoolParam(qs, 'noTerrain'),
      noHUD: parseBoolParam(qs, 'noHUD'),
    };
  } catch {
    return {
      debug: false,
      noShadows: false,
      noSSAO: false,
      noBloom: false,
      noPost: false,
      noCrowd: false,
      noTrees: false,
      noBuildings: false,
      noParticles: false,
      noAI: false,
      noTerrain: false,
      noHUD: false,
    };
  }
}

export const PERF_FLAGS: PerfFlags = readPerfFlags();

export function getActivePerfFlagLabels(flags: PerfFlags = PERF_FLAGS): string[] {
  const active: string[] = [];
  if (flags.noShadows) active.push('noShadows');
  if (flags.noSSAO) active.push('noSSAO');
  if (flags.noBloom) active.push('noBloom');
  if (flags.noPost) active.push('noPost');
  if (flags.noCrowd) active.push('noCrowd');
  if (flags.noTrees) active.push('noTrees');
  if (flags.noBuildings) active.push('noBuildings');
  if (flags.noParticles) active.push('noParticles');
  if (flags.noAI) active.push('noAI');
  if (flags.noTerrain) active.push('noTerrain');
  if (flags.noHUD) active.push('noHUD');
  return active;
}

export function isPerfCategoryHidden(
  category: PerfCategory,
  flags: PerfFlags = PERF_FLAGS
): boolean {
  switch (category) {
    case 'crowd':
      return flags.noCrowd;
    case 'trees':
      return flags.noTrees;
    case 'buildings':
      return flags.noBuildings;
    case 'terrain':
      return flags.noTerrain;
  }
}

export function markPerfCategory<T extends THREE.Object3D>(
  obj: T | null | undefined,
  category: PerfCategory
): T | null | undefined {
  if (!obj) return obj;
  obj.userData.perfCategory = category;
  if (isPerfCategoryHidden(category)) {
    obj.visible = false;
  }
  return obj;
}

export function applyPerfVisibilityToObject(
  root: THREE.Object3D | null | undefined,
  flags: PerfFlags = PERF_FLAGS
): void {
  if (!root) return;
  if (
    !flags.noCrowd &&
    !flags.noTrees &&
    !flags.noBuildings &&
    !flags.noTerrain
  ) {
    return;
  }
  root.traverse((obj) => {
    const cat = obj.userData?.perfCategory as PerfCategory | undefined;
    if (cat && isPerfCategoryHidden(cat, flags)) {
      obj.visible = false;
    }
  });
}
