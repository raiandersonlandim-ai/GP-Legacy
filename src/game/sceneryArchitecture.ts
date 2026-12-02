import * as THREE from 'three';
import { BuildingCollider, TrackTheme } from '../types/game';
import { markPerfCategory } from '../utils/perfFlags';

export const TRACK_CORRIDOR_MARGIN = 4.0;

export interface PitCorridorConfig {
  entryOpenStart: number;
  dividerStart: number;
  pitBoxT: number;
  dividerEnd: number;
  exitOpenEnd: number;
}

export const PIT_CORRIDOR_T: PitCorridorConfig = {
  entryOpenStart: 0.884,
  dividerStart: 0.932,
  pitBoxT: 0.955,
  dividerEnd: 0.972,
  exitOpenEnd: 0.993,
};

export const TRACK_PIT_CORRIDOR_CONFIGS: Record<string, PitCorridorConfig> = {
  interlagos: { entryOpenStart: 0.884, dividerStart: 0.932, pitBoxT: 0.955, dividerEnd: 0.972, exitOpenEnd: 0.993 },
  monza: { entryOpenStart: 0.884, dividerStart: 0.932, pitBoxT: 0.955, dividerEnd: 0.972, exitOpenEnd: 0.993 },
  suzuka: { entryOpenStart: 0.892, dividerStart: 0.928, pitBoxT: 0.955, dividerEnd: 0.976, exitOpenEnd: 0.993 },
  hungaroring: { entryOpenStart: 0.898, dividerStart: 0.930, pitBoxT: 0.955, dividerEnd: 0.977, exitOpenEnd: 0.993 },
  red_bull_ring: { entryOpenStart: 0.903, dividerStart: 0.932, pitBoxT: 0.956, dividerEnd: 0.978, exitOpenEnd: 0.993 },
  nurburgring: { entryOpenStart: 0.906, dividerStart: 0.934, pitBoxT: 0.957, dividerEnd: 0.978, exitOpenEnd: 0.993 },
  monaco: { entryOpenStart: 0.909, dividerStart: 0.930, pitBoxT: 0.954, dividerEnd: 0.977, exitOpenEnd: 0.994 },
  zandvoort: { entryOpenStart: 0.916, dividerStart: 0.938, pitBoxT: 0.959, dividerEnd: 0.979, exitOpenEnd: 0.994 },
  donington: { entryOpenStart: 0.922, dividerStart: 0.940, pitBoxT: 0.960, dividerEnd: 0.980, exitOpenEnd: 0.994 },
  marina_bay: { entryOpenStart: 0.923, dividerStart: 0.940, pitBoxT: 0.960, dividerEnd: 0.980, exitOpenEnd: 0.994 },
  cota: { entryOpenStart: 0.929, dividerStart: 0.944, pitBoxT: 0.963, dividerEnd: 0.981, exitOpenEnd: 0.994 },
  spa: { entryOpenStart: 0.937, dividerStart: 0.950, pitBoxT: 0.965, dividerEnd: 0.980, exitOpenEnd: 0.994 },
  silverstone: { entryOpenStart: 0.940, dividerStart: 0.952, pitBoxT: 0.967, dividerEnd: 0.981, exitOpenEnd: 0.994 },
  imola: { entryOpenStart: 0.945, dividerStart: 0.957, pitBoxT: 0.969, dividerEnd: 0.982, exitOpenEnd: 0.994 },
  montreal: { entryOpenStart: 0.946, dividerStart: 0.958, pitBoxT: 0.970, dividerEnd: 0.983, exitOpenEnd: 0.994 },
  yas_marina: { entryOpenStart: 0.950, dividerStart: 0.960, pitBoxT: 0.972, dividerEnd: 0.984, exitOpenEnd: 0.994 },
};

export function getPitCorridorConfig(themeId?: string): PitCorridorConfig {
  if (themeId && TRACK_PIT_CORRIDOR_CONFIGS[themeId]) {
    return TRACK_PIT_CORRIDOR_CONFIGS[themeId];
  }
  return PIT_CORRIDOR_T;
}

export function samplePitRibbonMetrics(
  halfW: number,
  curbW: number,
  pitLaneOffset: number,
  t: number,
  pitConfig: PitCorridorConfig = PIT_CORRIDOR_T
): {
  inPitZone: boolean;
  inEntryOpening: boolean;
  inDividerZone: boolean;
  inExitOpening: boolean;
  centerLat: number;
  innerEdgeLat: number;
  outerBarrierLat: number;
  dividerLat: number;
  pitBlend: number;
} {
  const { entryOpenStart, dividerStart, dividerEnd, exitOpenEnd } = pitConfig;
  const dividerLat = -(halfW + 1.05);
  const pitStraightOuterLat = pitLaneOffset - 3.9;
  const trackOuterLipLat = -(halfW + curbW);
  const smooth = (x: number) => {
    const c = Math.max(0, Math.min(1, x));
    return c * c * (3 - 2 * c);
  };
  const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

  if (t < entryOpenStart || t > exitOpenEnd) {
    return {
      inPitZone: false,
      inEntryOpening: false,
      inDividerZone: false,
      inExitOpening: false,
      centerLat: -(halfW - 1.4),
      innerEdgeLat: -halfW,
      outerBarrierLat: trackOuterLipLat,
      dividerLat,
      pitBlend: 0,
    };
  }

  let pitBlend = 1;
  let inEntryOpening = false;
  let inDividerZone = false;
  let inExitOpening = false;

  if (t < dividerStart) {
    inEntryOpening = true;
    const u = Math.max(0, Math.min(1, (t - entryOpenStart) / Math.max(1e-4, dividerStart - entryOpenStart)));
    pitBlend = smooth(Math.pow(u, 0.58));
  } else if (t <= dividerEnd) {
    inDividerZone = true;
    pitBlend = 1;
  } else {
    inExitOpening = true;
    const u = Math.max(0, Math.min(1, (t - dividerEnd) / Math.max(1e-4, exitOpenEnd - dividerEnd)));
    pitBlend = 1 - smooth(Math.pow(u, 1.15));
  }

  const outerBarrierLat = lerp(trackOuterLipLat, pitStraightOuterLat, pitBlend);
  const innerEdgeLat = lerp(-(halfW - 1.5), dividerLat - 0.12, pitBlend);
  const centerLat = 0.5 * (outerBarrierLat + innerEdgeLat);

  return {
    inPitZone: true,
    inEntryOpening,
    inDividerZone,
    inExitOpening,
    centerLat,
    innerEdgeLat,
    outerBarrierLat,
    dividerLat,
    pitBlend,
  };
}

interface SplineSpatialData {
  n: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  cellSize: number;
  gridW: number;
  gridH: number;
  gridOriginX: number;
  gridOriginZ: number;
  cells: (Uint16Array | null)[];
  zStripCount: number;
  zStripInvStep: number;
  zStrips: Uint16Array[];
  coarseStride: number;
  pitFlatY: number;
  seenStamp: Int32Array;
  stampCounter: number;
}

const splineSpatialCache = new WeakMap<THREE.Vector3[], SplineSpatialData>();

function getSplineSpatialData(samplePoints: THREE.Vector3[]): SplineSpatialData {
  const cached = splineSpatialCache.get(samplePoints);
  if (cached) return cached;

  const n = samplePoints.length;
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < n; i++) {
    const p = samplePoints[i];
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  }
  if (!Number.isFinite(minX)) {
    minX = 0;
    maxX = 1;
    minZ = 0;
    maxZ = 1;
  }

  const pad = 54;
  const spanX = Math.max(100, maxX - minX + pad * 2);
  const spanZ = Math.max(100, maxZ - minZ + pad * 2);
  const cellSize = Math.max(28, Math.ceil(Math.max(spanX, spanZ) / 64));
  const gridOriginX = minX - pad;
  const gridOriginZ = minZ - pad;
  const gridW = Math.max(1, Math.ceil(spanX / cellSize));
  const gridH = Math.max(1, Math.ceil(spanZ / cellSize));

  const tempBuckets: number[][] = new Array(gridW * gridH);
  const zStripCount = 128;
  const zSpan = Math.max(1e-3, maxZ - minZ);
  const zStripInvStep = zStripCount / zSpan;
  const zTemp: number[][] = Array.from({ length: zStripCount }, () => []);

  for (let i = 0; i < n; i++) {
    const a = samplePoints[i];
    const b = samplePoints[(i + 1) % n];

    const segMinX = Math.min(a.x, b.x) - pad;
    const segMaxX = Math.max(a.x, b.x) + pad;
    const segMinZ = Math.min(a.z, b.z) - pad;
    const segMaxZ = Math.max(a.z, b.z) + pad;

    const gx0 = Math.max(0, Math.floor((segMinX - gridOriginX) / cellSize));
    const gx1 = Math.min(gridW - 1, Math.floor((segMaxX - gridOriginX) / cellSize));
    const gz0 = Math.max(0, Math.floor((segMinZ - gridOriginZ) / cellSize));
    const gz1 = Math.min(gridH - 1, Math.floor((segMaxZ - gridOriginZ) / cellSize));

    for (let gz = gz0; gz <= gz1; gz++) {
      const rowOff = gz * gridW;
      for (let gx = gx0; gx <= gx1; gx++) {
        const cIdx = rowOff + gx;
        let arr = tempBuckets[cIdx];
        if (!arr) {
          arr = [];
          tempBuckets[cIdx] = arr;
        }
        arr.push(i);
      }
    }

    const zLo = Math.min(a.z, b.z);
    const zHi = Math.max(a.z, b.z);
    const s0 = Math.max(0, Math.min(zStripCount - 1, Math.floor((zLo - minZ) * zStripInvStep)));
    const s1 = Math.max(0, Math.min(zStripCount - 1, Math.floor((zHi - minZ) * zStripInvStep)));
    for (let s = s0; s <= s1; s++) {
      zTemp[s].push(i);
    }
  }

  const cells: (Uint16Array | null)[] = new Array(gridW * gridH);
  for (let c = 0; c < cells.length; c++) {
    cells[c] = tempBuckets[c] ? Uint16Array.from(tempBuckets[c]) : null;
  }
  const zStrips: Uint16Array[] = zTemp.map((arr) => Uint16Array.from(arr));

  const pitExact = 0.955 * n;
  const p0 = Math.floor(pitExact) % Math.max(1, n);
  const p1 = (p0 + 1) % Math.max(1, n);
  const pAlpha = pitExact - Math.floor(pitExact);
  const pitFlatY =
    n > 0 ? samplePoints[p0].y + (samplePoints[p1].y - samplePoints[p0].y) * pAlpha : 0;

  const data: SplineSpatialData = {
    n,
    minX,
    maxX,
    minZ,
    maxZ,
    cellSize,
    gridW,
    gridH,
    gridOriginX,
    gridOriginZ,
    cells,
    zStripCount,
    zStripInvStep,
    zStrips,
    coarseStride: Math.max(1, Math.floor(n / 48)),
    pitFlatY,
    seenStamp: new Int32Array(Math.max(1, n)),
    stampCounter: 1,
  };
  splineSpatialCache.set(samplePoints, data);
  return data;
}

function getGridCellSegments(
  spatial: SplineSpatialData,
  wx: number,
  wz: number
): Uint16Array | null {
  const gx = Math.floor((wx - spatial.gridOriginX) / spatial.cellSize);
  const gz = Math.floor((wz - spatial.gridOriginZ) / spatial.cellSize);
  if (gx < 0 || gx >= spatial.gridW || gz < 0 || gz >= spatial.gridH) return null;
  return spatial.cells[gz * spatial.gridW + gx];
}

export interface PlacedFootprint {
  x: number;
  z: number;
  r: number;
}

export interface TrackClearanceChecker {
  canPlace: (x: number, z: number, radius: number, extraTrackMargin?: number) => boolean;
  isClearOfTrackCorridor: (
    x: number,
    z: number,
    radius?: number,
    extraTrackMargin?: number
  ) => boolean;
  registerFootprint: (x: number, z: number, radius: number) => void;
  getMinTrackDist: (x: number, z: number) => number;
  getRunoffAt: (t: number) => { left: number; right: number };
  placed: PlacedFootprint[];
  samplePoints: THREE.Vector3[];
  sampleBinormals: THREE.Vector3[];
  pitLaneOffset: number;
  sampleRunoffLeft?: number[];
  sampleRunoffRight?: number[];
}

export function createTrackClearanceChecker(
  samplePoints: THREE.Vector3[],
  sampleBinormals: THREE.Vector3[],
  halfW: number,
  curbW: number,
  pitLaneOffset: number,
  sampleRunoffLeft?: number[],
  sampleRunoffRight?: number[],
  pitConfig: PitCorridorConfig = PIT_CORRIDOR_T
): TrackClearanceChecker {
  const n = samplePoints.length;
  const spatial = getSplineSpatialData(samplePoints);
  const placed: PlacedFootprint[] = [];
  const pitStartIdx = Math.floor(n * pitConfig.entryOpenStart);
  const pitEndIdx = Math.ceil(n * pitConfig.exitOpenEnd);
  let lastClosestIdx = 0;

  const getRunoffAt = (t: number): { left: number; right: number } => {
    if (!sampleRunoffLeft || !sampleRunoffRight || sampleRunoffLeft.length !== n) {
      return { left: 0, right: 0 };
    }
    const wrapped = ((t % 1) + 1) % 1;
    const exactIdx = wrapped * n;
    const idx0 = Math.floor(exactIdx) % n;
    const idx1 = (idx0 + 1) % n;
    const alpha = exactIdx - Math.floor(exactIdx);
    return {
      left: THREE.MathUtils.lerp(sampleRunoffLeft[idx0], sampleRunoffLeft[idx1], alpha),
      right: THREE.MathUtils.lerp(sampleRunoffRight[idx0], sampleRunoffRight[idx1], alpha),
    };
  };

  const evaluateTrackClearance = (
    x: number,
    z: number
  ): { minDist: number; requiredBarrierOffset: number; minClearance: number } => {
    let minSq = Infinity;
    let minClearance = Infinity;
    let bestBarrierOffset = halfW + curbW;
    let bestIdx = lastClosestIdx;

    const stamp = ++spatial.stampCounter;
    if (stamp > 1_000_000_000) {
      spatial.seenStamp.fill(0);
      spatial.stampCounter = 1;
    }
    const curStamp = spatial.stampCounter;

    const evalSeg = (i: number) => {
      if (spatial.seenStamp[i] === curStamp) return;
      spatial.seenStamp[i] = curStamp;

      const next = (i + 1) % n;
      const ptA = samplePoints[i];
      const ptB = samplePoints[next];
      const rightA = sampleBinormals[i];
      const rightB = sampleBinormals[next];

      const abx = ptB.x - ptA.x;
      const abz = ptB.z - ptA.z;
      const abLenSq = abx * abx + abz * abz;
      const u =
        abLenSq > 1e-6
          ? THREE.MathUtils.clamp(((x - ptA.x) * abx + (z - ptA.z) * abz) / abLenSq, 0, 1)
          : 0;
      const cx = ptA.x + abx * u;
      const cz = ptA.z + abz * u;
      const dx = x - cx;
      const dz = z - cz;
      const dSq = dx * dx + dz * dz;
      const d = Math.sqrt(dSq);
      const rx = rightA.x + (rightB.x - rightA.x) * u;
      const rz = rightA.z + (rightB.z - rightA.z) * u;
      const lat = dx * rx + dz * rz;
      const rL = sampleRunoffLeft
        ? THREE.MathUtils.lerp(sampleRunoffLeft[i], sampleRunoffLeft[next], u)
        : 0;
      const rR = sampleRunoffRight
        ? THREE.MathUtils.lerp(sampleRunoffRight[i], sampleRunoffRight[next], u)
        : 0;
      const nearestRunoff = lat < 0 ? rL : rR;
      const reqBarrier = halfW + curbW + nearestRunoff;
      const clear = d - reqBarrier;

      if (dSq < minSq) {
        minSq = dSq;
        bestIdx = i;
      }
      if (clear < minClearance) {
        minClearance = clear;
        bestBarrierOffset = reqBarrier;
      }

      if (pitLaneOffset !== 0 && i >= pitStartIdx && i <= pitEndIdx) {
        const tA = i / n;
        const tB = Math.min(0.999999, (i + 1) / n);
        const mA = samplePitRibbonMetrics(halfW, curbW, pitLaneOffset, tA, pitConfig);
        const mB = samplePitRibbonMetrics(halfW, curbW, pitLaneOffset, tB, pitConfig);
        const pax = ptA.x + rightA.x * mA.centerLat;
        const paz = ptA.z + rightA.z * mA.centerLat;
        const pbx = ptB.x + rightB.x * mB.centerLat;
        const pbz = ptB.z + rightB.z * mB.centerLat;
        const pabx = pbx - pax;
        const pabz = pbz - paz;
        const pLenSq = pabx * pabx + pabz * pabz;
        const pu =
          pLenSq > 1e-6
            ? THREE.MathUtils.clamp(((x - pax) * pabx + (z - paz) * pabz) / pLenSq, 0, 1)
            : 0;
        const pdx = x - (pax + pabx * pu);
        const pdz = z - (paz + pabz * pu);
        const pSq = pdx * pdx + pdz * pdz;
        const pd = Math.sqrt(pSq);
        const mP = samplePitRibbonMetrics(
          halfW,
          curbW,
          pitLaneOffset,
          THREE.MathUtils.lerp(tA, tB, pu),
          pitConfig
        );
        const pitHalf = 0.5 * (mP.innerEdgeLat - mP.outerBarrierLat);
        const pitReq = Math.max(3.6, pitHalf + 0.65);
        const pitClear = pd - pitReq;
        if (pSq < minSq) {
          minSq = pSq;
          bestIdx = i;
        }
        if (pitClear < minClearance) {
          minClearance = pitClear;
          bestBarrierOffset = pitReq;
        }
      }
    };

    const gridCell = getGridCellSegments(spatial, x, z);
    if (gridCell && gridCell.length > 0) {
      for (let k = 0; k < gridCell.length; k++) {
        evalSeg(gridCell[k]);
      }
      for (let off = -6; off <= 6; off++) {
        evalSeg((lastClosestIdx + off + n) % n);
      }
    } else {
      const stride = spatial.coarseStride;
      let bestCoarse = 0;
      let bestCoarseSq = Infinity;
      for (let i = 0; i < n; i += stride) {
        const pt = samplePoints[i];
        const dSq = (x - pt.x) * (x - pt.x) + (z - pt.z) * (z - pt.z);
        if (dSq < bestCoarseSq) {
          bestCoarseSq = dSq;
          bestCoarse = i;
        }
      }
      const win = stride + 4;
      for (let off = -win; off <= win; off++) {
        evalSeg((bestCoarse + off + n) % n);
      }
    }

    lastClosestIdx = bestIdx;
    return {
      minDist: Math.sqrt(minSq),
      requiredBarrierOffset: bestBarrierOffset,
      minClearance,
    };
  };

  const getMinTrackDist = (x: number, z: number): number => {
    return evaluateTrackClearance(x, z).minDist;
  };

  const isClearOfTrackCorridor = (
    x: number,
    z: number,
    radius = 0,
    extraTrackMargin = TRACK_CORRIDOR_MARGIN
  ): boolean => {
    const clearance = evaluateTrackClearance(x, z);
    const effectiveMargin = Math.max(extraTrackMargin, TRACK_CORRIDOR_MARGIN);
    return clearance.minClearance >= radius + effectiveMargin;
  };

  const canPlace = (
    x: number,
    z: number,
    radius: number,
    extraTrackMargin = TRACK_CORRIDOR_MARGIN
  ): boolean => {
    if (!isClearOfTrackCorridor(x, z, radius, extraTrackMargin)) return false;

    for (let i = 0; i < placed.length; i++) {
      const p = placed[i];
      const dx = x - p.x;
      const dz = z - p.z;
      const minSep = radius + p.r + 0.7;
      if (dx * dx + dz * dz < minSep * minSep) return false;
    }
    return true;
  };

  const registerFootprint = (x: number, z: number, radius: number) => {
    placed.push({ x, z, r: radius });
  };

  return {
    canPlace,
    isClearOfTrackCorridor,
    registerFootprint,
    getMinTrackDist,
    getRunoffAt,
    placed,
    samplePoints,
    sampleBinormals,
    pitLaneOffset,
    sampleRunoffLeft,
    sampleRunoffRight,
  };
}

export function createGroundTerrainTexture(
  themeId: string,
  options?: { texSize?: number; anisotropy?: number }
): THREE.CanvasTexture {
  const size = options?.texSize ?? 512;
  const anisotropy = options?.anisotropy ?? 8;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const palette: Record<string, { base: string; alt: string; accent: string; dark: string }> = {
    monaco: { base: '#3d454f', alt: '#48525d', accent: '#525d69', dark: '#2b323b' },
    yas_marina: { base: '#8c7353', alt: '#9c815f', accent: '#776146', dark: '#5d4b35' },
    marina_bay: { base: '#1a2029', alt: '#252d38', accent: '#36414f', dark: '#10141b' },
    donington: { base: '#2c4928', alt: '#375931', accent: '#243d20', dark: '#192b16' },
    spa: { base: '#274324', alt: '#31522d', accent: '#1f371c', dark: '#162814' },
    suzuka: { base: '#30502b', alt: '#3c6236', accent: '#274222', dark: '#1b2f18' },
    silverstone: { base: '#32542e', alt: '#3e6638', accent: '#294524', dark: '#1d3219' },
    monza: { base: '#31522c', alt: '#3c6336', accent: '#274323', dark: '#1b3018' },
    interlagos: { base: '#33572d', alt: '#3f6a37', accent: '#284623', dark: '#1c3219' },
    red_bull_ring: { base: '#33582e', alt: '#406b39', accent: '#294724', dark: '#1d3319' },
    cota: { base: '#786649', alt: '#656a43', accent: '#5a4b35', dark: '#423726' },
    hungaroring: { base: '#626c3e', alt: '#717c48', accent: '#515934', dark: '#3b4125' },
    zandvoort: { base: '#a18e70', alt: '#af9c7d', accent: '#5f6c49', dark: '#7c6b52' },
    imola: { base: '#31522d', alt: '#3c6337', accent: '#274323', dark: '#1b3019' },
    montreal: { base: '#2d4f36', alt: '#386043', accent: '#233f2a', dark: '#182c1d' },
    nurburgring: { base: '#243d27', alt: '#2e4c31', accent: '#1c311f', dark: '#132215' },
  };
  const pal = palette[themeId] || palette.interlagos;

  ctx.fillStyle = pal.base;
  ctx.fillRect(0, 0, size, size);

  const scale = size / 512;

  if (themeId === 'monaco' || themeId === 'marina_bay') {
    const tile = Math.round(32 * scale);
    ctx.fillStyle = pal.alt;
    for (let y = 0; y < size; y += tile) {
      for (let x = 0; x < size; x += tile) {
        if (((x / tile + y / tile) | 0) % 2 === 0) ctx.fillRect(x, y, tile - 2, tile - 2);
      }
    }
    ctx.strokeStyle = themeId === 'marina_bay' ? 'rgba(56, 189, 248, 0.16)' : 'rgba(15, 23, 42, 0.2)';
    ctx.lineWidth = Math.max(1, Math.round(2 * scale));
    const gridStep = Math.round(64 * scale);
    for (let k = 0; k < size; k += gridStep) {
      ctx.beginPath();
      ctx.moveTo(k, 0);
      ctx.lineTo(k, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, k);
      ctx.lineTo(size, k);
      ctx.stroke();
    }
    // Fine stone aggregate grain
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    const specks = Math.round(1400 * scale);
    for (let k = 0; k < specks; k++) {
      ctx.fillRect((k * 107) % size, (k * 179) % size, Math.max(1, scale * 1.5), Math.max(1, scale * 1.5));
    }
  } else if (themeId === 'yas_marina' || themeId === 'zandvoort') {
    ctx.fillStyle = pal.alt;
    const band = Math.round(28 * scale);
    for (let y = 0; y < size; y += band) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(size * 0.3, y + 10 * scale, size * 0.7, y - 10 * scale, size, y);
      ctx.lineTo(size, y + 14 * scale);
      ctx.lineTo(0, y + 14 * scale);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = pal.dark;
    const ripples = Math.round(900 * scale);
    for (let k = 0; k < ripples; k++) {
      ctx.fillRect((k * 83) % size, (k * 149) % size, Math.max(2, 4 * scale), Math.max(1, 1.5 * scale));
    }
    if (themeId === 'zandvoort') {
      ctx.fillStyle = pal.accent;
      for (let k = 0; k < Math.round(520 * scale); k++) {
        ctx.fillRect((k * 89) % size, (k * 151) % size, 6 * scale, 4 * scale);
      }
    }
  } else {
    // Natural parkland turf with subtle blended variation & organic clover/grass grain (no harsh striping)
    for (let y = 0; y < size; y += 64 * scale) {
      const grad = ctx.createLinearGradient(0, y, 0, y + 64 * scale);
      grad.addColorStop(0, 'rgba(255,255,255,0.03)');
      grad.addColorStop(0.5, 'rgba(0,0,0,0.025)');
      grad.addColorStop(1, 'rgba(255,255,255,0.03)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, y, size, 64 * scale);
    }
    // Organic patchy earth & moss variation
    for (let p = 0; p < 64; p++) {
      const px = (p * 113) % size;
      const py = (p * 197) % size;
      const rad = (16 + (p % 6) * 9) * scale;
      ctx.fillStyle = p % 2 === 0 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.035)';
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    const grassSpecks = Math.round(2400 * scale);
    ctx.fillStyle = pal.accent;
    for (let k = 0; k < grassSpecks; k++) {
      const gx = (k * 73) % size;
      const gy = (k * 137) % size;
      ctx.fillRect(gx, gy, Math.max(1.5, 2.5 * scale), Math.max(1.5, 2.5 * scale));
    }
    ctx.fillStyle = pal.dark;
    for (let k = 0; k < Math.round(1000 * scale); k++) {
      const gx = (k * 97 + 19) % size;
      const gy = (k * 163 + 11) % size;
      ctx.fillRect(gx, gy, Math.max(1, 2 * scale), Math.max(1, 2 * scale));
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(42, 42);
  tex.anisotropy = anisotropy;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSidewalkTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 32) {
    for (let x = 0; x < size; x += 32) {
      ctx.fillStyle = (x + y) % 64 === 0 ? '#dbe2ea' : '#c4ceda';
      ctx.fillRect(x + 1, y + 1, 30, 30);
    }
  }
  // Red-and-white Riviera curb edge band
  ctx.fillStyle = '#dc2626';
  for (let x = 0; x < size; x += 64) {
    ctx.fillRect(x, 0, 32, 16);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(x + 32, 0, 32, 16);
    ctx.fillStyle = '#dc2626';
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRoofTexture(style: 'terracotta' | 'slate' | 'copper'): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  if (style === 'terracotta') {
    ctx.fillStyle = '#b45339';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 20) {
      for (let x = 0; x < size; x += 24) {
        ctx.fillStyle = (x + y) % 40 === 0 ? '#c96548' : '#9c422b';
        ctx.fillRect(x + 1, y + 1, 21, 17);
      }
    }
  } else if (style === 'copper') {
    ctx.fillStyle = '#2d7a73';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(167, 243, 208, 0.25)';
    ctx.lineWidth = 3;
    for (let x = 0; x < size; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, size);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#273244';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 16) {
      for (let x = 0; x < size; x += 28) {
        ctx.fillStyle = ((x / 28 + y / 16) % 2 === 0) ? '#334155' : '#1e293b';
        ctx.fillRect(x + 1, y + 1, 26, 14);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface MonacoFacadeSpec {
  wallBg: string;
  trimColor: string;
  shutterColor: string;
  curtainColor: string;
  shopBg: string;
  shopSign: string;
  awningAccent: string;
  isModernGlass?: boolean;
}

function createMonacoFacadeTexture(spec: MonacoFacadeSpec): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  if (spec.isModernGlass) {
    // Sleek Monte-Carlo marina glass & champagne tower facade
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);

    const floors = 8;
    const floorH = h / floors;
    for (let f = 0; f < floors; f++) {
      const fy = f * floorH;
      // Glass pane vertical gradient
      const grad = ctx.createLinearGradient(0, fy, 0, fy + floorH);
      grad.addColorStop(0, f === floors - 1 ? '#1e293b' : '#1e3a5f');
      grad.addColorStop(0.55, '#38bdf8');
      grad.addColorStop(1, '#0c4a6e');
      ctx.fillStyle = grad;
      ctx.fillRect(10, fy + 8, w - 20, floorH - 16);

      // Warm lit interior rooms
      for (let c = 0; c < 6; c++) {
        const cx = 18 + c * 80;
        if ((f * 7 + c * 3) % 5 === 0) {
          ctx.fillStyle = 'rgba(253, 224, 71, 0.34)';
          ctx.fillRect(cx, fy + 12, 62, floorH - 22);
        }
        // Mullion frame
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(cx - 4, fy + 8, 4, floorH - 16);
      }

      // Metallic champagne balcony slab trim
      ctx.fillStyle = '#e2d3b5';
      ctx.fillRect(0, fy, w, 10);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(0, fy + 2, w, 2);
    }

    // Ground floor luxury lobby / yacht club
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, h - 72, w, 72);
    ctx.fillStyle = 'rgba(253, 230, 138, 0.52)';
    for (let c = 0; c < 4; c++) {
      ctx.fillRect(24 + c * 120, h - 56, 94, 48);
    }
    ctx.fillStyle = '#facc15';
    ctx.font = '800 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(spec.shopSign, w / 2, h - 58);
  } else {
    // Classic Belle Époque / Riviera Monaco building facade
    ctx.fillStyle = spec.wallBg;
    ctx.fillRect(0, 0, w, h);

    // Subtle limestone plaster grain
    for (let i = 0; i < 1600; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.04)';
      ctx.fillRect((i * 97) % w, (i * 59) % h, 3, 2);
    }

    // Horizontal stone cornices & stringcourses
    const upperFloors = 5;
    const groundH = 92;
    const upperH = (h - groundH) / upperFloors;

    for (let f = 0; f < upperFloors; f++) {
      const fy = f * upperH;
      // Cornice band
      ctx.fillStyle = spec.trimColor;
      ctx.fillRect(0, fy, w, 9);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
      ctx.fillRect(0, fy + 9, w, 3);

      // 4 arched/framed windows per floor with curtains, shutters & wrought iron
      const cols = 4;
      const colW = w / cols;
      for (let c = 0; c < cols; c++) {
        const wx = c * colW + 34;
        const wy = fy + 18;
        const ww = 60;
        const wh = upperH - 28;

        // Carved stone window surround
        ctx.fillStyle = spec.trimColor;
        ctx.fillRect(wx - 5, wy - 5, ww + 10, wh + 8);

        // Wooden louvered shutters (persianas)
        ctx.fillStyle = spec.shutterColor;
        ctx.fillRect(wx - 22, wy, 17, wh);
        ctx.fillRect(wx + ww + 5, wy, 17, wh);
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        for (let sl = wy + 4; sl < wy + wh - 2; sl += 6) {
          ctx.fillRect(wx - 20, sl, 13, 2);
          ctx.fillRect(wx + ww + 7, sl, 13, 2);
        }

        // Glazed window interior (reflective sky blue + warm lit interiors)
        const isLit = (f + c) % 3 === 0;
        const winGrad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        winGrad.addColorStop(0, isLit ? '#fef08a' : '#1e3a5f');
        winGrad.addColorStop(0.6, isLit ? '#f59e0b' : '#334155');
        winGrad.addColorStop(1, '#0f172a');
        ctx.fillStyle = winGrad;
        ctx.fillRect(wx, wy, ww, wh);

        // Interior drapes / curtains
        ctx.fillStyle = spec.curtainColor;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx + 18, wy);
        ctx.lineTo(wx + 9, wy + wh);
        ctx.lineTo(wx, wy + wh);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(wx + ww, wy);
        ctx.lineTo(wx + ww - 18, wy);
        ctx.lineTo(wx + ww - 9, wy + wh);
        ctx.lineTo(wx + ww, wy + wh);
        ctx.closePath();
        ctx.fill();

        // White window muntin crossbars
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(wx + ww / 2 - 1.5, wy, 3, wh);
        ctx.fillRect(wx, wy + wh * 0.45, ww, 2.5);

        // Wrought-iron balcony railing across lower window
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(wx - 6, wy + wh - 15, ww + 12, 2.5);
        for (let rx = wx - 4; rx <= wx + ww + 4; rx += 7) {
          ctx.fillRect(rx, wy + wh - 15, 2, 15);
        }
      }
    }

    // Ground floor stone rustication + boutiques / cafés / restaurants
    const gy = h - groundH;
    ctx.fillStyle = spec.shopBg;
    ctx.fillRect(0, gy, w, groundH);
    ctx.fillStyle = spec.trimColor;
    ctx.fillRect(0, gy, w, 10);

    // 3 arched shopfronts / café doors
    for (let s = 0; s < 3; s++) {
      const sx = 24 + s * 164;
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(sx, gy + 24, 128, groundH - 28);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
      ctx.fillRect(sx + 6, gy + 30, 116, groundH - 40);
      // Warm interior silhouettes & doorway
      ctx.fillStyle = s === 1 ? '#1e293b' : '#b45309';
      ctx.fillRect(sx + 48, gy + 38, 32, groundH - 42);
    }

    // Signage fascia bar
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(48, gy + 6, w - 96, 22);
    ctx.fillStyle = spec.awningAccent;
    ctx.font = '900 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(spec.shopSign, w / 2, gy + 17);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 16;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface CircuitLandmarkResult {
  colliders: BuildingCollider[];
  updateAnimatedLandmarks?: (timeSec: number) => void;
}

/**
 * Exact Port Hercule Harbor Basin & Open Mediterranean Sea mask in real-world rotated Monaco coords
 * (+X = Boulevard Albert 1er North, +Z = East Sea, Track X in [-392..624], Z in [-10..695]).
 * Guaranteed >= 28m clear of all track asphalt/curbs.
 */
function isMonacoHarborWater(wx: number, wz: number): boolean {
  if (wz > 730) return true;
  if (wx < -440 && wz > 250) return true;
  if (wz > 145) {
    let maxWx: number;
    if (wz < 320) {
      maxWx = 72 + ((wz - 145) / (320 - 145)) * 38;
    } else if (wz < 580) {
      maxWx = 110 + ((wz - 320) / (580 - 320)) * 110;
    } else {
      maxWx = 220 + ((wz - 580) / (730 - 580)) * 80;
    }
    let minWz: number;
    if (wx < -200) {
      minWz = 158 + (-200 - wx) * 0.75;
    } else if (wx < 0) {
      minWz = 128 + -wx * 0.15;
    } else {
      minWz = 128 + wx * 0.35;
    }
    if (wx < maxWx && wz > minWz) {
      return true;
    }
  }
  return false;
}

/**
 * Marina Bay Harbor Basin & Helix Channel water mask in real-world 1:1 rotated Singapore coords.
 * Guaranteed >= 65m clear of all track asphalt/curbs along Esplanade Drive, Raffles Ave & Turn 16-17.
 */
export function isMarinaBayHarborWater(wx: number, wz: number): boolean {
  const mainOval = ((wx + 760) / 345) ** 2 + ((wz + 855) / 285) ** 2 <= 1;
  const channel = ((wx + 560) / 145) ** 2 + ((wz + 495) / 135) ** 2 <= 1;
  return mainOval || channel;
}

/**
 * North Sea coastal ocean water boundary west/north of Circuit Zandvoort (wz < -175).
 * Safely clear (>175m) of the Pit Straight, paddock, and all sand dunes.
 */
export function isZandvoortNorthSeaWater(wx: number, wz: number): boolean {
  void wx;
  return wz < -175;
}

/**
 * Fiume Santerno river corridor curving just outside Imola's Main Straight, Rivazza & Tamburello (wz > 176).
 * Remains >= 63 m clear of Rivazza 2 and >= 125 m clear of Tamburello & Main Straight.
 */
export function isImolaSanternoRiver(wx: number, wz: number): boolean {
  const riverCenterZ = 258 + Math.sin(wx * 0.0032) * 20;
  return wx > -760 && wx < 980 && Math.abs(wz - riverCenterZ) < 62;
}

/**
 * Olympic Rowing Basin (Bassin Olympique) parallel to Casino/Pit straights plus St. Lawrence River
 * surrounding Île Notre-Dame safely outside all track sectors and island landmarks.
 */
export function isMontrealWater(wx: number, wz: number): boolean {
  const inRowingBasin = wx >= -1260 && wx <= 380 && wz <= -108 && wz >= -248;
  const inStLawrence = wz > 535 || wx < -1565 || wx > 590 || wz < -315;
  return inRowingBasin || inStLawrence;
}

/**
 * Builds detailed, multi-part Monaco Belle Époque & Riviera cityscape with zero track encroachment,
 * continuous swept Louis II tunnel, Port Hercule superyachts, balcony spectators & solid colliders.
 */
export interface CityscapeVegetationOptions {
  densityRatio?: number;
  isLowDetail?: boolean;
  anisotropy?: number;
}

export function buildMonacoCityscape(
  group: THREE.Group,
  curve: THREE.CatmullRomCurve3,
  samplePoints: THREE.Vector3[],
  sampleTangents: THREE.Vector3[],
  sampleBinormals: THREE.Vector3[],
  halfW: number,
  curbW: number,
  checker: TrackClearanceChecker,
  terrainMesh?: THREE.Mesh,
  options?: CityscapeVegetationOptions
): BuildingCollider[] {
  const colliders: BuildingCollider[] = [];
  const dummy = new THREE.Object3D();
  const worldUp = new THREE.Vector3(0, 1, 0);
  const zForward = new THREE.Vector3(0, 0, 1);
  const freeze = (o: THREE.Object3D) => {
    o.updateMatrix();
    o.matrixAutoUpdate = false;
  };
  const monacoTerrainRange = (wx: number, wz: number, r: number) =>
    sampleTerrainMeshFootprintRange(
      terrainMesh,
      'monaco',
      wx,
      wz,
      r,
      samplePoints,
      halfW,
      curbW,
      sampleBinormals,
      checker.pitLaneOffset,
      checker.sampleRunoffLeft,
      checker.sampleRunoffRight
    );

  // 1. Riviera Sidewalks neatly behind guardrails along clear sections (bank-aware & dual-end cleared)
  const sidewalkTex = createSidewalkTexture();
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: sidewalkTex,
    roughness: 0.72,
    metalness: 0.08,
  });
  const swMatrices: THREE.Matrix4[] = [];
  const swTanN = new THREE.Vector3();
  const swRightN = new THREE.Vector3();
  const swNorm = new THREE.Vector3();
  const swBasis = new THREE.Matrix4();
  for (let i = 0; i < samplePoints.length; i += 4) {
    const pt = samplePoints[i];
    const tan = sampleTangents[i];
    const right = sampleBinormals[i];
    const runoff = checker.getRunoffAt(i / samplePoints.length);
    swTanN.copy(tan).normalize();
    swRightN.copy(right).normalize();
    swNorm.crossVectors(swTanN, swRightN).normalize();
    if (swNorm.y < 0) swNorm.negate();
    swBasis.makeBasis(swRightN, swNorm, swTanN);
    for (const side of [-1, 1]) {
      const sideRunoff = side < 0 ? runoff.left : runoff.right;
      const latDist = side * (halfW + curbW + sideRunoff + 2.15);
      const sx = pt.x + right.x * latDist;
      const sz = pt.z + right.z * latDist;
      const endFwdX = sx + swTanN.x * 1.9;
      const endFwdZ = sz + swTanN.z * 1.9;
      const endBackX = sx - swTanN.x * 1.9;
      const endBackZ = sz - swTanN.z * 1.9;
      const reqMin = halfW + curbW + sideRunoff + 1.45;
      if (
        checker.getMinTrackDist(sx, sz) >= reqMin &&
        checker.getMinTrackDist(endFwdX, endFwdZ) >= reqMin &&
        checker.getMinTrackDist(endBackX, endBackZ) >= reqMin
      ) {
        dummy.position.set(sx, pt.y + right.y * latDist + 0.06, sz);
        dummy.quaternion.setFromRotationMatrix(swBasis);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        swMatrices.push(dummy.matrix.clone());
      }
    }
  }
  if (swMatrices.length > 0) {
    const swInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(3.0, 0.22, 4.2),
      sidewalkMat,
      swMatrices.length
    );
    swMatrices.forEach((m, idx) => swInst.setMatrixAt(idx, m));
    swInst.instanceMatrix.needsUpdate = true;
    swInst.receiveShadow = true;
    swInst.computeBoundingSphere();
    freeze(swInst);
    markPerfCategory(swInst, 'buildings');
    group.add(swInst);
  }

  // 2. Five architectural facade styles + roofs + balconies + awnings + balcony spectators
  const facadeSpecs: MonacoFacadeSpec[] = [
    {
      wallBg: '#f4e7d3',
      trimColor: '#e7d5bc',
      shutterColor: '#166534',
      curtainColor: 'rgba(254, 243, 199, 0.78)',
      shopBg: '#1e293b',
      shopSign: 'HÔTEL HERMITAGE · MONTE-CARLO',
      awningAccent: '#facc15',
    },
    {
      wallBg: '#e7c38f',
      trimColor: '#f6e8cf',
      shutterColor: '#1e3a8a',
      curtainColor: 'rgba(255, 255, 255, 0.72)',
      shopBg: '#451a03',
      shopSign: 'CAFÉ DE PARIS · BRASSERIE',
      awningAccent: '#f87171',
    },
    {
      wallBg: '#edd0c8',
      trimColor: '#fbf1ee',
      shutterColor: '#334155',
      curtainColor: 'rgba(254, 226, 226, 0.8)',
      shopBg: '#0f172a',
      shopSign: 'GALERIE ROYALE · BOUTIQUE',
      awningAccent: '#38bdf8',
    },
    {
      wallBg: '#e6edf2',
      trimColor: '#ffffff',
      shutterColor: '#0f766e',
      curtainColor: 'rgba(224, 242, 254, 0.8)',
      shopBg: '#0c4a6e',
      shopSign: 'YACHT CLUB · PORT HERCULE',
      awningAccent: '#facc15',
    },
    {
      wallBg: '#0f172a',
      trimColor: '#cbd5e1',
      shutterColor: '#38bdf8',
      curtainColor: '#fef08a',
      shopBg: '#090d16',
      shopSign: 'MONACO MARINA RESIDENCES',
      awningAccent: '#38bdf8',
      isModernGlass: true,
    },
  ];

  const facadeMaterials = facadeSpecs.map((spec) => {
    const tex = createMonacoFacadeTexture(spec);
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: spec.isModernGlass ? 0.18 : 0.62,
      metalness: spec.isModernGlass ? 0.68 : 0.08,
    });
  });

  const roofTerracottaMat = new THREE.MeshStandardMaterial({
    map: createRoofTexture('terracotta'),
    roughness: 0.78,
  });
  const roofSlateMat = new THREE.MeshStandardMaterial({
    map: createRoofTexture('slate'),
    roughness: 0.56,
    metalness: 0.22,
  });
  const balconySlabMat = new THREE.MeshStandardMaterial({ color: '#e5ddd0', roughness: 0.55 });
  const balconyRailMat = new THREE.MeshStandardMaterial({
    color: '#0f172a',
    roughness: 0.35,
    metalness: 0.65,
  });
  const awningMat = new THREE.MeshStandardMaterial({ roughness: 0.55 });

  interface PlacedBuilding {
    x: number;
    y: number;
    minY: number;
    z: number;
    w: number;
    h: number;
    d: number;
    yaw: number;
    styleIdx: number;
    isStreetFront: boolean;
  }

  const placedBuildings: PlacedBuilding[] = [];

  // Deterministic pseudo-random helper so Monaco layout is crisp and consistent
  let seed = 19840603;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Hero Landmark: Grand Casino & Hôtel de Monte-Carlo (placed FIRST at Casino Hill t=0.22 before generic buildings)
  const casPt = curve.getPointAt(0.22);
  const casTan = curve.getTangentAt(0.22).normalize();
  const casRight = new THREE.Vector3().crossVectors(casTan, worldUp).normalize();
  for (const sideTry of [-1, 1]) {
    const cx = casPt.x + casRight.x * sideTry * (halfW + curbW + 28);
    const cz = casPt.z + casRight.z * sideTry * (halfW + curbW + 28);
    if (checker.canPlace(cx, cz, 19, 4.0)) {
      checker.registerFootprint(cx, cz, 19);
      const casinoGroup = new THREE.Group();
      const creamStone = new THREE.MeshStandardMaterial({ color: '#f3e5cc', roughness: 0.55 });
      const copperMat = new THREE.MeshStandardMaterial({
        map: createRoofTexture('copper'),
        roughness: 0.35,
        metalness: 0.42,
      });
      const goldTrim = new THREE.MeshStandardMaterial({
        color: '#facc15',
        metalness: 0.75,
        roughness: 0.25,
      });

      const mainHall = new THREE.Mesh(new THREE.BoxGeometry(28, 16, 16), facadeMaterials[0]);
      mainHall.position.y = 8;
      mainHall.castShadow = true;
      const portico = new THREE.Mesh(new THREE.BoxGeometry(12, 10, 4), creamStone);
      portico.position.set(0, 5, 9.5);
      const pediment = new THREE.Mesh(new THREE.ConeGeometry(8.5, 4.2, 4), copperMat);
      pediment.rotation.y = Math.PI / 4;
      pediment.position.set(0, 12.1, 9.5);

      [-9.5, 9.5].forEach((dx) => {
        const drum = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.6, 5.2, 14), creamStone);
        drum.position.set(dx, 18.6, 0);
        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(3.6, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
          copperMat
        );
        dome.position.set(dx, 21.1, 0);
        const finial = new THREE.Mesh(new THREE.ConeGeometry(0.32, 2.2, 8), goldTrim);
        finial.position.set(dx, 25.4, 0);
        casinoGroup.add(drum, dome, finial);
      });

      for (let colX = -4.5; colX <= 4.5; colX += 2.25) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 8.8, 10), creamStone);
        col.position.set(colX, 4.4, 11.4);
        casinoGroup.add(col);
      }

      casinoGroup.add(mainHall, portico, pediment);
      const casFoundation = new THREE.Mesh(
        new THREE.BoxGeometry(28.8, 34.0, 22.0),
        creamStone
      );
      casFoundation.position.set(0, -17.0, 2.0);
      casinoGroup.add(casFoundation);
      const casRange = monacoTerrainRange(cx, cz, 14.5);
      const casTerrainY = Math.max(-1.5, casRange.maxY);
      casinoGroup.position.set(cx, casTerrainY - 0.25, cz);
      casinoGroup.lookAt(casPt.x, casTerrainY - 0.25, casPt.z);
      freeze(casinoGroup);
      markPerfCategory(casinoGroup, 'buildings');
      group.add(casinoGroup);

      colliders.push({
        x: cx,
        z: cz,
        halfW: 14,
        halfD: 11,
        rotY: Math.atan2(casPt.x - cx, casPt.z - cz),
        height: 26,
        radius: 18,
        label: 'CASINO DE MONTE-CARLO',
      });
      break;
    }
  }

  // Tier 1: Dense street-facing Belle Époque & Harbor buildings (both sides clear of harbor bay)
  // Tier 2: Mid-rise Monte-Carlo apartment terraces
  // Tier 3: Upper Monte-Carlo hillside amphitheater skyline
  const placedStreetCountTarget = 310;
  for (let i = 0; i < placedStreetCountTarget; i++) {
    const t = i / placedStreetCountTarget;
    const isTunnelZone = t >= 0.505 && t <= 0.595;
    const isPitApronSide = t >= 0.885 || t <= 0.015;

    const pt = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3().crossVectors(tan, worldUp).normalize();
    const runoffAtT = checker.getRunoffAt(t);

    const sidesToTry: (1 | -1)[] = i % 2 === 0 ? [1, -1] : [-1, 1];
    for (const side of sidesToTry) {
      if (isPitApronSide && side === -1) continue;

      const w = 10.5 + rand() * 5.5;
      const d = 9.5 + rand() * 4.5;
      const h = 15 + rand() * 19;
      const footprintR = Math.hypot(w * 0.5, d * 0.5);
      const sideRunoff = side < 0 ? runoffAtT.left : runoffAtT.right;
      const lateralGap = 4.6 + rand() * 6.8;
      const distFromCenter = halfW + curbW + sideRunoff + footprintR + lateralGap;
      const bx = pt.x + right.x * side * distFromCenter;
      const bz = pt.z + right.z * side * distFromCenter;

      // Keep Port Hercule Mediterranean Sea clear of street-level buildings
      if (
        isMonacoHarborWater(bx, bz) ||
        isMonacoHarborWater(bx + footprintR * 0.65, bz + footprintR * 0.65) ||
        isMonacoHarborWater(bx - footprintR * 0.65, bz + footprintR * 0.65)
      ) {
        continue;
      }
      if (!checker.canPlace(bx, bz, footprintR, isTunnelZone ? 5.2 : 2.5)) {
        continue;
      }

      checker.registerFootprint(bx, bz, footprintR);
      const yaw = Math.atan2(pt.x - bx, pt.z - bz);
      const styleIdx = Math.floor(rand() * 4);

      const gRange = monacoTerrainRange(bx, bz, footprintR + 1.5);
      const streetGroundY = Math.min(pt.y + 0.6, gRange.maxY);
      const baseFoundationY = Math.min(gRange.minY, pt.y) - 24.0;

      placedBuildings.push({
        x: bx,
        y: streetGroundY,
        minY: baseFoundationY,
        z: bz,
        w,
        h,
        d,
        yaw,
        styleIdx,
        isStreetFront: true,
      });

      colliders.push({
        x: bx,
        z: bz,
        halfW: w * 0.5,
        halfD: d * 0.5,
        rotY: yaw,
        height: h,
        radius: footprintR,
        label: facadeSpecs[styleIdx].shopSign,
      });
    }
  }

  // Tier 2 & Tier 3: Dense Monte-Carlo hillside terraces & glass towers climbing above the circuit
  const hillsideCount = 190;
  for (let i = 0; i < hillsideCount; i++) {
    const t = (i + 0.37) / hillsideCount;
    const isTier3 = i % 2 === 1;
    const pt = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3().crossVectors(tan, worldUp).normalize();
    const side: 1 | -1 = i % 3 === 0 ? 1 : -1;
    if (t >= 0.88 && side === -1) continue;

    const w = isTier3 ? 16 + rand() * 10 : 13 + rand() * 7;
    const d = isTier3 ? 14 + rand() * 8 : 12 + rand() * 6;
    const h = isTier3 ? 34 + rand() * 36 : 22 + rand() * 24;
    const footprintR = Math.hypot(w * 0.5, d * 0.5);
    const runoffAtT = checker.getRunoffAt(t);
    const sideRunoff = side < 0 ? runoffAtT.left : runoffAtT.right;
    const lateralGap = isTier3 ? 46 + rand() * 52 : 21 + rand() * 22;
    const distFromCenter = halfW + curbW + sideRunoff + footprintR + lateralGap;
    const bx = pt.x + right.x * side * distFromCenter;
    const bz = pt.z + right.z * side * distFromCenter;

    // Keep Port Hercule water basin clear of inland hillside buildings
    if (
      isMonacoHarborWater(bx, bz) ||
      isMonacoHarborWater(bx + footprintR * 0.7, bz + footprintR * 0.7) ||
      isMonacoHarborWater(bx - footprintR * 0.7, bz + footprintR * 0.7)
    ) {
      continue;
    }
    if (!checker.canPlace(bx, bz, footprintR, 4.0)) continue;

    checker.registerFootprint(bx, bz, footprintR);
    const yaw = Math.atan2(pt.x - bx, pt.z - bz);
    const styleIdx = isTier3 || rand() > 0.58 ? 4 : Math.floor(rand() * 4);
    const gRange = monacoTerrainRange(bx, bz, footprintR + 1.5);
    const terraceGroundY = gRange.maxY;
    const baseFoundationY = Math.min(gRange.minY, pt.y) - 24.0;

    placedBuildings.push({
      x: bx,
      y: terraceGroundY,
      minY: baseFoundationY,
      z: bz,
      w,
      h,
      d,
      yaw,
      styleIdx,
      isStreetFront: false,
    });

    if (!isTier3) {
      colliders.push({
        x: bx,
        z: bz,
        halfW: w * 0.5,
        halfD: d * 0.5,
        rotY: yaw,
        height: h,
        radius: footprintR,
        label: facadeSpecs[styleIdx].shopSign,
      });
    }
  }

  // Group buildings by facade material so each architectural style uses 1 InstancedMesh
  const baseBoxGeo = new THREE.BoxGeometry(1, 1, 1);

  // Beveled unit cornice/plinth ExtrudeGeometry (1x1x1 bounds centered at origin) for architectural chanfros & beirais
  const makeBeveledFrameGeo = (bevel = 0.08): THREE.BufferGeometry => {
    const s = new THREE.Shape();
    const h = 0.5 - bevel;
    s.moveTo(-h, -h);
    s.lineTo(h, -h);
    s.lineTo(h, h);
    s.lineTo(-h, h);
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: 1 - bevel * 2,
      steps: 1,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 1,
    });
    geo.rotateX(Math.PI / 2);
    geo.center();
    return geo;
  };
  // Chamfered vertical corner pilaster profile (for building corner chanfros)
  const makeChamferPilasterGeo = (): THREE.BufferGeometry => {
    const s = new THREE.Shape();
    const c = 0.34;
    const r = 0.5;
    s.moveTo(-r + c, -r);
    s.lineTo(r - c, -r);
    s.lineTo(r, -r + c);
    s.lineTo(r, r - c);
    s.lineTo(r - c, r);
    s.lineTo(-r + c, r);
    s.lineTo(-r, r - c);
    s.lineTo(-r, -r + c);
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: 1,
      steps: 1,
      bevelEnabled: false,
    });
    geo.rotateX(Math.PI / 2);
    geo.center();
    return geo;
  };

  const beveledCorniceGeo = makeBeveledFrameGeo(0.11);
  const beveledPlinthGeo = makeBeveledFrameGeo(0.08);
  const chamferPilasterGeo = makeChamferPilasterGeo();
  const stoneTrimMat = new THREE.MeshStandardMaterial({
    color: '#e5d9c3',
    roughness: 0.68,
    metalness: 0.06,
  });
  const eaveTimberMat = new THREE.MeshStandardMaterial({
    color: '#475569',
    roughness: 0.52,
    metalness: 0.28,
  });
  const modernMullionMat = new THREE.MeshStandardMaterial({
    color: '#334155',
    roughness: 0.32,
    metalness: 0.68,
  });

  const balconyMatrices: THREE.Matrix4[] = [];
  const railMatrices: THREE.Matrix4[] = [];
  const awningSpecs: { m: THREE.Matrix4; color: THREE.Color }[] = [];
  const terracottaRoofMatrices: THREE.Matrix4[] = [];
  const slateRoofMatrices: THREE.Matrix4[] = [];
  const eaveMatrices: THREE.Matrix4[] = [];
  const eaveBracketMatrices: THREE.Matrix4[] = [];
  const plinthMatrices: THREE.Matrix4[] = [];
  const cornerPilasterMatrices: THREE.Matrix4[] = [];
  const beltCourseMatrices: THREE.Matrix4[] = [];
  const portalMatrices: THREE.Matrix4[] = [];
  const dormerMatrices: THREE.Matrix4[] = [];
  const modernMullionMatrices: THREE.Matrix4[] = [];
  const spectatorEntries: { x: number; y: number; z: number; color: THREE.Color }[] = [];

  const spectatorPalette = [
    new THREE.Color('#bfa55a'),
    new THREE.Color('#a34848'),
    new THREE.Color('#dcdde0'),
    new THREE.Color('#6a8fa8'),
    new THREE.Color('#3e6b4a'),
  ];
  const awningColors = [
    new THREE.Color('#963b3b'),
    new THREE.Color('#3b6a87'),
    new THREE.Color('#345e3f'),
    new THREE.Color('#9e6c38'),
  ];

  const foundationMat = new THREE.MeshStandardMaterial({
    color: '#475569',
    roughness: 0.88,
    metalness: 0.08,
  });
  const foundationMatrices: THREE.Matrix4[] = [];

  facadeSpecs.forEach((_, styleIdx) => {
    const subset = placedBuildings.filter((b) => b.styleIdx === styleIdx);
    if (subset.length === 0) return;

    const bInst = new THREE.InstancedMesh(baseBoxGeo, facadeMaterials[styleIdx], subset.length);
    bInst.receiveShadow = true;

    subset.forEach((b, idx) => {
      dummy.position.set(b.x, b.y + b.h * 0.5, b.z);
      dummy.rotation.set(0, b.yaw, 0);
      dummy.scale.set(b.w, b.h, b.d);
      dummy.updateMatrix();
      bInst.setMatrixAt(idx, dummy.matrix);
      bInst.setColorAt(idx, new THREE.Color('#ffffff'));

      // Subterranean masonry foundation extending cleanly down below lowest terrain corner
      const fTop = b.y + 0.55;
      const fH = Math.max(4.0, fTop - b.minY);
      dummy.position.set(b.x, b.minY + fH * 0.5, b.z);
      dummy.rotation.set(0, b.yaw, 0);
      dummy.scale.set(b.w + 0.45, fH, b.d + 0.45);
      dummy.updateMatrix();
      foundationMatrices.push(dummy.matrix.clone());

      const fwdX = Math.sin(b.yaw);
      const fwdZ = Math.cos(b.yaw);
      const sideX = Math.cos(b.yaw);
      const sideZ = -Math.sin(b.yaw);

      // Ground chamfered stone plinth collar
      dummy.position.set(b.x, b.y + 1.05, b.z);
      dummy.rotation.set(0, b.yaw, 0);
      dummy.scale.set(b.w + 0.55, 1.45, b.d + 0.55);
      dummy.updateMatrix();
      plinthMatrices.push(dummy.matrix.clone());

      // Chamfered corner pilasters on all 4 corners for deep 3D edge silhouettes
      const cornerOffX = b.w * 0.5 - 0.14;
      const cornerOffZ = b.d * 0.5 - 0.14;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          dummy.position.set(
            b.x + sideX * sx * cornerOffX + fwdX * sz * cornerOffZ,
            b.y + b.h * 0.5,
            b.z + sideZ * sx * cornerOffX + fwdZ * sz * cornerOffZ
          );
          dummy.rotation.set(0, b.yaw, 0);
          dummy.scale.set(0.54, b.h + 0.15, 0.54);
          dummy.updateMatrix();
          if (styleIdx === 4) {
            modernMullionMatrices.push(dummy.matrix.clone());
          } else {
            cornerPilasterMatrices.push(dummy.matrix.clone());
          }
        }
      }

      // Overhanging beveled eave cornice (beiral) crowning top of walls
      dummy.position.set(b.x, b.y + b.h + 0.18, b.z);
      dummy.rotation.set(0, b.yaw, 0);
      dummy.scale.set(b.w + 1.35, 0.62, b.d + 1.35);
      dummy.updateMatrix();
      if (styleIdx === 4) {
        modernMullionMatrices.push(dummy.matrix.clone());
      } else {
        eaveMatrices.push(dummy.matrix.clone());
      }

      // Under-eave corbel brackets / roof beams (vigas sob o beiral) along front & back eaves
      if (styleIdx < 4) {
        const bracketCols = Math.max(3, Math.round(b.w / 3.4));
        for (let bk = 0; bk < bracketCols; bk++) {
          const uOff = ((bk + 0.5) / bracketCols - 0.5) * (b.w - 1.2);
          dummy.position.set(
            b.x + fwdX * (b.d * 0.5 + 0.28) + sideX * uOff,
            b.y + b.h - 0.22,
            b.z + fwdZ * (b.d * 0.5 + 0.28) + sideZ * uOff
          );
          dummy.rotation.set(0, b.yaw, 0);
          dummy.scale.set(0.24, 0.42, 0.72);
          dummy.updateMatrix();
          eaveBracketMatrices.push(dummy.matrix.clone());
        }

        // Mid-facade horizontal stone stringcourse molding separating shopfront & upper levels
        dummy.position.set(b.x, b.y + 3.85, b.z);
        dummy.rotation.set(0, b.yaw, 0);
        dummy.scale.set(b.w + 0.42, 0.28, b.d + 0.42);
        dummy.updateMatrix();
        beltCourseMatrices.push(dummy.matrix.clone());

        // Street-facing entrance portal frame
        if (b.isStreetFront) {
          dummy.position.set(
            b.x + fwdX * (b.d * 0.5 + 0.18),
            b.y + 1.95,
            b.z + fwdZ * (b.d * 0.5 + 0.18)
          );
          dummy.rotation.set(0, b.yaw, 0);
          dummy.scale.set(Math.min(3.4, b.w * 0.28), 2.8, 0.42);
          dummy.updateMatrix();
          portalMatrices.push(dummy.matrix.clone());
        }
      } else {
        // Modern tower vertical structural mullion fins on front/rear curtain walls
        const finCount = 3;
        for (let fi = -1; fi <= 1; fi += 2) {
          for (let fn = 0; fn < finCount; fn++) {
            const uOff = (fn - 1) * (b.w * 0.26);
            dummy.position.set(
              b.x + fwdX * fi * (b.d * 0.5 + 0.16) + sideX * uOff,
              b.y + b.h * 0.5,
              b.z + fwdZ * fi * (b.d * 0.5 + 0.16) + sideZ * uOff
            );
            dummy.rotation.set(0, b.yaw, 0);
            dummy.scale.set(0.24, b.h - 1.2, 0.36);
            dummy.updateMatrix();
            modernMullionMatrices.push(dummy.matrix.clone());
          }
        }
      }

      // Add projecting 3D balconies + wrought-iron rails on classic styles (0..3)
      if (styleIdx < 4) {
        const levels = Math.min(3, Math.max(1, Math.floor(b.h / 7)));
        for (let lv = 1; lv <= levels; lv++) {
          const by = b.y + 4.4 + lv * ((b.h - 5.2) / (levels + 0.6));
          const frontDist = b.d * 0.5 + 0.48;
          dummy.position.set(b.x + fwdX * frontDist, by, b.z + fwdZ * frontDist);
          dummy.rotation.set(0, b.yaw, 0);
          dummy.scale.set(b.w * 0.78, 0.24, 1.05);
          dummy.updateMatrix();
          balconyMatrices.push(dummy.matrix.clone());

          dummy.position.set(
            b.x + fwdX * (frontDist + 0.45),
            by + 0.46,
            b.z + fwdZ * (frontDist + 0.45)
          );
          dummy.scale.set(b.w * 0.78, 0.74, 0.08);
          dummy.updateMatrix();
          railMatrices.push(dummy.matrix.clone());

          // Place 2 spectators watching from the balcony on street-facing floors
          if (b.isStreetFront && lv <= 2) {
            [-b.w * 0.18, b.w * 0.18].forEach((off, sIdx) => {
              spectatorEntries.push({
                x: b.x + fwdX * (frontDist + 0.05) + sideX * off,
                y: by + 0.55,
                z: b.z + fwdZ * (frontDist + 0.05) + sideZ * off,
                color: spectatorPalette[(idx + lv + sIdx) % spectatorPalette.length],
              });
            });
          }
        }

        // Ground-floor café/boutique striped awning
        const awDist = b.d * 0.5 + 0.78;
        dummy.position.set(b.x + fwdX * awDist, b.y + 3.25, b.z + fwdZ * awDist);
        dummy.rotation.set(0.32, b.yaw, 0);
        dummy.scale.set(b.w * 0.84, 0.14, 1.65);
        dummy.updateMatrix();
        awningSpecs.push({
          m: dummy.matrix.clone(),
          color: awningColors[(idx + styleIdx) % awningColors.length],
        });

        // Roof dormer window detail on front roof slope
        dummy.position.set(
          b.x + fwdX * (b.d * 0.22),
          b.y + b.h + 1.15,
          b.z + fwdZ * (b.d * 0.22)
        );
        dummy.rotation.set(0, b.yaw, 0);
        dummy.scale.set(Math.min(2.2, b.w * 0.18), 1.4, 1.6);
        dummy.updateMatrix();
        dormerMatrices.push(dummy.matrix.clone());
      }

      // 3D Roofs: pitched terracotta hipped roof or slate French mansard crown
      dummy.position.set(b.x, b.y + b.h + 1.65, b.z);
      dummy.rotation.set(0, b.yaw + Math.PI / 4, 0);
      dummy.scale.set(b.w * 0.78, 3.1, b.d * 0.78);
      dummy.updateMatrix();
      if (styleIdx === 1 || styleIdx === 2) {
        terracottaRoofMatrices.push(dummy.matrix.clone());
      } else {
        slateRoofMatrices.push(dummy.matrix.clone());
      }
    });

    bInst.instanceMatrix.needsUpdate = true;
    if (bInst.instanceColor) bInst.instanceColor.needsUpdate = true;
    bInst.computeBoundingSphere();
    freeze(bInst);
    markPerfCategory(bInst, 'buildings');
    group.add(bInst);
  });

  const addStaticInstanced = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    matrices: THREE.Matrix4[]
  ) => {
    if (matrices.length === 0) return;
    const inst = new THREE.InstancedMesh(geo, mat, matrices.length);
    matrices.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    freeze(inst);
    markPerfCategory(inst, 'buildings');
    group.add(inst);
  };

  addStaticInstanced(baseBoxGeo, foundationMat, foundationMatrices);
  addStaticInstanced(beveledPlinthGeo, stoneTrimMat, plinthMatrices);
  addStaticInstanced(chamferPilasterGeo, stoneTrimMat, cornerPilasterMatrices);
  addStaticInstanced(beveledCorniceGeo, stoneTrimMat, eaveMatrices);
  addStaticInstanced(baseBoxGeo, eaveTimberMat, eaveBracketMatrices);
  addStaticInstanced(baseBoxGeo, stoneTrimMat, beltCourseMatrices);
  addStaticInstanced(chamferPilasterGeo, stoneTrimMat, portalMatrices);
  addStaticInstanced(beveledCorniceGeo, stoneTrimMat, dormerMatrices);
  addStaticInstanced(beveledCorniceGeo, modernMullionMat, modernMullionMatrices);
  addStaticInstanced(baseBoxGeo, balconySlabMat, balconyMatrices);
  addStaticInstanced(baseBoxGeo, balconyRailMat, railMatrices);
  if (awningSpecs.length > 0) {
    const awInst = new THREE.InstancedMesh(baseBoxGeo, awningMat, awningSpecs.length);
    awningSpecs.forEach((a, i) => {
      awInst.setMatrixAt(i, a.m);
      awInst.setColorAt(i, a.color);
    });
    awInst.instanceMatrix.needsUpdate = true;
    if (awInst.instanceColor) awInst.instanceColor.needsUpdate = true;
    awInst.computeBoundingSphere();
    freeze(awInst);
    markPerfCategory(awInst, 'buildings');
    group.add(awInst);
  }
  if (terracottaRoofMatrices.length > 0) {
    const tRoofInst = new THREE.InstancedMesh(
      new THREE.ConeGeometry(1, 1, 4),
      roofTerracottaMat,
      terracottaRoofMatrices.length
    );
    terracottaRoofMatrices.forEach((m, i) => tRoofInst.setMatrixAt(i, m));
    tRoofInst.instanceMatrix.needsUpdate = true;
    tRoofInst.computeBoundingSphere();
    freeze(tRoofInst);
    markPerfCategory(tRoofInst, 'buildings');
    group.add(tRoofInst);
  }
  if (slateRoofMatrices.length > 0) {
    const sRoofInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.68, 1.0, 1, 4),
      roofSlateMat,
      slateRoofMatrices.length
    );
    slateRoofMatrices.forEach((m, i) => sRoofInst.setMatrixAt(i, m));
    sRoofInst.instanceMatrix.needsUpdate = true;
    sRoofInst.computeBoundingSphere();
    freeze(sRoofInst);
    group.add(sRoofInst);
  }
  if (spectatorEntries.length > 0) {
    const specInst = new THREE.InstancedMesh(
      new THREE.CapsuleGeometry(0.22, 0.45, 4, 6),
      new THREE.MeshStandardMaterial({ roughness: 0.72 }),
      spectatorEntries.length
    );
    spectatorEntries.forEach((sp, i) => {
      dummy.position.set(sp.x, sp.y, sp.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      specInst.setMatrixAt(i, dummy.matrix);
      specInst.setColorAt(i, sp.color);
    });
    specInst.instanceMatrix.needsUpdate = true;
    if (specInst.instanceColor) specInst.instanceColor.needsUpdate = true;
    specInst.computeBoundingSphere();
    freeze(specInst);
    markPerfCategory(specInst, 'crowd');
    group.add(specInst);
  }

  // 3. (Hero Casino placed before Tier 1 buildings above)

  // 4. Continuous Swept Louis II Tunnel Shell (t = 0.505..0.590) strictly outside barrier clearance
  const tunnelStartIdx = Math.floor(samplePoints.length * 0.505);
  const tunnelEndIdx = Math.floor(samplePoints.length * 0.590);
  const midTunnelRunoff = checker.getRunoffAt(0.548);
  const tunnelInnerR =
    halfW + curbW + Math.max(1.2, Math.max(midTunnelRunoff.left, midTunnelRunoff.right)) + 0.85;
  const tunnelHeight = 7.4;
  const archSegs = 10;
  const tVerts: number[] = [];
  const tNorms: number[] = [];
  const tIndices: number[] = [];

  for (let i = tunnelStartIdx; i <= tunnelEndIdx; i++) {
    const idx = i % samplePoints.length;
    const pt = samplePoints[idx];
    const right = sampleBinormals[idx];
    for (let a = 0; a <= archSegs; a++) {
      const ang = (a / archSegs) * Math.PI;
      const rx = -Math.cos(ang) * tunnelInnerR;
      const ry = Math.sin(ang) * tunnelHeight;
      tVerts.push(pt.x + right.x * rx, pt.y + ry - 0.1, pt.z + right.z * rx);
      tNorms.push(Math.cos(ang) * right.x, -Math.sin(ang), Math.cos(ang) * right.z);
    }
  }
  const tunnelRows = tunnelEndIdx - tunnelStartIdx;
  const rowStride = archSegs + 1;
  for (let r = 0; r < tunnelRows; r++) {
    for (let a = 0; a < archSegs; a++) {
      const p0 = r * rowStride + a;
      const p1 = p0 + 1;
      const p2 = (r + 1) * rowStride + a;
      const p3 = p2 + 1;
      tIndices.push(p0, p2, p1, p1, p2, p3);
    }
  }
  const tunnelGeo = new THREE.BufferGeometry();
  tunnelGeo.setAttribute('position', new THREE.Float32BufferAttribute(tVerts, 3));
  tunnelGeo.setAttribute('normal', new THREE.Float32BufferAttribute(tNorms, 3));
  tunnelGeo.setIndex(tIndices);
  tunnelGeo.computeVertexNormals();
  tunnelGeo.computeBoundingSphere();

  const tunnelShellMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    roughness: 0.75,
    metalness: 0.15,
    side: THREE.DoubleSide,
  });
  const tunnelShell = new THREE.Mesh(tunnelGeo, tunnelShellMat);
  tunnelShell.receiveShadow = true;
  freeze(tunnelShell);
  markPerfCategory(tunnelShell, 'buildings');
  group.add(tunnelShell);

  // Interior structural ribs + bright warm LED ceiling strips along the tunnel
  const ribCount = Math.max(8, Math.floor(tunnelRows / 2));
  const tunnelArchInst = new THREE.InstancedMesh(
    new THREE.TorusGeometry(tunnelInnerR + 0.25, 0.45, 8, 16, Math.PI),
    new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.65 }),
    ribCount
  );
  const tunnelLampInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(2.6, 0.25, 1.4),
    new THREE.MeshBasicMaterial({ color: '#fef08a' }),
    ribCount
  );
  for (let k = 0; k < ribCount; k++) {
    const sIdx = Math.min(
      samplePoints.length - 1,
      tunnelStartIdx + Math.round((k / Math.max(1, ribCount - 1)) * tunnelRows)
    );
    const tPt = samplePoints[sIdx];
    const tTan = sampleTangents[sIdx];
    dummy.position.copy(tPt);
    dummy.quaternion.setFromUnitVectors(zForward, tTan);
    dummy.scale.set(1, tunnelHeight / (tunnelInnerR + 0.25), 1);
    dummy.updateMatrix();
    tunnelArchInst.setMatrixAt(k, dummy.matrix);

    dummy.position.set(tPt.x, tPt.y + tunnelHeight - 0.35, tPt.z);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    tunnelLampInst.setMatrixAt(k, dummy.matrix);
  }
  tunnelArchInst.instanceMatrix.needsUpdate = true;
  tunnelLampInst.instanceMatrix.needsUpdate = true;
  tunnelArchInst.computeBoundingSphere();
  tunnelLampInst.computeBoundingSphere();
  freeze(tunnelArchInst);
  freeze(tunnelLampInst);
  markPerfCategory(tunnelArchInst, 'buildings');
  markPerfCategory(tunnelLampInst, 'buildings');
  group.add(tunnelArchInst, tunnelLampInst);

  // 5. Port Hercule Mediterranean Sea, Stone Quay Promenade & Multi-Part Superyachts
  const seaGeo = new THREE.PlaneGeometry(1800, 1400);
  seaGeo.rotateX(-Math.PI / 2);
  const seaMesh = new THREE.Mesh(
    seaGeo,
    new THREE.MeshStandardMaterial({ color: '#2b5570', roughness: 0.16, metalness: 0.14 })
  );
  seaMesh.position.set(50, -4.6, 845);
  freeze(seaMesh);
  markPerfCategory(seaMesh, 'terrain');
  group.add(seaMesh);

  const quayPt = curve.getPointAt(0.755);
  const quayTan = curve.getTangentAt(0.755).normalize();
  const quayRight = new THREE.Vector3().crossVectors(quayTan, worldUp).normalize();
  const quayPos = quayPt.clone().addScaledVector(quayRight, halfW + curbW + 13.5);
  if (checker.getMinTrackDist(quayPos.x, quayPos.z) > halfW + curbW + 10) {
    const quayWall = new THREE.Mesh(
      new THREE.BoxGeometry(8, 7.6, 150),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.74 })
    );
    quayWall.position.set(quayPos.x, -2.1, quayPos.z);
    quayWall.rotation.y = Math.atan2(quayTan.x, quayTan.z);
    freeze(quayWall);
    markPerfCategory(quayWall, 'buildings');
    group.add(quayWall);
  }

  const yachtHullInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(6.8, 2.5, 22),
    new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.28, metalness: 0.08 }),
    6
  );
  const yachtDeckInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(5.6, 1.8, 14),
    new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.36 }),
    6
  );
  const yachtGlassInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(5.8, 1.3, 9),
    new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.16, metalness: 0.28 }),
    6
  );
  const yachtMastInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.14, 0.24, 5.5, 8),
    new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.36, roughness: 0.36 }),
    6
  );
  const yachtSpots: [number, number, number][] = [
    [-160, 260, 0.42],
    [-90, 220, 0.55],
    [-20, 200, 0.48],
    [-120, 340, 0.62],
    [-30, 310, 0.36],
    [30, 270, 0.72],
  ];
  let placedYachts = 0;
  for (let y = 0; y < yachtSpots.length && placedYachts < 6; y++) {
    const [yx, yz, yRot] = yachtSpots[y];
    if (!isMonacoHarborWater(yx, yz)) continue;
    if (checker.getMinTrackDist(yx, yz) < halfW + curbW + 24) continue;
    dummy.position.set(yx, -3.5, yz);
    dummy.rotation.set(0, yRot, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    yachtHullInst.setMatrixAt(placedYachts, dummy.matrix);

    dummy.position.set(yx, -1.6, yz);
    dummy.updateMatrix();
    yachtDeckInst.setMatrixAt(placedYachts, dummy.matrix);

    dummy.position.set(yx, -0.3, yz - 0.8);
    dummy.updateMatrix();
    yachtGlassInst.setMatrixAt(placedYachts, dummy.matrix);

    dummy.position.set(yx, 2.2, yz - 1.5);
    dummy.updateMatrix();
    yachtMastInst.setMatrixAt(placedYachts, dummy.matrix);
    placedYachts++;
  }
  yachtHullInst.count = placedYachts;
  yachtDeckInst.count = placedYachts;
  yachtGlassInst.count = placedYachts;
  yachtMastInst.count = placedYachts;
  [yachtHullInst, yachtDeckInst, yachtGlassInst, yachtMastInst].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    freeze(inst);
    markPerfCategory(inst, 'buildings');
    group.add(inst);
  });

  // 6. Riviera Palm Trees, Mediterranean Cypresses & Ornamental Shrubs along clear promenades
  const vegDensity = options?.densityRatio ?? 1.0;
  const vegLowDetail = options?.isLowDetail ?? false;
  const vegAniso = options?.anisotropy ?? 4;
  const vegLod: VegetationLodTier = vegLowDetail ? 'low' : 'high';

  const palmBarkTex = createBarkTexture('palm');
  palmBarkTex.anisotropy = vegAniso;
  const palmLeafTex = createFoliageLeafTexture('palm');
  palmLeafTex.anisotropy = vegAniso;

  const palmCount = Math.max(22, Math.round(86 * vegDensity));
  const palmTrunkInst = new THREE.InstancedMesh(
    createPalmTrunkGeometry(6.4, 0.2, 0.42, vegLod),
    new THREE.MeshStandardMaterial({ map: palmBarkTex, color: '#b48a64', roughness: 0.92 }),
    palmCount
  );
  const palmCrownInst = new THREE.InstancedMesh(
    createPalmCrownGeometry(1.04, vegLod),
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: palmLeafTex,
      alphaTest: 0.42,
      vertexColors: true,
      roughness: 0.86,
      side: THREE.DoubleSide,
    }),
    palmCount
  );
  const palmTints = [
    new THREE.Color('#2d6a36'),
    new THREE.Color('#3b7a3e'),
    new THREE.Color('#25592f'),
    new THREE.Color('#4c853f'),
  ];
  let placedPalms = 0;
  for (let i = 0; i < palmCount * 3.5 && placedPalms < palmCount; i++) {
    const t = ((i / (palmCount * 3.5)) * 0.92 + 0.04) % 1;
    const pt = curve.getPointAt(t);
    const tan = curve.getTangentAt(t);
    const right = new THREE.Vector3().crossVectors(tan, worldUp).normalize();
    const side = i % 2 === 0 ? 1 : -1;
    const palmRunoff = checker.getRunoffAt(t);
    const sideRunoff = side < 0 ? palmRunoff.left : palmRunoff.right;
    const dist = halfW + curbW + sideRunoff + TRACK_CORRIDOR_MARGIN + 2.4 + (i % 6) * 2.6;
    const px = pt.x + right.x * side * dist;
    const pz = pt.z + right.z * side * dist;
    if (isMonacoHarborWater(px, pz)) continue;
    const sc = 0.82 + ((i * 7) % 5) * 0.11;
    if (!checker.canPlace(px, pz, 2.1 * sc, TRACK_CORRIDOR_MARGIN)) continue;
    checker.registerFootprint(px, pz, 1.85 * sc);
    const basePalmY = monacoTerrainRange(px, pz, 1.4).minY - 0.35;
    const rotY = ((i * 1.73) % (Math.PI * 2));
    const leanX = Math.sin(i * 2.1) * 0.04;
    const leanZ = Math.cos(i * 1.7) * 0.04;
    dummy.position.set(px, basePalmY + 3.1 * sc, pz);
    dummy.rotation.set(leanX, rotY, leanZ);
    dummy.scale.set(sc, sc * (0.94 + (i % 3) * 0.08), sc);
    dummy.updateMatrix();
    palmTrunkInst.setMatrixAt(placedPalms, dummy.matrix);

    const crownOffX = Math.sin(rotY) * 0.22 * sc;
    const crownOffZ = Math.cos(rotY) * 0.14 * sc;
    dummy.position.set(px + crownOffX, basePalmY + 6.35 * sc, pz + crownOffZ);
    dummy.rotation.set(leanX * 0.5, rotY + 0.3, leanZ * 0.5);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    palmCrownInst.setMatrixAt(placedPalms, dummy.matrix);
    palmCrownInst.setColorAt(placedPalms, palmTints[placedPalms % palmTints.length]);
    colliders.push({
      x: px,
      z: pz,
      halfW: 0.55 * sc,
      halfD: 0.55 * sc,
      rotY: 0,
      height: 6.5 * sc,
      radius: 0.55 * sc,
      y: basePalmY,
      isCircle: true,
      label: 'Palmeira',
    });
    placedPalms++;
  }
  palmTrunkInst.count = placedPalms;
  palmCrownInst.count = placedPalms;
  palmTrunkInst.instanceMatrix.needsUpdate = true;
  palmCrownInst.instanceMatrix.needsUpdate = true;
  if (palmCrownInst.instanceColor) palmCrownInst.instanceColor.needsUpdate = true;
  palmTrunkInst.computeBoundingSphere();
  palmCrownInst.computeBoundingSphere();
  freeze(palmTrunkInst);
  freeze(palmCrownInst);
  markPerfCategory(palmTrunkInst, 'trees');
  markPerfCategory(palmCrownInst, 'trees');
  group.add(palmTrunkInst, palmCrownInst);

  // Mediterranean Cypresses & Riviera Ornamental Shrubs in clear hillside terraces
  const oakBarkTex = createBarkTexture('broadleaf');
  oakBarkTex.anisotropy = vegAniso;
  const monacoCypCount = Math.max(14, Math.round(54 * vegDensity));
  const monacoCypTrunkInst = new THREE.InstancedMesh(
    createOrganicTreeTrunkGeometry(2.6, 0.22, 0.4, vegLod),
    new THREE.MeshStandardMaterial({ map: oakBarkTex, roughness: 0.92 }),
    monacoCypCount
  );
  const monacoCypCrownInst = new THREE.InstancedMesh(
    createCypressCrownGeometry(vegLod),
    new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.88 }),
    monacoCypCount
  );
  const cypTints = [
    new THREE.Color('#214029'),
    new THREE.Color('#2b4f32'),
    new THREE.Color('#1d3623'),
    new THREE.Color('#355938'),
  ];
  let placedMonacoCyp = 0;
  for (let i = 0; i < monacoCypCount * 3.5 && placedMonacoCyp < monacoCypCount; i++) {
    const t = ((i * 0.6180339) % 0.92) + 0.04;
    const pt = curve.getPointAt(t);
    const tan = curve.getTangentAt(t);
    const right = new THREE.Vector3().crossVectors(tan, worldUp).normalize();
    const side = i % 2 === 0 ? -1 : 1;
    const rRun = checker.getRunoffAt(t);
    const sRun = side < 0 ? rRun.left : rRun.right;
    const dist = halfW + curbW + sRun + TRACK_CORRIDOR_MARGIN + 5.8 + (i % 7) * 4.5;
    const cx = pt.x + right.x * side * dist;
    const cz = pt.z + right.z * side * dist;
    if (isMonacoHarborWater(cx, cz)) continue;
    const sc = 0.8 + (i % 4) * 0.16;
    if (!checker.canPlace(cx, cz, 1.9 * sc, TRACK_CORRIDOR_MARGIN)) continue;
    checker.registerFootprint(cx, cz, 1.65 * sc);
    const baseY = monacoTerrainRange(cx, cz, 1.4).minY - 0.35;
    const rotY = (i * 1.37) % (Math.PI * 2);
    dummy.position.set(cx, baseY + 1.2 * sc, cz);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    monacoCypTrunkInst.setMatrixAt(placedMonacoCyp, dummy.matrix);

    dummy.position.set(cx, baseY + 4.8 * sc, cz);
    dummy.scale.set(sc, sc * (0.95 + (i % 3) * 0.12), sc);
    dummy.updateMatrix();
    monacoCypCrownInst.setMatrixAt(placedMonacoCyp, dummy.matrix);
    monacoCypCrownInst.setColorAt(placedMonacoCyp, cypTints[placedMonacoCyp % cypTints.length]);
    colliders.push({
      x: cx,
      z: cz,
      halfW: 0.7 * sc,
      halfD: 0.7 * sc,
      rotY: 0,
      height: 8.5 * sc,
      radius: 0.72 * sc,
      y: baseY,
      isCircle: true,
      label: 'Cipreste',
    });
    placedMonacoCyp++;
  }
  monacoCypTrunkInst.count = placedMonacoCyp;
  monacoCypCrownInst.count = placedMonacoCyp;
  monacoCypTrunkInst.instanceMatrix.needsUpdate = true;
  monacoCypCrownInst.instanceMatrix.needsUpdate = true;
  if (monacoCypCrownInst.instanceColor) monacoCypCrownInst.instanceColor.needsUpdate = true;
  monacoCypTrunkInst.computeBoundingSphere();
  monacoCypCrownInst.computeBoundingSphere();
  freeze(monacoCypTrunkInst);
  freeze(monacoCypCrownInst);
  markPerfCategory(monacoCypTrunkInst, 'trees');
  markPerfCategory(monacoCypCrownInst, 'trees');
  group.add(monacoCypTrunkInst, monacoCypCrownInst);

  const monacoShrubCount = Math.max(16, Math.round(64 * vegDensity));
  const monacoShrubInst = new THREE.InstancedMesh(
    createOrganicShrubClusterGeometry(vegLod),
    new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.9 }),
    monacoShrubCount
  );
  const monacoShrubPalette = [
    new THREE.Color('#2f5932'),
    new THREE.Color('#3f6b3d'),
    new THREE.Color('#5a7a42'),
    new THREE.Color('#a84d6f'), // Mediterranean bougainvillea accent
  ];
  let placedMonacoShrubs = 0;
  for (let i = 0; i < monacoShrubCount * 3 && placedMonacoShrubs < monacoShrubCount; i++) {
    const t = ((i / (monacoShrubCount * 3)) * 0.92 + 0.04) % 1;
    const pt = curve.getPointAt(t);
    const tan = curve.getTangentAt(t);
    const right = new THREE.Vector3().crossVectors(tan, worldUp).normalize();
    const side = i % 2 === 0 ? 1 : -1;
    const rRun = checker.getRunoffAt(t);
    const sRun = side < 0 ? rRun.left : rRun.right;
    const dist = halfW + curbW + sRun + TRACK_CORRIDOR_MARGIN + 2.0 + (i % 6) * 2.1;
    const sx = pt.x + right.x * side * dist;
    const sz = pt.z + right.z * side * dist;
    if (isMonacoHarborWater(sx, sz)) continue;
    const sc = 0.65 + (i % 4) * 0.18;
    if (!checker.canPlace(sx, sz, 1.15 * sc, TRACK_CORRIDOR_MARGIN)) continue;
    checker.registerFootprint(sx, sz, 0.95 * sc);
    const sy = monacoTerrainRange(sx, sz, 1.0).minY - 0.15;
    dummy.position.set(sx, sy + 0.34 * sc, sz);
    dummy.rotation.set(0, (i * 1.45) % (Math.PI * 2), 0);
    dummy.scale.set(sc * 1.18, sc * 0.86, sc * 1.08);
    dummy.updateMatrix();
    monacoShrubInst.setMatrixAt(placedMonacoShrubs, dummy.matrix);
    monacoShrubInst.setColorAt(
      placedMonacoShrubs,
      monacoShrubPalette[placedMonacoShrubs % monacoShrubPalette.length]
    );
    placedMonacoShrubs++;
  }
  monacoShrubInst.count = placedMonacoShrubs;
  monacoShrubInst.instanceMatrix.needsUpdate = true;
  if (monacoShrubInst.instanceColor) monacoShrubInst.instanceColor.needsUpdate = true;
  monacoShrubInst.computeBoundingSphere();
  freeze(monacoShrubInst);
  markPerfCategory(monacoShrubInst, 'trees');
  group.add(monacoShrubInst);

  return colliders;
}

/**
 * Adds unmistakable real-world landmarks & distinct circuit identity for Interlagos, Donington,
 * Suzuka, Monza, Silverstone, Spa, and Yas Marina, all verified clear of the asphalt.
 */
export function buildCircuitSignatureLandmarks(
  themeId: string,
  parentGroup: THREE.Group,
  curve: THREE.CatmullRomCurve3,
  halfW: number,
  curbW: number,
  checker: TrackClearanceChecker,
  terrainMesh?: THREE.Mesh,
  options?: CityscapeVegetationOptions
): {
  colliders: BuildingCollider[];
  updateAnimatedLandmarks?: (timeSec: number) => void;
} {
  const colliders: BuildingCollider[] = [];
  const group = new THREE.Group();
  markPerfCategory(group, 'buildings');
  parentGroup.add(group);
  const samplePoints = checker.samplePoints;
  const dummy = new THREE.Object3D();
  const worldUp = new THREE.Vector3(0, 1, 0);
  const zForward = new THREE.Vector3(0, 0, 1);
  const freeze = (o: THREE.Object3D) => {
    o.updateMatrix();
    o.matrixAutoUpdate = false;
  };
  let updateAnimatedLandmarks: ((timeSec: number) => void) | undefined;

  const terrainRange = (x: number, z: number, r: number) =>
    sampleTerrainMeshFootprintRange(
      terrainMesh,
      themeId,
      x,
      z,
      r,
      samplePoints,
      halfW,
      curbW,
      checker.sampleBinormals,
      checker.pitLaneOffset,
      checker.sampleRunoffLeft,
      checker.sampleRunoffRight
    );

  if (themeId === 'interlagos') {
    // Distant São Paulo skyline clustered along Zona Sul horizon outside real circuit perimeter
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < samplePoints.length; i++) {
      const p = samplePoints[i];
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    let maxTrackRad = 220;
    for (let i = 0; i < samplePoints.length; i++) {
      const d = Math.hypot(samplePoints[i].x - cx, samplePoints[i].z - cz);
      if (d > maxTrackRad) maxTrackRad = d;
    }
    const baseSkyR = Math.max(460, maxTrackRad + 170);
    const spFacadeTex = createModernFacadeTexture('#1e293b', '#334155', '#e2e8f0', false);
    const skyCount = 38;
    const skyInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(22, 112, 20),
      new THREE.MeshStandardMaterial({
        map: spFacadeTex,
        emissiveMap: spFacadeTex,
        emissive: new THREE.Color('#94a3b8'),
        emissiveIntensity: 0.14,
        roughness: 0.44,
        metalness: 0.22,
      }),
      skyCount
    );
    const skyColors = [
      new THREE.Color('#e2e8f0'),
      new THREE.Color('#cbd5e1'),
      new THREE.Color('#f1f5f9'),
    ];
    let placedSky = 0;
    for (let i = 0; i < skyCount; i++) {
      const cluster = i < 24 ? -2.45 + (i / 23) * 1.65 : 0.65 + ((i - 24) / 13) * 1.15;
      const r = baseSkyR + (i % 4) * 34;
      const sx = cx + Math.cos(cluster) * r;
      const sz = cz + Math.sin(cluster) * r;
      if (!checker.isClearOfTrackCorridor(sx, sz, 16, 80)) continue;
      const hs = 0.62 + (i % 5) * 0.16;
      const boxH = 112 * hs;
      const towerGround = terrainRange(sx, sz, 16);
      // Seat bottom well below lowest corner so towers never float on hillside slopes
      dummy.position.set(sx, towerGround.minY + boxH * 0.5 - 24, sz);
      dummy.rotation.set(0, cluster + (i % 3) * 0.15, 0);
      dummy.scale.set(0.85 + (i % 3) * 0.22, hs, 0.85 + ((i + 1) % 2) * 0.28);
      dummy.updateMatrix();
      skyInst.setMatrixAt(placedSky, dummy.matrix);
      skyInst.setColorAt(placedSky, skyColors[i % skyColors.length]);
      placedSky++;
    }
    skyInst.count = placedSky;
    skyInst.instanceMatrix.needsUpdate = true;
    if (skyInst.instanceColor) skyInst.instanceColor.needsUpdate = true;
    skyInst.computeBoundingSphere();
    freeze(skyInst);
    group.add(skyInst);

    // Brazilian Green-Yellow Arch Bridge spanning Reta Oposta (t=0.255 on real TUMFTM Interlagos), pillars anchored deep below embankment
    const bridgeT = 0.255;
    const bPt = curve.getPointAt(bridgeT);
    const bTan = curve.getTangentAt(bridgeT).normalize();
    const bRight = new THREE.Vector3().crossVectors(bTan, worldUp).normalize();
    const bRunoff = checker.getRunoffAt(bridgeT);
    const pLeftX = -(halfW + curbW + bRunoff.left + TRACK_CORRIDOR_MARGIN + 0.85);
    const pRightX = halfW + curbW + bRunoff.right + TRACK_CORRIDOR_MARGIN + 0.85;
    const beamCenterX = (pLeftX + pRightX) * 0.5;
    const beamSpan = pRightX - pLeftX + 1.8;
    const archGroup = new THREE.Group();
    const pillarGeo = new THREE.BoxGeometry(1.4, 22.0, 1.4);
    const greenMat = new THREE.MeshStandardMaterial({ color: '#2f6e44', roughness: 0.44 });
    const yellowMat = new THREE.MeshStandardMaterial({ color: '#cfb14c', roughness: 0.38 });
    const pL = new THREE.Mesh(pillarGeo, greenMat);
    pL.position.set(pLeftX, -2.4, 0);
    const pR = new THREE.Mesh(pillarGeo, greenMat);
    pR.position.set(pRightX, -2.4, 0);
    const topBeam = new THREE.Mesh(
      new THREE.BoxGeometry(beamSpan, 1.9, 2.2),
      yellowMat
    );
    topBeam.position.set(beamCenterX, 8.6, 0);
    archGroup.add(pL, pR, topBeam);
    archGroup.position.copy(bPt);
    archGroup.quaternion.setFromUnitVectors(zForward, bTan);
    freeze(archGroup);
    group.add(archGroup);
    const bYaw = Math.atan2(bTan.x, bTan.z);
    [pLeftX, pRightX].forEach((offsetX) => {
      const px = bPt.x + bRight.x * offsetX;
      const pz = bPt.z + bRight.z * offsetX;
      colliders.push({ x: px, z: pz, halfW: 0.72, halfD: 0.72, rotY: bYaw, height: 8.6, radius: 1.1, label: 'Pilar do Pórtico' });
    });
  } else if (themeId === 'donington') {
    // Iconic Dunlop-style Tire Arch Bridge spanning track at Starkey's Bridge (t = 0.305) outside barriers
    const bPt = curve.getPointAt(0.305);
    const bTan = curve.getTangentAt(0.305).normalize();
    const bRunoff = checker.getRunoffAt(0.305);
    const archRadius = halfW + curbW + Math.max(bRunoff.left, bRunoff.right) + TRACK_CORRIDOR_MARGIN + 2.2;
    const tireArchGroup = new THREE.Group();
    const tireRubber = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.85 });
    const yellowStripe = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.4 });
    const archTire = new THREE.Mesh(
      new THREE.TorusGeometry(archRadius, 2.1, 14, 30, Math.PI),
      tireRubber
    );
    const archTrim = new THREE.Mesh(
      new THREE.TorusGeometry(archRadius, 2.15, 10, 30, Math.PI * 0.28),
      yellowStripe
    );
    archTrim.rotation.z = Math.PI * 0.36;
    tireArchGroup.add(archTire, archTrim);
    tireArchGroup.position.copy(bPt);
    tireArchGroup.position.y -= 0.4;
    tireArchGroup.quaternion.setFromUnitVectors(zForward, bTan);
    freeze(tireArchGroup);
    group.add(tireArchGroup);
    const bRight = new THREE.Vector3().crossVectors(bTan, worldUp).normalize();
    const bYaw = Math.atan2(bTan.x, bTan.z);
    [-archRadius, archRadius].forEach((offsetX) => {
      const px = bPt.x + bRight.x * offsetX;
      const pz = bPt.z + bRight.z * offsetX;
      const footGround = terrainRange(px, pz, 2.2);
      const topY = bPt.y + 0.4;
      const botY = Math.min(footGround.minY, bPt.y) - 6.0;
      const pierH = Math.max(4.0, topY - botY);
      const archPier = new THREE.Mesh(
        new THREE.CylinderGeometry(2.15, 2.35, pierH, 12),
        tireRubber
      );
      archPier.position.set(px, (topY + botY) * 0.5, pz);
      freeze(archPier);
      group.add(archPier);
      colliders.push({
        x: px,
        z: pz,
        halfW: 1.95,
        halfD: 1.95,
        rotY: bYaw,
        height: 8.0 + Math.max(0, bPt.y - footGround.minY),
        radius: 2.05,
        y: Math.min(footGround.minY, bPt.y),
        isCircle: true,
        label: 'Arco Dunlop',
      });
    });

    // Classic British Red-Brick & Timber Paddock Clubhouse inside Redgate / Wheatcroft Straight (t = 0.045)
    const cPt = curve.getPointAt(0.045);
    const cTan = curve.getTangentAt(0.045).normalize();
    const cRight = new THREE.Vector3().crossVectors(cTan, worldUp).normalize();
    const cx = cPt.x + cRight.x * (halfW + 26);
    const cz = cPt.z + cRight.z * (halfW + 26);
    if (checker.canPlace(cx, cz, 14, 3.5)) {
      checker.registerFootprint(cx, cz, 14);
      const cGround = terrainRange(cx, cz, 10);
      const club = new THREE.Group();
      const plinth = new THREE.Mesh(
        new THREE.BoxGeometry(19.2, 36.0, 12.2),
        new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.88 })
      );
      plinth.position.y = -18.0;
      const brick = new THREE.Mesh(
        new THREE.BoxGeometry(18, 9.0, 11),
        new THREE.MeshStandardMaterial({ color: '#7f1d1d', roughness: 0.78 })
      );
      brick.position.y = 4.2;
      const slateRoof = new THREE.Mesh(
        new THREE.ConeGeometry(12.2, 4.2, 4),
        new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.65 })
      );
      slateRoof.rotation.y = Math.PI / 4;
      slateRoof.position.y = 10.7;
      club.add(plinth, brick, slateRoof);
      club.position.set(cx, cGround.maxY, cz);
      club.lookAt(cPt.x, cGround.maxY, cPt.z);
      freeze(club);
      group.add(club);
      colliders.push({
        x: cx,
        z: cz,
        halfW: 9,
        halfD: 5.5,
        rotY: Math.atan2(cPt.x - cx, cPt.z - cz),
        height: 11,
        radius: 12,
      });
    }
  } else if (themeId === 'suzuka') {
    // Iconic Illuminated Suzuka Ferris Wheel (Motopia amusement park beside final corner / main straight)
    let fPt = curve.getPointAt(0.892);
    let fx = 0;
    let fz = 0;
    let placedFerrisCoords = false;
    const ferrisCandidates: { t: number; side: 1 | -1; off: number }[] = [
      { t: 0.892, side: 1, off: 40 },
      { t: 0.045, side: 1, off: 42 },
      { t: 0.245, side: -1, off: 42 },
      { t: 0.72, side: -1, off: 42 },
    ];
    for (const cand of ferrisCandidates) {
      const cPt = curve.getPointAt(cand.t);
      const cTan = curve.getTangentAt(cand.t).normalize();
      const cRight = new THREE.Vector3().crossVectors(cTan, worldUp).normalize();
      const cx = cPt.x + cRight.x * cand.side * (halfW + cand.off);
      const cz = cPt.z + cRight.z * cand.side * (halfW + cand.off);
      if (checker.canPlace(cx, cz, 18, 5.0)) {
        fPt = cPt;
        fx = cx;
        fz = cz;
        placedFerrisCoords = true;
        break;
      }
    }

    if (placedFerrisCoords) {
      checker.registerFootprint(fx, fz, 18);
      const ferrisRange = terrainRange(fx, fz, 12);
      const ferrisBase = new THREE.Group();
      ferrisBase.position.set(fx, ferrisRange.maxY, fz);
      ferrisBase.lookAt(fPt.x, ferrisRange.maxY, fPt.z);

      const steelMat = new THREE.MeshStandardMaterial({
        color: '#f8fafc',
        metalness: 0.65,
        roughness: 0.25,
      });
      const plaza = new THREE.Mesh(
        new THREE.BoxGeometry(22, 36, 12),
        new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.85 })
      );
      plaza.position.y = -18.0;
      ferrisBase.add(plaza);
      const legGeo = new THREE.CylinderGeometry(0.45, 0.7, 31, 8);
      [-1, 1].forEach((s) => {
        const leg = new THREE.Mesh(legGeo, steelMat);
        leg.position.set(s * 6.5, 14, 0);
        leg.rotation.z = s * 0.22;
        ferrisBase.add(leg);
      });

      const wheelPivot = new THREE.Group();
      wheelPivot.position.set(0, 26, 0);
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(19, 0.55, 8, 32),
        new THREE.MeshStandardMaterial({
          color: '#bf6e3b',
          emissive: '#a8592d',
          emissiveIntensity: 0.45,
        })
      );
      const innerRim = new THREE.Mesh(new THREE.TorusGeometry(13, 0.35, 6, 28), steelMat);
      wheelPivot.add(rim, innerRim);

      const gondolaCount = 16;
      const spokeGeo = new THREE.CylinderGeometry(0.14, 0.14, 38, 6);
      const gondGeo = new THREE.BoxGeometry(2.1, 2.2, 2.1);
      const gondColors = ['#b04848', '#bfa64e', '#5d8ca8', '#427855'];
      for (let g = 0; g < gondolaCount; g++) {
        const ang = (g / gondolaCount) * Math.PI * 2;
        if (g < gondolaCount / 2) {
          const spoke = new THREE.Mesh(spokeGeo, steelMat);
          spoke.rotation.z = ang;
          wheelPivot.add(spoke);
        }
        const gond = new THREE.Mesh(
          gondGeo,
          new THREE.MeshBasicMaterial({ color: gondColors[g % gondColors.length] })
        );
        gond.position.set(Math.cos(ang) * 19, Math.sin(ang) * 19, 0);
        wheelPivot.add(gond);
      }

      ferrisBase.add(wheelPivot);
      group.add(ferrisBase);

      updateAnimatedLandmarks = (timeSec: number) => {
        wheelPivot.rotation.z = timeSec * 0.14;
      };
    }

    // Japanese Pagoda Hospitality Pavilion + Sakura Cherry Blossom Trees (organic trunks + multi-layer blossom crowns)
    const sakDensity = options?.densityRatio ?? 1.0;
    const sakLod: VegetationLodTier = options?.isLowDetail ? 'low' : 'high';
    const sakAniso = options?.anisotropy ?? 4;
    const sakTarget = Math.max(18, Math.round(68 * sakDensity));
    const sakBarkTex = createBarkTexture('broadleaf');
    sakBarkTex.anisotropy = sakAniso;
    const sakuraInst = new THREE.InstancedMesh(
      createOrganicTreeCrownGeometry(sakLod),
      new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.85 }),
      sakTarget
    );
    let sakCardInst: THREE.InstancedMesh | null = null;
    if (sakLod !== 'low') {
      const sakLeafTex = createFoliageLeafTexture('sakura');
      sakLeafTex.anisotropy = sakAniso;
      sakCardInst = new THREE.InstancedMesh(
        createCrossedLeafCardsGeometry('broadleaf', 'high'),
        new THREE.MeshStandardMaterial({
          color: '#ffffff',
          map: sakLeafTex,
          alphaTest: 0.42,
          vertexColors: true,
          roughness: 0.85,
          side: THREE.DoubleSide,
        }),
        sakTarget
      );
    }
    const sakTrunkInst = new THREE.InstancedMesh(
      createOrganicTreeTrunkGeometry(3.0, 0.28, 0.54, sakLod),
      new THREE.MeshStandardMaterial({ map: sakBarkTex, color: '#5b4338', roughness: 0.92 }),
      sakTarget
    );
    const sakPalette = [
      new THREE.Color('#e8b4c4'),
      new THREE.Color('#d99bb0'),
      new THREE.Color('#f2cdd9'),
      new THREE.Color('#c78ca2'),
    ];
    let placedSakura = 0;
    for (let s = 0; s < sakTarget * 3.5 && placedSakura < sakTarget; s++) {
      const t = 0.03 + (s / (sakTarget * 3.5)) * 0.92;
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t);
      const right = new THREE.Vector3().crossVectors(tan, worldUp).normalize();
      const side = s % 2 === 0 ? 1 : -1;
      const sRun = checker.getRunoffAt(t);
      const sideRun = side < 0 ? sRun.left : sRun.right;
      const dist = halfW + curbW + sideRun + TRACK_CORRIDOR_MARGIN + 4.5 + (s % 7) * 5.2;
      const sx = pt.x + right.x * side * dist;
      const sz = pt.z + right.z * side * dist;
      const sc = 0.82 + (s % 4) * 0.14;
      if (!checker.canPlace(sx, sz, 2.5 * sc, TRACK_CORRIDOR_MARGIN)) continue;
      checker.registerFootprint(sx, sz, 2.05 * sc);
      const baseSakY = terrainRange(sx, sz, 1.5).minY - 0.35;
      const rotY = (s * 1.41) % (Math.PI * 2);
      const leanX = Math.sin(s * 1.9) * 0.04;
      const leanZ = Math.cos(s * 2.3) * 0.04;
      dummy.position.set(sx, baseSakY + 1.38 * sc, sz);
      dummy.rotation.set(leanX, rotY, leanZ);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      sakTrunkInst.setMatrixAt(placedSakura, dummy.matrix);

      dummy.position.set(sx, baseSakY + 3.9 * sc, sz);
      dummy.scale.set(sc * 1.12, sc * 0.92, sc * 1.08);
      dummy.updateMatrix();
      const tint = sakPalette[placedSakura % sakPalette.length];
      sakuraInst.setMatrixAt(placedSakura, dummy.matrix);
      sakuraInst.setColorAt(placedSakura, tint);
      if (sakCardInst) {
        sakCardInst.setMatrixAt(placedSakura, dummy.matrix);
        sakCardInst.setColorAt(placedSakura, tint);
      }
      colliders.push({
        x: sx,
        z: sz,
        halfW: 0.65 * sc,
        halfD: 0.65 * sc,
        rotY: 0,
        height: 4.5 * sc,
        radius: 0.65 * sc,
        y: baseSakY,
        isCircle: true,
        label: 'Cerejeira Sakura',
      });
      placedSakura++;
    }
    sakuraInst.count = placedSakura;
    sakTrunkInst.count = placedSakura;
    sakuraInst.instanceMatrix.needsUpdate = true;
    sakTrunkInst.instanceMatrix.needsUpdate = true;
    if (sakuraInst.instanceColor) sakuraInst.instanceColor.needsUpdate = true;
    sakuraInst.computeBoundingSphere();
    sakTrunkInst.computeBoundingSphere();
    freeze(sakuraInst);
    freeze(sakTrunkInst);
    markPerfCategory(sakuraInst, 'trees');
    markPerfCategory(sakTrunkInst, 'trees');
    parentGroup.add(sakuraInst, sakTrunkInst);
    if (sakCardInst) {
      sakCardInst.count = placedSakura;
      sakCardInst.instanceMatrix.needsUpdate = true;
      if (sakCardInst.instanceColor) sakCardInst.instanceColor.needsUpdate = true;
      sakCardInst.computeBoundingSphere();
      freeze(sakCardInst);
      markPerfCategory(sakCardInst, 'trees');
      parentGroup.add(sakCardInst);
    }
  } else if (themeId === 'monza') {
    // Historic Monza High-Banked Concrete Oval Viaduct (Sopraelevata Sud) curving cleanly outside Parabolica
    const bankedGroup = new THREE.Group();
    const concreteMat = new THREE.MeshStandardMaterial({ color: '#848b94', roughness: 0.84 });
    const railMat = new THREE.MeshStandardMaterial({ color: '#2f613f', roughness: 0.55 });
    const segCount = 24;
    const bankDeck = new THREE.InstancedMesh(
      new THREE.BoxGeometry(16, 1.6, 22),
      concreteMat,
      segCount
    );
    const bankTopWall = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.2, 1.5, 22),
      railMat,
      segCount
    );
    const bankPier = new THREE.InstancedMesh(
      new THREE.BoxGeometry(3.2, 48, 4.0),
      concreteMat,
      segCount
    );
    let placedBankSegs = 0;
    for (let s = 0; s < segCount; s++) {
      const ang = 2.05 + (s / (segCount - 1)) * 2.1;
      const rad = 265;
      const x = -640 + Math.cos(ang) * rad;
      const z = 145 + Math.sin(ang) * rad;
      if (isPointInTrackLoop(x, z, samplePoints)) continue;
      if (!checker.isClearOfTrackCorridor(x, z, 12, 36)) continue;
      const gRange = terrainRange(x, z, 8);
      const deckY = Math.max(8.5, gRange.maxY + 4.2);
      dummy.position.set(x, deckY, z);
      dummy.rotation.set(0, -ang, 0.42);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bankDeck.setMatrixAt(placedBankSegs, dummy.matrix);

      dummy.position.set(x + Math.cos(ang) * 7.2, deckY + 3.7, z + Math.sin(ang) * 7.2);
      dummy.updateMatrix();
      bankTopWall.setMatrixAt(placedBankSegs, dummy.matrix);

      dummy.position.set(x + Math.cos(ang) * 4.0, deckY - 22.0, z + Math.sin(ang) * 4.0);
      dummy.rotation.set(0, -ang, 0);
      dummy.updateMatrix();
      bankPier.setMatrixAt(placedBankSegs, dummy.matrix);
      placedBankSegs++;
    }
    bankDeck.count = placedBankSegs;
    bankTopWall.count = placedBankSegs;
    bankPier.count = placedBankSegs;
    bankDeck.instanceMatrix.needsUpdate = true;
    bankTopWall.instanceMatrix.needsUpdate = true;
    bankPier.instanceMatrix.needsUpdate = true;
    bankDeck.computeBoundingSphere();
    bankTopWall.computeBoundingSphere();
    bankPier.computeBoundingSphere();
    freeze(bankDeck);
    freeze(bankTopWall);
    freeze(bankPier);
    bankedGroup.add(bankDeck, bankTopWall, bankPier);
    group.add(bankedGroup);

    // Tall Mediterranean Italian Cypresses lining the Royal Park straights (multi-tuft conical foliage + irregular trunk)
    const cypDensity = options?.densityRatio ?? 1.0;
    const cypLod: VegetationLodTier = options?.isLowDetail ? 'low' : 'high';
    const cypAniso = options?.anisotropy ?? 4;
    const cypCount = Math.max(28, Math.round(112 * cypDensity));
    const cypBarkTex = createBarkTexture('broadleaf');
    cypBarkTex.anisotropy = cypAniso;
    const cypTrunkInst = new THREE.InstancedMesh(
      createOrganicTreeTrunkGeometry(2.6, 0.2, 0.38, cypLod),
      new THREE.MeshStandardMaterial({ map: cypBarkTex, roughness: 0.92 }),
      cypCount
    );
    const cypInst = new THREE.InstancedMesh(
      createCypressCrownGeometry(cypLod),
      new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.9 }),
      cypCount
    );
    const monzaCypColors = [
      new THREE.Color('#213c26'),
      new THREE.Color('#2b4a2f'),
      new THREE.Color('#1a311f'),
      new THREE.Color('#355636'),
    ];
    let placedCyp = 0;
    for (let i = 0; i < cypCount * 3.5 && placedCyp < cypCount; i++) {
      const t = 0.03 + (i / (cypCount * 3.5)) * 0.92;
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t);
      const right = new THREE.Vector3().crossVectors(tan, worldUp).normalize();
      const side = i % 2 === 0 ? 1 : -1;
      const cRun = checker.getRunoffAt(t);
      const sideRun = side < 0 ? cRun.left : cRun.right;
      const dist = halfW + curbW + sideRun + TRACK_CORRIDOR_MARGIN + 4.2 + (i % 6) * 5.8;
      const cx = pt.x + right.x * side * dist;
      const cz = pt.z + right.z * side * dist;
      const sc = 0.85 + (i % 4) * 0.18;
      if (!checker.canPlace(cx, cz, 1.9 * sc, TRACK_CORRIDOR_MARGIN)) continue;
      checker.registerFootprint(cx, cz, 1.65 * sc);
      const baseCypY = terrainRange(cx, cz, 1.2).minY - 0.35;
      const rotY = (i * 1.19) % (Math.PI * 2);
      dummy.position.set(cx, baseCypY + 1.2 * sc, cz);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      cypTrunkInst.setMatrixAt(placedCyp, dummy.matrix);

      dummy.position.set(cx, baseCypY + 5.2 * sc, cz);
      dummy.scale.set(sc * 1.05, sc * (0.96 + (i % 3) * 0.1), sc * 1.05);
      dummy.updateMatrix();
      cypInst.setMatrixAt(placedCyp, dummy.matrix);
      cypInst.setColorAt(placedCyp, monzaCypColors[placedCyp % monzaCypColors.length]);
      colliders.push({
        x: cx,
        z: cz,
        halfW: 1.0 * sc,
        halfD: 1.0 * sc,
        rotY: 0,
        height: 11.0 * sc,
        radius: 1.0 * sc,
        y: baseCypY,
        isCircle: true,
        label: 'Cipreste',
      });
      placedCyp++;
    }
    cypTrunkInst.count = placedCyp;
    cypInst.count = placedCyp;
    cypTrunkInst.instanceMatrix.needsUpdate = true;
    cypInst.instanceMatrix.needsUpdate = true;
    if (cypInst.instanceColor) cypInst.instanceColor.needsUpdate = true;
    cypTrunkInst.computeBoundingSphere();
    cypInst.computeBoundingSphere();
    freeze(cypTrunkInst);
    freeze(cypInst);
    markPerfCategory(cypTrunkInst, 'trees');
    markPerfCategory(cypInst, 'trees');
    parentGroup.add(cypTrunkInst, cypInst);
  } else if (themeId === 'silverstone') {
    // 1. Silverstone Horizon Wind Turbines placed dynamically outside the 1:1 circuit perimeter
    let minSX = Infinity, maxSX = -Infinity, minSZ = Infinity, maxSZ = -Infinity;
    for (let i = 0; i < samplePoints.length; i++) {
      const p = samplePoints[i];
      if (p.x < minSX) minSX = p.x;
      if (p.x > maxSX) maxSX = p.x;
      if (p.z < minSZ) minSZ = p.z;
      if (p.z > maxSZ) maxSZ = p.z;
    }
    const sCenterX = (minSX + maxSX) * 0.5;
    const sCenterZ = (minSZ + maxSZ) * 0.5;
    let maxTrackRad = 520;
    for (let i = 0; i < samplePoints.length; i++) {
      const d = Math.hypot(samplePoints[i].x - sCenterX, samplePoints[i].z - sCenterZ);
      if (d > maxTrackRad) maxTrackRad = d;
    }

    const turbineTarget = 8;
    const poleMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35, metalness: 0.12 });
    const nacelleMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.38, metalness: 0.25 });
    const poleInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.45, 0.95, 76, 8),
      poleMat,
      turbineTarget
    );
    const rotorGroup = new THREE.Group();
    const rotors: THREE.Group[] = [];
    const bladeGeo = new THREE.BoxGeometry(0.95, 16.5, 0.28);
    const bladeMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.3 });
    const nacelleGeo = new THREE.BoxGeometry(2.2, 2.2, 4.8);
    let placedTurbines = 0;

    for (let w = 0; w < turbineTarget; w++) {
      const ang = -Math.PI * 0.88 + (w / Math.max(1, turbineTarget - 1)) * Math.PI * 1.45;
      let dist = maxTrackRad + 195 + (w % 3) * 55;
      let tx = sCenterX + Math.cos(ang) * dist;
      let tz = sCenterZ + Math.sin(ang) * dist;
      for (let push = 0; push < 12; push++) {
        if (!isPointInTrackLoop(tx, tz, samplePoints) && checker.isClearOfTrackCorridor(tx, tz, 16, 120)) {
          break;
        }
        dist += 90;
        tx = sCenterX + Math.cos(ang) * dist;
        tz = sCenterZ + Math.sin(ang) * dist;
      }
      if (isPointInTrackLoop(tx, tz, samplePoints) || !checker.isClearOfTrackCorridor(tx, tz, 16, 110)) {
        continue;
      }

      const tY = terrainRange(tx, tz, 4).minY;
      // Seat cylinder pole 24m underground so steep slopes never expose bottom
      dummy.position.set(tx, tY + 14, tz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poleInst.setMatrixAt(placedTurbines++, dummy.matrix);

      const hub = new THREE.Group();
      hub.position.set(tx, tY + 52, tz);
      hub.lookAt(sCenterX, tY + 52, sCenterZ);
      const nacelle = new THREE.Mesh(nacelleGeo, nacelleMat);
      nacelle.position.set(0, 0, -1.6);
      hub.add(nacelle);
      const rotorPivot = new THREE.Group();
      for (let b = 0; b < 3; b++) {
        const bPivot = new THREE.Group();
        bPivot.rotation.z = (b * Math.PI * 2) / 3;
        const blade = new THREE.Mesh(bladeGeo, bladeMat);
        blade.position.y = 8.2;
        bPivot.add(blade);
        rotorPivot.add(bPivot);
      }
      hub.add(rotorPivot);
      rotorGroup.add(hub);
      rotors.push(rotorPivot);
    }
    poleInst.count = placedTurbines;
    poleInst.instanceMatrix.needsUpdate = true;
    poleInst.computeBoundingSphere();
    freeze(poleInst);
    group.add(poleInst, rotorGroup);

    // 2. Iconic "Silverstone Wing" International Paddock Pavilion behind Pit Straight (t = 0.962)
    const wingPt = curve.getPointAt(0.962);
    const wingTan = curve.getTangentAt(0.962).normalize();
    const wingRight = new THREE.Vector3().crossVectors(wingTan, worldUp).normalize();
    const wx = wingPt.x + wingRight.x * -(halfW + 46);
    const wz = wingPt.z + wingRight.z * -(halfW + 46);
    if (checker.canPlace(wx, wz, 22, 4.0)) {
      checker.registerFootprint(wx, wz, 22);
      const wGround = terrainRange(wx, wz, 14);
      const wingGroup = new THREE.Group();
      const slateMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.62, metalness: 0.25 });
      const glassMat = new THREE.MeshStandardMaterial({ color: '#476882', roughness: 0.16, metalness: 0.78 });
      const roofSilverMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.28, metalness: 0.55 });
      const redTrimMat = new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.45 });

      const plinth = new THREE.Mesh(new THREE.BoxGeometry(16, 28, 52), new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.88 }));
      plinth.position.y = -13.5;
      const hall = new THREE.Mesh(new THREE.BoxGeometry(13.5, 9.2, 48), slateMat);
      hall.position.y = 4.6;
      const glassBand = new THREE.Mesh(new THREE.BoxGeometry(14.1, 4.4, 45), glassMat);
      glassBand.position.y = 5.4;
      // Signature gull-wing cantilevered double roof planes
      const roofSouth = new THREE.Mesh(new THREE.BoxGeometry(19.5, 0.85, 27), roofSilverMat);
      roofSouth.position.set(-0.6, 10.6, -12.5);
      roofSouth.rotation.x = 0.08;
      roofSouth.rotation.z = -0.07;
      const roofNorth = new THREE.Mesh(new THREE.BoxGeometry(19.5, 0.85, 27), roofSilverMat);
      roofNorth.position.set(-0.6, 10.6, 12.5);
      roofNorth.rotation.x = -0.08;
      roofNorth.rotation.z = -0.07;
      const fasciaBand = new THREE.Mesh(new THREE.BoxGeometry(14.4, 0.75, 48.6), redTrimMat);
      fasciaBand.position.y = 9.35;

      wingGroup.add(plinth, hall, glassBand, roofSouth, roofNorth, fasciaBand);
      const wingRotY = Math.atan2(-(wingPt.z - wz), wingPt.x - wx);
      wingGroup.position.set(wx, wGround.maxY, wz);
      wingGroup.rotation.y = wingRotY;
      freeze(wingGroup);
      group.add(wingGroup);
      colliders.push({
        x: wx,
        z: wz,
        halfW: 7.5,
        halfD: 24.5,
        rotY: wingRotY,
        height: 11.2,
        radius: 25.5,
        y: wGround.minY,
        label: 'Silverstone Wing',
      });
    }

    // 3. Historic WWII RAF Silverstone Twin Airfield Hangars & Watchtower along Hangar Straight (t = 0.730)
    const hPt = curve.getPointAt(0.730);
    const hTan = curve.getTangentAt(0.730).normalize();
    const hRight = new THREE.Vector3().crossVectors(hTan, worldUp).normalize();
    const hDist = halfW + curbW + 33;
    const hx = hPt.x + hRight.x * -hDist;
    const hz = hPt.z + hRight.z * -hDist;
    if (checker.canPlace(hx, hz, 20, 4.0)) {
      checker.registerFootprint(hx, hz, 20);
      const hGround = terrainRange(hx, hz, 12);
      const rafGroup = new THREE.Group();
      const hangarWallMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.76, metalness: 0.22 });
      const hangarRoofMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.58, metalness: 0.38 });
      const plinthMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.9 });

      const basePlinth = new THREE.Mesh(new THREE.BoxGeometry(18, 28, 42), plinthMat);
      basePlinth.position.y = -13.5;
      rafGroup.add(basePlinth);

      for (const zOff of [-10.5, 10.5]) {
        const box = new THREE.Mesh(new THREE.BoxGeometry(15, 7.2, 16), hangarWallMat);
        box.position.set(0, 3.6, zOff);
        const roofCyl = new THREE.Mesh(
          new THREE.CylinderGeometry(7.6, 7.6, 16.2, 12, 1, false, 0, Math.PI),
          hangarRoofMat
        );
        roofCyl.rotation.z = Math.PI / 2;
        roofCyl.rotation.y = Math.PI / 2;
        roofCyl.position.set(0, 7.1, zOff);
        const doors = new THREE.Mesh(
          new THREE.BoxGeometry(0.3, 5.8, 12),
          new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.7 })
        );
        doors.position.set(7.55, 2.9, zOff);
        rafGroup.add(box, roofCyl, doors);
      }

      // RAF Airfield Watchtower beside hangars
      const watchtower = new THREE.Mesh(
        new THREE.BoxGeometry(5.2, 12.5, 5.2),
        new THREE.MeshStandardMaterial({ color: '#d6d3d1', roughness: 0.78 })
      );
      watchtower.position.set(-1.5, 6.25, 0);
      const controlDeck = new THREE.Mesh(
        new THREE.BoxGeometry(6.4, 2.6, 6.4),
        new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.2, metalness: 0.65 })
      );
      controlDeck.position.set(-1.5, 13.6, 0);
      const deckCap = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.5, 7.0), hangarRoofMat);
      deckCap.position.set(-1.5, 15.1, 0);
      rafGroup.add(watchtower, controlDeck, deckCap);

      const rafRotY = Math.atan2(-(hPt.z - hz), hPt.x - hx);
      rafGroup.position.set(hx, hGround.maxY, hz);
      rafGroup.rotation.y = rafRotY;
      freeze(rafGroup);
      group.add(rafGroup);
      colliders.push({
        x: hx,
        z: hz,
        halfW: 8.5,
        halfD: 20.5,
        rotY: rafRotY,
        height: 15.5,
        radius: 22.0,
        y: hGround.minY,
        label: 'Hangares RAF Silverstone',
      });
    }

    updateAnimatedLandmarks = (timeSec: number) => {
      for (let i = 0; i < rotors.length; i++) {
        rotors[i].rotation.z = timeSec * 1.15 + i * 0.85;
      }
    };
  } else if (themeId === 'spa') {
    // 1. Ardennes Stone Chalet Paddock Pavilion overlooking Kemmel Straight (t = 0.235)
    const chaletPt = curve.getPointAt(0.235);
    const chaletTan = curve.getTangentAt(0.235).normalize();
    const chaletRight = new THREE.Vector3().crossVectors(chaletTan, worldUp).normalize();
    const cx = chaletPt.x + chaletRight.x * (halfW + curbW + 26);
    const cz = chaletPt.z + chaletRight.z * (halfW + curbW + 26);
    if (checker.canPlace(cx, cz, 14, 3.5)) {
      checker.registerFootprint(cx, cz, 14);
      const spaGround = terrainRange(cx, cz, 11);
      const chalet = new THREE.Group();
      const stonePlinth = new THREE.Mesh(
        new THREE.BoxGeometry(13.2, 46.0, 20.2),
        new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.9 })
      );
      stonePlinth.position.y = -22.5;
      const timber = new THREE.Mesh(
        new THREE.BoxGeometry(11.5, 8.8, 18.5),
        new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.82 })
      );
      timber.position.y = 4.4;
      const windowBand = new THREE.Mesh(
        new THREE.BoxGeometry(11.9, 2.8, 16.5),
        new THREE.MeshStandardMaterial({ color: '#fde68a', emissive: new THREE.Color('#f59e0b'), emissiveIntensity: 0.55, roughness: 0.25 })
      );
      windowBand.position.y = 5.4;
      const gableRoof = new THREE.Mesh(
        new THREE.ConeGeometry(13.2, 5.2, 4),
        new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.72 })
      );
      gableRoof.rotation.y = Math.PI / 4;
      gableRoof.position.y = 11.0;
      chalet.add(stonePlinth, timber, windowBand, gableRoof);
      const chaletRotY = Math.atan2(-(chaletPt.z - cz), chaletPt.x - cx);
      chalet.position.set(cx, spaGround.maxY, cz);
      chalet.rotation.y = chaletRotY;
      freeze(chalet);
      group.add(chalet);
      colliders.push({
        x: cx,
        z: cz,
        halfW: 6.2,
        halfD: 9.8,
        rotY: chaletRotY,
        height: 11.5,
        radius: 12,
        y: spaGround.minY,
        label: 'Chalé das Ardenas',
      });
    }

    // 2. Eau Rouge / Raidillon Overlook Pavilion & Race Timing Tower (t = 0.128)
    const erPt = curve.getPointAt(0.128);
    const erTan = curve.getTangentAt(0.128).normalize();
    const erRight = new THREE.Vector3().crossVectors(erTan, worldUp).normalize();
    const erRunoff = checker.getRunoffAt(0.128);
    const erOffset = halfW + curbW + Math.max(erRunoff.left, 8) + 24;
    const erX = erPt.x + erRight.x * -erOffset;
    const erZ = erPt.z + erRight.z * -erOffset;
    if (checker.canPlace(erX, erZ, 15, 4.0)) {
      checker.registerFootprint(erX, erZ, 15);
      const erGround = terrainRange(erX, erZ, 11);
      const erGroup = new THREE.Group();
      const slateMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.72 });
      const stoneMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.88 });
      const glassMat = new THREE.MeshStandardMaterial({ color: '#385873', roughness: 0.16, metalness: 0.76 });
      const redAccentMat = new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.42 });

      const deepPlinth = new THREE.Mesh(new THREE.BoxGeometry(12.5, 54.0, 22.0), stoneMat);
      deepPlinth.position.y = -26.5;
      const pavilion = new THREE.Mesh(new THREE.BoxGeometry(10.8, 7.6, 19.5), slateMat);
      pavilion.position.y = 3.8;
      const pavRoof = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.9, 21.0), redAccentMat);
      pavRoof.position.y = 8.0;
      const towerShaft = new THREE.Mesh(new THREE.BoxGeometry(5.2, 16.5, 5.2), stoneMat);
      towerShaft.position.set(0, 8.25, -6.5);
      const towerDeck = new THREE.Mesh(new THREE.BoxGeometry(6.6, 3.2, 6.6), glassMat);
      towerDeck.position.set(0, 17.8, -6.5);
      const towerCap = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.6, 7.2), redAccentMat);
      towerCap.position.set(0, 19.7, -6.5);
      erGroup.add(deepPlinth, pavilion, pavRoof, towerShaft, towerDeck, towerCap);

      const erRotY = Math.atan2(-(erPt.z - erZ), erPt.x - erX);
      erGroup.position.set(erX, erGround.maxY, erZ);
      erGroup.rotation.y = erRotY;
      freeze(erGroup);
      group.add(erGroup);
      colliders.push({
        x: erX,
        z: erZ,
        halfW: 6.2,
        halfD: 10.5,
        rotY: erRotY,
        height: 20.0,
        radius: 13.0,
        y: erGround.minY,
        label: 'Torre Eau Rouge',
      });
    }

    // 3. Spa F1 Pit Straight Endurance Media & Race Control Complex (t = 0.962)
    const mPt = curve.getPointAt(0.962);
    const mTan = curve.getTangentAt(0.962).normalize();
    const mRight = new THREE.Vector3().crossVectors(mTan, worldUp).normalize();
    const mx = mPt.x + mRight.x * -(halfW + 46);
    const mz = mPt.z + mRight.z * -(halfW + 46);
    if (checker.canPlace(mx, mz, 20, 4.0)) {
      checker.registerFootprint(mx, mz, 20);
      const mGround = terrainRange(mx, mz, 13);
      const mediaGroup = new THREE.Group();
      const concreteMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.85 });
      const wallMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.58 });
      const glassMat = new THREE.MeshStandardMaterial({ color: '#476882', roughness: 0.16, metalness: 0.78 });
      const goldMat = new THREE.MeshStandardMaterial({ color: '#ca8a04', roughness: 0.42 });

      const plinth = new THREE.Mesh(new THREE.BoxGeometry(15.0, 38.0, 46.0), concreteMat);
      plinth.position.y = -18.5;
      const hall = new THREE.Mesh(new THREE.BoxGeometry(13.0, 9.4, 42.0), wallMat);
      hall.position.y = 4.7;
      const glassStrip = new THREE.Mesh(new THREE.BoxGeometry(13.5, 4.2, 39.0), glassMat);
      glassStrip.position.y = 5.6;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(15.5, 0.95, 44.0), concreteMat);
      roof.position.y = 9.85;
      const belgianTrim = new THREE.Mesh(new THREE.BoxGeometry(14.0, 0.7, 42.5), goldMat);
      belgianTrim.position.y = 9.05;
      mediaGroup.add(plinth, hall, glassStrip, roof, belgianTrim);

      const mRotY = Math.atan2(-(mPt.z - mz), mPt.x - mx);
      mediaGroup.position.set(mx, mGround.maxY, mz);
      mediaGroup.rotation.y = mRotY;
      freeze(mediaGroup);
      group.add(mediaGroup);
      colliders.push({
        x: mx,
        z: mz,
        halfW: 7.2,
        halfD: 22.0,
        rotY: mRotY,
        height: 10.5,
        radius: 23.5,
        y: mGround.minY,
        label: 'Paddock Endurance Spa',
      });
    }
  } else if (themeId === 'red_bull_ring') {
    // Iconic Styrian Alpine Steel Arch & Mountain Chalet cleanly spanning outside barriers
    const aPt = curve.getPointAt(0.32);
    const aTan = curve.getTangentAt(0.32).normalize();
    const aRunoff = checker.getRunoffAt(0.32);
    const rbrRadius = halfW + curbW + Math.max(aRunoff.left, aRunoff.right) + 2.1;
    const archGroup = new THREE.Group();
    const steelRed = new THREE.MeshStandardMaterial({ color: '#dc2626', metalness: 0.68, roughness: 0.25 });
    const steelGold = new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.78, roughness: 0.22 });
    const archRing = new THREE.Mesh(
      new THREE.TorusGeometry(rbrRadius, 0.85, 10, 28, Math.PI),
      steelRed
    );
    const archFootGeo = new THREE.CylinderGeometry(0.95, 1.15, 28, 10);
    const footL = new THREE.Mesh(archFootGeo, steelRed);
    footL.position.set(-rbrRadius, -14, 0);
    const footR = new THREE.Mesh(archFootGeo, steelRed);
    footR.position.set(rbrRadius, -14, 0);
    const sunCrest = new THREE.Mesh(new THREE.OctahedronGeometry(2.1, 0), steelGold);
    sunCrest.position.set(0, rbrRadius + 0.9, 0);
    archGroup.add(archRing, footL, footR, sunCrest);
    archGroup.position.copy(aPt);
    archGroup.position.y -= 0.4;
    const rYaw = Math.atan2(aTan.x, aTan.z);
    archGroup.rotation.y = rYaw;
    freeze(archGroup);
    group.add(archGroup);
    const rRight = new THREE.Vector3().crossVectors(aTan, worldUp).normalize();
    [-rbrRadius, rbrRadius].forEach((offsetX) => {
      const px = aPt.x + rRight.x * offsetX;
      const pz = aPt.z + rRight.z * offsetX;
      const fGround = terrainRange(px, pz, 1.5);
      colliders.push({
        x: px,
        z: pz,
        halfW: 0.85,
        halfD: 0.85,
        rotY: rYaw,
        height: Math.max(8.0, aPt.y - fGround.minY + 8.0),
        radius: 0.95,
        y: fGround.minY,
        isCircle: true,
        label: 'Pórtico Red Bull Ring',
      });
    });

    const chPt = curve.getPointAt(0.58);
    const chTan = curve.getTangentAt(0.58).normalize();
    const chRight = new THREE.Vector3().crossVectors(chTan, worldUp).normalize();
    const chRunoff = checker.getRunoffAt(0.58);
    const chOff = halfW + curbW + Math.max(chRunoff.right, 6) + 24;
    const cx = chPt.x + chRight.x * chOff;
    const cz = chPt.z + chRight.z * chOff;
    if (checker.canPlace(cx, cz, 14, 3.5)) {
      checker.registerFootprint(cx, cz, 14);
      const rbrGround = terrainRange(cx, cz, 10);
      const alpineLodge = new THREE.Group();
      const stonePlinth = new THREE.Mesh(
        new THREE.BoxGeometry(13.2, 40.0, 20.2),
        new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.9 })
      );
      stonePlinth.position.y = -19.5;
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(12.0, 8.6, 19.0),
        new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.8 })
      );
      base.position.y = 4.3;
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(13.5, 4.8, 4),
        new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.65 })
      );
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 10.6;
      alpineLodge.add(stonePlinth, base, roof);
      const chRotY = Math.atan2(-(chPt.z - cz), chPt.x - cx);
      alpineLodge.position.set(cx, rbrGround.maxY, cz);
      alpineLodge.rotation.y = chRotY;
      freeze(alpineLodge);
      group.add(alpineLodge);
      colliders.push({
        x: cx,
        z: cz,
        halfW: 6.2,
        halfD: 9.8,
        rotY: chRotY,
        height: 11,
        radius: 12.5,
        y: rbrGround.minY,
        label: 'Chalé Alpino Estíria',
      });
    }

    // Iconic Giant Metallic Bull Sculpture overlooking the Turn 1 -> Turn 3 mountain climb (t = 0.175, inside hillside)
    const bullPt = curve.getPointAt(0.175);
    const bullTan = curve.getTangentAt(0.175).normalize();
    const bullRight = new THREE.Vector3().crossVectors(bullTan, worldUp).normalize();
    const bullRunoff = checker.getRunoffAt(0.175);
    const bx = bullPt.x + bullRight.x * (halfW + curbW + Math.max(bullRunoff.right, 6) + 34);
    const bz = bullPt.z + bullRight.z * (halfW + curbW + Math.max(bullRunoff.right, 6) + 34);
    if (checker.canPlace(bx, bz, 15, 4.0)) {
      checker.registerFootprint(bx, bz, 15);
      const bGround = terrainRange(bx, bz, 10);
      const bullGroup = new THREE.Group();
      const plinthMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.85 });
      const metalRed = new THREE.MeshStandardMaterial({ color: '#dc2626', metalness: 0.72, roughness: 0.24 });
      const metalGold = new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.82, roughness: 0.2 });

      const plinth = new THREE.Mesh(new THREE.BoxGeometry(14.0, 38.0, 22.0), plinthMat);
      plinth.position.y = -18.5;
      const pedestal = new THREE.Mesh(new THREE.BoxGeometry(11.0, 4.2, 18.0), plinthMat);
      pedestal.position.y = 2.1;
      const body = new THREE.Mesh(new THREE.BoxGeometry(6.8, 6.2, 12.8), metalRed);
      body.position.set(0, 8.8, 0);
      const shoulders = new THREE.Mesh(new THREE.BoxGeometry(7.6, 7.2, 6.2), metalRed);
      shoulders.position.set(0, 9.6, 3.8);
      const head = new THREE.Mesh(new THREE.BoxGeometry(5.2, 4.4, 4.8), metalRed);
      head.position.set(0, 10.6, 8.4);
      head.rotation.x = 0.25;
      const hornGeo = new THREE.ConeGeometry(0.75, 4.4, 8);
      const hornL = new THREE.Mesh(hornGeo, metalGold);
      hornL.position.set(-2.6, 13.0, 9.2);
      hornL.rotation.z = 0.55;
      hornL.rotation.x = 0.35;
      const hornR = new THREE.Mesh(hornGeo, metalGold);
      hornR.position.set(2.6, 13.0, 9.2);
      hornR.rotation.z = -0.55;
      hornR.rotation.x = 0.35;
      const ringHalo = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.65, 10, 28), metalGold);
      ringHalo.position.set(0, 10.0, 0);
      bullGroup.add(plinth, pedestal, body, shoulders, head, hornL, hornR, ringHalo);

      const bRotY = Math.atan2(-(bullPt.z - bz), bullPt.x - bx);
      bullGroup.position.set(bx, bGround.maxY, bz);
      bullGroup.rotation.y = bRotY;
      freeze(bullGroup);
      group.add(bullGroup);
      colliders.push({
        x: bx,
        z: bz,
        halfW: 7.0,
        halfD: 11.0,
        rotY: bRotY,
        height: 16.0,
        radius: 13.5,
        y: bGround.minY,
        label: 'Touro Red Bull Ring',
      });
    }
  } else if (themeId === 'cota') {
    // 1. Iconic COTA Observation Tower standing in the Turns 16-18 infield Grand Plaza
    const tPt = curve.getPointAt(0.788);
    const tTan = curve.getTangentAt(0.788).normalize();
    const tRight = new THREE.Vector3().crossVectors(tTan, worldUp).normalize();
    const tRunoff = checker.getRunoffAt(0.788);
    const towerDist = halfW + curbW + Math.max(tRunoff.right, 6) + 34;
    const tx = tPt.x + tRight.x * towerDist;
    const tz = tPt.z + tRight.z * towerDist;
    if (checker.canPlace(tx, tz, 14, 4.0)) {
      checker.registerFootprint(tx, tz, 14);
      const cotaGround = terrainRange(tx, tz, 8);
      const cotaTower = new THREE.Group();
      const plinthMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.88 });
      const redSteel = new THREE.MeshStandardMaterial({ color: '#dc2626', metalness: 0.58, roughness: 0.3 });
      const whiteSteel = new THREE.MeshStandardMaterial({ color: '#f1f5f9', metalness: 0.38, roughness: 0.32 });
      const glassDeckMat = new THREE.MeshStandardMaterial({ color: '#618296', metalness: 0.72, roughness: 0.14 });

      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 7.4, 40, 14), plinthMat);
      plinth.position.y = -19.5;
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.5, 58, 14), whiteSteel);
      spire.position.y = 26.0;
      const elevatorCore = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 2.0, 44, 10), redSteel);
      elevatorCore.position.y = 19.5;
      const obsDeck = new THREE.Mesh(new THREE.CylinderGeometry(8.6, 5.6, 3.6, 22), glassDeckMat);
      obsDeck.position.y = 42.5;
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(20, 1.0, 10.5), redSteel);
      canopy.position.set(0, 45.4, 1.8);
      canopy.rotation.x = -0.14;

      // Iconic sweeping red steel "veil" ribs draping down from spire top over the deck
      for (const rx of [-2.4, -0.8, 0.8, 2.4]) {
        const ribCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(rx * 0.45, 53.0, -0.5),
          new THREE.Vector3(rx * 1.15, 46.0, 6.2),
          new THREE.Vector3(rx * 1.45, 29.0, 7.8),
          new THREE.Vector3(rx * 1.15, 4.0, 4.8),
        ]);
        const ribMesh = new THREE.Mesh(new THREE.TubeGeometry(ribCurve, 14, 0.28, 6, false), redSteel);
        cotaTower.add(ribMesh);
      }

      cotaTower.add(plinth, spire, elevatorCore, obsDeck, canopy);
      const towerYaw = Math.atan2(-(tPt.z - tz), tPt.x - tx);
      cotaTower.position.set(tx, cotaGround.maxY, tz);
      cotaTower.rotation.y = towerYaw;
      freeze(cotaTower);
      group.add(cotaTower);
      colliders.push({
        x: tx,
        z: tz,
        halfW: 6.8,
        halfD: 6.8,
        rotY: towerYaw,
        height: 46,
        radius: 9.5,
        y: cotaGround.minY,
        label: 'Torre COTA',
      });
    }

    // 2. Texas Tricolor Portal Arch cleanly spanning the 1 km Back Straight DRS (t = 0.520)
    const aPt = curve.getPointAt(0.520);
    const aTan = curve.getTangentAt(0.520).normalize();
    const aRunoff = checker.getRunoffAt(0.520);
    const aLeftX = -(halfW + curbW + aRunoff.left + TRACK_CORRIDOR_MARGIN + 0.85);
    const aRightX = halfW + curbW + aRunoff.right + TRACK_CORRIDOR_MARGIN + 0.85;
    const portal = new THREE.Group();
    const blueP = new THREE.Mesh(
      new THREE.BoxGeometry(1.35, 30.0, 1.35),
      new THREE.MeshStandardMaterial({ color: '#1d4ed8', metalness: 0.45, roughness: 0.38 })
    );
    const redP = new THREE.Mesh(
      new THREE.BoxGeometry(1.35, 30.0, 1.35),
      new THREE.MeshStandardMaterial({ color: '#dc2626', metalness: 0.45, roughness: 0.38 })
    );
    blueP.position.set(aLeftX, -6.2, 0);
    redP.position.set(aRightX, -6.2, 0);
    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(aRightX - aLeftX + 2.2, 1.85, 2.1),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35 })
    );
    beam.position.set((aLeftX + aRightX) * 0.5, 8.8, 0);
    const starCrest = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.35, 0),
      new THREE.MeshStandardMaterial({ color: '#1d4ed8', metalness: 0.55, roughness: 0.25 })
    );
    starCrest.position.set((aLeftX + aRightX) * 0.5, 10.6, 0);
    portal.add(blueP, redP, beam, starCrest);
    const aYaw = Math.atan2(aTan.x, aTan.z);
    portal.position.copy(aPt);
    portal.rotation.y = aYaw;
    freeze(portal);
    group.add(portal);
    const aRight = new THREE.Vector3().crossVectors(aTan, worldUp).normalize();
    [aLeftX, aRightX].forEach((offsetX) => {
      const px = aPt.x + aRight.x * offsetX;
      const pz = aPt.z + aRight.z * offsetX;
      const fGround = terrainRange(px, pz, 1.5);
      colliders.push({
        x: px,
        z: pz,
        halfW: 0.72,
        halfD: 0.72,
        rotY: aYaw,
        height: Math.max(9.0, aPt.y - fGround.minY + 9.0),
        radius: 1.08,
        y: fGround.minY,
        label: 'Pilar do Pórtico',
      });
    });

    // 3. COTA Grand Plaza Amphitheater Pavilion inside Turns 15-16 (t = 0.755)
    const ampPt = curve.getPointAt(0.755);
    const ampTan = curve.getTangentAt(0.755).normalize();
    const ampRight = new THREE.Vector3().crossVectors(ampTan, worldUp).normalize();
    const ampRunoff = checker.getRunoffAt(0.755);
    const ampDist = halfW + curbW + Math.max(ampRunoff.right, 6) + 46;
    const ax = ampPt.x + ampRight.x * ampDist;
    const az = ampPt.z + ampRight.z * ampDist;
    if (checker.canPlace(ax, az, 15, 4.0)) {
      checker.registerFootprint(ax, az, 15);
      const ampGround = terrainRange(ax, az, 9);
      const ampGroup = new THREE.Group();
      const stagePlinth = new THREE.Mesh(
        new THREE.BoxGeometry(24.0, 40.0, 16.0),
        new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.88 })
      );
      stagePlinth.position.y = -19.5;
      const stageFloor = new THREE.Mesh(
        new THREE.BoxGeometry(22.0, 1.8, 14.0),
        new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.65 })
      );
      stageFloor.position.y = 0.9;
      const archShell = new THREE.Mesh(
        new THREE.CylinderGeometry(9.6, 10.2, 13.5, 18, 1, false, 0, Math.PI),
        new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4, side: THREE.DoubleSide })
      );
      archShell.rotation.z = Math.PI / 2;
      archShell.rotation.y = Math.PI / 2;
      archShell.position.set(0, 2.2, 0);
      const acousticRim = new THREE.Mesh(
        new THREE.BoxGeometry(21.4, 2.2, 1.4),
        new THREE.MeshStandardMaterial({ color: '#dc2626', metalness: 0.45, roughness: 0.35 })
      );
      acousticRim.position.set(0, 11.4, 6.2);
      ampGroup.add(stagePlinth, stageFloor, archShell, acousticRim);
      const ampYaw = Math.atan2(-(ampPt.z - az), ampPt.x - ax);
      ampGroup.position.set(ax, ampGround.maxY, az);
      ampGroup.rotation.y = ampYaw;
      freeze(ampGroup);
      group.add(ampGroup);
      colliders.push({
        x: ax,
        z: az,
        halfW: 11.5,
        halfD: 7.5,
        rotY: ampYaw,
        height: 13.0,
        radius: 14.0,
        y: ampGround.minY,
        label: 'Anfiteatro COTA',
      });
    }
  } else if (themeId === 'hungaroring') {
    // 1. Hungaroring Race Control & VIP Paddock Tower (t = 0.024, outside pit exit lane)
    const hPt = curve.getPointAt(0.024);
    const hTan = curve.getTangentAt(0.024).normalize();
    const hRight = new THREE.Vector3().crossVectors(hTan, worldUp).normalize();
    const hx = hPt.x + hRight.x * -(halfW + 32);
    const hz = hPt.z + hRight.z * -(halfW + 32);
    if (checker.canPlace(hx, hz, 13, 3.5)) {
      checker.registerFootprint(hx, hz, 13);
      const hunGround = terrainRange(hx, hz, 7);
      const towerDepth = Math.max(26, hunGround.maxY - hunGround.minY + 24);
      const ctrl = new THREE.Group();
      const podiumTex = createModernFacadeTexture('#1e293b', '#e2e8f0', '#16a34a', false);
      const plinth = new THREE.Mesh(
        new THREE.BoxGeometry(11.4, towerDepth, 11.4),
        new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.88 })
      );
      plinth.position.y = -towerDepth * 0.5 + 1.0;
      const shaft = new THREE.Mesh(
        new THREE.BoxGeometry(8.2, 24, 8.2),
        new THREE.MeshStandardMaterial({ map: podiumTex, roughness: 0.45, metalness: 0.25 })
      );
      shaft.position.y = 12;
      // Red/White/Green Hungarian architectural frieze under timing deck
      const triRed = new THREE.Mesh(
        new THREE.BoxGeometry(13.2, 1.1, 13.2),
        new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.42 })
      );
      triRed.position.y = 22.8;
      const triWhite = new THREE.Mesh(
        new THREE.BoxGeometry(13.6, 1.0, 13.6),
        new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35 })
      );
      triWhite.position.y = 23.85;
      const deck = new THREE.Mesh(
        new THREE.BoxGeometry(13.8, 3.4, 13.8),
        new THREE.MeshStandardMaterial({
          color: '#1e3a2f',
          emissive: new THREE.Color('#22c55e'),
          emissiveIntensity: 0.18,
          roughness: 0.28,
          metalness: 0.55,
        })
      );
      deck.position.y = 26.0;
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(14.8, 0.8, 14.8),
        new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.35, metalness: 0.4 })
      );
      cap.position.y = 28.1;
      const spire = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.4, 7.5, 8),
        new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.78, roughness: 0.24 })
      );
      spire.position.y = 32.0;
      ctrl.add(plinth, shaft, triRed, triWhite, deck, cap, spire);
      ctrl.position.set(hx, hunGround.minY, hz);
      ctrl.lookAt(hPt.x, hunGround.minY, hPt.z);
      freeze(ctrl);
      group.add(ctrl);
      colliders.push({
        x: hx,
        z: hz,
        halfW: 6.2,
        halfD: 6.2,
        rotY: Math.atan2(hPt.x - hx, hPt.z - hz),
        height: 29,
        radius: 9.2,
        y: hunGround.minY,
        label: 'Torre de Controle Hungaroring',
      });
    }

    // 2. Pórtico Metálico Hungaroring across the steep Turn 3 -> Turn 4 climb (t = 0.295)
    const gPt = curve.getPointAt(0.295);
    const gTan = curve.getTangentAt(0.295).normalize();
    const gRight = new THREE.Vector3().crossVectors(gTan, worldUp).normalize();
    const gYaw = Math.atan2(gTan.x, gTan.z);
    const gRunoff = checker.getRunoffAt(0.295);
    const gLeftX = -(halfW + curbW + gRunoff.left + 1.85);
    const gRightX = halfW + curbW + gRunoff.right + 1.85;
    const lx1 = gPt.x + gRight.x * gLeftX;
    const lz1 = gPt.z + gRight.z * gLeftX;
    const lx2 = gPt.x + gRight.x * gRightX;
    const lz2 = gPt.z + gRight.z * gRightX;
    const gr1 = terrainRange(lx1, lz1, 2.0);
    const gr2 = terrainRange(lx2, lz2, 2.0);
    const baseFloor = Math.min(gr1.minY, gr2.minY) - 24;
    const deckY = 8.6;
    const gantry = new THREE.Group();
    const steelMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.72, roughness: 0.28 });
    [gLeftX, gRightX].forEach((offsetX, idx) => {
      const fMin = idx === 0 ? gr1.minY : gr2.minY;
      const topLocalY = deckY + 0.8;
      const bottomLocalY = fMin - gPt.y - 24;
      const pillarH = Math.max(12, topLocalY - bottomLocalY);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(1.45, pillarH, 1.55), steelMat);
      leg.position.set(offsetX, bottomLocalY + pillarH * 0.5, 0);
      gantry.add(leg);
    });
    const spanW = gRightX - gLeftX + 2.4;
    const midX = (gLeftX + gRightX) * 0.5;
    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(spanW, 2.1, 1.9),
      new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.42, metalness: 0.25 })
    );
    beam.position.set(midX, deckY, 0);
    const fasciaRed = new THREE.Mesh(
      new THREE.BoxGeometry(spanW - 0.6, 0.55, 2.05),
      new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.38 })
    );
    fasciaRed.position.set(midX, deckY + 1.15, 0);
    const fasciaWhite = new THREE.Mesh(
      new THREE.BoxGeometry(spanW - 0.6, 0.45, 2.05),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.32 })
    );
    fasciaWhite.position.set(midX, deckY + 0.65, 0);
    gantry.add(beam, fasciaRed, fasciaWhite);
    gantry.position.copy(gPt);
    gantry.rotation.y = gYaw;
    freeze(gantry);
    group.add(gantry);
    colliders.push(
      {
        x: lx1,
        z: lz1,
        halfW: 0.8,
        halfD: 0.8,
        rotY: gYaw,
        height: Math.max(9.5, gPt.y - gr1.minY + 9.5),
        radius: 1.15,
        y: gr1.minY,
        label: 'Pilar Pórtico Hungaroring',
      },
      {
        x: lx2,
        z: lz2,
        halfW: 0.8,
        halfD: 0.8,
        rotY: gYaw,
        height: Math.max(9.5, gPt.y - gr2.minY + 9.5),
        radius: 1.15,
        y: gr2.minY,
        label: 'Pilar Pórtico Hungaroring',
      }
    );

    // 3. Mogyoród Hillside Amphitheater VIP Villas (Turn 5 ridge t = 0.435 & Turn 13-14 bowl t = 0.720)
    const villaSlots: { t: number; side: 1 | -1; extraDist: number }[] = [
      { t: 0.435, side: -1, extraDist: 32 },
      { t: 0.720, side: -1, extraDist: 32 },
    ];
    for (const vs of villaSlots) {
      const vPt = curve.getPointAt(vs.t);
      const vTan = curve.getTangentAt(vs.t).normalize();
      const vRight = new THREE.Vector3().crossVectors(vTan, worldUp).normalize();
      const vRunoff = checker.getRunoffAt(vs.t);
      const localRun = vs.side === -1 ? vRunoff.left : vRunoff.right;
      const vDist = halfW + curbW + Math.max(localRun, 6) + vs.extraDist;
      const vx = vPt.x + vRight.x * vs.side * vDist;
      const vz = vPt.z + vRight.z * vs.side * vDist;
      if (!checker.canPlace(vx, vz, 14, 3.8)) continue;
      checker.registerFootprint(vx, vz, 14);
      const vGround = terrainRange(vx, vz, 8);
      const vDepth = Math.max(28, vGround.maxY - vGround.minY + 24);
      const villa = new THREE.Group();
      const stonePlinth = new THREE.Mesh(
        new THREE.BoxGeometry(19, vDepth, 13),
        new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.9 })
      );
      stonePlinth.position.y = -vDepth * 0.5 + 1.4;
      const lowerWall = new THREE.Mesh(
        new THREE.BoxGeometry(17.5, 5.2, 11.5),
        new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.6 })
      );
      lowerWall.position.y = 4.0;
      const glassBand = new THREE.Mesh(
        new THREE.BoxGeometry(17.8, 2.4, 11.8),
        new THREE.MeshStandardMaterial({
          color: '#1e293b',
          emissive: new THREE.Color('#f59e0b'),
          emissiveIntensity: 0.14,
          roughness: 0.2,
          metalness: 0.72,
        })
      );
      glassBand.position.y = 7.4;
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(13.2, 4.2, 4),
        new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.72 })
      );
      roof.position.y = 10.6;
      roof.rotation.y = Math.PI * 0.25;
      villa.add(stonePlinth, lowerWall, glassBand, roof);
      villa.position.set(vx, vGround.minY, vz);
      villa.lookAt(vPt.x, vGround.minY, vPt.z);
      freeze(villa);
      group.add(villa);
      colliders.push({
        x: vx,
        z: vz,
        halfW: 9.5,
        halfD: 6.8,
        rotY: Math.atan2(vPt.x - vx, vPt.z - vz),
        height: 12,
        radius: 11.2,
        y: vGround.minY,
        label: 'Vila Panorâmica Hungaroring',
      });
    }
  } else if (themeId === 'zandvoort') {
    // 1. North Sea Coastal Lighthouse (Farol de Zandvoort) on the western coastal dune overlooking Pit Straight & the North Sea (t = 0.045, side = -1)
    const lPt = curve.getPointAt(0.045);
    const lTan = curve.getTangentAt(0.045).normalize();
    const lRight = new THREE.Vector3().crossVectors(lTan, worldUp).normalize();
    const lRunoff = checker.getRunoffAt(0.045);
    const lDist = halfW + curbW + Math.max(lRunoff.left, 8) + 46;
    const lx = lPt.x + lRight.x * -lDist;
    const lz = lPt.z + lRight.z * -lDist;
    if (checker.canPlace(lx, lz, 11, 4.0) && !isZandvoortNorthSeaWater(lx, lz)) {
      checker.registerFootprint(lx, lz, 11);
      const zGround = terrainRange(lx, lz, 5.5);
      const plinthDepth = Math.max(24, zGround.maxY - zGround.minY + 22);
      const lighthouse = new THREE.Group();
      const plinth = new THREE.Mesh(
        new THREE.CylinderGeometry(4.6, 5.4, plinthDepth, 14),
        new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.88 })
      );
      plinth.position.y = -plinthDepth * 0.5 + 1.2;
      const bodyW = new THREE.Mesh(
        new THREE.CylinderGeometry(2.2, 3.8, 29, 16),
        new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.42 })
      );
      bodyW.position.y = 14.5;
      const stripeR = new THREE.Mesh(
        new THREE.CylinderGeometry(2.58, 2.98, 7, 16),
        new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.45 })
      );
      stripeR.position.y = 19.0;
      const gallery = new THREE.Mesh(
        new THREE.CylinderGeometry(3.0, 2.7, 1.1, 16),
        new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.6, roughness: 0.35 })
      );
      gallery.position.y = 28.8;
      const beacon = new THREE.Mesh(
        new THREE.CylinderGeometry(1.9, 1.9, 3.2, 16),
        new THREE.MeshStandardMaterial({
          color: '#fef08a',
          emissive: new THREE.Color('#f59e0b'),
          emissiveIntensity: 1.65,
          roughness: 0.18,
        })
      );
      beacon.position.y = 30.8;
      const cap = new THREE.Mesh(
        new THREE.ConeGeometry(2.45, 2.8, 16),
        new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.4 })
      );
      cap.position.y = 33.8;
      lighthouse.add(plinth, bodyW, stripeR, gallery, beacon, cap);
      lighthouse.position.set(lx, zGround.minY, lz);
      freeze(lighthouse);
      group.add(lighthouse);
      colliders.push({
        x: lx,
        z: lz,
        halfW: 4.5,
        halfD: 4.5,
        rotY: 0,
        height: 35,
        radius: 6.2,
        y: zGround.minY,
        label: 'Farol de Zandvoort',
      });
    }

    // 2. Pórtico Tarzanbocht / Mar do Norte spanning the end of Pit Straight (t = 0.068)
    const gPt = curve.getPointAt(0.068);
    const gTan = curve.getTangentAt(0.068).normalize();
    const gRight = new THREE.Vector3().crossVectors(gTan, worldUp).normalize();
    const gYaw = Math.atan2(gTan.x, gTan.z);
    const gRunoff = checker.getRunoffAt(0.068);
    const gLeftX = -(halfW + curbW + gRunoff.left + 1.85);
    const gRightX = halfW + curbW + gRunoff.right + 1.85;
    const gx1 = gPt.x + gRight.x * gLeftX;
    const gz1 = gPt.z + gRight.z * gLeftX;
    const gx2 = gPt.x + gRight.x * gRightX;
    const gz2 = gPt.z + gRight.z * gRightX;
    const gr1 = terrainRange(gx1, gz1, 2.0);
    const gr2 = terrainRange(gx2, gz2, 2.0);
    const gantry = new THREE.Group();
    const legMat = new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.65, roughness: 0.32 });
    const deckY = 8.4;
    [gLeftX, gRightX].forEach((offsetX, idx) => {
      const fMin = idx === 0 ? gr1.minY : gr2.minY;
      const topLocalY = deckY + 0.9;
      const bottomLocalY = fMin - gPt.y - 22;
      const pillarH = Math.max(12, topLocalY - bottomLocalY);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(1.4, pillarH, 1.5), legMat);
      leg.position.set(offsetX, bottomLocalY + pillarH * 0.5, 0);
      gantry.add(leg);
    });
    const spanW = gRightX - gLeftX + 2.4;
    const midX = (gLeftX + gRightX) * 0.5;
    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(spanW, 2.0, 1.9),
      new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.36, metalness: 0.18 })
    );
    beam.position.set(midX, deckY, 0);
    const stripLed = new THREE.Mesh(
      new THREE.BoxGeometry(spanW - 0.8, 0.42, 2.05),
      new THREE.MeshStandardMaterial({
        color: '#ffedd5',
        emissive: new THREE.Color('#f97316'),
        emissiveIntensity: 0.9,
        roughness: 0.25,
      })
    );
    stripLed.position.set(midX, deckY, 0);
    gantry.add(beam, stripLed);
    gantry.position.copy(gPt);
    gantry.rotation.y = gYaw;
    freeze(gantry);
    group.add(gantry);
    colliders.push(
      {
        x: gx1,
        z: gz1,
        halfW: 0.8,
        halfD: 0.8,
        rotY: gYaw,
        height: Math.max(9.2, gPt.y - gr1.minY + 9.2),
        radius: 1.15,
        y: gr1.minY,
        label: 'Pilar Pórtico Zandvoort',
      },
      {
        x: gx2,
        z: gz2,
        halfW: 0.8,
        halfD: 0.8,
        rotY: gYaw,
        height: Math.max(9.2, gPt.y - gr2.minY + 9.2),
        radius: 1.15,
        y: gr2.minY,
        label: 'Pilar Pórtico Zandvoort',
      }
    );

    // 3. Coastal Beach Club Pavilion overlooking Scheivlak dune ridge (t = 0.422, side = -1)
    const pPt = curve.getPointAt(0.422);
    const pTan = curve.getTangentAt(0.422).normalize();
    const pRight = new THREE.Vector3().crossVectors(pTan, worldUp).normalize();
    const pRunoff = checker.getRunoffAt(0.422);
    const pDist = halfW + curbW + Math.max(pRunoff.left, 8) + 32;
    const px = pPt.x + pRight.x * -pDist;
    const pz = pPt.z + pRight.z * -pDist;
    if (checker.canPlace(px, pz, 14, 3.8)) {
      checker.registerFootprint(px, pz, 14);
      const pGround = terrainRange(px, pz, 8);
      const pDepth = Math.max(26, pGround.maxY - pGround.minY + 22);
      const pavilion = new THREE.Group();
      const baseDeck = new THREE.Mesh(
        new THREE.BoxGeometry(21, pDepth, 13),
        new THREE.MeshStandardMaterial({ color: '#78716c', roughness: 0.88 })
      );
      baseDeck.position.y = -pDepth * 0.5 + 1.4;
      const timberLounge = new THREE.Mesh(
        new THREE.BoxGeometry(19, 4.4, 11),
        new THREE.MeshStandardMaterial({ color: '#d6b48a', roughness: 0.72 })
      );
      timberLounge.position.y = 3.6;
      const dutchRoof = new THREE.Mesh(
        new THREE.BoxGeometry(22.5, 1.0, 14),
        new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.44 })
      );
      dutchRoof.position.y = 6.3;
      pavilion.add(baseDeck, timberLounge, dutchRoof);
      pavilion.position.set(px, pGround.minY, pz);
      pavilion.lookAt(pPt.x, pGround.minY, pPt.z);
      freeze(pavilion);
      group.add(pavilion);
      colliders.push({
        x: px,
        z: pz,
        halfW: 10.5,
        halfD: 6.8,
        rotY: Math.atan2(pPt.x - px, pPt.z - pz),
        height: 7.5,
        radius: 12.2,
        y: pGround.minY,
        label: 'Pavilhão Dunas Zandvoort',
      });
    }

    // 4. Sculpted Golden Sand Dune Mounds along outer coastal perimeter (strictly grounded & outside loop/water)
    const duneCount = 24;
    const duneInst = new THREE.InstancedMesh(
      new THREE.ConeGeometry(24, 22, 9),
      new THREE.MeshStandardMaterial({ color: '#a19075', roughness: 0.92 }),
      duneCount
    );
    let placedDunes = 0;
    for (let d = 0; d < 46 && placedDunes < duneCount; d++) {
      const dt = (d / 46) * 0.88 + 0.04;
      const pt = curve.getPointAt(dt);
      const tan = curve.getTangentAt(dt);
      const right = new THREE.Vector3().crossVectors(tan, worldUp).normalize();
      const side = d % 2 === 0 ? 1 : -1;
      const dx = pt.x + right.x * side * (halfW + curbW + 46 + (d % 3) * 10);
      const dz = pt.z + right.z * side * (halfW + curbW + 46 + (d % 3) * 10);
      if (isZandvoortNorthSeaWater(dx, dz)) continue;
      if (isPointInTrackLoop(dx, dz, checker.samplePoints)) continue;
      if (!checker.canPlace(dx, dz, 24, 5.0)) continue;
      checker.registerFootprint(dx, dz, 22);
      const duneScaleY = 0.65 + (d % 3) * 0.18;
      const duneGround = terrainRange(dx, dz, 16);
      dummy.position.set(dx, duneGround.minY + 3.0 * duneScaleY - 2.8, dz);
      dummy.rotation.set(0, d * 0.5, 0);
      dummy.scale.set(1.12, duneScaleY, 0.88);
      dummy.updateMatrix();
      duneInst.setMatrixAt(placedDunes++, dummy.matrix);
    }
    duneInst.count = placedDunes;
    duneInst.instanceMatrix.needsUpdate = true;
    duneInst.computeBoundingSphere();
    freeze(duneInst);
    markPerfCategory(duneInst, 'terrain');
    parentGroup.add(duneInst);
  } else if (themeId === 'imola') {
    // 1. Pórtico Tricolore de Imola spanning the Villeneuve approach (t = 0.235)
    const iPt = curve.getPointAt(0.235);
    const iTan = curve.getTangentAt(0.235).normalize();
    const iRight = new THREE.Vector3().crossVectors(iTan, worldUp).normalize();
    const iYaw = Math.atan2(iTan.x, iTan.z);
    const iRunoff = checker.getRunoffAt(0.235);
    const iLeftX = -(halfW + curbW + iRunoff.left + 1.85);
    const iRightX = halfW + curbW + iRunoff.right + 1.85;
    const gx1 = iPt.x + iRight.x * iLeftX;
    const gz1 = iPt.z + iRight.z * iLeftX;
    const gx2 = iPt.x + iRight.x * iRightX;
    const gz2 = iPt.z + iRight.z * iRightX;
    const gr1 = terrainRange(gx1, gz1, 2.0);
    const gr2 = terrainRange(gx2, gz2, 2.0);
    const arch = new THREE.Group();
    const gMat = new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.42 });
    const wMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.34 });
    const rMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.42 });
    const deckY = 8.4;
    [iLeftX, iRightX].forEach((offsetX, idx) => {
      const fMin = idx === 0 ? gr1.minY : gr2.minY;
      const topLocalY = deckY + 0.9;
      const bottomLocalY = fMin - iPt.y - 24;
      const pillarH = Math.max(12, topLocalY - bottomLocalY);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(1.45, pillarH, 1.55), idx === 0 ? gMat : rMat);
      leg.position.set(offsetX, bottomLocalY + pillarH * 0.5, 0);
      arch.add(leg);
    });
    const spanW = iRightX - iLeftX + 2.2;
    const midX = (iLeftX + iRightX) * 0.5;
    const thirdW = spanW / 3;
    const bandG = new THREE.Mesh(new THREE.BoxGeometry(thirdW, 1.9, 2.0), gMat);
    bandG.position.set(midX - thirdW, deckY, 0);
    const bandW = new THREE.Mesh(new THREE.BoxGeometry(thirdW, 1.9, 2.0), wMat);
    bandW.position.set(midX, deckY, 0);
    const bandR = new THREE.Mesh(new THREE.BoxGeometry(thirdW, 1.9, 2.0), rMat);
    bandR.position.set(midX + thirdW, deckY, 0);
    const stripLed = new THREE.Mesh(
      new THREE.BoxGeometry(spanW - 1.0, 0.34, 2.12),
      new THREE.MeshStandardMaterial({
        color: '#fef2f2',
        emissive: new THREE.Color('#ef4444'),
        emissiveIntensity: 0.85,
        roughness: 0.25,
      })
    );
    stripLed.position.set(midX, deckY + 0.52, 0);
    arch.add(bandG, bandW, bandR, stripLed);
    arch.position.copy(iPt);
    arch.rotation.y = iYaw;
    freeze(arch);
    group.add(arch);
    colliders.push(
      {
        x: gx1,
        z: gz1,
        halfW: 0.8,
        halfD: 0.8,
        rotY: iYaw,
        height: Math.max(9.2, iPt.y - gr1.minY + 9.2),
        radius: 1.15,
        y: gr1.minY,
        label: 'Pilar Pórtico Imola',
      },
      {
        x: gx2,
        z: gz2,
        halfW: 0.8,
        halfD: 0.8,
        rotY: iYaw,
        height: Math.max(9.2, iPt.y - gr2.minY + 9.2),
        radius: 1.15,
        y: gr2.minY,
        label: 'Pilar Pórtico Imola',
      }
    );

    // 2. Torre Enzo & Dino Ferrari / Parco delle Acque Minerali (t = 0.568, side = -1)
    const tPt = curve.getPointAt(0.568);
    const tTan = curve.getTangentAt(0.568).normalize();
    const tRight = new THREE.Vector3().crossVectors(tTan, worldUp).normalize();
    const tRunoff = checker.getRunoffAt(0.568);
    const tDist = halfW + curbW + Math.max(tRunoff.left, 8) + 34;
    const tx = tPt.x + tRight.x * -tDist;
    const tz = tPt.z + tRight.z * -tDist;
    if (checker.canPlace(tx, tz, 13, 4.0)) {
      checker.registerFootprint(tx, tz, 13);
      const tGround = terrainRange(tx, tz, 8);
      const tDepth = Math.max(26, tGround.maxY - tGround.minY + 24);
      const tower = new THREE.Group();
      const tBase = new THREE.Mesh(
        new THREE.BoxGeometry(11, tDepth, 11),
        new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.85 })
      );
      tBase.position.y = -tDepth * 0.5 + 1.4;
      const tShaft = new THREE.Mesh(
        new THREE.CylinderGeometry(3.4, 4.2, 22, 16),
        new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.45 })
      );
      tShaft.position.y = 12.0;
      const tCrimson = new THREE.Mesh(
        new THREE.CylinderGeometry(4.9, 4.9, 1.3, 18),
        new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.36, metalness: 0.2 })
      );
      tCrimson.position.y = 21.8;
      const tGlass = new THREE.Mesh(
        new THREE.CylinderGeometry(5.2, 4.8, 4.2, 18),
        new THREE.MeshStandardMaterial({
          color: '#0f172a',
          emissive: new THREE.Color('#38bdf8'),
          emissiveIntensity: 0.35,
          roughness: 0.16,
          metalness: 0.82,
        })
      );
      tGlass.position.y = 24.4;
      const tCap = new THREE.Mesh(
        new THREE.CylinderGeometry(3.8, 5.5, 1.4, 18),
        new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.4 })
      );
      tCap.position.y = 27.1;
      const tMast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.32, 7.5, 8),
        new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.85, roughness: 0.22 })
      );
      tMast.position.y = 31.2;
      tower.add(tBase, tShaft, tCrimson, tGlass, tCap, tMast);
      tower.position.set(tx, tGround.minY, tz);
      freeze(tower);
      group.add(tower);
      colliders.push({
        x: tx,
        z: tz,
        halfW: 5.5,
        halfD: 5.5,
        rotY: 0,
        height: 32,
        radius: 7.2,
        y: tGround.minY,
        label: 'Torre Acque Minerali Imola',
      });
    }

    // 3. Memorial Ayrton Senna inside Parco delle Acque Minerali near Tamburello (t = 0.142, side = -1)
    const mPt = curve.getPointAt(0.142);
    const mTan = curve.getTangentAt(0.142).normalize();
    const mRight = new THREE.Vector3().crossVectors(mTan, worldUp).normalize();
    const mRunoff = checker.getRunoffAt(0.142);
    const mDist = halfW + curbW + Math.max(mRunoff.left, 8) + 28;
    const mx = mPt.x + mRight.x * -mDist;
    const mz = mPt.z + mRight.z * -mDist;
    if (checker.canPlace(mx, mz, 11, 3.8)) {
      checker.registerFootprint(mx, mz, 11);
      const mGround = terrainRange(mx, mz, 6.5);
      const mDepth = Math.max(22, mGround.maxY - mGround.minY + 20);
      const memorial = new THREE.Group();
      const plinth = new THREE.Mesh(
        new THREE.BoxGeometry(12, mDepth, 8),
        new THREE.MeshStandardMaterial({ color: '#d6d3d1', roughness: 0.82 })
      );
      plinth.position.y = -mDepth * 0.5 + 2.2;
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(10.4, 4.4, 1.4),
        new THREE.MeshStandardMaterial({ color: '#e7e5e4', roughness: 0.65 })
      );
      wall.position.set(0, 4.4, -1.8);
      const goldPedestal = new THREE.Mesh(
        new THREE.CylinderGeometry(1.1, 1.4, 2.4, 14),
        new THREE.MeshStandardMaterial({ color: '#44403c', roughness: 0.52, metalness: 0.35 })
      );
      goldPedestal.position.set(0, 3.4, 1.0);
      const tributeBust = new THREE.Mesh(
        new THREE.SphereGeometry(0.95, 14, 12),
        new THREE.MeshStandardMaterial({
          color: '#facc15',
          emissive: new THREE.Color('#ca8a04'),
          emissiveIntensity: 0.45,
          metalness: 0.85,
          roughness: 0.22,
        })
      );
      tributeBust.position.set(0, 5.2, 1.0);
      const plaque = new THREE.Mesh(
        new THREE.BoxGeometry(6.8, 0.85, 0.25),
        new THREE.MeshStandardMaterial({
          color: '#fef08a',
          emissive: new THREE.Color('#16a34a'),
          emissiveIntensity: 0.55,
          roughness: 0.3,
        })
      );
      plaque.position.set(0, 4.8, -1.0);
      memorial.add(plinth, wall, goldPedestal, tributeBust, plaque);
      memorial.position.set(mx, mGround.minY, mz);
      memorial.lookAt(mPt.x, mGround.minY, mPt.z);
      freeze(memorial);
      group.add(memorial);
      colliders.push({
        x: mx,
        z: mz,
        halfW: 6.0,
        halfD: 4.0,
        rotY: Math.atan2(mPt.x - mx, mPt.z - mz),
        height: 6.8,
        radius: 6.8,
        y: mGround.minY,
        label: 'Memorial Tamburello Imola',
      });
    }

    // 4. Villa Parco delle Acque Minerali / Emilia-Romagna on hillside between Tosa & Piratella (t = 0.445, side = -1)
    const vPt = curve.getPointAt(0.445);
    const vTan = curve.getTangentAt(0.445).normalize();
    const vRight = new THREE.Vector3().crossVectors(vTan, worldUp).normalize();
    const vRunoff = checker.getRunoffAt(0.445);
    const vDist = halfW + curbW + Math.max(vRunoff.left, 8) + 34;
    const vx = vPt.x + vRight.x * -vDist;
    const vz = vPt.z + vRight.z * -vDist;
    if (checker.canPlace(vx, vz, 14, 3.8)) {
      checker.registerFootprint(vx, vz, 14);
      const vGround = terrainRange(vx, vz, 8);
      const vDepth = Math.max(26, vGround.maxY - vGround.minY + 24);
      const villa = new THREE.Group();
      const vBase = new THREE.Mesh(
        new THREE.BoxGeometry(21, vDepth, 13),
        new THREE.MeshStandardMaterial({ color: '#78716c', roughness: 0.88 })
      );
      vBase.position.y = -vDepth * 0.5 + 1.4;
      const vBody = new THREE.Mesh(
        new THREE.BoxGeometry(19, 4.8, 11),
        new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.72 })
      );
      vBody.position.y = 3.8;
      const vRoof = new THREE.Mesh(
        new THREE.ConeGeometry(13.5, 3.2, 4),
        new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.56 })
      );
      vRoof.rotation.y = Math.PI * 0.25;
      vRoof.scale.set(1.05, 1.0, 0.72);
      vRoof.position.y = 7.7;
      villa.add(vBase, vBody, vRoof);
      villa.position.set(vx, vGround.minY, vz);
      villa.lookAt(vPt.x, vGround.minY, vPt.z);
      freeze(villa);
      group.add(villa);
      colliders.push({
        x: vx,
        z: vz,
        halfW: 10.5,
        halfD: 6.5,
        rotY: Math.atan2(vPt.x - vx, vPt.z - vz),
        height: 9.2,
        radius: 12.2,
        y: vGround.minY,
        label: 'Villa Parco Imola',
      });
    }
  } else if (themeId === 'montreal') {
    // 1. Biosphère de Montréal Geodesic Dome overlooking Pont de la Concorde / T8-9 (t = 0.545, side = -1)
    const bPt = curve.getPointAt(0.545);
    const bTan = curve.getTangentAt(0.545).normalize();
    const bRight = new THREE.Vector3().crossVectors(bTan, worldUp).normalize();
    const bRunoff = checker.getRunoffAt(0.545);
    const bDist = halfW + curbW + Math.max(bRunoff.left, 8) + 46;
    const bx = bPt.x + bRight.x * -bDist;
    const bz = bPt.z + bRight.z * -bDist;
    if (checker.canPlace(bx, bz, 20, 4.0)) {
      checker.registerFootprint(bx, bz, 20);
      const domeGround = terrainRange(bx, bz, 15);
      const bDepth = Math.max(26, domeGround.maxY - domeGround.minY + 24);
      const domeGroup = new THREE.Group();
      const podium = new THREE.Mesh(
        new THREE.CylinderGeometry(17.5, 19.5, bDepth, 20),
        new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.85 })
      );
      podium.position.y = -bDepth * 0.5 + 1.8;
      const innerCore = new THREE.Mesh(
        new THREE.CylinderGeometry(10.5, 11.5, 12.0, 14),
        new THREE.MeshStandardMaterial({
          color: '#0f172a',
          emissive: new THREE.Color('#38bdf8'),
          emissiveIntensity: 0.35,
          roughness: 0.22,
          metalness: 0.72,
        })
      );
      innerCore.position.y = 7.5;
      const dome = new THREE.Mesh(
        new THREE.IcosahedronGeometry(17.5, 2),
        new THREE.MeshStandardMaterial({
          color: '#e2e8f0',
          wireframe: true,
          metalness: 0.76,
          roughness: 0.22,
        })
      );
      dome.position.y = 11.5;
      domeGroup.add(podium, innerCore, dome);
      domeGroup.position.set(bx, domeGround.minY, bz);
      freeze(domeGroup);
      group.add(domeGroup);
      colliders.push({
        x: bx,
        z: bz,
        halfW: 16,
        halfD: 16,
        rotY: 0,
        height: 29,
        radius: 18,
        y: domeGround.minY,
        label: 'Biosphère de Montréal',
      });
    }

    // 2. Pórtico Grand Prix du Canada spanning Droit du Casino straight (t = 0.785)
    const mPt = curve.getPointAt(0.785);
    const mTan = curve.getTangentAt(0.785).normalize();
    const mRight = new THREE.Vector3().crossVectors(mTan, worldUp).normalize();
    const mYaw = Math.atan2(mTan.x, mTan.z);
    const mRunoff = checker.getRunoffAt(0.785);
    const mLeftX = -(halfW + curbW + mRunoff.left + 1.85);
    const mRightX = halfW + curbW + mRunoff.right + 1.85;
    const gx1 = mPt.x + mRight.x * mLeftX;
    const gz1 = mPt.z + mRight.z * mLeftX;
    const gx2 = mPt.x + mRight.x * mRightX;
    const gz2 = mPt.z + mRight.z * mRightX;
    const gr1 = terrainRange(gx1, gz1, 2.0);
    const gr2 = terrainRange(gx2, gz2, 2.0);
    const mArch = new THREE.Group();
    const redMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.38 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.32 });
    const mDeckY = 8.4;
    [mLeftX, mRightX].forEach((offsetX, idx) => {
      const fMin = idx === 0 ? gr1.minY : gr2.minY;
      const topLocalY = mDeckY + 0.95;
      const bottomLocalY = fMin - mPt.y - 24;
      const pillarH = Math.max(12, topLocalY - bottomLocalY);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(1.45, pillarH, 1.55), redMat);
      leg.position.set(offsetX, bottomLocalY + pillarH * 0.5, 0);
      mArch.add(leg);
    });
    const mSpanW = mRightX - mLeftX + 2.2;
    const mMidX = (mLeftX + mRightX) * 0.5;
    const wingW = mSpanW * 0.25;
    const centerW = mSpanW * 0.5;
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(wingW, 1.9, 2.0), redMat);
    wingL.position.set(mMidX - centerW * 0.5 - wingW * 0.5, mDeckY, 0);
    const centerPanel = new THREE.Mesh(new THREE.BoxGeometry(centerW, 1.9, 2.0), whiteMat);
    centerPanel.position.set(mMidX, mDeckY, 0);
    const wingR = new THREE.Mesh(new THREE.BoxGeometry(wingW, 1.9, 2.0), redMat);
    wingR.position.set(mMidX + centerW * 0.5 + wingW * 0.5, mDeckY, 0);
    const mStripLed = new THREE.Mesh(
      new THREE.BoxGeometry(mSpanW - 1.2, 0.36, 2.12),
      new THREE.MeshStandardMaterial({
        color: '#fee2e2',
        emissive: new THREE.Color('#ef4444'),
        emissiveIntensity: 0.9,
        roughness: 0.24,
      })
    );
    mStripLed.position.set(mMidX, mDeckY + 0.55, 0);
    mArch.add(wingL, centerPanel, wingR, mStripLed);
    mArch.position.copy(mPt);
    mArch.rotation.y = mYaw;
    freeze(mArch);
    group.add(mArch);
    colliders.push(
      {
        x: gx1,
        z: gz1,
        halfW: 0.8,
        halfD: 0.8,
        rotY: mYaw,
        height: Math.max(9.2, mPt.y - gr1.minY + 9.2),
        radius: 1.15,
        y: gr1.minY,
        label: 'Pilar Pórtico Montreal',
      },
      {
        x: gx2,
        z: gz2,
        halfW: 0.8,
        halfD: 0.8,
        rotY: mYaw,
        height: Math.max(9.2, mPt.y - gr2.minY + 9.2),
        radius: 1.15,
        y: gr2.minY,
        label: 'Pilar Pórtico Montreal',
      }
    );

    // 3. Cassino de Montreal / Expo 67 Pavilion along Droit du Casino & Bassin Olympique (t = 0.845, side = -1)
    const cPt = curve.getPointAt(0.845);
    const cTan = curve.getTangentAt(0.845).normalize();
    const cRight = new THREE.Vector3().crossVectors(cTan, worldUp).normalize();
    const cRunoff = checker.getRunoffAt(0.845);
    const cDist = halfW + curbW + Math.max(cRunoff.left, 8) + 32;
    const cx = cPt.x + cRight.x * -cDist;
    const cz = cPt.z + cRight.z * -cDist;
    if (checker.canPlace(cx, cz, 16, 4.0)) {
      checker.registerFootprint(cx, cz, 16);
      const cGround = terrainRange(cx, cz, 10);
      const cDepth = Math.max(24, cGround.maxY - cGround.minY + 22);
      const casino = new THREE.Group();
      const cBase = new THREE.Mesh(
        new THREE.BoxGeometry(28, cDepth, 16),
        new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.86 })
      );
      cBase.position.y = -cDepth * 0.5 + 1.4;
      const cTier1 = new THREE.Mesh(
        new THREE.BoxGeometry(26, 6.2, 14),
        new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.5 })
      );
      cTier1.position.y = 4.5;
      const cGlassBand = new THREE.Mesh(
        new THREE.BoxGeometry(26.4, 3.6, 14.4),
        new THREE.MeshStandardMaterial({
          color: '#0f172a',
          emissive: new THREE.Color('#38bdf8'),
          emissiveIntensity: 0.35,
          roughness: 0.16,
          metalness: 0.8,
        })
      );
      cGlassBand.position.y = 9.4;
      const cCrown = new THREE.Mesh(
        new THREE.BoxGeometry(20, 3.4, 11),
        new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.42 })
      );
      cCrown.position.y = 12.9;
      casino.add(cBase, cTier1, cGlassBand, cCrown);
      casino.position.set(cx, cGround.minY, cz);
      casino.lookAt(cPt.x, cGround.minY, cPt.z);
      freeze(casino);
      group.add(casino);
      colliders.push({
        x: cx,
        z: cz,
        halfW: 14,
        halfD: 8,
        rotY: Math.atan2(cPt.x - cx, cPt.z - cz),
        height: 15,
        radius: 16,
        y: cGround.minY,
        label: 'Cassino de Montreal',
      });
    }

    // 4. Torre do Bassin Olympique on Pit Exit shoreline (t = 0.032, side = -1)
    const rPt = curve.getPointAt(0.032);
    const rTan = curve.getTangentAt(0.032).normalize();
    const rRight = new THREE.Vector3().crossVectors(rTan, worldUp).normalize();
    const rRunoff = checker.getRunoffAt(0.032);
    const rDist = halfW + curbW + Math.max(rRunoff.left, 8) + 46;
    const rx = rPt.x + rRight.x * -rDist;
    const rz = rPt.z + rRight.z * -rDist;
    if (checker.canPlace(rx, rz, 10, 3.8)) {
      checker.registerFootprint(rx, rz, 10);
      const rGround = terrainRange(rx, rz, 6);
      const rDepth = Math.max(24, rGround.maxY - rGround.minY + 22);
      const rTower = new THREE.Group();
      const rBase = new THREE.Mesh(
        new THREE.BoxGeometry(9.5, rDepth, 9.5),
        new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.85 })
      );
      rBase.position.y = -rDepth * 0.5 + 1.4;
      const rShaft = new THREE.Mesh(
        new THREE.BoxGeometry(5.2, 20, 5.2),
        new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.48 })
      );
      rShaft.position.y = 11.4;
      const rDeck = new THREE.Mesh(
        new THREE.BoxGeometry(9.8, 3.6, 8.2),
        new THREE.MeshStandardMaterial({
          color: '#0f172a',
          emissive: new THREE.Color('#38bdf8'),
          emissiveIntensity: 0.42,
          roughness: 0.16,
          metalness: 0.82,
        })
      );
      rDeck.position.y = 19.5;
      const rCap = new THREE.Mesh(
        new THREE.BoxGeometry(10.6, 1.0, 8.8),
        new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.36 })
      );
      rCap.position.y = 21.8;
      const rMast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.28, 7.0, 8),
        new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.85, roughness: 0.24 })
      );
      rMast.position.y = 25.5;
      rTower.add(rBase, rShaft, rDeck, rCap, rMast);
      rTower.position.set(rx, rGround.minY, rz);
      freeze(rTower);
      group.add(rTower);
      colliders.push({
        x: rx,
        z: rz,
        halfW: 5.0,
        halfD: 4.5,
        rotY: 0,
        height: 29,
        radius: 6.5,
        y: rGround.minY,
        label: 'Torre Bassin Olympique',
      });
    }

    // 5. Muro dos Campeões (Wall of Champions) Tribute Monument outside Turn 14 exit (t = 0.942, side = +1)
    const wPt = curve.getPointAt(0.942);
    const wTan = curve.getTangentAt(0.942).normalize();
    const wRight = new THREE.Vector3().crossVectors(wTan, worldUp).normalize();
    const wRunoff = checker.getRunoffAt(0.942);
    const wDist = halfW + curbW + Math.max(wRunoff.right, 6) + 14.5;
    const wxM = wPt.x + wRight.x * wDist;
    const wzM = wPt.z + wRight.z * wDist;
    if (checker.canPlace(wxM, wzM, 9.0, 3.2)) {
      checker.registerFootprint(wxM, wzM, 9.5);
      const wGround = terrainRange(wxM, wzM, 5.5);
      const wDepth = Math.max(22, wGround.maxY - wGround.minY + 20);
      const wWall = new THREE.Group();
      const wFooting = new THREE.Mesh(
        new THREE.BoxGeometry(16, wDepth, 3.2),
        new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.86 })
      );
      wFooting.position.y = -wDepth * 0.5 + 1.4;
      const wPanel = new THREE.Mesh(
        new THREE.BoxGeometry(15.2, 4.2, 1.4),
        new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.5 })
      );
      wPanel.position.y = 3.5;
      const wStripe = new THREE.Mesh(
        new THREE.BoxGeometry(15.3, 1.0, 1.5),
        new THREE.MeshStandardMaterial({
          color: '#dc2626',
          emissive: new THREE.Color('#b91c1c'),
          emissiveIntensity: 0.35,
          roughness: 0.36,
        })
      );
      wStripe.position.y = 4.9;
      const wQuebec = new THREE.Mesh(
        new THREE.BoxGeometry(9.5, 0.9, 1.55),
        new THREE.MeshStandardMaterial({
          color: '#1d4ed8',
          emissive: new THREE.Color('#3b82f6'),
          emissiveIntensity: 0.45,
          roughness: 0.3,
        })
      );
      wQuebec.position.y = 3.2;
      wWall.add(wFooting, wPanel, wStripe, wQuebec);
      wWall.position.set(wxM, wGround.minY, wzM);
      wWall.lookAt(wPt.x, wGround.minY, wPt.z);
      freeze(wWall);
      group.add(wWall);
      colliders.push({
        x: wxM,
        z: wzM,
        halfW: 7.6,
        halfD: 1.6,
        rotY: Math.atan2(wPt.x - wxM, wPt.z - wzM),
        height: 5.8,
        radius: 8.0,
        y: wGround.minY,
        label: 'Muro dos Campeões',
      });
    }
  } else if (themeId === 'nurburgring') {
    // 1. Castelo de Nürburg (Medieval Eifel Basalt Fortress) overlooking the back straight ridge (t = 0.720, side = -1)
    const kPt = curve.getPointAt(0.720);
    const kTan = curve.getTangentAt(0.720).normalize();
    const kRight = new THREE.Vector3().crossVectors(kTan, worldUp).normalize();
    const kRunoff = checker.getRunoffAt(0.720);
    const kDist = halfW + curbW + Math.max(kRunoff.left, 8) + 46;
    const kx = kPt.x + kRight.x * -kDist;
    const kz = kPt.z + kRight.z * -kDist;
    if (checker.canPlace(kx, kz, 18, 4.0)) {
      checker.registerFootprint(kx, kz, 18);
      const kGround = terrainRange(kx, kz, 12);
      const kDepth = Math.max(30, kGround.maxY - kGround.minY + 26);
      const castle = new THREE.Group();
      const stoneMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.88 });
      const darkStoneMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.84 });
      const slateMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.66, metalness: 0.14 });
      const torchMat = new THREE.MeshStandardMaterial({
        color: '#fef3c7',
        emissive: new THREE.Color('#f59e0b'),
        emissiveIntensity: 1.35,
        roughness: 0.25,
      });

      const plinth = new THREE.Mesh(new THREE.BoxGeometry(24, kDepth, 20), darkStoneMat);
      plinth.position.y = -kDepth * 0.5 + 1.8;
      const curtainWall = new THREE.Mesh(new THREE.BoxGeometry(22, 11.5, 18), stoneMat);
      curtainWall.position.y = 6.2;
      const keep = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.8, 28, 12), darkStoneMat);
      keep.position.y = 14.5;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(6.6, 7.2, 12), slateMat);
      roof.position.y = 31.8;
      castle.add(plinth, curtainWall, keep, roof);

      // 4 Corner Bastion Turrets + Capped Roofs + Warm Torch Windows
      [
        [-10.2, -8.2],
        [10.2, -8.2],
        [-10.2, 8.2],
        [10.2, 8.2],
      ].forEach(([tx, tz]) => {
        const bastion = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.7, 15.0, 10), stoneMat);
        bastion.position.set(tx, 7.8, tz);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(2.8, 3.6, 10), slateMat);
        cap.position.set(tx, 16.9, tz);
        castle.add(bastion, cap);
      });
      [-1.8, 1.8].forEach((wx) => {
        const win = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.2, 0.4), torchMat);
        win.position.set(wx, 21.5, 6.0);
        castle.add(win);
      });

      castle.position.set(kx, kGround.minY, kz);
      castle.lookAt(kPt.x, kGround.minY, kPt.z);
      freeze(castle);
      group.add(castle);
      colliders.push({
        x: kx,
        z: kz,
        halfW: 11,
        halfD: 9,
        rotY: Math.atan2(kPt.x - kx, kPt.z - kz),
        height: 35,
        radius: 14,
        y: kGround.minY,
        label: 'Castelo de Nürburg',
      });
    }

    // 2. Pórtico Nürburgring GP spanning Back Straight climb (t = 0.755)
    const nPt = curve.getPointAt(0.755);
    const nTan = curve.getTangentAt(0.755).normalize();
    const nRight = new THREE.Vector3().crossVectors(nTan, worldUp).normalize();
    const nYaw = Math.atan2(nTan.x, nTan.z);
    const nRunoff = checker.getRunoffAt(0.755);
    const nLeftX = -(halfW + curbW + nRunoff.left + 1.85);
    const nRightX = halfW + curbW + nRunoff.right + 1.85;
    const gx1 = nPt.x + nRight.x * nLeftX;
    const gz1 = nPt.z + nRight.z * nLeftX;
    const gx2 = nPt.x + nRight.x * nRightX;
    const gz2 = nPt.z + nRight.z * nRightX;
    const gr1 = terrainRange(gx1, gz1, 2.0);
    const gr2 = terrainRange(gx2, gz2, 2.0);
    const nBridge = new THREE.Group();
    const npMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.38 });
    const nSpanMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.34 });
    const nDarkMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45, metalness: 0.4 });
    const nDeckY = 8.4;
    [nLeftX, nRightX].forEach((offsetX, idx) => {
      const fMin = idx === 0 ? gr1.minY : gr2.minY;
      const topLocalY = nDeckY + 0.95;
      const bottomLocalY = fMin - nPt.y - 24;
      const pillarH = Math.max(12, topLocalY - bottomLocalY);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(1.4, pillarH, 1.5), npMat);
      leg.position.set(offsetX, bottomLocalY + pillarH * 0.5, 0);
      nBridge.add(leg);
    });
    const nSpanW = nRightX - nLeftX + 2.2;
    const nMidX = (nLeftX + nRightX) * 0.5;
    const nbTop = new THREE.Mesh(new THREE.BoxGeometry(nSpanW, 1.9, 2.2), nSpanMat);
    nbTop.position.set(nMidX, nDeckY, 0);
    const nbTrim = new THREE.Mesh(new THREE.BoxGeometry(nSpanW + 0.3, 0.45, 2.3), nDarkMat);
    nbTrim.position.set(nMidX, nDeckY - 0.85, 0);
    const nbLed = new THREE.Mesh(
      new THREE.BoxGeometry(nSpanW - 1.6, 0.42, 2.32),
      new THREE.MeshStandardMaterial({
        color: '#fef08a',
        emissive: new THREE.Color('#f59e0b'),
        emissiveIntensity: 0.95,
        roughness: 0.22,
      })
    );
    nbLed.position.set(nMidX, nDeckY + 0.45, 0);
    nBridge.add(nbTop, nbTrim, nbLed);
    nBridge.position.copy(nPt);
    nBridge.rotation.y = nYaw;
    freeze(nBridge);
    group.add(nBridge);
    colliders.push(
      {
        x: gx1,
        z: gz1,
        halfW: 0.78,
        halfD: 0.78,
        rotY: nYaw,
        height: Math.max(9.2, nPt.y - gr1.minY + 9.2),
        radius: 1.15,
        y: gr1.minY,
        label: 'Pilar Pórtico Nürburgring',
      },
      {
        x: gx2,
        z: gz2,
        halfW: 0.78,
        halfD: 0.78,
        rotY: nYaw,
        height: Math.max(9.2, nPt.y - gr2.minY + 9.2),
        radius: 1.15,
        y: gr2.minY,
        label: 'Pilar Pórtico Nürburgring',
      }
    );

    // 3. Complexo ring°werk & Torre Eifel behind Start/Finish Paddock (t = 0.032, side = -1)
    const rPt = curve.getPointAt(0.032);
    const rTan = curve.getTangentAt(0.032).normalize();
    const rRight = new THREE.Vector3().crossVectors(rTan, worldUp).normalize();
    const rRunoff = checker.getRunoffAt(0.032);
    const rDist = halfW + curbW + Math.max(rRunoff.left, 8) + 38;
    const rx = rPt.x + rRight.x * -rDist;
    const rz = rPt.z + rRight.z * -rDist;
    if (checker.canPlace(rx, rz, 16, 4.0)) {
      checker.registerFootprint(rx, rz, 16);
      const rGround = terrainRange(rx, rz, 10);
      const rDepth = Math.max(26, rGround.maxY - rGround.minY + 24);
      const ringWerk = new THREE.Group();
      const rwFooting = new THREE.Mesh(
        new THREE.BoxGeometry(30, rDepth, 16),
        new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.86 })
      );
      rwFooting.position.y = -rDepth * 0.5 + 1.5;
      const rwHall = new THREE.Mesh(
        new THREE.BoxGeometry(28, 7.6, 14),
        new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.42, metalness: 0.35 })
      );
      rwHall.position.y = 5.2;
      const rwGlass = new THREE.Mesh(
        new THREE.BoxGeometry(28.4, 3.2, 14.4),
        new THREE.MeshStandardMaterial({
          color: '#0f172a',
          emissive: new THREE.Color('#38bdf8'),
          emissiveIntensity: 0.32,
          roughness: 0.16,
          metalness: 0.82,
        })
      );
      rwGlass.position.y = 6.0;
      const rwRedBand = new THREE.Mesh(
        new THREE.BoxGeometry(28.6, 0.9, 14.6),
        new THREE.MeshStandardMaterial({
          color: '#dc2626',
          emissive: new THREE.Color('#b91c1c'),
          emissiveIntensity: 0.5,
          roughness: 0.3,
        })
      );
      rwRedBand.position.y = 9.0;
      const rwTower = new THREE.Mesh(
        new THREE.BoxGeometry(5.5, 22, 5.5),
        new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.35, metalness: 0.55 })
      );
      rwTower.position.set(10.5, 12.5, 0);
      const rwMast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.28, 7.5, 8),
        new THREE.MeshStandardMaterial({ color: '#f8fafc', metalness: 0.8, roughness: 0.24 })
      );
      rwMast.position.set(10.5, 27.0, 0);
      ringWerk.add(rwFooting, rwHall, rwGlass, rwRedBand, rwTower, rwMast);
      ringWerk.position.set(rx, rGround.minY, rz);
      ringWerk.lookAt(rPt.x, rGround.minY, rPt.z);
      freeze(ringWerk);
      group.add(ringWerk);
      colliders.push({
        x: rx,
        z: rz,
        halfW: 15,
        halfD: 8,
        rotY: Math.atan2(rPt.x - rx, rPt.z - rz),
        height: 30,
        radius: 17,
        y: rGround.minY,
        label: 'Complexo ring°werk',
      });
    }

    // 4. Pavilhão Dunlop overlooking Dunlop-Kehre valley descent (t = 0.375, side = -1)
    const dPt = curve.getPointAt(0.375);
    const dTan = curve.getTangentAt(0.375).normalize();
    const dRight = new THREE.Vector3().crossVectors(dTan, worldUp).normalize();
    const dRunoff = checker.getRunoffAt(0.375);
    const dDist = halfW + curbW + Math.max(dRunoff.left, 8) + 28;
    const dx = dPt.x + dRight.x * -dDist;
    const dz = dPt.z + dRight.z * -dDist;
    if (checker.canPlace(dx, dz, 14, 3.8)) {
      checker.registerFootprint(dx, dz, 14);
      const dGround = terrainRange(dx, dz, 8);
      const dDepth = Math.max(24, dGround.maxY - dGround.minY + 22);
      const dunlopPav = new THREE.Group();
      const dBase = new THREE.Mesh(
        new THREE.BoxGeometry(20, dDepth, 12),
        new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.86 })
      );
      dBase.position.y = -dDepth * 0.5 + 1.4;
      const dBody = new THREE.Mesh(
        new THREE.BoxGeometry(18.5, 5.8, 10.5),
        new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.46 })
      );
      dBody.position.y = 4.2;
      const dRoof = new THREE.Mesh(
        new THREE.BoxGeometry(21, 0.9, 12.5),
        new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.36 })
      );
      dRoof.position.y = 7.4;
      const dWin = new THREE.Mesh(
        new THREE.BoxGeometry(16, 2.4, 10.8),
        new THREE.MeshStandardMaterial({
          color: '#0f172a',
          emissive: new THREE.Color('#fbbf24'),
          emissiveIntensity: 0.38,
          roughness: 0.18,
          metalness: 0.78,
        })
      );
      dWin.position.y = 4.6;
      dunlopPav.add(dBase, dBody, dRoof, dWin);
      dunlopPav.position.set(dx, dGround.minY, dz);
      dunlopPav.lookAt(dPt.x, dGround.minY, dPt.z);
      freeze(dunlopPav);
      group.add(dunlopPav);
      colliders.push({
        x: dx,
        z: dz,
        halfW: 10,
        halfD: 6,
        rotY: Math.atan2(dPt.x - dx, dPt.z - dz),
        height: 8.5,
        radius: 12,
        y: dGround.minY,
        label: 'Pavilhão Dunlop',
      });
    }
  } else if (themeId === 'yas_marina') {
    // 1. Iconic Yas Marina Shams Sun Tower & VIP Paddock Lounge behind Main Straight Paddock (t = 0.992)
    const sPt = curve.getPointAt(0.992);
    const sTan = curve.getTangentAt(0.992).normalize();
    const sRight = new THREE.Vector3().crossVectors(sTan, worldUp).normalize();
    const sx = sPt.x + sRight.x * -(halfW + 48);
    const sz = sPt.z + sRight.z * -(halfW + 48);
    if (checker.canPlace(sx, sz, 16, 4.0)) {
      checker.registerFootprint(sx, sz, 16);
      const sGround = terrainRange(sx, sz, 10);
      const shamsGroup = new THREE.Group();
      const baseMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.65 });
      const glassMat = new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.14, metalness: 0.85, emissive: new THREE.Color('#0369a1'), emissiveIntensity: 0.35 });
      const ledMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });

      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9.8, 36.0, 16), baseMat);
      plinth.position.y = -17.5;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 6.2, 34.0, 16), glassMat);
      shaft.position.y = 17.0;
      const crownRing = new THREE.Mesh(new THREE.TorusGeometry(8.4, 0.95, 10, 28), ledMat);
      crownRing.position.set(0, 34.5, 0);
      crownRing.rotation.x = 0.25;
      const skyDeck = new THREE.Mesh(new THREE.CylinderGeometry(9.2, 6.4, 3.4, 18), baseMat);
      skyDeck.position.y = 33.8;
      shamsGroup.add(plinth, shaft, skyDeck, crownRing);

      const sRotY = Math.atan2(-(sPt.z - sz), sPt.x - sx);
      shamsGroup.position.set(sx, sGround.maxY, sz);
      shamsGroup.rotation.y = sRotY;
      freeze(shamsGroup);
      group.add(shamsGroup);
      colliders.push({
        x: sx,
        z: sz,
        halfW: 7.5,
        halfD: 7.5,
        rotY: sRotY,
        height: 36.0,
        radius: 9.5,
        y: sGround.minY,
        isCircle: true,
        label: 'Torre Shams Yas',
      });
    }

    // 2. Yas Marina Yacht Club & Harbour Pavilion overlooking Marina Harbour (t = 0.745, side = +1)
    const yPt = curve.getPointAt(0.745);
    const yTan = curve.getTangentAt(0.745).normalize();
    const yRight = new THREE.Vector3().crossVectors(yTan, worldUp).normalize();
    const yRunoff = checker.getRunoffAt(0.745);
    const yOff = halfW + curbW + Math.max(yRunoff.right, 10) + 32;
    const yx = yPt.x + yRight.x * yOff;
    const yz = yPt.z + yRight.z * yOff;
    if (checker.canPlace(yx, yz, 15, 4.0)) {
      checker.registerFootprint(yx, yz, 15);
      const yGround = terrainRange(yx, yz, 10);
      const clubGroup = new THREE.Group();
      const stoneMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.45 });
      const glassMat = new THREE.MeshStandardMaterial({ color: '#1e3a5f', roughness: 0.16, metalness: 0.8 });
      const neonMat = new THREE.MeshBasicMaterial({ color: '#22d3ee' });

      const plinth = new THREE.Mesh(new THREE.BoxGeometry(14.0, 36.0, 26.0), stoneMat);
      plinth.position.y = -17.5;
      const hall = new THREE.Mesh(new THREE.BoxGeometry(11.6, 8.2, 23.0), glassMat);
      hall.position.y = 4.1;
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(16.0, 0.9, 27.0), stoneMat);
      canopy.position.y = 8.6;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(16.3, 0.45, 27.3), neonMat);
      trim.position.y = 8.2;
      clubGroup.add(plinth, hall, canopy, trim);

      const yRotY = Math.atan2(-(yPt.z - yz), yPt.x - yx);
      clubGroup.position.set(yx, yGround.maxY, yz);
      clubGroup.rotation.y = yRotY;
      freeze(clubGroup);
      group.add(clubGroup);
      colliders.push({
        x: yx,
        z: yz,
        halfW: 6.5,
        halfD: 12.5,
        rotY: yRotY,
        height: 9.2,
        radius: 14.0,
        y: yGround.minY,
        label: 'Yacht Club Yas Marina',
      });
    }
  }

  return { colliders, updateAnimatedLandmarks };
}

/**
 * Marina Bay Singapore 1:1 signature landmarks anchored cleanly on the terrain:
 * Singapore Flyer, Marina Bay Sands (3 towers + cantilevered SkyPark), ArtScience Museum,
 * Helix Bridge, Esplanade "Durian" domes & The Float waterfront stadium.
 */
export function buildMarinaBaySignature(
  group: THREE.Group,
  curve: THREE.CatmullRomCurve3,
  halfW: number,
  checker: TrackClearanceChecker,
  terrainMesh?: THREE.Mesh
): {
  colliders: BuildingCollider[];
  updateAnimatedLandmarks?: (timeSec: number) => void;
} {
  const colliders: BuildingCollider[] = [];
  const freeze = (o: THREE.Object3D) => {
    o.updateMatrix();
    o.matrixAutoUpdate = false;
  };
  const getGround = (gx: number, gz: number, rad: number) =>
    sampleTerrainMeshFootprintRange(
      terrainMesh,
      'marina_bay',
      gx,
      gz,
      rad,
      checker.samplePoints,
      halfW,
      1.6,
      checker.sampleBinormals,
      checker.pitLaneOffset,
      checker.sampleRunoffLeft,
      checker.sampleRunoffRight
    );

  // 1. Marina Bay Sands — 3 iconic splayed skyscrapers + cantilevered SkyPark Infinity Pool across the bay
  const mx = -1024.4;
  const mz = -545.8;
  const mbsGround = getGround(mx, mz, 36);
  const mbs = new THREE.Group();
  const mbsFacadeTex = createModernFacadeTexture('#0f172a', '#1e3a5f', '#38bdf8', true);
  const towerMat = new THREE.MeshStandardMaterial({
    map: mbsFacadeTex,
    emissiveMap: mbsFacadeTex,
    emissive: new THREE.Color('#38bdf8'),
    emissiveIntensity: 0.34,
    metalness: 0.65,
    roughness: 0.22,
  });
  const skyDeckMat = new THREE.MeshStandardMaterial({
    color: '#e2e8f0',
    emissive: new THREE.Color('#0284c7'),
    emissiveIntensity: 0.32,
    metalness: 0.35,
    roughness: 0.28,
  });
  const poolMat = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    emissive: new THREE.Color('#0ea5e9'),
    emissiveIntensity: 0.85,
    roughness: 0.14,
    metalness: 0.25,
  });
  const concretePodiumMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.82 });
  const mbsDepth = Math.max(24, mbsGround.maxY - mbsGround.minY + 20);
  const mbsPodium = new THREE.Mesh(new THREE.BoxGeometry(84, mbsDepth + 8, 28), concretePodiumMat);
  mbsPodium.position.set(0, -mbsDepth * 0.5 + 4, 0);
  mbs.add(mbsPodium);

  [-28, 0, 28].forEach((tx) => {
    const t = new THREE.Mesh(new THREE.BoxGeometry(15, 92, 20), towerMat);
    t.position.set(tx, 50, 0);
    mbs.add(t);
    const spine = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 92.4, 20.4),
      new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: new THREE.Color('#06b6d4'),
        emissiveIntensity: 0.68,
        roughness: 0.25,
      })
    );
    spine.position.set(tx, 50, 0);
    mbs.add(spine);
  });

  const skypark = new THREE.Mesh(new THREE.BoxGeometry(106, 5.2, 23), skyDeckMat);
  skypark.position.set(4, 97.5, 0);
  const skyparkProw = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 11.5, 24, 12), skyDeckMat);
  skyparkProw.rotation.z = -Math.PI / 2;
  skyparkProw.position.set(66, 97.5, 0);
  const infPool = new THREE.Mesh(new THREE.BoxGeometry(82, 0.8, 12), poolMat);
  infPool.position.set(4, 100.3, 3.2);
  mbs.add(skypark, skyparkProw, infPool);

  mbs.position.set(mx, mbsGround.maxY, mz);
  mbs.lookAt(-350, mbsGround.maxY, -700);
  freeze(mbs);
  markPerfCategory(mbs, 'buildings');
  group.add(mbs);

  // 2. ArtScience Museum — Sculpted white lotus petals on the Bayfront shorefront
  const ax = -775.0;
  const az = -560.0;
  const artGround = getGround(ax, az, 22);
  const artDepth = Math.max(20, artGround.maxY - artGround.minY + 18);
  const artGroup = new THREE.Group();
  const artBase = new THREE.Mesh(
    new THREE.CylinderGeometry(22, 24, artDepth + 2.5, 20),
    new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.78 })
  );
  artBase.position.y = -artDepth * 0.5 + 1.2;
  artGroup.add(artBase);
  const artPond = new THREE.Mesh(
    new THREE.CylinderGeometry(19.5, 19.5, 0.4, 24),
    poolMat
  );
  artPond.position.y = 2.55;
  artGroup.add(artPond);
  const petalMat = new THREE.MeshStandardMaterial({
    color: '#f8fafc',
    emissive: new THREE.Color('#bae6fd'),
    emissiveIntensity: 0.24,
    roughness: 0.28,
    metalness: 0.12,
  });
  for (let p = 0; p < 10; p++) {
    const pAng = (p / 10) * Math.PI * 2;
    const pLen = p % 2 === 0 ? 18.5 : 14.5;
    const petalPivot = new THREE.Group();
    petalPivot.rotation.y = pAng;
    const petal = new THREE.Mesh(new THREE.BoxGeometry(5.8, pLen, 2.2), petalMat);
    petal.position.set(0, 2.6 + pLen * 0.46, 6.2);
    petal.rotation.x = 0.44;
    petalPivot.add(petal);
    artGroup.add(petalPivot);
  }
  artGroup.position.set(ax, artGround.maxY, az);
  freeze(artGroup);
  markPerfCategory(artGroup, 'buildings');
  group.add(artGroup);

  // 3. Helix Bridge — Illuminated double-helix pedestrian span across Marina Channel
  const hx = -558.0;
  const hz = -427.0;
  const helixGround = getGround(hx, hz, 34);
  const helixGroup = new THREE.Group();
  const deckMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.52, metalness: 0.35 });
  const deckY = 3.6;
  const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(92, 1.4, 7.6), deckMat);
  bridgeDeck.position.y = deckY;
  helixGroup.add(bridgeDeck);
  const pierDepth = Math.max(20, deckY - helixGround.minY + 14);
  [-38, 0, 38].forEach((px) => {
    const pier = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.2, pierDepth, 10), concretePodiumMat);
    pier.position.set(px, deckY - pierDepth * 0.5, 0);
    helixGroup.add(pier);
  });
  const helixSteelMat = new THREE.MeshStandardMaterial({
    color: '#e0f2fe',
    emissive: new THREE.Color('#06b6d4'),
    emissiveIntensity: 0.65,
    metalness: 0.65,
    roughness: 0.25,
  });
  const helixMagentaMat = new THREE.MeshStandardMaterial({
    color: '#f5d0fe',
    emissive: new THREE.Color('#c026d3'),
    emissiveIntensity: 0.55,
    metalness: 0.5,
    roughness: 0.28,
  });
  for (let r = -3; r <= 3; r++) {
    const rib = new THREE.Mesh(
      new THREE.TorusGeometry(6.2, 0.36, 8, 20, Math.PI * 1.15),
      r % 2 === 0 ? helixSteelMat : helixMagentaMat
    );
    rib.position.set(r * 11.5, deckY + 1.2, 0);
    rib.rotation.y = Math.PI * 0.5;
    rib.rotation.z = -0.25 + (r % 2) * 0.25;
    helixGroup.add(rib);
  }
  helixGroup.position.set(hx, 0, hz);
  helixGroup.lookAt(ax, 0, az);
  helixGroup.rotateY(Math.PI * 0.5);
  freeze(helixGroup);
  markPerfCategory(helixGroup, 'buildings');
  group.add(helixGroup);

  // 4. The Float @ Marina Bay Waterfront Stadium & floating event platform
  const flx = -430.0;
  const flz = -634.0;
  if (checker.canPlace(flx, flz, 24, 6.0)) {
    checker.registerFootprint(flx, flz, 24);
    const flGround = getGround(flx, flz, 22);
    const flDepth = Math.max(20, flGround.maxY - flGround.minY + 18);
    const floatGroup = new THREE.Group();
    const flBase = new THREE.Mesh(new THREE.BoxGeometry(52, flDepth, 22), concretePodiumMat);
    flBase.position.y = -flDepth * 0.5;
    floatGroup.add(flBase);
    const tierColors = ['#ef4444', '#eab308', '#38bdf8', '#22c55e'];
    tierColors.forEach((col, ti) => {
      const tier = new THREE.Mesh(
        new THREE.BoxGeometry(50, 2.2, 4.4),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.55 })
      );
      tier.position.set(0, 1.2 + ti * 1.9, 6.5 - ti * 4.2);
      floatGroup.add(tier);
    });
    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(52, 0.9, 14),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.32, metalness: 0.4 })
    );
    canopy.position.set(0, 11.4, -2.2);
    canopy.rotation.x = 0.18;
    floatGroup.add(canopy);
    [-22, 22].forEach((lx) => {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.65, 22, 8), concretePodiumMat);
      mast.position.set(lx, 11, -8.5);
      const lamp = new THREE.Mesh(
        new THREE.BoxGeometry(4.2, 1.5, 0.8),
        new THREE.MeshStandardMaterial({
          color: '#fef9c3',
          emissive: new THREE.Color('#fef08a'),
          emissiveIntensity: 0.95,
        })
      );
      lamp.position.set(lx, 22.2, -8.2);
      floatGroup.add(mast, lamp);
    });
    // Protruding waterfront barge deck overlooking the bay + deep harbor pilings
    const barge = new THREE.Mesh(
      new THREE.BoxGeometry(42, 3.2, 20),
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.65 })
    );
    barge.position.set(0, -1.2, 24);
    floatGroup.add(barge);
    [-16, 16].forEach((bx) => {
      [16, 32].forEach((bz) => {
        const piling = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 18, 8), concretePodiumMat);
        piling.position.set(bx, -9.5, bz);
        floatGroup.add(piling);
      });
    });

    floatGroup.position.set(flx, flGround.maxY, flz);
    floatGroup.lookAt(-760, flGround.maxY, -855);
    freeze(floatGroup);
    markPerfCategory(floatGroup, 'buildings');
    group.add(floatGroup);
    colliders.push({
      x: flx,
      z: flz,
      halfW: 26,
      halfD: 12,
      rotY: floatGroup.rotation.y,
      height: 12.5,
      radius: 28,
      y: flGround.minY,
      label: 'Arquibancada The Float',
    });
  }

  // 5. Esplanade – Theatres on the Bay ("Durian" twin spiky geodesic domes)
  const ex = -263.7;
  const ez = -948.6;
  if (checker.canPlace(ex, ez, 24, 5.0)) {
    checker.registerFootprint(ex, ez, 24);
    const espGround = getGround(ex, ez, 22);
    const espDepth = Math.max(20, espGround.maxY - espGround.minY + 18);
    const espGroup = new THREE.Group();
    const espPlinth = new THREE.Mesh(new THREE.BoxGeometry(48, espDepth + 2.5, 24), concretePodiumMat);
    espPlinth.position.y = -espDepth * 0.5 + 1.0;
    espGroup.add(espPlinth);
    const shellMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      emissive: new THREE.Color('#f59e0b'),
      emissiveIntensity: 0.14,
      metalness: 0.65,
      roughness: 0.28,
      flatShading: true,
    });
    const foyerMat = new THREE.MeshStandardMaterial({
      color: '#fde68a',
      emissive: new THREE.Color('#f59e0b'),
      emissiveIntensity: 0.55,
      roughness: 0.22,
    });
    [-11.5, 11.5].forEach((dx) => {
      const dome = new THREE.Mesh(new THREE.IcosahedronGeometry(11.8, 1), shellMat);
      dome.scale.set(1.12, 0.78, 0.92);
      dome.position.set(dx, 3.8, 0);
      const baseGlow = new THREE.Mesh(new THREE.CylinderGeometry(10.8, 11.4, 2.2, 16), foyerMat);
      baseGlow.position.set(dx, 2.4, 0);
      espGroup.add(dome, baseGlow);
    });
    espGroup.position.set(ex, espGround.maxY, ez);
    espGroup.lookAt(-760, espGround.maxY, -855);
    freeze(espGroup);
    markPerfCategory(espGroup, 'buildings');
    group.add(espGroup);
    colliders.push({
      x: ex,
      z: ez,
      halfW: 24,
      halfD: 12,
      rotY: espGroup.rotation.y,
      height: 13.0,
      radius: 26,
      y: espGround.minY,
      label: 'Esplanade Theatres',
    });
  }

  // 6. Singapore Flyer — Giant illuminated observation wheel inside Turn 18-19 loop
  const fx = -404.5;
  const fz = -148.7;
  let updateAnimatedLandmarks: ((timeSec: number) => void) | undefined;
  if (checker.canPlace(fx, fz, 22, 5.0)) {
    checker.registerFootprint(fx, fz, 22);
    const flyerGround = getGround(fx, fz, 18);
    const flyerDepth = Math.max(20, flyerGround.maxY - flyerGround.minY + 18);
    const flyer = new THREE.Group();
    flyer.position.set(fx, flyerGround.maxY, fz);
    flyer.lookAt(-260, flyerGround.maxY, -460);

    const flyerPlinth = new THREE.Mesh(new THREE.BoxGeometry(34, flyerDepth + 3.5, 18), concretePodiumMat);
    flyerPlinth.position.set(0, -flyerDepth * 0.5 + 1.5, 0);
    flyer.add(flyerPlinth);

    const terminalDeck = new THREE.Mesh(
      new THREE.BoxGeometry(36, 1.2, 20),
      new THREE.MeshStandardMaterial({
        color: '#334155',
        emissive: new THREE.Color('#0284c7'),
        emissiveIntensity: 0.25,
        roughness: 0.4,
      })
    );
    terminalDeck.position.set(0, 3.4, 0);
    flyer.add(terminalDeck);

    const steelMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.72, roughness: 0.24 });
    [-1, 1].forEach((s) => {
      [-3.5, 3.5].forEach((lz) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.9, 44, 8), steelMat);
        leg.position.set(s * 9.5, 22, lz);
        leg.rotation.z = s * 0.22;
        flyer.add(leg);
      });
    });

    const wheelPivot = new THREE.Group();
    wheelPivot.position.set(0, 39, 0);
    const ringMat = new THREE.MeshStandardMaterial({
      color: '#bae6fd',
      emissive: new THREE.Color('#06b6d4'),
      emissiveIntensity: 0.72,
      roughness: 0.25,
      metalness: 0.45,
    });
    [-1.4, 1.4].forEach((rz) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(28, 0.65, 8, 40), ringMat);
      ring.position.z = rz;
      wheelPivot.add(ring);
    });
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(19, 0.35, 6, 32), steelMat);
    wheelPivot.add(innerRing);
    for (let sp = 0; sp < 14; sp++) {
      const sang = (sp / 14) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 56, 6), steelMat);
      spoke.rotation.z = sang;
      wheelPivot.add(spoke);
    }
    const goldPodMat = new THREE.MeshStandardMaterial({
      color: '#fef08a',
      emissive: new THREE.Color('#f59e0b'),
      emissiveIntensity: 0.85,
      roughness: 0.22,
    });
    const cyanPodMat = new THREE.MeshStandardMaterial({
      color: '#bae6fd',
      emissive: new THREE.Color('#38bdf8'),
      emissiveIntensity: 0.85,
      roughness: 0.22,
    });
    const capGeo = new THREE.CylinderGeometry(1.15, 1.15, 3.0, 10);
    capGeo.rotateX(Math.PI * 0.5);
    for (let g = 0; g < 28; g++) {
      const ang = (g / 28) * Math.PI * 2;
      const cap = new THREE.Mesh(capGeo, g % 2 === 0 ? goldPodMat : cyanPodMat);
      cap.position.set(Math.cos(ang) * 28, Math.sin(ang) * 28, 0);
      wheelPivot.add(cap);
    }
    flyer.add(wheelPivot);
    markPerfCategory(flyer, 'buildings');
    group.add(flyer);

    colliders.push({
      x: fx,
      z: fz,
      halfW: 17,
      halfD: 9,
      rotY: flyer.rotation.y,
      height: 16,
      radius: 19,
      y: flyerGround.minY,
      label: 'Singapore Flyer',
    });

    updateAnimatedLandmarks = (timeSec: number) => {
      wheelPivot.rotation.z = timeSec * 0.09;
    };
  }

  return { colliders, updateAnimatedLandmarks };
}

export interface AtmosphericSkyRig {
  mesh: THREE.Mesh;
  isNight: boolean;
  sunDir: THREE.Vector3;
  zenithColor: THREE.Color;
  midColor: THREE.Color;
  horizonColor: THREE.Color;
  groundColor: THREE.Color;
  sunColor: THREE.Color;
  fogColor: THREE.Color;
  fogDensity: number;
  sunIntensity: number;
  hemiIntensity: number;
  update: (timeSec: number, camPos: THREE.Vector3) => void;
  dispose: () => void;
}

/**
 * Procedural atmospheric sky dome with Rayleigh/horizon gradient, solar disc + Mie halo,
 * drifting layered FBM clouds, and night starfield + city light glow for night circuits.
 */
export function createAtmosphericSkyDome(
  themeId: string,
  weather: TrackTheme['weather']
): AtmosphericSkyRig {
  const isNight = weather === 'night';
  const isSunset = weather === 'sunset';
  const isRain = weather === 'rain';
  const isFog = weather === 'fog';
  const isMonacoSun = weather === 'monaco_sun';

  let zenithColor = new THREE.Color('#3466a1');
  let midColor = new THREE.Color('#6ba1d1');
  let horizonColor = new THREE.Color('#d2e0ed');
  let groundColor = new THREE.Color('#33482f');
  let sunColor = new THREE.Color('#faf6ed');
  let fogColor = new THREE.Color('#c5d4e2');
  let fogDensity = 0.00088;
  let sunIntensity = 1.44;
  let hemiIntensity = 0.86;
  let sunDir = new THREE.Vector3(0.55, 0.62, 0.35).normalize();
  let cloudTint = new THREE.Color('#f4f6f9');
  let cloudOpacity = 0.56;
  let starAmount = 0.0;

  if (isNight) {
    zenithColor = new THREE.Color('#090d14');
    midColor = new THREE.Color('#141e2e');
    horizonColor = new THREE.Color('#242d3a');
    groundColor = new THREE.Color('#0c1016');
    sunColor = new THREE.Color('#c4cbd4');
    fogColor = new THREE.Color('#141a24');
    fogDensity = 0.00125;
    sunIntensity = 1.06;
    hemiIntensity = 0.68;
    sunDir = new THREE.Vector3(-0.35, 0.45, 0.72).normalize();
    cloudTint = new THREE.Color('#394352');
    cloudOpacity = 0.34;
    starAmount = 1.0;
  } else if (isRain) {
    zenithColor = new THREE.Color('#2c3440');
    midColor = new THREE.Color('#4e5866');
    horizonColor = new THREE.Color('#6f7885');
    groundColor = new THREE.Color('#222830');
    sunColor = new THREE.Color('#c7cdd4');
    fogColor = new THREE.Color('#626b75');
    fogDensity = 0.0022;
    sunIntensity = 0.92;
    hemiIntensity = 0.76;
    sunDir = new THREE.Vector3(0.4, 0.5, 0.3).normalize();
    cloudTint = new THREE.Color('#68727d');
    cloudOpacity = 0.78;
  } else if (isFog) {
    zenithColor = new THREE.Color('#6d7682');
    midColor = new THREE.Color('#969ea8');
    horizonColor = new THREE.Color('#c2c7ce');
    groundColor = new THREE.Color('#3a424d');
    sunColor = new THREE.Color('#e6e9ed');
    fogColor = new THREE.Color('#b4bac2');
    fogDensity = 0.0046;
    sunIntensity = 0.94;
    hemiIntensity = 0.82;
    sunDir = new THREE.Vector3(0.35, 0.42, 0.55).normalize();
    cloudTint = new THREE.Color('#d8dce0');
    cloudOpacity = 0.68;
  } else if (isSunset) {
    zenithColor = new THREE.Color('#2d4778');
    midColor = new THREE.Color('#b3663e');
    horizonColor = new THREE.Color('#e2be9e');
    groundColor = new THREE.Color('#4f3d2d');
    sunColor = new THREE.Color('#ebc096');
    fogColor = new THREE.Color('#d4b192');
    fogDensity = 0.0009;
    sunIntensity = 1.48;
    hemiIntensity = 0.80;
    sunDir = new THREE.Vector3(0.75, 0.24, -0.58).normalize();
    cloudTint = new THREE.Color('#eddcc8');
    cloudOpacity = 0.52;
  } else if (isMonacoSun || themeId === 'monaco') {
    zenithColor = new THREE.Color('#2b66a3');
    midColor = new THREE.Color('#66a1d4');
    horizonColor = new THREE.Color('#d4e2ee');
    groundColor = new THREE.Color(
      themeId === 'monaco' || themeId === 'marina_bay' ? '#273a4a' : '#3b4f34'
    );
    sunColor = new THREE.Color('#faf6ed');
    fogColor = new THREE.Color('#c4d5e3');
    fogDensity = 0.00075;
    sunIntensity = 1.52;
    hemiIntensity = 0.88;
    sunDir = new THREE.Vector3(0.45, 0.72, 0.48).normalize();
    cloudTint = new THREE.Color('#f4f6f9');
    cloudOpacity = 0.44;
  } else if (themeId === 'cota') {
    zenithColor = new THREE.Color('#31649c');
    midColor = new THREE.Color('#6ca0cc');
    horizonColor = new THREE.Color('#e0dcd0');
    groundColor = new THREE.Color('#52402d');
    sunColor = new THREE.Color('#f5edd8');
    fogColor = new THREE.Color('#d2d5c7');
    fogDensity = 0.00082;
    sunIntensity = 1.46;
    hemiIntensity = 0.84;
    sunDir = new THREE.Vector3(0.62, 0.58, 0.4).normalize();
  }

  const uniforms = {
    uZenith: { value: zenithColor.clone() },
    uMid: { value: midColor.clone() },
    uHorizon: { value: horizonColor.clone() },
    uGround: { value: groundColor.clone() },
    uSunColor: { value: sunColor.clone() },
    uSunDir: { value: sunDir.clone() },
    uCloudTint: { value: cloudTint.clone() },
    uCloudOpacity: { value: cloudOpacity },
    uStars: { value: starAmount },
    uTime: { value: 0 },
  };

  const skyMat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uGround;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform vec3 uCloudTint;
      uniform float uCloudOpacity;
      uniform float uStars;
      uniform float uTime;
      varying vec3 vWorldDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(234.34, 435.345));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float amp = 0.5;
        for (int i = 0; i < 4; i++) {
          v += amp * noise2(p);
          p *= 2.05;
          amp *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, -1.0, 1.0);

        vec3 sky;
        if (h >= 0.0) {
          float t1 = smoothstep(0.0, 0.24, h);
          float t2 = smoothstep(0.18, 0.85, h);
          sky = mix(uHorizon, uMid, t1);
          sky = mix(sky, uZenith, t2);
        } else {
          sky = mix(uHorizon, uGround, smoothstep(0.0, 0.25, -h));
        }

        // Solar / Lunar disc & Mie atmospheric scattering halo
        float sunCos = max(dot(dir, normalize(uSunDir)), 0.0);
        float mieWide = pow(sunCos, 6.0) * 0.28;
        float mieTight = pow(sunCos, 64.0) * 0.55;
        float disc = smoothstep(0.9991, 0.99965, sunCos) * (uStars > 0.5 ? 0.85 : 2.2);
        sky += uSunColor * (mieWide + mieTight + disc);

        // Crisp circular pinpoint stars at night (zero square pixel blocks)
        if (uStars > 0.01 && h > 0.04) {
          float lat = asin(h);
          float lon = atan(dir.z, dir.x) * max(0.25, cos(lat));
          vec2 starCoord = vec2(lon, lat) * 95.0;
          vec2 cell = floor(starCoord);
          vec2 f = fract(starCoord) - 0.5;
          float r1 = hash21(cell);
          if (r1 > 0.962) {
            float radius = mix(0.055, 0.11, fract(r1 * 43.17));
            vec2 jitter = (vec2(hash21(cell + 13.7), hash21(cell + 29.3)) - 0.5) * 0.62;
            float d = length(f - jitter);
            float starDisc = 1.0 - smoothstep(radius * 0.15, radius, d);
            float twinkle = 0.72 + 0.28 * sin(uTime * 2.2 + r1 * 90.0);
            vec3 starTint = mix(vec3(0.82, 0.90, 1.0), vec3(1.0, 0.95, 0.86), fract(r1 * 17.3));
            sky += starTint * starDisc * uStars * twinkle * smoothstep(0.04, 0.26, h) * 0.95;
          }
        }

        // Volumetric-feel drifting procedural cloud deck above horizon
        if (h > 0.02) {
          vec2 cloudUv = dir.xz / (h + 0.16) * 1.45;
          cloudUv += vec2(uTime * 0.012, uTime * 0.005);
          float n = fbm(cloudUv);
          float cloudMask = smoothstep(0.47, 0.78, n);
          float horizonFade = smoothstep(0.02, 0.18, h);
          float sunHighlight = pow(sunCos, 10.0) * 0.35;
          vec3 cloudCol = uCloudTint + uSunColor * sunHighlight;
          sky = mix(sky, cloudCol, cloudMask * uCloudOpacity * horizonFade);
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });

  const skyGeo = new THREE.SphereGeometry(950, 32, 20);
  const mesh = new THREE.Mesh(skyGeo, skyMat);
  mesh.name = 'atmospheric_sky_dome';
  mesh.userData.skipAO = true;
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;

  const update = (timeSec: number, camPos: THREE.Vector3) => {
    uniforms.uTime.value = timeSec;
    mesh.position.copy(camPos);
  };

  const dispose = () => {
    skyGeo.dispose();
    skyMat.dispose();
  };

  return {
    mesh,
    isNight,
    sunDir,
    zenithColor,
    midColor,
    horizonColor,
    groundColor,
    sunColor,
    fogColor,
    fogDensity,
    sunIntensity,
    hemiIntensity,
    update,
    dispose,
  };
}

/**
 * Generates an outdoor IBL PMREM environment map calibrated to the circuit's sky, cloud bands,
 * horizon glare, ground bounce, and stadium floodlights (for night races) so clearcoat/metallic
 * bodywork reflects crisp GT7-style outdoor light strips.
 */
export function buildOutdoorEnvironmentTexture(
  renderer: THREE.WebGLRenderer,
  sky: AtmosphericSkyRig,
  envResolution: number = 256
): THREE.Texture | null {
  try {
    const envScene = new THREE.Scene();
    const domeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        uZenith: { value: sky.zenithColor },
        uMid: { value: sky.midColor },
        uHorizon: { value: sky.horizonColor },
        uGround: { value: sky.groundColor },
        uSunColor: { value: sky.sunColor },
        uSunDir: { value: sky.sunDir },
        uIsNight: { value: sky.isNight ? 1.0 : 0.0 },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uZenith;
        uniform vec3 uMid;
        uniform vec3 uHorizon;
        uniform vec3 uGround;
        uniform vec3 uSunColor;
        uniform vec3 uSunDir;
        uniform float uIsNight;
        varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          float y = d.y;
          vec3 c;
          if (y >= 0.0) {
            float t1 = smoothstep(0.0, 0.22, y);
            float t2 = smoothstep(0.18, 0.8, y);
            c = mix(uHorizon * 1.06, uMid, t1);
            c = mix(c, uZenith, t2);
            // Crisp cloud/sky reflection contrast bands for curved car paintwork & wet asphalt
            float band = sin(d.x * 7.5 + d.z * 5.0) * sin(y * 14.0) * 0.5 + 0.5;
            c = mix(c, c * 1.14 + vec3(0.02), smoothstep(0.55, 0.85, band) * smoothstep(0.03, 0.35, y) * 0.36);
          } else {
            // Ground & damp-puddle grazing horizon reflection bounce
            c = mix(uHorizon * 0.54, uGround * 0.40, smoothstep(0.0, 0.38, -y));
          }

          float sunCos = max(dot(d, normalize(uSunDir)), 0.0);
          float sunCorona = pow(sunCos, 9.0) * 0.48;
          float sunSpec = pow(sunCos, 96.0) * 1.45;
          c += uSunColor * (sunCorona + sunSpec);

          // Night stadium floodlight clusters in upper ring for crisp night reflections on bodywork & wet track
          if (uIsNight > 0.5 && y > 0.05 && y < 0.55) {
            float az = atan(d.z, d.x);
            float lights = pow(max(0.0, cos(az * 6.0)), 14.0) * smoothstep(0.06, 0.25, y) * (1.0 - smoothstep(0.28, 0.55, y));
            c += vec3(1.32, 1.42, 1.62) * lights;
          }
          gl_FragColor = vec4(c, 1.0);
        }
      `,
    });
    const segs = envResolution >= 256 ? 32 : 20;
    const sphereGeo = new THREE.SphereGeometry(20, segs, Math.round(segs * 0.65));
    envScene.add(new THREE.Mesh(sphereGeo, domeMat));

    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const rt = pmrem.fromScene(envScene, 0.035);
    pmrem.dispose();
    sphereGeo.dispose();
    domeMat.dispose();
    return rt.texture;
  } catch {
    return null;
  }
}

export function isPointInTrackLoop(
  wx: number,
  wz: number,
  samplePoints: THREE.Vector3[]
): boolean {
  const spatial = getSplineSpatialData(samplePoints);
  if (
    wz < spatial.minZ ||
    wz >= spatial.maxZ ||
    wx < spatial.minX ||
    wx > spatial.maxX
  ) {
    return false;
  }
  const stripIdx = Math.max(
    0,
    Math.min(
      spatial.zStripCount - 1,
      Math.floor((wz - spatial.minZ) * spatial.zStripInvStep)
    )
  );
  const segs = spatial.zStrips[stripIdx];
  const n = spatial.n;
  let inside = false;
  for (let k = 0; k < segs.length; k++) {
    const i = segs[k];
    const pi = samplePoints[i];
    const pj = samplePoints[(i + 1) % n];
    if ((pi.z > wz) !== (pj.z > wz)) {
      const xCross = ((pj.x - pi.x) * (wz - pi.z)) / (pj.z - pi.z) + pi.x;
      if (wx < xCross) inside = !inside;
    }
  }
  return inside;
}

/**
 * Builds a track-aware 3D sculpted terrain relief mesh so elevated bends sit firmly on hills,
 * waterfront basins stay recessed below water planes, and distant terrain sweeps cleanly to the horizon.
 * Inside the track corridor (halfW + curbW + localRunoffW + TRACK_CORRIDOR_MARGIN) terrain stays at
 * asphaltY - 0.04 m; outside it blends smoothly via smoothstep over 10..25 m.
 */
export function evaluateTrackTerrainHeight(
  themeId: string,
  wx: number,
  wz: number,
  dist: number,
  nearestY: number,
  halfW: number,
  curbW: number,
  localRunoffW = 0,
  isInPitPad = false,
  isInfield = false
): number {
  const isMountain =
    themeId === 'spa' || themeId === 'nurburgring' || themeId === 'red_bull_ring';
  const isHills =
    themeId === 'interlagos' ||
    themeId === 'imola' ||
    themeId === 'donington' ||
    themeId === 'hungaroring' ||
    themeId === 'suzuka' ||
    themeId === 'cota';
  const isDunes = themeId === 'zandvoort' || themeId === 'yas_marina';
  const isUrbanHarbor = themeId === 'monaco' || themeId === 'marina_bay';
  const baseHillAmp = isMountain ? 46 : isHills ? 20 : isDunes ? 16 : isUrbanHarbor ? 18 : 12;
  const hillAmp = isInfield ? Math.min(baseHillAmp, 5.5) : baseHillAmp;
  const corridorW = halfW + curbW + localRunoffW + TRACK_CORRIDOR_MARGIN;
  // Smoothstep transition outside corridor strictly within 10..25 m
  const transitionW = isInPitPad ? 22.0 : 18.0;
  const tOut = THREE.MathUtils.clamp((dist - corridorW) / transitionW, 0, 1);
  const smoothOut = tOut * tOut * (3 - 2 * tOut);
  const radialFar = isInfield ? 0 : THREE.MathUtils.clamp((dist - 150) / 560, 0, 1);

  const n1 = Math.sin(wx * 0.0075 + wz * 0.005) * Math.cos(wz * 0.008 - wx * 0.0038);
  const n2 = Math.sin(wx * 0.019 - wz * 0.015) * 0.42;
  const n3 = Math.cos((wx + wz) * 0.004) * 0.55;
  const noise = n1 * 0.55 + n2 * 0.3 + n3 * 0.45;

  const trackHillCarry = isInfield ? nearestY - 0.25 : nearestY * (1 - radialFar * 0.62);
  let naturalH = trackHillCarry + noise * hillAmp * (0.28 + radialFar * 0.92);
  if (isMountain) {
    naturalH = Math.max(-2.0, naturalH + radialFar * 32);
  } else if (isUrbanHarbor) {
    if (themeId === 'monaco') {
      if (isMonacoHarborWater(wx, wz) && dist > corridorW + 12) {
        naturalH = -5.6;
      } else if (!isInfield && wz < -35 && dist > corridorW + 24) {
        naturalH =
          Math.max(nearestY, 6) +
          Math.min(34, Math.max(0, -35 - wz) * 0.085) +
          Math.abs(noise) * 14;
      } else {
        naturalH = isInfield
          ? Math.max(1.1, trackHillCarry + noise * 3.5)
          : Math.max(1.1, trackHillCarry + noise * 10);
      }
    } else {
      if (isMarinaBayHarborWater(wx, wz) && dist > corridorW + 12) {
        naturalH = -4.8;
      } else {
        naturalH = isInfield ? 1.5 + noise * 1.2 : 1.5 + radialFar * 4.5 + noise * 2.2;
      }
    }
  } else if (themeId === 'zandvoort') {
    if (wz < -175 && dist > corridorW + 14) {
      const seaT = THREE.MathUtils.clamp((-175 - wz) / 48, 0, 1);
      const seaSmooth = seaT * seaT * (3 - 2 * seaT);
      naturalH = THREE.MathUtils.lerp(Math.max(1.2, naturalH), -4.6, seaSmooth);
    } else {
      naturalH = Math.max(0.4, naturalH + radialFar * 4);
    }
  } else if (themeId === 'imola') {
    if (isImolaSanternoRiver(wx, wz) && dist > corridorW + 14) {
      naturalH = -4.2;
    } else {
      naturalH = Math.max(1.0, naturalH + radialFar * 10);
    }
  } else if (themeId === 'montreal') {
    if (isMontrealWater(wx, wz) && dist > corridorW + 14) {
      naturalH = -4.2;
    } else {
      naturalH = Math.max(1.0, naturalH);
    }
  } else {
    naturalH = Math.max(-3.0, naturalH + radialFar * (isHills ? 10 : 5));
  }

  if (isInfield) {
    naturalH = THREE.MathUtils.clamp(naturalH, nearestY - 3.2, nearestY + 3.0);
  }

  let waterSink = 0;
  if (themeId === 'monaco' && isMonacoHarborWater(wx, wz)) {
    waterSink = -5.6;
  } else if (themeId === 'montreal' && isMontrealWater(wx, wz)) {
    waterSink = -4.2;
  } else if (themeId === 'yas_marina' && Math.hypot(wx - 165, wz - 425) < 92) {
    waterSink = -4.8;
  } else if (themeId === 'marina_bay' && isMarinaBayHarborWater(wx, wz)) {
    waterSink = -4.8;
  } else if (themeId === 'zandvoort' && wz < -185) {
    waterSink = -4.6;
  } else if (themeId === 'imola' && isImolaSanternoRiver(wx, wz)) {
    waterSink = -4.2;
  } else if (
    !isUrbanHarbor &&
    !isDunes &&
    themeId !== 'spa' &&
    themeId !== 'cota' &&
    themeId !== 'imola' &&
    themeId !== 'montreal' &&
    themeId !== 'nurburgring' &&
    Math.hypot(wx + 140, wz - 195) < 62
  ) {
    waterSink = -3.8;
  }

  const corridorY = nearestY - 0.14;
  let wy = THREE.MathUtils.lerp(corridorY, naturalH, smoothOut);
  if (waterSink < 0 && dist > corridorW + 12) {
    const wT = THREE.MathUtils.clamp((dist - (corridorW + 12)) / 10, 0, 1);
    const wSmooth = wT * wT * (3 - 2 * wT);
    wy = Math.min(wy, THREE.MathUtils.lerp(wy, waterSink, wSmooth));
  }
  return wy;
}

interface ClosestCorridorSample {
  dist: number;
  edgeClearance: number;
  asphaltY: number;
  localRunoff: number;
  inPitPad: boolean;
  closestIdx: number;
}

function queryClosestSplineCorridor(
  wx: number,
  wz: number,
  samplePoints: THREE.Vector3[],
  halfW: number,
  curbW: number,
  sampleBinormals?: THREE.Vector3[],
  pitLaneOffset: number = 0,
  sampleRunoffLeft?: number[],
  sampleRunoffRight?: number[],
  hintIdx?: number,
  pitFlatYOverride?: number,
  pitConfig: PitCorridorConfig = PIT_CORRIDOR_T
): ClosestCorridorSample {
  const spatial = getSplineSpatialData(samplePoints);
  const nTrack = spatial.n;
  const pitFlatY = pitFlatYOverride ?? spatial.pitFlatY;
  void pitFlatY;
  const pitStartIdx = Math.floor(nTrack * pitConfig.entryOpenStart);
  const pitEndIdx = Math.ceil(nTrack * pitConfig.exitOpenEnd);

  let bestEdgeClearance = Infinity;
  let bestDist = Infinity;
  let bestAsphaltY = 0;
  let bestRunoff = 0;
  let bestInPitPad = false;
  let bestIdx = hintIdx ?? 0;

  // Crossover / overlapping corridor protection: track lowest branch when vertically separated >= 3.0m
  let hasLowerOverlap = false;
  let minOverlapY = Infinity;
  let minOverlapClear = Infinity;
  let minOverlapDist = Infinity;
  let minOverlapRunoff = 0;
  let maxOverlapY = -Infinity;

  const stamp = ++spatial.stampCounter;
  if (stamp > 1_000_000_000) {
    spatial.seenStamp.fill(0);
    spatial.stampCounter = 1;
  }
  const curStamp = spatial.stampCounter;

  const evalSegment = (i: number) => {
    if (spatial.seenStamp[i] === curStamp) return;
    spatial.seenStamp[i] = curStamp;

    const next = (i + 1) % nTrack;
    const ptA = samplePoints[i];
    const ptB = samplePoints[next];
    const rightA = sampleBinormals?.[i];
    const rightB = sampleBinormals?.[next];

    const abx = ptB.x - ptA.x;
    const abz = ptB.z - ptA.z;
    const abLenSq = abx * abx + abz * abz;
    const u =
      abLenSq > 1e-6
        ? THREE.MathUtils.clamp(((wx - ptA.x) * abx + (wz - ptA.z) * abz) / abLenSq, 0, 1)
        : 0;
    const cx = ptA.x + abx * u;
    const cz = ptA.z + abz * u;
    const cy = ptA.y + (ptB.y - ptA.y) * u;
    const dx = wx - cx;
    const dz = wz - cz;
    const dist = Math.hypot(dx, dz);

    let rx = 0;
    let ry = 0;
    let rz = 0;
    let latSigned = 0;
    if (rightA && rightB) {
      rx = rightA.x + (rightB.x - rightA.x) * u;
      ry = rightA.y + (rightB.y - rightA.y) * u;
      rz = rightA.z + (rightB.z - rightA.z) * u;
      const horizLenSq = rx * rx + rz * rz;
      latSigned = horizLenSq > 1e-4 ? (dx * rx + dz * rz) / horizLenSq : 0;
    }

    const rL = sampleRunoffLeft
      ? THREE.MathUtils.lerp(sampleRunoffLeft[i], sampleRunoffLeft[next], u)
      : 0;
    const rR = sampleRunoffRight
      ? THREE.MathUtils.lerp(sampleRunoffRight[i], sampleRunoffRight[next], u)
      : 0;
    const localRunoff = latSigned < 0 ? rL : rR;
    const maxSpan = halfW + curbW + localRunoff;
    const mainCorrW = maxSpan + TRACK_CORRIDOR_MARGIN;
    const mainEdgeClear = dist - mainCorrW;

    const clampedLat = THREE.MathUtils.clamp(latSigned, -maxSpan, maxSpan);
    const mainAsphaltY = cy + ry * clampedLat;
    const segT = (i + u) / nTrack;
    const mainInPitPad = Boolean(
      rightA &&
        segT >= pitConfig.entryOpenStart &&
        segT <= pitConfig.exitOpenEnd &&
        latSigned < -(halfW + 1.0)
    );

    if (mainEdgeClear <= 25.0) {
      if (mainAsphaltY < minOverlapY) minOverlapY = mainAsphaltY;
      if (mainAsphaltY > maxOverlapY) maxOverlapY = mainAsphaltY;
      if (mainEdgeClear <= 2.0 && mainAsphaltY <= minOverlapY + 0.01) {
        hasLowerOverlap = true;
        minOverlapClear = mainEdgeClear;
        minOverlapDist = dist;
        minOverlapRunoff = localRunoff;
      }
    }

    if (mainEdgeClear < bestEdgeClearance) {
      bestEdgeClearance = mainEdgeClear;
      bestDist = dist;
      bestAsphaltY = mainAsphaltY;
      bestRunoff = localRunoff;
      bestInPitPad = mainInPitPad;
      bestIdx = i;
    }

    if (pitLaneOffset !== 0 && rightA && rightB && i >= pitStartIdx && i <= pitEndIdx) {
      const tA = i / nTrack;
      const tB = Math.min(0.999999, (i + 1) / nTrack);
      const mA = samplePitRibbonMetrics(halfW, curbW, pitLaneOffset, tA, pitConfig);
      const mB = samplePitRibbonMetrics(halfW, curbW, pitLaneOffset, tB, pitConfig);

      const pax = ptA.x + rightA.x * mA.centerLat;
      const paz = ptA.z + rightA.z * mA.centerLat;
      const pbx = ptB.x + rightB.x * mB.centerLat;
      const pbz = ptB.z + rightB.z * mB.centerLat;
      const pabx = pbx - pax;
      const pabz = pbz - paz;
      const pLenSq = pabx * pabx + pabz * pabz;
      const pu =
        pLenSq > 1e-6
          ? THREE.MathUtils.clamp(((wx - pax) * pabx + (wz - paz) * pabz) / pLenSq, 0, 1)
          : 0;
      const pcx = pax + pabx * pu;
      const pcz = paz + pabz * pu;
      const pDist = Math.hypot(wx - pcx, wz - pcz);

      const tPit = THREE.MathUtils.lerp(tA, tB, pu);
      const mP = samplePitRibbonMetrics(halfW, curbW, pitLaneOffset, tPit, pitConfig);
      const pitHalfW = 0.5 * (mP.innerEdgeLat - mP.outerBarrierLat);
      const pitLocalRunoff = 0.65;
      const pitCorrW = pitHalfW + pitLocalRunoff + TRACK_CORRIDOR_MARGIN;
      const pitEdgeClear = pDist - pitCorrW;

      const cxP = ptA.x + abx * pu;
      const czP = ptA.z + abz * pu;
      const cyP = ptA.y + (ptB.y - ptA.y) * pu;
      const rxP = rightA.x + (rightB.x - rightA.x) * pu;
      const ryP = rightA.y + (rightB.y - rightA.y) * pu;
      const rzP = rightA.z + (rightB.z - rightA.z) * pu;
      const pLatSq = rxP * rxP + rzP * rzP;
      const pLatSigned =
        pLatSq > 1e-4 ? ((wx - cxP) * rxP + (wz - czP) * rzP) / pLatSq : mP.centerLat;
      const clampedPitLat = THREE.MathUtils.clamp(
        pLatSigned,
        -(halfW + curbW),
        halfW
      );
      const pAsphaltTrackY = cyP + ryP * clampedPitLat;
      const pitSplineY = cyP + 0.02;
      const pitAsphaltY = THREE.MathUtils.lerp(pAsphaltTrackY, pitSplineY, mP.pitBlend);
      // Map pit distance onto main-track parameter space so evaluateTrackTerrainHeight keeps exact corridorW + smoothstep
      const mappedDist = pDist + Math.max(0, halfW + curbW - pitHalfW);

      if (pitEdgeClear < bestEdgeClearance) {
        bestEdgeClearance = pitEdgeClear;
        bestDist = mappedDist;
        bestAsphaltY = pitAsphaltY;
        bestRunoff = pitLocalRunoff;
        bestInPitPad = true;
        bestIdx = i;
      }
      if (pitEdgeClear <= 2.0) {
        if (pitAsphaltY > maxOverlapY) maxOverlapY = pitAsphaltY;
        if (pitAsphaltY < minOverlapY) {
          minOverlapY = pitAsphaltY;
          hasLowerOverlap = true;
          minOverlapClear = pitEdgeClear;
          minOverlapDist = mappedDist;
          minOverlapRunoff = pitLocalRunoff;
        }
      }
    }
  };

  // Local spline search: marching hint window + 2D spatial hash grid cell
  const gridCell = getGridCellSegments(spatial, wx, wz);
  if (hintIdx !== undefined) {
    for (let off = -10; off <= 10; off++) {
      evalSegment((hintIdx + off + nTrack) % nTrack);
    }
  }
  if (gridCell && gridCell.length > 0) {
    for (let k = 0; k < gridCell.length; k++) {
      evalSegment(gridCell[k]);
    }
  }

  // Far-field fallback when point is outside the 54m track spatial grid
  if (bestEdgeClearance === Infinity || !gridCell || gridCell.length === 0) {
    const stride = spatial.coarseStride;
    let bestCoarse = 0;
    let bestCoarseSq = Infinity;
    for (let i = 0; i < nTrack; i += stride) {
      const pt = samplePoints[i];
      const dSq = (wx - pt.x) * (wx - pt.x) + (wz - pt.z) * (wz - pt.z);
      if (dSq < bestCoarseSq) {
        bestCoarseSq = dSq;
        bestCoarse = i;
      }
    }
    const win = stride + 4;
    for (let off = -win; off <= win; off++) {
      evalSegment((bestCoarse + off + nTrack) % nTrack);
    }
  }

  // If overlapping an elevated overpass (e.g. Suzuka Figure-8 >= 3m vertical split), keep terrain anchored to the lower road
  if (hasLowerOverlap && maxOverlapY - minOverlapY >= 3.0 && bestAsphaltY > minOverlapY + 1.5) {
    bestAsphaltY = minOverlapY;
    if (minOverlapClear < Infinity) {
      bestEdgeClearance = minOverlapClear;
      bestDist = minOverlapDist;
      bestRunoff = minOverlapRunoff;
    }
  } else if (bestEdgeClearance <= 2.5 && minOverlapClear <= 2.5 && minOverlapY < bestAsphaltY) {
    // At close/same-level hairpins or parallel bends where corridors approach, anchor to the lower asphaltY so neither road is clipped
    bestAsphaltY = minOverlapY;
  }

  return {
    dist: bestDist,
    edgeClearance: bestEdgeClearance,
    asphaltY: bestAsphaltY,
    localRunoff: bestRunoff,
    inPitPad: bestInPitPad,
    closestIdx: bestIdx,
  };
}

function computeTrackTerrainPointY(
  themeId: string,
  wx: number,
  wz: number,
  samplePoints: THREE.Vector3[],
  halfW: number,
  curbW: number,
  sampleBinormals?: THREE.Vector3[],
  pitLaneOffset: number = 0,
  sampleRunoffLeft?: number[],
  sampleRunoffRight?: number[],
  pitFlatYOverride?: number,
  hintIdx?: number
): {
  wy: number;
  dist: number;
  smoothOut: number;
  nearestY: number;
  closestIdx: number;
} {
  const pitConfig = getPitCorridorConfig(themeId);
  const closest = queryClosestSplineCorridor(
    wx,
    wz,
    samplePoints,
    halfW,
    curbW,
    sampleBinormals,
    pitLaneOffset,
    sampleRunoffLeft,
    sampleRunoffRight,
    hintIdx,
    pitFlatYOverride,
    pitConfig
  );
  const isInfield = isPointInTrackLoop(wx, wz, samplePoints);
  const corridorW = halfW + curbW + closest.localRunoff + TRACK_CORRIDOR_MARGIN;
  const transitionW = closest.inPitPad ? 22.0 : 18.0;
  const tOut = THREE.MathUtils.clamp((closest.dist - corridorW) / transitionW, 0, 1);
  const smoothOut = tOut * tOut * (3 - 2 * tOut);

  const wy = evaluateTrackTerrainHeight(
    themeId,
    wx,
    wz,
    closest.dist,
    closest.asphaltY,
    halfW,
    curbW,
    closest.localRunoff,
    closest.inPitPad,
    isInfield
  );
  return {
    wy,
    dist: closest.dist,
    smoothOut,
    nearestY: closest.asphaltY,
    closestIdx: closest.closestIdx,
  };
}

export function sampleTrackTerrainY(
  themeId: string,
  wx: number,
  wz: number,
  samplePoints: THREE.Vector3[],
  halfW: number,
  curbW: number,
  sampleBinormals?: THREE.Vector3[],
  pitLaneOffset: number = 0,
  sampleRunoffLeft?: number[],
  sampleRunoffRight?: number[]
): number {
  return computeTrackTerrainPointY(
    themeId,
    wx,
    wz,
    samplePoints,
    halfW,
    curbW,
    sampleBinormals,
    pitLaneOffset,
    sampleRunoffLeft,
    sampleRunoffRight
  ).wy;
}

export function sampleFootprintTerrainRange(
  themeId: string,
  wx: number,
  wz: number,
  radius: number,
  samplePoints: THREE.Vector3[],
  halfW: number,
  curbW: number,
  sampleBinormals?: THREE.Vector3[],
  pitLaneOffset: number = 0,
  sampleRunoffLeft?: number[],
  sampleRunoffRight?: number[]
): { minY: number; maxY: number; centerY: number } {
  const centerRes = computeTrackTerrainPointY(
    themeId,
    wx,
    wz,
    samplePoints,
    halfW,
    curbW,
    sampleBinormals,
    pitLaneOffset,
    sampleRunoffLeft,
    sampleRunoffRight
  );
  const centerY = centerRes.wy;
  if (radius <= 0.5) {
    return { minY: centerY, maxY: centerY, centerY };
  }
  let minY = centerY;
  let maxY = centerY;
  const diag = radius * 0.70710678;
  const offsets: [number, number][] = [
    [radius, 0],
    [-radius, 0],
    [0, radius],
    [0, -radius],
    [diag, diag],
    [-diag, diag],
    [diag, -diag],
    [-diag, -diag],
  ];
  for (let i = 0; i < offsets.length; i++) {
    const sy = computeTrackTerrainPointY(
      themeId,
      wx + offsets[i][0],
      wz + offsets[i][1],
      samplePoints,
      halfW,
      curbW,
      sampleBinormals,
      pitLaneOffset,
      sampleRunoffLeft,
      sampleRunoffRight,
      undefined,
      centerRes.closestIdx
    ).wy;
    if (sy < minY) minY = sy;
    if (sy > maxY) maxY = sy;
  }
  return { minY, maxY, centerY };
}

interface TerrainMeshGridData {
  segs: number;
  gridX: Float32Array;
  gridZ: Float32Array;
  gridY: Float32Array;
}

export function sampleTerrainMeshHeight(
  terrainMesh: THREE.Mesh | undefined,
  wx: number,
  wz: number
): number | null {
  const grid = terrainMesh?.userData?.terrainGrid as TerrainMeshGridData | undefined;
  if (!grid) return null;
  const { segs, gridX, gridZ, gridY } = grid;
  if (wx < gridX[0] || wx > gridX[segs] || wz < gridZ[0] || wz > gridZ[segs]) {
    return null;
  }

  let loX = 0;
  let hiX = segs;
  while (hiX - loX > 1) {
    const mid = (loX + hiX) >> 1;
    if (gridX[mid] <= wx) loX = mid;
    else hiX = mid;
  }

  let loZ = 0;
  let hiZ = segs;
  while (hiZ - loZ > 1) {
    const mid = (loZ + hiZ) >> 1;
    if (gridZ[mid] <= wz) loZ = mid;
    else hiZ = mid;
  }

  const x0 = gridX[loX];
  const x1 = gridX[loX + 1];
  const z0 = gridZ[loZ];
  const z1 = gridZ[loZ + 1];
  const u = (wx - x0) / Math.max(1e-6, x1 - x0);
  const v = (wz - z0) / Math.max(1e-6, z1 - z0);

  const stride = segs + 1;
  const aIdx = loZ * stride + loX;
  const ya = gridY[aIdx];
  const yb = gridY[aIdx + 1];
  const yc = gridY[aIdx + stride];
  const yd = gridY[aIdx + stride + 1];

  // Matches buildTrackTerrainMesh diagonal split: indices.push(a, c, b, b, c, d)
  if (u + v <= 1) {
    return ya + u * (yb - ya) + v * (yc - ya);
  }
  return yd + (1 - u) * (yc - yd) + (1 - v) * (yb - yd);
}

export function sampleTerrainMeshFootprintRange(
  terrainMesh: THREE.Mesh | undefined,
  themeId: string,
  wx: number,
  wz: number,
  radius: number,
  samplePoints: THREE.Vector3[],
  halfW: number,
  curbW: number,
  sampleBinormals?: THREE.Vector3[],
  pitLaneOffset: number = 0,
  sampleRunoffLeft?: number[],
  sampleRunoffRight?: number[]
): { minY: number; maxY: number; centerY: number } {
  const analytic = sampleFootprintTerrainRange(
    themeId,
    wx,
    wz,
    radius,
    samplePoints,
    halfW,
    curbW,
    sampleBinormals,
    pitLaneOffset,
    sampleRunoffLeft,
    sampleRunoffRight
  );
  if (!terrainMesh) return analytic;

  const cMesh = sampleTerrainMeshHeight(terrainMesh, wx, wz);
  let minY = cMesh !== null ? Math.min(analytic.minY, cMesh) : analytic.minY;
  let maxY = cMesh !== null ? Math.max(analytic.maxY, cMesh) : analytic.maxY;
  const centerY = cMesh !== null ? cMesh : analytic.centerY;
  if (radius > 0.5) {
    const diag = radius * 0.70710678;
    const offsets: [number, number][] = [
      [radius, 0],
      [-radius, 0],
      [0, radius],
      [0, -radius],
      [diag, diag],
      [-diag, diag],
      [diag, -diag],
      [-diag, -diag],
    ];
    for (let i = 0; i < offsets.length; i++) {
      const mY = sampleTerrainMeshHeight(terrainMesh, wx + offsets[i][0], wz + offsets[i][1]);
      if (mY !== null) {
        if (mY < minY) minY = mY;
        if (mY > maxY) maxY = mY;
      }
    }
  }
  return { minY, maxY, centerY };
}

export function buildTrackTerrainMesh(
  themeId: string,
  samplePoints: THREE.Vector3[],
  sampleBinormals: THREE.Vector3[],
  halfW: number,
  curbW: number,
  pitLaneOffset: number,
  options?: {
    texSize?: number;
    anisotropy?: number;
    segs?: number;
    sampleRunoffLeft?: number[];
    sampleRunoffRight?: number[];
  }
): THREE.Mesh {
  const segs = options?.segs ?? 176;
  const spatial = getSplineSpatialData(samplePoints);
  const centerX = Number.isFinite(spatial.minX) ? (spatial.minX + spatial.maxX) * 0.5 : 35;
  const centerZ = Number.isFinite(spatial.minZ) ? (spatial.minZ + spatial.maxZ) * 0.5 : 185;
  const halfSpan = Math.max(spatial.maxX - spatial.minX, spatial.maxZ - spatial.minZ) * 0.5;
  const extent = Math.max(1050, halfSpan + 520);

  // Power 1.18 preserves fine uniform grid resolution across even 5.8 km circuits while extending smoothly to horizon
  const mapCoord = (u: number, center: number) => {
    const s = u * 2 - 1; // [-1, 1]
    const shaped = Math.sign(s) * Math.pow(Math.abs(s), 1.18);
    return center + shaped * extent;
  };

  const pitFlatY = spatial.pitFlatY;

  const isMountain =
    themeId === 'spa' || themeId === 'nurburgring' || themeId === 'red_bull_ring';
  const isHills =
    themeId === 'interlagos' ||
    themeId === 'imola' ||
    themeId === 'donington' ||
    themeId === 'hungaroring' ||
    themeId === 'suzuka' ||
    themeId === 'cota';
  const isDunes = themeId === 'zandvoort' || themeId === 'yas_marina';
  const isUrbanHarbor = themeId === 'monaco' || themeId === 'marina_bay';

  const hillAmp = isMountain ? 52 : isHills ? 24 : isDunes ? 18 : isUrbanHarbor ? 28 : 14;

  const vertCount = (segs + 1) * (segs + 1);
  const positions = new Float32Array(vertCount * 3);
  const colors = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const gridX = new Float32Array(segs + 1);
  const gridZ = new Float32Array(segs + 1);
  const gridY = new Float32Array(vertCount);
  const vertHintIdx = new Int32Array(vertCount);
  for (let ix = 0; ix <= segs; ix++) {
    gridX[ix] = mapCoord(ix / segs, centerX);
  }
  for (let iz = 0; iz <= segs; iz++) {
    gridZ[iz] = mapCoord(iz / segs, centerZ);
  }

  const colValley = new THREE.Color(
    isDunes
      ? '#ddd0bc'
      : themeId === 'cota'
      ? '#cfc3ad'
      : isUrbanHarbor
      ? '#b3bcc7'
      : '#cad8bf'
  );
  const colRidge = new THREE.Color(
    isDunes
      ? '#f2e6d3'
      : themeId === 'cota'
      ? '#e8dcc7'
      : isUrbanHarbor
      ? '#dce2ea'
      : isMountain
      ? '#b9cbb2'
      : '#e6efd8'
  );
  const colCorridor = new THREE.Color(
    isDunes
      ? '#b8aa94'
      : themeId === 'cota'
      ? '#a89c88'
      : isUrbanHarbor
      ? '#8d96a1'
      : '#97a68e'
  );
  const tmpCol = new THREE.Color();

  const stride = segs + 1;
  let ptr = 0;
  let uvPtr = 0;
  let gridPtr = 0;
  let prevHint: number | undefined;
  for (let iz = 0; iz <= segs; iz++) {
    const wz = gridZ[iz];
    for (let ix = 0; ix <= segs; ix++) {
      const wx = gridX[ix];
      const rowAboveHint = iz > 0 ? vertHintIdx[(iz - 1) * stride + ix] : undefined;
      const hint = ix > 0 ? prevHint : rowAboveHint;

      const { wy, smoothOut, closestIdx } = computeTrackTerrainPointY(
        themeId,
        wx,
        wz,
        samplePoints,
        halfW,
        curbW,
        sampleBinormals,
        pitLaneOffset,
        options?.sampleRunoffLeft,
        options?.sampleRunoffRight,
        pitFlatY,
        hint
      );

      prevHint = closestIdx;
      vertHintIdx[gridPtr] = closestIdx;
      gridY[gridPtr++] = wy;
      positions[ptr] = wx;
      positions[ptr + 1] = wy;
      positions[ptr + 2] = wz;

      // Subtle color gradient blending corridor AO -> valley -> sunlit hillside ridges
      const elevMix = THREE.MathUtils.clamp((wy + 4) / (hillAmp + 8), 0, 1);
      tmpCol.copy(colValley).lerp(colRidge, elevMix);
      tmpCol.lerp(colCorridor, (1 - smoothOut) * 0.55);
      colors[ptr] = tmpCol.r;
      colors[ptr + 1] = tmpCol.g;
      colors[ptr + 2] = tmpCol.b;

      uvs[uvPtr] = wx * 0.032;
      uvs[uvPtr + 1] = wz * 0.032;

      ptr += 3;
      uvPtr += 2;
    }
  }

  // Exact O(log segs) Spline-to-Grid anti-clipping sweep across centerline, road, curbs, full verges, barrier shoulders, and pit lane
  const nTrack = spatial.n;
  const pitConfig = getPitCorridorConfig(themeId);
  const rLeftArr = options?.sampleRunoffLeft;
  const rRightArr = options?.sampleRunoffRight;
  const pitStartIdx = Math.floor(nTrack * pitConfig.entryOpenStart);
  const pitEndIdx = Math.ceil(nTrack * pitConfig.exitOpenEnd);
  const clampGridPoint = (wx: number, wz: number, roadY: number) => {
    if (wx < gridX[0] || wx > gridX[segs] || wz < gridZ[0] || wz > gridZ[segs]) return;
    let loX = 0;
    let hiX = segs;
    while (hiX - loX > 1) {
      const mid = (loX + hiX) >> 1;
      if (gridX[mid] <= wx) loX = mid;
      else hiX = mid;
    }
    let loZ = 0;
    let hiZ = segs;
    while (hiZ - loZ > 1) {
      const mid = (loZ + hiZ) >> 1;
      if (gridZ[mid] <= wz) loZ = mid;
      else hiZ = mid;
    }

    const fu = (wx - gridX[loX]) / Math.max(1e-6, gridX[loX + 1] - gridX[loX]);
    const fv = (wz - gridZ[loZ]) / Math.max(1e-6, gridZ[loZ + 1] - gridZ[loZ]);
    const aIdx = loZ * stride + loX;
    const bIdx = aIdx + 1;
    const cIdx = aIdx + stride;
    const dIdx = cIdx + 1;

    let v0: number, v1: number, v2: number;
    let w0: number, w1: number, w2: number;
    if (fu + fv <= 1) {
      v0 = aIdx;
      v1 = cIdx;
      v2 = bIdx;
      w0 = 1 - fu - fv;
      w1 = fv;
      w2 = fu;
    } else {
      v0 = bIdx;
      v1 = cIdx;
      v2 = dIdx;
      w0 = 1 - fv;
      w1 = 1 - fu;
      w2 = fu + fv - 1;
    }

    const targetMaxY = roadY - 0.14;
    for (let iter = 0; iter < 3; iter++) {
      const y0 = gridY[v0];
      const y1 = gridY[v1];
      const y2 = gridY[v2];
      const triY = y0 * w0 + y1 * w1 + y2 * w2;
      if (triY <= targetMaxY + 1e-4) break;

      let highW = 0;
      if (y0 > targetMaxY) highW += w0;
      if (y1 > targetMaxY) highW += w1;
      if (y2 > targetMaxY) highW += w2;
      if (highW <= 1e-5) break;

      const drop = (triY - targetMaxY) / highW;
      if (y0 > targetMaxY) gridY[v0] = Math.max(targetMaxY, y0 - drop * 1.04);
      if (y1 > targetMaxY) gridY[v1] = Math.max(targetMaxY, y1 - drop * 1.04);
      if (y2 > targetMaxY) gridY[v2] = Math.max(targetMaxY, y2 - drop * 1.04);
    }
  };

  const curbLat = halfW + curbW;
  for (let pass = 0; pass < 4; pass++) {
    for (let s = 0; s < nTrack * 4; s++) {
      const i = s >> 2;
      const u = (s & 3) * 0.25;
      const next = (i + 1) % nTrack;
      const ptA = samplePoints[i];
      const ptB = samplePoints[next];
      const rightA = sampleBinormals[i];
      const rightB = sampleBinormals[next];

      const px = ptA.x + (ptB.x - ptA.x) * u;
      const py = ptA.y + (ptB.y - ptA.y) * u;
      const pz = ptA.z + (ptB.z - ptA.z) * u;
      const rx = rightA.x + (rightB.x - rightA.x) * u;
      const ry = rightA.y + (rightB.y - rightA.y) * u;
      const rz = rightA.z + (rightB.z - rightA.z) * u;

      const rL = rLeftArr ? THREE.MathUtils.lerp(rLeftArr[i], rLeftArr[next], u) : 0;
      const rR = rRightArr ? THREE.MathUtils.lerp(rRightArr[i], rRightArr[next], u) : 0;

      clampGridPoint(px, pz, py);
      clampGridPoint(px - rx * (halfW * 0.5), pz - rz * (halfW * 0.5), py - ry * (halfW * 0.5));
      clampGridPoint(px + rx * (halfW * 0.5), pz + rz * (halfW * 0.5), py + ry * (halfW * 0.5));
      clampGridPoint(px - rx * halfW, pz - rz * halfW, py - ry * halfW);
      clampGridPoint(px + rx * halfW, pz + rz * halfW, py + ry * halfW);
      clampGridPoint(px - rx * curbLat, pz - rz * curbLat, py - ry * curbLat);
      clampGridPoint(px + rx * curbLat, pz + rz * curbLat, py + ry * curbLat);
      if (rL > 0.05) {
        for (const frac of [0.33, 0.67, 1.0]) {
          const lat = -(curbLat + rL * frac);
          clampGridPoint(px + rx * lat, pz + rz * lat, py + ry * lat);
        }
        const shL = -(curbLat + rL + 0.9);
        clampGridPoint(px + rx * shL, pz + rz * shL, py - ry * (curbLat + rL));
      }
      if (rR > 0.05) {
        for (const frac of [0.33, 0.67, 1.0]) {
          const lat = curbLat + rR * frac;
          clampGridPoint(px + rx * lat, pz + rz * lat, py + ry * lat);
        }
        const shR = curbLat + rR + 0.9;
        clampGridPoint(px + rx * shR, pz + rz * shR, py + ry * (curbLat + rR));
      }
      if (pitLaneOffset !== 0 && i >= pitStartIdx && i <= pitEndIdx) {
        const tPit = (i + u) / nTrack;
        const mP = samplePitRibbonMetrics(halfW, curbW, pitLaneOffset, tPit, pitConfig);
        if (mP.pitBlend > 0.02) {
          const pitSplineY = py + 0.02;
          const outLat = mP.outerBarrierLat - 0.35;
          const inLat = mP.innerEdgeLat + 0.2;
          for (const frac of [0, 0.33, 0.67, 1.0]) {
            const pLat = THREE.MathUtils.lerp(outLat, inLat, frac);
            const pTrackY = py + ry * THREE.MathUtils.clamp(pLat, -(halfW + curbW), halfW);
            clampGridPoint(
              px + rx * pLat,
              pz + rz * pLat,
              THREE.MathUtils.lerp(pTrackY, pitSplineY, mP.pitBlend)
            );
          }
        }
      }
    }
  }

  // Post-clamp triangle-level barycentric anti-clipping guard (pruned by centroid bounding radius)
  const triEdgeSamples: [number, number, number][] = [
    [1.0, 0.0, 0.0],
    [0.0, 1.0, 0.0],
    [0.0, 0.0, 1.0],
    [0.92, 0.08, 0.0],
    [0.08, 0.92, 0.0],
    [0.92, 0.0, 0.08],
    [0.08, 0.0, 0.92],
    [0.0, 0.92, 0.08],
    [0.0, 0.08, 0.92],
    [0.75, 0.25, 0.0],
    [0.25, 0.75, 0.0],
    [0.75, 0.0, 0.25],
    [0.25, 0.0, 0.75],
    [0.0, 0.75, 0.25],
    [0.0, 0.25, 0.75],
    [0.5, 0.5, 0.0],
    [0.5, 0.0, 0.5],
    [0.0, 0.5, 0.5],
  ];
  const clampTriSample = (
    v0: number,
    v1: number,
    v2: number,
    w0: number,
    w1: number,
    w2: number,
    targetMaxY: number
  ) => {
    for (let iter = 0; iter < 3; iter++) {
      const y0 = gridY[v0];
      const y1 = gridY[v1];
      const y2 = gridY[v2];
      const triY = y0 * w0 + y1 * w1 + y2 * w2;
      if (triY <= targetMaxY + 1e-4) break;

      let highWeight = 0;
      if (y0 > targetMaxY) highWeight += w0;
      if (y1 > targetMaxY) highWeight += w1;
      if (y2 > targetMaxY) highWeight += w2;
      if (highWeight <= 1e-5) break;

      const drop = (triY - targetMaxY) / highWeight;
      if (y0 > targetMaxY) gridY[v0] = Math.max(targetMaxY, y0 - drop * 1.03);
      if (y1 > targetMaxY) gridY[v1] = Math.max(targetMaxY, y1 - drop * 1.03);
      if (y2 > targetMaxY) gridY[v2] = Math.max(targetMaxY, y2 - drop * 1.03);
    }
  };
  const clampTriangleIfClipping = (v0: number, v1: number, v2: number, hint: number) => {
    const x0 = positions[v0 * 3];
    const z0 = positions[v0 * 3 + 2];
    const x1 = positions[v1 * 3];
    const z1 = positions[v1 * 3 + 2];
    const x2 = positions[v2 * 3];
    const z2 = positions[v2 * 3 + 2];

    const cx = (x0 + x1 + x2) * (1 / 3);
    const cz = (z0 + z1 + z2) * (1 / 3);
    const cc = queryClosestSplineCorridor(
      cx,
      cz,
      samplePoints,
      halfW,
      curbW,
      sampleBinormals,
      pitLaneOffset,
      options?.sampleRunoffLeft,
      options?.sampleRunoffRight,
      hint,
      pitFlatY,
      pitConfig
    );
    const triRadius = Math.sqrt(
      Math.max(
        (x0 - cx) * (x0 - cx) + (z0 - cz) * (z0 - cz),
        (x1 - cx) * (x1 - cx) + (z1 - cz) * (z1 - cz),
        (x2 - cx) * (x2 - cx) + (z2 - cz) * (z2 - cz)
      )
    );
    if (cc.edgeClearance > triRadius + 4.0) return;
    const maxTriY = Math.max(gridY[v0], gridY[v1], gridY[v2]);
    if (maxTriY <= cc.asphaltY - 4.0) return;
    if (cc.edgeClearance <= 0.0) {
      clampTriSample(v0, v1, v2, 1 / 3, 1 / 3, 1 / 3, cc.asphaltY - 0.16);
    }

    for (let s = 0; s < triEdgeSamples.length; s++) {
      const [w0, w1, w2] = triEdgeSamples[s];
      const preTriY = gridY[v0] * w0 + gridY[v1] * w1 + gridY[v2] * w2;
      if (preTriY <= cc.asphaltY - 4.0) continue;
      const sx = x0 * w0 + x1 * w1 + x2 * w2;
      const sz = z0 * w0 + z1 * w1 + z2 * w2;

      const c = queryClosestSplineCorridor(
        sx,
        sz,
        samplePoints,
        halfW,
        curbW,
        sampleBinormals,
        pitLaneOffset,
        options?.sampleRunoffLeft,
        options?.sampleRunoffRight,
        cc.closestIdx,
        pitFlatY,
        pitConfig
      );
      if (c.edgeClearance > 0.0) continue;
      clampTriSample(v0, v1, v2, w0, w1, w2, c.asphaltY - 0.16);
    }
  };

  for (let iz = 0; iz < segs; iz++) {
    const zMid = 0.5 * (gridZ[iz] + gridZ[iz + 1]);
    for (let ix = 0; ix < segs; ix++) {
      const xMid = 0.5 * (gridX[ix] + gridX[ix + 1]);
      const cell =
        getGridCellSegments(spatial, xMid, zMid) ||
        getGridCellSegments(spatial, gridX[ix], gridZ[iz]) ||
        getGridCellSegments(spatial, gridX[ix + 1], gridZ[iz]) ||
        getGridCellSegments(spatial, gridX[ix], gridZ[iz + 1]) ||
        getGridCellSegments(spatial, gridX[ix + 1], gridZ[iz + 1]);
      if (!cell || cell.length === 0) continue;

      const a = iz * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      const hint = vertHintIdx[a];
      clampTriangleIfClipping(a, c, b, hint);
      clampTriangleIfClipping(b, c, d, hint);
    }
  }

  for (let v = 0; v < vertCount; v++) {
    positions[v * 3 + 1] = gridY[v];
  }

  const indices: number[] = [];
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

  const terrainTex = createGroundTerrainTexture(themeId, {
    texSize: options?.texSize ?? 512,
    anisotropy: options?.anisotropy ?? 8,
  });
  terrainTex.repeat.set(1, 1);
  const mat = new THREE.MeshStandardMaterial({
    map: terrainTex,
    vertexColors: true,
    roughness: isUrbanHarbor ? 0.78 : 0.93,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'track_terrain_relief';
  mesh.receiveShadow = true;
  mesh.userData.terrainGrid = { segs, gridX, gridZ, gridY } satisfies TerrainMeshGridData;
  mesh.updateMatrix();
  mesh.matrixAutoUpdate = false;
  markPerfCategory(mesh, 'terrain');
  return mesh;
}

/**
 * Procedural tangent-space water ripple normal map for glossy lake/harbor/marina reflections.
 */
export function createWaterNormalTexture(size: number = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const twoPi = Math.PI * 2;
  for (let y = 0; y < size; y++) {
    const ny = (y / size) * twoPi;
    for (let x = 0; x < size; x++) {
      const nx = (x / size) * twoPi;
      const dx =
        Math.cos(nx * 4 + Math.sin(ny * 3) * 0.6) * 0.35 +
        Math.cos(nx * 9 - ny * 7) * 0.2;
      const dy =
        Math.sin(ny * 5 + Math.cos(nx * 3) * 0.6) * 0.35 +
        Math.sin(ny * 8 + nx * 6) * 0.2;
      const idx = (y * size + x) * 4;
      d[idx] = Math.round(128 + dx * 85);
      d[idx + 1] = Math.round(128 + dy * 85);
      d[idx + 2] = 245;
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  return tex;
}

export type VegetationLodTier = 'high' | 'medium' | 'low';

/**
 * Procedural furrowed tree bark texture with organic plates, sinuous cracks, knots, and ringed palm option.
 */
export function createBarkTexture(
  variant: 'broadleaf' | 'pine' | 'palm' = 'broadleaf',
  size = 256
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const s = size / 256;

  if (variant === 'palm') {
    ctx.fillStyle = '#73573d';
    ctx.fillRect(0, 0, size, size);
    const rings = 14;
    const ringH = size / rings;
    for (let r = 0; r < rings; r++) {
      const y = r * ringH;
      const grad = ctx.createLinearGradient(0, y, 0, y + ringH);
      grad.addColorStop(0, '#463222');
      grad.addColorStop(0.22, '#8b6a4b');
      grad.addColorStop(0.75, '#6a4e36');
      grad.addColorStop(1, '#3d2a1b');
      ctx.fillStyle = grad;
      ctx.fillRect(0, y, size, ringH);

      // Diagonal diamond-like frond scar indentations
      ctx.strokeStyle = 'rgba(32, 20, 10, 0.45)';
      ctx.lineWidth = Math.max(1, 1.8 * s);
      ctx.beginPath();
      ctx.moveTo(0, y + ringH * 0.25);
      for (let x = 0; x <= size; x += 16 * s) {
        ctx.lineTo(x, y + ringH * (0.2 + Math.sin(x * 0.08 + r) * 0.14));
      }
      ctx.stroke();
    }
    for (let f = 0; f < 420; f++) {
      ctx.fillStyle = f % 2 === 0 ? 'rgba(28, 18, 9, 0.26)' : 'rgba(182, 148, 112, 0.18)';
      ctx.fillRect((f * 47) % size, (f * 89) % size, 1.8 * s, 10 * s);
    }
  } else {
    const isPine = variant === 'pine';
    ctx.fillStyle = isPine ? '#543524' : '#583f2b';
    ctx.fillRect(0, 0, size, size);

    // Sinuous vertical bark ridges & deep irregular crevices
    for (let ridge = 0; ridge < 34; ridge++) {
      const baseX = (ridge / 34) * size;
      const w = (4 + (ridge % 4) * 2.5) * s;
      ctx.strokeStyle = ridge % 2 === 0 ? (isPine ? '#6d442d' : '#6f523a') : '#382416';
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(baseX, 0);
      for (let y = 0; y <= size; y += 16 * s) {
        const wave = Math.sin(y * 0.045 + ridge * 1.3) * 5.5 * s + Math.cos(y * 0.11 - ridge) * 2.2 * s;
        ctx.lineTo(baseX + wave, y);
      }
      ctx.stroke();
    }

    // Deep dark vertical bark fissures
    for (let crack = 0; crack < 48; crack++) {
      const cx = ((crack * 53) % size);
      const cy = ((crack * 97) % size);
      const len = (18 + (crack % 5) * 14) * s;
      ctx.strokeStyle = 'rgba(18, 10, 5, 0.55)';
      ctx.lineWidth = (1.2 + (crack % 3) * 0.7) * s;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.quadraticCurveTo(
        cx + Math.sin(crack * 2.1) * 6 * s,
        cy + len * 0.5,
        cx + Math.cos(crack * 1.4) * 4 * s,
        cy + len
      );
      ctx.stroke();
    }

    // Horizontal lenticels, bark plates & subtle moss/lichen flecks
    for (let k = 0; k < 280; k++) {
      const kx = (k * 37) % size;
      const ky = (k * 73) % size;
      if (k % 17 === 0) {
        ctx.fillStyle = 'rgba(84, 108, 62, 0.24)'; // subtle moss/lichen fleck
        ctx.beginPath();
        ctx.ellipse(kx, ky, 4.5 * s, 2.8 * s, (k % 5) * 0.4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = k % 2 === 0 ? 'rgba(22, 12, 6, 0.34)' : 'rgba(155, 120, 86, 0.2)';
        ctx.fillRect(kx, ky, (2 + (k % 3)) * s, (6 + (k % 4) * 3) * s);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.5, 2.0);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural foliage cluster texture with crisp alpha cutout silhouettes, leaf veins & depth shading.
 * Designed for crossed leaf cards (`alphaTest: 0.42`, `DoubleSide`) with `vertexColors` + `instanceColor`.
 */
export function createFoliageLeafTexture(
  style: 'broadleaf' | 'conifer' | 'palm' | 'shrub' | 'sakura' = 'broadleaf',
  size = 256
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);
  const s = size / 256;

  if (style === 'palm') {
    // Pinnate palm frond texture along V (y = 0..size) with serrated arched leaflets on left & right of rachis
    const cx = size * 0.5;
    // Central rachis rib
    ctx.strokeStyle = '#d4e8b4';
    ctx.lineWidth = 4.5 * s;
    ctx.beginPath();
    ctx.moveTo(cx, size);
    ctx.lineTo(cx, 6 * s);
    ctx.stroke();

    const pairs = 22;
    for (let p = 0; p < pairs; p++) {
      const t = 0.05 + (p / pairs) * 0.9;
      const py = size * (1 - t);
      const span = Math.sin(Math.pow(t, 0.65) * Math.PI * 0.94) * (size * 0.46);
      const leafW = (5.5 + (1 - t) * 3.5) * s;
      const shade = Math.round(170 + t * 75);
      const col = `rgb(${Math.round(shade * 0.88)}, ${shade}, ${Math.round(shade * 0.82)})`;
      const darkCol = `rgb(${Math.round(shade * 0.62)}, ${Math.round(shade * 0.74)}, ${Math.round(shade * 0.56)})`;

      [-1, 1].forEach((side) => {
        ctx.fillStyle = p % 2 === 0 ? col : darkCol;
        ctx.beginPath();
        ctx.moveTo(cx, py + leafW * 0.5);
        ctx.quadraticCurveTo(
          cx + side * span * 0.55,
          py - 12 * s,
          cx + side * span,
          py + 8 * s
        );
        ctx.quadraticCurveTo(
          cx + side * span * 0.5,
          py - 2 * s,
          cx,
          py - leafW * 0.45
        );
        ctx.closePath();
        ctx.fill();
      });
    }
  } else if (style === 'conifer') {
    // Radiating pine/spruce needle sprays
    const cx = size * 0.5;
    const cy = size * 0.55;
    for (let b = 0; b < 14; b++) {
      const ang = -Math.PI * 0.95 + (b / 13) * Math.PI * 1.9;
      const len = (54 + (b % 3) * 18) * s;
      const ex = cx + Math.cos(ang) * len;
      const ey = cy + Math.sin(ang) * len * 0.85;
      ctx.strokeStyle = '#9ca88f';
      ctx.lineWidth = 2.5 * s;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      for (let n = 0; n < 18; n++) {
        const nt = 0.15 + (n / 17) * 0.85;
        const nx = cx + (ex - cx) * nt;
        const ny = cy + (ey - cy) * nt;
        const nLen = (11 + (1 - nt) * 8) * s;
        const tone = Math.round(145 + nt * 95);
        ctx.strokeStyle = `rgb(${Math.round(tone * 0.86)}, ${tone}, ${Math.round(tone * 0.88)})`;
        ctx.lineWidth = 2.2 * s;
        [-1, 1].forEach((side) => {
          const nAng = ang + side * 0.55;
          ctx.beginPath();
          ctx.moveTo(nx, ny);
          ctx.lineTo(nx + Math.cos(nAng) * nLen, ny + Math.sin(nAng) * nLen);
          ctx.stroke();
        });
      }
    }
  } else {
    // Broadleaf / Shrub / Sakura multi-layered leaf cluster (neutral bright albedo for rich instanceColor tinting)
    const cx = size * 0.5;
    const cy = size * 0.5;
    const leafCount = style === 'shrub' ? 58 : style === 'sakura' ? 62 : 54;
    const isSakura = style === 'sakura';

    // Subtle twig stems inside cluster
    ctx.strokeStyle = 'rgba(110, 92, 72, 0.85)';
    ctx.lineWidth = 2.8 * s;
    for (let tw = 0; tw < 6; tw++) {
      const tang = (tw / 6) * Math.PI * 2 + 0.3;
      ctx.beginPath();
      ctx.moveTo(cx, cy + 12 * s);
      ctx.lineTo(cx + Math.cos(tang) * 68 * s, cy + Math.sin(tang) * 68 * s);
      ctx.stroke();
    }

    for (let i = 0; i < leafCount; i++) {
      const ring = i / leafCount;
      const ang = i * 2.399963; // golden angle phyllotaxis
      const rad = Math.sqrt(ring) * (size * 0.36);
      const lx = cx + Math.cos(ang) * rad;
      const ly = cy + Math.sin(ang) * rad;
      const leafSize = (style === 'shrub' ? 18 : 22) * (0.85 + ((i * 7) % 5) * 0.09) * s;
      const leafRot = ang + ((i % 3) - 1) * 0.35;

      // Inner leaves darker (ambient occlusion), outer leaves brighter sunlit tips
      const lum = Math.round(148 + ring * 102);
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(leafRot);

      if (isSakura && i % 3 !== 0) {
        // 5-petal blossom cluster
        ctx.fillStyle = `rgb(${lum}, ${Math.round(lum * 0.94)}, ${Math.round(lum * 0.97)})`;
        for (let p = 0; p < 5; p++) {
          const pa = (p / 5) * Math.PI * 2;
          ctx.beginPath();
          ctx.ellipse(
            Math.cos(pa) * leafSize * 0.36,
            Math.sin(pa) * leafSize * 0.36,
            leafSize * 0.36,
            leafSize * 0.24,
            pa,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
      } else {
        // Pointed organic leaf silhouette
        ctx.fillStyle = `rgb(${Math.round(lum * 0.92)}, ${lum}, ${Math.round(lum * 0.88)})`;
        ctx.beginPath();
        ctx.moveTo(-leafSize * 0.55, 0);
        ctx.quadraticCurveTo(0, -leafSize * 0.48, leafSize * 0.65, 0);
        ctx.quadraticCurveTo(0, leafSize * 0.48, -leafSize * 0.55, 0);
        ctx.closePath();
        ctx.fill();

        // Midrib vein highlight
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.14 + ring * 0.14})`;
        ctx.lineWidth = Math.max(1, 1.2 * s);
        ctx.beginPath();
        ctx.moveTo(-leafSize * 0.4, 0);
        ctx.lineTo(leafSize * 0.48, 0);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural galvanized steel diamond-mesh catch-fence texture with alpha channel (replaces flat wireframe).
 */
export function createCatchFenceTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(203, 213, 225, 0.85)';
  ctx.lineWidth = 2.2;
  const step = 16;
  for (let i = -size; i < size * 2; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i, size);
    ctx.lineTo(i + size, 0);
    ctx.stroke();
  }
  // Horizontal tension steel cables
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.95)';
  ctx.lineWidth = 3;
  [18, 64, 110].forEach((y) => {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural tiered grandstand seat rows & concrete walkway texture.
 */
export function createGrandstandSeatTexture(seatColorHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, y, 256, 10);
    ctx.fillStyle = seatColorHex;
    for (let x = 4; x < 256; x += 16) {
      ctx.fillRect(x, y + 11, 12, 16);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(0, y + 10, 256, 2);
  }
  // Concrete stair aisles
  ctx.fillStyle = '#64748b';
  ctx.fillRect(118, 0, 20, 256);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(116, 0, 2, 256);
  ctx.fillRect(138, 0, 2, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural architectural facade with glass curtain windows, metallic mullions & panel seams.
 */
export function createModernFacadeTexture(
  wallHex: string,
  glassHex: string,
  accentHex: string,
  litWindows: boolean
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = wallHex;
  ctx.fillRect(0, 0, 256, 256);

  // Architectural cladding seams
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.lineWidth = 2;
  for (let x = 0; x < 256; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }

  for (let row = 0; row < 4; row++) {
    const wy = 18 + row * 60;
    for (let col = 0; col < 6; col++) {
      const wx = 12 + col * 40;
      const isLit = litWindows && ((row * 7 + col * 3) % 3 !== 0);
      ctx.fillStyle = isLit ? '#bae6fd' : glassHex;
      ctx.fillRect(wx, wy, 28, 38);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(wx + 2, wy + 2, 10, 34);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.strokeRect(wx, wy, 28, 38);
    }
  }

  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 256, 10);
  ctx.fillRect(0, 246, 256, 10);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Sculpted mountain ridge geometry with multi-octave silhouette noise and elevation vertex coloring
 * (replaces blocky 7-sided cone pyramids).
 */
export function createSculptedMountainGeometry(themeId: string): THREE.BufferGeometry {
  // Broad ridge massif (non-pointy top + elongated multi-peak shoulders) so horizon looks natural
  const geo = new THREE.CylinderGeometry(24, 138, 108, 28, 10, false);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);

  const isAlpine = themeId === 'red_bull_ring' || themeId === 'spa' || themeId === 'nurburgring';
  const isDesert = themeId === 'yas_marina' || themeId === 'cota' || themeId === 'zandvoort';

  const colBase = new THREE.Color(isDesert ? '#6b563c' : isAlpine ? '#27382b' : '#2b3d2d');
  const colMid = new THREE.Color(isDesert ? '#826a4b' : '#46515c');
  const colPeak = new THREE.Color(isAlpine ? '#c8cfd6' : isDesert ? '#9c8360' : '#5e6a75');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const hNorm = THREE.MathUtils.clamp((y + 54) / 108, 0, 1);
    const angle = Math.atan2(z, x);

    // Elongate horizontally into a natural mountain ridge rather than circular volcano/cone
    x *= 1.48;
    z *= 0.88;

    const ridgeNoise =
      Math.sin(angle * 2.0 + hNorm * 1.4) * 0.24 +
      Math.cos(angle * 4.0 - hNorm * 2.8) * 0.16 +
      Math.sin(angle * 7.0) * 0.08;

    const radialBoost = 1.0 + ridgeNoise * (1.0 - hNorm * 0.45);
    x *= radialBoost;
    z *= radialBoost;

    // Asymmetric undulating ridge crest & shoulder peaks across the top cap
    const ridgeCrest =
      Math.sin(x * 0.038 + 0.6) * 14.0 +
      Math.cos(x * 0.082 - z * 0.04) * 7.5 +
      Math.sin(angle * 3.0) * 5.0;
    if (hNorm > 0.15) {
      y += ridgeCrest * Math.pow(hNorm, 1.35);
    }

    pos.setXYZ(i, x, y, z);

    const finalH = THREE.MathUtils.clamp((y + 54) / 118, 0, 1);
    if (finalH < 0.5) {
      tmp.lerpColors(colBase, colMid, finalH / 0.5);
    } else {
      tmp.lerpColors(colMid, colPeak, (finalH - 0.5) / 0.5);
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

function mergeBufferGeometriesWithColor(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const nonIndexed = parts.map((g) => (g.index ? g.toNonIndexed() : g));
  let totalVerts = 0;
  nonIndexed.forEach((g) => {
    totalVerts += g.attributes.position.count;
  });
  const positions = new Float32Array(totalVerts * 3);
  const colors = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  let offset = 0;
  nonIndexed.forEach((g, idx) => {
    const pos = g.attributes.position as THREE.BufferAttribute;
    const col = g.attributes.color as THREE.BufferAttribute | undefined;
    const uv = g.attributes.uv as THREE.BufferAttribute | undefined;
    positions.set(pos.array as Float32Array, offset * 3);
    if (col) {
      colors.set(col.array as Float32Array, offset * 3);
    } else {
      for (let v = 0; v < pos.count; v++) {
        colors[(offset + v) * 3] = 0.88;
        colors[(offset + v) * 3 + 1] = 0.88;
        colors[(offset + v) * 3 + 2] = 0.88;
      }
    }
    if (uv) {
      uvs.set(uv.array as Float32Array, offset * 2);
    }
    offset += pos.count;
    if (g !== parts[idx]) g.dispose();
  });
  parts.forEach((p) => p.dispose());
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  out.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  out.computeVertexNormals();
  out.computeBoundingSphere();
  return out;
}

/**
 * Natural irregular 3D tree trunk with fluted buttress roots, crooked organic bend,
 * bark-knot bumps, UV mapping, and forked upper boughs (centered vertically at y = 0).
 */
export function createOrganicTreeTrunkGeometry(
  height = 3.3,
  rTop = 0.34,
  rBot = 0.62,
  detail: VegetationLodTier = 'high'
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const radSegs = detail === 'high' ? 9 : detail === 'medium' ? 7 : 5;
  const hSegs = detail === 'high' ? 6 : detail === 'medium' ? 4 : 2;
  const mainStem = new THREE.CylinderGeometry(rTop, rBot, height, radSegs, hSegs);
  const mainPos = mainStem.attributes.position as THREE.BufferAttribute;
  const mainCols = new Float32Array(mainPos.count * 3);

  for (let i = 0; i < mainPos.count; i++) {
    const y = mainPos.getY(i);
    const x = mainPos.getX(i);
    const z = mainPos.getZ(i);
    const ang = Math.atan2(z, x);
    const hNorm = THREE.MathUtils.clamp((y + height * 0.5) / height, 0, 1);

    // Fluted buttress root flare near base + organic trunk knots & taper irregularities
    const rootRib = 1.0 + Math.sin(ang * 4.0 + 0.6) * 0.28 + Math.cos(ang * 3.0 - 0.9) * 0.16;
    const flare = hNorm < 0.28 ? 1.0 + Math.pow((0.28 - hNorm) / 0.28, 1.35) * 0.58 * rootRib : 1.0;
    const knotBump =
      detail === 'low'
        ? 1.0
        : 1.0 +
          Math.sin(hNorm * 11.0 + ang * 2.0) * 0.08 +
          Math.cos(hNorm * 7.0 - ang * 3.0) * 0.06;

    // Crooked natural S-curve lean
    const bendX = Math.sin(hNorm * Math.PI * 1.15) * 0.14 + Math.sin(hNorm * 5.2) * 0.035;
    const bendZ = Math.cos(hNorm * Math.PI * 0.95) * 0.09 - 0.06;
    mainPos.setXYZ(i, x * flare * knotBump + bendX, y, z * flare * knotBump + bendZ);

    const ao = THREE.MathUtils.clamp(0.68 + hNorm * 0.28 - (hNorm > 0.78 ? (hNorm - 0.78) * 0.75 : 0), 0.52, 1.0);
    mainCols[i * 3] = ao;
    mainCols[i * 3 + 1] = ao;
    mainCols[i * 3 + 2] = ao;
  }
  mainStem.setAttribute('color', new THREE.BufferAttribute(mainCols, 3));
  parts.push(mainStem);

  if (detail !== 'low') {
    const branchSpecs =
      detail === 'high'
        ? [
            { ang: 0.22, tilt: 0.54, len: 0.46, yFrac: 0.25 },
            { ang: 1.95, tilt: 0.48, len: 0.42, yFrac: 0.30 },
            { ang: 3.65, tilt: 0.58, len: 0.45, yFrac: 0.22 },
            { ang: 5.15, tilt: 0.44, len: 0.36, yFrac: 0.34 },
          ]
        : [
            { ang: 0.3, tilt: 0.52, len: 0.44, yFrac: 0.27 },
            { ang: 2.35, tilt: 0.50, len: 0.42, yFrac: 0.29 },
            { ang: 4.45, tilt: 0.55, len: 0.40, yFrac: 0.25 },
          ];
    const bRadSegs = detail === 'high' ? 6 : 5;
    branchSpecs.forEach((b, idx) => {
      const bLen = height * b.len;
      const branch = new THREE.CylinderGeometry(rTop * 0.28, rTop * 0.58, bLen, bRadSegs, 2);
      const bPos = branch.attributes.position as THREE.BufferAttribute;
      for (let v = 0; v < bPos.count; v++) {
        const by = bPos.getY(v);
        const bh = THREE.MathUtils.clamp((by + bLen * 0.5) / bLen, 0, 1);
        bPos.setX(v, bPos.getX(v) + Math.sin(bh * Math.PI) * 0.06 * (idx % 2 === 0 ? 1 : -1));
      }
      branch.translate(0, bLen * 0.5, 0);
      branch.rotateZ(b.tilt);
      branch.rotateY(b.ang);
      branch.translate(0, height * b.yFrac, 0);
      parts.push(branch);
    });
  }

  return mergeBufferGeometriesWithColor(parts);
}

/**
 * Curved ringed coastal palm trunk geometry with root flare & crownshaft collar (centered at y = 0).
 */
export function createPalmTrunkGeometry(
  height = 6.8,
  rTop = 0.2,
  rBot = 0.44,
  detail: VegetationLodTier = 'high'
): THREE.BufferGeometry {
  const radSegs = detail === 'high' ? 8 : detail === 'medium' ? 6 : 5;
  const hSegs = detail === 'high' ? 12 : detail === 'medium' ? 7 : 3;
  const stem = new THREE.CylinderGeometry(rTop, rBot, height, radSegs, hSegs);
  const pos = stem.attributes.position as THREE.BufferAttribute;
  const cols = new Float32Array(pos.count * 3);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const hNorm = THREE.MathUtils.clamp((y + height * 0.5) / height, 0, 1);
    const flare = hNorm < 0.18 ? 1.0 + Math.pow((0.18 - hNorm) / 0.18, 1.4) * 0.48 : 1.0;
    const ringStep = detail === 'low' ? 1.0 : 1.0 + Math.sin(hNorm * hSegs * Math.PI * 2.0) * 0.065;
    const collar = hNorm > 0.9 ? 1.0 + (hNorm - 0.9) * 1.4 : 1.0;
    const sweepX = Math.pow(hNorm, 1.55) * 0.34;
    const sweepZ = Math.sin(hNorm * Math.PI) * 0.16;
    pos.setXYZ(i, x * flare * ringStep * collar + sweepX, y, z * flare * ringStep * collar + sweepZ);

    const shade = THREE.MathUtils.clamp(0.72 + hNorm * 0.26 - (hNorm > 0.92 ? 0.14 : 0), 0.55, 1.0);
    cols[i * 3] = shade;
    cols[i * 3 + 1] = shade;
    cols[i * 3 + 2] = shade;
  }
  stem.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  stem.computeVertexNormals();
  stem.computeBoundingSphere();
  return stem;
}

/**
 * Multi-layered organic 3D deciduous canopy with inner shaded core + overlapping
 * vertex-jittered foliage sub-lobes & ambient occlusion shading.
 */
export function createOrganicTreeCrownGeometry(
  detail: VegetationLodTier = 'high'
): THREE.BufferGeometry {
  const clusters =
    detail === 'high'
      ? [
          { x: 0, y: 0.25, z: 0, r: 1.95, sx: 1.12, sy: 0.92, sz: 1.12, sub: 2, tint: 0.82 },
          { x: -1.48, y: -0.35, z: 0.88, r: 1.48, sx: 1.12, sy: 0.84, sz: 1.08, sub: 1, tint: 0.94 },
          { x: 1.52, y: -0.22, z: 0.74, r: 1.44, sx: 1.08, sy: 0.88, sz: 1.1, sub: 1, tint: 0.98 },
          { x: 0.26, y: -0.36, z: -1.48, r: 1.54, sx: 1.14, sy: 0.84, sz: 1.05, sub: 1, tint: 0.91 },
          { x: -0.82, y: 0.72, z: -0.88, r: 1.32, sx: 1.08, sy: 0.92, sz: 1.05, sub: 1, tint: 1.02 },
          { x: 0.88, y: 0.84, z: -0.35, r: 1.24, sx: 1.05, sy: 0.94, sz: 1.06, sub: 1, tint: 1.05 },
          { x: -0.36, y: 1.42, z: 0.36, r: 1.26, sx: 1.08, sy: 0.9, sz: 1.06, sub: 1, tint: 1.08 },
          { x: 0.18, y: -0.58, z: 1.38, r: 1.22, sx: 1.15, sy: 0.8, sz: 1.05, sub: 1, tint: 0.89 },
        ]
      : detail === 'medium'
      ? [
          { x: 0, y: 0.35, z: 0, r: 2.02, sx: 1.12, sy: 0.92, sz: 1.12, sub: 1, tint: 0.86 },
          { x: -1.42, y: -0.28, z: 0.82, r: 1.48, sx: 1.1, sy: 0.85, sz: 1.05, sub: 1, tint: 0.95 },
          { x: 1.46, y: -0.2, z: 0.7, r: 1.45, sx: 1.08, sy: 0.88, sz: 1.08, sub: 1, tint: 0.99 },
          { x: 0.24, y: -0.32, z: -1.42, r: 1.52, sx: 1.12, sy: 0.84, sz: 1.05, sub: 1, tint: 0.92 },
          { x: -0.45, y: 1.32, z: -0.28, r: 1.3, sx: 1.06, sy: 0.92, sz: 1.05, sub: 1, tint: 1.06 },
        ]
      : [
          { x: 0, y: 0.35, z: 0, r: 2.15, sx: 1.15, sy: 0.94, sz: 1.14, sub: 0, tint: 0.92 },
          { x: -1.15, y: -0.18, z: 0.65, r: 1.45, sx: 1.08, sy: 0.88, sz: 1.05, sub: 0, tint: 0.98 },
          { x: 1.1, y: 0.15, z: -0.68, r: 1.48, sx: 1.08, sy: 0.9, sz: 1.06, sub: 0, tint: 1.03 },
        ];

  const parts: THREE.BufferGeometry[] = [];
  clusters.forEach((c, cIdx) => {
    const g = new THREE.IcosahedronGeometry(c.r, c.sub);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const cols = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      let z = pos.getZ(i);
      const len = Math.hypot(x, y, z) || 1;
      const nx = x / len;
      const ny = y / len;
      const nz = z / len;
      const leafJitter =
        1.0 +
        Math.sin(nx * 5.8 + cIdx * 1.4) * 0.18 +
        Math.cos(nz * 5.1 - ny * 3.7 + cIdx * 0.7) * 0.15 +
        Math.sin((nx + nz) * 8.4) * 0.07;
      x = x * leafJitter * c.sx + c.x;
      y = y * leafJitter * c.sy + c.y;
      z = z * leafJitter * c.sz + c.z;
      pos.setXYZ(i, x, y, z);

      // Deep inner canopy self-shadowing & bright sunlit outer crown tips + subtle warm/cool leaf shift
      const worldHeightAo = THREE.MathUtils.clamp(0.52 + (y + 1.9) * 0.14, 0.42, 1.08);
      const radialAo = THREE.MathUtils.clamp(0.72 + ny * 0.24, 0.44, 1.08);
      const ao = (worldHeightAo * 0.65 + radialAo * 0.35) * c.tint;
      cols[i * 3] = THREE.MathUtils.clamp(ao * (0.97 + ny * 0.04), 0.36, 1.12);
      cols[i * 3 + 1] = THREE.MathUtils.clamp(ao * (1.0 + ny * 0.03), 0.38, 1.14);
      cols[i * 3 + 2] = THREE.MathUtils.clamp(ao * (0.94 - ny * 0.03), 0.34, 1.06);
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    parts.push(g);
  });
  return mergeBufferGeometriesWithColor(parts);
}

/**
 * Crossed foliage leaf-card shell geometry with UVs mapped for `createFoliageLeafTexture`.
 * Adds airy leaf-silhouette breakup around tree crowns and shrubs on Medium/High/Ultra tiers.
 */
export function createCrossedLeafCardsGeometry(
  style: 'broadleaf' | 'shrub' | 'conifer' = 'broadleaf',
  detail: 'high' | 'medium' = 'high'
): THREE.BufferGeometry {
  const cards =
    style === 'shrub'
      ? [
          { x: 0, y: 0.18, z: 0, w: 1.05, h: 0.92, ry: 0.2, rx: 0.12 },
          { x: 0, y: 0.18, z: 0, w: 1.05, h: 0.92, ry: 1.77, rx: -0.1 },
          { x: -0.35, y: 0.05, z: 0.24, w: 0.78, h: 0.68, ry: 0.85, rx: 0.24 },
          { x: 0.36, y: 0.06, z: -0.2, w: 0.78, h: 0.68, ry: 2.35, rx: -0.22 },
        ]
      : style === 'conifer'
      ? [
          { x: 0, y: -1.6, z: 0, w: 4.5, h: 2.4, ry: 0.15, rx: 0.35 },
          { x: 0, y: -1.6, z: 0, w: 4.5, h: 2.4, ry: 1.72, rx: -0.32 },
          { x: 0, y: -0.1, z: 0, w: 3.6, h: 2.2, ry: 0.78, rx: 0.3 },
          { x: 0, y: -0.1, z: 0, w: 3.6, h: 2.2, ry: 2.35, rx: -0.28 },
          { x: 0, y: 1.4, z: 0, w: 2.5, h: 1.9, ry: 0.4, rx: 0.25 },
        ]
      : detail === 'high'
      ? [
          { x: -1.25, y: 0.0, z: 0.85, w: 2.45, h: 2.2, ry: 0.4, rx: 0.24 },
          { x: -1.25, y: 0.0, z: 0.85, w: 2.45, h: 2.2, ry: 1.97, rx: -0.2 },
          { x: 1.32, y: 0.1, z: 0.68, w: 2.4, h: 2.15, ry: 0.95, rx: 0.22 },
          { x: 1.32, y: 0.1, z: 0.68, w: 2.4, h: 2.15, ry: 2.52, rx: -0.18 },
          { x: 0.18, y: -0.12, z: -1.35, w: 2.5, h: 2.25, ry: 0.12, rx: -0.22 },
          { x: 0.18, y: -0.12, z: -1.35, w: 2.5, h: 2.25, ry: 1.69, rx: 0.2 },
          { x: -0.38, y: 1.55, z: -0.2, w: 2.25, h: 2.0, ry: 0.65, rx: 0.35 },
          { x: -0.38, y: 1.55, z: -0.2, w: 2.25, h: 2.0, ry: 2.22, rx: -0.32 },
          { x: 0.25, y: 0.65, z: 1.1, w: 2.2, h: 1.95, ry: 1.22, rx: 0.18 },
        ]
      : [
          { x: 0, y: 0.45, z: 0, w: 4.3, h: 3.6, ry: 0.35, rx: 0.16 },
          { x: 0, y: 0.45, z: 0, w: 4.3, h: 3.6, ry: 1.92, rx: -0.16 },
          { x: 0, y: 0.85, z: 0, w: 3.6, h: 3.0, ry: 1.12, rx: 0.32 },
        ];

  const parts: THREE.BufferGeometry[] = [];
  cards.forEach((c, idx) => {
    const plane = new THREE.PlaneGeometry(c.w, c.h, 1, 1);
    const pos = plane.attributes.position as THREE.BufferAttribute;
    const cols = new Float32Array(pos.count * 3);
    const baseAo = style === 'shrub' ? 0.92 : c.y > 0.9 ? 1.06 : c.y < 0 ? 0.86 : 0.96;
    for (let i = 0; i < pos.count; i++) {
      const py = pos.getY(i);
      const topBoost = py > 0 ? 1.05 : 0.82;
      const shade = THREE.MathUtils.clamp(baseAo * topBoost * (0.96 + (idx % 3) * 0.03), 0.72, 1.12);
      cols[i * 3] = shade;
      cols[i * 3 + 1] = shade;
      cols[i * 3 + 2] = shade;
    }
    plane.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    plane.rotateX(c.rx);
    plane.rotateY(c.ry);
    plane.translate(c.x, c.y, c.z);
    parts.push(plane);
  });
  return mergeBufferGeometriesWithColor(parts);
}

/**
 * Multi-tier natural 3D conifer pine geometry with staggered irregular drooping bough tiers & canopy AO shading.
 */
export function createLayeredPineCrownGeometry(
  detail: VegetationLodTier = 'high'
): THREE.BufferGeometry {
  const tiers =
    detail === 'high'
      ? [
          { r: 2.52, h: 2.45, y: -2.1, radialSegs: 11, hSegs: 3, boughWaves: 7 },
          { r: 2.12, h: 2.3, y: -0.85, radialSegs: 10, hSegs: 2, boughWaves: 6 },
          { r: 1.68, h: 2.15, y: 0.35, radialSegs: 9, hSegs: 2, boughWaves: 6 },
          { r: 1.24, h: 1.95, y: 1.5, radialSegs: 8, hSegs: 2, boughWaves: 5 },
          { r: 0.78, h: 1.75, y: 2.65, radialSegs: 7, hSegs: 2, boughWaves: 4 },
        ]
      : detail === 'medium'
      ? [
          { r: 2.38, h: 2.55, y: -1.85, radialSegs: 9, hSegs: 2, boughWaves: 7 },
          { r: 1.92, h: 2.35, y: -0.45, radialSegs: 8, hSegs: 2, boughWaves: 6 },
          { r: 1.44, h: 2.15, y: 0.95, radialSegs: 8, hSegs: 1, boughWaves: 5 },
          { r: 0.92, h: 1.85, y: 2.3, radialSegs: 7, hSegs: 1, boughWaves: 4 },
        ]
      : [
          { r: 2.28, h: 3.4, y: -1.1, radialSegs: 6, hSegs: 1, boughWaves: 5 },
          { r: 1.45, h: 3.1, y: 1.35, radialSegs: 6, hSegs: 1, boughWaves: 4 },
        ];

  const parts: THREE.BufferGeometry[] = [];
  tiers.forEach((tier, tIdx) => {
    const cone = new THREE.ConeGeometry(tier.r, tier.h, tier.radialSegs, tier.hSegs);
    cone.translate(0, tier.y, 0);
    const pos = cone.attributes.position as THREE.BufferAttribute;
    const cols = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      let z = pos.getZ(i);
      const ang = Math.atan2(z, x);
      const radial = Math.hypot(x, z);
      const rNorm = THREE.MathUtils.clamp(radial / tier.r, 0, 1);
      // Irregular jagged conifer bough clusters + organic asymmetry + tip droop
      const notch =
        1.0 +
        Math.sin(ang * tier.boughWaves + tIdx * 1.4) * 0.24 * rNorm +
        Math.cos(ang * (tier.boughWaves - 2) - tIdx * 0.8) * 0.1 * rNorm;
      x *= notch;
      z *= notch;
      y -= rNorm * 0.28 + Math.sin(ang * 3.0 + tIdx) * 0.12 * rNorm;
      pos.setXYZ(i, x, y, z);

      const shade = THREE.MathUtils.clamp(
        0.46 + tIdx * 0.085 + (1.0 - rNorm) * 0.14 + (y > tier.y ? 0.22 : -0.04),
        0.38,
        1.08
      );
      cols[i * 3] = shade * 0.96;
      cols[i * 3 + 1] = shade * 1.02;
      cols[i * 3 + 2] = shade * 0.95;
    }
    cone.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    parts.push(cone);
  });
  return mergeBufferGeometriesWithColor(parts);
}

/**
 * Sculpted Mediterranean Italian Cypress conical-columnar foliage geometry with stacked
 * irregular foliage tufts and deep inner-crevice shading (replaces simple smooth cone).
 */
export function createCypressCrownGeometry(
  detail: VegetationLodTier = 'high'
): THREE.BufferGeometry {
  const tufts =
    detail === 'high'
      ? [
          { x: 0.0, y: -3.2, z: 0.0, r: 1.38, h: 2.5, segs: 9, tint: 0.78 },
          { x: 0.08, y: -1.6, z: -0.05, r: 1.48, h: 2.7, segs: 9, tint: 0.88 },
          { x: -0.07, y: 0.1, z: 0.06, r: 1.36, h: 2.8, segs: 9, tint: 0.94 },
          { x: 0.05, y: 1.85, z: 0.04, r: 1.12, h: 2.7, segs: 8, tint: 0.99 },
          { x: -0.03, y: 3.45, z: -0.03, r: 0.78, h: 2.4, segs: 7, tint: 1.04 },
          { x: 0.0, y: 4.85, z: 0.0, r: 0.42, h: 1.8, segs: 6, tint: 1.08 },
        ]
      : detail === 'medium'
      ? [
          { x: 0.0, y: -2.8, z: 0.0, r: 1.4, h: 3.1, segs: 7, tint: 0.84 },
          { x: 0.05, y: -0.3, z: -0.04, r: 1.42, h: 3.4, segs: 7, tint: 0.94 },
          { x: -0.04, y: 2.15, z: 0.04, r: 1.05, h: 3.1, segs: 7, tint: 1.0 },
          { x: 0.0, y: 4.35, z: 0.0, r: 0.52, h: 2.3, segs: 6, tint: 1.06 },
        ]
      : [
          { x: 0.0, y: -1.4, z: 0.0, r: 1.42, h: 5.0, segs: 6, tint: 0.88 },
          { x: 0.0, y: 2.7, z: 0.0, r: 0.92, h: 4.8, segs: 6, tint: 1.02 },
        ];

  const parts: THREE.BufferGeometry[] = [];
  tufts.forEach((t, idx) => {
    const cone = new THREE.ConeGeometry(t.r, t.h, t.segs, detail === 'low' ? 1 : 2);
    cone.translate(t.x, t.y, t.z);
    const pos = cone.attributes.position as THREE.BufferAttribute;
    const cols = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      let z = pos.getZ(i);
      const ang = Math.atan2(z, x);
      const radial = Math.hypot(x, z);
      const rNorm = THREE.MathUtils.clamp(radial / Math.max(0.2, t.r), 0, 1);
      const jitter = 1.0 + Math.sin(ang * 5.0 + idx * 1.7) * 0.14 * rNorm + Math.cos(y * 1.9 + ang * 3.0) * 0.1;
      x *= jitter;
      z *= jitter;
      pos.setXYZ(i, x, y, z);

      const shade = THREE.MathUtils.clamp((0.68 + (y + 4.5) * 0.04) * t.tint * (0.85 + rNorm * 0.18), 0.48, 1.08);
      cols[i * 3] = shade * 0.95;
      cols[i * 3 + 1] = shade;
      cols[i * 3 + 2] = shade * 0.95;
    }
    cone.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    parts.push(cone);
  });
  return mergeBufferGeometriesWithColor(parts);
}

/**
 * Multi-layered arched tropical palm crown geometry with 3 tiers of V-folded drooping fronds,
 * coconut cluster heart, and UVs mapped for serrated palm-leaflet cutout texture.
 */
export function createPalmCrownGeometry(
  scale = 1.0,
  detail: VegetationLodTier = 'high'
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const frondRings =
    detail === 'high'
      ? [
          { count: 7, tilt: 1.12, pitchOffset: -0.08, length: 3.35 * scale, width: 1.02 * scale, lum: 0.78 },
          { count: 6, tilt: 0.76, pitchOffset: 0.25, length: 2.95 * scale, width: 0.92 * scale, lum: 0.94 },
          { count: 5, tilt: 0.42, pitchOffset: 0.56, length: 2.25 * scale, width: 0.78 * scale, lum: 1.06 },
        ]
      : detail === 'medium'
      ? [
          { count: 7, tilt: 1.02, pitchOffset: 0.04, length: 3.2 * scale, width: 0.98 * scale, lum: 0.85 },
          { count: 5, tilt: 0.54, pitchOffset: 0.44, length: 2.5 * scale, width: 0.84 * scale, lum: 1.02 },
        ]
      : [{ count: 7, tilt: 0.88, pitchOffset: 0.16, length: 3.0 * scale, width: 0.96 * scale, lum: 0.94 }];

  const hSegs = detail === 'low' ? 3 : 5;
  frondRings.forEach((ring, rIdx) => {
    for (let f = 0; f < ring.count; f++) {
      const ang = (f / ring.count) * Math.PI * 2 + rIdx * 0.44 + ((f % 2) * 0.08);
      const frond = new THREE.PlaneGeometry(ring.width, ring.length, 2, hSegs);
      const pos = frond.attributes.position as THREE.BufferAttribute;
      const cols = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        const px = pos.getX(i);
        const py = pos.getY(i);
        const t = THREE.MathUtils.clamp((py + ring.length * 0.5) / ring.length, 0, 1);
        const archZ = -Math.pow(t, 1.82) * 1.28 * scale;
        const vFold = -Math.abs(px) * 0.24;
        const twist = Math.sin(t * Math.PI + f) * 0.07 * scale;
        pos.setXYZ(i, px, t * ring.length, archZ + vFold + twist);

        const shade = THREE.MathUtils.clamp((0.58 + t * 0.44) * ring.lum, 0.44, 1.1);
        cols[i * 3] = shade;
        cols[i * 3 + 1] = shade;
        cols[i * 3 + 2] = shade;
      }
      frond.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      frond.rotateX(ring.tilt + ((f % 3) - 1) * 0.05);
      frond.rotateY(ang);
      frond.translate(0, ring.pitchOffset * scale, 0);
      parts.push(frond);
    }
  });

  // Central crown heart / coconut cluster under fronds on high/medium
  if (detail !== 'low') {
    for (let c = 0; c < 3; c++) {
      const cAng = (c / 3) * Math.PI * 2 + 0.5;
      const nut = new THREE.IcosahedronGeometry(0.18 * scale, 0);
      const nPos = nut.attributes.position as THREE.BufferAttribute;
      const nCols = new Float32Array(nPos.count * 3);
      for (let i = 0; i < nPos.count; i++) {
        nCols[i * 3] = 0.46;
        nCols[i * 3 + 1] = 0.36;
        nCols[i * 3 + 2] = 0.22;
      }
      nut.setAttribute('color', new THREE.BufferAttribute(nCols, 3));
      nut.translate(Math.cos(cAng) * 0.16 * scale, -0.14 * scale, Math.sin(cAng) * 0.16 * scale);
      parts.push(nut);
    }
  }

  return mergeBufferGeometriesWithColor(parts);
}

/**
 * Multi-lobe organic shrub cluster with multi-layered foliage lobes, deterministic vertex jitter & AO shading.
 */
export function createOrganicShrubClusterGeometry(
  detail: VegetationLodTier = 'high'
): THREE.BufferGeometry {
  const lobes =
    detail === 'high'
      ? [
          { x: 0.0, y: 0.08, z: 0.0, r: 0.56, sx: 1.2, sy: 0.86, sz: 1.14, sub: 1, tint: 0.92 },
          { x: -0.45, y: -0.06, z: 0.25, r: 0.42, sx: 1.12, sy: 0.82, sz: 1.08, sub: 1, tint: 0.96 },
          { x: 0.47, y: -0.04, z: 0.19, r: 0.4, sx: 1.08, sy: 0.84, sz: 1.1, sub: 1, tint: 0.99 },
          { x: 0.09, y: -0.07, z: -0.44, r: 0.44, sx: 1.14, sy: 0.8, sz: 1.04, sub: 1, tint: 0.94 },
          { x: -0.26, y: 0.22, z: -0.22, r: 0.35, sx: 1.06, sy: 0.92, sz: 1.04, sub: 1, tint: 1.05 },
          { x: 0.22, y: 0.28, z: 0.14, r: 0.34, sx: 1.04, sy: 0.9, sz: 1.02, sub: 1, tint: 1.08 },
          { x: -0.12, y: -0.08, z: 0.46, r: 0.36, sx: 1.1, sy: 0.78, sz: 1.02, sub: 1, tint: 0.9 },
        ]
      : detail === 'medium'
      ? [
          { x: 0.0, y: 0.06, z: 0.0, r: 0.56, sx: 1.18, sy: 0.86, sz: 1.12, sub: 1, tint: 0.94 },
          { x: -0.44, y: -0.06, z: 0.24, r: 0.42, sx: 1.12, sy: 0.82, sz: 1.08, sub: 1, tint: 0.97 },
          { x: 0.46, y: -0.04, z: 0.18, r: 0.4, sx: 1.08, sy: 0.84, sz: 1.1, sub: 1, tint: 0.99 },
          { x: 0.08, y: -0.07, z: -0.42, r: 0.44, sx: 1.14, sy: 0.8, sz: 1.04, sub: 1, tint: 0.93 },
          { x: -0.14, y: 0.28, z: -0.08, r: 0.36, sx: 1.05, sy: 0.9, sz: 1.02, sub: 1, tint: 1.06 },
        ]
      : [
          { x: 0.0, y: 0.06, z: 0.0, r: 0.58, sx: 1.22, sy: 0.86, sz: 1.15, sub: 0, tint: 0.96 },
          { x: 0.32, y: -0.04, z: 0.16, r: 0.42, sx: 1.1, sy: 0.82, sz: 1.06, sub: 0, tint: 1.02 },
        ];

  const parts: THREE.BufferGeometry[] = [];
  lobes.forEach((lobe, lIdx) => {
    const g = new THREE.IcosahedronGeometry(lobe.r, lobe.sub);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const cols = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      let z = pos.getZ(i);
      const len = Math.hypot(x, y, z) || 1;
      const nx = x / len;
      const ny = y / len;
      const nz = z / len;
      const jitter =
        1.0 +
        Math.sin(nx * 6.5 + lIdx * 1.7) * 0.2 +
        Math.cos(nz * 6.1 - ny * 4.3 + lIdx * 0.9) * 0.16;
      x = x * jitter * lobe.sx + lobe.x;
      y = y * jitter * lobe.sy + lobe.y;
      z = z * jitter * lobe.sz + lobe.z;
      pos.setXYZ(i, x, y, z);

      const heightAo = THREE.MathUtils.clamp(0.52 + (y + 0.45) * 0.5, 0.4, 1.08);
      const radialAo = THREE.MathUtils.clamp(0.74 + ny * 0.24, 0.44, 1.08);
      const ao = (heightAo * 0.65 + radialAo * 0.35) * lobe.tint;
      cols[i * 3] = ao;
      cols[i * 3 + 1] = ao;
      cols[i * 3 + 2] = ao;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    parts.push(g);
  });
  return mergeBufferGeometriesWithColor(parts);
}



