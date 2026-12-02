import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { applyPerfVisibilityToObject, markPerfCategory, PERF_FLAGS } from '../utils/perfFlags';
import {
  AdvertisingLevel,
  BuildingCollider,
  GraphicsDetailTier,
  RaceFlagStatus,
  TrackTheme,
  WaterBarrelCollider,
  WaterPuddleZone,
} from '../types/game';
import {
  animateStartMarshal,
  buildPitCrewRig,
  buildStartMarshal3D,
  createBrazilianFlagTexture,
  PitCrewRig,
  StartMarshalRig,
} from './carBuilder';
import {
  getCachedPitBoxBoardTexture,
  getPitBoxLiveries,
  TeamLiveryDef,
} from './teamLiveries';
import { buildSponsorAtlasTexture } from './trackSponsors';
import { unregisterCharacterLod } from './characterLod';
import {
  AtmosphericSkyRig,
  buildCircuitSignatureLandmarks,
  buildMarinaBaySignature,
  buildMonacoCityscape,
  buildTrackTerrainMesh,
  createAtmosphericSkyDome,
  createBarkTexture,
  createCatchFenceTexture,
  createCrossedLeafCardsGeometry,
  createCypressCrownGeometry,
  createFoliageLeafTexture,
  createGrandstandSeatTexture,
  createLayeredPineCrownGeometry,
  createModernFacadeTexture,
  createOrganicShrubClusterGeometry,
  createOrganicTreeCrownGeometry,
  createOrganicTreeTrunkGeometry,
  createPalmCrownGeometry,
  createPalmTrunkGeometry,
  createSculptedMountainGeometry,
  createTrackClearanceChecker,
  createWaterNormalTexture,
  getPitCorridorConfig,
  isImolaSanternoRiver,
  isMarinaBayHarborWater,
  isMontrealWater,
  isPointInTrackLoop,
  isZandvoortNorthSeaWater,
  PIT_CORRIDOR_T,
  PitCorridorConfig,
  sampleFootprintTerrainRange,
  samplePitRibbonMetrics,
  sampleTerrainMeshFootprintRange,
  sampleTrackTerrainY,
  TRACK_CORRIDOR_MARGIN,
} from './sceneryArchitecture';

function mergeStaticParts(
  parts: {
    geo: THREE.BufferGeometry;
    pos?: [number, number, number];
    rot?: [number, number, number];
    scale?: [number, number, number];
  }[]
): THREE.BufferGeometry | null {
  if (parts.length === 0) return null;
  const obj = new THREE.Object3D();
  const converted: THREE.BufferGeometry[] = [];
  let allHaveUv = true;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) allHaveUv = false;
    obj.position.set(p.pos?.[0] ?? 0, p.pos?.[1] ?? 0, p.pos?.[2] ?? 0);
    obj.rotation.set(p.rot?.[0] ?? 0, p.rot?.[1] ?? 0, p.rot?.[2] ?? 0);
    obj.scale.set(p.scale?.[0] ?? 1, p.scale?.[1] ?? 1, p.scale?.[2] ?? 1);
    obj.updateMatrix();
    g.applyMatrix4(obj.matrix);
    converted.push(g);
  }
  if (!allHaveUv) {
    for (let i = 0; i < converted.length; i++) {
      if (converted[i].attributes.uv) converted[i].deleteAttribute('uv');
    }
  }
  const merged = mergeGeometries(converted, false);
  for (let i = 0; i < converted.length; i++) converted[i].dispose();
  return merged;
}

export interface TrackFrame {
  point: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  normal: THREE.Vector3;
}

export interface TrackGraphicsDetailOptions {
  textureQuality: GraphicsDetailTier;
  sceneryDetail: GraphicsDetailTier;
  anisotropy: number;
  asphaltTexSize: number;
  propTexSize: number;
  useNormalMap: boolean;
  useWetClearcoat: boolean;
  enableTreeShadows: boolean;
  enableDetailProps: boolean;
  sceneryDensityRatio: number;
  lodDistanceScale: number;
  animateCrowd?: boolean;
  maxAnimatedCrew?: number;
  advertisingLevel?: AdvertisingLevel;
  advertisingDensityRatio?: number;
  advertisingMobilePitOnly?: boolean;
}

export interface TrackData {
  theme: TrackTheme;
  curve: THREE.CatmullRomCurve3;
  samples: number;
  samplePoints: THREE.Vector3[];
  sampleTangents: THREE.Vector3[];
  sampleNormals: THREE.Vector3[];
  sampleBinormals: THREE.Vector3[];
  sampleBankings: number[];
  sampleRunoffLeft?: number[];
  sampleRunoffRight?: number[];
  sampleBumpAmp?: number[];
  sampleGripMap?: number[];
  targetSpeeds: number[];
  roadWidth: number;
  curbWidth?: number;
  trackLength: number;
  gridPositions: { position: THREE.Vector3; rotation: THREE.Euler }[];
  sceneryGroup: THREE.Group;
  roadMesh: THREE.Mesh;
  curbsMesh: THREE.Mesh;
  guardrailsMesh: THREE.Mesh;
  finishLineMesh: THREE.Mesh;
  racingLineMesh: THREE.Mesh;
  pitBoxT: number;
  pitLaneOffset: number;
  pitBoxFrame: TrackFrame;
  pitCorridor?: PitCorridorConfig;
  pitCrewRig: PitCrewRig;
  startMarshalRig: StartMarshalRig;
  grandstandPositions: THREE.Vector3[];
  waterBarrels: WaterBarrelCollider[];
  waterPuddles: WaterPuddleZone[];
  buildingColliders: BuildingCollider[];
  skyDome: AtmosphericSkyRig;
  setRacingLineVisible: (visible: boolean) => void;
  updateRacingLine: (
    playerSpeed: number,
    playerT: number,
    timeSec: number,
    cornersOnly?: boolean
  ) => void;
  setMarshalFlagColor: (flag: RaceFlagStatus) => void;
  setStartLights: (litCount: number, isGo: boolean) => void;
  setStartMarshalMode: (mode: 'prep' | 'lights' | 'go' | 'checkered' | 'idle') => void;
  updateTrackAtmosphere: (timeSec: number, celebrationLevel: number, camera?: THREE.Camera) => void;
  applyLiveGraphicsProfile: (profile: {
    anisotropy: number;
    envIntensity: number;
    enableTreeShadows: boolean;
    useNormalMap: boolean;
    lodDistanceScale: number;
    advertisingLevel?: AdvertisingLevel;
    advertisingDensityRatio?: number;
    advertisingMobilePitOnly?: boolean;
  }) => void;
  dispose: () => void;
}

export { PIT_CORRIDOR_T, getPitCorridorConfig, samplePitRibbonMetrics };
export type { PitCorridorConfig };

export function sampleTrackFrame(track: TrackData, t: number): TrackFrame {
  const n = track.samples;
  const safeT = Number.isFinite(t) ? t : 0;
  const wrappedT = ((safeT % 1) + 1) % 1;
  const exactIdx = wrappedT * n;
  const idx0 = Math.max(0, Math.min(n - 1, Math.floor(exactIdx) % n));
  const idx1 = (idx0 + 1) % n;
  const alpha = exactIdx - Math.floor(exactIdx);

  const point = new THREE.Vector3().lerpVectors(
    track.samplePoints[idx0],
    track.samplePoints[idx1],
    alpha
  );
  const tangent = new THREE.Vector3().lerpVectors(
    track.sampleTangents[idx0],
    track.sampleTangents[idx1],
    alpha
  );
  if (tangent.lengthSq() < 1e-6) tangent.set(0, 0, 1);
  else tangent.normalize();

  const normal = new THREE.Vector3().lerpVectors(
    track.sampleNormals[idx0],
    track.sampleNormals[idx1],
    alpha
  );
  if (normal.lengthSq() < 1e-6) normal.set(0, 1, 0);
  else normal.normalize();

  const right = new THREE.Vector3().crossVectors(tangent, normal);
  if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
  else right.normalize();

  normal.crossVectors(right, tangent);
  if (normal.lengthSq() < 1e-6) normal.set(0, 1, 0);
  else normal.normalize();

  return { point, tangent, right, normal };
}

export function sampleTrackFrameInto(
  track: TrackData,
  t: number,
  outPoint: THREE.Vector3,
  outTangent: THREE.Vector3,
  outRight: THREE.Vector3,
  outNormal: THREE.Vector3
): void {
  const n = track.samples;
  const safeT = Number.isFinite(t) ? t : 0;
  const wrappedT = ((safeT % 1) + 1) % 1;
  const exactIdx = wrappedT * n;
  const idx0 = Math.max(0, Math.min(n - 1, Math.floor(exactIdx) % n));
  const idx1 = (idx0 + 1) % n;
  const alpha = exactIdx - Math.floor(exactIdx);

  outPoint.lerpVectors(track.samplePoints[idx0], track.samplePoints[idx1], alpha);
  outTangent.lerpVectors(track.sampleTangents[idx0], track.sampleTangents[idx1], alpha);
  if (outTangent.lengthSq() < 1e-6) outTangent.set(0, 0, 1);
  else outTangent.normalize();

  outNormal.lerpVectors(track.sampleNormals[idx0], track.sampleNormals[idx1], alpha);
  if (outNormal.lengthSq() < 1e-6) outNormal.set(0, 1, 0);
  else outNormal.normalize();

  outRight.crossVectors(outTangent, outNormal);
  if (outRight.lengthSq() < 1e-6) outRight.set(1, 0, 0);
  else outRight.normalize();

  outNormal.crossVectors(outRight, outTangent);
  if (outNormal.lengthSq() < 1e-6) outNormal.set(0, 1, 0);
  else outNormal.normalize();
}

export function sampleTargetSpeed(track: TrackData, t: number): number {
  const n = track.samples;
  if (!track.targetSpeeds || track.targetSpeeds.length !== n) return 75;
  const wrappedT = ((t % 1) + 1) % 1;
  const exactIdx = wrappedT * n;
  const idx0 = Math.floor(exactIdx) % n;
  const idx1 = (idx0 + 1) % n;
  const alpha = exactIdx - Math.floor(exactIdx);
  return THREE.MathUtils.lerp(track.targetSpeeds[idx0], track.targetSpeeds[idx1], alpha);
}

export function sampleTrackRunoff(track: TrackData, t: number): { left: number; right: number } {
  const n = track.samples;
  if (
    !track.sampleRunoffLeft ||
    !track.sampleRunoffRight ||
    track.sampleRunoffLeft.length !== n ||
    track.sampleRunoffRight.length !== n
  ) {
    return { left: 0, right: 0 };
  }
  const wrappedT = ((t % 1) + 1) % 1;
  const exactIdx = wrappedT * n;
  const idx0 = Math.floor(exactIdx) % n;
  const idx1 = (idx0 + 1) % n;
  const alpha = exactIdx - Math.floor(exactIdx);
  return {
    left: THREE.MathUtils.lerp(track.sampleRunoffLeft[idx0], track.sampleRunoffLeft[idx1], alpha),
    right: THREE.MathUtils.lerp(track.sampleRunoffRight[idx0], track.sampleRunoffRight[idx1], alpha),
  };
}

export function samplePitSurfaceY(
  track: TrackData,
  t: number,
  lat: number,
  extraY: number = 0
): number {
  const halfW = track.roadWidth * 0.5;
  const curbW = track.curbWidth ?? 1.7;
  const pitConfig = track.pitCorridor ?? getPitCorridorConfig(track.theme.id);
  const metrics = samplePitRibbonMetrics(halfW, curbW, track.pitLaneOffset, t, pitConfig);
  const tf = sampleTrackFrame(track, t);
  const roadClampedLat = THREE.MathUtils.clamp(lat, -(halfW + curbW), halfW);
  const roadSurfaceY = tf.point.y + tf.right.y * roadClampedLat + 0.008;
  const pitDeckY = tf.point.y + 0.02;
  return THREE.MathUtils.lerp(roadSurfaceY, pitDeckY, metrics.pitBlend) + extraY;
}

export function sampleTrackSurfaceDynamic(
  track: TrackData,
  t: number,
  lateralOffset: number,
  halfW: number
): { bumpY: number; bumpImpulse: number; gripFactor: number } {
  const n = Math.max(1, track.samples);
  const wrappedT = ((t % 1) + 1) % 1;
  const exactIdx = wrappedT * n;
  const idx0 = Math.floor(exactIdx) % n;
  const idx1 = (idx0 + 1) % n;
  const alpha = exactIdx - Math.floor(exactIdx);

  const bumpAmp =
    track.sampleBumpAmp && track.sampleBumpAmp.length === n
      ? THREE.MathUtils.lerp(track.sampleBumpAmp[idx0], track.sampleBumpAmp[idx1], alpha)
      : 0.01;
  const baseGrip =
    track.sampleGripMap && track.sampleGripMap.length === n
      ? THREE.MathUtils.lerp(track.sampleGripMap[idx0], track.sampleGripMap[idx1], alpha)
      : 1.0;

  const latNorm = THREE.MathUtils.clamp(lateralOffset / Math.max(1, halfW), -1.1, 1.1);
  const crownY = Math.max(0, 1 - latNorm * latNorm) * 0.028;
  const theta = wrappedT * Math.PI * 2;
  const wave =
    Math.sin(theta * 36 + latNorm * 0.85) * 0.58 +
    Math.cos(theta * 71 - latNorm * 1.35) * 0.42;
  const bumpY = crownY + bumpAmp * wave;
  const bumpImpulse =
    bumpAmp *
    (Math.sin(theta * 54 + latNorm * 1.1) * 0.65 +
      Math.cos(theta * 97 - latNorm * 0.9) * 0.35);

  return {
    bumpY,
    bumpImpulse,
    gripFactor: baseGrip,
  };
}

export const TRACK_THEMES: Record<string, TrackTheme> = {
  interlagos: {
    id: 'interlagos',
    name: 'Interlagos',
    country: 'Brasil',
    region: 'América do Sul',
    difficulty: 'Fácil',
    description:
      'S do Senna, Curva do Sol e Reta Oposta em São Paulo com zebras verde-amarelas e arquibancadas lotadas.',
    lengthKm: 4.309,
    turns: 15,
    lapRecord: '1:10.540',
    skyColor: '#5c8ebd',
    horizonColor: '#cddce8',
    groundColor: '#33572d',
    roadColor: '#242424',
    curbColor1: '#2e693f',
    curbColor2: '#cfb246',
    weather: 'clear',
    roadWidth: 15,
    bankingFactor: 0.22,
    gripMultiplier: 1.0,
  },
  monaco: {
    id: 'monaco',
    name: 'Mônaco (Monte Carlo)',
    country: 'Mônaco',
    region: 'Europa',
    difficulty: 'Difícil',
    description:
      'Circuito de rua lendário entre guard-rails estreitos, o famoso Túnel iluminado e a marina com iates.',
    lengthKm: 3.337,
    turns: 19,
    lapRecord: '1:12.909',
    skyColor: '#528bc0',
    horizonColor: '#d0dfeb',
    groundColor: '#3b444f',
    roadColor: '#222222',
    curbColor1: '#ab3b3b',
    curbColor2: '#e6e8eb',
    weather: 'monaco_sun',
    roadWidth: 16,
    bankingFactor: 0.12,
    gripMultiplier: 0.96,
  },
  donington: {
    id: 'donington',
    name: 'Donington Park (Chuva)',
    country: 'Reino Unido',
    region: 'Europa',
    difficulty: 'Médio',
    description:
      'Asfalto molhado sob chuva forte e spray de água — palco da histórica primeira volta de Senna em 1993.',
    lengthKm: 4.023,
    turns: 12,
    lapRecord: '1:18.029',
    skyColor: '#485461',
    horizonColor: '#7a8694',
    groundColor: '#1f3320',
    roadColor: '#1e1e1e',
    curbColor1: '#b54141',
    curbColor2: '#e6e8eb',
    weather: 'rain',
    roadWidth: 16,
    bankingFactor: 0.24,
    gripMultiplier: 0.78,
  },
  suzuka: {
    id: 'suzuka',
    name: 'Suzuka GP',
    country: 'Japão',
    region: 'Ásia',
    difficulty: 'Médio',
    description:
      'Os famosos Esses de alta velocidade, curvas técnicas em subida e a rápida 130R sob pôr do sol.',
    lengthKm: 5.807,
    turns: 18,
    lapRecord: '1:30.983',
    skyColor: '#bd784f',
    horizonColor: '#e0c2a8',
    groundColor: '#30502b',
    roadColor: '#242424',
    curbColor1: '#ab3b3b',
    curbColor2: '#ededed',
    weather: 'sunset',
    roadWidth: 16,
    bankingFactor: 0.28,
    gripMultiplier: 0.98,
  },
  monza: {
    id: 'monza',
    name: 'Monza (Templo da Velocidade)',
    country: 'Itália',
    region: 'Europa',
    difficulty: 'Fácil',
    description:
      'Retas longas acima de 320 km/h, chicanes de freada forte e a clássica Parabólica no parque real.',
    lengthKm: 5.793,
    turns: 11,
    lapRecord: '1:21.046',
    skyColor: '#6193c2',
    horizonColor: '#d1dde8',
    groundColor: '#31522c',
    roadColor: '#242424',
    curbColor1: '#2e693f',
    curbColor2: '#ab3b3b',
    weather: 'clear',
    roadWidth: 16,
    bankingFactor: 0.3,
    gripMultiplier: 1.0,
  },
  silverstone: {
    id: 'silverstone',
    name: 'Silverstone GP',
    country: 'Reino Unido',
    region: 'Europa',
    difficulty: 'Médio',
    description:
      'Maggotts, Becketts, Chapel e a longa Hangar Straight em alta velocidade na tradicional pista britânica.',
    lengthKm: 5.891,
    turns: 18,
    lapRecord: '1:27.097',
    skyColor: '#69839c',
    horizonColor: '#c9d4de',
    groundColor: '#32542e',
    roadColor: '#242424',
    curbColor1: '#ab3b3b',
    curbColor2: '#e6e8eb',
    weather: 'clear',
    roadWidth: 16,
    bankingFactor: 0.06,
    gripMultiplier: 0.98,
  },
  spa: {
    id: 'spa',
    name: 'Spa-Francorchamps',
    country: 'Bélgica',
    region: 'Europa',
    difficulty: 'Difícil',
    description:
      'A lendária subida da Eau Rouge e Raidillon, Reta Kemmel e curvas rápidas nas montanhas das Ardenas.',
    lengthKm: 7.004,
    turns: 19,
    lapRecord: '1:44.701',
    skyColor: '#586470',
    horizonColor: '#9aa4af',
    groundColor: '#203321',
    roadColor: '#1f1f1f',
    curbColor1: '#c49d35',
    curbColor2: '#ab3b3b',
    weather: 'fog',
    roadWidth: 16,
    bankingFactor: 0.1,
    gripMultiplier: 0.91,
  },
  yas_marina: {
    id: 'yas_marina',
    name: 'Yas Marina (Abu Dhabi)',
    country: 'Emirados Árabes',
    region: 'Oriente Médio',
    difficulty: 'Médio',
    description:
      'Circuito de Abu Dhabi iluminado sob holofotes com longa reta oposta, chicane Marsa, áreas de escape azuis e ponte sobre a pista.',
    lengthKm: 5.281,
    turns: 16,
    lapRecord: '1:25.637',
    skyColor: '#131924',
    horizonColor: '#252d3b',
    groundColor: '#7d6242',
    roadColor: '#1f1f1f',
    curbColor1: '#356a8c',
    curbColor2: '#e6e8eb',
    weather: 'night',
    roadWidth: 16,
    bankingFactor: 0.08,
    gripMultiplier: 0.99,
  },
  red_bull_ring: {
    id: 'red_bull_ring',
    name: 'Red Bull Ring',
    country: 'Áustria',
    region: 'Europa',
    difficulty: 'Fácil',
    description:
      'Circuito alpino em Spielberg com subidas íngremes, três longas retas de alta velocidade e frenagens pesadas.',
    lengthKm: 4.318,
    turns: 10,
    lapRecord: '1:05.619',
    skyColor: '#5e90bf',
    horizonColor: '#d0dde8',
    groundColor: '#33582e',
    roadColor: '#242424',
    curbColor1: '#ab3b3b',
    curbColor2: '#cfb246',
    weather: 'clear',
    roadWidth: 16,
    bankingFactor: 0.1,
    gripMultiplier: 0.99,
  },
  cota: {
    id: 'cota',
    name: 'Circuito das Américas',
    country: 'EUA',
    region: 'América do Norte',
    difficulty: 'Difícil',
    description:
      'Subida cega da Curva 1, sequência rápida inspirada nos Esses e torre panorâmica no coração do Texas.',
    lengthKm: 5.513,
    turns: 20,
    lapRecord: '1:36.169',
    skyColor: '#5689b8',
    horizonColor: '#d6dbd0',
    groundColor: '#696259',
    roadColor: '#242424',
    curbColor1: '#375994',
    curbColor2: '#ab3b3b',
    weather: 'clear',
    roadWidth: 16,
    bankingFactor: 0.1,
    gripMultiplier: 0.98,
  },
  marina_bay: {
    id: 'marina_bay',
    name: 'Marina Bay (Singapura)',
    country: 'Singapura',
    region: 'Ásia',
    difficulty: 'Difícil',
    description:
      'Corrida noturna sob 1.600 refletores entre arranha-céus espelhados, SkyPark e muros urbanos implacáveis.',
    lengthKm: 4.940,
    turns: 19,
    lapRecord: '1:34.486',
    skyColor: '#0e131d',
    horizonColor: '#1b2230',
    groundColor: '#262d38',
    roadColor: '#1c1c1c',
    curbColor1: '#367d8a',
    curbColor2: '#e6e8eb',
    weather: 'night',
    roadWidth: 16,
    bankingFactor: 0.06,
    gripMultiplier: 0.95,
  },
  hungaroring: {
    id: 'hungaroring',
    name: 'Hungaroring',
    country: 'Hungria',
    region: 'Europa',
    difficulty: 'Médio',
    description:
      'Traçado travado e técnico nos arredores de Budapeste onde ritmo constante e tração decidem a corrida.',
    lengthKm: 4.381,
    turns: 14,
    lapRecord: '1:16.627',
    skyColor: '#6190bd',
    horizonColor: '#d3dee8',
    groundColor: '#45572c',
    roadColor: '#242424',
    curbColor1: '#ab3b3b',
    curbColor2: '#2e693f',
    weather: 'clear',
    roadWidth: 16,
    bankingFactor: 0.08,
    gripMultiplier: 0.97,
  },
  zandvoort: {
    id: 'zandvoort',
    name: 'Zandvoort GP',
    country: 'Holanda',
    region: 'Europa',
    difficulty: 'Médio',
    description:
      'Dunas costeiras do Mar do Norte e curvas com inclinação radical estilo oval de até 18 graus.',
    lengthKm: 4.259,
    turns: 14,
    lapRecord: '1:11.097',
    skyColor: '#bd874e',
    horizonColor: '#e0c7ad',
    groundColor: '#8a734f',
    roadColor: '#242424',
    curbColor1: '#b86839',
    curbColor2: '#e6e8eb',
    weather: 'sunset',
    roadWidth: 16,
    bankingFactor: 0.17,
    gripMultiplier: 0.98,
  },
  imola: {
    id: 'imola',
    name: 'Imola (Autódromo Enzo Ferrari)',
    country: 'Itália',
    region: 'Europa',
    difficulty: 'Médio',
    description:
      'Clássico traçado italiano entre Tamburello, Villeneuve, Tosa, Piratella e Acque Minerali.',
    lengthKm: 4.909,
    turns: 19,
    lapRecord: '1:15.484',
    skyColor: '#5c8ebd',
    horizonColor: '#d0dde8',
    groundColor: '#31522d',
    roadColor: '#242424',
    curbColor1: '#2e693f',
    curbColor2: '#ab3b3b',
    weather: 'clear',
    roadWidth: 16,
    bankingFactor: 0.08,
    gripMultiplier: 0.99,
  },
  montreal: {
    id: 'montreal',
    name: 'Circuito Gilles Villeneuve',
    country: 'Canadá',
    region: 'América do Norte',
    difficulty: 'Médio',
    description:
      'Ilha de Notre-Dame com chicanes velozes, freadas no limite e o temido Muro dos Campeões na chegada.',
    lengthKm: 4.361,
    turns: 14,
    lapRecord: '1:13.078',
    skyColor: '#5b8eba',
    horizonColor: '#cddae6',
    groundColor: '#2d4f36',
    roadColor: '#222222',
    curbColor1: '#ab3b3b',
    curbColor2: '#e6e8eb',
    weather: 'clear',
    roadWidth: 16,
    bankingFactor: 0.06,
    gripMultiplier: 0.98,
  },
  nurburgring: {
    id: 'nurburgring',
    name: 'Nürburgring GP',
    country: 'Alemanha',
    region: 'Europa',
    difficulty: 'Difícil',
    description:
      'Neblina e floresta fechada nas montanhas de Eifel exigindo precisão cirúrgica debaixo de baixa aderência.',
    lengthKm: 5.148,
    turns: 15,
    lapRecord: '1:28.139',
    skyColor: '#55616d',
    horizonColor: '#98a3ad',
    groundColor: '#1f3220',
    roadColor: '#1f1f1f',
    curbColor1: '#ab3b3b',
    curbColor2: '#cfb246',
    weather: 'fog',
    roadWidth: 16,
    bankingFactor: 0.1,
    gripMultiplier: 0.89,
  },
};

export const ALL_WEATHER_MODES: TrackTheme['weather'][] = [
  'clear',
  'monaco_sun',
  'sunset',
  'fog',
  'rain',
  'night',
];

export const WEATHER_DISPLAY_META: Record<
  'auto' | TrackTheme['weather'],
  { id: 'auto' | TrackTheme['weather']; label: string; shortLabel: string }
> = {
  auto: { id: 'auto', label: 'Padrão da Pista', shortLabel: 'Padrão' },
  clear: { id: 'clear', label: 'Tempo Limpo', shortLabel: 'Limpo' },
  monaco_sun: { id: 'monaco_sun', label: 'Sol Forte', shortLabel: 'Sol Forte' },
  sunset: { id: 'sunset', label: 'Entardecer', shortLabel: 'Entardecer' },
  fog: { id: 'fog', label: 'Neblina', shortLabel: 'Neblina' },
  rain: { id: 'rain', label: 'Chuva', shortLabel: 'Chuva' },
  night: { id: 'night', label: 'Noturno', shortLabel: 'Noturno' },
};

export function getEffectiveTrackGrip(
  trackIdOrTheme: string | TrackTheme,
  weather?: TrackTheme['weather']
): number {
  const baseTheme =
    typeof trackIdOrTheme === 'string'
      ? TRACK_THEMES[trackIdOrTheme] || TRACK_THEMES.interlagos
      : trackIdOrTheme;
  const effectiveWeather = weather || baseTheme.weather;
  if (effectiveWeather === baseTheme.weather) {
    return baseTheme.gripMultiplier;
  }
  const dryBase =
    baseTheme.weather === 'rain' || baseTheme.weather === 'fog'
      ? baseTheme.id === 'donington'
        ? 0.96
        : baseTheme.id === 'spa'
        ? 0.97
        : baseTheme.id === 'nurburgring'
        ? 0.96
        : Math.max(0.95, baseTheme.gripMultiplier)
      : baseTheme.gripMultiplier;
  if (effectiveWeather === 'rain') {
    return Math.min(0.76, dryBase);
  }
  if (effectiveWeather === 'fog') {
    return Math.min(0.88, dryBase);
  }
  return dryBase;
}

function fastPixelHash(x: number, y: number): number {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = ((h ^ (h >>> 13)) * 1274126177) | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

// Procedural diagonal alternating black & yellow caution stripes on asphalt shoulders
function renderCautionShoulderPattern(
  ctx: CanvasRenderingContext2D,
  size: number,
  shoulderWidth: number
) {
  const scale = size / 512;
  const period = Math.round(64 * scale);
  const stripeHeight = Math.round(32 * scale);
  const slant = Math.round(28 * scale);

  const drawShoulderStrip = (startX: number, isRightSide: boolean) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(startX, 0, shoulderWidth, size);
    ctx.clip();

    ctx.fillStyle = '#090c12';
    ctx.fillRect(startX, 0, shoulderWidth, size);

    ctx.fillStyle = '#facc15';
    for (let y = -period; y < size + period; y += period) {
      ctx.beginPath();
      if (!isRightSide) {
        ctx.moveTo(startX, y);
        ctx.lineTo(startX + shoulderWidth, y + slant);
        ctx.lineTo(startX + shoulderWidth, y + slant + stripeHeight);
        ctx.lineTo(startX, y + stripeHeight);
      } else {
        ctx.moveTo(startX + shoulderWidth, y);
        ctx.lineTo(startX, y + slant);
        ctx.lineTo(startX, y + slant + stripeHeight);
        ctx.lineTo(startX + shoulderWidth, y + stripeHeight);
      }
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = 'rgba(12, 16, 24, 0.22)';
    const speckCount = Math.round(280 * scale * scale);
    for (let k = 0; k < speckCount; k++) {
      const gx = startX + fastPixelHash(k, 17) * shoulderWidth;
      const gy = fastPixelHash(k, 83) * size;
      ctx.fillRect(gx, gy, Math.max(2, Math.round(2 * scale)), Math.max(2, Math.round(2 * scale)));
    }

    ctx.restore();
  };

  drawShoulderStrip(0, false);
  drawShoulderStrip(size - shoulderWidth, true);
}

// High-definition procedural asphalt + aggregate grain + tangent-space normalMap + racing-line roughnessMap
function createAsphaltTextures(options?: {
  cautionShoulders?: boolean;
  skipMaps?: boolean;
  isWet?: boolean;
  texSize?: number;
  anisotropy?: number;
  generateNormal?: boolean;
}): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture | null;
  roughnessMap: THREE.CanvasTexture | null;
} {
  const size = Math.min(1024, Math.max(512, options?.texSize ?? 1024));
  const anisotropy = Math.max(1, options?.anisotropy ?? 8);
  const scale = size / 512;
  const shoulderWidth = Math.round(34 * scale);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const skipMaps = Boolean(options?.skipMaps);
  const isWet = Boolean(options?.isWet);
  const generateNormal = !skipMaps && Boolean(options?.generateNormal);

  const roughCanvas = skipMaps ? null : document.createElement('canvas');
  if (roughCanvas) {
    roughCanvas.width = size;
    roughCanvas.height = size;
  }
  const roughCtx = roughCanvas ? roughCanvas.getContext('2d')! : null;

  const imgData = ctx.createImageData(size, size);
  const roughData = roughCtx ? roughCtx.createImageData(size, size) : null;
  const data = imgData.data;
  const rData = roughData ? roughData.data : null;
  const heightField = generateNormal ? new Float32Array(size * size) : null;

  // Precompute 1D profile LUTs across X so 1024/2048 pixel generation stays ultra fast
  const laneProxLut = new Float32Array(size);
  const crownShadeLut = new Float32Array(size);
  const centerSeamLut = new Float32Array(size);
  const sinXLut = new Float32Array(size);
  const cosXLut = new Float32Array(size);
  const laneLCenter = 148 * scale;
  const laneRCenter = 364 * scale;
  const halfSize = size * 0.5;
  const laneRadius = 58 * scale;
  const seamHalf = Math.max(2, 3 * scale);

  for (let x = 0; x < size; x++) {
    const laneDistL = Math.abs(x - laneLCenter);
    const laneDistR = Math.abs(x - laneRCenter);
    const centerDist = Math.abs(x - halfSize);
    laneProxLut[x] = Math.max(0, 1 - Math.min(laneDistL, laneDistR) / laneRadius);
    crownShadeLut[x] = Math.max(0, 1 - centerDist / halfSize) * 2.5;
    centerSeamLut[x] = centerDist < seamHalf ? -3.6 : 0;
    const nx = (x / size) * Math.PI * 2;
    sinXLut[x] = Math.sin(nx * 5.0);
    cosXLut[x] = Math.cos(nx * 3.0);
  }

  for (let y = 0; y < size; y++) {
    const ny = (y / size) * Math.PI * 2;
    const sinY = Math.sin(ny * 4.0);
    const cosY = Math.cos(ny * 6.0);
    const rowStreak = Math.sin(ny * 8.0) * 1.25;
    const rowOffset = y * size;

    for (let x = 0; x < size; x++) {
      const pIdx = rowOffset + x;
      const idx = pIdx * 4;
      const laneProximity = laneProxLut[x];
      const wear = laneProximity * 5.4;

      // Multi-scale pebble aggregate + coarse stone chips
      const fineRand = fastPixelHash(x, y) - 0.5;
      const medRand = fastPixelHash(x >> 1, y >> 1) - 0.5;
      const fineNoise = fineRand * 14.5 + medRand * 7.5;
      const macroMottle = (sinXLut[x] * cosY + cosXLut[x] * sinY) * 1.85;
      const centerSeam = centerSeamLut[x];

      const base =
        27 - wear + crownShadeLut[x] + fineNoise + rowStreak + macroMottle * 0.5 + centerSeam;
      const neutralGray = Math.max(10, Math.min(54, Math.round(base)));
      const r = neutralGray;
      const g = neutralGray;
      const b = neutralGray;

      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 255;

      if (heightField) {
        heightField[pIdx] = fineRand * 0.65 + medRand * 0.45 + centerSeam * 0.12;
      }

      if (rData) {
        // Rubbered racing line has smoother sheen; wet weather introduces reflective puddles along track
        const nx = (x / size) * Math.PI * 2;
        const puddleWave = isWet
          ? Math.max(0, Math.sin(nx * 2.0 + ny * 3.0) * Math.cos(nx * 3.0 - ny * 2.0))
          : 0;
        const wetPatch = isWet ? Math.max(0, macroMottle * 26) + puddleWave * 56 : 0;
        const roughBase = isWet ? 86 : 226;
        const roughVal = Math.max(
          16,
          Math.min(252, Math.round(roughBase - laneProximity * 58 + fineNoise * 1.35 - wetPatch))
        );
        rData[idx] = roughVal;
        rData[idx + 1] = roughVal;
        rData[idx + 2] = roughVal;
        rData[idx + 3] = 255;
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  if (roughCtx && roughData) {
    roughCtx.putImageData(roughData, 0, 0);
  }

  if (options?.cautionShoulders) {
    renderCautionShoulderPattern(ctx, size, shoulderWidth);
  }

  // Rubbered-in racing tire marks along braking & corner lanes
  ctx.fillStyle = 'rgba(12, 12, 12, 0.32)';
  ctx.fillRect(Math.round(128 * scale), 0, Math.round(38 * scale), size);
  ctx.fillRect(Math.round(346 * scale), 0, Math.round(38 * scale), size);

  // Subtle weathered FIA dark neutral bitumen center joint
  ctx.fillStyle = 'rgba(14, 14, 14, 0.44)';
  ctx.fillRect(Math.round(254 * scale), 0, Math.max(3, Math.round(4 * scale)), size);

  // Crisp FIA neutral white track limit lines
  const lineW = Math.max(6, Math.round(9 * scale));
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(shoulderWidth, 0, lineW, size);
  ctx.fillRect(size - shoulderWidth - lineW, 0, lineW, size);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = anisotropy;
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;

  let normalMap: THREE.CanvasTexture | null = null;
  if (generateNormal && heightField) {
    const normCanvas = document.createElement('canvas');
    normCanvas.width = size;
    normCanvas.height = size;
    const normCtx = normCanvas.getContext('2d')!;
    const normData = normCtx.createImageData(size, size);
    const nBytes = normData.data;
    const mask = size - 1;
    const strength = 2.6;

    for (let y = 0; y < size; y++) {
      const yUp = ((y - 1) & mask) * size;
      const yDn = ((y + 1) & mask) * size;
      const yRow = y * size;
      for (let x = 0; x < size; x++) {
        const xL = (x - 1) & mask;
        const xR = (x + 1) & mask;
        const dx = (heightField[yRow + xR] - heightField[yRow + xL]) * strength;
        const dy = (heightField[yDn + x] - heightField[yUp + x]) * strength;
        const invLen = 1 / Math.sqrt(dx * dx + dy * dy + 1);
        const idx = (yRow + x) * 4;
        nBytes[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
        nBytes[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
        nBytes[idx + 2] = Math.round((invLen * 0.5 + 0.5) * 255);
        nBytes[idx + 3] = 255;
      }
    }
    normCtx.putImageData(normData, 0, 0);
    normalMap = new THREE.CanvasTexture(normCanvas);
    normalMap.wrapS = THREE.RepeatWrapping;
    normalMap.wrapT = THREE.RepeatWrapping;
    normalMap.anisotropy = anisotropy;
    normalMap.needsUpdate = true;
  }

  let roughnessMap: THREE.CanvasTexture | null = null;
  if (roughCanvas) {
    roughnessMap = new THREE.CanvasTexture(roughCanvas);
    roughnessMap.wrapS = THREE.RepeatWrapping;
    roughnessMap.wrapT = THREE.RepeatWrapping;
    roughnessMap.anisotropy = anisotropy;
    roughnessMap.needsUpdate = true;
  }

  return { map, normalMap, roughnessMap };
}

function createGravelTexture(
  isUrbanTarmac: boolean,
  anisotropy: number = 8,
  withNormal: boolean = true
): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture | null } {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const heightBuf = withNormal ? new Float32Array(size * size) : null;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const u = x / (size - 1);
      const n = (fastPixelHash(x, y) - 0.5) * 30 + (fastPixelHash(x >> 1, y >> 1) - 0.5) * 18;
      const pebble = (fastPixelHash(x >> 2, y >> 2) - 0.5) * 14;
      const rake = isUrbanTarmac ? 0 : Math.sin((y / size) * Math.PI * 10) * 3.5;
      const idx = i * 4;
      if (isUrbanTarmac) {
        const base = 36 + n * 0.42;
        d[idx] = Math.max(15, Math.min(75, base));
        d[idx + 1] = Math.max(18, Math.min(82, base + 4));
        d[idx + 2] = Math.max(24, Math.min(95, base + 12));
        d[idx + 3] = 255;
      } else {
        // Warm natural F1 crushed-pebble gravel with soft feathered side edges
        const base = 164 + n + pebble - rake * 0.4;
        d[idx] = Math.max(90, Math.min(220, base + 6));
        d[idx + 1] = Math.max(80, Math.min(204, base - 8));
        d[idx + 2] = Math.max(64, Math.min(182, base - 26));
        const edgeDist = Math.min(u, 1 - u);
        const edgeT = THREE.MathUtils.clamp(edgeDist / 0.14, 0, 1);
        const edgeAlpha = edgeT * edgeT * (3 - 2 * edgeT);
        d[idx + 3] = Math.round(edgeAlpha * 255);
      }
      if (heightBuf) {
        heightBuf[i] = n * 0.024 + pebble * 0.018 + rake * 0.02;
      }
    }
  }
  ctx.putImageData(img, 0, 0);

  if (isUrbanTarmac) {
    // Runoff blue/red safety stripes (Paul Ricard / Monaco modern style)
    ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
    for (let y = 0; y < size; y += 32) {
      ctx.fillRect(0, y, size, 12);
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1, 3);
  map.anisotropy = anisotropy;
  map.colorSpace = THREE.SRGBColorSpace;

  let normalMap: THREE.CanvasTexture | null = null;
  if (withNormal && heightBuf) {
    const nCanvas = document.createElement('canvas');
    nCanvas.width = size;
    nCanvas.height = size;
    const nCtx = nCanvas.getContext('2d')!;
    const nImg = nCtx.createImageData(size, size);
    const nd = nImg.data;
    const mask = size - 1;
    for (let y = 0; y < size; y++) {
      const yU = ((y - 1) & mask) * size;
      const yD = ((y + 1) & mask) * size;
      const yR = y * size;
      for (let x = 0; x < size; x++) {
        const dx = (heightBuf[yR + ((x + 1) & mask)] - heightBuf[yR + ((x - 1) & mask)]) * 1.9;
        const dy = (heightBuf[yD + x] - heightBuf[yU + x]) * 1.9;
        const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
        const idx = (yR + x) * 4;
        nd[idx] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
        nd[idx + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
        nd[idx + 2] = Math.round((inv * 0.5 + 0.5) * 255);
        nd[idx + 3] = 255;
      }
    }
    nCtx.putImageData(nImg, 0, 0);
    normalMap = new THREE.CanvasTexture(nCanvas);
    normalMap.wrapS = THREE.ClampToEdgeWrapping;
    normalMap.wrapT = THREE.RepeatWrapping;
    normalMap.repeat.set(1, 3);
    normalMap.anisotropy = anisotropy;
  }

  return { map, normalMap };
}

function createDistanceBoardTexture(
  meters: '200' | '150' | '100' | '50',
  anisotropy = 8
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 160);

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 150);

  ctx.fillStyle =
    meters === '50'
      ? '#dc2626'
      : meters === '100'
      ? '#ea580c'
      : meters === '150'
      ? '#0f172a'
      : '#1e3a8a';
  ctx.fillRect(10, 10, 236, 20);

  ctx.fillStyle = '#0f172a';
  ctx.font = '900 84px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(meters, 128, 92);

  ctx.fillStyle = '#64748b';
  ctx.font = '800 18px sans-serif';
  ctx.fillText('METROS', 128, 138);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

type SponsorBrandStyle = 'standard' | 'chevron' | 'stripe' | 'crest';

interface SponsorBrandSpec {
  title: string;
  sub: string;
  bg: string;
  fg: string;
  acc: string;
  style?: SponsorBrandStyle;
}

function getCircuitSponsorPalette(
  themeId: string,
  isHistoricEra: boolean,
  parsedEraYear: number | null,
  eraYear?: string
): {
  header: SponsorBrandSpec;
  local: SponsorBrandSpec[];
  global: SponsorBrandSpec[];
} {
  const eraLabel = eraYear ? `TEMPORADA ${eraYear}` : 'ERA CLÁSSICA F1';
  if (isHistoricEra) {
    const isKartEra = Boolean(parsedEraYear && parsedEraYear <= 1980);
    if (isKartEra) {
      return {
        header: {
          title: 'CASTROL R · INTERLAGOS',
          sub: `CAMPEONATO DE KART · ${eraYear || '1973'}`,
          bg: '#006837',
          fg: '#ffffff',
          acc: '#dc2626',
          style: 'crest',
        },
        local: [
          {
            title: 'PETROBRAS',
            sub: 'KARTÓDROMO DE INTERLAGOS',
            bg: '#007a3d',
            fg: '#fde047',
            acc: '#ffffff',
            style: 'stripe',
          },
          {
            title: 'PARILLA · DAP',
            sub: 'MOTORES 100cc CIK-FIA',
            bg: '#1c1917',
            fg: '#facc15',
            acc: '#dc2626',
            style: 'standard',
          },
        ],
        global: [
          { title: 'CASTROL R', sub: 'LUBRIFICAÇÃO 2 TEMPOS', bg: '#007a3d', fg: '#ffffff', acc: '#dc2626', style: 'stripe' },
          { title: 'PNEUS VEGA', sub: 'ADERÊNCIA EM CHUVA', bg: '#14532d', fg: '#ffffff', acc: '#facc15', style: 'standard' },
          { title: 'CHAMPION', sub: 'VELAS DE IGNIÇÃO', bg: '#b91c1c', fg: '#ffffff', acc: '#111827', style: 'chevron' },
          { title: 'BENDIX', sub: 'SISTEMAS DE FREIO', bg: '#0c2340', fg: '#ffffff', acc: '#ef4444', style: 'stripe' },
          { title: 'PIRELLI', sub: 'COMPETIÇÃO KART', bg: '#ffd100', fg: '#111827', acc: '#dc2626', style: 'crest' },
          { title: 'SHELL', sub: 'COMBUSTÍVEL DE PISTA', bg: '#dd1d21', fg: '#fbce07', acc: '#ffffff', style: 'standard' },
        ],
      };
    }

    const classicLocalMap: Record<string, SponsorBrandSpec> = {
      interlagos: { title: 'PETROBRAS', sub: `GP DO BRASIL · ${eraYear || '1991'}`, bg: '#007a3d', fg: '#fde047', acc: '#ffffff', style: 'stripe' },
      monaco: { title: 'ACM · MONACO', sub: `GRAND PRIX DE MONACO ${eraYear || ''}`.trim(), bg: '#7f1d1d', fg: '#f8fafc', acc: '#facc15', style: 'crest' },
      monza: { title: 'AGIP · MONZA', sub: `GRAN PREMIO D'ITALIA ${eraYear || ''}`.trim(), bg: '#111827', fg: '#facc15', acc: '#dc2626', style: 'stripe' },
      spa: { title: 'FRANCORCHAMPS', sub: `BELGIAN GRAND PRIX ${eraYear || ''}`.trim(), bg: '#b91c1c', fg: '#ffffff', acc: '#facc15', style: 'standard' },
      suzuka: { title: 'HONDA · SUZUKA', sub: `JAPANESE GRAND PRIX ${eraYear || ''}`.trim(), bg: '#dc2626', fg: '#ffffff', acc: '#111827', style: 'stripe' },
      silverstone: { title: 'RAC · SILVERSTONE', sub: `BRITISH GRAND PRIX ${eraYear || ''}`.trim(), bg: '#002f6c', fg: '#ffffff', acc: '#dc2626', style: 'crest' },
      donington: { title: 'SEGA · DONINGTON', sub: `EUROPEAN GP ${eraYear || '1993'}`, bg: '#0c2340', fg: '#38bdf8', acc: '#ffffff', style: 'stripe' },
      estoril: { title: 'GALP · ESTORIL', sub: `GP DE PORTUGAL ${eraYear || '1985'}`, bg: '#ea580c', fg: '#ffffff', acc: '#111827', style: 'standard' },
    };
    const localClassic = classicLocalMap[themeId] || {
      title: themeId.replace(/_/g, ' ').toUpperCase(),
      sub: `GRANDE PRÊMIO ${eraYear || 'HISTÓRICO'}`.trim(),
      bg: '#1e293b',
      fg: '#facc15',
      acc: '#dc2626',
      style: 'crest' as SponsorBrandStyle,
    };

    return {
      header: {
        title: parsedEraYear && parsedEraYear >= 1986 ? 'TAG HEUER · F1' : 'GOODYEAR · GP',
        sub: `${themeId.replace(/_/g, ' ').toUpperCase()} · ${eraLabel}`,
        bg: '#0c2340',
        fg: '#facc15',
        acc: '#dc2626',
        style: 'crest',
      },
      local: [
        localClassic,
        {
          title: parsedEraYear && parsedEraYear >= 1988 ? 'HONDA F1' : 'RENAULT F1',
          sub: 'POTÊNCIA DE GRANDE PRÊMIO',
          bg: '#dc2626',
          fg: '#ffffff',
          acc: '#111827',
          style: 'stripe',
        },
      ],
      global: [
        { title: 'MARLBORO', sub: 'WORLD CHAMPIONSHIP TEAM', bg: '#dc2626', fg: '#ffffff', acc: '#111827', style: 'chevron' },
        { title: 'GOODYEAR', sub: 'EAGLE F1 RACING TYRES', bg: '#002f6c', fg: '#ffd100', acc: '#ffffff', style: 'crest' },
        { title: 'SHELL', sub: 'FORMULA 1 FUEL & OIL', bg: '#dd1d21', fg: '#fbce07', acc: '#ffffff', style: 'stripe' },
        { title: 'TAG HEUER', sub: 'OFFICIAL TIMEKEEPER', bg: '#14532d', fg: '#ffffff', acc: '#dc2626', style: 'crest' },
        { title: 'MOBIL 1', sub: 'SYNTHETIC MOTOR OIL', bg: '#f8fafc', fg: '#004b87', acc: '#e11d48', style: 'stripe' },
        { title: 'ELF', sub: 'CARBURANTS COMPETITION', bg: '#0c2340', fg: '#f8fafc', acc: '#dc2626', style: 'standard' },
        { title: 'CANON', sub: 'OFFICIAL CAMERA', bg: '#f8fafc', fg: '#cc0000', acc: '#111827', style: 'standard' },
        { title: 'CASTROL', sub: 'GTX RACING', bg: '#007a3d', fg: '#ffffff', acc: '#dc2626', style: 'stripe' },
      ],
    };
  }

  const modernLocalMap: Record<string, SponsorBrandSpec[]> = {
    interlagos: [
      { title: 'PETROBRAS', sub: 'GRANDE PRÊMIO DE SÃO PAULO', bg: '#008542', fg: '#fde047', acc: '#ffffff', style: 'stripe' },
      { title: 'PORTO SEGURO', sub: 'INTERLAGOS · SÃO PAULO', bg: '#0077c8', fg: '#ffffff', acc: '#38bdf8', style: 'standard' },
    ],
    monaco: [
      { title: 'TAG HEUER', sub: 'GRAND PRIX DE MONACO', bg: '#111827', fg: '#ffffff', acc: '#dc2626', style: 'crest' },
      { title: 'ACM · MONACO', sub: 'AUTOMOBILE CLUB DE MONACO', bg: '#7f1d1d', fg: '#f8fafc', acc: '#facc15', style: 'crest' },
    ],
    monza: [
      { title: 'PIRELLI · MONZA', sub: 'AUTODROMO NAZIONALE MONZA', bg: '#dc2626', fg: '#ffd100', acc: '#ffffff', style: 'crest' },
      { title: 'BREMBO', sub: 'TEMPIO DELLA VELOCITÀ', bg: '#991b1b', fg: '#ffffff', acc: '#111827', style: 'stripe' },
    ],
    spa: [
      { title: 'SPA-FRANCORCHAMPS', sub: 'EAU ROUGE · BELGIAN GP', bg: '#b91c1c', fg: '#ffffff', acc: '#facc15', style: 'stripe' },
      { title: 'TOTALENERGIES', sub: 'PERFORMANCE LUBRICANTS', bg: '#0f172a', fg: '#ef4444', acc: '#38bdf8', style: 'standard' },
    ],
    suzuka: [
      { title: 'HONDA', sub: 'SUZUKA CIRCUIT · JAPANESE GP', bg: '#dc2626', fg: '#ffffff', acc: '#111827', style: 'stripe' },
      { title: 'SUZUKA CIRCUIT', sub: 'MOBILITYLAND · 130R', bg: '#0f172a', fg: '#f8fafc', acc: '#ef4444', style: 'standard' },
    ],
    silverstone: [
      { title: 'PETRONAS', sub: 'BRITISH GRAND PRIX', bg: '#004d40', fg: '#ffffff', acc: '#00d2be', style: 'stripe' },
      { title: 'SILVERSTONE', sub: 'HOME OF BRITISH MOTORSPORT', bg: '#111827', fg: '#f8fafc', acc: '#dc2626', style: 'crest' },
    ],
    red_bull_ring: [
      { title: 'RED BULL', sub: 'RED BULL RING · SPIELBERG', bg: '#0c1e42', fg: '#facc15', acc: '#dc2626', style: 'chevron' },
      { title: 'RAUCH', sub: 'AUSTRIAN GRAND PRIX', bg: '#991b1b', fg: '#ffffff', acc: '#fde047', style: 'stripe' },
    ],
    cota: [
      { title: 'DELL TECHNOLOGIES', sub: 'CIRCUIT OF THE AMERICAS', bg: '#007db8', fg: '#ffffff', acc: '#0f172a', style: 'stripe' },
      { title: 'CHEVRON', sub: 'UNITED STATES GRAND PRIX', bg: '#1e3a8a', fg: '#ffffff', acc: '#ef4444', style: 'chevron' },
    ],
    yas_marina: [
      { title: 'ETIHAD AIRWAYS', sub: 'ABU DHABI GRAND PRIX', bg: '#291d12', fg: '#f3d285', acc: '#ffffff', style: 'crest' },
      { title: 'ADNOC', sub: 'YAS MARINA CIRCUIT', bg: '#00338d', fg: '#ffffff', acc: '#38bdf8', style: 'stripe' },
    ],
    marina_bay: [
      { title: 'SINGAPORE AIRLINES', sub: 'SINGAPORE GRAND PRIX', bg: '#0c1e3e', fg: '#f5c451', acc: '#ffffff', style: 'crest' },
      { title: 'MARINA BAY', sub: 'NIGHT RACE · STREET CIRCUIT', bg: '#111827', fg: '#38bdf8', acc: '#facc15', style: 'stripe' },
    ],
    zandvoort: [
      { title: 'CM.COM', sub: 'CIRCUIT ZANDVOORT · DUTCH GP', bg: '#0a192f', fg: '#38bdf8', acc: '#ff6b00', style: 'stripe' },
      { title: 'HEINEKEN · ZANDVOORT', sub: 'DUTCH GRAND PRIX', bg: '#006837', fg: '#ffffff', acc: '#f97316', style: 'crest' },
    ],
    imola: [
      { title: 'AUTODROMO IMOLA', sub: 'ENZO E DINO FERRARI', bg: '#14532d', fg: '#ffffff', acc: '#dc2626', style: 'crest' },
      { title: 'PIRELLI · IMOLA', sub: 'EMILIA ROMAGNA GP', bg: '#111827', fg: '#ffd100', acc: '#dc2626', style: 'stripe' },
    ],
    montreal: [
      { title: 'BELL', sub: 'CIRCUIT GILLES VILLENEUVE', bg: '#00549a', fg: '#ffffff', acc: '#38bdf8', style: 'stripe' },
      { title: 'AIR CANADA', sub: 'GRAND PRIX DU CANADA', bg: '#111827', fg: '#ffffff', acc: '#dc2626', style: 'standard' },
    ],
    hungaroring: [
      { title: 'MOL GROUP', sub: 'HUNGARORING · BUDAPEST', bg: '#14532d', fg: '#f8fafc', acc: '#dc2626', style: 'stripe' },
      { title: 'HUNGARORING', sub: 'MAGYAR NAGYDÍJ', bg: '#7f1d1d', fg: '#ffffff', acc: '#22c55e', style: 'crest' },
    ],
    donington: [
      { title: 'CASTROL', sub: 'DONINGTON PARK · EUROPEAN GP', bg: '#007a3d', fg: '#ffffff', acc: '#dc2626', style: 'stripe' },
      { title: 'DUNLOP', sub: 'CRANER CURVES · DONINGTON', bg: '#111827', fg: '#ffd100', acc: '#dc2626', style: 'chevron' },
    ],
    nurburgring: [
      { title: 'BILSTEIN', sub: 'NÜRBURGRING · EIFEL GP', bg: '#003366', fg: '#ffd100', acc: '#ffffff', style: 'stripe' },
      { title: 'RAVENOL', sub: 'GREEN HELL · NÜRBURGRING', bg: '#111827', fg: '#eab308', acc: '#38bdf8', style: 'standard' },
    ],
  };

  return {
    header: {
      title: 'ROLEX · FORMULA 1',
      sub: 'OFFICIAL TIMEPIECE & TIMING',
      bg: '#004d2c',
      fg: '#e8c45e',
      acc: '#ffffff',
      style: 'crest',
    },
    local: modernLocalMap[themeId] || modernLocalMap.interlagos,
    global: [
      { title: 'ROLEX', sub: 'OFFICIAL TIMEPIECE', bg: '#006039', fg: '#e8c45e', acc: '#ffffff', style: 'crest' },
      { title: 'PIRELLI', sub: 'P ZERO · OFFICIAL TYRE', bg: '#ffd100', fg: '#111827', acc: '#dc2626', style: 'crest' },
      { title: 'ARAMCO', sub: 'POWERED BY HOW', bg: '#041e42', fg: '#ffffff', acc: '#00a651', style: 'stripe' },
      { title: 'DHL', sub: 'OFFICIAL LOGISTICS PARTNER', bg: '#ffcc00', fg: '#d40511', acc: '#111827', style: 'stripe' },
      { title: 'HEINEKEN 0.0', sub: 'WHEN YOU DRIVE, NEVER DRINK', bg: '#006837', fg: '#ffffff', acc: '#dc2626', style: 'crest' },
      { title: 'QATAR AIRWAYS', sub: 'OFFICIAL AIRLINE PARTNER', bg: '#5c0632', fg: '#ffffff', acc: '#e2c07d', style: 'stripe' },
      { title: 'AWS', sub: 'POWERED BY AWS', bg: '#232f3e', fg: '#ffffff', acc: '#ff9900', style: 'standard' },
      { title: 'CRYPTO.COM', sub: 'OFFICIAL PARTNER', bg: '#0b1426', fg: '#ffffff', acc: '#1199fa', style: 'stripe' },
      { title: 'MSC CRUISES', sub: 'GLOBAL PARTNER', bg: '#002244', fg: '#ffffff', acc: '#d4af37', style: 'crest' },
      { title: 'LENOVO', sub: 'OFFICIAL TECH PARTNER', bg: '#e2231a', fg: '#ffffff', acc: '#111827', style: 'standard' },
    ],
  };
}

function createRoundedSponsorBoardGeo(
  baseW = 6.0,
  baseH = 1.2,
  baseD = 0.14,
  cornerR = 0.11
): THREE.BufferGeometry {
  const bevel = 0.018;
  const hw = Math.max(0.2, baseW * 0.5 - bevel);
  const hh = Math.max(0.1, baseH * 0.5 - bevel);
  const r = Math.min(cornerR, hw * 0.35, hh * 0.42);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.absarc(hw - r, -hh + r, r, -Math.PI / 2, 0, false);
  shape.lineTo(hw, hh - r);
  shape.absarc(hw - r, hh - r, r, 0, Math.PI / 2, false);
  shape.lineTo(-hw + r, hh);
  shape.absarc(-hw + r, hh - r, r, Math.PI / 2, Math.PI, false);
  shape.lineTo(-hw, -hh + r);
  shape.absarc(-hw + r, -hh + r, r, Math.PI, Math.PI * 1.5, false);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.04, baseD - bevel * 2),
    steps: 1,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 4,
  });
  geo.center();

  const posAttr = geo.attributes.position;
  const normAttr = geo.attributes.normal;
  const uvAttr = geo.attributes.uv;
  for (let i = 0; i < posAttr.count; i++) {
    const nz = normAttr.getZ(i);
    if (Math.abs(nz) > 0.92) {
      let u = THREE.MathUtils.clamp((posAttr.getX(i) + baseW * 0.5) / baseW, 0.002, 0.998);
      if (nz < 0) u = 1 - u;
      const v = THREE.MathUtils.clamp((posAttr.getY(i) + baseH * 0.5) / baseH, 0.002, 0.998);
      uvAttr.setXY(i, u, v);
    } else {
      uvAttr.setXY(i, 0.003, 0.003);
    }
  }
  uvAttr.needsUpdate = true;
  geo.computeBoundingSphere();
  return geo;
}

function createSponsorBannerTexture(
  title: string,
  subtitle: string,
  bgColor: string,
  textColor: string,
  accentColor: string,
  anisotropy = 8,
  style: SponsorBrandStyle = 'standard'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 128);

  // Subtle brushed metal/vinyl horizontal panel sheen
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, 'rgba(255,255,255,0.10)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.24)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 128);

  if (style === 'chevron') {
    // Classic motorsport chevron side frame
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(58, 0);
    ctx.lineTo(28, 64);
    ctx.lineTo(58, 128);
    ctx.lineTo(0, 128);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(512, 0);
    ctx.lineTo(454, 0);
    ctx.lineTo(484, 64);
    ctx.lineTo(454, 128);
    ctx.lineTo(512, 128);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = accentColor;
    ctx.fillRect(0, 116, 512, 12);
  } else if (style === 'stripe') {
    // Sleek broadcast speed-bars on left & right flanks
    ctx.fillStyle = accentColor;
    ctx.fillRect(0, 0, 16, 128);
    ctx.fillRect(496, 0, 16, 128);
    ctx.fillRect(24, 18, 46, 8);
    ctx.fillRect(24, 34, 32, 8);
    ctx.fillRect(442, 18, 46, 8);
    ctx.fillRect(456, 34, 32, 8);
    ctx.fillRect(0, 114, 512, 14);
  } else if (style === 'crest') {
    // Championship gold/accent top + bottom border rails
    ctx.fillStyle = accentColor;
    ctx.fillRect(0, 0, 512, 10);
    ctx.fillRect(0, 114, 512, 14);
    ctx.fillRect(0, 0, 18, 128);
    ctx.fillRect(494, 0, 18, 128);
  } else {
    ctx.fillStyle = accentColor;
    ctx.fillRect(0, 0, 22, 128);
    ctx.fillRect(490, 0, 22, 128);
    ctx.fillRect(0, 114, 512, 14);
  }

  // Auto-fit main sponsor wordmark safely inside padded canvas bounds
  const maxTitleW = style === 'stripe' ? 356 : 426;
  let titleFontSize = 56;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  while (titleFontSize > 24) {
    ctx.font = `900 ${titleFontSize}px sans-serif`;
    if (ctx.measureText(title).width <= maxTitleW) break;
    titleFontSize -= 2;
  }

  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillText(title, 256, 54);
  ctx.fillStyle = textColor;
  ctx.fillText(title, 256, 51);

  const maxSubW = 430;
  let subFontSize = 21;
  while (subFontSize > 13) {
    ctx.font = `800 ${subFontSize}px sans-serif`;
    if (ctx.measureText(subtitle).width <= maxSubW) break;
    subFontSize -= 1;
  }
  ctx.fillStyle = style === 'chevron' ? '#ffffff' : accentColor;
  ctx.fillText(subtitle, 256, 94);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createFinishLineTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const rows = 4;
  const cols = 16;
  const cellW = 512 / cols;
  const cellH = 128 / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#f1f5f9' : '#0f172a';
      ctx.fillRect(c * cellW, r * cellH, cellW, cellH);
    }
  }
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  ctx.fillRect(0, 0, 512, 6);
  ctx.fillRect(0, 122, 512, 6);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = anisotropy;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createCurbTexture(
  c1: string,
  c2: string,
  anisotropy = 8,
  withNormal = true
): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture | null } {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Painted FIA alternating blocks ALONG track direction (V) with mortar seams & tire edge scuff
  ctx.fillStyle = c1;
  ctx.fillRect(0, 0, w, h * 0.5);
  ctx.fillStyle = c2;
  ctx.fillRect(0, h * 0.5, w, h * 0.5);

  // Dark concrete expansion joint lines between painted curb blocks
  ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
  ctx.fillRect(0, 0, w, 4);
  ctx.fillRect(0, h * 0.5 - 2, w, 4);
  ctx.fillRect(0, h - 4, w, 4);

  // Subtle weathered grain speckles
  for (let k = 0; k < 420; k++) {
    const gx = fastPixelHash(k, 19) * w;
    const gy = fastPixelHash(k, 53) * h;
    ctx.fillStyle = k % 2 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.07)';
    ctx.fillRect(gx, gy, 3, 3);
  }

  // Serrated rumble shading ribs along V (track forward)
  for (let y = 0; y < h; y += 16) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
    ctx.fillRect(0, y, w, 4);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(0, y + 4, w, 3);
  }

  // Rubber tire scuff strip near inner road edge (u near 1)
  ctx.fillStyle = 'rgba(2, 6, 23, 0.28)';
  ctx.fillRect(w - 26, 0, 26, h);

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = anisotropy;
  map.colorSpace = THREE.SRGBColorSpace;

  let normalMap: THREE.CanvasTexture | null = null;
  if (withNormal) {
    const nCanvas = document.createElement('canvas');
    nCanvas.width = w;
    nCanvas.height = h;
    const nCtx = nCanvas.getContext('2d')!;
    const nImg = nCtx.createImageData(w, h);
    const nd = nImg.data;
    for (let y = 0; y < h; y++) {
      // Sawtooth rumble profile along V (track forward) + mortar groove at y=0 and y=h/2
      const ribPhase = (y % 16) / 16;
      const nyBase = ribPhase < 0.25 ? -0.52 : ribPhase < 0.65 ? 0.34 : 0.0;
      const joint = y < 3 || Math.abs(y - h * 0.5) < 2 || y > h - 3 ? -0.45 : 0;
      const ny = nyBase + joint;
      for (let x = 0; x < w; x++) {
        const dx = (fastPixelHash(x, y) - 0.5) * 0.12;
        const inv = 1 / Math.sqrt(dx * dx + ny * ny + 1);
        const idx = (y * w + x) * 4;
        nd[idx] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
        nd[idx + 1] = Math.round((-ny * inv * 0.5 + 0.5) * 255);
        nd[idx + 2] = Math.round((inv * 0.5 + 0.5) * 255);
        nd[idx + 3] = 255;
      }
    }
    nCtx.putImageData(nImg, 0, 0);
    normalMap = new THREE.CanvasTexture(nCanvas);
    normalMap.wrapS = THREE.RepeatWrapping;
    normalMap.wrapT = THREE.RepeatWrapping;
    normalMap.anisotropy = anisotropy;
  }

  return { map, normalMap };
}

// Corrugated steel Armco rail or precast concrete FIA barrier textures with tangent-space normalMap
function createBarrierTextures(
  isStreetWall: boolean,
  isClassic80s: boolean,
  anisotropy = 8,
  withNormal = true
): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture | null } {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  if (isStreetWall) {
    // Concrete street circuit barrier with weathering & classic painted top stripe
    ctx.fillStyle = isClassic80s ? '#cbd5e1' : '#cbd5e1';
    ctx.fillRect(0, 0, w, h);
    for (let k = 0; k < 600; k++) {
      const gx = fastPixelHash(k, 13) * w;
      const gy = fastPixelHash(k, 47) * h;
      ctx.fillStyle = k % 2 === 0 ? 'rgba(15,23,42,0.11)' : 'rgba(255,255,255,0.09)';
      ctx.fillRect(gx, gy, 3, 2);
    }
    for (let y = 0; y < h; y += 32) {
      ctx.fillStyle = y % 64 === 0 ? (isClassic80s ? '#b91c1c' : '#dc2626') : '#e2e8f0';
      ctx.fillRect(w - 28, y, 22, 32);
    }
    ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.fillRect(0, 0, w, 4);
    ctx.fillRect(0, h - 4, w, 4);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
    ctx.fillRect(0, 0, 44, h);
  } else {
    // Triple-corrugated steel Armco guardrail (weathered galvanized/patinated steel in historic eras)
    ctx.fillStyle = isClassic80s ? '#78716c' : '#94a3b8';
    ctx.fillRect(0, 0, w, h);

    [0.24, 0.52, 0.78].forEach((pos) => {
      const cx = Math.round(pos * w);
      ctx.fillStyle = isClassic80s ? '#a8a29e' : '#cbd5e1';
      ctx.fillRect(cx - 10, 0, 20, h);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.38)';
      ctx.fillRect(cx - 14, 0, 4, h);
      ctx.fillRect(cx + 10, 0, 4, h);
    });
    if (isClassic80s) {
      for (let k = 0; k < 220; k++) {
        const gx = fastPixelHash(k, 29) * w;
        const gy = fastPixelHash(k, 71) * h;
        ctx.fillStyle = k % 3 === 0 ? 'rgba(120, 53, 15, 0.24)' : 'rgba(15, 23, 42, 0.16)';
        ctx.fillRect(gx, gy, 6, 4);
      }
    }
    // Splice bolts & dark ground shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
    ctx.fillRect(0, 0, 18, h);
    for (let y = 16; y < h; y += 64) {
      ctx.fillStyle = '#334155';
      ctx.fillRect(60, y, 5, 5);
      ctx.fillRect(130, y, 5, 5);
      ctx.fillRect(198, y, 5, 5);
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = anisotropy;
  map.colorSpace = THREE.SRGBColorSpace;

  let normalMap: THREE.CanvasTexture | null = null;
  if (withNormal) {
    const nCanvas = document.createElement('canvas');
    nCanvas.width = w;
    nCanvas.height = h;
    const nCtx = nCanvas.getContext('2d')!;
    const nImg = nCtx.createImageData(w, h);
    const nd = nImg.data;
    for (let y = 0; y < h; y++) {
      const dy = !isStreetWall ? 0 : y < 4 || y > h - 4 ? 0.45 : 0;
      for (let x = 0; x < w; x++) {
        let dx = 0;
        if (!isStreetWall) {
          // Corrugated steel sine ribs along height (X in UV)
          dx = Math.cos((x / w) * Math.PI * 6) * 0.55;
        } else {
          dx = (fastPixelHash(x, y) - 0.5) * 0.14;
        }
        const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
        const idx = (y * w + x) * 4;
        nd[idx] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
        nd[idx + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
        nd[idx + 2] = Math.round((inv * 0.5 + 0.5) * 255);
        nd[idx + 3] = 255;
      }
    }
    nCtx.putImageData(nImg, 0, 0);
    normalMap = new THREE.CanvasTexture(nCanvas);
    normalMap.wrapS = THREE.RepeatWrapping;
    normalMap.wrapT = THREE.RepeatWrapping;
    normalMap.anisotropy = anisotropy;
  }

  return { map, normalMap };
}

function createVergeTexture(
  themeId: string,
  anisotropy = 8,
  withNormal = true
): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture | null } {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const heightBuf = withNormal ? new Float32Array(size * size) : null;

  const isStreet = themeId === 'monaco' || themeId === 'marina_bay';
  const isYas = themeId === 'yas_marina';
  const isSandy = themeId === 'zandvoort' || themeId === 'cota';

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const u = x / size;
      const nFine = (fastPixelHash(x, y) - 0.5) * 18;
      const nMed = (fastPixelHash(x >> 2, y >> 2) - 0.5) * 16;
      const nPatch = (fastPixelHash(x >> 4, y >> 4) - 0.5) * 12;
      const idx = i * 4;

      if (isStreet) {
        const base = 48 + nFine * 0.4 + nMed * 0.3;
        d[idx] = Math.max(24, Math.min(84, base));
        d[idx + 1] = Math.max(24, Math.min(84, base));
        d[idx + 2] = Math.max(26, Math.min(86, base + 2));
      } else if (isYas) {
        // Yas Marina smooth painted tarmac apron with outer sand verge
        const softWave = Math.sin((y / size) * Math.PI * 4) * 3.0;
        const sandEdge = Math.max(0, (u - 0.82) / 0.18);
        const r = 42 + nFine * 0.35 + softWave + sandEdge * 98;
        const g = 68 + nFine * 0.35 + softWave + sandEdge * 54;
        const b = 98 + nFine * 0.4 + softWave - sandEdge * 18;
        d[idx] = Math.max(20, Math.min(180, r));
        d[idx + 1] = Math.max(30, Math.min(170, g));
        d[idx + 2] = Math.max(35, Math.min(175, b));
      } else {
        // Organic parkland turf matching surrounding hillside terrain (zero harsh perpendicular stripes)
        const curbWear = Math.max(0, 1 - u / 0.075);
        const dryMix = isSandy ? 0.36 : 0.06;
        const rBase =
          (isSandy ? 92 : 42) +
          nFine * 0.45 +
          nMed * 0.45 +
          nPatch * 0.45 +
          curbWear * 36 +
          dryMix * 20;
        const gBase =
          (isSandy ? 96 : 74) +
          nFine * 0.5 +
          nMed * 0.5 +
          nPatch * 0.5 -
          curbWear * 10;
        const bBase =
          (isSandy ? 56 : 36) +
          nFine * 0.35 +
          nMed * 0.35 +
          nPatch * 0.3 +
          curbWear * 16;
        d[idx] = Math.max(22, Math.min(165, rBase));
        d[idx + 1] = Math.max(34, Math.min(165, gBase));
        d[idx + 2] = Math.max(18, Math.min(125, bBase));
      }
      d[idx + 3] = 255;
      if (heightBuf) {
        heightBuf[i] = nFine * 0.014 + nMed * 0.018;
      }
    }
  }
  ctx.putImageData(img, 0, 0);

  if (isYas) {
    ctx.fillStyle = 'rgba(248, 250, 252, 0.20)';
    for (let y = 0; y < size; y += 32) {
      ctx.fillRect(14, y, size - 68, 4);
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = anisotropy;
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;

  let normalMap: THREE.CanvasTexture | null = null;
  if (withNormal && heightBuf) {
    const nCanvas = document.createElement('canvas');
    nCanvas.width = size;
    nCanvas.height = size;
    const nCtx = nCanvas.getContext('2d')!;
    const nImg = nCtx.createImageData(size, size);
    const nd = nImg.data;
    const mask = size - 1;
    for (let y = 0; y < size; y++) {
      const yU = ((y - 1) & mask) * size;
      const yD = ((y + 1) & mask) * size;
      const yR = y * size;
      for (let x = 0; x < size; x++) {
        const dx = (heightBuf[yR + ((x + 1) & mask)] - heightBuf[yR + ((x - 1) & mask)]) * 1.6;
        const dy = (heightBuf[yD + x] - heightBuf[yU + x]) * 1.6;
        const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
        const idx = (yR + x) * 4;
        nd[idx] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
        nd[idx + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
        nd[idx + 2] = Math.round((inv * 0.5 + 0.5) * 255);
        nd[idx + 3] = 255;
      }
    }
    nCtx.putImageData(nImg, 0, 0);
    normalMap = new THREE.CanvasTexture(nCanvas);
    normalMap.wrapS = THREE.RepeatWrapping;
    normalMap.wrapT = THREE.RepeatWrapping;
    normalMap.anisotropy = anisotropy;
  }

  return { map, normalMap };
}

function smoothTightTrackPoints(pts: THREE.Vector3[]): THREE.Vector3[] {
  let work = pts.map((p) => p.clone());
  for (let pass = 0; pass < 3; pass++) {
    const nextPts: THREE.Vector3[] = [];
    const n = work.length;
    for (let i = 0; i < n; i++) {
      // Preserve start/finish straight & pit corridor control points identically
      if (pass === 0 && (i <= 1 || i === n - 1)) {
        nextPts.push(work[i]);
        continue;
      }
      const prev = work[(i - 1 + n) % n];
      const curr = work[i];
      const next = work[(i + 1) % n];
      const v1x = prev.x - curr.x;
      const v1z = prev.z - curr.z;
      const v2x = next.x - curr.x;
      const v2z = next.z - curr.z;
      const l1 = Math.hypot(v1x, v1z);
      const l2 = Math.hypot(v2x, v2z);
      const dot = (v1x * v2x + v1z * v2z) / Math.max(1e-6, l1 * l2);
      const angDeg = (Math.acos(THREE.MathUtils.clamp(dot, -1, 1)) * 180) / Math.PI;
      if (pass === 0 && angDeg < 102) {
        const pull1 = Math.min(0.26, 20 / Math.max(1, l1));
        const pull2 = Math.min(0.26, 20 / Math.max(1, l2));
        nextPts.push(curr.clone().lerp(prev, pull1), curr.clone().lerp(next, pull2));
      } else if (angDeg < 120 && !(i <= 1 || i === n - 1)) {
        const blend = THREE.MathUtils.clamp((120 - angDeg) / 140, 0.06, 0.28);
        const target = prev.clone().add(next).multiplyScalar(0.5);
        nextPts.push(curr.clone().lerp(target, blend));
      } else {
        nextPts.push(curr);
      }
    }
    work = nextPts;
  }
  return work;
}

const REAL_LAYOUT_TRACKS = new Set<string>(['interlagos', 'monaco', 'donington', 'suzuka', 'monza', 'silverstone', 'spa', 'yas_marina', 'red_bull_ring', 'cota', 'marina_bay', 'hungaroring', 'zandvoort', 'imola', 'montreal', 'nurburgring']);

// Official Procedural & Real-World Circuit Splines
export function getTrackControlPoints(trackId: string): THREE.Vector3[] {
  const getRawPoints = (): THREE.Vector3[] => {
  switch (trackId) {
    case 'interlagos':
      // Real 2D layout sourced from TUMFTM/racetrack-database (tracks/SaoPaulo.csv),
      // scaled to 0.80 (~3.44 km) with faithful approximated 3D Interlagos elevation.
      return [
        new THREE.Vector3(0.0, 13.8, -0.0),
        new THREE.Vector3(59.96, 13.67, 0.0),
        new THREE.Vector3(127.93, 11.48, -0.89),
        new THREE.Vector3(195.89, 6.58, -1.76),
        new THREE.Vector3(231.83, 4.35, -2.99),
        new THREE.Vector3(251.09, 2.87, -8.11),
        new THREE.Vector3(262.03, 1.94, -12.98),
        new THREE.Vector3(268.16, 1.34, -17.9),
        new THREE.Vector3(274.76, 0.45, -27.83),
        new THREE.Vector3(277.79, -0.11, -35.43),
        new THREE.Vector3(278.71, -0.59, -43.11),
        new THREE.Vector3(277.81, -0.81, -46.81),
        new THREE.Vector3(269.54, -1.57, -60.71),
        new THREE.Vector3(255.15, -2.2, -84.58),
        new THREE.Vector3(251.89, -2.32, -96.04),
        new THREE.Vector3(252.14, -2.36, -104.08),
        new THREE.Vector3(252.94, -2.37, -107.95),
        new THREE.Vector3(256.66, -2.38, -114.77),
        new THREE.Vector3(273.57, -2.25, -131.82),
        new THREE.Vector3(290.45, -1.94, -154.08),
        new THREE.Vector3(300.82, -1.63, -175.64),
        new THREE.Vector3(305.92, -1.39, -194.95),
        new THREE.Vector3(307.32, -1.22, -214.82),
        new THREE.Vector3(304.58, -1.12, -234.56),
        new THREE.Vector3(296.18, -0.97, -256.98),
        new THREE.Vector3(285.66, -0.82, -273.88),
        new THREE.Vector3(269.15, -0.63, -291.31),
        new THREE.Vector3(249.89, -0.43, -305.42),
        new THREE.Vector3(208.73, -0.01, -330.09),
        new THREE.Vector3(155.9, 0.47, -358.44),
        new THREE.Vector3(96.5, 1.11, -391.49),
        new THREE.Vector3(37.03, 1.81, -424.39),
        new THREE.Vector3(-22.44, 2.44, -457.32),
        new THREE.Vector3(-81.82, 3.45, -490.39),
        new THREE.Vector3(-137.65, 4.0, -521.59),
        new THREE.Vector3(-183.27, 3.42, -546.57),
        new THREE.Vector3(-194.56, 3.04, -550.07),
        new THREE.Vector3(-206.64, 2.56, -551.25),
        new THREE.Vector3(-214.55, 2.21, -550.29),
        new THREE.Vector3(-221.71, 1.83, -546.99),
        new THREE.Vector3(-227.76, 1.44, -541.89),
        new THREE.Vector3(-236.74, 0.6, -528.77),
        new THREE.Vector3(-253.31, -1.48, -492.38),
        new THREE.Vector3(-263.58, -2.8, -462.11),
        new THREE.Vector3(-266.12, -3.29, -442.4),
        new THREE.Vector3(-263.4, -3.45, -414.54),
        new THREE.Vector3(-258.41, -3.29, -395.32),
        new THREE.Vector3(-249.75, -2.96, -377.34),
        new THREE.Vector3(-227.16, -2.08, -349.38),
        new THREE.Vector3(-187.42, -0.53, -304.45),
        new THREE.Vector3(-146.0, 1.04, -255.71),
        new THREE.Vector3(-102.72, 2.98, -203.29),
        new THREE.Vector3(-75.56, 3.85, -168.77),
        new THREE.Vector3(-67.94, 4.16, -154.64),
        new THREE.Vector3(-64.86, 4.39, -143.28),
        new THREE.Vector3(-65.73, 4.56, -135.39),
        new THREE.Vector3(-71.51, 5.06, -112.09),
        new THREE.Vector3(-79.78, 5.47, -93.97),
        new THREE.Vector3(-92.25, 5.87, -78.41),
        new THREE.Vector3(-109.7, 6.31, -62.09),
        new THREE.Vector3(-120.21, 6.51, -56.26),
        new THREE.Vector3(-135.66, 6.75, -52.64),
        new THREE.Vector3(-159.64, 7.04, -51.52),
        new THREE.Vector3(-207.43, 7.27, -55.55),
        new THREE.Vector3(-231.0, 7.17, -59.91),
        new THREE.Vector3(-238.45, 7.09, -62.72),
        new THREE.Vector3(-244.31, 6.98, -67.68),
        new THREE.Vector3(-246.32, 6.91, -71.16),
        new THREE.Vector3(-248.85, 6.75, -78.72),
        new THREE.Vector3(-249.69, 6.57, -86.75),
        new THREE.Vector3(-248.2, 6.36, -94.5),
        new THREE.Vector3(-244.25, 6.14, -101.36),
        new THREE.Vector3(-235.88, 5.77, -109.83),
        new THREE.Vector3(-220.61, 5.07, -122.77),
        new THREE.Vector3(-213.37, 4.63, -132.33),
        new THREE.Vector3(-209.36, 4.19, -143.44),
        new THREE.Vector3(-208.98, 4.03, -147.41),
        new THREE.Vector3(-209.93, 3.73, -155.29),
        new THREE.Vector3(-213.31, 3.44, -162.43),
        new THREE.Vector3(-218.52, 3.14, -168.5),
        new THREE.Vector3(-228.27, 2.71, -175.4),
        new THREE.Vector3(-239.51, 2.31, -179.37),
        new THREE.Vector3(-247.43, 2.07, -180.26),
        new THREE.Vector3(-259.34, 1.72, -178.98),
        new THREE.Vector3(-274.02, 1.34, -172.83),
        new THREE.Vector3(-311.65, 0.74, -150.07),
        new THREE.Vector3(-336.92, 0.54, -138.19),
        new THREE.Vector3(-356.26, 0.43, -133.38),
        new THREE.Vector3(-388.22, 0.2, -133.22),
        new THREE.Vector3(-404.27, 0.02, -133.66),
        new THREE.Vector3(-411.92, -0.08, -135.82),
        new THREE.Vector3(-415.17, -0.14, -137.85),
        new THREE.Vector3(-419.39, -0.27, -144.18),
        new THREE.Vector3(-421.35, -0.43, -152.24),
        new THREE.Vector3(-422.4, -0.61, -160.21),
        new THREE.Vector3(-422.29, -0.71, -164.19),
        new THREE.Vector3(-421.21, -0.81, -167.85),
        new THREE.Vector3(-415.93, -1.04, -173.29),
        new THREE.Vector3(-404.99, -1.48, -178.68),
        new THREE.Vector3(-358.55, -4.45, -202.0),
        new THREE.Vector3(-338.38, -6.17, -214.87),
        new THREE.Vector3(-327.13, -7.33, -226.01),
        new THREE.Vector3(-316.51, -8.78, -243.0),
        new THREE.Vector3(-309.78, -10.1, -261.75),
        new THREE.Vector3(-306.88, -11.25, -281.5),
        new THREE.Vector3(-307.68, -11.99, -297.41),
        new THREE.Vector3(-311.38, -12.41, -308.79),
        new THREE.Vector3(-322.01, -12.93, -325.63),
        new THREE.Vector3(-349.02, -13.75, -355.08),
        new THREE.Vector3(-396.43, -14.47, -403.78),
        new THREE.Vector3(-419.35, -14.52, -426.16),
        new THREE.Vector3(-429.21, -14.49, -432.71),
        new THREE.Vector3(-436.82, -14.46, -435.2),
        new THREE.Vector3(-444.82, -14.42, -435.43),
        new THREE.Vector3(-448.66, -14.39, -434.48),
        new THREE.Vector3(-455.39, -14.33, -430.47),
        new THREE.Vector3(-463.51, -14.22, -421.8),
        new THREE.Vector3(-490.76, -13.5, -382.28),
        new THREE.Vector3(-501.32, -12.95, -365.3),
        new THREE.Vector3(-506.2, -12.41, -350.22),
        new THREE.Vector3(-509.37, -10.72, -310.36),
        new THREE.Vector3(-511.19, -8.94, -274.46),
        new THREE.Vector3(-506.7, -7.09, -238.79),
        new THREE.Vector3(-497.85, -5.15, -199.83),
        new THREE.Vector3(-485.24, -3.3, -166.21),
        new THREE.Vector3(-473.2, -1.78, -145.45),
        new THREE.Vector3(-456.72, -0.14, -128.18),
        new THREE.Vector3(-437.87, 1.57, -113.36),
        new THREE.Vector3(-392.31, 5.13, -88.4),
        new THREE.Vector3(-338.89, 8.21, -61.16),
        new THREE.Vector3(-282.07, 10.78, -31.75),
        new THREE.Vector3(-245.94, 12.06, -14.84),
        new THREE.Vector3(-211.5, 12.79, -4.35),
        new THREE.Vector3(-179.9, 13.09, -0.0),
        new THREE.Vector3(-127.93, 13.31, 1.05),
        new THREE.Vector3(-63.97, 13.62, 0.83),
      ];

    case 'monaco':
      // Real 2D layout sourced from OpenStreetMap / FIA Circuit de Monaco (mc-1929.geojson),
      // 1:1 scale (~3.32 km) with smooth Mirabeau terrace separation and faithful approximated 3D elevation.
      return [
        new THREE.Vector3(0.0, 1.8, 0.0),
        new THREE.Vector3(26.81, 1.9, 0.79),
        new THREE.Vector3(45.69, 2.04, 4.36),
        new THREE.Vector3(62.74, 2.19, 8.72),
        new THREE.Vector3(73.14, 2.27, 10.67),
        new THREE.Vector3(82.22, 2.33, 11.35),
        new THREE.Vector3(95.8, 2.39, 9.68),
        new THREE.Vector3(104.21, 2.4, 8.8),
        new THREE.Vector3(109.4, 2.44, 11.15),
        new THREE.Vector3(113.26, 2.62, 17.88),
        new THREE.Vector3(118.65, 3.5, 34.58),
        new THREE.Vector3(121.76, 4.55, 49.7),
        new THREE.Vector3(126.69, 5.96, 70.3),
        new THREE.Vector3(132.54, 6.81, 99.0),
        new THREE.Vector3(138.24, 7.57, 124.34),
        new THREE.Vector3(161.08, 12.33, 188.22),
        new THREE.Vector3(173.83, 14.3, 223.98),
        new THREE.Vector3(181.8, 14.82, 257.04),
        new THREE.Vector3(185.43, 15.87, 279.85),
        new THREE.Vector3(193.21, 17.1, 297.26),
        new THREE.Vector3(221.64, 21.2, 347.18),
        new THREE.Vector3(232.67, 22.4, 369.18),
        new THREE.Vector3(242.61, 22.91, 401.77),
        new THREE.Vector3(248.6, 23.83, 429.17),
        new THREE.Vector3(255.03, 25.18, 455.24),
        new THREE.Vector3(261.37, 26.0, 469.69),
        new THREE.Vector3(274.04, 26.94, 486.89),
        new THREE.Vector3(291.52, 27.47, 501.31),
        new THREE.Vector3(305.93, 27.54, 509.09),
        new THREE.Vector3(320.64, 27.7, 511.93),
        new THREE.Vector3(335.66, 27.93, 510.15),
        new THREE.Vector3(349.65, 28.17, 506.5),
        new THREE.Vector3(364.85, 28.4, 499.69),
        new THREE.Vector3(379.13, 28.5, 491.1),
        new THREE.Vector3(387.33, 28.41, 478.69),
        new THREE.Vector3(397.0, 28.16, 466.66),
        new THREE.Vector3(401.35, 28.0, 460.84),
        new THREE.Vector3(406.06, 27.84, 455.39),
        new THREE.Vector3(417.3, 27.56, 449.21),
        new THREE.Vector3(427.15, 27.37, 446.85),
        new THREE.Vector3(436.3, 27.25, 448.41),
        new THREE.Vector3(449.03, 27.2, 453.26),
        new THREE.Vector3(458.09, 27.16, 458.06),
        new THREE.Vector3(480.88, 26.82, 473.44),
        new THREE.Vector3(604.58, 23.59, 550.99),
        new THREE.Vector3(613.46, 23.52, 556.37),
        new THREE.Vector3(616.68, 23.5, 565.09),
        new THREE.Vector3(614.4, 23.31, 576.16),
        new THREE.Vector3(607.79, 22.95, 581.98),
        new THREE.Vector3(597.53, 22.3, 586.13),
        new THREE.Vector3(585.86, 21.43, 586.32),
        new THREE.Vector3(576.19, 20.62, 585.9),
        new THREE.Vector3(568.45, 19.93, 586.5),
        new THREE.Vector3(559.8, 19.05, 591.38),
        new THREE.Vector3(553.57, 18.31, 597.4),
        new THREE.Vector3(541.05, 17.03, 609.0),
        new THREE.Vector3(530.08, 16.31, 617.85),
        new THREE.Vector3(523.75, 16.07, 622.73),
        new THREE.Vector3(520.59, 16.0, 628.4),
        new THREE.Vector3(520.53, 15.93, 635.93),
        new THREE.Vector3(522.76, 15.74, 641.81),
        new THREE.Vector3(527.76, 15.46, 645.95),
        new THREE.Vector3(534.51, 15.07, 646.81),
        new THREE.Vector3(539.94, 14.64, 643.41),
        new THREE.Vector3(546.2, 14.05, 638.28),
        new THREE.Vector3(574.22, 11.76, 616.11),
        new THREE.Vector3(581.69, 11.55, 614.27),
        new THREE.Vector3(588.79, 11.5, 614.69),
        new THREE.Vector3(594.02, 11.47, 616.07),
        new THREE.Vector3(598.51, 11.41, 617.11),
        new THREE.Vector3(603.9, 11.2, 625.39),
        new THREE.Vector3(608.21, 10.73, 638.89),
        new THREE.Vector3(610.91, 10.47, 644.64),
        new THREE.Vector3(615.26, 10.02, 653.52),
        new THREE.Vector3(620.66, 9.34, 665.86),
        new THREE.Vector3(622.71, 8.6, 679.59),
        new THREE.Vector3(619.6, 8.17, 687.17),
        new THREE.Vector3(608.51, 7.59, 690.76),
        new THREE.Vector3(542.27, 6.13, 693.21),
        new THREE.Vector3(473.57, 4.85, 688.17),
        new THREE.Vector3(429.54, 3.92, 680.86),
        new THREE.Vector3(397.84, 3.6, 671.4),
        new THREE.Vector3(361.07, 3.37, 653.85),
        new THREE.Vector3(329.49, 2.88, 632.84),
        new THREE.Vector3(290.25, 2.41, 601.91),
        new THREE.Vector3(257.11, 2.36, 555.91),
        new THREE.Vector3(240.85, 2.31, 528.25),
        new THREE.Vector3(210.83, 2.18, 474.82),
        new THREE.Vector3(195.14, 2.09, 438.56),
        new THREE.Vector3(178.0, 2.01, 384.56),
        new THREE.Vector3(169.77, 2.0, 349.58),
        new THREE.Vector3(164.8, 1.97, 331.07),
        new THREE.Vector3(159.12, 1.96, 328.27),
        new THREE.Vector3(154.34, 1.95, 328.39),
        new THREE.Vector3(148.72, 1.93, 327.69),
        new THREE.Vector3(143.1, 1.92, 325.69),
        new THREE.Vector3(139.73, 1.9, 317.96),
        new THREE.Vector3(136.99, 1.87, 306.86),
        new THREE.Vector3(143.14, 1.83, 293.88),
        new THREE.Vector3(143.06, 1.82, 287.03),
        new THREE.Vector3(122.57, 1.8, 188.96),
        new THREE.Vector3(111.74, 1.8, 140.3),
        new THREE.Vector3(100.11, 1.8, 95.57),
        new THREE.Vector3(96.47, 1.8, 83.19),
        new THREE.Vector3(94.1, 1.8, 74.95),
        new THREE.Vector3(87.74, 1.8, 69.4),
        new THREE.Vector3(69.21, 1.8, 61.34),
        new THREE.Vector3(51.63, 1.8, 54.69),
        new THREE.Vector3(33.08, 1.8, 49.64),
        new THREE.Vector3(20.01, 1.8, 47.81),
        new THREE.Vector3(-2.6, 1.8, 46.54),
        new THREE.Vector3(-40.95, 1.8, 49.21),
        new THREE.Vector3(-50.45, 1.8, 50.33),
        new THREE.Vector3(-56.78, 1.8, 53.64),
        new THREE.Vector3(-62.67, 1.8, 59.74),
        new THREE.Vector3(-70.81, 1.8, 72.87),
        new THREE.Vector3(-77.82, 1.8, 81.8),
        new THREE.Vector3(-85.75, 1.8, 86.03),
        new THREE.Vector3(-97.5, 1.8, 88.38),
        new THREE.Vector3(-177.98, 1.8, 108.7),
        new THREE.Vector3(-192.0, 1.8, 113.4),
        new THREE.Vector3(-196.46, 1.8, 114.87),
        new THREE.Vector3(-202.58, 1.8, 115.01),
        new THREE.Vector3(-207.73, 1.8, 111.77),
        new THREE.Vector3(-213.87, 1.8, 104.24),
        new THREE.Vector3(-218.36, 1.8, 96.59),
        new THREE.Vector3(-224.04, 1.8, 95.16),
        new THREE.Vector3(-235.56, 1.8, 97.57),
        new THREE.Vector3(-261.35, 1.8, 108.65),
        new THREE.Vector3(-280.67, 1.8, 118.44),
        new THREE.Vector3(-295.77, 1.8, 128.06),
        new THREE.Vector3(-315.28, 1.8, 144.07),
        new THREE.Vector3(-332.19, 1.8, 163.6),
        new THREE.Vector3(-338.82, 1.8, 177.51),
        new THREE.Vector3(-344.67, 1.8, 192.97),
        new THREE.Vector3(-347.42, 1.8, 200.69),
        new THREE.Vector3(-351.35, 1.8, 204.78),
        new THREE.Vector3(-363.98, 1.8, 210.1),
        new THREE.Vector3(-371.01, 1.8, 208.53),
        new THREE.Vector3(-375.52, 1.8, 202.09),
        new THREE.Vector3(-385.66, 1.8, 172.75),
        new THREE.Vector3(-389.58, 1.8, 156.26),
        new THREE.Vector3(-390.64, 1.8, 145.28),
        new THREE.Vector3(-389.94, 1.8, 135.38),
        new THREE.Vector3(-385.76, 1.8, 128.84),
        new THREE.Vector3(-382.17, 1.8, 124.77),
        new THREE.Vector3(-373.09, 1.8, 123.92),
        new THREE.Vector3(-365.89, 1.8, 121.92),
        new THREE.Vector3(-357.13, 1.8, 118.35),
        new THREE.Vector3(-337.69, 1.8, 99.92),
        new THREE.Vector3(-318.79, 1.8, 86.05),
        new THREE.Vector3(-304.68, 1.8, 75.29),
        new THREE.Vector3(-277.31, 1.8, 62.96),
        new THREE.Vector3(-200.67, 1.8, 34.46),
        new THREE.Vector3(-175.88, 1.8, 26.36),
        new THREE.Vector3(-149.17, 1.8, 19.97),
        new THREE.Vector3(-110.14, 1.8, 11.35),
        new THREE.Vector3(-59.17, 1.8, 3.04),
        new THREE.Vector3(-25.71, 1.8, 0.5),
      ];

    case 'donington':
      // Real 2D layout sourced from OpenStreetMap (Relation 51165 — Donington Park Grand Prix),
      // 1:1 scale (~4.00 km) with Wheatcroft Straight along +X and faithful Craner Curves / Old Hairpin / Coppice 3D elevation.
      return [
        new THREE.Vector3(0.0, 18.0, 0.0),
        new THREE.Vector3(41.56, 18.0, 0.0),
        new THREE.Vector3(83.13, 18.0, 0.0),
        new THREE.Vector3(124.69, 17.82, 0.0),
        new THREE.Vector3(166.26, 17.07, 0.0),
        new THREE.Vector3(204.68, 16.47, 4.13),
        new THREE.Vector3(221.05, 16.4, 9.98),
        new THREE.Vector3(233.48, 16.42, 18.57),
        new THREE.Vector3(242.56, 16.46, 31.07),
        new THREE.Vector3(247.43, 16.52, 44.29),
        new THREE.Vector3(246.53, 16.6, 60.4),
        new THREE.Vector3(229.26, 16.79, 95.94),
        new THREE.Vector3(211.98, 16.9, 131.48),
        new THREE.Vector3(189.51, 16.42, 174.2),
        new THREE.Vector3(171.3, 15.61, 202.24),
        new THREE.Vector3(128.75, 14.22, 238.5),
        new THREE.Vector3(112.66, 13.92, 248.64),
        new THREE.Vector3(68.67, 13.42, 267.25),
        new THREE.Vector3(24.28, 11.51, 277.23),
        new THREE.Vector3(2.52, 10.3, 280.24),
        new THREE.Vector3(-34.2, 8.26, 278.02),
        new THREE.Vector3(-70.91, 6.71, 275.8),
        new THREE.Vector3(-96.65, 6.22, 273.42),
        new THREE.Vector3(-112.67, 6.16, 273.53),
        new THREE.Vector3(-145.29, 5.59, 284.12),
        new THREE.Vector3(-165.56, 4.93, 294.17),
        new THREE.Vector3(-206.9, 3.13, 322.57),
        new THREE.Vector3(-240.71, 1.81, 347.48),
        new THREE.Vector3(-268.55, 1.26, 361.28),
        new THREE.Vector3(-296.39, 1.16, 375.09),
        new THREE.Vector3(-309.72, 1.06, 381.54),
        new THREE.Vector3(-325.86, 0.92, 383.98),
        new THREE.Vector3(-338.3, 0.79, 382.08),
        new THREE.Vector3(-350.33, 0.63, 375.86),
        new THREE.Vector3(-385.68, 0.18, 351.98),
        new THREE.Vector3(-421.03, 0.0, 328.09),
        new THREE.Vector3(-456.38, 0.08, 304.21),
        new THREE.Vector3(-500.75, 0.28, 272.35),
        new THREE.Vector3(-511.54, 0.32, 266.32),
        new THREE.Vector3(-560.44, 0.41, 259.05),
        new THREE.Vector3(-608.3, 1.2, 257.56),
        new THREE.Vector3(-655.88, 2.79, 262.19),
        new THREE.Vector3(-712.64, 4.63, 268.68),
        new THREE.Vector3(-747.54, 5.18, 276.19),
        new THREE.Vector3(-763.49, 5.24, 282.29),
        new THREE.Vector3(-777.68, 5.45, 290.44),
        new THREE.Vector3(-802.61, 6.34, 312.01),
        new THREE.Vector3(-827.55, 7.58, 333.59),
        new THREE.Vector3(-839.85, 8.2, 342.74),
        new THREE.Vector3(-869.72, 9.49, 359.02),
        new THREE.Vector3(-887.29, 10.04, 364.93),
        new THREE.Vector3(-905.59, 10.43, 365.85),
        new THREE.Vector3(-917.46, 10.57, 363.49),
        new THREE.Vector3(-930.56, 10.61, 355.16),
        new THREE.Vector3(-958.93, 11.19, 321.43),
        new THREE.Vector3(-987.3, 12.42, 287.69),
        new THREE.Vector3(-1015.67, 14.0, 253.96),
        new THREE.Vector3(-1041.71, 15.43, 223.96),
        new THREE.Vector3(-1067.75, 16.64, 193.96),
        new THREE.Vector3(-1093.79, 17.38, 163.96),
        new THREE.Vector3(-1115.06, 17.53, 138.82),
        new THREE.Vector3(-1121.71, 17.66, 123.67),
        new THREE.Vector3(-1122.76, 17.82, 110.88),
        new THREE.Vector3(-1110.01, 18.56, 69.64),
        new THREE.Vector3(-1100.28, 18.9, 53.81),
        new THREE.Vector3(-1069.63, 19.45, 25.04),
        new THREE.Vector3(-1057.88, 19.5, 18.05),
        new THREE.Vector3(-1031.92, 19.43, 8.45),
        new THREE.Vector3(-989.22, 19.04, 4.07),
        new THREE.Vector3(-946.52, 18.47, -0.3),
        new THREE.Vector3(-903.82, 17.87, -4.67),
        new THREE.Vector3(-861.12, 17.39, -9.04),
        new THREE.Vector3(-818.42, 17.2, -13.41),
        new THREE.Vector3(-775.73, 17.25, -17.78),
        new THREE.Vector3(-733.03, 17.38, -22.15),
        new THREE.Vector3(-694.16, 17.54, -25.73),
        new THREE.Vector3(-655.3, 17.7, -29.3),
        new THREE.Vector3(-616.44, 17.85, -32.87),
        new THREE.Vector3(-577.57, 17.96, -36.45),
        new THREE.Vector3(-538.71, 18.0, -40.02),
        new THREE.Vector3(-503.3, 17.87, -43.62),
        new THREE.Vector3(-467.89, 17.57, -47.22),
        new THREE.Vector3(-455.04, 17.42, -54.62),
        new THREE.Vector3(-449.45, 17.25, -70.63),
        new THREE.Vector3(-446.09, 17.14, -82.53),
        new THREE.Vector3(-438.24, 17.03, -92.5),
        new THREE.Vector3(-424.79, 16.92, -99.75),
        new THREE.Vector3(-379.33, 16.77, -108.58),
        new THREE.Vector3(-333.87, 16.15, -117.41),
        new THREE.Vector3(-288.41, 15.05, -126.24),
        new THREE.Vector3(-259.29, 14.29, -131.94),
        new THREE.Vector3(-230.18, 13.62, -137.65),
        new THREE.Vector3(-200.37, 13.14, -145.38),
        new THREE.Vector3(-170.57, 12.99, -153.1),
        new THREE.Vector3(-126.8, 12.54, -167.04),
        new THREE.Vector3(-83.03, 11.65, -180.98),
        new THREE.Vector3(-39.26, 10.75, -194.92),
        new THREE.Vector3(-25.26, 10.52, -199.46),
        new THREE.Vector3(-12.93, 10.36, -199.77),
        new THREE.Vector3(-1.06, 10.24, -189.47),
        new THREE.Vector3(1.99, 10.2, -174.97),
        new THREE.Vector3(-3.5, 10.27, -160.79),
        new THREE.Vector3(-16.7, 10.43, -154.34),
        new THREE.Vector3(-59.07, 11.36, -139.57),
        new THREE.Vector3(-101.44, 12.56, -124.79),
        new THREE.Vector3(-143.82, 13.52, -110.02),
        new THREE.Vector3(-187.2, 13.84, -96.15),
        new THREE.Vector3(-233.54, 14.63, -80.99),
        new THREE.Vector3(-286.99, 16.13, -68.35),
        new THREE.Vector3(-339.1, 17.34, -59.57),
        new THREE.Vector3(-350.71, 17.51, -53.75),
        new THREE.Vector3(-358.11, 17.59, -42.16),
        new THREE.Vector3(-357.76, 17.61, -28.41),
        new THREE.Vector3(-351.14, 17.65, -15.45),
        new THREE.Vector3(-342.53, 17.72, -6.69),
        new THREE.Vector3(-331.63, 17.79, -0.83),
        new THREE.Vector3(-290.88, 17.99, -0.66),
        new THREE.Vector3(-250.13, 18.0, -0.49),
        new THREE.Vector3(-209.39, 18.0, -0.33),
        new THREE.Vector3(-168.64, 18.0, -0.16),
        new THREE.Vector3(-127.89, 18.0, 0.01),
        new THREE.Vector3(-85.26, 18.0, 0.0),
        new THREE.Vector3(-42.63, 18.0, 0.0),
      ];

    case 'suzuka':
      // Real 2D layout sourced from OpenStreetMap (Suzuka International Racing Course GP),
      // 1:1 scale (~5.80 km) with Figure-8 Overpass/Underpass and faithful 3D elevation profile.
      return [
        new THREE.Vector3(0.0, 12.0, 0.0),
        new THREE.Vector3(33.1, 11.9, 0.0),
        new THREE.Vector3(66.19, 11.65, 0.0),
        new THREE.Vector3(99.29, 11.32, 0.0),
        new THREE.Vector3(132.38, 10.99, 0.0),
        new THREE.Vector3(165.48, 10.73, 0.0),
        new THREE.Vector3(198.58, 10.6, 0.0),
        new THREE.Vector3(225.71, 10.5, 0.12),
        new THREE.Vector3(256.49, 10.1, 3.31),
        new THREE.Vector3(280.1, 9.64, 12.53),
        new THREE.Vector3(299.42, 9.14, 27.75),
        new THREE.Vector3(320.55, 8.47, 56.67),
        new THREE.Vector3(336.18, 8.1, 82.11),
        new THREE.Vector3(342.47, 8.0, 100.68),
        new THREE.Vector3(341.03, 8.03, 121.07),
        new THREE.Vector3(332.81, 8.14, 139.79),
        new THREE.Vector3(318.8, 8.32, 154.69),
        new THREE.Vector3(300.6, 8.55, 164.01),
        new THREE.Vector3(278.58, 8.85, 167.07),
        new THREE.Vector3(250.85, 9.29, 163.04),
        new THREE.Vector3(221.42, 9.79, 159.59),
        new THREE.Vector3(192.0, 10.3, 156.13),
        new THREE.Vector3(162.58, 10.78, 152.67),
        new THREE.Vector3(133.15, 11.2, 149.21),
        new THREE.Vector3(100.64, 11.56, 148.28),
        new THREE.Vector3(79.44, 11.72, 154.27),
        new THREE.Vector3(60.96, 11.8, 166.28),
        new THREE.Vector3(35.95, 11.91, 194.46),
        new THREE.Vector3(12.14, 12.19, 212.73),
        new THREE.Vector3(-16.99, 12.6, 219.87),
        new THREE.Vector3(-46.49, 13.11, 214.69),
        new THREE.Vector3(-81.5, 13.85, 199.37),
        new THREE.Vector3(-106.83, 14.42, 187.79),
        new THREE.Vector3(-137.84, 15.05, 179.51),
        new THREE.Vector3(-169.66, 15.61, 183.98),
        new THREE.Vector3(-197.24, 16.08, 200.53),
        new THREE.Vector3(-229.99, 16.47, 237.24),
        new THREE.Vector3(-250.79, 16.51, 255.28),
        new THREE.Vector3(-274.6, 16.62, 265.28),
        new THREE.Vector3(-301.69, 16.82, 268.4),
        new THREE.Vector3(-327.12, 17.09, 264.04),
        new THREE.Vector3(-349.42, 17.42, 251.09),
        new THREE.Vector3(-365.8, 17.78, 231.15),
        new THREE.Vector3(-383.57, 18.32, 199.93),
        new THREE.Vector3(-396.13, 18.69, 178.06),
        new THREE.Vector3(-410.8, 19.03, 158.99),
        new THREE.Vector3(-430.38, 19.35, 144.97),
        new THREE.Vector3(-453.17, 19.61, 137.23),
        new THREE.Vector3(-477.25, 19.82, 136.4),
        new THREE.Vector3(-506.41, 19.97, 144.91),
        new THREE.Vector3(-539.85, 19.91, 160.49),
        new THREE.Vector3(-563.64, 19.5, 174.0),
        new THREE.Vector3(-588.31, 18.71, 194.33),
        new THREE.Vector3(-610.99, 17.6, 219.48),
        new THREE.Vector3(-626.21, 16.66, 240.36),
        new THREE.Vector3(-639.53, 15.49, 269.1),
        new THREE.Vector3(-649.27, 14.28, 303.62),
        new THREE.Vector3(-655.34, 13.36, 338.09),
        new THREE.Vector3(-655.53, 12.93, 364.04),
        new THREE.Vector3(-652.18, 12.74, 398.16),
        new THREE.Vector3(-645.6, 11.82, 432.32),
        new THREE.Vector3(-639.03, 10.23, 466.49),
        new THREE.Vector3(-632.45, 8.55, 500.66),
        new THREE.Vector3(-625.87, 7.3, 534.82),
        new THREE.Vector3(-624.15, 7.05, 549.45),
        new THREE.Vector3(-644.38, 6.55, 582.3),
        new THREE.Vector3(-662.92, 5.28, 609.32),
        new THREE.Vector3(-681.46, 3.73, 636.34),
        new THREE.Vector3(-700.0, 2.46, 663.35),
        new THREE.Vector3(-706.55, 2.2, 671.52),
        new THREE.Vector3(-715.98, 2.04, 676.08),
        new THREE.Vector3(-726.43, 2.0, 676.16),
        new THREE.Vector3(-766.81, 2.0, 655.49),
        new THREE.Vector3(-797.42, 2.0, 639.01),
        new THREE.Vector3(-828.03, 2.0, 622.53),
        new THREE.Vector3(-858.64, 2.0, 606.05),
        new THREE.Vector3(-889.25, 2.03, 589.57),
        new THREE.Vector3(-919.87, 2.43, 573.09),
        new THREE.Vector3(-950.48, 3.1, 556.61),
        new THREE.Vector3(-974.09, 3.69, 543.79),
        new THREE.Vector3(-996.87, 4.25, 527.19),
        new THREE.Vector3(-1016.48, 4.71, 500.1),
        new THREE.Vector3(-1026.9, 4.8, 478.13),
        new THREE.Vector3(-1039.75, 4.99, 452.66),
        new THREE.Vector3(-1052.6, 5.42, 427.2),
        new THREE.Vector3(-1063.88, 5.73, 416.41),
        new THREE.Vector3(-1077.26, 6.02, 415.03),
        new THREE.Vector3(-1088.82, 6.34, 422.24),
        new THREE.Vector3(-1093.94, 6.66, 434.85),
        new THREE.Vector3(-1082.96, 7.59, 473.84),
        new THREE.Vector3(-1074.13, 8.08, 498.52),
        new THREE.Vector3(-1060.93, 8.49, 539.4),
        new THREE.Vector3(-1049.43, 8.54, 573.39),
        new THREE.Vector3(-1043.35, 8.67, 604.92),
        new THREE.Vector3(-1040.88, 8.87, 635.35),
        new THREE.Vector3(-1045.95, 9.2, 673.65),
        new THREE.Vector3(-1055.43, 9.45, 696.71),
        new THREE.Vector3(-1070.59, 9.76, 720.45),
        new THREE.Vector3(-1092.19, 10.19, 750.59),
        new THREE.Vector3(-1113.06, 10.57, 773.03),
        new THREE.Vector3(-1131.34, 10.87, 789.97),
        new THREE.Vector3(-1159.84, 11.28, 811.33),
        new THREE.Vector3(-1187.49, 11.64, 828.56),
        new THREE.Vector3(-1216.05, 11.95, 845.36),
        new THREE.Vector3(-1260.38, 12.3, 864.38),
        new THREE.Vector3(-1307.3, 12.48, 875.69),
        new THREE.Vector3(-1339.14, 12.51, 877.58),
        new THREE.Vector3(-1367.02, 12.59, 876.72),
        new THREE.Vector3(-1409.92, 12.84, 868.72),
        new THREE.Vector3(-1433.87, 13.05, 861.79),
        new THREE.Vector3(-1457.82, 13.29, 854.86),
        new THREE.Vector3(-1481.77, 13.56, 847.93),
        new THREE.Vector3(-1514.66, 13.97, 838.7),
        new THREE.Vector3(-1547.54, 14.41, 829.47),
        new THREE.Vector3(-1573.48, 14.75, 829.68),
        new THREE.Vector3(-1593.58, 15.03, 837.92),
        new THREE.Vector3(-1623.58, 15.57, 869.44),
        new THREE.Vector3(-1638.0, 15.89, 893.45),
        new THREE.Vector3(-1649.18, 16.19, 920.66),
        new THREE.Vector3(-1652.78, 16.34, 936.68),
        new THREE.Vector3(-1648.13, 16.52, 960.2),
        new THREE.Vector3(-1637.9, 16.64, 977.11),
        new THREE.Vector3(-1621.3, 16.74, 990.51),
        new THREE.Vector3(-1586.72, 16.8, 1001.48),
        new THREE.Vector3(-1551.65, 16.75, 1001.09),
        new THREE.Vector3(-1509.64, 16.58, 993.73),
        new THREE.Vector3(-1471.41, 16.37, 985.34),
        new THREE.Vector3(-1446.08, 16.21, 978.93),
        new THREE.Vector3(-1400.04, 15.92, 965.03),
        new THREE.Vector3(-1375.27, 15.78, 957.22),
        new THREE.Vector3(-1332.08, 15.63, 941.53),
        new THREE.Vector3(-1293.02, 15.59, 925.39),
        new THREE.Vector3(-1263.15, 15.48, 911.73),
        new THREE.Vector3(-1230.33, 15.26, 895.67),
        new THREE.Vector3(-1198.87, 14.97, 879.08),
        new THREE.Vector3(-1176.03, 14.71, 865.31),
        new THREE.Vector3(-1153.19, 14.45, 851.55),
        new THREE.Vector3(-1126.79, 14.13, 835.64),
        new THREE.Vector3(-1100.39, 13.82, 819.73),
        new THREE.Vector3(-1073.99, 13.54, 803.81),
        new THREE.Vector3(-1048.86, 13.31, 788.68),
        new THREE.Vector3(-1023.74, 13.13, 773.54),
        new THREE.Vector3(-998.61, 13.03, 758.41),
        new THREE.Vector3(-973.49, 12.99, 743.27),
        new THREE.Vector3(-947.01, 12.85, 727.26),
        new THREE.Vector3(-920.53, 12.61, 711.26),
        new THREE.Vector3(-894.05, 12.36, 695.25),
        new THREE.Vector3(-867.57, 12.21, 679.25),
        new THREE.Vector3(-841.09, 12.2, 663.24),
        new THREE.Vector3(-814.61, 12.2, 647.23),
        new THREE.Vector3(-783.27, 12.2, 628.49),
        new THREE.Vector3(-760.1, 12.2, 609.69),
        new THREE.Vector3(-746.27, 12.19, 586.83),
        new THREE.Vector3(-733.89, 11.96, 556.37),
        new THREE.Vector3(-724.71, 11.54, 527.13),
        new THREE.Vector3(-718.72, 11.08, 501.42),
        new THREE.Vector3(-715.73, 10.65, 477.31),
        new THREE.Vector3(-713.83, 10.2, 451.12),
        new THREE.Vector3(-714.04, 9.87, 426.83),
        new THREE.Vector3(-715.67, 9.64, 400.34),
        new THREE.Vector3(-717.3, 9.59, 373.86),
        new THREE.Vector3(-718.75, 9.47, 348.86),
        new THREE.Vector3(-720.37, 9.22, 319.65),
        new THREE.Vector3(-721.99, 8.88, 290.44),
        new THREE.Vector3(-723.61, 8.51, 261.23),
        new THREE.Vector3(-723.2, 8.15, 232.08),
        new THREE.Vector3(-720.65, 7.89, 207.98),
        new THREE.Vector3(-715.29, 7.79, 198.23),
        new THREE.Vector3(-678.76, 7.61, 189.83),
        new THREE.Vector3(-668.93, 7.6, 185.32),
        new THREE.Vector3(-662.53, 7.63, 176.58),
        new THREE.Vector3(-662.19, 7.94, 138.12),
        new THREE.Vector3(-657.64, 8.34, 107.78),
        new THREE.Vector3(-644.42, 8.79, 80.14),
        new THREE.Vector3(-627.84, 9.15, 60.21),
        new THREE.Vector3(-609.7, 9.41, 43.62),
        new THREE.Vector3(-580.0, 9.6, 24.64),
        new THREE.Vector3(-553.62, 9.85, 14.25),
        new THREE.Vector3(-529.39, 10.43, 7.73),
        new THREE.Vector3(-488.41, 11.54, 1.79),
        new THREE.Vector3(-457.97, 11.99, 0.64),
        new THREE.Vector3(-414.78, 12.0, 0.0),
        new THREE.Vector3(-379.98, 12.0, -0.07),
        new THREE.Vector3(-345.18, 12.0, -0.14),
        new THREE.Vector3(-310.38, 12.0, -0.21),
        new THREE.Vector3(-275.58, 12.0, -0.28),
        new THREE.Vector3(-240.77, 12.0, -0.35),
        new THREE.Vector3(-205.97, 12.0, -0.42),
        new THREE.Vector3(-171.17, 12.0, -0.49),
        new THREE.Vector3(-136.37, 12.0, -0.56),
        new THREE.Vector3(-101.57, 12.0, -0.63),
        new THREE.Vector3(-66.76, 12.0, -0.7),
        new THREE.Vector3(-33.38, 12.0, -0.35),
      ];

    case 'silverstone':
      // Real 2D layout sourced from TUMFTM/racetrack-database (Silverstone.csv — Silverstone Circuit GP),
      // 1:1 scale (~5.89 km) with Hamilton Straight along +X and faithful RAF airfield plateau elevation (1.25m–11.20m).
      return [
        new THREE.Vector3(0.00, 2.00, 0.00),
        new THREE.Vector3(45.03, 2.00, -0.06),
        new THREE.Vector3(90.07, 2.00, -0.36),
        new THREE.Vector3(115.12, 2.06, -0.41),
        new THREE.Vector3(124.83, 2.11, 1.41),
        new THREE.Vector3(133.61, 2.17, 5.94),
        new THREE.Vector3(145.67, 2.28, 15.00),
        new THREE.Vector3(153.27, 2.36, 21.51),
        new THREE.Vector3(160.18, 2.44, 28.66),
        new THREE.Vector3(166.43, 2.52, 36.39),
        new THREE.Vector3(186.15, 2.77, 65.42),
        new THREE.Vector3(211.30, 2.84, 102.69),
        new THREE.Vector3(234.27, 2.61, 141.47),
        new THREE.Vector3(242.75, 2.49, 153.84),
        new THREE.Vector3(249.08, 2.40, 161.53),
        new THREE.Vector3(263.12, 2.22, 175.78),
        new THREE.Vector3(274.34, 2.10, 185.74),
        new THREE.Vector3(282.46, 2.03, 191.52),
        new THREE.Vector3(291.18, 1.97, 196.43),
        new THREE.Vector3(304.90, 1.90, 202.55),
        new THREE.Vector3(323.78, 1.85, 209.12),
        new THREE.Vector3(367.27, 1.88, 220.73),
        new THREE.Vector3(411.10, 1.97, 231.08),
        new THREE.Vector3(454.87, 2.08, 241.71),
        new THREE.Vector3(488.94, 2.13, 249.66),
        new THREE.Vector3(498.51, 2.14, 252.66),
        new THREE.Vector3(507.58, 2.15, 257.07),
        new THREE.Vector3(514.71, 2.15, 263.65),
        new THREE.Vector3(518.33, 2.15, 272.93),
        new THREE.Vector3(518.36, 2.16, 283.03),
        new THREE.Vector3(515.11, 2.16, 292.26),
        new THREE.Vector3(497.97, 2.20, 316.97),
        new THREE.Vector3(471.63, 2.28, 353.50),
        new THREE.Vector3(460.16, 2.32, 369.88),
        new THREE.Vector3(455.52, 2.34, 378.66),
        new THREE.Vector3(453.21, 2.36, 388.56),
        new THREE.Vector3(455.59, 2.37, 397.78),
        new THREE.Vector3(463.53, 2.39, 403.38),
        new THREE.Vector3(473.30, 2.41, 406.03),
        new THREE.Vector3(483.21, 2.42, 407.25),
        new THREE.Vector3(493.06, 2.43, 406.62),
        new THREE.Vector3(502.85, 2.44, 404.45),
        new THREE.Vector3(536.38, 2.45, 394.28),
        new THREE.Vector3(559.68, 2.47, 385.14),
        new THREE.Vector3(582.17, 2.53, 374.20),
        new THREE.Vector3(603.72, 2.60, 361.54),
        new THREE.Vector3(620.22, 2.67, 350.20),
        new THREE.Vector3(627.88, 2.70, 343.79),
        new THREE.Vector3(634.72, 2.73, 336.41),
        new THREE.Vector3(639.19, 2.77, 327.63),
        new THREE.Vector3(641.39, 2.80, 317.87),
        new THREE.Vector3(644.17, 2.85, 298.07),
        new THREE.Vector3(648.00, 2.90, 253.20),
        new THREE.Vector3(651.85, 2.97, 208.33),
        new THREE.Vector3(655.66, 3.18, 163.46),
        new THREE.Vector3(659.44, 3.51, 118.58),
        new THREE.Vector3(663.22, 3.89, 73.71),
        new THREE.Vector3(667.04, 4.30, 28.84),
        new THREE.Vector3(670.89, 4.66, -16.03),
        new THREE.Vector3(674.74, 4.93, -60.90),
        new THREE.Vector3(678.55, 5.08, -105.77),
        new THREE.Vector3(682.27, 5.11, -150.65),
        new THREE.Vector3(685.88, 5.21, -195.54),
        new THREE.Vector3(689.33, 5.40, -240.44),
        new THREE.Vector3(692.90, 5.64, -285.33),
        new THREE.Vector3(695.36, 5.87, -325.28),
        new THREE.Vector3(694.35, 5.92, -335.15),
        new THREE.Vector3(691.51, 5.98, -344.77),
        new THREE.Vector3(687.88, 6.03, -354.09),
        new THREE.Vector3(683.31, 6.08, -362.99),
        new THREE.Vector3(677.85, 6.13, -371.36),
        new THREE.Vector3(671.47, 6.18, -379.04),
        new THREE.Vector3(664.09, 6.22, -385.81),
        new THREE.Vector3(655.71, 6.26, -391.23),
        new THREE.Vector3(646.39, 6.29, -394.63),
        new THREE.Vector3(636.46, 6.32, -395.64),
        new THREE.Vector3(626.59, 6.35, -394.27),
        new THREE.Vector3(617.33, 6.37, -390.72),
        new THREE.Vector3(608.57, 6.38, -385.81),
        new THREE.Vector3(570.46, 6.40, -361.90),
        new THREE.Vector3(557.28, 6.41, -354.49),
        new THREE.Vector3(548.18, 6.42, -350.37),
        new THREE.Vector3(538.77, 6.43, -347.44),
        new THREE.Vector3(529.00, 6.44, -346.18),
        new THREE.Vector3(518.88, 6.46, -346.98),
        new THREE.Vector3(509.08, 6.47, -349.42),
        new THREE.Vector3(500.09, 6.49, -353.23),
        new THREE.Vector3(491.79, 6.51, -358.93),
        new THREE.Vector3(484.84, 6.53, -366.20),
        new THREE.Vector3(479.89, 6.55, -374.64),
        new THREE.Vector3(476.82, 6.57, -384.23),
        new THREE.Vector3(475.46, 6.59, -394.21),
        new THREE.Vector3(475.75, 6.62, -404.05),
        new THREE.Vector3(477.77, 6.64, -413.69),
        new THREE.Vector3(481.48, 6.67, -423.00),
        new THREE.Vector3(486.71, 6.69, -431.63),
        new THREE.Vector3(493.30, 6.72, -439.23),
        new THREE.Vector3(501.08, 6.74, -445.44),
        new THREE.Vector3(509.85, 6.76, -449.99),
        new THREE.Vector3(519.31, 6.79, -453.16),
        new THREE.Vector3(538.89, 6.83, -457.44),
        new THREE.Vector3(583.11, 6.91, -465.93),
        new THREE.Vector3(627.25, 6.95, -474.85),
        new THREE.Vector3(661.74, 6.95, -480.89),
        new THREE.Vector3(676.64, 6.96, -482.11),
        new THREE.Vector3(686.62, 6.97, -482.06),
        new THREE.Vector3(716.57, 7.02, -479.14),
        new THREE.Vector3(736.27, 7.06, -476.00),
        new THREE.Vector3(760.95, 7.12, -471.52),
        new THREE.Vector3(770.67, 7.14, -469.37),
        new THREE.Vector3(779.87, 7.17, -465.66),
        new THREE.Vector3(797.38, 7.23, -456.00),
        new THREE.Vector3(809.96, 7.28, -447.80),
        new THREE.Vector3(821.75, 7.33, -438.57),
        new THREE.Vector3(836.40, 7.39, -424.99),
        new THREE.Vector3(867.87, 7.51, -392.75),
        new THREE.Vector3(898.93, 7.60, -360.13),
        new THREE.Vector3(929.72, 7.65, -327.28),
        new THREE.Vector3(960.34, 7.68, -294.27),
        new THREE.Vector3(990.87, 7.84, -261.16),
        new THREE.Vector3(1021.23, 8.10, -227.89),
        new THREE.Vector3(1051.19, 8.42, -194.28),
        new THREE.Vector3(1081.02, 8.76, -160.54),
        new THREE.Vector3(1107.70, 9.03, -130.68),
        new THREE.Vector3(1113.44, 9.08, -122.59),
        new THREE.Vector3(1118.08, 9.13, -113.77),
        new THREE.Vector3(1125.45, 9.22, -95.12),
        new THREE.Vector3(1129.90, 9.28, -80.85),
        new THREE.Vector3(1132.15, 9.30, -71.09),
        new THREE.Vector3(1133.72, 9.33, -61.20),
        new THREE.Vector3(1134.49, 9.34, -51.25),
        new THREE.Vector3(1134.43, 9.35, -41.27),
        new THREE.Vector3(1133.47, 9.35, -31.28),
        new THREE.Vector3(1130.94, 9.35, -21.64),
        new THREE.Vector3(1126.53, 9.34, -12.68),
        new THREE.Vector3(1116.22, 9.33, 4.45),
        new THREE.Vector3(1090.27, 9.27, 41.25),
        new THREE.Vector3(1062.82, 9.18, 76.95),
        new THREE.Vector3(1033.77, 9.07, 111.34),
        new THREE.Vector3(1003.00, 8.96, 144.21),
        new THREE.Vector3(970.54, 8.88, 175.42),
        new THREE.Vector3(936.73, 8.82, 205.17),
        new THREE.Vector3(902.27, 8.80, 234.15),
        new THREE.Vector3(867.64, 8.87, 262.91),
        new THREE.Vector3(832.94, 9.04, 291.71),
        new THREE.Vector3(818.12, 9.13, 305.12),
        new THREE.Vector3(807.91, 9.22, 316.03),
        new THREE.Vector3(798.79, 9.30, 327.92),
        new THREE.Vector3(790.72, 9.40, 340.60),
        new THREE.Vector3(783.61, 9.49, 353.84),
        new THREE.Vector3(777.44, 9.58, 367.48),
        new THREE.Vector3(770.64, 9.70, 386.28),
        new THREE.Vector3(766.74, 9.76, 395.47),
        new THREE.Vector3(761.48, 9.82, 404.00),
        new THREE.Vector3(754.86, 9.87, 411.51),
        new THREE.Vector3(747.03, 9.92, 417.67),
        new THREE.Vector3(738.29, 9.97, 422.49),
        new THREE.Vector3(729.00, 10.02, 426.23),
        new THREE.Vector3(700.41, 10.12, 435.33),
        new THREE.Vector3(666.97, 10.19, 445.87),
        new THREE.Vector3(648.25, 10.20, 452.66),
        new THREE.Vector3(634.54, 10.21, 458.88),
        new THREE.Vector3(625.71, 10.22, 463.70),
        new THREE.Vector3(617.32, 10.24, 469.17),
        new THREE.Vector3(609.53, 10.26, 475.37),
        new THREE.Vector3(602.47, 10.29, 482.39),
        new THREE.Vector3(596.25, 10.32, 490.18),
        new THREE.Vector3(590.89, 10.36, 498.62),
        new THREE.Vector3(586.42, 10.40, 507.60),
        new THREE.Vector3(582.89, 10.44, 516.97),
        new THREE.Vector3(579.07, 10.51, 531.50),
        new THREE.Vector3(574.43, 10.62, 550.94),
        new THREE.Vector3(571.19, 10.67, 560.33),
        new THREE.Vector3(566.77, 10.72, 569.28),
        new THREE.Vector3(561.17, 10.78, 577.60),
        new THREE.Vector3(554.51, 10.83, 585.11),
        new THREE.Vector3(546.90, 10.88, 591.61),
        new THREE.Vector3(538.46, 10.93, 596.90),
        new THREE.Vector3(529.35, 10.97, 600.88),
        new THREE.Vector3(519.74, 11.02, 603.56),
        new THREE.Vector3(509.84, 11.06, 604.94),
        new THREE.Vector3(499.82, 11.09, 605.07),
        new THREE.Vector3(489.88, 11.12, 603.97),
        new THREE.Vector3(480.09, 11.15, 601.88),
        new THREE.Vector3(465.72, 11.18, 597.64),
        new THREE.Vector3(442.34, 11.20, 588.91),
        new THREE.Vector3(410.22, 11.16, 575.02),
        new THREE.Vector3(400.83, 11.13, 571.76),
        new THREE.Vector3(386.29, 11.08, 567.94),
        new THREE.Vector3(376.46, 11.03, 566.40),
        new THREE.Vector3(366.52, 10.98, 566.07),
        new THREE.Vector3(356.56, 10.92, 566.77),
        new THREE.Vector3(312.01, 10.58, 573.56),
        new THREE.Vector3(267.51, 10.15, 580.46),
        new THREE.Vector3(223.02, 9.65, 587.49),
        new THREE.Vector3(178.56, 9.15, 594.62),
        new THREE.Vector3(134.09, 8.67, 601.76),
        new THREE.Vector3(89.62, 8.27, 608.84),
        new THREE.Vector3(45.13, 7.98, 615.81),
        new THREE.Vector3(0.63, 7.82, 622.72),
        new THREE.Vector3(-43.87, 7.78, 629.65),
        new THREE.Vector3(-88.35, 7.59, 636.68),
        new THREE.Vector3(-132.79, 7.24, 643.92),
        new THREE.Vector3(-177.17, 6.75, 651.60),
        new THREE.Vector3(-216.70, 6.25, 657.76),
        new THREE.Vector3(-261.49, 5.69, 662.56),
        new THREE.Vector3(-306.39, 5.17, 665.66),
        new THREE.Vector3(-351.38, 4.76, 667.85),
        new THREE.Vector3(-391.36, 4.53, 669.99),
        new THREE.Vector3(-401.32, 4.50, 669.71),
        new THREE.Vector3(-411.24, 4.47, 668.65),
        new THREE.Vector3(-421.04, 4.46, 666.61),
        new THREE.Vector3(-430.49, 4.45, 663.39),
        new THREE.Vector3(-439.39, 4.45, 658.86),
        new THREE.Vector3(-447.70, 4.43, 653.26),
        new THREE.Vector3(-455.44, 4.40, 646.93),
        new THREE.Vector3(-462.60, 4.35, 640.00),
        new THREE.Vector3(-469.14, 4.30, 632.43),
        new THREE.Vector3(-474.90, 4.23, 624.24),
        new THREE.Vector3(-479.59, 4.15, 615.43),
        new THREE.Vector3(-482.97, 4.06, 606.08),
        new THREE.Vector3(-485.07, 3.97, 596.34),
        new THREE.Vector3(-485.98, 3.86, 586.36),
        new THREE.Vector3(-485.80, 3.75, 576.31),
        new THREE.Vector3(-484.62, 3.63, 566.37),
        new THREE.Vector3(-482.44, 3.50, 556.66),
        new THREE.Vector3(-479.15, 3.38, 547.30),
        new THREE.Vector3(-474.79, 3.25, 538.31),
        new THREE.Vector3(-456.05, 2.73, 502.91),
        new THREE.Vector3(-439.72, 2.28, 466.38),
        new THREE.Vector3(-429.59, 2.03, 438.18),
        new THREE.Vector3(-420.14, 1.87, 404.45),
        new THREE.Vector3(-411.05, 1.82, 360.36),
        new THREE.Vector3(-403.48, 1.68, 315.97),
        new THREE.Vector3(-395.17, 1.47, 271.71),
        new THREE.Vector3(-385.18, 1.30, 227.81),
        new THREE.Vector3(-380.74, 1.26, 208.23),
        new THREE.Vector3(-380.87, 1.25, 198.66),
        new THREE.Vector3(-386.16, 1.25, 190.25),
        new THREE.Vector3(-394.09, 1.25, 183.96),
        new THREE.Vector3(-403.13, 1.27, 180.41),
        new THREE.Vector3(-418.01, 1.30, 177.94),
        new THREE.Vector3(-427.73, 1.33, 175.49),
        new THREE.Vector3(-436.81, 1.36, 171.42),
        new THREE.Vector3(-445.09, 1.40, 165.81),
        new THREE.Vector3(-451.36, 1.45, 158.19),
        new THREE.Vector3(-454.39, 1.49, 148.64),
        new THREE.Vector3(-454.74, 1.53, 138.74),
        new THREE.Vector3(-453.42, 1.58, 128.82),
        new THREE.Vector3(-449.06, 1.65, 109.23),
        new THREE.Vector3(-443.25, 1.71, 90.13),
        new THREE.Vector3(-437.77, 1.74, 76.19),
        new THREE.Vector3(-431.26, 1.75, 62.64),
        new THREE.Vector3(-423.78, 1.76, 49.60),
        new THREE.Vector3(-415.38, 1.79, 37.20),
        new THREE.Vector3(-402.92, 1.84, 21.58),
        new THREE.Vector3(-396.14, 1.88, 14.18),
        new THREE.Vector3(-388.60, 1.91, 7.63),
        new THREE.Vector3(-379.94, 1.94, 2.66),
        new THREE.Vector3(-370.29, 1.97, 0.44),
        new THREE.Vector3(-345.24, 2.00, -0.28),
        new THREE.Vector3(-300.23, 2.00, -0.27),
        new THREE.Vector3(-255.19, 2.00, -0.21),
        new THREE.Vector3(-210.16, 2.00, -0.17),
        new THREE.Vector3(-165.12, 2.00, -0.14),
        new THREE.Vector3(-120.09, 2.00, -0.10),
        new THREE.Vector3(-75.05, 2.00, -0.07),
        new THREE.Vector3(-30.02, 2.00, -0.03),
      ];

    case 'spa':
      // Real 1:1 Circuit de Spa-Francorchamps GP layout (7.004 km, 19 turns, clockwise)
      // Sourced from TUMFTM/racetrack-database (Spa.csv) & FIA be-1925.geojson,
      // starting on F1 Pit Straight (y = 4.50m) -> La Source -> Eau Rouge valley (1.20m)
      // -> Raidillon climb (38.5m) -> Les Combes crest (42.0m) -> Pouhon -> Stavelot -> Blanchimont -> Bus Stop.
      return [
        new THREE.Vector3(0.00, 4.50, 0.00),
        new THREE.Vector3(40.01, 4.50, 0.06),
        new THREE.Vector3(65.00, 4.50, 0.34),
        new THREE.Vector3(80.04, 4.50, 0.20),
        new THREE.Vector3(99.50, 4.62, 3.26),
        new THREE.Vector3(110.53, 5.02, 19.47),
        new THREE.Vector3(108.18, 5.27, 28.25),
        new THREE.Vector3(84.10, 5.98, 45.89),
        new THREE.Vector3(51.03, 6.15, 68.38),
        new THREE.Vector3(17.91, 5.77, 90.83),
        new THREE.Vector3(-16.09, 5.16, 111.93),
        new THREE.Vector3(-51.17, 4.54, 131.14),
        new THREE.Vector3(-87.37, 4.09, 148.14),
        new THREE.Vector3(-124.49, 3.98, 163.08),
        new THREE.Vector3(-162.14, 3.78, 176.56),
        new THREE.Vector3(-201.05, 3.39, 185.83),
        new THREE.Vector3(-240.37, 2.90, 193.23),
        new THREE.Vector3(-279.71, 2.37, 200.52),
        new THREE.Vector3(-319.06, 1.87, 207.73),
        new THREE.Vector3(-358.44, 1.47, 214.85),
        new THREE.Vector3(-397.81, 1.23, 221.96),
        new THREE.Vector3(-437.18, 1.56, 229.13),
        new THREE.Vector3(-476.43, 4.26, 236.82),
        new THREE.Vector3(-500.17, 7.01, 244.36),
        new THREE.Vector3(-513.20, 8.94, 251.81),
        new THREE.Vector3(-548.29, 14.79, 271.01),
        new THREE.Vector3(-586.86, 20.99, 280.20),
        new THREE.Vector3(-626.68, 26.76, 277.29),
        new THREE.Vector3(-664.86, 31.29, 265.66),
        new THREE.Vector3(-702.30, 33.76, 251.55),
        new THREE.Vector3(-742.02, 34.36, 248.45),
        new THREE.Vector3(-781.95, 35.97, 250.47),
        new THREE.Vector3(-821.92, 37.77, 252.38),
        new THREE.Vector3(-861.89, 38.50, 254.31),
        new THREE.Vector3(-901.84, 38.54, 256.30),
        new THREE.Vector3(-941.81, 38.64, 258.32),
        new THREE.Vector3(-981.78, 38.78, 259.95),
        new THREE.Vector3(-1021.75, 38.96, 259.36),
        new THREE.Vector3(-1061.32, 39.17, 253.54),
        new THREE.Vector3(-1100.29, 39.39, 244.55),
        new THREE.Vector3(-1139.14, 39.62, 234.99),
        new THREE.Vector3(-1177.99, 39.84, 225.41),
        new THREE.Vector3(-1216.84, 40.05, 215.85),
        new THREE.Vector3(-1255.70, 40.23, 206.32),
        new THREE.Vector3(-1294.57, 40.37, 196.80),
        new THREE.Vector3(-1333.43, 40.47, 187.27),
        new THREE.Vector3(-1372.29, 40.50, 177.73),
        new THREE.Vector3(-1411.14, 40.52, 168.16),
        new THREE.Vector3(-1449.98, 40.59, 158.58),
        new THREE.Vector3(-1488.82, 40.70, 148.99),
        new THREE.Vector3(-1527.67, 40.83, 139.40),
        new THREE.Vector3(-1566.51, 40.98, 129.80),
        new THREE.Vector3(-1605.35, 41.15, 120.21),
        new THREE.Vector3(-1644.20, 41.32, 110.63),
        new THREE.Vector3(-1683.06, 41.49, 101.07),
        new THREE.Vector3(-1721.92, 41.64, 91.52),
        new THREE.Vector3(-1760.79, 41.78, 82.00),
        new THREE.Vector3(-1799.44, 41.89, 71.86),
        new THREE.Vector3(-1817.08, 41.93, 62.66),
        new THREE.Vector3(-1829.24, 41.97, 47.20),
        new THREE.Vector3(-1833.74, 41.99, 22.75),
        new THREE.Vector3(-1833.58, 42.00, 7.69),
        new THREE.Vector3(-1837.65, 41.99, -6.66),
        new THREE.Vector3(-1852.39, 41.86, -26.61),
        new THREE.Vector3(-1889.17, 41.38, -41.35),
        new THREE.Vector3(-1927.64, 40.64, -52.24),
        new THREE.Vector3(-1965.51, 39.76, -64.86),
        new THREE.Vector3(-1992.73, 38.82, -93.11),
        new THREE.Vector3(-1997.99, 37.93, -132.51),
        new THREE.Vector3(-2001.33, 37.18, -172.39),
        new THREE.Vector3(-2004.94, 36.67, -212.22),
        new THREE.Vector3(-2008.53, 36.50, -252.08),
        new THREE.Vector3(-2012.03, 36.15, -291.96),
        new THREE.Vector3(-2015.59, 35.33, -331.80),
        new THREE.Vector3(-2019.23, 34.25, -371.58),
        new THREE.Vector3(-2021.26, 33.51, -396.65),
        new THREE.Vector3(-2021.41, 33.08, -411.61),
        new THREE.Vector3(-2019.20, 32.79, -421.04),
        new THREE.Vector3(-2000.12, 32.02, -444.03),
        new THREE.Vector3(-1962.62, 31.26, -454.24),
        new THREE.Vector3(-1929.89, 31.00, -433.34),
        new THREE.Vector3(-1920.07, 30.90, -395.19),
        new THREE.Vector3(-1920.44, 30.65, -355.17),
        new THREE.Vector3(-1919.47, 30.29, -315.20),
        new THREE.Vector3(-1916.49, 29.88, -275.42),
        new THREE.Vector3(-1907.94, 29.67, -257.40),
        new THREE.Vector3(-1893.08, 29.45, -244.30),
        new THREE.Vector3(-1854.96, 29.06, -232.85),
        new THREE.Vector3(-1815.65, 28.74, -225.42),
        new THREE.Vector3(-1776.40, 28.54, -217.67),
        new THREE.Vector3(-1737.30, 28.49, -209.18),
        new THREE.Vector3(-1698.76, 28.28, -198.46),
        new THREE.Vector3(-1660.79, 27.85, -185.88),
        new THREE.Vector3(-1623.09, 27.27, -172.52),
        new THREE.Vector3(-1585.36, 26.56, -159.13),
        new THREE.Vector3(-1547.64, 25.79, -145.76),
        new THREE.Vector3(-1510.00, 25.01, -132.36),
        new THREE.Vector3(-1472.42, 24.25, -118.40),
        new THREE.Vector3(-1434.15, 23.57, -107.19),
        new THREE.Vector3(-1394.45, 23.02, -108.69),
        new THREE.Vector3(-1358.72, 22.65, -126.14),
        new THREE.Vector3(-1332.86, 22.50, -156.24),
        new THREE.Vector3(-1310.38, 22.45, -189.27),
        new THREE.Vector3(-1292.82, 22.30, -225.19),
        new THREE.Vector3(-1285.45, 22.05, -264.25),
        new THREE.Vector3(-1289.01, 21.73, -304.04),
        new THREE.Vector3(-1302.57, 21.34, -341.53),
        new THREE.Vector3(-1324.60, 20.90, -374.76),
        new THREE.Vector3(-1349.89, 20.42, -405.87),
        new THREE.Vector3(-1374.51, 19.92, -437.35),
        new THREE.Vector3(-1399.33, 19.41, -468.75),
        new THREE.Vector3(-1424.11, 18.90, -500.17),
        new THREE.Vector3(-1448.81, 18.40, -531.64),
        new THREE.Vector3(-1473.62, 17.94, -563.04),
        new THREE.Vector3(-1498.38, 17.52, -594.46),
        new THREE.Vector3(-1520.28, 17.15, -627.73),
        new THREE.Vector3(-1525.50, 16.85, -666.88),
        new THREE.Vector3(-1508.57, 16.64, -702.34),
        new THREE.Vector3(-1476.72, 16.52, -726.25),
        new THREE.Vector3(-1458.88, 16.50, -735.48),
        new THREE.Vector3(-1443.48, 16.48, -747.97),
        new THREE.Vector3(-1425.03, 16.24, -782.84),
        new THREE.Vector3(-1427.28, 15.79, -822.35),
        new THREE.Vector3(-1445.20, 15.15, -858.04),
        new THREE.Vector3(-1464.36, 14.38, -893.18),
        new THREE.Vector3(-1482.74, 13.50, -928.70),
        new THREE.Vector3(-1501.02, 12.56, -964.30),
        new THREE.Vector3(-1519.60, 11.60, -999.75),
        new THREE.Vector3(-1526.08, 11.12, -1018.48),
        new THREE.Vector3(-1524.60, 10.65, -1038.35),
        new THREE.Vector3(-1511.38, 10.09, -1059.27),
        new THREE.Vector3(-1499.64, 9.76, -1068.28),
        new THREE.Vector3(-1485.93, 9.45, -1074.47),
        new THREE.Vector3(-1463.21, 8.97, -1084.93),
        new THREE.Vector3(-1426.84, 8.31, -1101.61),
        new THREE.Vector3(-1390.67, 7.82, -1118.67),
        new THREE.Vector3(-1351.80, 7.55, -1126.59),
        new THREE.Vector3(-1312.80, 7.52, -1118.96),
        new THREE.Vector3(-1280.12, 7.75, -1096.42),
        new THREE.Vector3(-1254.13, 8.19, -1066.03),
        new THREE.Vector3(-1229.47, 8.79, -1034.50),
        new THREE.Vector3(-1208.09, 9.51, -1000.75),
        new THREE.Vector3(-1190.75, 10.28, -964.73),
        new THREE.Vector3(-1176.93, 11.07, -927.15),
        new THREE.Vector3(-1165.79, 11.82, -888.76),
        new THREE.Vector3(-1155.21, 12.49, -850.17),
        new THREE.Vector3(-1145.78, 13.02, -811.31),
        new THREE.Vector3(-1140.68, 13.38, -771.64),
        new THREE.Vector3(-1140.22, 13.50, -731.69),
        new THREE.Vector3(-1141.99, 13.46, -691.70),
        new THREE.Vector3(-1143.63, 13.37, -651.72),
        new THREE.Vector3(-1144.81, 13.22, -611.74),
        new THREE.Vector3(-1147.19, 13.04, -571.77),
        new THREE.Vector3(-1147.56, 12.82, -531.84),
        new THREE.Vector3(-1142.15, 12.59, -492.23),
        new THREE.Vector3(-1131.76, 12.34, -453.63),
        new THREE.Vector3(-1116.37, 12.10, -416.74),
        new THREE.Vector3(-1095.30, 11.87, -382.77),
        new THREE.Vector3(-1071.95, 11.65, -350.29),
        new THREE.Vector3(-1048.48, 11.47, -317.87),
        new THREE.Vector3(-1025.00, 11.32, -285.53),
        new THREE.Vector3(-1000.96, 11.23, -253.48),
        new THREE.Vector3(-970.63, 11.20, -227.54),
        new THREE.Vector3(-934.12, 11.08, -211.90),
        new THREE.Vector3(-894.81, 10.77, -204.26),
        new THREE.Vector3(-855.29, 10.32, -198.05),
        new THREE.Vector3(-815.78, 9.80, -191.81),
        new THREE.Vector3(-776.28, 9.25, -185.45),
        new THREE.Vector3(-736.75, 8.74, -179.14),
        new THREE.Vector3(-697.44, 8.33, -171.85),
        new THREE.Vector3(-658.99, 8.06, -160.88),
        new THREE.Vector3(-621.62, 7.99, -146.56),
        new THREE.Vector3(-585.11, 7.75, -130.25),
        new THREE.Vector3(-548.95, 7.29, -113.10),
        new THREE.Vector3(-512.72, 6.70, -96.13),
        new THREE.Vector3(-476.49, 6.09, -79.12),
        new THREE.Vector3(-454.42, 5.73, -67.61),
        new THREE.Vector3(-448.43, 5.55, -54.72),
        new THREE.Vector3(-461.25, 5.30, -33.55),
        new THREE.Vector3(-470.14, 5.19, -21.47),
        new THREE.Vector3(-463.97, 5.11, -3.12),
        new THREE.Vector3(-445.14, 5.07, 1.00),
        new THREE.Vector3(-430.11, 4.95, 0.58),
        new THREE.Vector3(-405.11, 4.67, 0.47),
        new THREE.Vector3(-365.11, 4.50, 0.27),
        new THREE.Vector3(-325.09, 4.50, 0.05),
        new THREE.Vector3(-285.08, 4.50, -0.09),
        new THREE.Vector3(-245.07, 4.50, -0.12),
        new THREE.Vector3(-205.06, 4.50, -0.07),
        new THREE.Vector3(-165.05, 4.50, 0.00),
        new THREE.Vector3(-125.04, 4.50, 0.07),
        new THREE.Vector3(-85.03, 4.50, 0.09),
        new THREE.Vector3(-45.02, 4.50, 0.05),
      ];

    case 'yas_marina':
      // Real 1:1 Yas Marina GP Circuit (Abu Dhabi, 5.281 km, 16 turns, counter-clockwise, post-2021 Marsa layout via OpenStreetMap / FIA ae-2009)
      return [
        new THREE.Vector3(0.00, 2.00, 0.00),
        new THREE.Vector3(34.54, 2.00, 0.00),
        new THREE.Vector3(69.07, 2.00, 0.00),
        new THREE.Vector3(103.61, 2.00, 0.00),
        new THREE.Vector3(138.14, 2.00, 0.00),
        new THREE.Vector3(172.68, 2.00, 0.00),
        new THREE.Vector3(207.21, 2.00, 0.00),
        new THREE.Vector3(241.75, 2.00, 0.00),
        new THREE.Vector3(254.85, 2.00, -2.49),
        new THREE.Vector3(265.61, 2.03, -11.02),
        new THREE.Vector3(273.96, 2.13, -23.69),
        new THREE.Vector3(276.99, 2.26, -36.97),
        new THREE.Vector3(275.39, 2.44, -51.55),
        new THREE.Vector3(272.17, 2.98, -84.88),
        new THREE.Vector3(268.94, 3.62, -118.22),
        new THREE.Vector3(265.72, 4.25, -151.56),
        new THREE.Vector3(262.50, 4.78, -184.90),
        new THREE.Vector3(259.27, 5.12, -218.23),
        new THREE.Vector3(255.15, 5.20, -236.75),
        new THREE.Vector3(247.98, 5.21, -250.96),
        new THREE.Vector3(234.83, 5.29, -265.42),
        new THREE.Vector3(223.23, 5.39, -273.28),
        new THREE.Vector3(191.00, 5.74, -288.31),
        new THREE.Vector3(158.77, 6.17, -303.33),
        new THREE.Vector3(137.94, 6.48, -317.71),
        new THREE.Vector3(122.83, 6.72, -331.32),
        new THREE.Vector3(109.72, 6.93, -347.57),
        new THREE.Vector3(100.19, 7.07, -362.44),
        new THREE.Vector3(93.27, 7.15, -374.71),
        new THREE.Vector3(86.36, 7.20, -400.56),
        new THREE.Vector3(85.17, 7.16, -419.69),
        new THREE.Vector3(87.62, 7.07, -440.00),
        new THREE.Vector3(94.99, 6.89, -463.46),
        new THREE.Vector3(106.03, 6.63, -487.66),
        new THREE.Vector3(118.76, 6.24, -518.65),
        new THREE.Vector3(131.49, 5.82, -549.63),
        new THREE.Vector3(137.67, 5.51, -573.03),
        new THREE.Vector3(143.85, 5.22, -596.43),
        new THREE.Vector3(149.04, 4.87, -630.18),
        new THREE.Vector3(150.00, 4.64, -659.90),
        new THREE.Vector3(150.47, 4.50, -698.21),
        new THREE.Vector3(150.94, 4.45, -736.52),
        new THREE.Vector3(151.41, 4.27, -774.83),
        new THREE.Vector3(151.88, 4.02, -813.15),
        new THREE.Vector3(152.06, 3.78, -845.36),
        new THREE.Vector3(152.24, 3.56, -877.58),
        new THREE.Vector3(152.42, 3.36, -909.80),
        new THREE.Vector3(151.51, 3.31, -921.15),
        new THREE.Vector3(150.41, 3.27, -930.38),
        new THREE.Vector3(144.53, 3.24, -940.49),
        new THREE.Vector3(133.75, 3.21, -952.17),
        new THREE.Vector3(126.77, 3.20, -955.69),
        new THREE.Vector3(118.47, 3.20, -957.72),
        new THREE.Vector3(110.27, 3.20, -957.48),
        new THREE.Vector3(101.18, 3.20, -955.23),
        new THREE.Vector3(93.88, 3.21, -949.60),
        new THREE.Vector3(89.15, 3.21, -944.07),
        new THREE.Vector3(82.86, 3.22, -934.60),
        new THREE.Vector3(72.51, 3.24, -913.67),
        new THREE.Vector3(62.17, 3.27, -892.74),
        new THREE.Vector3(50.85, 3.32, -861.96),
        new THREE.Vector3(39.53, 3.37, -831.18),
        new THREE.Vector3(22.86, 3.45, -797.39),
        new THREE.Vector3(6.18, 3.53, -763.59),
        new THREE.Vector3(-10.49, 3.62, -729.80),
        new THREE.Vector3(-27.16, 3.70, -696.00),
        new THREE.Vector3(-43.84, 3.79, -662.21),
        new THREE.Vector3(-60.51, 3.87, -628.42),
        new THREE.Vector3(-77.18, 3.94, -594.62),
        new THREE.Vector3(-93.85, 4.01, -560.83),
        new THREE.Vector3(-110.53, 4.05, -527.04),
        new THREE.Vector3(-127.20, 4.09, -493.24),
        new THREE.Vector3(-143.43, 4.10, -460.54),
        new THREE.Vector3(-159.66, 4.08, -427.85),
        new THREE.Vector3(-175.88, 4.03, -395.15),
        new THREE.Vector3(-192.11, 3.94, -362.45),
        new THREE.Vector3(-204.12, 3.85, -338.12),
        new THREE.Vector3(-216.14, 3.75, -313.79),
        new THREE.Vector3(-228.15, 3.63, -289.46),
        new THREE.Vector3(-241.80, 3.49, -261.12),
        new THREE.Vector3(-255.44, 3.34, -232.79),
        new THREE.Vector3(-270.46, 3.14, -197.34),
        new THREE.Vector3(-285.48, 2.94, -161.90),
        new THREE.Vector3(-300.67, 2.76, -129.46),
        new THREE.Vector3(-315.87, 2.58, -97.01),
        new THREE.Vector3(-331.07, 2.42, -64.57),
        new THREE.Vector3(-346.27, 2.28, -32.12),
        new THREE.Vector3(-360.51, 2.17, -2.97),
        new THREE.Vector3(-374.75, 2.09, 26.18),
        new THREE.Vector3(-388.99, 2.03, 55.34),
        new THREE.Vector3(-403.23, 2.00, 84.49),
        new THREE.Vector3(-408.80, 2.00, 95.80),
        new THREE.Vector3(-410.60, 2.00, 104.80),
        new THREE.Vector3(-409.20, 2.00, 111.60),
        new THREE.Vector3(-404.80, 2.00, 116.10),
        new THREE.Vector3(-397.47, 2.00, 117.36),
        new THREE.Vector3(-358.80, 2.01, 118.50),
        new THREE.Vector3(-349.40, 2.01, 121.20),
        new THREE.Vector3(-344.20, 2.01, 129.40),
        new THREE.Vector3(-341.63, 2.02, 156.20),
        new THREE.Vector3(-338.16, 2.03, 184.35),
        new THREE.Vector3(-334.69, 2.04, 212.50),
        new THREE.Vector3(-332.35, 2.04, 228.41),
        new THREE.Vector3(-323.40, 2.06, 264.08),
        new THREE.Vector3(-314.35, 2.07, 289.99),
        new THREE.Vector3(-303.68, 2.08, 311.13),
        new THREE.Vector3(-293.01, 2.09, 332.27),
        new THREE.Vector3(-280.26, 2.10, 351.95),
        new THREE.Vector3(-267.50, 2.11, 371.63),
        new THREE.Vector3(-250.67, 2.12, 390.58),
        new THREE.Vector3(-233.83, 2.13, 409.52),
        new THREE.Vector3(-209.78, 2.15, 434.42),
        new THREE.Vector3(-185.73, 2.16, 459.32),
        new THREE.Vector3(-161.68, 2.17, 484.22),
        new THREE.Vector3(-137.64, 2.18, 509.11),
        new THREE.Vector3(-113.59, 2.19, 534.01),
        new THREE.Vector3(-89.54, 2.20, 558.91),
        new THREE.Vector3(-73.16, 2.20, 576.33),
        new THREE.Vector3(-56.78, 2.20, 593.76),
        new THREE.Vector3(-30.61, 2.22, 618.40),
        new THREE.Vector3(-12.94, 2.25, 633.53),
        new THREE.Vector3(4.72, 2.30, 648.66),
        new THREE.Vector3(35.31, 2.41, 672.33),
        new THREE.Vector3(60.39, 2.52, 688.92),
        new THREE.Vector3(85.46, 2.64, 705.50),
        new THREE.Vector3(108.49, 2.75, 719.84),
        new THREE.Vector3(131.51, 2.87, 734.18),
        new THREE.Vector3(154.26, 2.99, 748.97),
        new THREE.Vector3(177.01, 3.11, 763.76),
        new THREE.Vector3(199.75, 3.22, 778.55),
        new THREE.Vector3(229.24, 3.35, 795.34),
        new THREE.Vector3(246.77, 3.41, 797.83),
        new THREE.Vector3(265.84, 3.46, 796.60),
        new THREE.Vector3(284.11, 3.51, 789.09),
        new THREE.Vector3(294.32, 3.54, 781.61),
        new THREE.Vector3(301.50, 3.56, 773.83),
        new THREE.Vector3(309.24, 3.58, 761.98),
        new THREE.Vector3(314.32, 3.59, 750.10),
        new THREE.Vector3(317.88, 3.60, 738.91),
        new THREE.Vector3(318.84, 3.60, 719.74),
        new THREE.Vector3(316.90, 3.58, 705.45),
        new THREE.Vector3(313.29, 3.56, 691.38),
        new THREE.Vector3(306.98, 3.53, 678.41),
        new THREE.Vector3(297.21, 3.48, 666.09),
        new THREE.Vector3(284.54, 3.41, 654.83),
        new THREE.Vector3(270.68, 3.34, 646.33),
        new THREE.Vector3(249.64, 3.23, 640.34),
        new THREE.Vector3(215.99, 3.04, 633.00),
        new THREE.Vector3(182.34, 2.83, 625.65),
        new THREE.Vector3(148.69, 2.61, 618.31),
        new THREE.Vector3(115.04, 2.39, 610.96),
        new THREE.Vector3(81.39, 2.20, 603.62),
        new THREE.Vector3(60.81, 2.09, 598.03),
        new THREE.Vector3(52.05, 2.04, 594.82),
        new THREE.Vector3(42.99, 2.00, 590.11),
        new THREE.Vector3(15.11, 1.87, 566.96),
        new THREE.Vector3(-12.77, 1.81, 543.81),
        new THREE.Vector3(-40.64, 1.80, 520.65),
        new THREE.Vector3(-48.93, 1.80, 512.46),
        new THREE.Vector3(-54.07, 1.80, 503.68),
        new THREE.Vector3(-58.39, 1.80, 485.82),
        new THREE.Vector3(-60.98, 1.80, 451.69),
        new THREE.Vector3(-63.57, 1.80, 417.56),
        new THREE.Vector3(-66.17, 1.80, 383.44),
        new THREE.Vector3(-63.70, 1.80, 375.80),
        new THREE.Vector3(-58.07, 1.80, 371.18),
        new THREE.Vector3(-50.37, 1.80, 370.09),
        new THREE.Vector3(-11.69, 1.80, 369.56),
        new THREE.Vector3(26.99, 1.80, 369.02),
        new THREE.Vector3(36.43, 1.80, 366.48),
        new THREE.Vector3(42.55, 1.80, 364.28),
        new THREE.Vector3(49.40, 1.80, 358.93),
        new THREE.Vector3(56.95, 1.80, 348.39),
        new THREE.Vector3(60.26, 1.80, 334.59),
        new THREE.Vector3(65.02, 1.80, 300.17),
        new THREE.Vector3(69.79, 1.81, 265.75),
        new THREE.Vector3(65.87, 1.81, 253.21),
        new THREE.Vector3(60.01, 1.82, 245.24),
        new THREE.Vector3(50.22, 1.82, 239.87),
        new THREE.Vector3(36.49, 1.82, 234.87),
        new THREE.Vector3(24.38, 1.83, 231.54),
        new THREE.Vector3(8.01, 1.83, 228.76),
        new THREE.Vector3(-8.40, 1.84, 227.77),
        new THREE.Vector3(-40.71, 1.85, 228.35),
        new THREE.Vector3(-73.03, 1.86, 228.93),
        new THREE.Vector3(-105.34, 1.87, 229.51),
        new THREE.Vector3(-137.65, 1.88, 230.09),
        new THREE.Vector3(-169.96, 1.89, 230.67),
        new THREE.Vector3(-183.73, 1.89, 229.82),
        new THREE.Vector3(-201.00, 1.89, 226.80),
        new THREE.Vector3(-217.54, 1.90, 221.53),
        new THREE.Vector3(-228.65, 1.90, 216.10),
        new THREE.Vector3(-235.42, 1.90, 208.00),
        new THREE.Vector3(-242.28, 1.90, 198.32),
        new THREE.Vector3(-253.19, 1.90, 170.06),
        new THREE.Vector3(-264.10, 1.91, 141.80),
        new THREE.Vector3(-275.01, 1.94, 113.54),
        new THREE.Vector3(-292.56, 1.97, 74.24),
        new THREE.Vector3(-295.83, 1.98, 62.91),
        new THREE.Vector3(-297.21, 1.99, 48.25),
        new THREE.Vector3(-296.67, 1.99, 35.98),
        new THREE.Vector3(-294.90, 2.00, 21.41),
        new THREE.Vector3(-291.15, 2.00, 11.82),
        new THREE.Vector3(-284.36, 2.00, 5.45),
        new THREE.Vector3(-276.65, 2.00, 2.79),
        new THREE.Vector3(-259.70, 2.00, 2.06),
        new THREE.Vector3(-222.60, 2.00, 1.76),
        new THREE.Vector3(-185.50, 2.00, 1.47),
        new THREE.Vector3(-148.40, 2.00, 1.17),
        new THREE.Vector3(-111.30, 2.00, 0.88),
        new THREE.Vector3(-74.20, 2.00, 0.59),
        new THREE.Vector3(-37.10, 2.00, 0.29),
      ];

    case 'red_bull_ring':
      // Real 1:1 Red Bull Ring GP Circuit (Spielberg, Austria, 4.318 km, 10 turns, clockwise, ~40 m Styrian alpine climb via OpenStreetMap / FIA at-1969)
      return [
        new THREE.Vector3(0.00, 4.00, 0.00),
        new THREE.Vector3(29.75, 4.00, 0.00),
        new THREE.Vector3(59.49, 4.00, 0.00),
        new THREE.Vector3(89.24, 4.00, 0.00),
        new THREE.Vector3(120.87, 4.00, -0.19),
        new THREE.Vector3(152.50, 4.00, -0.39),
        new THREE.Vector3(184.13, 4.45, -0.58),
        new THREE.Vector3(215.76, 5.48, -0.78),
        new THREE.Vector3(247.39, 6.79, -0.97),
        new THREE.Vector3(279.03, 8.04, -1.17),
        new THREE.Vector3(310.66, 8.94, -1.36),
        new THREE.Vector3(325.18, 9.16, 1.34),
        new THREE.Vector3(332.38, 9.20, 12.46),
        new THREE.Vector3(340.15, 9.61, 47.66),
        new THREE.Vector3(350.96, 10.40, 74.92),
        new THREE.Vector3(361.77, 11.53, 102.18),
        new THREE.Vector3(372.58, 12.93, 129.44),
        new THREE.Vector3(383.96, 14.74, 160.31),
        new THREE.Vector3(395.35, 16.71, 191.17),
        new THREE.Vector3(406.74, 18.76, 222.04),
        new THREE.Vector3(415.02, 20.50, 248.82),
        new THREE.Vector3(423.30, 22.17, 275.60),
        new THREE.Vector3(431.58, 23.70, 302.39),
        new THREE.Vector3(438.69, 25.01, 328.51),
        new THREE.Vector3(445.79, 26.10, 354.63),
        new THREE.Vector3(452.89, 26.91, 380.76),
        new THREE.Vector3(458.31, 27.43, 412.25),
        new THREE.Vector3(463.73, 27.55, 443.74),
        new THREE.Vector3(469.15, 27.94, 475.23),
        new THREE.Vector3(474.57, 28.67, 506.72),
        new THREE.Vector3(479.99, 29.67, 538.21),
        new THREE.Vector3(483.89, 30.47, 559.26),
        new THREE.Vector3(487.79, 31.35, 580.32),
        new THREE.Vector3(495.56, 32.56, 605.97),
        new THREE.Vector3(503.32, 33.84, 631.61),
        new THREE.Vector3(517.46, 35.54, 662.81),
        new THREE.Vector3(531.60, 37.24, 694.00),
        new THREE.Vector3(548.60, 38.88, 723.45),
        new THREE.Vector3(565.60, 40.40, 752.89),
        new THREE.Vector3(582.61, 41.73, 782.33),
        new THREE.Vector3(598.37, 42.74, 809.49),
        new THREE.Vector3(614.13, 43.48, 836.65),
        new THREE.Vector3(629.89, 43.91, 863.80),
        new THREE.Vector3(631.47, 43.97, 873.43),
        new THREE.Vector3(626.96, 44.00, 880.58),
        new THREE.Vector3(620.04, 43.99, 885.00),
        new THREE.Vector3(602.38, 43.85, 883.53),
        new THREE.Vector3(575.21, 43.34, 879.60),
        new THREE.Vector3(548.05, 42.53, 875.66),
        new THREE.Vector3(521.43, 41.50, 869.69),
        new THREE.Vector3(494.81, 40.32, 863.71),
        new THREE.Vector3(467.65, 39.03, 856.21),
        new THREE.Vector3(440.50, 37.73, 848.71),
        new THREE.Vector3(415.26, 36.56, 839.30),
        new THREE.Vector3(390.02, 35.53, 829.90),
        new THREE.Vector3(361.27, 34.61, 817.08),
        new THREE.Vector3(332.52, 34.08, 804.27),
        new THREE.Vector3(303.49, 33.97, 790.23),
        new THREE.Vector3(274.46, 33.70, 776.19),
        new THREE.Vector3(245.44, 33.20, 762.16),
        new THREE.Vector3(216.41, 32.50, 748.12),
        new THREE.Vector3(187.39, 31.63, 734.08),
        new THREE.Vector3(158.36, 30.65, 720.05),
        new THREE.Vector3(131.41, 29.69, 708.94),
        new THREE.Vector3(104.46, 28.68, 697.83),
        new THREE.Vector3(77.51, 27.67, 686.72),
        new THREE.Vector3(47.67, 26.60, 677.44),
        new THREE.Vector3(17.84, 25.58, 668.15),
        new THREE.Vector3(-11.99, 24.65, 658.87),
        new THREE.Vector3(-41.82, 23.85, 649.59),
        new THREE.Vector3(-71.65, 23.20, 640.30),
        new THREE.Vector3(-101.49, 22.75, 631.02),
        new THREE.Vector3(-114.89, 22.60, 622.05),
        new THREE.Vector3(-121.26, 22.52, 609.54),
        new THREE.Vector3(-121.72, 22.50, 597.46),
        new THREE.Vector3(-117.73, 22.51, 585.97),
        new THREE.Vector3(-110.05, 22.56, 576.16),
        new THREE.Vector3(-85.07, 22.78, 555.07),
        new THREE.Vector3(-66.19, 23.02, 541.68),
        new THREE.Vector3(-33.65, 23.48, 525.35),
        new THREE.Vector3(-0.58, 23.93, 517.34),
        new THREE.Vector3(37.54, 24.39, 515.04),
        new THREE.Vector3(77.20, 24.71, 519.01),
        new THREE.Vector3(96.71, 24.79, 525.58),
        new THREE.Vector3(116.22, 24.77, 532.14),
        new THREE.Vector3(145.75, 24.38, 545.30),
        new THREE.Vector3(175.27, 23.63, 558.45),
        new THREE.Vector3(204.80, 22.67, 571.61),
        new THREE.Vector3(234.33, 21.63, 584.77),
        new THREE.Vector3(263.86, 20.63, 597.93),
        new THREE.Vector3(285.27, 20.05, 600.85),
        new THREE.Vector3(303.73, 19.65, 599.31),
        new THREE.Vector3(321.11, 19.37, 593.00),
        new THREE.Vector3(337.73, 19.21, 582.80),
        new THREE.Vector3(350.22, 19.18, 568.75),
        new THREE.Vector3(359.30, 19.08, 552.18),
        new THREE.Vector3(364.42, 18.92, 536.16),
        new THREE.Vector3(366.57, 18.69, 517.75),
        new THREE.Vector3(365.31, 18.47, 503.38),
        new THREE.Vector3(357.30, 17.90, 473.27),
        new THREE.Vector3(349.30, 17.25, 443.17),
        new THREE.Vector3(341.29, 16.57, 413.06),
        new THREE.Vector3(333.28, 15.92, 382.95),
        new THREE.Vector3(325.27, 15.33, 352.85),
        new THREE.Vector3(316.37, 15.03, 335.76),
        new THREE.Vector3(299.86, 14.73, 317.91),
        new THREE.Vector3(278.31, 14.54, 306.66),
        new THREE.Vector3(255.72, 14.50, 302.85),
        new THREE.Vector3(229.87, 14.42, 306.34),
        new THREE.Vector3(212.48, 14.30, 314.15),
        new THREE.Vector3(192.96, 14.09, 328.52),
        new THREE.Vector3(174.45, 13.81, 342.59),
        new THREE.Vector3(155.69, 13.51, 353.82),
        new THREE.Vector3(134.80, 13.16, 361.28),
        new THREE.Vector3(110.81, 12.74, 368.02),
        new THREE.Vector3(79.01, 12.16, 370.97),
        new THREE.Vector3(47.05, 11.57, 369.50),
        new THREE.Vector3(16.96, 11.01, 362.18),
        new THREE.Vector3(-13.12, 10.49, 354.87),
        new THREE.Vector3(-43.21, 10.02, 347.55),
        new THREE.Vector3(-73.29, 9.64, 340.24),
        new THREE.Vector3(-103.38, 9.36, 332.92),
        new THREE.Vector3(-133.46, 9.22, 325.61),
        new THREE.Vector3(-163.55, 9.18, 318.29),
        new THREE.Vector3(-193.63, 9.02, 310.98),
        new THREE.Vector3(-224.51, 8.74, 303.58),
        new THREE.Vector3(-255.39, 8.38, 296.19),
        new THREE.Vector3(-286.27, 7.96, 288.79),
        new THREE.Vector3(-317.15, 7.51, 281.40),
        new THREE.Vector3(-348.03, 7.09, 274.00),
        new THREE.Vector3(-378.91, 6.71, 266.60),
        new THREE.Vector3(-398.22, 6.51, 261.02),
        new THREE.Vector3(-415.42, 6.35, 249.31),
        new THREE.Vector3(-427.96, 6.25, 233.56),
        new THREE.Vector3(-436.28, 6.20, 214.55),
        new THREE.Vector3(-440.26, 6.15, 191.29),
        new THREE.Vector3(-441.24, 5.91, 157.12),
        new THREE.Vector3(-442.22, 5.53, 122.95),
        new THREE.Vector3(-443.21, 5.10, 88.77),
        new THREE.Vector3(-444.19, 4.72, 54.60),
        new THREE.Vector3(-443.30, 4.60, 42.41),
        new THREE.Vector3(-438.83, 4.53, 34.40),
        new THREE.Vector3(-432.75, 4.48, 28.88),
        new THREE.Vector3(-415.00, 4.41, 21.17),
        new THREE.Vector3(-392.50, 4.38, 14.72),
        new THREE.Vector3(-364.02, 4.29, 8.70),
        new THREE.Vector3(-332.33, 4.15, 4.12),
        new THREE.Vector3(-295.64, 4.02, 1.90),
        new THREE.Vector3(-262.79, 4.00, 1.69),
        new THREE.Vector3(-229.94, 4.00, 1.48),
        new THREE.Vector3(-197.09, 4.00, 1.27),
        new THREE.Vector3(-164.24, 4.00, 1.06),
        new THREE.Vector3(-131.40, 4.00, 0.84),
        new THREE.Vector3(-98.55, 4.00, 0.63),
        new THREE.Vector3(-65.70, 4.00, 0.42),
        new THREE.Vector3(-32.85, 4.00, 0.21),
      ];

    case 'cota':
      // Real 1:1 GP layout sourced from TUMFTM/racetrack-database (tracks/Austin.csv) & FIA us-2012.geojson
      // ~5.49 km counter-clockwise with authentic ~35m Turn 1 ("Big Red") blind climb, Esses, 1km Back Straight & Stadium.
      return [
        new THREE.Vector3(0.00, 3.50, 0.00),
        new THREE.Vector3(20.01, 3.50, 0.00),
        new THREE.Vector3(35.01, 3.50, 0.00),
        new THREE.Vector3(50.01, 3.55, 0.00),
        new THREE.Vector3(65.02, 4.12, 0.00),
        new THREE.Vector3(110.03, 8.70, -0.00),
        new THREE.Vector3(155.04, 14.17, -0.00),
        new THREE.Vector3(185.05, 15.93, -0.00),
        new THREE.Vector3(215.06, 16.70, -0.01),
        new THREE.Vector3(245.07, 19.57, -0.01),
        new THREE.Vector3(275.08, 24.07, -0.02),
        new THREE.Vector3(305.09, 29.24, 0.04),
        new THREE.Vector3(334.82, 33.98, -3.05),
        new THREE.Vector3(354.45, 36.41, -6.92),
        new THREE.Vector3(371.55, 37.92, -15.11),
        new THREE.Vector3(374.05, 38.50, -33.44),
        new THREE.Vector3(352.38, 37.76, -51.99),
        new THREE.Vector3(327.29, 35.56, -68.50),
        new THREE.Vector3(302.08, 32.70, -84.77),
        new THREE.Vector3(276.91, 30.23, -101.08),
        new THREE.Vector3(251.69, 29.03, -117.39),
        new THREE.Vector3(235.39, 28.94, -128.95),
        new THREE.Vector3(221.53, 28.65, -143.26),
        new THREE.Vector3(206.82, 27.82, -169.36),
        new THREE.Vector3(198.80, 26.62, -198.17),
        new THREE.Vector3(197.37, 25.70, -218.13),
        new THREE.Vector3(203.42, 24.28, -247.37),
        new THREE.Vector3(213.35, 23.00, -275.68),
        new THREE.Vector3(223.88, 22.04, -303.78),
        new THREE.Vector3(234.46, 21.55, -331.85),
        new THREE.Vector3(245.23, 21.43, -359.87),
        new THREE.Vector3(255.79, 21.00, -387.96),
        new THREE.Vector3(265.43, 20.22, -416.32),
        new THREE.Vector3(267.78, 19.55, -436.15),
        new THREE.Vector3(262.72, 18.41, -465.59),
        new THREE.Vector3(254.13, 17.21, -494.37),
        new THREE.Vector3(250.40, 16.45, -514.20),
        new THREE.Vector3(251.77, 15.79, -533.67),
        new THREE.Vector3(264.77, 15.00, -560.79),
        new THREE.Vector3(275.41, 14.67, -577.71),
        new THREE.Vector3(281.87, 14.51, -596.30),
        new THREE.Vector3(283.60, 14.49, -616.41),
        new THREE.Vector3(277.97, 14.41, -635.17),
        new THREE.Vector3(262.91, 14.15, -661.41),
        new THREE.Vector3(251.44, 13.84, -683.43),
        new THREE.Vector3(246.33, 13.54, -702.66),
        new THREE.Vector3(245.39, 13.19, -722.76),
        new THREE.Vector3(250.82, 12.64, -752.06),
        new THREE.Vector3(262.59, 12.07, -779.64),
        new THREE.Vector3(273.49, 11.70, -796.47),
        new THREE.Vector3(287.39, 11.37, -810.67),
        new THREE.Vector3(304.17, 11.08, -821.39),
        new THREE.Vector3(332.67, 10.74, -830.55),
        new THREE.Vector3(361.99, 10.54, -836.90),
        new THREE.Vector3(391.17, 10.51, -843.92),
        new THREE.Vector3(410.50, 10.60, -848.99),
        new THREE.Vector3(427.29, 10.77, -858.89),
        new THREE.Vector3(436.48, 11.04, -876.66),
        new THREE.Vector3(443.96, 11.55, -905.62),
        new THREE.Vector3(448.16, 12.16, -935.32),
        new THREE.Vector3(447.57, 12.79, -965.30),
        new THREE.Vector3(448.72, 13.19, -985.12),
        new THREE.Vector3(457.35, 13.54, -1002.91),
        new THREE.Vector3(471.84, 13.83, -1016.73),
        new THREE.Vector3(489.50, 14.04, -1025.86),
        new THREE.Vector3(509.22, 14.17, -1027.99),
        new THREE.Vector3(533.11, 14.19, -1021.07),
        new THREE.Vector3(552.48, 14.08, -1019.16),
        new THREE.Vector3(569.18, 13.87, -1029.68),
        new THREE.Vector3(588.16, 13.37, -1052.92),
        new THREE.Vector3(607.48, 12.71, -1075.86),
        new THREE.Vector3(626.66, 11.97, -1098.94),
        new THREE.Vector3(645.92, 11.23, -1121.98),
        new THREE.Vector3(665.12, 10.58, -1144.99),
        new THREE.Vector3(677.91, 10.23, -1160.49),
        new THREE.Vector3(686.08, 9.98, -1178.29),
        new THREE.Vector3(687.33, 9.81, -1208.24),
        new THREE.Vector3(688.06, 9.74, -1238.24),
        new THREE.Vector3(688.93, 9.50, -1268.23),
        new THREE.Vector3(689.77, 9.11, -1298.23),
        new THREE.Vector3(690.59, 8.57, -1328.23),
        new THREE.Vector3(691.40, 7.94, -1358.23),
        new THREE.Vector3(692.20, 7.25, -1388.22),
        new THREE.Vector3(693.01, 6.55, -1418.22),
        new THREE.Vector3(693.81, 5.90, -1448.21),
        new THREE.Vector3(694.58, 5.33, -1478.21),
        new THREE.Vector3(695.30, 4.89, -1508.23),
        new THREE.Vector3(694.54, 4.61, -1538.16),
        new THREE.Vector3(690.81, 4.52, -1557.42),
        new THREE.Vector3(676.18, 4.50, -1566.19),
        new THREE.Vector3(659.80, 4.53, -1557.72),
        new THREE.Vector3(642.07, 4.64, -1533.63),
        new THREE.Vector3(625.31, 4.83, -1508.69),
        new THREE.Vector3(599.76, 5.25, -1471.67),
        new THREE.Vector3(574.32, 5.80, -1434.52),
        new THREE.Vector3(548.33, 6.44, -1397.77),
        new THREE.Vector3(521.80, 7.11, -1361.42),
        new THREE.Vector3(495.06, 7.76, -1325.21),
        new THREE.Vector3(468.04, 8.33, -1289.21),
        new THREE.Vector3(440.31, 8.79, -1253.76),
        new THREE.Vector3(412.18, 9.08, -1218.62),
        new THREE.Vector3(384.06, 9.20, -1183.46),
        new THREE.Vector3(355.53, 9.15, -1148.66),
        new THREE.Vector3(326.30, 8.98, -1114.43),
        new THREE.Vector3(296.99, 8.71, -1080.26),
        new THREE.Vector3(267.17, 8.36, -1046.55),
        new THREE.Vector3(236.88, 7.95, -1013.25),
        new THREE.Vector3(206.24, 7.53, -980.29),
        new THREE.Vector3(175.22, 7.11, -947.67),
        new THREE.Vector3(143.82, 6.75, -915.42),
        new THREE.Vector3(111.99, 6.46, -883.60),
        new THREE.Vector3(79.85, 6.27, -852.09),
        new THREE.Vector3(47.73, 6.20, -820.55),
        new THREE.Vector3(26.37, 6.19, -799.48),
        new THREE.Vector3(4.96, 6.16, -778.46),
        new THREE.Vector3(-16.57, 6.12, -757.55),
        new THREE.Vector3(-38.14, 6.08, -736.69),
        new THREE.Vector3(-59.67, 6.04, -715.77),
        new THREE.Vector3(-81.39, 6.01, -695.07),
        new THREE.Vector3(-94.20, 6.00, -680.18),
        new THREE.Vector3(-91.58, 6.01, -663.03),
        new THREE.Vector3(-64.76, 6.15, -652.09),
        new THREE.Vector3(-35.64, 6.44, -644.93),
        new THREE.Vector3(-6.58, 6.86, -637.47),
        new THREE.Vector3(22.20, 7.37, -628.95),
        new THREE.Vector3(50.62, 7.93, -619.36),
        new THREE.Vector3(78.76, 8.48, -608.94),
        new THREE.Vector3(96.90, 8.83, -600.69),
        new THREE.Vector3(106.31, 9.13, -583.61),
        new THREE.Vector3(98.84, 9.39, -566.23),
        new THREE.Vector3(73.83, 9.67, -549.41),
        new THREE.Vector3(57.56, 9.77, -537.94),
        new THREE.Vector3(39.13, 9.80, -529.94),
        new THREE.Vector3(20.41, 9.84, -533.69),
        new THREE.Vector3(-5.09, 10.04, -549.79),
        new THREE.Vector3(-23.23, 10.24, -558.26),
        new THREE.Vector3(-52.73, 10.60, -563.47),
        new THREE.Vector3(-72.50, 10.86, -566.59),
        new THREE.Vector3(-92.07, 11.10, -564.23),
        new THREE.Vector3(-118.51, 11.40, -550.18),
        new THREE.Vector3(-129.74, 11.52, -536.45),
        new THREE.Vector3(-122.14, 11.59, -518.07),
        new THREE.Vector3(-94.70, 11.61, -505.87),
        new THREE.Vector3(-66.88, 11.64, -494.64),
        new THREE.Vector3(-39.05, 11.70, -483.55),
        new THREE.Vector3(-11.19, 11.78, -472.35),
        new THREE.Vector3(16.79, 11.87, -461.42),
        new THREE.Vector3(43.83, 11.96, -448.62),
        new THREE.Vector3(59.55, 12.02, -436.32),
        new THREE.Vector3(70.61, 12.08, -419.76),
        new THREE.Vector3(81.17, 12.14, -391.71),
        new THREE.Vector3(87.91, 12.18, -367.60),
        new THREE.Vector3(88.89, 12.20, -347.76),
        new THREE.Vector3(83.04, 12.20, -328.83),
        new THREE.Vector3(68.39, 12.13, -302.60),
        new THREE.Vector3(55.05, 11.96, -275.71),
        new THREE.Vector3(43.38, 11.80, -259.72),
        new THREE.Vector3(18.93, 11.48, -242.20),
        new THREE.Vector3(-8.21, 11.10, -229.83),
        new THREE.Vector3(-36.77, 10.67, -220.75),
        new THREE.Vector3(-56.63, 10.37, -218.74),
        new THREE.Vector3(-86.13, 9.92, -223.29),
        new THREE.Vector3(-114.63, 9.47, -232.80),
        new THREE.Vector3(-143.57, 9.07, -240.62),
        new THREE.Vector3(-172.44, 8.72, -248.80),
        new THREE.Vector3(-201.41, 8.46, -256.64),
        new THREE.Vector3(-230.53, 8.28, -263.87),
        new THREE.Vector3(-259.92, 8.20, -269.88),
        new THREE.Vector3(-279.58, 8.18, -268.85),
        new THREE.Vector3(-296.35, 8.09, -258.04),
        new THREE.Vector3(-313.82, 7.80, -233.85),
        new THREE.Vector3(-328.04, 7.37, -207.42),
        new THREE.Vector3(-342.08, 6.81, -180.91),
        new THREE.Vector3(-356.39, 6.19, -154.54),
        new THREE.Vector3(-370.66, 5.56, -128.13),
        new THREE.Vector3(-384.87, 4.96, -101.69),
        new THREE.Vector3(-399.03, 4.44, -75.26),
        new THREE.Vector3(-413.41, 4.06, -48.88),
        new THREE.Vector3(-422.39, 3.90, -31.08),
        new THREE.Vector3(-423.26, 3.81, -11.51),
        new THREE.Vector3(-410.03, 3.78, -0.48),
        new THREE.Vector3(-390.10, 3.60, -0.10),
        new THREE.Vector3(-370.11, 3.50, 0.00),
        new THREE.Vector3(-355.10, 3.50, 0.00),
        new THREE.Vector3(-310.09, 3.50, 0.00),
        new THREE.Vector3(-265.07, 3.50, 0.00),
        new THREE.Vector3(-220.06, 3.50, 0.00),
        new THREE.Vector3(-175.05, 3.50, 0.00),
        new THREE.Vector3(-130.04, 3.50, 0.00),
        new THREE.Vector3(-85.02, 3.50, 0.00),
        new THREE.Vector3(-40.01, 3.50, 0.00),
      ];

    case 'marina_bay':
      // Real 2D post-2023 F1 GP layout sourced from bacinger/f1-circuits (sg-2008.geojson),
      // 1:1 scale (~4.94 km, counter-clockwise, 19 corners) starting on Republic Blvd pit straight
      // with subtle urban & Anderson Bridge elevation.
      return [
        new THREE.Vector3(0.00, 2.00, 0.00),
        new THREE.Vector3(29.97, 2.00, 1.55),
        new THREE.Vector3(59.94, 2.00, 3.09),
        new THREE.Vector3(89.91, 2.00, 4.64),
        new THREE.Vector3(119.89, 2.00, 6.19),
        new THREE.Vector3(134.48, 2.00, 4.44),
        new THREE.Vector3(144.14, 2.00, -0.66),
        new THREE.Vector3(150.75, 2.00, -12.33),
        new THREE.Vector3(151.65, 2.01, -36.66),
        new THREE.Vector3(159.51, 2.03, -55.12),
        new THREE.Vector3(173.81, 2.05, -76.43),
        new THREE.Vector3(183.51, 2.06, -85.22),
        new THREE.Vector3(191.86, 2.07, -89.71),
        new THREE.Vector3(200.12, 2.08, -94.44),
        new THREE.Vector3(213.77, 2.10, -103.38),
        new THREE.Vector3(217.59, 2.11, -112.62),
        new THREE.Vector3(218.01, 2.12, -123.33),
        new THREE.Vector3(207.02, 2.13, -137.59),
        new THREE.Vector3(187.20, 2.15, -149.56),
        new THREE.Vector3(160.82, 2.17, -155.78),
        new THREE.Vector3(134.45, 2.20, -162.01),
        new THREE.Vector3(110.43, 2.23, -165.22),
        new THREE.Vector3(91.28, 2.25, -164.65),
        new THREE.Vector3(75.19, 2.27, -160.97),
        new THREE.Vector3(55.54, 2.29, -154.97),
        new THREE.Vector3(25.19, 2.33, -148.41),
        new THREE.Vector3(-5.15, 2.36, -141.86),
        new THREE.Vector3(-35.50, 2.40, -135.31),
        new THREE.Vector3(-63.08, 2.43, -133.73),
        new THREE.Vector3(-90.67, 2.46, -132.16),
        new THREE.Vector3(-130.60, 2.50, -134.70),
        new THREE.Vector3(-146.92, 2.51, -139.36),
        new THREE.Vector3(-163.16, 2.52, -151.29),
        new THREE.Vector3(-171.73, 2.53, -167.69),
        new THREE.Vector3(-177.78, 2.54, -187.01),
        new THREE.Vector3(-178.67, 2.54, -201.37),
        new THREE.Vector3(-171.71, 2.55, -237.14),
        new THREE.Vector3(-164.75, 2.55, -272.90),
        new THREE.Vector3(-157.80, 2.53, -308.67),
        new THREE.Vector3(-150.84, 2.51, -344.44),
        new THREE.Vector3(-143.88, 2.48, -380.20),
        new THREE.Vector3(-136.93, 2.45, -415.97),
        new THREE.Vector3(-129.97, 2.41, -451.74),
        new THREE.Vector3(-123.01, 2.36, -487.51),
        new THREE.Vector3(-116.06, 2.32, -523.27),
        new THREE.Vector3(-109.10, 2.28, -559.04),
        new THREE.Vector3(-99.82, 2.24, -587.29),
        new THREE.Vector3(-89.03, 2.22, -607.10),
        new THREE.Vector3(-78.24, 2.20, -626.91),
        new THREE.Vector3(-55.47, 2.16, -656.39),
        new THREE.Vector3(-32.71, 2.13, -685.86),
        new THREE.Vector3(-9.94, 2.11, -715.34),
        new THREE.Vector3(12.83, 2.09, -744.82),
        new THREE.Vector3(35.60, 2.07, -774.29),
        new THREE.Vector3(58.37, 2.06, -803.77),
        new THREE.Vector3(81.14, 2.06, -833.25),
        new THREE.Vector3(103.90, 2.06, -862.72),
        new THREE.Vector3(110.26, 2.06, -870.84),
        new THREE.Vector3(119.15, 2.07, -885.24),
        new THREE.Vector3(117.20, 2.07, -894.14),
        new THREE.Vector3(105.27, 2.08, -904.71),
        new THREE.Vector3(80.30, 2.09, -924.36),
        new THREE.Vector3(55.33, 2.11, -944.00),
        new THREE.Vector3(30.37, 2.14, -963.65),
        new THREE.Vector3(8.53, 2.16, -978.76),
        new THREE.Vector3(-13.30, 2.19, -993.87),
        new THREE.Vector3(-34.20, 2.22, -1008.35),
        new THREE.Vector3(-47.40, 2.24, -1015.40),
        new THREE.Vector3(-49.20, 2.25, -1023.60),
        new THREE.Vector3(-41.60, 2.26, -1031.95),
        new THREE.Vector3(-14.73, 2.31, -1050.98),
        new THREE.Vector3(12.21, 2.37, -1070.56),
        new THREE.Vector3(39.15, 2.42, -1090.14),
        new THREE.Vector3(66.09, 2.47, -1109.72),
        new THREE.Vector3(84.49, 2.51, -1129.80),
        new THREE.Vector3(97.63, 2.54, -1145.87),
        new THREE.Vector3(96.32, 2.57, -1166.23),
        new THREE.Vector3(92.27, 2.58, -1172.83),
        new THREE.Vector3(80.87, 2.60, -1189.05),
        new THREE.Vector3(54.72, 2.63, -1208.26),
        new THREE.Vector3(25.82, 2.64, -1229.83),
        new THREE.Vector3(-3.09, 2.65, -1251.40),
        new THREE.Vector3(-31.99, 2.64, -1272.97),
        new THREE.Vector3(-60.90, 2.62, -1294.54),
        new THREE.Vector3(-89.80, 2.58, -1316.11),
        new THREE.Vector3(-117.77, 2.54, -1337.05),
        new THREE.Vector3(-145.73, 2.49, -1357.98),
        new THREE.Vector3(-173.69, 2.45, -1378.92),
        new THREE.Vector3(-201.65, 2.40, -1399.85),
        new THREE.Vector3(-227.96, 2.37, -1420.42),
        new THREE.Vector3(-243.14, 2.37, -1421.78),
        new THREE.Vector3(-260.70, 2.37, -1421.33),
        new THREE.Vector3(-273.74, 2.38, -1417.02),
        new THREE.Vector3(-290.50, 2.41, -1402.44),
        new THREE.Vector3(-308.35, 2.48, -1383.07),
        new THREE.Vector3(-321.81, 2.56, -1367.16),
        new THREE.Vector3(-331.47, 2.67, -1347.81),
        new THREE.Vector3(-336.69, 2.74, -1337.30),
        new THREE.Vector3(-344.60, 2.80, -1335.22),
        new THREE.Vector3(-355.71, 2.89, -1342.76),
        new THREE.Vector3(-365.63, 2.98, -1346.56),
        new THREE.Vector3(-378.92, 3.09, -1349.57),
        new THREE.Vector3(-408.82, 3.34, -1344.94),
        new THREE.Vector3(-421.73, 3.46, -1338.15),
        new THREE.Vector3(-436.66, 3.61, -1326.35),
        new THREE.Vector3(-459.63, 3.78, -1307.33),
        new THREE.Vector3(-480.02, 3.87, -1287.86),
        new THREE.Vector3(-500.41, 3.86, -1268.38),
        new THREE.Vector3(-510.80, 3.83, -1260.35),
        new THREE.Vector3(-530.57, 3.73, -1254.25),
        new THREE.Vector3(-548.55, 3.60, -1244.88),
        new THREE.Vector3(-564.75, 3.45, -1235.28),
        new THREE.Vector3(-567.25, 3.41, -1230.90),
        new THREE.Vector3(-568.81, 3.32, -1220.90),
        new THREE.Vector3(-568.03, 3.24, -1212.50),
        new THREE.Vector3(-563.98, 3.16, -1205.00),
        new THREE.Vector3(-559.84, 3.11, -1200.75),
        new THREE.Vector3(-554.92, 3.05, -1197.28),
        new THREE.Vector3(-519.81, 2.73, -1185.38),
        new THREE.Vector3(-484.71, 2.46, -1173.49),
        new THREE.Vector3(-449.60, 2.27, -1161.59),
        new THREE.Vector3(-414.49, 2.15, -1149.69),
        new THREE.Vector3(-379.38, 2.08, -1137.80),
        new THREE.Vector3(-344.28, 2.05, -1125.90),
        new THREE.Vector3(-309.17, 2.04, -1114.00),
        new THREE.Vector3(-278.62, 2.05, -1103.80),
        new THREE.Vector3(-248.07, 2.06, -1093.59),
        new THREE.Vector3(-217.52, 2.08, -1083.38),
        new THREE.Vector3(-186.97, 2.10, -1073.18),
        new THREE.Vector3(-166.89, 2.11, -1065.61),
        new THREE.Vector3(-146.81, 2.13, -1058.04),
        new THREE.Vector3(-120.37, 2.16, -1045.25),
        new THREE.Vector3(-93.92, 2.19, -1032.45),
        new THREE.Vector3(-88.59, 2.20, -1025.34),
        new THREE.Vector3(-83.48, 2.21, -1014.90),
        new THREE.Vector3(-82.88, 2.22, -1001.81),
        new THREE.Vector3(-85.91, 2.24, -991.78),
        new THREE.Vector3(-92.60, 2.25, -985.39),
        new THREE.Vector3(-113.82, 2.28, -966.36),
        new THREE.Vector3(-135.05, 2.32, -947.34),
        new THREE.Vector3(-160.49, 2.36, -925.17),
        new THREE.Vector3(-185.92, 2.40, -903.01),
        new THREE.Vector3(-211.36, 2.43, -880.84),
        new THREE.Vector3(-236.79, 2.46, -858.68),
        new THREE.Vector3(-252.33, 2.48, -835.63),
        new THREE.Vector3(-262.05, 2.49, -812.48),
        new THREE.Vector3(-270.72, 2.50, -778.76),
        new THREE.Vector3(-277.35, 2.50, -743.61),
        new THREE.Vector3(-283.98, 2.48, -708.45),
        new THREE.Vector3(-290.61, 2.46, -673.29),
        new THREE.Vector3(-297.24, 2.43, -638.14),
        new THREE.Vector3(-303.88, 2.39, -602.98),
        new THREE.Vector3(-310.51, 2.35, -567.82),
        new THREE.Vector3(-317.14, 2.31, -532.66),
        new THREE.Vector3(-323.77, 2.26, -497.51),
        new THREE.Vector3(-330.17, 2.22, -464.23),
        new THREE.Vector3(-336.57, 2.19, -430.95),
        new THREE.Vector3(-342.98, 2.15, -397.68),
        new THREE.Vector3(-346.06, 2.13, -378.01),
        new THREE.Vector3(-349.80, 2.12, -365.50),
        new THREE.Vector3(-356.20, 2.11, -358.50),
        new THREE.Vector3(-368.50, 2.10, -357.80),
        new THREE.Vector3(-385.73, 2.09, -359.89),
        new THREE.Vector3(-405.43, 2.08, -355.24),
        new THREE.Vector3(-415.95, 2.07, -347.90),
        new THREE.Vector3(-424.02, 2.06, -337.87),
        new THREE.Vector3(-430.86, 2.05, -321.18),
        new THREE.Vector3(-439.06, 2.04, -287.57),
        new THREE.Vector3(-447.27, 2.03, -253.95),
        new THREE.Vector3(-455.47, 2.02, -220.34),
        new THREE.Vector3(-463.68, 2.01, -186.72),
        new THREE.Vector3(-469.25, 2.01, -157.45),
        new THREE.Vector3(-474.81, 2.01, -128.17),
        new THREE.Vector3(-480.38, 2.00, -98.90),
        new THREE.Vector3(-483.94, 2.00, -79.86),
        new THREE.Vector3(-484.07, 2.00, -71.35),
        new THREE.Vector3(-481.76, 2.00, -64.31),
        new THREE.Vector3(-473.89, 2.00, -56.87),
        new THREE.Vector3(-449.56, 2.00, -35.83),
        new THREE.Vector3(-425.23, 2.00, -14.79),
        new THREE.Vector3(-414.24, 2.00, -5.58),
        new THREE.Vector3(-400.83, 2.00, -0.98),
        new THREE.Vector3(-372.58, 2.00, -0.00),
        new THREE.Vector3(-336.04, 2.00, 0.11),
        new THREE.Vector3(-299.50, 2.00, 0.22),
        new THREE.Vector3(-262.96, 2.00, 0.33),
        new THREE.Vector3(-226.42, 2.00, 0.44),
        new THREE.Vector3(-189.88, 2.00, 0.55),
        new THREE.Vector3(-153.34, 2.00, 0.66),
        new THREE.Vector3(-122.67, 2.00, 0.53),
        new THREE.Vector3(-92.00, 2.00, 0.39),
        new THREE.Vector3(-61.33, 2.00, 0.26),
        new THREE.Vector3(-30.67, 2.00, 0.13),
      ];

    case 'hungaroring':
      // Real 2D F1 GP layout sourced from bacinger/f1-circuits (hu-1986.geojson),
      // 1:1 scale (~4.36 km, clockwise, 14 corners) starting on the Main Straight
      // with authentic Mogyorod natural amphitheater valley-to-ridge elevation.
      return [
        new THREE.Vector3(0.00, 3.00, 0.00),
        new THREE.Vector3(25.53, 3.00, -0.00),
        new THREE.Vector3(51.06, 3.00, -0.00),
        new THREE.Vector3(76.59, 3.00, -0.00),
        new THREE.Vector3(102.11, 3.00, -0.00),
        new THREE.Vector3(127.64, 3.00, -0.00),
        new THREE.Vector3(153.17, 3.00, -0.00),
        new THREE.Vector3(178.70, 3.00, -0.00),
        new THREE.Vector3(204.23, 3.00, -0.00),
        new THREE.Vector3(229.76, 3.00, -0.00),
        new THREE.Vector3(255.28, 3.00, -0.00),
        new THREE.Vector3(280.22, 3.00, -0.28),
        new THREE.Vector3(305.16, 3.00, -0.55),
        new THREE.Vector3(330.10, 2.97, -0.83),
        new THREE.Vector3(347.75, 2.85, 7.75),
        new THREE.Vector3(354.93, 2.72, 24.64),
        new THREE.Vector3(349.97, 2.61, 39.88),
        new THREE.Vector3(329.42, 2.50, 58.32),
        new THREE.Vector3(311.14, 2.47, 72.13),
        new THREE.Vector3(292.86, 2.36, 85.94),
        new THREE.Vector3(265.64, 2.15, 100.93),
        new THREE.Vector3(238.55, 1.90, 111.86),
        new THREE.Vector3(208.41, 1.65, 121.12),
        new THREE.Vector3(183.23, 1.50, 125.16),
        new THREE.Vector3(162.91, 1.42, 126.61),
        new THREE.Vector3(136.97, 1.40, 126.75),
        new THREE.Vector3(111.02, 1.36, 126.88),
        new THREE.Vector3(85.08, 1.30, 127.01),
        new THREE.Vector3(59.14, 1.21, 127.14),
        new THREE.Vector3(33.19, 1.12, 127.28),
        new THREE.Vector3(7.25, 1.02, 127.41),
        new THREE.Vector3(-18.70, 0.93, 127.54),
        new THREE.Vector3(-44.64, 0.86, 127.67),
        new THREE.Vector3(-57.84, 0.83, 130.25),
        new THREE.Vector3(-68.55, 0.81, 135.36),
        new THREE.Vector3(-77.60, 0.80, 142.56),
        new THREE.Vector3(-88.68, 0.81, 160.12),
        new THREE.Vector3(-91.76, 0.91, 179.79),
        new THREE.Vector3(-88.30, 1.06, 197.66),
        new THREE.Vector3(-81.25, 1.20, 208.72),
        new THREE.Vector3(-67.40, 1.40, 219.75),
        new THREE.Vector3(-37.48, 1.79, 233.69),
        new THREE.Vector3(-16.10, 2.02, 241.84),
        new THREE.Vector3(5.29, 2.17, 249.98),
        new THREE.Vector3(26.67, 2.21, 258.13),
        new THREE.Vector3(39.57, 2.36, 266.53),
        new THREE.Vector3(47.43, 2.57, 274.97),
        new THREE.Vector3(56.44, 3.18, 296.34),
        new THREE.Vector3(60.13, 3.60, 308.10),
        new THREE.Vector3(65.92, 4.73, 336.12),
        new THREE.Vector3(71.71, 5.97, 364.14),
        new THREE.Vector3(77.49, 7.18, 392.16),
        new THREE.Vector3(83.28, 8.22, 420.19),
        new THREE.Vector3(88.63, 8.88, 445.31),
        new THREE.Vector3(93.97, 9.19, 470.44),
        new THREE.Vector3(99.32, 9.33, 495.56),
        new THREE.Vector3(104.67, 9.81, 520.69),
        new THREE.Vector3(110.01, 10.58, 545.82),
        new THREE.Vector3(115.36, 11.56, 570.94),
        new THREE.Vector3(120.70, 12.67, 596.07),
        new THREE.Vector3(126.05, 13.84, 621.19),
        new THREE.Vector3(131.33, 15.31, 654.28),
        new THREE.Vector3(132.22, 16.52, 686.19),
        new THREE.Vector3(130.66, 17.49, 722.74),
        new THREE.Vector3(133.71, 17.73, 740.22),
        new THREE.Vector3(146.82, 17.80, 753.82),
        new THREE.Vector3(168.47, 17.96, 769.90),
        new THREE.Vector3(190.13, 18.31, 785.97),
        new THREE.Vector3(211.79, 18.80, 802.05),
        new THREE.Vector3(233.44, 19.38, 818.13),
        new THREE.Vector3(255.10, 19.99, 834.20),
        new THREE.Vector3(276.76, 20.59, 850.28),
        new THREE.Vector3(284.89, 20.84, 859.07),
        new THREE.Vector3(291.04, 21.06, 868.87),
        new THREE.Vector3(295.73, 21.27, 879.83),
        new THREE.Vector3(298.71, 21.45, 891.44),
        new THREE.Vector3(297.28, 21.60, 903.88),
        new THREE.Vector3(293.81, 21.72, 916.66),
        new THREE.Vector3(288.62, 21.78, 927.99),
        new THREE.Vector3(270.13, 21.81, 944.79),
        new THREE.Vector3(257.73, 21.84, 950.55),
        new THREE.Vector3(240.95, 21.90, 955.26),
        new THREE.Vector3(219.57, 22.00, 957.56),
        new THREE.Vector3(203.95, 22.09, 958.67),
        new THREE.Vector3(185.32, 22.22, 959.48),
        new THREE.Vector3(165.03, 22.37, 959.65),
        new THREE.Vector3(136.40, 22.60, 955.84),
        new THREE.Vector3(111.62, 22.81, 952.08),
        new THREE.Vector3(86.85, 23.01, 948.32),
        new THREE.Vector3(62.07, 23.19, 944.56),
        new THREE.Vector3(37.29, 23.36, 940.80),
        new THREE.Vector3(12.52, 23.48, 937.04),
        new THREE.Vector3(-1.42, 23.55, 928.06),
        new THREE.Vector3(-5.99, 23.58, 914.46),
        new THREE.Vector3(-3.65, 23.60, 896.64),
        new THREE.Vector3(-11.38, 23.59, 884.14),
        new THREE.Vector3(-38.88, 23.46, 863.00),
        new THREE.Vector3(-58.22, 23.29, 848.65),
        new THREE.Vector3(-77.56, 23.08, 834.30),
        new THREE.Vector3(-96.90, 22.83, 819.96),
        new THREE.Vector3(-116.24, 22.56, 805.61),
        new THREE.Vector3(-131.17, 22.36, 797.55),
        new THREE.Vector3(-146.24, 22.17, 794.28),
        new THREE.Vector3(-162.65, 21.97, 797.28),
        new THREE.Vector3(-176.39, 21.79, 804.25),
        new THREE.Vector3(-195.16, 21.55, 815.15),
        new THREE.Vector3(-213.92, 21.33, 826.06),
        new THREE.Vector3(-232.69, 21.13, 836.96),
        new THREE.Vector3(-246.39, 21.02, 841.20),
        new THREE.Vector3(-265.71, 20.91, 841.87),
        new THREE.Vector3(-276.78, 20.86, 837.95),
        new THREE.Vector3(-292.57, 20.81, 825.92),
        new THREE.Vector3(-305.73, 20.79, 805.73),
        new THREE.Vector3(-320.02, 20.71, 781.32),
        new THREE.Vector3(-334.30, 20.55, 756.91),
        new THREE.Vector3(-348.59, 20.35, 732.49),
        new THREE.Vector3(-362.88, 20.10, 708.08),
        new THREE.Vector3(-374.90, 19.91, 692.21),
        new THREE.Vector3(-383.73, 19.79, 683.27),
        new THREE.Vector3(-394.54, 19.66, 675.33),
        new THREE.Vector3(-406.27, 19.53, 668.55),
        new THREE.Vector3(-428.59, 19.30, 660.72),
        new THREE.Vector3(-450.92, 19.08, 652.90),
        new THREE.Vector3(-473.25, 18.89, 645.07),
        new THREE.Vector3(-495.57, 18.72, 637.25),
        new THREE.Vector3(-517.90, 18.60, 629.42),
        new THREE.Vector3(-532.13, 18.54, 621.52),
        new THREE.Vector3(-546.20, 18.50, 606.71),
        new THREE.Vector3(-556.37, 18.48, 588.11),
        new THREE.Vector3(-558.94, 18.37, 566.28),
        new THREE.Vector3(-557.33, 18.11, 539.26),
        new THREE.Vector3(-555.72, 17.75, 512.23),
        new THREE.Vector3(-554.11, 17.31, 485.20),
        new THREE.Vector3(-552.50, 16.81, 458.17),
        new THREE.Vector3(-550.89, 16.27, 431.15),
        new THREE.Vector3(-549.28, 15.73, 404.12),
        new THREE.Vector3(-548.20, 15.24, 379.64),
        new THREE.Vector3(-547.13, 14.78, 355.15),
        new THREE.Vector3(-546.06, 14.37, 330.67),
        new THREE.Vector3(-544.98, 14.02, 306.19),
        new THREE.Vector3(-543.91, 13.74, 281.70),
        new THREE.Vector3(-542.83, 13.56, 257.22),
        new THREE.Vector3(-541.30, 13.50, 232.70),
        new THREE.Vector3(-539.77, 13.37, 208.19),
        new THREE.Vector3(-531.18, 13.14, 194.02),
        new THREE.Vector3(-517.76, 12.87, 189.43),
        new THREE.Vector3(-484.97, 12.02, 194.24),
        new THREE.Vector3(-460.57, 11.24, 198.52),
        new THREE.Vector3(-436.18, 10.38, 202.79),
        new THREE.Vector3(-411.78, 9.49, 207.06),
        new THREE.Vector3(-396.97, 8.97, 208.57),
        new THREE.Vector3(-364.64, 7.89, 208.88),
        new THREE.Vector3(-332.32, 7.01, 209.19),
        new THREE.Vector3(-313.29, 6.60, 204.66),
        new THREE.Vector3(-297.24, 6.32, 192.62),
        new THREE.Vector3(-291.06, 6.22, 180.36),
        new THREE.Vector3(-291.73, 6.18, 158.87),
        new THREE.Vector3(-299.96, 6.10, 142.11),
        new THREE.Vector3(-317.02, 5.94, 129.81),
        new THREE.Vector3(-351.82, 5.54, 127.18),
        new THREE.Vector3(-377.20, 5.18, 127.09),
        new THREE.Vector3(-402.59, 4.81, 127.01),
        new THREE.Vector3(-427.97, 4.44, 126.92),
        new THREE.Vector3(-453.36, 4.10, 126.83),
        new THREE.Vector3(-477.96, 3.84, 125.20),
        new THREE.Vector3(-498.59, 3.67, 114.19),
        new THREE.Vector3(-509.08, 3.61, 103.88),
        new THREE.Vector3(-516.42, 3.60, 92.48),
        new THREE.Vector3(-520.10, 3.58, 80.72),
        new THREE.Vector3(-522.73, 3.54, 68.83),
        new THREE.Vector3(-521.99, 3.49, 56.24),
        new THREE.Vector3(-516.68, 3.40, 40.72),
        new THREE.Vector3(-509.14, 3.30, 27.39),
        new THREE.Vector3(-498.28, 3.21, 16.08),
        new THREE.Vector3(-484.09, 3.11, 7.49),
        new THREE.Vector3(-468.99, 3.05, 2.84),
        new THREE.Vector3(-452.39, 3.00, 1.65),
        new THREE.Vector3(-425.77, 3.00, 1.56),
        new THREE.Vector3(-399.16, 3.00, 1.46),
        new THREE.Vector3(-372.55, 3.00, 1.36),
        new THREE.Vector3(-345.94, 3.00, 1.27),
        new THREE.Vector3(-319.33, 3.00, 1.17),
        new THREE.Vector3(-292.72, 3.00, 1.07),
        new THREE.Vector3(-266.11, 3.00, 0.97),
        new THREE.Vector3(-239.50, 3.00, 0.88),
        new THREE.Vector3(-212.89, 3.00, 0.78),
        new THREE.Vector3(-186.28, 3.00, 0.68),
        new THREE.Vector3(-159.67, 3.00, 0.58),
        new THREE.Vector3(-133.05, 3.00, 0.49),
        new THREE.Vector3(-106.44, 3.00, 0.39),
        new THREE.Vector3(-79.83, 3.00, 0.29),
        new THREE.Vector3(-53.22, 3.00, 0.19),
        new THREE.Vector3(-26.61, 3.00, 0.10),
      ];

    case 'zandvoort':
      // Real 2D F1 GP layout sourced from bacinger/f1-circuits (nl-1948.geojson),
      // 1:1 scale (~4.25 km, clockwise, 14 corners) starting on the Main Straight
      // with North Sea dune rollercoaster elevation & banked Tarzan / Hugenholtz / Luyendyk bowls.
      return [
        new THREE.Vector3(0.00, 2.00, 0.00),
        new THREE.Vector3(25.79, 2.00, 0.00),
        new THREE.Vector3(51.57, 2.00, 0.00),
        new THREE.Vector3(77.36, 2.00, 0.00),
        new THREE.Vector3(103.14, 2.00, 0.00),
        new THREE.Vector3(128.93, 2.00, 0.00),
        new THREE.Vector3(154.71, 2.00, 0.00),
        new THREE.Vector3(180.50, 2.00, 0.00),
        new THREE.Vector3(206.28, 2.00, 0.00),
        new THREE.Vector3(232.07, 2.00, 0.00),
        new THREE.Vector3(257.85, 2.00, 0.00),
        new THREE.Vector3(283.64, 2.00, 0.00),
        new THREE.Vector3(309.80, 2.00, 0.33),
        new THREE.Vector3(335.96, 2.00, 0.66),
        new THREE.Vector3(362.11, 2.00, 0.99),
        new THREE.Vector3(388.27, 2.00, 1.32),
        new THREE.Vector3(401.68, 1.98, 5.89),
        new THREE.Vector3(412.07, 1.96, 15.32),
        new THREE.Vector3(419.04, 1.94, 27.44),
        new THREE.Vector3(421.52, 1.92, 40.31),
        new THREE.Vector3(418.62, 1.89, 54.62),
        new THREE.Vector3(412.36, 1.86, 66.35),
        new THREE.Vector3(402.25, 1.84, 75.42),
        new THREE.Vector3(389.21, 1.82, 81.22),
        new THREE.Vector3(358.96, 1.80, 80.79),
        new THREE.Vector3(328.81, 1.86, 80.86),
        new THREE.Vector3(298.66, 2.02, 80.93),
        new THREE.Vector3(268.50, 2.26, 81.00),
        new THREE.Vector3(248.39, 2.43, 83.34),
        new THREE.Vector3(228.29, 2.61, 85.68),
        new THREE.Vector3(208.69, 2.79, 91.41),
        new THREE.Vector3(189.10, 2.95, 97.14),
        new THREE.Vector3(154.90, 3.15, 113.96),
        new THREE.Vector3(139.23, 3.19, 116.59),
        new THREE.Vector3(126.37, 3.21, 112.74),
        new THREE.Vector3(107.18, 3.48, 102.34),
        new THREE.Vector3(93.52, 4.00, 88.23),
        new THREE.Vector3(74.78, 4.95, 68.69),
        new THREE.Vector3(56.04, 5.99, 49.15),
        new THREE.Vector3(42.07, 6.57, 40.91),
        new THREE.Vector3(27.44, 7.02, 43.18),
        new THREE.Vector3(15.32, 7.33, 47.71),
        new THREE.Vector3(5.18, 7.54, 57.60),
        new THREE.Vector3(0.27, 7.60, 70.25),
        new THREE.Vector3(0.38, 7.66, 83.45),
        new THREE.Vector3(7.99, 7.86, 100.59),
        new THREE.Vector3(23.64, 8.31, 119.11),
        new THREE.Vector3(39.29, 8.93, 137.64),
        new THREE.Vector3(54.94, 9.67, 156.16),
        new THREE.Vector3(70.59, 10.47, 174.68),
        new THREE.Vector3(82.52, 11.20, 192.97),
        new THREE.Vector3(94.45, 11.91, 211.26),
        new THREE.Vector3(109.80, 12.95, 244.97),
        new THREE.Vector3(120.15, 13.58, 276.14),
        new THREE.Vector3(127.26, 13.80, 306.74),
        new THREE.Vector3(129.52, 13.90, 329.71),
        new THREE.Vector3(136.37, 14.39, 366.01),
        new THREE.Vector3(146.54, 15.04, 397.91),
        new THREE.Vector3(160.13, 15.55, 417.87),
        new THREE.Vector3(177.91, 16.13, 441.30),
        new THREE.Vector3(206.89, 16.67, 466.32),
        new THREE.Vector3(226.67, 16.80, 479.87),
        new THREE.Vector3(246.45, 16.69, 493.41),
        new THREE.Vector3(268.76, 16.20, 513.63),
        new THREE.Vector3(284.52, 15.55, 533.35),
        new THREE.Vector3(300.08, 14.49, 561.53),
        new THREE.Vector3(309.26, 13.56, 585.01),
        new THREE.Vector3(317.89, 12.56, 609.88),
        new THREE.Vector3(326.51, 11.58, 634.75),
        new THREE.Vector3(335.13, 10.69, 659.62),
        new THREE.Vector3(343.75, 9.96, 684.50),
        new THREE.Vector3(347.97, 9.46, 709.01),
        new THREE.Vector3(346.31, 9.22, 734.07),
        new THREE.Vector3(339.89, 9.19, 754.03),
        new THREE.Vector3(330.46, 9.13, 769.07),
        new THREE.Vector3(318.99, 9.01, 784.67),
        new THREE.Vector3(303.37, 8.85, 796.91),
        new THREE.Vector3(285.34, 8.64, 806.26),
        new THREE.Vector3(266.34, 8.41, 812.11),
        new THREE.Vector3(245.51, 8.14, 814.46),
        new THREE.Vector3(220.44, 7.79, 811.21),
        new THREE.Vector3(194.11, 7.41, 804.73),
        new THREE.Vector3(167.78, 7.03, 798.26),
        new THREE.Vector3(141.44, 6.69, 791.78),
        new THREE.Vector3(107.75, 6.33, 786.53),
        new THREE.Vector3(83.32, 6.14, 785.02),
        new THREE.Vector3(58.88, 6.03, 783.51),
        new THREE.Vector3(34.44, 6.00, 782.01),
        new THREE.Vector3(10.00, 6.03, 780.50),
        new THREE.Vector3(-1.36, 6.07, 767.28),
        new THREE.Vector3(-13.10, 6.15, 746.26),
        new THREE.Vector3(-20.88, 6.25, 724.70),
        new THREE.Vector3(-27.07, 6.39, 698.06),
        new THREE.Vector3(-29.05, 6.56, 668.57),
        new THREE.Vector3(-27.40, 6.74, 635.42),
        new THREE.Vector3(-19.42, 6.93, 599.94),
        new THREE.Vector3(-7.79, 7.05, 575.23),
        new THREE.Vector3(2.36, 7.10, 567.39),
        new THREE.Vector3(15.53, 7.14, 565.07),
        new THREE.Vector3(35.02, 7.18, 569.32),
        new THREE.Vector3(50.89, 7.20, 580.37),
        new THREE.Vector3(68.17, 7.23, 599.16),
        new THREE.Vector3(79.01, 7.31, 616.83),
        new THREE.Vector3(89.84, 7.43, 634.51),
        new THREE.Vector3(101.97, 7.59, 650.84),
        new THREE.Vector3(114.10, 7.77, 667.16),
        new THREE.Vector3(140.60, 8.14, 695.13),
        new THREE.Vector3(161.12, 8.37, 708.15),
        new THREE.Vector3(179.43, 8.54, 708.70),
        new THREE.Vector3(196.66, 8.69, 702.62),
        new THREE.Vector3(210.92, 8.82, 689.69),
        new THREE.Vector3(219.73, 8.94, 667.99),
        new THREE.Vector3(218.78, 8.98, 652.20),
        new THREE.Vector3(211.72, 8.99, 627.10),
        new THREE.Vector3(204.67, 8.89, 602.00),
        new THREE.Vector3(197.61, 8.70, 576.90),
        new THREE.Vector3(187.52, 8.42, 552.86),
        new THREE.Vector3(177.43, 8.09, 528.83),
        new THREE.Vector3(167.34, 7.70, 504.79),
        new THREE.Vector3(153.63, 7.25, 480.50),
        new THREE.Vector3(139.92, 6.77, 456.21),
        new THREE.Vector3(126.21, 6.30, 431.92),
        new THREE.Vector3(111.80, 5.90, 412.55),
        new THREE.Vector3(97.39, 5.52, 393.19),
        new THREE.Vector3(82.97, 5.18, 373.83),
        new THREE.Vector3(68.34, 4.90, 356.37),
        new THREE.Vector3(53.70, 4.68, 338.91),
        new THREE.Vector3(36.32, 4.50, 320.18),
        new THREE.Vector3(18.93, 4.41, 301.44),
        new THREE.Vector3(1.18, 4.39, 283.99),
        new THREE.Vector3(-16.56, 4.33, 266.54),
        new THREE.Vector3(-33.90, 4.25, 253.52),
        new THREE.Vector3(-51.24, 4.14, 240.51),
        new THREE.Vector3(-63.20, 4.07, 230.20),
        new THREE.Vector3(-65.40, 4.00, 218.80),
        new THREE.Vector3(-55.84, 3.92, 207.02),
        new THREE.Vector3(-42.66, 3.79, 190.94),
        new THREE.Vector3(-40.18, 3.71, 175.33),
        new THREE.Vector3(-46.20, 3.61, 159.14),
        new THREE.Vector3(-59.92, 3.53, 146.61),
        new THREE.Vector3(-74.50, 3.47, 142.96),
        new THREE.Vector3(-88.03, 3.44, 144.11),
        new THREE.Vector3(-110.73, 3.40, 158.05),
        new THREE.Vector3(-131.51, 3.39, 171.24),
        new THREE.Vector3(-152.30, 3.37, 184.42),
        new THREE.Vector3(-173.08, 3.34, 197.61),
        new THREE.Vector3(-193.86, 3.30, 210.79),
        new THREE.Vector3(-214.64, 3.24, 223.97),
        new THREE.Vector3(-235.42, 3.19, 237.16),
        new THREE.Vector3(-256.20, 3.13, 250.34),
        new THREE.Vector3(-276.98, 3.07, 263.53),
        new THREE.Vector3(-297.76, 3.01, 276.71),
        new THREE.Vector3(-310.92, 2.97, 283.08),
        new THREE.Vector3(-326.30, 2.94, 284.99),
        new THREE.Vector3(-340.49, 3.05, 283.69),
        new THREE.Vector3(-366.47, 3.35, 270.22),
        new THREE.Vector3(-376.59, 3.65, 255.96),
        new THREE.Vector3(-386.23, 3.92, 233.88),
        new THREE.Vector3(-395.87, 4.10, 211.79),
        new THREE.Vector3(-405.51, 4.20, 189.70),
        new THREE.Vector3(-410.46, 4.20, 175.79),
        new THREE.Vector3(-415.65, 4.10, 154.70),
        new THREE.Vector3(-417.56, 3.92, 131.43),
        new THREE.Vector3(-416.93, 3.68, 111.37),
        new THREE.Vector3(-408.72, 3.32, 81.60),
        new THREE.Vector3(-395.41, 2.95, 58.91),
        new THREE.Vector3(-382.93, 2.62, 42.01),
        new THREE.Vector3(-363.50, 2.30, 25.38),
        new THREE.Vector3(-344.77, 2.10, 14.86),
        new THREE.Vector3(-311.75, 2.00, 3.54),
        new THREE.Vector3(-286.32, 2.00, 0.16),
        new THREE.Vector3(-259.11, 2.00, 0.13),
        new THREE.Vector3(-231.90, 2.00, 0.09),
        new THREE.Vector3(-204.69, 2.00, 0.06),
        new THREE.Vector3(-177.48, 2.00, 0.02),
        new THREE.Vector3(-150.27, 2.00, -0.01),
        new THREE.Vector3(-123.06, 2.00, -0.05),
        new THREE.Vector3(-95.85, 2.00, -0.08),
        new THREE.Vector3(-68.64, 2.00, -0.12),
        new THREE.Vector3(-41.42, 2.00, -0.15),
        new THREE.Vector3(-14.21, 2.00, -0.19),
      ];

    case 'imola':
      // Real 2D F1 GP layout sourced from bacinger/f1-circuits (it-1953.geojson),
      // 1:1 scale (~4.902 km, counter-clockwise, 19 corners) starting on Traguardo Main Straight
      // with authentic Apennine elevation across Tamburello, Villeneuve, Tosa, Piratella, Acque Minerali, Variante Alta & Rivazza.
      return [
        new THREE.Vector3(0.00, 3.00, 0.00),
        new THREE.Vector3(16.33, 3.00, 0.00),
        new THREE.Vector3(32.67, 3.00, 0.00),
        new THREE.Vector3(58.17, 3.00, 5.41),
        new THREE.Vector3(83.66, 2.94, 10.82),
        new THREE.Vector3(109.16, 2.90, 16.23),
        new THREE.Vector3(134.65, 2.86, 21.64),
        new THREE.Vector3(160.15, 2.81, 27.05),
        new THREE.Vector3(185.65, 2.77, 32.46),
        new THREE.Vector3(211.14, 2.73, 37.87),
        new THREE.Vector3(236.64, 2.68, 43.28),
        new THREE.Vector3(260.90, 2.65, 45.75),
        new THREE.Vector3(285.15, 2.63, 48.22),
        new THREE.Vector3(309.41, 2.61, 50.69),
        new THREE.Vector3(330.60, 2.60, 50.84),
        new THREE.Vector3(351.80, 2.60, 50.99),
        new THREE.Vector3(378.37, 2.58, 48.52),
        new THREE.Vector3(404.95, 2.55, 46.05),
        new THREE.Vector3(431.52, 2.50, 43.58),
        new THREE.Vector3(458.10, 2.45, 41.11),
        new THREE.Vector3(484.67, 2.39, 38.64),
        new THREE.Vector3(511.24, 2.32, 36.17),
        new THREE.Vector3(537.82, 2.26, 33.70),
        new THREE.Vector3(564.39, 2.20, 31.23),
        new THREE.Vector3(590.48, 2.14, 24.97),
        new THREE.Vector3(616.57, 2.08, 18.71),
        new THREE.Vector3(642.67, 2.04, 12.45),
        new THREE.Vector3(668.76, 2.01, 6.19),
        new THREE.Vector3(681.72, 2.00, -2.42),
        new THREE.Vector3(687.90, 2.00, -10.11),
        new THREE.Vector3(689.71, 2.00, -17.23),
        new THREE.Vector3(693.48, 2.00, -33.85),
        new THREE.Vector3(697.24, 2.00, -50.48),
        new THREE.Vector3(702.86, 2.01, -61.06),
        new THREE.Vector3(715.82, 2.01, -70.11),
        new THREE.Vector3(739.80, 2.03, -82.39),
        new THREE.Vector3(763.78, 2.05, -94.67),
        new THREE.Vector3(787.76, 2.07, -106.95),
        new THREE.Vector3(811.74, 2.09, -119.24),
        new THREE.Vector3(826.02, 2.11, -135.29),
        new THREE.Vector3(836.27, 2.13, -160.89),
        new THREE.Vector3(846.51, 2.15, -186.48),
        new THREE.Vector3(856.76, 2.17, -212.08),
        new THREE.Vector3(867.00, 2.18, -237.68),
        new THREE.Vector3(877.25, 2.19, -263.27),
        new THREE.Vector3(887.50, 2.20, -288.87),
        new THREE.Vector3(897.74, 2.21, -314.47),
        new THREE.Vector3(907.99, 2.26, -340.07),
        new THREE.Vector3(918.24, 2.35, -365.66),
        new THREE.Vector3(928.48, 2.46, -391.26),
        new THREE.Vector3(938.73, 2.60, -416.86),
        new THREE.Vector3(948.97, 2.74, -442.45),
        new THREE.Vector3(959.22, 2.87, -468.05),
        new THREE.Vector3(969.47, 3.00, -493.65),
        new THREE.Vector3(979.71, 3.10, -519.25),
        new THREE.Vector3(981.51, 3.13, -529.48),
        new THREE.Vector3(981.23, 3.16, -541.92),
        new THREE.Vector3(975.68, 3.19, -561.76),
        new THREE.Vector3(970.14, 3.20, -581.59),
        new THREE.Vector3(964.60, 3.24, -601.43),
        new THREE.Vector3(964.57, 3.27, -610.88),
        new THREE.Vector3(969.86, 3.32, -622.45),
        new THREE.Vector3(975.81, 3.37, -630.37),
        new THREE.Vector3(996.15, 3.53, -647.85),
        new THREE.Vector3(1016.48, 3.73, -665.33),
        new THREE.Vector3(1036.82, 3.96, -682.81),
        new THREE.Vector3(1057.15, 4.20, -700.30),
        new THREE.Vector3(1077.49, 4.44, -717.78),
        new THREE.Vector3(1097.83, 4.66, -735.26),
        new THREE.Vector3(1118.16, 4.87, -752.75),
        new THREE.Vector3(1138.50, 5.03, -770.23),
        new THREE.Vector3(1158.83, 5.15, -787.71),
        new THREE.Vector3(1164.06, 5.17, -796.73),
        new THREE.Vector3(1165.93, 5.19, -807.41),
        new THREE.Vector3(1163.58, 5.20, -818.85),
        new THREE.Vector3(1156.76, 5.27, -832.49),
        new THREE.Vector3(1147.97, 5.42, -839.91),
        new THREE.Vector3(1138.00, 5.61, -842.87),
        new THREE.Vector3(1122.70, 5.98, -842.60),
        new THREE.Vector3(1095.81, 6.88, -839.01),
        new THREE.Vector3(1068.91, 8.01, -835.43),
        new THREE.Vector3(1042.01, 9.31, -831.85),
        new THREE.Vector3(1015.12, 10.70, -828.27),
        new THREE.Vector3(988.22, 12.09, -824.69),
        new THREE.Vector3(961.32, 13.41, -821.11),
        new THREE.Vector3(934.43, 14.59, -817.53),
        new THREE.Vector3(907.53, 15.55, -813.95),
        new THREE.Vector3(880.63, 16.21, -810.37),
        new THREE.Vector3(853.74, 16.49, -806.79),
        new THREE.Vector3(826.84, 16.65, -803.21),
        new THREE.Vector3(809.99, 16.94, -801.98),
        new THREE.Vector3(793.14, 17.36, -800.75),
        new THREE.Vector3(768.24, 18.17, -802.05),
        new THREE.Vector3(743.34, 19.16, -803.35),
        new THREE.Vector3(725.28, 19.96, -805.90),
        new THREE.Vector3(707.22, 20.81, -808.45),
        new THREE.Vector3(682.63, 21.98, -813.03),
        new THREE.Vector3(658.03, 23.13, -817.61),
        new THREE.Vector3(632.80, 24.20, -822.13),
        new THREE.Vector3(607.56, 25.10, -826.65),
        new THREE.Vector3(581.41, 25.80, -831.67),
        new THREE.Vector3(564.93, 26.07, -828.28),
        new THREE.Vector3(552.44, 26.18, -822.01),
        new THREE.Vector3(536.32, 26.07, -806.29),
        new THREE.Vector3(528.25, 25.66, -791.59),
        new THREE.Vector3(520.17, 25.02, -776.89),
        new THREE.Vector3(511.93, 23.88, -756.15),
        new THREE.Vector3(503.69, 22.53, -735.42),
        new THREE.Vector3(495.45, 21.06, -714.68),
        new THREE.Vector3(489.73, 19.25, -687.43),
        new THREE.Vector3(488.87, 18.32, -671.98),
        new THREE.Vector3(488.01, 17.51, -656.53),
        new THREE.Vector3(490.50, 16.81, -640.81),
        new THREE.Vector3(492.98, 16.31, -625.10),
        new THREE.Vector3(498.22, 16.00, -600.76),
        new THREE.Vector3(503.47, 15.77, -576.43),
        new THREE.Vector3(508.71, 15.18, -552.09),
        new THREE.Vector3(513.95, 14.33, -527.75),
        new THREE.Vector3(519.20, 13.33, -503.42),
        new THREE.Vector3(524.44, 12.26, -479.08),
        new THREE.Vector3(529.68, 11.24, -454.75),
        new THREE.Vector3(529.24, 10.84, -444.08),
        new THREE.Vector3(524.18, 10.39, -431.83),
        new THREE.Vector3(513.73, 9.85, -415.29),
        new THREE.Vector3(503.27, 9.50, -398.75),
        new THREE.Vector3(489.60, 9.44, -377.37),
        new THREE.Vector3(475.93, 10.02, -355.98),
        new THREE.Vector3(467.61, 10.37, -352.17),
        new THREE.Vector3(457.22, 10.86, -350.69),
        new THREE.Vector3(449.80, 11.29, -353.89),
        new THREE.Vector3(429.42, 12.65, -361.98),
        new THREE.Vector3(409.03, 14.22, -370.08),
        new THREE.Vector3(396.51, 15.18, -371.70),
        new THREE.Vector3(369.84, 17.23, -371.44),
        new THREE.Vector3(343.16, 19.19, -371.17),
        new THREE.Vector3(316.49, 20.88, -370.90),
        new THREE.Vector3(289.81, 22.13, -370.63),
        new THREE.Vector3(263.13, 22.76, -370.36),
        new THREE.Vector3(236.46, 22.87, -370.09),
        new THREE.Vector3(209.78, 23.20, -369.83),
        new THREE.Vector3(183.10, 23.75, -369.56),
        new THREE.Vector3(156.43, 24.47, -369.29),
        new THREE.Vector3(129.75, 25.29, -369.02),
        new THREE.Vector3(103.08, 26.17, -368.75),
        new THREE.Vector3(76.40, 27.04, -368.48),
        new THREE.Vector3(49.72, 27.85, -368.22),
        new THREE.Vector3(23.05, 28.55, -367.95),
        new THREE.Vector3(-3.63, 29.07, -367.68),
        new THREE.Vector3(-30.31, 29.36, -367.41),
        new THREE.Vector3(-35.79, 29.39, -371.28),
        new THREE.Vector3(-41.20, 29.39, -382.38),
        new THREE.Vector3(-45.31, 29.34, -392.22),
        new THREE.Vector3(-49.85, 29.29, -396.24),
        new THREE.Vector3(-58.85, 29.18, -396.43),
        new THREE.Vector3(-83.17, 28.69, -386.34),
        new THREE.Vector3(-107.48, 27.95, -376.25),
        new THREE.Vector3(-131.79, 27.02, -366.16),
        new THREE.Vector3(-156.10, 25.93, -356.07),
        new THREE.Vector3(-180.41, 24.72, -345.99),
        new THREE.Vector3(-204.72, 23.45, -335.90),
        new THREE.Vector3(-229.03, 22.15, -325.81),
        new THREE.Vector3(-250.50, 20.94, -313.73),
        new THREE.Vector3(-268.21, 19.92, -301.44),
        new THREE.Vector3(-285.91, 18.97, -289.16),
        new THREE.Vector3(-303.62, 18.09, -276.87),
        new THREE.Vector3(-321.32, 17.33, -264.58),
        new THREE.Vector3(-341.58, 16.54, -246.06),
        new THREE.Vector3(-361.83, 16.02, -227.54),
        new THREE.Vector3(-381.44, 15.80, -207.75),
        new THREE.Vector3(-401.05, 15.65, -187.95),
        new THREE.Vector3(-420.20, 15.18, -169.08),
        new THREE.Vector3(-439.35, 14.44, -150.21),
        new THREE.Vector3(-458.50, 13.49, -131.33),
        new THREE.Vector3(-477.65, 12.39, -112.46),
        new THREE.Vector3(-496.81, 11.18, -93.59),
        new THREE.Vector3(-516.20, 10.07, -79.74),
        new THREE.Vector3(-537.28, 8.98, -69.33),
        new THREE.Vector3(-562.38, 7.76, -58.11),
        new THREE.Vector3(-587.49, 6.65, -46.88),
        new THREE.Vector3(-612.60, 5.71, -35.66),
        new THREE.Vector3(-637.70, 5.00, -24.43),
        new THREE.Vector3(-662.81, 4.59, -13.21),
        new THREE.Vector3(-671.28, 4.51, -3.31),
        new THREE.Vector3(-673.56, 4.49, 10.61),
        new THREE.Vector3(-670.97, 4.42, 22.16),
        new THREE.Vector3(-661.42, 4.20, 42.13),
        new THREE.Vector3(-651.86, 3.91, 62.10),
        new THREE.Vector3(-642.31, 3.60, 82.07),
        new THREE.Vector3(-632.76, 3.34, 102.04),
        new THREE.Vector3(-623.89, 3.25, 109.57),
        new THREE.Vector3(-614.16, 3.21, 112.53),
        new THREE.Vector3(-600.53, 3.20, 113.04),
        new THREE.Vector3(-589.62, 3.20, 110.22),
        new THREE.Vector3(-565.52, 3.19, 100.99),
        new THREE.Vector3(-541.41, 3.18, 91.76),
        new THREE.Vector3(-517.30, 3.16, 82.53),
        new THREE.Vector3(-493.19, 3.14, 73.30),
        new THREE.Vector3(-469.08, 3.12, 64.07),
        new THREE.Vector3(-444.97, 3.10, 54.84),
        new THREE.Vector3(-420.86, 3.08, 45.61),
        new THREE.Vector3(-400.89, 3.06, 37.84),
        new THREE.Vector3(-380.91, 3.04, 30.06),
        new THREE.Vector3(-360.94, 3.03, 22.28),
        new THREE.Vector3(-344.63, 3.02, 16.34),
        new THREE.Vector3(-328.32, 3.01, 10.39),
        new THREE.Vector3(-314.11, 3.00, 7.12),
        new THREE.Vector3(-299.89, 3.00, 3.84),
        new THREE.Vector3(-280.70, 3.00, 0.00),
        new THREE.Vector3(-255.19, 3.00, 0.00),
        new THREE.Vector3(-229.67, 3.00, 0.00),
        new THREE.Vector3(-204.15, 3.00, 0.00),
        new THREE.Vector3(-178.63, 3.00, 0.00),
        new THREE.Vector3(-153.11, 3.00, 0.00),
        new THREE.Vector3(-127.59, 3.00, 0.00),
        new THREE.Vector3(-102.07, 3.00, 0.00),
        new THREE.Vector3(-76.56, 3.00, 0.00),
        new THREE.Vector3(-51.04, 3.00, 0.00),
        new THREE.Vector3(-25.52, 3.00, 0.00),
      ];

    case 'montreal':
      // Real 2D F1 GP layout sourced from bacinger/f1-circuits (ca-1978.geojson),
      // 1:1 scale (~4.361 km, clockwise, 14 turns) starting on Main Pit Straight
      // with authentic Île Notre-Dame elevation across Senna S, T3-7, Pont de la Concorde, L'Épingle, Droit du Casino & Wall of Champions.
      return [
        new THREE.Vector3(0.00, 2.00, 0.00),
        new THREE.Vector3(22.08, 2.00, 0.00),
        new THREE.Vector3(44.16, 2.00, 0.00),
        new THREE.Vector3(66.25, 2.00, 0.00),
        new THREE.Vector3(88.33, 2.00, 0.00),
        new THREE.Vector3(110.41, 2.00, 0.00),
        new THREE.Vector3(132.49, 2.00, -0.28),
        new THREE.Vector3(154.57, 2.00, -0.36),
        new THREE.Vector3(176.63, 2.00, 0.58),
        new THREE.Vector3(198.69, 2.00, 1.66),
        new THREE.Vector3(220.70, 1.98, 3.07),
        new THREE.Vector3(242.41, 1.96, 7.10),
        new THREE.Vector3(264.12, 1.93, 11.14),
        new THREE.Vector3(285.16, 1.90, 17.76),
        new THREE.Vector3(306.08, 1.86, 24.82),
        new THREE.Vector3(327.01, 1.82, 31.88),
        new THREE.Vector3(347.93, 1.78, 38.95),
        new THREE.Vector3(368.85, 1.74, 46.01),
        new THREE.Vector3(389.77, 1.70, 53.07),
        new THREE.Vector3(410.27, 1.66, 51.40),
        new THREE.Vector3(427.70, 1.63, 40.46),
        new THREE.Vector3(441.66, 1.60, 26.39),
        new THREE.Vector3(456.91, 1.57, 20.45),
        new THREE.Vector3(471.50, 1.56, 21.86),
        new THREE.Vector3(483.44, 1.55, 30.47),
        new THREE.Vector3(491.74, 1.55, 44.37),
        new THREE.Vector3(492.92, 1.57, 63.48),
        new THREE.Vector3(483.48, 1.59, 83.43),
        new THREE.Vector3(473.18, 1.63, 102.96),
        new THREE.Vector3(462.81, 1.67, 122.46),
        new THREE.Vector3(451.56, 1.72, 141.46),
        new THREE.Vector3(438.59, 1.77, 159.23),
        new THREE.Vector3(424.25, 1.83, 176.02),
        new THREE.Vector3(408.51, 1.89, 191.51),
        new THREE.Vector3(392.01, 1.95, 206.12),
        new THREE.Vector3(374.45, 2.02, 219.52),
        new THREE.Vector3(356.90, 2.08, 232.92),
        new THREE.Vector3(339.35, 2.14, 246.31),
        new THREE.Vector3(321.55, 2.20, 259.38),
        new THREE.Vector3(303.43, 2.25, 272.00),
        new THREE.Vector3(285.31, 2.29, 284.62),
        new THREE.Vector3(264.34, 2.33, 288.13),
        new THREE.Vector3(243.91, 2.37, 282.00),
        new THREE.Vector3(224.20, 2.39, 272.14),
        new THREE.Vector3(202.68, 2.40, 272.18),
        new THREE.Vector3(182.90, 2.40, 281.90),
        new THREE.Vector3(163.28, 2.41, 292.04),
        new THREE.Vector3(143.66, 2.43, 302.17),
        new THREE.Vector3(124.04, 2.45, 312.30),
        new THREE.Vector3(104.42, 2.48, 322.43),
        new THREE.Vector3(85.76, 2.52, 334.08),
        new THREE.Vector3(69.10, 2.56, 348.53),
        new THREE.Vector3(52.63, 2.61, 363.23),
        new THREE.Vector3(34.42, 2.66, 375.48),
        new THREE.Vector3(14.28, 2.72, 384.40),
        new THREE.Vector3(-7.51, 2.77, 388.02),
        new THREE.Vector3(-29.53, 2.83, 389.38),
        new THREE.Vector3(-51.53, 2.89, 388.06),
        new THREE.Vector3(-73.16, 2.95, 383.70),
        new THREE.Vector3(-94.74, 3.01, 379.01),
        new THREE.Vector3(-116.32, 3.07, 374.31),
        new THREE.Vector3(-137.90, 3.13, 369.62),
        new THREE.Vector3(-159.47, 3.18, 364.93),
        new THREE.Vector3(-181.05, 3.23, 360.24),
        new THREE.Vector3(-201.33, 3.28, 359.81),
        new THREE.Vector3(-217.71, 3.32, 368.13),
        new THREE.Vector3(-228.97, 3.36, 382.64),
        new THREE.Vector3(-233.81, 3.39, 401.86),
        new THREE.Vector3(-238.73, 3.42, 422.95),
        new THREE.Vector3(-252.44, 3.44, 439.97),
        new THREE.Vector3(-271.22, 3.45, 451.41),
        new THREE.Vector3(-292.32, 3.45, 457.45),
        new THREE.Vector3(-314.27, 3.45, 459.68),
        new THREE.Vector3(-336.34, 3.44, 460.29),
        new THREE.Vector3(-358.42, 3.43, 460.53),
        new THREE.Vector3(-380.28, 3.42, 458.09),
        new THREE.Vector3(-402.10, 3.40, 454.72),
        new THREE.Vector3(-423.99, 3.38, 451.85),
        new THREE.Vector3(-445.89, 3.36, 448.97),
        new THREE.Vector3(-467.78, 3.34, 446.10),
        new THREE.Vector3(-489.68, 3.32, 443.23),
        new THREE.Vector3(-511.40, 3.29, 439.42),
        new THREE.Vector3(-532.92, 3.26, 434.46),
        new THREE.Vector3(-554.44, 3.23, 429.49),
        new THREE.Vector3(-575.90, 3.20, 424.32),
        new THREE.Vector3(-597.35, 3.18, 419.06),
        new THREE.Vector3(-618.64, 3.15, 413.23),
        new THREE.Vector3(-639.80, 3.12, 406.92),
        new THREE.Vector3(-660.91, 3.09, 400.45),
        new THREE.Vector3(-681.70, 3.06, 393.00),
        new THREE.Vector3(-702.42, 3.03, 385.39),
        new THREE.Vector3(-722.94, 3.00, 377.21),
        new THREE.Vector3(-742.97, 2.98, 367.95),
        new THREE.Vector3(-762.81, 2.95, 358.26),
        new THREE.Vector3(-782.65, 2.93, 348.56),
        new THREE.Vector3(-802.49, 2.91, 338.87),
        new THREE.Vector3(-822.33, 2.89, 329.18),
        new THREE.Vector3(-842.17, 2.88, 319.49),
        new THREE.Vector3(-862.01, 2.87, 309.79),
        new THREE.Vector3(-879.82, 2.86, 297.93),
        new THREE.Vector3(-889.84, 2.85, 280.27),
        new THREE.Vector3(-889.50, 2.85, 258.79),
        new THREE.Vector3(-894.07, 2.85, 237.31),
        new THREE.Vector3(-906.60, 2.84, 219.30),
        new THREE.Vector3(-923.43, 2.83, 205.12),
        new THREE.Vector3(-942.38, 2.81, 193.90),
        new THREE.Vector3(-962.25, 2.79, 184.25),
        new THREE.Vector3(-982.11, 2.77, 174.60),
        new THREE.Vector3(-1001.97, 2.74, 164.95),
        new THREE.Vector3(-1021.83, 2.71, 155.30),
        new THREE.Vector3(-1041.69, 2.68, 145.65),
        new THREE.Vector3(-1061.55, 2.65, 136.00),
        new THREE.Vector3(-1081.47, 2.61, 126.47),
        new THREE.Vector3(-1101.90, 2.57, 118.09),
        new THREE.Vector3(-1122.33, 2.53, 109.70),
        new THREE.Vector3(-1142.76, 2.50, 101.32),
        new THREE.Vector3(-1163.30, 2.46, 93.26),
        new THREE.Vector3(-1184.42, 2.42, 86.81),
        new THREE.Vector3(-1205.54, 2.38, 80.36),
        new THREE.Vector3(-1226.78, 2.34, 74.35),
        new THREE.Vector3(-1248.18, 2.30, 68.90),
        new THREE.Vector3(-1269.58, 2.26, 64.32),
        new THREE.Vector3(-1291.17, 2.23, 60.59),
        new THREE.Vector3(-1313.07, 2.20, 58.70),
        new THREE.Vector3(-1335.13, 2.17, 58.80),
        new THREE.Vector3(-1357.21, 2.14, 59.27),
        new THREE.Vector3(-1379.29, 2.11, 59.66),
        new THREE.Vector3(-1401.37, 2.09, 59.96),
        new THREE.Vector3(-1423.45, 2.08, 60.15),
        new THREE.Vector3(-1445.53, 2.06, 60.23),
        new THREE.Vector3(-1465.40, 2.05, 60.22),
        new THREE.Vector3(-1481.50, 2.05, 53.54),
        new THREE.Vector3(-1488.17, 2.05, 37.44),
        new THREE.Vector3(-1481.50, 2.05, 21.35),
        new THREE.Vector3(-1465.40, 2.06, 14.67),
        new THREE.Vector3(-1452.79, 2.07, 13.52),
        new THREE.Vector3(-1430.83, 2.08, 16.16),
        new THREE.Vector3(-1408.90, 2.10, 19.08),
        new THREE.Vector3(-1386.96, 2.11, 22.11),
        new THREE.Vector3(-1364.99, 2.13, 23.77),
        new THREE.Vector3(-1343.25, 2.15, 20.77),
        new THREE.Vector3(-1321.83, 2.17, 16.17),
        new THREE.Vector3(-1300.41, 2.19, 11.61),
        new THREE.Vector3(-1279.00, 2.22, 7.08),
        new THREE.Vector3(-1257.43, 2.24, 3.31),
        new THREE.Vector3(-1235.62, 2.26, -0.19),
        new THREE.Vector3(-1213.82, 2.29, -3.68),
        new THREE.Vector3(-1192.02, 2.31, -7.18),
        new THREE.Vector3(-1170.21, 2.34, -10.67),
        new THREE.Vector3(-1148.41, 2.36, -14.16),
        new THREE.Vector3(-1126.61, 2.39, -17.66),
        new THREE.Vector3(-1104.80, 2.41, -21.15),
        new THREE.Vector3(-1083.00, 2.43, -24.64),
        new THREE.Vector3(-1061.19, 2.45, -28.14),
        new THREE.Vector3(-1039.39, 2.47, -31.63),
        new THREE.Vector3(-1017.59, 2.49, -35.12),
        new THREE.Vector3(-995.69, 2.51, -38.00),
        new THREE.Vector3(-973.72, 2.52, -39.67),
        new THREE.Vector3(-951.64, 2.53, -39.57),
        new THREE.Vector3(-929.56, 2.54, -39.47),
        new THREE.Vector3(-907.48, 2.55, -39.37),
        new THREE.Vector3(-885.39, 2.55, -39.27),
        new THREE.Vector3(-863.31, 2.55, -39.16),
        new THREE.Vector3(-841.23, 2.54, -39.06),
        new THREE.Vector3(-819.15, 2.53, -38.96),
        new THREE.Vector3(-797.07, 2.52, -38.86),
        new THREE.Vector3(-774.99, 2.50, -38.76),
        new THREE.Vector3(-752.90, 2.48, -38.65),
        new THREE.Vector3(-730.82, 2.45, -38.55),
        new THREE.Vector3(-708.74, 2.43, -38.45),
        new THREE.Vector3(-686.66, 2.40, -38.35),
        new THREE.Vector3(-664.58, 2.37, -38.25),
        new THREE.Vector3(-642.50, 2.34, -38.15),
        new THREE.Vector3(-620.41, 2.31, -38.04),
        new THREE.Vector3(-598.33, 2.28, -37.94),
        new THREE.Vector3(-576.25, 2.26, -37.84),
        new THREE.Vector3(-554.17, 2.23, -37.74),
        new THREE.Vector3(-532.09, 2.21, -37.64),
        new THREE.Vector3(-510.01, 2.19, -37.53),
        new THREE.Vector3(-487.92, 2.17, -37.43),
        new THREE.Vector3(-465.84, 2.16, -37.33),
        new THREE.Vector3(-443.76, 2.15, -37.23),
        new THREE.Vector3(-421.68, 2.15, -37.13),
        new THREE.Vector3(-399.60, 2.14, -37.02),
        new THREE.Vector3(-377.52, 2.12, -36.92),
        new THREE.Vector3(-355.43, 2.10, -36.82),
        new THREE.Vector3(-333.35, 2.07, -36.72),
        new THREE.Vector3(-311.27, 2.04, -36.61),
        new THREE.Vector3(-290.66, 2.02, -33.56),
        new THREE.Vector3(-273.82, 2.00, -23.03),
        new THREE.Vector3(-260.78, 2.00, -8.51),
        new THREE.Vector3(-242.90, 2.00, -0.12),
        new THREE.Vector3(-220.81, 2.00, -0.24),
        new THREE.Vector3(-198.73, 2.00, -0.35),
        new THREE.Vector3(-176.65, 2.00, 0.00),
        new THREE.Vector3(-154.57, 2.00, 0.00),
        new THREE.Vector3(-132.49, 2.00, 0.00),
        new THREE.Vector3(-110.41, 2.00, 0.00),
        new THREE.Vector3(-88.33, 2.00, 0.00),
        new THREE.Vector3(-66.24, 2.00, 0.00),
        new THREE.Vector3(-44.16, 2.00, 0.00),
        new THREE.Vector3(-22.08, 2.00, 0.00),
      ];

    case 'nurburgring':
      // Real 2D F1 GP-Strecke layout sourced from bacinger/f1-circuits (de-1927.geojson),
      // 1:1 scale (~5.148 km, clockwise, 15 turns) starting on Zielgerade (Pit Straight)
      // with authentic Eifel topography from 26m Zielgerade down to 2m Dunlop-Kehre valley & 28.4m NGK crest.
      return [
        new THREE.Vector3(0.00, 26.00, 0.00),
        new THREE.Vector3(24.20, 26.00, 0.00),
        new THREE.Vector3(48.40, 26.00, 0.00),
        new THREE.Vector3(72.60, 26.00, 0.00),
        new THREE.Vector3(96.81, 26.00, 0.00),
        new THREE.Vector3(121.01, 26.00, 0.00),
        new THREE.Vector3(145.21, 26.00, 0.00),
        new THREE.Vector3(169.42, 26.00, 0.00),
        new THREE.Vector3(193.62, 25.98, 0.00),
        new THREE.Vector3(217.83, 25.73, 0.00),
        new THREE.Vector3(241.91, 25.23, 0.00),
        new THREE.Vector3(265.92, 24.59, 0.00),
        new THREE.Vector3(289.89, 23.89, 0.13),
        new THREE.Vector3(313.77, 23.24, 4.12),
        new THREE.Vector3(337.61, 22.72, 8.29),
        new THREE.Vector3(355.52, 22.43, 22.78),
        new THREE.Vector3(357.12, 22.31, 45.91),
        new THREE.Vector3(339.47, 21.84, 60.69),
        new THREE.Vector3(317.35, 21.12, 70.37),
        new THREE.Vector3(294.46, 20.33, 78.22),
        new THREE.Vector3(271.33, 19.64, 85.36),
        new THREE.Vector3(248.68, 19.24, 93.87),
        new THREE.Vector3(230.98, 19.16, 109.66),
        new THREE.Vector3(221.49, 18.95, 131.50),
        new THREE.Vector3(220.64, 18.59, 155.40),
        new THREE.Vector3(229.06, 18.13, 177.69),
        new THREE.Vector3(245.40, 17.61, 195.09),
        new THREE.Vector3(264.64, 17.09, 209.76),
        new THREE.Vector3(284.23, 16.60, 223.97),
        new THREE.Vector3(304.67, 16.19, 236.90),
        new THREE.Vector3(325.88, 15.91, 248.56),
        new THREE.Vector3(348.04, 15.80, 258.23),
        new THREE.Vector3(371.56, 15.77, 263.29),
        new THREE.Vector3(393.91, 15.68, 256.77),
        new THREE.Vector3(408.66, 15.56, 238.58),
        new THREE.Vector3(407.43, 15.40, 215.70),
        new THREE.Vector3(393.57, 15.22, 196.52),
        new THREE.Vector3(376.31, 15.04, 179.56),
        new THREE.Vector3(365.48, 14.86, 158.39),
        new THREE.Vector3(372.39, 14.71, 136.59),
        new THREE.Vector3(389.41, 14.59, 119.73),
        new THREE.Vector3(408.06, 14.52, 104.31),
        new THREE.Vector3(426.86, 14.49, 89.06),
        new THREE.Vector3(446.28, 14.39, 74.62),
        new THREE.Vector3(465.90, 14.18, 60.44),
        new THREE.Vector3(485.53, 13.88, 46.28),
        new THREE.Vector3(505.26, 13.51, 32.25),
        new THREE.Vector3(525.06, 13.11, 18.33),
        new THREE.Vector3(544.96, 12.69, 4.55),
        new THREE.Vector3(565.48, 12.28, -8.28),
        new THREE.Vector3(586.72, 11.90, -19.87),
        new THREE.Vector3(608.21, 11.58, -31.02),
        new THREE.Vector3(629.72, 11.35, -42.13),
        new THREE.Vector3(651.12, 11.22, -53.43),
        new THREE.Vector3(672.39, 11.19, -64.98),
        new THREE.Vector3(693.63, 11.10, -76.60),
        new THREE.Vector3(714.93, 10.93, -88.10),
        new THREE.Vector3(735.77, 10.70, -100.39),
        new THREE.Vector3(753.34, 10.42, -116.69),
        new THREE.Vector3(764.30, 10.10, -137.85),
        new THREE.Vector3(767.69, 9.75, -161.53),
        new THREE.Vector3(763.20, 9.40, -184.99),
        new THREE.Vector3(755.20, 9.04, -207.84),
        new THREE.Vector3(746.67, 8.69, -230.49),
        new THREE.Vector3(738.84, 8.37, -253.38),
        new THREE.Vector3(737.95, 8.09, -277.01),
        new THREE.Vector3(749.45, 7.86, -297.08),
        new THREE.Vector3(770.32, 7.70, -307.44),
        new THREE.Vector3(793.86, 7.61, -306.04),
        new THREE.Vector3(817.21, 7.59, -299.69),
        new THREE.Vector3(840.48, 7.49, -293.00),
        new THREE.Vector3(863.83, 7.31, -286.63),
        new THREE.Vector3(887.22, 7.06, -280.41),
        new THREE.Vector3(910.67, 6.75, -274.40),
        new THREE.Vector3(934.32, 6.40, -269.24),
        new THREE.Vector3(958.13, 6.01, -264.92),
        new THREE.Vector3(982.03, 5.61, -261.09),
        new THREE.Vector3(1006.11, 5.20, -259.01),
        new THREE.Vector3(1030.30, 4.79, -258.11),
        new THREE.Vector3(1054.50, 4.41, -257.37),
        new THREE.Vector3(1078.70, 4.05, -257.12),
        new THREE.Vector3(1102.85, 3.74, -258.29),
        new THREE.Vector3(1126.92, 3.49, -260.85),
        new THREE.Vector3(1150.92, 3.31, -264.00),
        new THREE.Vector3(1174.82, 3.21, -267.83),
        new THREE.Vector3(1198.59, 3.19, -272.42),
        new THREE.Vector3(1222.13, 3.12, -277.99),
        new THREE.Vector3(1245.50, 3.00, -284.30),
        new THREE.Vector3(1268.87, 2.84, -290.61),
        new THREE.Vector3(1292.61, 2.66, -294.00),
        new THREE.Vector3(1314.82, 2.48, -287.57),
        new THREE.Vector3(1329.25, 2.30, -269.56),
        new THREE.Vector3(1330.68, 2.15, -246.49),
        new THREE.Vector3(1318.95, 2.05, -226.38),
        new THREE.Vector3(1298.24, 2.00, -216.02),
        new THREE.Vector3(1274.19, 2.04, -213.91),
        new THREE.Vector3(1249.99, 2.18, -213.60),
        new THREE.Vector3(1225.78, 2.41, -213.34),
        new THREE.Vector3(1201.58, 2.70, -213.08),
        new THREE.Vector3(1177.37, 3.03, -212.82),
        new THREE.Vector3(1153.17, 3.38, -212.56),
        new THREE.Vector3(1128.96, 3.74, -212.30),
        new THREE.Vector3(1104.76, 4.07, -212.04),
        new THREE.Vector3(1080.55, 4.37, -211.78),
        new THREE.Vector3(1056.34, 4.60, -211.52),
        new THREE.Vector3(1032.14, 4.75, -211.25),
        new THREE.Vector3(1008.06, 4.80, -209.59),
        new THREE.Vector3(984.92, 4.88, -203.26),
        new THREE.Vector3(964.08, 5.10, -191.22),
        new THREE.Vector3(946.39, 5.43, -174.88),
        new THREE.Vector3(932.35, 5.86, -155.28),
        new THREE.Vector3(920.87, 6.36, -133.97),
        new THREE.Vector3(908.26, 6.92, -113.45),
        new THREE.Vector3(892.09, 7.51, -95.50),
        new THREE.Vector3(873.36, 8.13, -80.31),
        new THREE.Vector3(852.54, 8.74, -67.98),
        new THREE.Vector3(831.15, 9.33, -56.66),
        new THREE.Vector3(809.75, 9.89, -45.35),
        new THREE.Vector3(788.35, 10.38, -34.03),
        new THREE.Vector3(766.95, 10.80, -22.71),
        new THREE.Vector3(745.56, 11.12, -11.39),
        new THREE.Vector3(724.16, 11.33, -0.08),
        new THREE.Vector3(702.76, 11.40, 11.24),
        new THREE.Vector3(681.36, 11.47, 22.56),
        new THREE.Vector3(659.96, 11.66, 33.88),
        new THREE.Vector3(638.57, 11.96, 45.21),
        new THREE.Vector3(617.18, 12.35, 56.54),
        new THREE.Vector3(595.79, 12.81, 67.88),
        new THREE.Vector3(574.41, 13.33, 79.23),
        new THREE.Vector3(553.14, 13.89, 90.78),
        new THREE.Vector3(532.63, 14.48, 103.52),
        new THREE.Vector3(516.30, 15.07, 120.60),
        new THREE.Vector3(511.99, 15.66, 143.88),
        new THREE.Vector3(519.11, 16.23, 167.00),
        new THREE.Vector3(528.08, 16.75, 189.48),
        new THREE.Vector3(537.04, 17.22, 211.96),
        new THREE.Vector3(546.01, 17.61, 234.45),
        new THREE.Vector3(554.98, 17.92, 256.93),
        new THREE.Vector3(563.20, 18.12, 279.60),
        new THREE.Vector3(564.65, 18.20, 303.51),
        new THREE.Vector3(555.78, 18.24, 325.87),
        new THREE.Vector3(539.75, 18.37, 343.72),
        new THREE.Vector3(517.89, 18.58, 353.90),
        new THREE.Vector3(494.06, 18.86, 358.14),
        new THREE.Vector3(470.02, 19.20, 360.94),
        new THREE.Vector3(445.94, 19.59, 363.49),
        new THREE.Vector3(421.87, 20.02, 366.04),
        new THREE.Vector3(397.80, 20.47, 368.59),
        new THREE.Vector3(373.73, 20.95, 371.15),
        new THREE.Vector3(349.66, 21.43, 373.70),
        new THREE.Vector3(325.58, 21.91, 376.25),
        new THREE.Vector3(301.52, 22.38, 378.86),
        new THREE.Vector3(277.46, 22.82, 381.49),
        new THREE.Vector3(253.39, 23.23, 384.12),
        new THREE.Vector3(229.33, 23.59, 386.75),
        new THREE.Vector3(205.27, 23.90, 389.39),
        new THREE.Vector3(181.20, 24.14, 392.02),
        new THREE.Vector3(157.14, 24.31, 394.65),
        new THREE.Vector3(133.02, 24.39, 392.79),
        new THREE.Vector3(109.50, 24.42, 387.15),
        new THREE.Vector3(87.45, 24.50, 377.22),
        new THREE.Vector3(66.10, 24.66, 365.82),
        new THREE.Vector3(44.80, 24.87, 354.32),
        new THREE.Vector3(23.58, 25.12, 342.66),
        new THREE.Vector3(2.53, 25.42, 330.72),
        new THREE.Vector3(-18.51, 25.74, 318.74),
        new THREE.Vector3(-39.54, 26.08, 306.76),
        new THREE.Vector3(-60.58, 26.43, 294.78),
        new THREE.Vector3(-81.61, 26.78, 282.81),
        new THREE.Vector3(-102.65, 27.11, 270.83),
        new THREE.Vector3(-123.68, 27.43, 258.85),
        new THREE.Vector3(-144.72, 27.72, 246.87),
        new THREE.Vector3(-165.76, 27.97, 234.89),
        new THREE.Vector3(-186.79, 28.17, 222.92),
        new THREE.Vector3(-207.83, 28.32, 210.94),
        new THREE.Vector3(-228.86, 28.39, 198.96),
        new THREE.Vector3(-249.90, 28.40, 186.98),
        new THREE.Vector3(-272.79, 28.37, 179.59),
        new THREE.Vector3(-293.38, 28.32, 190.92),
        new THREE.Vector3(-313.62, 28.26, 201.66),
        new THREE.Vector3(-336.73, 28.20, 194.47),
        new THREE.Vector3(-359.50, 28.15, 186.24),
        new THREE.Vector3(-382.08, 28.11, 177.60),
        new THREE.Vector3(-403.42, 28.10, 166.18),
        new THREE.Vector3(-424.42, 28.02, 154.13),
        new THREE.Vector3(-445.11, 27.82, 141.57),
        new THREE.Vector3(-465.80, 27.55, 129.01),
        new THREE.Vector3(-486.50, 27.28, 116.45),
        new THREE.Vector3(-507.14, 27.04, 103.81),
        new THREE.Vector3(-526.60, 26.91, 89.62),
        new THREE.Vector3(-538.34, 26.87, 68.72),
        new THREE.Vector3(-538.06, 26.73, 44.71),
        new THREE.Vector3(-526.95, 26.51, 23.39),
        new THREE.Vector3(-507.83, 26.29, 8.90),
        new THREE.Vector3(-484.02, 26.10, 4.69),
        new THREE.Vector3(-459.82, 26.00, 1.80),
        new THREE.Vector3(-435.62, 26.00, 0.00),
        new THREE.Vector3(-411.42, 26.00, 0.00),
        new THREE.Vector3(-387.22, 26.00, 0.00),
        new THREE.Vector3(-363.02, 26.00, 0.00),
        new THREE.Vector3(-338.82, 26.00, 0.00),
        new THREE.Vector3(-314.62, 26.00, 0.00),
        new THREE.Vector3(-290.42, 26.00, 0.00),
        new THREE.Vector3(-266.21, 26.00, 0.00),
        new THREE.Vector3(-242.01, 26.00, 0.00),
        new THREE.Vector3(-217.81, 26.00, 0.00),
        new THREE.Vector3(-193.61, 26.00, 0.00),
        new THREE.Vector3(-169.41, 26.00, 0.00),
        new THREE.Vector3(-145.21, 26.00, 0.00),
        new THREE.Vector3(-121.01, 26.00, 0.00),
        new THREE.Vector3(-96.81, 26.00, 0.00),
        new THREE.Vector3(-72.60, 26.00, 0.00),
        new THREE.Vector3(-48.40, 26.00, 0.00),
        new THREE.Vector3(-24.20, 26.00, 0.00),
      ];

    case 'monza':
    default:
      // Real 2D layout sourced from FIA/OpenStreetMap (it-1922.geojson — Autodromo Nazionale Monza),
      // 1:1 scale (~5.79 km) with Rettifilo along +X and faithful Parco di Monza 3D elevation (1.6m–11.2m).
      return [
        new THREE.Vector3(0.00, 2.00, 0.00),
        new THREE.Vector3(35.85, 2.00, -0.18),
        new THREE.Vector3(71.70, 2.00, -0.36),
        new THREE.Vector3(107.55, 2.00, -0.53),
        new THREE.Vector3(143.40, 2.00, -0.71),
        new THREE.Vector3(179.25, 2.00, -0.89),
        new THREE.Vector3(215.09, 2.00, -1.07),
        new THREE.Vector3(250.94, 2.00, -1.24),
        new THREE.Vector3(286.79, 2.00, -1.42),
        new THREE.Vector3(322.64, 2.00, -1.60),
        new THREE.Vector3(358.49, 2.00, -1.78),
        new THREE.Vector3(394.34, 2.00, -1.95),
        new THREE.Vector3(430.19, 2.00, -2.13),
        new THREE.Vector3(466.28, 2.00, -2.06),
        new THREE.Vector3(502.38, 2.00, -1.98),
        new THREE.Vector3(538.47, 2.00, -1.91),
        new THREE.Vector3(574.56, 2.00, -1.83),
        new THREE.Vector3(610.66, 2.00, -1.75),
        new THREE.Vector3(618.12, 2.00, -0.63),
        new THREE.Vector3(622.79, 2.00, 4.11),
        new THREE.Vector3(624.36, 2.00, 10.39),
        new THREE.Vector3(624.07, 2.00, 18.32),
        new THREE.Vector3(624.18, 2.00, 25.74),
        new THREE.Vector3(625.35, 2.00, 32.52),
        new THREE.Vector3(629.43, 2.00, 36.85),
        new THREE.Vector3(634.96, 2.00, 40.02),
        new THREE.Vector3(639.69, 2.00, 40.54),
        new THREE.Vector3(644.89, 2.00, 40.07),
        new THREE.Vector3(676.66, 2.02, 28.54),
        new THREE.Vector3(708.42, 2.07, 17.01),
        new THREE.Vector3(740.19, 2.14, 5.49),
        new THREE.Vector3(766.42, 2.21, -0.56),
        new THREE.Vector3(790.32, 2.29, -4.12),
        new THREE.Vector3(816.61, 2.38, -4.62),
        new THREE.Vector3(848.64, 2.52, -5.08),
        new THREE.Vector3(880.68, 2.67, -5.55),
        new THREE.Vector3(912.72, 2.84, -6.01),
        new THREE.Vector3(944.76, 3.02, -6.48),
        new THREE.Vector3(965.90, 3.15, -4.63),
        new THREE.Vector3(985.69, 3.27, -1.80),
        new THREE.Vector3(1007.12, 3.42, 3.23),
        new THREE.Vector3(1030.41, 3.58, 10.36),
        new THREE.Vector3(1053.28, 3.76, 18.93),
        new THREE.Vector3(1079.26, 3.97, 32.31),
        new THREE.Vector3(1100.97, 4.17, 46.55),
        new THREE.Vector3(1125.94, 4.42, 66.13),
        new THREE.Vector3(1148.42, 4.68, 87.73),
        new THREE.Vector3(1169.49, 4.95, 112.19),
        new THREE.Vector3(1188.18, 5.22, 138.75),
        new THREE.Vector3(1206.75, 5.53, 169.00),
        new THREE.Vector3(1220.58, 5.83, 199.75),
        new THREE.Vector3(1233.58, 6.16, 233.79),
        new THREE.Vector3(1244.01, 6.52, 272.67),
        new THREE.Vector3(1251.31, 6.88, 312.78),
        new THREE.Vector3(1256.85, 7.17, 344.04),
        new THREE.Vector3(1262.40, 7.45, 375.31),
        new THREE.Vector3(1267.94, 7.73, 406.57),
        new THREE.Vector3(1273.49, 8.01, 437.84),
        new THREE.Vector3(1279.03, 8.28, 469.10),
        new THREE.Vector3(1283.85, 8.55, 501.09),
        new THREE.Vector3(1288.67, 8.81, 533.07),
        new THREE.Vector3(1293.49, 9.07, 565.05),
        new THREE.Vector3(1298.32, 9.31, 597.04),
        new THREE.Vector3(1303.14, 9.55, 629.02),
        new THREE.Vector3(1307.96, 9.77, 661.00),
        new THREE.Vector3(1309.99, 9.85, 672.40),
        new THREE.Vector3(1313.74, 9.89, 678.09),
        new THREE.Vector3(1319.40, 9.94, 682.66),
        new THREE.Vector3(1342.44, 10.09, 687.00),
        new THREE.Vector3(1348.89, 10.13, 689.23),
        new THREE.Vector3(1353.51, 10.16, 693.43),
        new THREE.Vector3(1356.76, 10.21, 701.04),
        new THREE.Vector3(1363.88, 10.36, 726.76),
        new THREE.Vector3(1372.65, 10.52, 754.69),
        new THREE.Vector3(1389.36, 10.72, 793.94),
        new THREE.Vector3(1402.17, 10.84, 823.12),
        new THREE.Vector3(1414.97, 10.95, 852.29),
        new THREE.Vector3(1427.78, 11.05, 881.47),
        new THREE.Vector3(1440.59, 11.12, 910.65),
        new THREE.Vector3(1453.39, 11.17, 939.82),
        new THREE.Vector3(1466.20, 11.19, 969.00),
        new THREE.Vector3(1471.26, 11.20, 984.27),
        new THREE.Vector3(1472.59, 11.20, 999.01),
        new THREE.Vector3(1471.22, 11.18, 1013.46),
        new THREE.Vector3(1468.03, 11.16, 1023.92),
        new THREE.Vector3(1463.15, 11.14, 1034.14),
        new THREE.Vector3(1457.67, 11.10, 1043.86),
        new THREE.Vector3(1446.20, 11.04, 1056.48),
        new THREE.Vector3(1436.93, 10.99, 1063.81),
        new THREE.Vector3(1425.28, 10.93, 1069.48),
        new THREE.Vector3(1411.98, 10.86, 1073.02),
        new THREE.Vector3(1383.70, 10.70, 1078.19),
        new THREE.Vector3(1355.41, 10.52, 1083.35),
        new THREE.Vector3(1327.13, 10.33, 1088.51),
        new THREE.Vector3(1290.93, 10.08, 1095.49),
        new THREE.Vector3(1254.74, 9.85, 1102.47),
        new THREE.Vector3(1218.55, 9.66, 1109.46),
        new THREE.Vector3(1182.36, 9.50, 1116.44),
        new THREE.Vector3(1169.25, 9.46, 1117.15),
        new THREE.Vector3(1160.63, 9.44, 1115.58),
        new THREE.Vector3(1153.00, 9.43, 1112.60),
        new THREE.Vector3(1147.26, 9.41, 1107.09),
        new THREE.Vector3(1138.96, 9.40, 1096.73),
        new THREE.Vector3(1120.38, 9.39, 1068.65),
        new THREE.Vector3(1101.81, 9.35, 1040.58),
        new THREE.Vector3(1083.23, 9.28, 1012.50),
        new THREE.Vector3(1064.66, 9.18, 984.43),
        new THREE.Vector3(1043.88, 9.04, 954.04),
        new THREE.Vector3(1023.09, 8.88, 923.66),
        new THREE.Vector3(1002.31, 8.68, 893.27),
        new THREE.Vector3(983.18, 8.48, 864.87),
        new THREE.Vector3(964.05, 8.27, 836.48),
        new THREE.Vector3(944.72, 8.04, 809.04),
        new THREE.Vector3(918.87, 7.75, 778.51),
        new THREE.Vector3(898.93, 7.53, 756.68),
        new THREE.Vector3(879.40, 7.32, 738.10),
        new THREE.Vector3(854.60, 7.05, 713.93),
        new THREE.Vector3(829.79, 6.77, 689.76),
        new THREE.Vector3(804.99, 6.48, 665.60),
        new THREE.Vector3(780.18, 6.20, 641.43),
        new THREE.Vector3(755.51, 5.93, 618.67),
        new THREE.Vector3(730.84, 5.66, 595.91),
        new THREE.Vector3(706.17, 5.39, 573.15),
        new THREE.Vector3(680.86, 5.13, 549.03),
        new THREE.Vector3(655.55, 4.87, 524.91),
        new THREE.Vector3(630.24, 4.63, 500.79),
        new THREE.Vector3(604.93, 4.40, 476.66),
        new THREE.Vector3(579.61, 4.19, 452.54),
        new THREE.Vector3(554.30, 4.00, 428.42),
        new THREE.Vector3(531.41, 3.85, 406.64),
        new THREE.Vector3(508.52, 3.71, 384.86),
        new THREE.Vector3(485.64, 3.60, 363.08),
        new THREE.Vector3(462.75, 3.51, 341.31),
        new THREE.Vector3(448.53, 3.47, 329.60),
        new THREE.Vector3(439.77, 3.45, 325.31),
        new THREE.Vector3(431.38, 3.44, 325.12),
        new THREE.Vector3(421.42, 3.43, 326.02),
        new THREE.Vector3(399.80, 3.41, 331.26),
        new THREE.Vector3(387.93, 3.40, 333.27),
        new THREE.Vector3(370.67, 3.40, 334.83),
        new THREE.Vector3(361.13, 3.40, 334.28),
        new THREE.Vector3(348.84, 3.40, 331.64),
        new THREE.Vector3(334.29, 3.39, 327.39),
        new THREE.Vector3(319.29, 3.39, 319.51),
        new THREE.Vector3(303.56, 3.38, 308.42),
        new THREE.Vector3(290.33, 3.36, 295.29),
        new THREE.Vector3(280.44, 3.35, 284.60),
        new THREE.Vector3(273.03, 3.35, 279.25),
        new THREE.Vector3(263.32, 3.34, 275.51),
        new THREE.Vector3(245.68, 3.32, 272.88),
        new THREE.Vector3(219.12, 3.29, 272.04),
        new THREE.Vector3(192.56, 3.26, 271.20),
        new THREE.Vector3(166.00, 3.23, 270.37),
        new THREE.Vector3(137.70, 3.19, 269.53),
        new THREE.Vector3(109.39, 3.14, 268.69),
        new THREE.Vector3(81.08, 3.09, 267.86),
        new THREE.Vector3(44.88, 3.03, 267.38),
        new THREE.Vector3(8.67, 2.96, 266.90),
        new THREE.Vector3(-27.54, 2.89, 266.42),
        new THREE.Vector3(-63.75, 2.82, 265.94),
        new THREE.Vector3(-99.95, 2.74, 265.46),
        new THREE.Vector3(-136.16, 2.66, 264.98),
        new THREE.Vector3(-172.37, 2.58, 264.50),
        new THREE.Vector3(-208.58, 2.50, 264.02),
        new THREE.Vector3(-244.78, 2.42, 263.54),
        new THREE.Vector3(-280.99, 2.34, 263.06),
        new THREE.Vector3(-317.20, 2.26, 262.58),
        new THREE.Vector3(-353.40, 2.18, 262.10),
        new THREE.Vector3(-389.61, 2.11, 261.62),
        new THREE.Vector3(-425.82, 2.04, 261.14),
        new THREE.Vector3(-462.03, 1.97, 260.66),
        new THREE.Vector3(-498.23, 1.91, 260.17),
        new THREE.Vector3(-534.44, 1.85, 259.69),
        new THREE.Vector3(-570.65, 1.79, 259.21),
        new THREE.Vector3(-606.86, 1.74, 258.73),
        new THREE.Vector3(-643.06, 1.70, 258.25),
        new THREE.Vector3(-679.27, 1.66, 257.77),
        new THREE.Vector3(-706.68, 1.64, 256.96),
        new THREE.Vector3(-719.59, 1.63, 254.92),
        new THREE.Vector3(-733.12, 1.62, 249.65),
        new THREE.Vector3(-744.43, 1.62, 241.83),
        new THREE.Vector3(-754.74, 1.61, 232.58),
        new THREE.Vector3(-765.32, 1.60, 219.22),
        new THREE.Vector3(-772.49, 1.60, 204.14),
        new THREE.Vector3(-777.31, 1.60, 186.50),
        new THREE.Vector3(-777.58, 1.60, 171.19),
        new THREE.Vector3(-775.76, 1.61, 156.71),
        new THREE.Vector3(-770.95, 1.63, 139.61),
        new THREE.Vector3(-765.09, 1.65, 122.88),
        new THREE.Vector3(-757.87, 1.67, 110.18),
        new THREE.Vector3(-748.20, 1.70, 94.91),
        new THREE.Vector3(-732.38, 1.75, 77.29),
        new THREE.Vector3(-717.77, 1.79, 64.86),
        new THREE.Vector3(-701.93, 1.83, 53.73),
        new THREE.Vector3(-682.87, 1.87, 43.64),
        new THREE.Vector3(-661.65, 1.91, 33.90),
        new THREE.Vector3(-639.72, 1.95, 25.89),
        new THREE.Vector3(-620.71, 1.98, 21.36),
        new THREE.Vector3(-591.78, 2.00, 15.54),
        new THREE.Vector3(-562.60, 2.00, 12.44),
        new THREE.Vector3(-534.97, 2.00, 9.48),
        new THREE.Vector3(-507.64, 2.00, 6.31),
        new THREE.Vector3(-480.31, 2.00, 3.13),
        new THREE.Vector3(-456.34, 2.00, 0.50),
        new THREE.Vector3(-432.36, 2.00, -2.13),
        new THREE.Vector3(-406.25, 2.00, -4.02),
        new THREE.Vector3(-380.14, 2.00, -5.91),
        new THREE.Vector3(-345.73, 2.00, -6.00),
        new THREE.Vector3(-311.31, 2.00, -6.09),
        new THREE.Vector3(-274.97, 2.00, -5.59),
        new THREE.Vector3(-238.62, 2.00, -5.09),
        new THREE.Vector3(-202.27, 2.00, -4.59),
        new THREE.Vector3(-165.92, 2.00, -4.09),
        new THREE.Vector3(-129.58, 2.00, -3.59),
        new THREE.Vector3(-93.23, 2.00, -3.09),
        new THREE.Vector3(-62.15, 2.00, -2.06),
        new THREE.Vector3(-31.08, 2.00, -1.03),
      ];
  }
  };
  const raw = getRawPoints();
  return REAL_LAYOUT_TRACKS.has(trackId) ? raw : smoothTightTrackPoints(raw);
}

export interface BuildTrackOptions {
  eraYear?: string;
  weatherOverride?: TrackTheme['weather'];
  eraHeadline?: string;
  graphicsDetail?: Partial<TrackGraphicsDetailOptions>;
  playerLivery?: TeamLiveryDef;
}

export function buildTrack(themeId: string, eraOptions?: BuildTrackOptions): TrackData {
  const gd: TrackGraphicsDetailOptions = {
    textureQuality: eraOptions?.graphicsDetail?.textureQuality ?? 'high',
    sceneryDetail: eraOptions?.graphicsDetail?.sceneryDetail ?? 'high',
    anisotropy: eraOptions?.graphicsDetail?.anisotropy ?? 8,
    asphaltTexSize: eraOptions?.graphicsDetail?.asphaltTexSize ?? 1024,
    propTexSize: eraOptions?.graphicsDetail?.propTexSize ?? 512,
    useNormalMap: eraOptions?.graphicsDetail?.useNormalMap ?? true,
    useWetClearcoat: eraOptions?.graphicsDetail?.useWetClearcoat ?? true,
    enableTreeShadows: eraOptions?.graphicsDetail?.enableTreeShadows ?? true,
    enableDetailProps: eraOptions?.graphicsDetail?.enableDetailProps ?? true,
    sceneryDensityRatio: eraOptions?.graphicsDetail?.sceneryDensityRatio ?? 1.0,
    lodDistanceScale: eraOptions?.graphicsDetail?.lodDistanceScale ?? 1.0,
    animateCrowd: eraOptions?.graphicsDetail?.animateCrowd ?? true,
    maxAnimatedCrew: eraOptions?.graphicsDetail?.maxAnimatedCrew ?? 12,
    advertisingLevel: eraOptions?.graphicsDetail?.advertisingLevel ?? 'high',
    advertisingDensityRatio: eraOptions?.graphicsDetail?.advertisingDensityRatio ?? 0.6,
    advertisingMobilePitOnly: eraOptions?.graphicsDetail?.advertisingMobilePitOnly ?? false,
  };
  const baseTheme = TRACK_THEMES[themeId] || TRACK_THEMES.interlagos;
  const resolvedWeather = eraOptions?.weatherOverride || baseTheme.weather;
  const theme: TrackTheme = {
    ...baseTheme,
    weather: resolvedWeather,
    gripMultiplier: getEffectiveTrackGrip(baseTheme, resolvedWeather),
  };
  const controlPoints = getTrackControlPoints(theme.id);
  const curve = new THREE.CatmullRomCurve3(controlPoints, true, 'centripetal');
  const trackLength = curve.getLength();

  const samples = REAL_LAYOUT_TRACKS.has(theme.id)
    ? Math.max(360, Math.round(trackLength / 5.2))
    : 360;
  const samplePoints: THREE.Vector3[] = [];
  const sampleTangents: THREE.Vector3[] = [];
  const sampleNormals: THREE.Vector3[] = [];
  const sampleBinormals: THREE.Vector3[] = [];
  const sampleBankings: number[] = [];

  const parsedEraMatch = eraOptions?.eraYear?.match(/\d{4}/);
  const parsedEraYear = parsedEraMatch ? Number(parsedEraMatch[0]) : null;
  const isHistoricEra = Boolean(parsedEraYear && parsedEraYear <= 1994);
  const isClassic80s =
    eraOptions?.eraYear === '1984' ||
    eraOptions?.eraYear === '1985' ||
    eraOptions?.eraYear === '1988';
  const roadWidth = isClassic80s
    ? Math.max(15, theme.roadWidth - 1.2)
    : theme.roadWidth;
  const halfW = roadWidth * 0.5;
  const curbW = isClassic80s ? 1.45 : 1.7;
  const wallH = theme.id === 'monaco' ? (isClassic80s ? 1.4 : 1.6) : 1.2;
  const pitConfig = getPitCorridorConfig(theme.id);

  const worldUp = new THREE.Vector3(0, 1, 0);
  const span = Math.max(5, Math.round(samples * 0.011));

  // Pass 1: Compute points, tangents, and raw inward curvature vectors
  const rawTangents: THREE.Vector3[] = [];
  for (let i = 0; i < samples; i++) {
    const t = i / samples;
    samplePoints.push(curve.getPointAt(t));
    rawTangents.push(curve.getTangentAt(t).normalize());
  }

  let curvVecs: THREE.Vector3[] = [];
  for (let i = 0; i < samples; i++) {
    const prevTan = rawTangents[(i - span + samples) % samples];
    const nextTan = rawTangents[(i + span) % samples];
    const curv = nextTan.clone().sub(prevTan);
    curv.y = 0;
    curvVecs.push(curv);
  }

  // Smooth curvature vectors across 2 passes
  for (let pass = 0; pass < 2; pass++) {
    const smoothed: THREE.Vector3[] = [];
    for (let i = 0; i < samples; i++) {
      const a = curvVecs[(i - 2 + samples) % samples];
      const b = curvVecs[(i - 1 + samples) % samples];
      const c = curvVecs[i];
      const d = curvVecs[(i + 1) % samples];
      const e = curvVecs[(i + 2) % samples];
      smoothed.push(
        new THREE.Vector3()
          .addScaledVector(a, 0.12)
          .addScaledVector(b, 0.22)
          .addScaledVector(c, 0.32)
          .addScaledVector(d, 0.22)
          .addScaledVector(e, 0.12)
      );
    }
    curvVecs = smoothed;
  }

  // Pass 2: Orthonormal track frames with inward banking
  const maxBankSlope = Math.tan(0.32);
  for (let i = 0; i < samples; i++) {
    const tangent = rawTangents[i];
    const curv = curvVecs[i];
    const tiltVec = curv.clone().multiplyScalar(theme.bankingFactor * 2.6);
    if (tiltVec.length() > maxBankSlope) {
      tiltVec.setLength(maxBankSlope);
    }

    const tiltedUp = worldUp.clone().add(tiltVec).normalize();
    let right = new THREE.Vector3().crossVectors(tangent, tiltedUp);
    if (right.lengthSq() < 0.0001) {
      right = new THREE.Vector3(1, 0, 0);
    } else {
      right.normalize();
    }
    const normal = new THREE.Vector3().crossVectors(right, tangent).normalize();
    const bankingAngle = Math.asin(THREE.MathUtils.clamp(right.y, -1, 1));

    sampleBankings.push(bankingAngle);
    sampleTangents.push(tangent);
    sampleNormals.push(normal);
    sampleBinormals.push(right);
  }

  // Pass 3: Compute Ideal Racing Speed Profile (m/s) at every track sample
  // Higher curvature => tighter corner => lower ideal cornering speed
  const rawTargetSpeeds: number[] = [];
  const baseStraightSpeed = 90; // ~330 km/h engine units
  const gripFactor = Math.sqrt(Math.max(0.7, theme.gripMultiplier));
  for (let i = 0; i < samples; i++) {
    const k = curvVecs[i].length(); // roughly 0.0 (straight) to ~0.75 (hairpin)
    const idealCornerSpeed =
      k < 0.045
        ? baseStraightSpeed
        : Math.max(25, Math.min(baseStraightSpeed, (26.5 / (k + 0.22)) * gripFactor));
    rawTargetSpeeds.push(idealCornerSpeed);
  }

  // Backward braking pass so targetSpeeds naturally ramp down ahead of corners (~28 m/s² braking)
  const targetSpeeds = [...rawTargetSpeeds];
  const stepDist = trackLength / samples;
  const maxBrakeDecel = 31.0 * gripFactor;
  for (let pass = 0; pass < 3; pass++) {
    for (let i = samples - 1; i >= 0; i--) {
      const nextIdx = (i + 1) % samples;
      const nextV = targetSpeeds[nextIdx];
      const reachableV = Math.sqrt(nextV * nextV + 2 * maxBrakeDecel * stepDist);
      if (targetSpeeds[i] > reachableV) {
        targetSpeeds[i] = reachableV;
      }
    }
  }

  // Pass 4: Per-sample grass/runoff zone widths outside curbs (physical barriers stay 100% synced with physicsEngine.ts)
  const sampleHalfWidthLeft: number[] = new Array(samples).fill(halfW);
  const sampleHalfWidthRight: number[] = new Array(samples).fill(halfW);

  const sampleRunoffLeft: number[] = new Array(samples).fill(0);
  const sampleRunoffRight: number[] = new Array(samples).fill(0);
  for (let i = 0; i < samples; i++) {
    const t = i / samples;
    const curvMag = curvVecs[i].length();
    const curvDotRight = curvVecs[i].dot(sampleBinormals[i]);
    const outerBias = THREE.MathUtils.clamp(curvMag / 0.28, 0, 1);

    let baseL: number;
    let baseR: number;
    if (theme.id === 'monaco') {
      const inTunnel = t >= 0.505 && t <= 0.590;
      baseL = inTunnel ? 0.65 : 1.15 + (curvDotRight > 0.04 ? 0.35 * outerBias : 0);
      baseR = inTunnel ? 0.65 : 1.15 + (curvDotRight < -0.04 ? 0.35 * outerBias : 0);
    } else if (theme.id === 'marina_bay') {
      baseL = 1.45 + (curvDotRight > 0.04 ? 0.85 * outerBias : 0);
      baseR = 1.45 + (curvDotRight < -0.04 ? 0.85 * outerBias : 0);
    } else {
      const straightRunoff = 6.2;
      const cornerExtra = 4.8 * outerBias;
      baseL = straightRunoff + (curvDotRight > 0.025 ? cornerExtra : 0);
      baseR = straightRunoff + (curvDotRight < -0.025 ? cornerExtra : 0);
    }
    // Express runoff relative to physics halfW so visual barrier == physics barrier (halfW + curbW + sampleRunoff)
    const desiredBarrierL = sampleHalfWidthLeft[i] + curbW + baseL;
    const desiredBarrierR = sampleHalfWidthRight[i] + curbW + baseR;
    sampleRunoffLeft[i] = Math.max(0.45, desiredBarrierL - (halfW + curbW));
    sampleRunoffRight[i] = Math.max(0.45, desiredBarrierR - (halfW + curbW));
  }

  for (let pass = 0; pass < 5; pass++) {
    const nextL = [...sampleRunoffLeft];
    const nextR = [...sampleRunoffRight];
    for (let i = 0; i < samples; i++) {
      const p = (i - 1 + samples) % samples;
      const n = (i + 1) % samples;
      nextL[i] = sampleRunoffLeft[p] * 0.25 + sampleRunoffLeft[i] * 0.5 + sampleRunoffLeft[n] * 0.25;
      nextR[i] = sampleRunoffRight[p] * 0.25 + sampleRunoffRight[i] * 0.5 + sampleRunoffRight[n] * 0.25;
    }
    for (let i = 0; i < samples; i++) {
      sampleRunoffLeft[i] = nextL[i];
      sampleRunoffRight[i] = nextR[i];
    }
  }

  // Smoothly taper left runoff to 0 before pit entry & back up after pit exit so guardrails seal seamlessly with pit wall
  const pitEntryBlendStart = Math.max(0.55, pitConfig.entryOpenStart - 0.045);
  const pitExitBlendSpan = 0.042;
  for (let i = 0; i < samples; i++) {
    const t = i / samples;
    let pitMask = 1;
    const afterExit =
      t >= pitConfig.exitOpenEnd ? t - pitConfig.exitOpenEnd : t + 1 - pitConfig.exitOpenEnd;
    if (t >= pitConfig.entryOpenStart && t <= pitConfig.exitOpenEnd) {
      pitMask = 0;
    } else if (t > pitEntryBlendStart && t < pitConfig.entryOpenStart) {
      const u = (t - pitEntryBlendStart) / Math.max(0.005, pitConfig.entryOpenStart - pitEntryBlendStart);
      pitMask = 1 - u * u * (3 - 2 * u);
    } else if (afterExit > 0 && afterExit < pitExitBlendSpan) {
      const u = afterExit / pitExitBlendSpan;
      pitMask = u * u * (3 - 2 * u);
    }
    sampleRunoffLeft[i] *= pitMask;
  }

  // Detect elevated overpass bridge spans (e.g. Suzuka Figure-8 Crossover) so embankment skirts do not block the underpass
  const minIdxGap = Math.max(10, Math.round(samples * 0.03));
  const rawBridgeDeck: boolean[] = new Array(samples).fill(false);
  const crossingUnderY: number[] = new Array(samples).fill(0);
  const bridgeCenterPairs: { upperIdx: number; lowerIdx: number; distXZ: number }[] = [];
  for (let i = 0; i < samples; i++) {
    const p = samplePoints[i];
    let bestJ = -1;
    let bestDist = Infinity;
    for (let j = 0; j < samples; j++) {
      const dIdx = Math.min(Math.abs(i - j), samples - Math.abs(i - j));
      if (dIdx < minIdxGap) continue;
      const d = Math.hypot(samplePoints[j].x - p.x, samplePoints[j].z - p.z);
      if (d < 30 && p.y - samplePoints[j].y >= 4.5 && d < bestDist) {
        bestDist = d;
        bestJ = j;
      }
    }
    if (bestJ >= 0) {
      rawBridgeDeck[i] = true;
      crossingUnderY[i] = samplePoints[bestJ].y;
      bridgeCenterPairs.push({ upperIdx: i, lowerIdx: bestJ, distXZ: bestDist });
    }
  }
  const bridgePad = Math.max(8, Math.round(28 / stepDist));
  const isBridgeDeck: boolean[] = new Array(samples).fill(false);
  for (let i = 0; i < samples; i++) {
    if (!rawBridgeDeck[i]) continue;
    for (let k = -bridgePad; k <= bridgePad; k++) {
      isBridgeDeck[(i + k + samples) % samples] = true;
    }
    sampleRunoffLeft[i] = Math.min(sampleRunoffLeft[i], 0.55);
    sampleRunoffRight[i] = Math.min(sampleRunoffRight[i], 0.55);
  }
  for (let i = 0; i < samples; i++) {
    if (isBridgeDeck[i]) {
      sampleRunoffLeft[i] = Math.min(sampleRunoffLeft[i], 0.55);
      sampleRunoffRight[i] = Math.min(sampleRunoffRight[i], 0.55);
    }
  }

  // Self-overlap & curvature safety clamp so opposite hairpins/parallel straights & inside corners never fold or collide barriers
  const sampleCurbWidthLeft: number[] = new Array(samples).fill(curbW);
  const sampleCurbWidthRight: number[] = new Array(samples).fill(curbW);
  const sameLevelMinClearLeft: number[] = new Array(samples).fill(9.5);
  const sameLevelMinClearRight: number[] = new Array(samples).fill(9.5);
  for (let i = 0; i < samples; i++) {
    const p = samplePoints[i];
    const r = sampleBinormals[i];
    let minOppL = Infinity;
    let minOppR = Infinity;
    for (let j = 0; j < samples; j++) {
      const dIdx = Math.min(Math.abs(i - j), samples - Math.abs(i - j));
      if (dIdx < minIdxGap) continue;
      // Ignore vertically separated overpass/underpass crossings when computing horizontal corridor clearance
      if (Math.abs(samplePoints[j].y - p.y) >= 4.5) continue;
      const dx = samplePoints[j].x - p.x;
      const dz = samplePoints[j].z - p.z;
      const dist = Math.hypot(dx, dz);
      const proj = dx * r.x + dz * r.z;
      if (proj < 0 && dist < minOppL) minOppL = dist;
      if (proj > 0 && dist < minOppR) minOppR = dist;
    }
    const maxSafeL = Math.max(0.45, minOppL * 0.44 - halfW - curbW - 2.2);
    const maxSafeR = Math.max(0.45, minOppR * 0.44 - halfW - curbW - 2.2);
    sampleRunoffLeft[i] = Math.min(sampleRunoffLeft[i], maxSafeL);
    sampleRunoffRight[i] = Math.min(sampleRunoffRight[i], maxSafeR);
    sameLevelMinClearLeft[i] = Math.min(9.5, Math.max(1.5, minOppL * 0.45 - (halfW + curbW + sampleRunoffLeft[i]) - 1.5));
    sameLevelMinClearRight[i] = Math.min(9.5, Math.max(1.5, minOppR * 0.45 - (halfW + curbW + sampleRunoffRight[i]) - 1.5));

    // Clamp inside-corner runoff strictly within local curvature radius so inner verge/barrier never folds
    const pPrev = samplePoints[(i - 2 + samples) % samples];
    const pNext = samplePoints[(i + 2) % samples];
    const area2 = Math.abs(
      (p.x - pPrev.x) * (pNext.z - pPrev.z) - (pNext.x - pPrev.x) * (p.z - pPrev.z)
    );
    if (area2 > 1e-3) {
      const ab = Math.hypot(p.x - pPrev.x, p.z - pPrev.z);
      const bc = Math.hypot(pNext.x - p.x, pNext.z - p.z);
      const ca = Math.hypot(pPrev.x - pNext.x, pPrev.z - pNext.z);
      const localR = (ab * bc * ca) / (2 * area2);
      const curvSign = curvVecs[i].dot(r);
      if (curvSign < -0.015) {
        const maxInnerCurb = Math.max(0.55, localR - halfW - 0.55);
        sampleCurbWidthLeft[i] = Math.min(sampleCurbWidthLeft[i], maxInnerCurb);
        const maxInnerRunoff = Math.max(
          -(curbW - sampleCurbWidthLeft[i]) + 0.08,
          localR - (halfW + curbW) - 0.35
        );
        sampleRunoffLeft[i] = Math.min(sampleRunoffLeft[i], maxInnerRunoff);
      } else if (curvSign > 0.015) {
        const maxInnerCurb = Math.max(0.55, localR - halfW - 0.55);
        sampleCurbWidthRight[i] = Math.min(sampleCurbWidthRight[i], maxInnerCurb);
        const maxInnerRunoff = Math.max(
          -(curbW - sampleCurbWidthRight[i]) + 0.08,
          localR - (halfW + curbW) - 0.35
        );
        sampleRunoffRight[i] = Math.min(sampleRunoffRight[i], maxInnerRunoff);
      }
    }
  }
  // Smooth inner curb/runoff downward around tight hairpins so width tapers without exceeding local curvature bounds
  for (let pass = 0; pass < 2; pass++) {
    const nextCW_L = [...sampleCurbWidthLeft];
    const nextCW_R = [...sampleCurbWidthRight];
    const nextRO_L = [...sampleRunoffLeft];
    const nextRO_R = [...sampleRunoffRight];
    for (let i = 0; i < samples; i++) {
      const p = (i - 1 + samples) % samples;
      const n = (i + 1) % samples;
      nextCW_L[i] = Math.min(
        sampleCurbWidthLeft[i],
        sampleCurbWidthLeft[p] * 0.25 + sampleCurbWidthLeft[i] * 0.5 + sampleCurbWidthLeft[n] * 0.25
      );
      nextCW_R[i] = Math.min(
        sampleCurbWidthRight[i],
        sampleCurbWidthRight[p] * 0.25 + sampleCurbWidthRight[i] * 0.5 + sampleCurbWidthRight[n] * 0.25
      );
      nextRO_L[i] = Math.min(
        sampleRunoffLeft[i],
        sampleRunoffLeft[p] * 0.25 + sampleRunoffLeft[i] * 0.5 + sampleRunoffLeft[n] * 0.25
      );
      nextRO_R[i] = Math.min(
        sampleRunoffRight[i],
        sampleRunoffRight[p] * 0.25 + sampleRunoffRight[i] * 0.5 + sampleRunoffRight[n] * 0.25
      );
    }
    for (let i = 0; i < samples; i++) {
      sampleCurbWidthLeft[i] = nextCW_L[i];
      sampleCurbWidthRight[i] = nextCW_R[i];
      sampleRunoffLeft[i] = nextRO_L[i];
      sampleRunoffRight[i] = nextRO_R[i];
    }
  }
  // Exact algebraic non-folding guarantee along every adjacent pair i -> i+1 (covers tightest hairpins & chicane reversals)
  for (let i = 0; i < samples; i++) {
    const next = (i + 1) % samples;
    const tNow = sampleTangents[i];
    const ds =
      (samplePoints[next].x - samplePoints[i].x) * tNow.x +
      (samplePoints[next].y - samplePoints[i].y) * tNow.y +
      (samplePoints[next].z - samplePoints[i].z) * tNow.z;
    if (ds <= 0.05) continue;
    const sinNext =
      sampleBinormals[next].x * tNow.x +
      sampleBinormals[next].y * tNow.y +
      sampleBinormals[next].z * tNow.z;
    if (sinNext > 1e-4) {
      const maxOuterDist = Math.max(4.8, (ds * 0.90) / sinNext);
      const maxHwL = Math.max(4.4, maxOuterDist - 0.30);
      sampleHalfWidthLeft[next] = Math.min(sampleHalfWidthLeft[next], maxHwL);
      const hwLNow = sampleHalfWidthLeft[next];
      const maxCurbL = Math.max(0.24, maxOuterDist - hwLNow - 0.04);
      sampleCurbWidthLeft[next] = Math.min(sampleCurbWidthLeft[next], maxCurbL);
      sampleRunoffLeft[next] = Math.min(sampleRunoffLeft[next], maxOuterDist - (halfW + curbW));
    } else if (sinNext < -1e-4) {
      const maxOuterDist = Math.max(4.8, (ds * 0.90) / (-sinNext));
      const maxHwR = Math.max(4.4, maxOuterDist - 0.30);
      sampleHalfWidthRight[next] = Math.min(sampleHalfWidthRight[next], maxHwR);
      const hwRNow = sampleHalfWidthRight[next];
      const maxCurbR = Math.max(0.24, maxOuterDist - hwRNow - 0.04);
      sampleCurbWidthRight[next] = Math.min(sampleCurbWidthRight[next], maxCurbR);
      sampleRunoffRight[next] = Math.min(sampleRunoffRight[next], maxOuterDist - (halfW + curbW));
    }
  }

  // Precompute dynamic track surface bumpiness & rubbered-in braking/apex grip profiles
  const isStreetSurface = theme.id === 'monaco' || theme.id === 'marina_bay';
  const isClassicBumpyTrack =
    theme.id === 'interlagos' ||
    theme.id === 'montreal' ||
    theme.id === 'donington' ||
    theme.id === 'spa' ||
    theme.id === 'imola' ||
    theme.id === 'nurburgring';
  const baseTrackBump = isStreetSurface ? 0.015 : isClassicBumpyTrack ? 0.014 : 0.009;
  const sampleBumpAmp: number[] = new Array(samples).fill(baseTrackBump);
  const sampleGripMap: number[] = new Array(samples).fill(1.0);
  const brakeZoneScore: number[] = new Array(samples).fill(0);

  for (let i = 0; i < samples; i++) {
    const aheadIdx = (i + Math.max(4, Math.round(28 / stepDist))) % samples;
    const speedDrop = Math.max(0, targetSpeeds[i] - targetSpeeds[aheadIdx]);
    const brakeIntensityZone = THREE.MathUtils.clamp(speedDrop / 24, 0, 1);
    brakeZoneScore[i] = brakeIntensityZone;
    const curvMag = curvVecs[i].length();
    const cornerLoad = THREE.MathUtils.clamp(curvMag / 0.35, 0, 1);

    // Braking zones & high-compression dips have realistic tarmac ripples/undulation
    sampleBumpAmp[i] =
      baseTrackBump * (1.0 + brakeIntensityZone * 0.72 + (theme.id === 'spa' ? cornerLoad * 0.55 : 0));
    // Rubbered-in braking & apex tarmac yields slightly higher dry mechanical bite
    sampleGripMap[i] = THREE.MathUtils.clamp(
      (isStreetSurface ? 0.985 : 1.0) + brakeIntensityZone * 0.025 + cornerLoad * 0.02,
      0.95,
      1.045
    );
  }

  // Build Road (5-column cross-section with road crown, surface ripples & rubbered braking/apex vertex colors), Curbs, Verge & Guardrail Buffers
  const roadGeo = new THREE.BufferGeometry();
  const roadVerts: number[] = [];
  const roadNorms: number[] = [];
  const roadUvs: number[] = [];
  const roadColors: number[] = [];
  const straightRoadIndices: number[] = [];
  const curveRoadIndices: number[] = [];

  const curbGeo = new THREE.BufferGeometry();
  const curbVerts: number[] = [];
  const curbNorms: number[] = [];
  const curbUvs: number[] = [];
  const curbIndices: number[] = [];

  // Subdivided 3-column-per-side verge ribbon (eliminates diagonal UV/normal shearing on curved corners)
  const vergeGeo = new THREE.BufferGeometry();
  const vergeVerts: number[] = [];
  const vergeNorms: number[] = [];
  const vergeUvs: number[] = [];
  const vergeIndices: number[] = [];

  // Spline-following, terrain- & banking-conformed outer corner gravel/apron runoff traps
  const gravelFactorLeft: number[] = new Array(samples).fill(0);
  const gravelFactorRight: number[] = new Array(samples).fill(0);
  const hasCornerGravel =
    theme.id !== 'monaco' && theme.id !== 'marina_bay' && theme.id !== 'yas_marina';
  if (hasCornerGravel) {
    for (let i = 0; i < samples; i++) {
      if (isBridgeDeck[i]) continue;
      const tCur = i / samples;
      const curv = curvVecs[i];
      if (curv.length() > 0.11) {
        const outerSign = curv.dot(sampleBinormals[i]) > 0 ? -1 : 1;
        if (outerSign < 0) {
          if (!(tCur >= pitConfig.entryOpenStart - 0.05 || tCur <= 0.025) && sampleRunoffLeft[i] >= 4.4) {
            gravelFactorLeft[i] = 1;
          }
        } else {
          if (sampleRunoffRight[i] >= 4.4) {
            gravelFactorRight[i] = 1;
          }
        }
      }
    }
    // Smooth entry/exit tapers cleanly along the spline so traps never end in abrupt polygonal edges
    for (let pass = 0; pass < 4; pass++) {
      const nextGL = [...gravelFactorLeft];
      const nextGR = [...gravelFactorRight];
      for (let i = 0; i < samples; i++) {
        const p = (i - 1 + samples) % samples;
        const n = (i + 1) % samples;
        nextGL[i] = gravelFactorLeft[p] * 0.25 + gravelFactorLeft[i] * 0.5 + gravelFactorLeft[n] * 0.25;
        nextGR[i] = gravelFactorRight[p] * 0.25 + gravelFactorRight[i] * 0.5 + gravelFactorRight[n] * 0.25;
      }
      for (let i = 0; i < samples; i++) {
        gravelFactorLeft[i] = nextGL[i];
        gravelFactorRight[i] = nextGR[i];
      }
    }
  }
  const gravelGeo = new THREE.BufferGeometry();
  const gravelVerts: number[] = [];
  const gravelNorms: number[] = [];
  const gravelUvs: number[] = [];
  const gravelIndices: number[] = [];
  let gravelRowCount = 0;
  let prevGravelRowLeft = -1;
  let prevGravelRowRight = -1;

  const wallGeo = new THREE.BufferGeometry();
  const wallVerts: number[] = [];
  const wallNorms: number[] = [];
  const wallUvs: number[] = [];
  const wallIndices: number[] = [];

  // Embankment shoulder skirts anchoring outer barriers down into terrain relief (suppressed on bridge decks)
  const skirtGeo = new THREE.BufferGeometry();
  const skirtVerts: number[] = [];
  const skirtIndices: number[] = [];

  // Concrete overpass box-girder underside & parapet walls for Figure-8 / highway crossings
  const bridgeGirderGeo = new THREE.BufferGeometry();
  const bridgeVerts: number[] = [];
  const bridgeIndices: number[] = [];

  const roadColFracs = [-1, -0.5, 0, 0.5, 1];
  const roadColUs = [0, 0.25, 0.5, 0.75, 1];

  for (let i = 0; i <= samples; i++) {
    const idx = i % samples;
    const tSample = idx / samples;
    const pt = samplePoints[idx];
    const right = sampleBinormals[idx];
    const normal = sampleNormals[idx];
    const rL = sampleRunoffLeft[idx];
    const rR = sampleRunoffRight[idx];
    const hwL = sampleHalfWidthLeft[idx];
    const hwR = sampleHalfWidthRight[idx];
    const curbWL = sampleCurbWidthLeft[idx];
    const curbWR = sampleCurbWidthRight[idx];

    const leftPt = pt.clone().addScaledVector(right, -hwL);
    const rightPt = pt.clone().addScaledVector(right, hwR);

    const v = (i / samples) * (trackLength / 9);
    const bankAtten = 1 - Math.min(1, Math.abs(sampleBankings[idx] ?? 0) * 3.5);
    const bumpAmp = sampleBumpAmp[idx];
    const theta = tSample * Math.PI * 2;
    const brakeZone = brakeZoneScore[idx];
    const apexShift = THREE.MathUtils.clamp(-curvVecs[idx].dot(right) * 3.2, -0.68, 0.68);
    const isWetTrack = theme.weather === 'rain' || theme.weather === 'fog';

    for (let c = 0; c < 5; c++) {
      const f = roadColFracs[c];
      const lat = f < 0 ? f * hwL : f * hwR;
      const crown = Math.max(0, 1 - f * f) * 0.028 * bankAtten;
      const ripple =
        bumpAmp *
        (Math.sin(theta * 36 + f * 0.85) * 0.58 + Math.cos(theta * 71 - f * 1.35) * 0.42);
      // Keep outer edges flush with curbs so there is zero vertical seam
      const edgeWeight = c === 0 || c === 4 ? 0 : 1;
      const colPt = pt
        .clone()
        .addScaledVector(right, lat)
        .addScaledVector(normal, (crown + ripple) * edgeWeight);

      roadVerts.push(colPt.x, colPt.y, colPt.z);
      roadNorms.push(normal.x, normal.y, normal.z);
      roadUvs.push(roadColUs[c], v);

      // Dynamic rubbered racing-line & heavy braking zone tarmac darkening
      const distFromLine = Math.abs(f - apexShift);
      const grooveMask = Math.max(0, 1 - distFromLine / 0.72);
      const edgeDust = Math.abs(f) > 0.78 ? (Math.abs(f) - 0.78) * 0.14 : 0;
      const brakeDarken = brakeZone * (0.14 * grooveMask + 0.06);
      const lineDarken = grooveMask * (isWetTrack ? 0.06 : 0.10);
      const tarmacTone = Math.sin(theta * 14 + f * 0.9) * 0.025;
      const shade = THREE.MathUtils.clamp(
        1.0 - brakeDarken - lineDarken + edgeDust + tarmacTone,
        0.74,
        1.05
      );
      roadColors.push(shade, shade, isWetTrack ? Math.min(1.06, shade + 0.02) : shade);
    }

    const curbLeftOuter = leftPt.clone().addScaledVector(right, -curbWL);
    const curbRightOuter = rightPt.clone().addScaledVector(right, curbWR);
    const curbLeftRidge = leftPt.clone().addScaledVector(right, -curbWL * 0.28);
    const curbRightRidge = rightPt.clone().addScaledVector(right, curbWR * 0.28);
    const serratedTooth = i % 2 === 0 ? 0.012 : -0.005;

    // 3D Beveled FIA Curb cross-section with tactile serrated rumble height (6 vertices per row)
    curbVerts.push(
      curbLeftOuter.x + normal.x * 0.06,
      curbLeftOuter.y + normal.y * 0.06,
      curbLeftOuter.z + normal.z * 0.06
    );
    curbVerts.push(
      curbLeftRidge.x + normal.x * (0.14 + serratedTooth),
      curbLeftRidge.y + normal.y * (0.14 + serratedTooth),
      curbLeftRidge.z + normal.z * (0.14 + serratedTooth)
    );
    curbVerts.push(
      leftPt.x + normal.x * 0.025,
      leftPt.y + normal.y * 0.025,
      leftPt.z + normal.z * 0.025
    );
    curbVerts.push(
      rightPt.x + normal.x * 0.025,
      rightPt.y + normal.y * 0.025,
      rightPt.z + normal.z * 0.025
    );
    curbVerts.push(
      curbRightRidge.x + normal.x * (0.14 + serratedTooth),
      curbRightRidge.y + normal.y * (0.14 + serratedTooth),
      curbRightRidge.z + normal.z * (0.14 + serratedTooth)
    );
    curbVerts.push(
      curbRightOuter.x + normal.x * 0.06,
      curbRightOuter.y + normal.y * 0.06,
      curbRightOuter.z + normal.z * 0.06
    );

    for (let k = 0; k < 6; k++) curbNorms.push(normal.x, normal.y, normal.z);

    const curbV = (i / samples) * (trackLength / 2.6);
    curbUvs.push(0, curbV, 0.72, curbV, 1, curbV, 1, curbV, 0.72, curbV, 0, curbV);

    // Continuous 3-column grass/runoff ribbon per side between curb outer lip and physical barrier
    const barrierLeftDist = Math.max(hwL + curbWL + 0.02, halfW + curbW + rL);
    const barrierRightDist = Math.max(hwR + curbWR + 0.02, halfW + curbW + rR);
    const barrierLeftBase = pt.clone().addScaledVector(right, -barrierLeftDist);
    const barrierRightBase = pt.clone().addScaledVector(right, barrierRightDist);
    const midLeftBase = curbLeftOuter.clone().lerp(barrierLeftBase, 0.45);
    const midRightBase = curbRightOuter.clone().lerp(barrierRightBase, 0.45);
    vergeVerts.push(
      curbLeftOuter.x + normal.x * 0.015,
      curbLeftOuter.y + normal.y * 0.015,
      curbLeftOuter.z + normal.z * 0.015,
      midLeftBase.x + normal.x * 0.018,
      midLeftBase.y + normal.y * 0.018,
      midLeftBase.z + normal.z * 0.018,
      barrierLeftBase.x + normal.x * 0.02,
      barrierLeftBase.y + normal.y * 0.02,
      barrierLeftBase.z + normal.z * 0.02,
      curbRightOuter.x + normal.x * 0.015,
      curbRightOuter.y + normal.y * 0.015,
      curbRightOuter.z + normal.z * 0.015,
      midRightBase.x + normal.x * 0.018,
      midRightBase.y + normal.y * 0.018,
      midRightBase.z + normal.z * 0.018,
      barrierRightBase.x + normal.x * 0.02,
      barrierRightBase.y + normal.y * 0.02,
      barrierRightBase.z + normal.z * 0.02
    );
    for (let k = 0; k < 6; k++) vergeNorms.push(normal.x, normal.y, normal.z);
    const vergeV = (i / samples) * (trackLength / 10);
    vergeUvs.push(0, vergeV, 0.45, vergeV, 1, vergeV, 0, vergeV, 0.45, vergeV, 1, vergeV);

    const skirtLeftOut = barrierLeftBase.clone().addScaledVector(right, -sameLevelMinClearLeft[idx]);
    const skirtRightOut = barrierRightBase.clone().addScaledVector(right, sameLevelMinClearRight[idx]);
    skirtVerts.push(
      barrierLeftBase.x, barrierLeftBase.y - 0.02, barrierLeftBase.z,
      skirtLeftOut.x, barrierLeftBase.y - 24.0, skirtLeftOut.z,
      barrierRightBase.x, barrierRightBase.y - 0.02, barrierRightBase.z,
      skirtRightOut.x, barrierRightBase.y - 24.0, skirtRightOut.z
    );

    const bDepth = 1.45;
    bridgeVerts.push(
      barrierLeftBase.x, barrierLeftBase.y + 0.05, barrierLeftBase.z,
      barrierLeftBase.x, barrierLeftBase.y - bDepth, barrierLeftBase.z,
      barrierRightBase.x, barrierRightBase.y - bDepth, barrierRightBase.z,
      barrierRightBase.x, barrierRightBase.y + 0.05, barrierRightBase.z
    );

    const wallLeftTop = barrierLeftBase.clone().addScaledVector(normal, wallH);
    const wallRightTop = barrierRightBase.clone().addScaledVector(normal, wallH);

    wallVerts.push(barrierLeftBase.x, barrierLeftBase.y, barrierLeftBase.z);
    wallVerts.push(wallLeftTop.x, wallLeftTop.y, wallLeftTop.z);
    wallVerts.push(barrierRightBase.x, barrierRightBase.y, barrierRightBase.z);
    wallVerts.push(wallRightTop.x, wallRightTop.y, wallRightTop.z);

    for (let k = 0; k < 4; k++) wallNorms.push(normal.x, normal.y, normal.z);

    const wallV = (i / samples) * (trackLength / 6);
    wallUvs.push(0, wallV, 1, wallV, 0, wallV, 1, wallV);

    const pitEntryStartIdx = Math.floor(pitConfig.entryOpenStart * samples);
    const pitExitEndIdx = Math.ceil(pitConfig.exitOpenEnd * samples);

    if (i < samples) {
      const nextIdx = (i + 1) % samples;
      const inPitZone = i >= pitEntryStartIdx && i < pitExitEndIdx;
      const inPitOpeningGap =
        (i >= pitEntryStartIdx && i < Math.floor(pitConfig.dividerStart * samples)) ||
        (i >= Math.ceil(pitConfig.dividerEnd * samples) && i < pitExitEndIdx);
      const rRowA = i * 5;
      const rRowB = (i + 1) * 5;
      const avgCurvature =
        0.5 * (curvVecs[i].length() + curvVecs[nextIdx].length());
      const targetIndices = avgCurvature > 0.11 ? curveRoadIndices : straightRoadIndices;
      for (let col = 0; col < 4; col++) {
        const a0 = rRowA + col;
        const a1 = rRowA + col + 1;
        const b0 = rRowB + col;
        const b1 = rRowB + col + 1;
        targetIndices.push(a0, a1, b0);
        targetIndices.push(a1, b1, b0);
      }

      const cA = i * 6;
      const cB = (i + 1) * 6;
      // Left curb opens cleanly ONLY at the pit entry throat and pit exit merge, remaining intact along the divider wall
      if (!inPitOpeningGap) {
        curbIndices.push(cA, cA + 1, cB, cA + 1, cB + 1, cB);
        curbIndices.push(cA + 1, cA + 2, cB + 1, cA + 2, cB + 2, cB + 1);
      }
      // Right inner bevel & outer bevel
      curbIndices.push(cA + 3, cA + 4, cB + 3, cA + 4, cB + 4, cB + 3);
      curbIndices.push(cA + 4, cA + 5, cB + 4, cA + 5, cB + 5, cB + 4);

      const vA = i * 6;
      const vB = (i + 1) * 6;
      const nextBarrierL = Math.max(
        (sampleHalfWidthLeft[nextIdx] || halfW) + sampleCurbWidthLeft[nextIdx] + 0.02,
        halfW + curbW + sampleRunoffLeft[nextIdx]
      );
      const nextVergeL = nextBarrierL - ((sampleHalfWidthLeft[nextIdx] || halfW) + sampleCurbWidthLeft[nextIdx]);
      if (!inPitZone && Math.max(barrierLeftDist - (hwL + curbWL), nextVergeL) > 0.025) {
        vergeIndices.push(vA + 1, vA, vB + 1, vA, vB, vB + 1);
        vergeIndices.push(vA + 2, vA + 1, vB + 2, vA + 1, vB + 1, vB + 2);
      }
      vergeIndices.push(vA + 3, vA + 4, vB + 3, vA + 4, vB + 4, vB + 3);
      vergeIndices.push(vA + 4, vA + 5, vB + 4, vA + 5, vB + 5, vB + 4);

      // Spline-curved gravel trap emission strictly within outer verge corridor
      const emitGravelRow = (sideSign: -1 | 1, factor: number, rSide: number, prevRow: number): number => {
        if (factor <= 0.05 || rSide < 3.4) return -1;
        const innerBase = (sideSign < 0 ? hwL : hwR) + curbW + 1.05;
        const outerBase = Math.min(halfW + curbW + rSide - 0.85, innerBase + 9.2);
        const fullSpan = outerBase - innerBase;
        if (fullSpan < 1.6) return -1;
        const centerDist = 0.5 * (innerBase + outerBase);
        const curHalfSpan = 0.5 * fullSpan * THREE.MathUtils.clamp(factor * 1.15, 0.15, 1);
        const d0 = centerDist - curHalfSpan;
        const d1 = centerDist + curHalfSpan;
        const pIn = pt.clone().addScaledVector(right, sideSign * d0).addScaledVector(normal, 0.032);
        const pOut = pt.clone().addScaledVector(right, sideSign * d1).addScaledVector(normal, 0.034);
        const gRow = gravelRowCount++;
        const gravelV = (i / samples) * (trackLength / 14);
        gravelVerts.push(pIn.x, pIn.y, pIn.z, pOut.x, pOut.y, pOut.z);
        gravelNorms.push(normal.x, normal.y, normal.z, normal.x, normal.y, normal.z);
        gravelUvs.push(0, gravelV, 1, gravelV);
        if (prevRow >= 0) {
          const a0 = prevRow * 2;
          const a1 = prevRow * 2 + 1;
          const b0 = gRow * 2;
          const b1 = gRow * 2 + 1;
          if (sideSign < 0) {
            gravelIndices.push(a1, a0, b1, a0, b0, b1);
          } else {
            gravelIndices.push(a0, a1, b0, a1, b1, b0);
          }
        }
        return gRow;
      };

      if (hasCornerGravel) {
        prevGravelRowLeft = !inPitZone
          ? emitGravelRow(-1, gravelFactorLeft[idx], rL, prevGravelRowLeft)
          : -1;
        prevGravelRowRight = emitGravelRow(1, gravelFactorRight[idx], rR, prevGravelRowRight);
      }

      const rowIsBridge = isBridgeDeck[idx] || isBridgeDeck[nextIdx];
      const sA = i * 4;
      const sB = (i + 1) * 4;
      if (rowIsBridge) {
        // Box-girder soffit + outer concrete fascia walls spanning cleanly over the underpass
        bridgeIndices.push(sA, sA + 1, sB, sA + 1, sB + 1, sB);
        bridgeIndices.push(sA + 1, sA + 2, sB + 1, sA + 2, sB + 2, sB + 1);
        bridgeIndices.push(sA + 2, sA + 3, sB + 2, sA + 3, sB + 3, sB + 2);
      } else {
        if (!inPitZone) {
          skirtIndices.push(sA + 1, sA, sB + 1);
          skirtIndices.push(sA, sB, sB + 1);
        }
        skirtIndices.push(sA + 2, sA + 3, sB + 2);
        skirtIndices.push(sA + 3, sB + 3, sB + 2);
      }

      const wA = i * 4;
      const wB = (i + 1) * 4;
      if (!inPitZone) {
        wallIndices.push(wA, wA + 1, wB);
        wallIndices.push(wA + 1, wB + 1, wB);
      }
      wallIndices.push(wA + 2, wB + 2, wA + 3);
      wallIndices.push(wA + 3, wB + 2, wB + 3);
    }
  }

  const roadIndices = [...straightRoadIndices, ...curveRoadIndices];
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadVerts, 3));
  roadGeo.setAttribute('normal', new THREE.Float32BufferAttribute(roadNorms, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
  roadGeo.setAttribute('color', new THREE.Float32BufferAttribute(roadColors, 3));
  roadGeo.setIndex(roadIndices);
  roadGeo.addGroup(0, straightRoadIndices.length, 0);
  if (curveRoadIndices.length > 0) {
    roadGeo.addGroup(straightRoadIndices.length, curveRoadIndices.length, 1);
  }
  roadGeo.computeBoundingSphere();

  curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbVerts, 3));
  curbGeo.setAttribute('normal', new THREE.Float32BufferAttribute(curbNorms, 3));
  curbGeo.setAttribute('uv', new THREE.Float32BufferAttribute(curbUvs, 2));
  curbGeo.setIndex(curbIndices);
  curbGeo.computeVertexNormals();
  curbGeo.computeBoundingSphere();

  vergeGeo.setAttribute('position', new THREE.Float32BufferAttribute(vergeVerts, 3));
  vergeGeo.setAttribute('normal', new THREE.Float32BufferAttribute(vergeNorms, 3));
  vergeGeo.setAttribute('uv', new THREE.Float32BufferAttribute(vergeUvs, 2));
  vergeGeo.setIndex(vergeIndices);
  vergeGeo.computeVertexNormals();
  vergeGeo.computeBoundingSphere();

  if (gravelIndices.length > 0) {
    gravelGeo.setAttribute('position', new THREE.Float32BufferAttribute(gravelVerts, 3));
    gravelGeo.setAttribute('normal', new THREE.Float32BufferAttribute(gravelNorms, 3));
    gravelGeo.setAttribute('uv', new THREE.Float32BufferAttribute(gravelUvs, 2));
    gravelGeo.setIndex(gravelIndices);
    gravelGeo.computeVertexNormals();
    gravelGeo.computeBoundingSphere();
  }

  skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(skirtVerts, 3));
  skirtGeo.setIndex(skirtIndices);
  skirtGeo.computeVertexNormals();
  skirtGeo.computeBoundingSphere();

  if (bridgeIndices.length > 0) {
    bridgeGirderGeo.setAttribute('position', new THREE.Float32BufferAttribute(bridgeVerts, 3));
    bridgeGirderGeo.setIndex(bridgeIndices);
    bridgeGirderGeo.computeVertexNormals();
    bridgeGirderGeo.computeBoundingSphere();
  }

  wallGeo.setAttribute('position', new THREE.Float32BufferAttribute(wallVerts, 3));
  wallGeo.setAttribute('normal', new THREE.Float32BufferAttribute(wallNorms, 3));
  wallGeo.setAttribute('uv', new THREE.Float32BufferAttribute(wallUvs, 2));
  wallGeo.setIndex(wallIndices);
  wallGeo.computeVertexNormals();
  wallGeo.computeBoundingSphere();

  // Build Official F1-Style Continuous Dynamic Telemetry Cornering & Racing Line Ribbon directly on Asphalt
  const lineGeo = new THREE.BufferGeometry();
  const lineVerts: number[] = [];
  const lineUvs: number[] = [];
  const lineIdealSpeeds: number[] = [];
  const lineBaseBrakes: number[] = [];
  const lineCornerArcs: number[] = [];
  const lineTrackTs: number[] = [];
  const lineIndices: number[] = [];
  const lineHalfW = 0.68;

  const lineLaterals: number[] = new Array(samples).fill(0);
  const lookAheadSteps = Math.max(5, Math.round(38 / stepDist));
  for (let i = 0; i < samples; i++) {
    const localAvgHalfW = 0.5 * (sampleHalfWidthLeft[i] + sampleHalfWidthRight[i]);
    const right = sampleBinormals[i];
    const curvNow = curvVecs[i].dot(right);
    const aheadIdx = (i + lookAheadSteps) % samples;
    const curvAhead = curvVecs[aheadIdx].dot(sampleBinormals[aheadIdx]);
    // Authentic F1 trajectory: wide outside entry -> tight inside apex clip -> smooth outside exit
    const apexBias = Math.tanh(curvNow * 2.4) * 0.54;
    const entryBias = -Math.tanh(curvAhead * 2.15) * 0.44;
    const combined = THREE.MathUtils.clamp(
      apexBias + entryBias * (1 - Math.min(1, Math.abs(curvNow) * 2.2)),
      -0.88,
      0.88
    );
    lineLaterals[i] = -combined * (localAvgHalfW * 0.72);
  }
  // 20 circular Gaussian passes produce silky-smooth F1 racing lines and stay safely clear of pit lane dividers
  for (let pass = 0; pass < 20; pass++) {
    const nextLat = [...lineLaterals];
    for (let i = 0; i < samples; i++) {
      const p = (i - 1 + samples) % samples;
      const n = (i + 1) % samples;
      nextLat[i] = lineLaterals[p] * 0.25 + lineLaterals[i] * 0.5 + lineLaterals[n] * 0.25;
    }
    for (let i = 0; i < samples; i++) {
      const tCur = i / samples;
      const maxLatRight = Math.max(0.4, sampleHalfWidthRight[i] - lineHalfW - 0.72);
      let minLatLeft = -Math.max(0.4, sampleHalfWidthLeft[i] - lineHalfW - 0.72);
      if (
        tCur >= pitConfig.entryOpenStart - 0.012 &&
        tCur <= pitConfig.exitOpenEnd + 0.008
      ) {
        const pitM = samplePitRibbonMetrics(
          halfW,
          curbW,
          -(halfW + 4.8),
          tCur,
          pitConfig
        );
        minLatLeft = Math.max(minLatLeft, pitM.dividerLat + lineHalfW + 0.6);
      }
      lineLaterals[i] = THREE.MathUtils.clamp(nextLat[i], minLatLeft, maxLatRight);
    }
  }

  const rawBrakingScores: number[] = new Array(samples).fill(0);
  const maxLook = Math.max(18, Math.round(155 / Math.max(0.5, stepDist)));
  for (let i = 0; i < samples; i++) {
    let distAhead = 0;
    let peakDecelNeed = 0;
    const vHere = targetSpeeds[i];
    for (let look = 1; look <= maxLook; look++) {
      const aIdx = (i + look) % samples;
      distAhead += stepDist;
      const vAhead = targetSpeeds[aIdx];
      if (vHere > vAhead + 1.5) {
        const reqDecel = (vHere * vHere - vAhead * vAhead) / Math.max(4, 2 * distAhead);
        if (reqDecel > peakDecelNeed) peakDecelNeed = reqDecel;
      }
    }
    const localSpeedDrop = vHere - targetSpeeds[(i + Math.max(3, Math.round(16 / stepDist))) % samples];
    rawBrakingScores[i] = Math.max(
      THREE.MathUtils.clamp(peakDecelNeed / 23.0, 0, 1),
      THREE.MathUtils.clamp(localSpeedDrop / 12.5, 0, 1)
    );
  }
  const smoothBrakingScores = [...rawBrakingScores];
  for (let pass = 0; pass < 3; pass++) {
    const nextB = [...smoothBrakingScores];
    for (let i = 0; i < samples; i++) {
      nextB[i] =
        smoothBrakingScores[(i - 1 + samples) % samples] * 0.25 +
        smoothBrakingScores[i] * 0.5 +
        smoothBrakingScores[(i + 1) % samples] * 0.25;
    }
    for (let i = 0; i < samples; i++) smoothBrakingScores[i] = nextB[i];
  }

  const smoothCornerArcs: number[] = new Array(samples).fill(0);
  for (let i = 0; i < samples; i++) {
    const curvMag = Math.abs(curvVecs[i].dot(sampleBinormals[i]));
    smoothCornerArcs[i] = THREE.MathUtils.clamp(curvMag * 3.8, 0, 1);
  }
  for (let pass = 0; pass < 8; pass++) {
    const nextC = [...smoothCornerArcs];
    for (let i = 0; i < samples; i++) {
      nextC[i] =
        smoothCornerArcs[(i - 1 + samples) % samples] * 0.25 +
        smoothCornerArcs[i] * 0.5 +
        smoothCornerArcs[(i + 1) % samples] * 0.25;
    }
    for (let i = 0; i < samples; i++) smoothCornerArcs[i] = nextC[i];
  }

  // Compute continuous arc-length distances along the racing line so chevrons wrap seamlessly at S/F
  const ribbonCenters: THREE.Vector3[] = new Array(samples);
  const cumArcLens: number[] = new Array(samples + 1).fill(0);
  for (let i = 0; i < samples; i++) {
    const pt = samplePoints[i];
    const right = sampleBinormals[i];
    const normal = sampleNormals[i];
    const localAvgHalfW = 0.5 * (sampleHalfWidthLeft[i] + sampleHalfWidthRight[i]);
    const bankAtten = 1 - Math.min(1, Math.abs(sampleBankings[i] ?? 0) * 3.5);
    const lineLateral = lineLaterals[i];
    const fFrac = THREE.MathUtils.clamp(lineLateral / Math.max(1, localAvgHalfW), -1, 1);
    const roadCrownAtLine = Math.max(0, 1 - fFrac * fFrac) * 0.028 * bankAtten;
    ribbonCenters[i] = pt
      .clone()
      .addScaledVector(right, lineLateral)
      .addScaledVector(normal, 0.042 + roadCrownAtLine);
  }
  for (let i = 1; i <= samples; i++) {
    const prevPt = ribbonCenters[i - 1];
    const curPt = ribbonCenters[i % samples];
    cumArcLens[i] = cumArcLens[i - 1] + prevPt.distanceTo(curPt);
  }
  const totalRibbonLen = Math.max(10, cumArcLens[samples]);
  const chevronRepeats = Math.max(24, Math.round(totalRibbonLen / 2.65));
  const vPerMeter = chevronRepeats / totalRibbonLen;

  for (let i = 0; i <= samples; i++) {
    const idx = i % samples;
    const right = sampleBinormals[idx];
    const centerPt = ribbonCenters[idx];

    const pL = centerPt.clone().addScaledVector(right, -lineHalfW);
    const pR = centerPt.clone().addScaledVector(right, lineHalfW);
    lineVerts.push(pL.x, pL.y, pL.z, pR.x, pR.y, pR.z);

    const vCoord = i === samples ? chevronRepeats : cumArcLens[i] * vPerMeter;
    lineUvs.push(0, vCoord, 1, vCoord);

    const idealSpd = targetSpeeds[idx];
    const baseBrk = smoothBrakingScores[idx];
    const cornerArc = smoothCornerArcs[idx];
    const tAttr = i === samples ? 1.0 : i / samples;
    lineIdealSpeeds.push(idealSpd, idealSpd);
    lineBaseBrakes.push(baseBrk, baseBrk);
    lineCornerArcs.push(cornerArc, cornerArc);
    lineTrackTs.push(tAttr, tAttr);

    if (i < samples) {
      const a = i * 2;
      const b = i * 2 + 1;
      const c = (i + 1) * 2;
      const d = (i + 1) * 2 + 1;
      lineIndices.push(a, b, c, b, d, c);
    }
  }

  lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(lineVerts, 3));
  lineGeo.setAttribute('uv', new THREE.Float32BufferAttribute(lineUvs, 2));
  lineGeo.setAttribute('aIdealSpeed', new THREE.Float32BufferAttribute(lineIdealSpeeds, 1));
  lineGeo.setAttribute('aBaseBrake', new THREE.Float32BufferAttribute(lineBaseBrakes, 1));
  lineGeo.setAttribute('aCornerArc', new THREE.Float32BufferAttribute(lineCornerArcs, 1));
  lineGeo.setAttribute('aTrackT', new THREE.Float32BufferAttribute(lineTrackTs, 1));
  lineGeo.setIndex(lineIndices);
  lineGeo.computeBoundingSphere();

  const racingLineUniforms = {
    uPlayerSpeed: { value: 0 },
    uPlayerT: { value: 0 },
    uTrackLen: { value: Math.max(100, totalRibbonLen) },
    uTime: { value: 0 },
    uCornersOnly: { value: 0 },
    uOpacity: { value: theme.weather === 'night' ? 0.94 : 0.9 },
    uIsNight: { value: theme.weather === 'night' ? 1.0 : 0.0 },
  };

  const racingLineMat = new THREE.ShaderMaterial({
    uniforms: racingLineUniforms,
    vertexShader: /* glsl */ `
      attribute float aIdealSpeed;
      attribute float aBaseBrake;
      attribute float aCornerArc;
      attribute float aTrackT;
      varying vec2 vUv;
      varying float vIdealSpeed;
      varying float vBaseBrake;
      varying float vCornerArc;
      varying float vTrackT;
      void main() {
        vUv = uv;
        vIdealSpeed = aIdealSpeed;
        vBaseBrake = aBaseBrake;
        vCornerArc = aCornerArc;
        vTrackT = aTrackT;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uPlayerSpeed;
      uniform float uPlayerT;
      uniform float uTrackLen;
      uniform float uTime;
      uniform float uCornersOnly;
      uniform float uOpacity;
      uniform float uIsNight;
      varying vec2 vUv;
      varying float vIdealSpeed;
      varying float vBaseBrake;
      varying float vCornerArc;
      varying float vTrackT;

      void main() {
        // Signed forward distance along track from player car (meters)
        float dT = fract(vTrackT - uPlayerT);
        float signedM = dT > 0.5 ? (dT - 1.0) * uTrackLen : dT * uTrackLen;

        // Dynamic speed-reactive braking/overspeed response just like official F1 games
        float dynUrgency = 0.0;
        float speedExcess = uPlayerSpeed - vIdealSpeed;
        if (signedM >= -6.0 && signedM < 220.0) {
          if (speedExcess > 0.7) {
            float effectiveDist = max(6.0, signedM);
            float reqDecel = (uPlayerSpeed * uPlayerSpeed - vIdealSpeed * vIdealSpeed) / (2.0 * effectiveDist);
            float distUrgency = clamp(reqDecel / 21.0, 0.0, 1.0);
            float nearOverspeed = clamp(speedExcess / 12.5, 0.0, 1.0) * smoothstep(58.0, 10.0, max(0.0, signedM));
            dynUrgency = max(distUrgency, nearOverspeed);
          } else {
            // Player is already slow enough for this section -> soften static red into safe yellow/green
            dynUrgency = -0.34 * smoothstep(2.0, -5.0, speedExcess);
          }
        }

        float hazard = clamp(vBaseBrake * (dynUrgency < 0.0 ? (1.0 + dynUrgency) : 1.0) + max(0.0, dynUrgency) * 0.85, 0.0, 1.0);

        // Sleek F1 Broadcast Telemetry Palette: Emerald-Mint -> Electric Amber -> Laser Crimson
        vec3 colGreen = vec3(0.06, 0.96, 0.45);
        vec3 colYellow = vec3(1.0, 0.78, 0.06);
        vec3 colRed = vec3(1.0, 0.10, 0.15);
        vec3 lineCol = hazard > 0.52
          ? mix(colYellow, colRed, smoothstep(0.52, 0.86, hazard))
          : mix(colGreen, colYellow, smoothstep(0.16, 0.52, hazard));

        // Distance-adaptive anti-aliasing prevents horizon shimmer and keeps close chevrons razor-sharp
        float distM = max(0.0, signedM);
        float aa = clamp(0.015 + distM * 0.00055, 0.015, 0.095);

        float distFromCenter = abs(vUv.x - 0.5) * 2.0; // 0 at center, 1 at ribbon edge
        float outerFeather = 1.0 - smoothstep(0.84, 1.0, distFromCenter);

        // Continuous sleek center telemetry filament (highlights exact apex clip)
        float centerWidth = mix(0.13, 0.21, max(hazard, vCornerArc * 0.7));
        float centerCore = 1.0 - smoothstep(centerWidth - 0.04, centerWidth + 0.07, distFromCenter);

        // Crisp forward-swept V-chevrons (>>>) flowing smoothly ahead
        float chevPhase = fract(vUv.y - uTime * 0.78 - distFromCenter * 0.68);
        float chevDist = abs(chevPhase - 0.5);
        float chevHalf = mix(0.115, 0.145, hazard);
        float chevBody = (1.0 - smoothstep(chevHalf - aa * 0.45, chevHalf + aa * 0.75, chevDist))
          * (1.0 - smoothstep(0.60, 0.76, distFromCenter));
        float chevHalo = (1.0 - smoothstep(chevHalf + 0.03, chevHalf + 0.14 + aa, chevDist))
          * (1.0 - smoothstep(0.62, 0.80, distFromCenter));

        // Sleek precision dual outer guide rails (stronger during braking/corner entry)
        float railStrength = mix(0.58, 0.96, max(hazard, vCornerArc * 0.6));
        float sideRail = smoothstep(0.73, 0.78, distFromCenter) * (1.0 - smoothstep(0.83, 0.88, distFromCenter)) * railStrength;
        float sideRailHalo = smoothstep(0.68, 0.74, distFromCenter) * (1.0 - smoothstep(0.87, 0.94, distFromCenter)) * railStrength;

        // Subtle braking pulse wave when entering a heavy braking corner hot
        float brakePulse = 1.0 + 0.18 * smoothstep(0.55, 0.95, hazard) * (0.5 + 0.5 * sin(vUv.y * 2.6 - uTime * 10.5));

        float fillMask = clamp(max(max(chevBody, centerCore * (0.48 + hazard * 0.34)), sideRail), 0.0, 1.0);
        float casingMask = clamp(max(max(chevHalo, centerCore * 0.55), sideRailHalo) - fillMask * 0.82, 0.0, 1.0);

        // Specular center ridge boost + dark micro-casing for sun/rain asphalt readability
        vec3 highlightCol = lineCol * brakePulse * (1.06 + centerCore * 0.24 + uIsNight * 0.16);
        highlightCol = mix(highlightCol, vec3(1.0, 0.96, 0.88), centerCore * smoothstep(0.68, 1.0, hazard) * 0.32);
        vec3 finalRgb = mix(vec3(0.02, 0.03, 0.05), highlightCol, fillMask);

        // Corners-Only mode smoothly reveals entire braking zone -> apex -> corner exit arc
        float cornerMask = 1.0;
        if (uCornersOnly > 0.5) {
          float cornerPresence = max(vBaseBrake, max(vCornerArc * 0.88, max(0.0, dynUrgency)));
          cornerMask = smoothstep(0.09, 0.28, cornerPresence);
        }

        // Smooth visibility window ahead of car + gentle fade behind rear wing
        float carWindowAlpha = smoothstep(-18.0, -2.0, signedM) * (0.72 + 0.28 * smoothstep(235.0, 28.0, distM));
        float alpha = (fillMask * 0.95 + casingMask * 0.46) * outerFeather * cornerMask * carWindowAlpha * uOpacity;
        if (alpha < 0.01) discard;

        gl_FragColor = vec4(finalRgb, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    side: THREE.DoubleSide,
  });
  const racingLineMesh = new THREE.Mesh(lineGeo, racingLineMat);
  racingLineMesh.renderOrder = 3;
  racingLineMesh.userData.skipAO = true;

  const isWet = theme.weather === 'rain' || theme.weather === 'fog';
  const {
    map: asphaltMap,
    normalMap: asphaltNormal,
    roughnessMap: asphaltRough,
  } = createAsphaltTextures({
    cautionShoulders: false,
    isWet,
    texSize: gd.asphaltTexSize,
    anisotropy: gd.anisotropy,
    generateNormal: gd.useNormalMap,
  });

  const { map: cautionAsphaltMap } = createAsphaltTextures({
    cautionShoulders: true,
    skipMaps: true,
    isWet,
    texSize: gd.asphaltTexSize,
    anisotropy: gd.anisotropy,
  });

  const roadBaseRoughness =
    theme.weather === 'rain' ? 0.34 : theme.weather === 'fog' ? 0.56 : 0.92;
  const roadBaseMetalness =
    theme.weather === 'rain' ? 0.10 : theme.weather === 'fog' ? 0.06 : 0.02;

  const makeRoadMat = (mapTex: THREE.CanvasTexture) => {
    const isWetCoated = gd.useWetClearcoat && isWet;
    return new THREE.MeshStandardMaterial({
      map: mapTex,
      normalMap: asphaltNormal ?? undefined,
      normalScale: new THREE.Vector2(isWetCoated ? 0.72 : 0.65, isWetCoated ? 0.72 : 0.65),
      roughnessMap: asphaltRough ?? undefined,
      color: new THREE.Color('#ffffff'),
      vertexColors: true,
      roughness: isWetCoated
        ? theme.weather === 'rain'
          ? 0.22
          : 0.42
        : roadBaseRoughness,
      metalness: isWetCoated
        ? theme.weather === 'rain'
          ? 0.18
          : 0.09
        : roadBaseMetalness,
      envMapIntensity: isWetCoated
        ? theme.weather === 'rain'
          ? 1.15
          : 0.85
        : isWet
        ? 0.78
        : 0.38,
      side: THREE.DoubleSide,
    });
  };

  const straightRoadMaterial = makeRoadMat(asphaltMap);
  const curveCautionRoadMaterial = makeRoadMat(cautionAsphaltMap);

  const roadMaterial =
    curveRoadIndices.length > 0
      ? [straightRoadMaterial, curveCautionRoadMaterial]
      : straightRoadMaterial;

  const { map: curbMap, normalMap: curbNormal } = createCurbTexture(
    theme.curbColor1,
    theme.curbColor2,
    gd.anisotropy,
    gd.useNormalMap
  );
  const curbMaterial = new THREE.MeshStandardMaterial({
    map: curbMap,
    normalMap: curbNormal ?? undefined,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: isWet ? 0.26 : 0.52,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });

  const isStreetCircuit = theme.id === 'monaco' || theme.id === 'marina_bay';
  const { map: wallMap, normalMap: wallNormal } = createBarrierTextures(
    isStreetCircuit,
    isClassic80s || isHistoricEra,
    gd.anisotropy,
    gd.useNormalMap
  );
  const wallMaterial = new THREE.MeshStandardMaterial({
    map: wallMap,
    normalMap: wallNormal ?? undefined,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: isStreetCircuit ? 0.68 : 0.32,
    metalness: isStreetCircuit ? 0.12 : 0.72,
    envMapIntensity: isStreetCircuit ? 0.5 : 1.0,
    side: THREE.DoubleSide,
  });

  const roadMesh = new THREE.Mesh(roadGeo, roadMaterial);
  roadMesh.receiveShadow = true;
  roadMesh.userData.aoSafeOpaque = true;
  roadMesh.updateMatrix();
  roadMesh.matrixAutoUpdate = false;

  const curbsMesh = new THREE.Mesh(curbGeo, curbMaterial);
  curbsMesh.receiveShadow = true;
  curbsMesh.userData.aoSafeOpaque = true;
  curbsMesh.updateMatrix();
  curbsMesh.matrixAutoUpdate = false;

  const guardrailsMesh = new THREE.Mesh(wallGeo, wallMaterial);
  guardrailsMesh.castShadow = true;
  guardrailsMesh.receiveShadow = true;
  guardrailsMesh.userData.aoSafeOpaque = true;
  guardrailsMesh.updateMatrix();
  guardrailsMesh.matrixAutoUpdate = false;

  // F1 Checkered Finish Line (Lit PBR surface so shadows & headlights fall naturally across start line)
  const finishLineTex = createFinishLineTexture(gd.anisotropy);
  const finishMat = new THREE.MeshStandardMaterial({
    map: finishLineTex,
    roughness: isWet ? 0.34 : 0.72,
    metalness: 0.06,
  });
  const finishGeo = new THREE.PlaneGeometry(roadWidth * 0.98, 4.2);
  finishGeo.rotateX(-Math.PI / 2);
  const finishLineMesh = new THREE.Mesh(finishGeo, finishMat);
  finishLineMesh.receiveShadow = true;
  finishLineMesh.userData.aoSafeOpaque = true;

  const startPt = samplePoints[0];
  const startNormal = sampleNormals[0];
  const startTangent = sampleTangents[0];
  finishLineMesh.position.copy(startPt).addScaledVector(startNormal, 0.05);
  finishLineMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), startTangent);
  finishLineMesh.updateMatrix();
  finishLineMesh.matrixAutoUpdate = false;

  // Starting Grid Box White Markings painted cleanly on asphalt (open-rear FIA U-bracket texture)
  const gridSlotCanvas = document.createElement('canvas');
  gridSlotCanvas.width = 256;
  gridSlotCanvas.height = 384;
  const gsCtx = gridSlotCanvas.getContext('2d')!;
  gsCtx.clearRect(0, 0, 256, 384);
  // Subtle rubber burnout track inside slot
  gsCtx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  gsCtx.fillRect(36, 34, 44, 310);
  gsCtx.fillRect(176, 34, 44, 310);
  // Crisp weathered white painted FIA grid box front bar (+Z nose side) & side shoulders
  gsCtx.fillStyle = 'rgba(248, 250, 252, 0.94)';
  gsCtx.fillRect(14, 344, 228, 22);
  gsCtx.fillRect(14, 214, 18, 152);
  gsCtx.fillRect(224, 214, 18, 152);
  // Subtle modern FIA center T-alignment bar & yellow P1 indicator
  if (!isHistoricEra) {
    gsCtx.fillStyle = 'rgba(248, 250, 252, 0.72)';
    gsCtx.fillRect(122, 314, 12, 30);
  }
  gsCtx.fillStyle = 'rgba(250, 204, 21, 0.9)';
  gsCtx.fillRect(108, 336, 40, 8);
  const gridSlotTex = new THREE.CanvasTexture(gridSlotCanvas);
  gridSlotTex.anisotropy = gd.anisotropy;
  gridSlotTex.colorSpace = THREE.SRGBColorSpace;

  const gridMarkMat = new THREE.MeshBasicMaterial({
    map: gridSlotTex,
    transparent: true,
    opacity: 0.92,
    alphaTest: 0.04,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const gridMarkGeo = new THREE.PlaneGeometry(2.7, 4.4);
  gridMarkGeo.rotateX(-Math.PI / 2);

  // F1 Starting Gantry & 5 Red Start Lights (pillars placed cleanly outside runoff & barriers)
  const gantryLeftLat = -(halfW + curbW + sampleRunoffLeft[0] + 1.05);
  const gantryRightLat = halfW + curbW + sampleRunoffRight[0] + 1.05;
  const gantrySpanW = gantryRightLat - gantryLeftLat + 1.6;
  const gantryCenterX = (gantryLeftLat + gantryRightLat) * 0.5;
  const gantryGroup = new THREE.Group();
  const pillarGeo = new THREE.BoxGeometry(1.1, 8.6, 1.1);
  const beamGeo = new THREE.BoxGeometry(gantrySpanW, 1.65, 1.45);
  const gantryMat = new THREE.MeshStandardMaterial({
    color: isHistoricEra ? '#64748b' : '#334155',
    roughness: isHistoricEra ? 0.42 : 0.34,
    metalness: isHistoricEra ? 0.42 : 0.62,
  });
  const p1 = new THREE.Mesh(pillarGeo, gantryMat);
  const p2 = new THREE.Mesh(pillarGeo, gantryMat);
  const beam = new THREE.Mesh(beamGeo, gantryMat);
  p1.position.set(gantryLeftLat, 4.3, 0);
  p2.position.set(gantryRightLat, 4.3, 0);
  beam.position.set(gantryCenterX, 8.2, 0);
  p1.castShadow = true;
  p2.castShadow = true;
  beam.castShadow = true;
  gantryGroup.add(p1, p2, beam);

  const startLightBulbs: THREE.MeshStandardMaterial[] = [];
  for (let l = -2; l <= 2; l++) {
    const pod = new THREE.Mesh(
      new THREE.BoxGeometry(1.25, 2.05, 1.68),
      new THREE.MeshStandardMaterial({ color: '#090d16', roughness: 0.4, metalness: 0.3 })
    );
    pod.position.set(l * 2.25, 7.2, 0);
    const bulbMat = new THREE.MeshStandardMaterial({
      color: '#2b0909',
      emissive: new THREE.Color('#000000'),
      emissiveIntensity: 0,
      roughness: 0.25,
    });
    const bulbGeo = new THREE.CircleGeometry(0.4, 14);
    const lowerBulbGeo = new THREE.CircleGeometry(0.32, 12);

    const gridBulb = new THREE.Mesh(bulbGeo, bulbMat);
    gridBulb.position.set(l * 2.25, 7.2, -0.86);
    gridBulb.rotation.y = Math.PI;
    const gridLowerBulb = new THREE.Mesh(lowerBulbGeo, bulbMat);
    gridLowerBulb.position.set(l * 2.25, 6.42, -0.86);
    gridLowerBulb.rotation.y = Math.PI;

    const fwdBulb = new THREE.Mesh(bulbGeo, bulbMat);
    fwdBulb.position.set(l * 2.25, 7.2, 0.86);
    const fwdLowerBulb = new THREE.Mesh(lowerBulbGeo, bulbMat);
    fwdLowerBulb.position.set(l * 2.25, 6.42, 0.86);

    startLightBulbs.push(bulbMat);
    gantryGroup.add(pod, gridBulb, gridLowerBulb, fwdBulb, fwdLowerBulb);
  }
  const setStartLights = (litCount: number, isGo: boolean) => {
    startLightBulbs.forEach((mat, idx) => {
      if (isGo) {
        mat.color.set('#22c55e');
        mat.emissive.set('#22c55e');
        mat.emissiveIntensity = 1.9;
      } else if (idx < litCount) {
        mat.color.set('#ff1e1e');
        mat.emissive.set('#ff1e1e');
        mat.emissiveIntensity = 2.1;
      } else {
        mat.color.set('#2b0909');
        mat.emissive.set('#000000');
        mat.emissiveIntensity = 0;
      }
    });
  };

  const skyDome = createAtmosphericSkyDome(theme.id, theme.weather);

  const startPalette = getCircuitSponsorPalette(theme.id, isHistoricEra, parsedEraYear, eraOptions?.eraYear);
  const startSponsor = startPalette.header;
  const signTex = createSponsorBannerTexture(
    eraOptions?.eraYear
      ? `${startSponsor.title} · ${eraOptions.eraYear}`
      : isHistoricEra
      ? `${startSponsor.title} · ${theme.name.toUpperCase()}`
      : startSponsor.title,
    eraOptions?.eraHeadline ||
      `${theme.name.toUpperCase()} · ${startSponsor.sub}`,
    startSponsor.bg,
    startSponsor.fg,
    startSponsor.acc,
    gd.anisotropy,
    startSponsor.style || 'crest'
  );
  const signMesh = new THREE.Mesh(
    new THREE.BoxGeometry(roadWidth * 0.74, 1.55, 0.26),
    new THREE.MeshStandardMaterial({
      map: signTex,
      emissiveMap: signTex,
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: skyDome.isNight ? 0.72 : isHistoricEra ? 0.04 : 0.28,
      roughness: isHistoricEra ? 0.56 : 0.28,
      metalness: 0.08,
    })
  );
  signMesh.position.set(0, 8.5, 0.82);
  signMesh.visible = false;
  gantryGroup.add(signMesh);

  const gantryLedMats: THREE.MeshStandardMaterial[] = [];
  if (!isHistoricEra && gd.enableDetailProps) {
    // Modern F1 digital timing truss wing strips flanking start lights
    [-roadWidth * 0.44, roadWidth * 0.44].forEach((lx) => {
      const ledMat = new THREE.MeshStandardMaterial({
        color: '#0f172a',
        emissive: new THREE.Color('#dc2626'),
        emissiveIntensity: 1.68,
        roughness: 0.25,
      });
      gantryLedMats.push(ledMat);
      const sideLedStrip = new THREE.Mesh(
        new THREE.BoxGeometry(1.85, 0.42, 0.18),
        ledMat
      );
      sideLedStrip.position.set(lx, 8.2, 0.78);
      gantryGroup.add(sideLedStrip);
    });
  }

  gantryGroup.position.copy(startPt);
  gantryGroup.quaternion.copy(finishLineMesh.quaternion);
  gantryGroup.updateMatrix();
  gantryGroup.matrixAutoUpdate = false;

  const sceneryGroup = new THREE.Group();
  markPerfCategory(gantryGroup, 'buildings');
  sceneryGroup.add(gantryGroup);

  // Roadside earth/verge embankment skirts beneath curbs + Track-aware 3D sculpted terrain relief
  const skirtColor =
    theme.id === 'monaco' || theme.id === 'marina_bay'
      ? '#334155'
      : theme.id === 'yas_marina' || theme.id === 'zandvoort'
      ? '#987544'
      : '#395731';
  const skirtMesh = new THREE.Mesh(
    skirtGeo,
    new THREE.MeshStandardMaterial({ color: skirtColor, roughness: 0.94, side: THREE.DoubleSide })
  );
  skirtMesh.receiveShadow = true;
  skirtMesh.updateMatrix();
  skirtMesh.matrixAutoUpdate = false;
  markPerfCategory(skirtMesh, 'terrain');
  sceneryGroup.add(skirtMesh);

  const bridgePierColliders: BuildingCollider[] = [];
  if (bridgeIndices.length > 0 && bridgeCenterPairs.length > 0) {
    const bridgeConcreteMat = new THREE.MeshStandardMaterial({
      color: '#64748b',
      roughness: 0.78,
      metalness: 0.12,
      side: THREE.DoubleSide,
    });
    const bridgeGirderMesh = new THREE.Mesh(bridgeGirderGeo, bridgeConcreteMat);
    bridgeGirderMesh.castShadow = true;
    bridgeGirderMesh.receiveShadow = true;
    bridgeGirderMesh.updateMatrix();
    bridgeGirderMesh.matrixAutoUpdate = false;
    markPerfCategory(bridgeGirderMesh, 'buildings');
    sceneryGroup.add(bridgeGirderMesh);

    // Place 4 concrete bridge piers supporting the overpass cleanly outside the lower underpass barriers
    let minPair = bridgeCenterPairs[0];
    for (const pair of bridgeCenterPairs) {
      if (pair.distXZ < minPair.distXZ) minPair = pair;
    }
    const upPt = samplePoints[minPair.upperIdx];
    const upTan = sampleTangents[minPair.upperIdx];
    const upRight = sampleBinormals[minPair.upperIdx];
    const loPt = samplePoints[minPair.lowerIdx];
    const loRunoff = Math.max(
      sampleRunoffLeft[minPair.lowerIdx] ?? 0,
      sampleRunoffRight[minPair.lowerIdx] ?? 0
    );
    const pierMinLoDist = halfW + curbW + loRunoff + 1.85;
    const pierYaw = Math.atan2(upTan.x, upTan.z);
    const bridgePierParts: {
      geo: THREE.BufferGeometry;
      pos: [number, number, number];
      rot: [number, number, number];
    }[] = [];

    for (const sideLat of [-1, 1]) {
      const latOff = sideLat * (halfW + curbW + 0.55);
      for (const alongDir of [-1, 1]) {
        let alongOff = halfW + curbW + 3.0;
        let px = upPt.x + upRight.x * latOff + upTan.x * alongDir * alongOff;
        let pz = upPt.z + upRight.z * latOff + upTan.z * alongDir * alongOff;
        for (let step = 0; step < 30; step++) {
          let nearLo = Infinity;
          for (let k = -12; k <= 12; k++) {
            const lk = (minPair.lowerIdx + k + samples) % samples;
            const dLo = Math.hypot(px - samplePoints[lk].x, pz - samplePoints[lk].z);
            if (dLo < nearLo) nearLo = dLo;
          }
          if (nearLo >= pierMinLoDist) break;
          alongOff += 1.0;
          px = upPt.x + upRight.x * latOff + upTan.x * alongDir * alongOff;
          pz = upPt.z + upRight.z * latOff + upTan.z * alongDir * alongOff;
        }
        const upDeckIdx = (minPair.upperIdx + Math.round((alongDir * alongOff) / stepDist) + samples) % samples;
        const deckTopY = samplePoints[upDeckIdx].y - 1.1;
        const pierBottomY = loPt.y - 6.0;
        const pierH = Math.max(6.0, deckTopY - pierBottomY);
        bridgePierParts.push({
          geo: new THREE.BoxGeometry(1.6, pierH, 2.2),
          pos: [px, pierBottomY + pierH * 0.5, pz],
          rot: [0, pierYaw, 0],
        });

        bridgePierColliders.push({
          x: px,
          z: pz,
          halfW: 0.9,
          halfD: 1.2,
          rotY: pierYaw,
          height: Math.max(2.0, deckTopY - loPt.y - 0.5),
          radius: 1.45,
          y: loPt.y - 0.5,
          label: 'Pilar do Viaduto',
        });
      }
    }
    const mergedBridgePiersGeo = mergeStaticParts(bridgePierParts);
    if (mergedBridgePiersGeo) {
      const bridgePiersMesh = new THREE.Mesh(mergedBridgePiersGeo, bridgeConcreteMat);
      bridgePiersMesh.castShadow = true;
      bridgePiersMesh.receiveShadow = true;
      bridgePiersMesh.updateMatrix();
      bridgePiersMesh.matrixAutoUpdate = false;
      markPerfCategory(bridgePiersMesh, 'buildings');
      sceneryGroup.add(bridgePiersMesh);
    }
  }

  const pitBoxT = pitConfig.pitBoxT;
  const pitLaneOffset = -(halfW + 4.8);
  const terrainSegs =
    gd.sceneryDetail === 'extreme'
      ? 200
      : gd.sceneryDetail === 'ultra'
      ? 188
      : gd.sceneryDetail === 'high'
      ? 176
      : gd.sceneryDetail === 'medium'
      ? 156
      : gd.sceneryDetail === 'low'
      ? 140
      : 124;
  const { map: vergeMap, normalMap: vergeNormal } = createVergeTexture(
    theme.id,
    gd.anisotropy,
    gd.useNormalMap
  );
  const vergeMat = new THREE.MeshStandardMaterial({
    map: vergeMap,
    normalMap: vergeNormal ?? undefined,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: theme.id === 'yas_marina' || isStreetCircuit ? 0.68 : isWet ? 0.72 : 0.94,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const vergeMesh = new THREE.Mesh(vergeGeo, vergeMat);
  vergeMesh.receiveShadow = true;
  vergeMesh.updateMatrix();
  vergeMesh.matrixAutoUpdate = false;
  sceneryGroup.add(vergeMesh);

  let gravelMap: THREE.CanvasTexture | null = null;
  let gravelNormal: THREE.CanvasTexture | null = null;
  let gravelMat: THREE.MeshStandardMaterial | null = null;
  if (gravelIndices.length > 0) {
    const gravelTexSet = createGravelTexture(false, gd.anisotropy, gd.useNormalMap);
    gravelMap = gravelTexSet.map;
    gravelNormal = gravelTexSet.normalMap;
    gravelMat = new THREE.MeshStandardMaterial({
      map: gravelMap,
      normalMap: gravelNormal ?? undefined,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.96,
      metalness: 0.02,
      transparent: true,
      alphaTest: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      side: THREE.DoubleSide,
    });
    const gravelMesh = new THREE.Mesh(gravelGeo, gravelMat);
    gravelMesh.receiveShadow = true;
    gravelMesh.updateMatrix();
    gravelMesh.matrixAutoUpdate = false;
    sceneryGroup.add(gravelMesh);
  }

  const terrainMesh = buildTrackTerrainMesh(
    theme.id,
    samplePoints,
    sampleBinormals,
    halfW,
    curbW,
    pitLaneOffset,
    {
      texSize: gd.propTexSize >= 512 ? 512 : 256,
      anisotropy: gd.anisotropy,
      segs: terrainSegs,
      sampleRunoffLeft,
      sampleRunoffRight,
    }
  );
  sceneryGroup.add(terrainMesh);
  sceneryGroup.add(skyDome.mesh);

  // Starting Grid Positions for up to 20 cars (batched into 1 InstancedMesh for grid slot markings)
  const gridPositions: { position: THREE.Vector3; rotation: THREE.Euler }[] = [];
  const gridSlotsInst = new THREE.InstancedMesh(gridMarkGeo, gridMarkMat, 20);
  const gridDummy = new THREE.Object3D();
  for (let carIdx = 0; carIdx < 20; carIdx++) {
    const row = Math.floor(carIdx / 2);
    const col = carIdx % 2;
    const backDist = 11 + row * 7.6 + (col === 1 ? 2.2 : 0);
    const laneOffset = (col === 0 ? -1 : 1) * (halfW * 0.38);

    const distT = (((trackLength - backDist) / trackLength) % 1 + 1) % 1;
    const ptOnSpline = curve.getPointAt(distT);
    const tanOnSpline = curve.getTangentAt(distT).normalize();
    const rightOnSpline = new THREE.Vector3().crossVectors(tanOnSpline, worldUp).normalize();

    const carPos = ptOnSpline.clone().addScaledVector(rightOnSpline, laneOffset);
    carPos.y += 0.15;

    const zAxis = tanOnSpline.clone().normalize();
    const xAxis = new THREE.Vector3().crossVectors(worldUp, zAxis).normalize();
    const yAxis = new THREE.Vector3().crossVectors(zAxis, xAxis).normalize();
    const rotMatrix = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis);
    const rot = new THREE.Euler().setFromRotationMatrix(rotMatrix);

    gridPositions.push({ position: carPos, rotation: rot });

    gridDummy.position.copy(ptOnSpline).addScaledVector(rightOnSpline, laneOffset);
    gridDummy.position.y += 0.04;
    gridDummy.rotation.copy(rot);
    gridDummy.scale.set(1, 1, 1);
    gridDummy.updateMatrix();
    gridSlotsInst.setMatrixAt(carIdx, gridDummy.matrix);
  }
  gridSlotsInst.instanceMatrix.needsUpdate = true;
  gridSlotsInst.matrixAutoUpdate = false;
  gridSlotsInst.computeBoundingSphere();
  sceneryGroup.add(gridSlotsInst);

  // Pit-Box Frame on inner shoulder (-side) along approach to main straight
  const pitPt = curve.getPointAt(pitBoxT);
  const pitTan = curve.getTangentAt(pitBoxT).normalize();
  const pitRight = new THREE.Vector3().crossVectors(pitTan, worldUp).normalize();
  const pitNorm = new THREE.Vector3().crossVectors(pitRight, pitTan).normalize();
  const pitBoxFrame: TrackFrame = {
    point: pitPt,
    tangent: pitTan,
    right: pitRight,
    normal: pitNorm,
  };

  const pitBeaconMats: THREE.MeshBasicMaterial[] = [];
  // Continuous spline-following Pit Lane Asphalt Ribbon, Outer Pit Guardrail, Concrete Divider Wall & Entry/Exit Signage
  {
    const pitSegs = 72;
    const pitRibbonGeo = new THREE.BufferGeometry();
    const pitVerts: number[] = [];
    const pitNorms: number[] = [];
    const pitUvs: number[] = [];
    const pitColors: number[] = [];
    const pitIndices: number[] = [];

    const outerWallGeo = new THREE.BufferGeometry();
    const outerWallVerts: number[] = [];
    const outerWallNorms: number[] = [];
    const outerWallUvs: number[] = [];
    const outerWallIndices: number[] = [];

    const tmpTrackData = {
      samplePoints,
      sampleTangents,
      sampleNormals,
      sampleBinormals,
      samples,
    } as TrackData;

    const samplePitCorridorSurfaceY = (
      tf: TrackFrame,
      metrics: ReturnType<typeof samplePitRibbonMetrics>,
      lat: number,
      extraY: number = 0
    ): number => {
      const roadClampedLat = THREE.MathUtils.clamp(lat, -(halfW + curbW), halfW);
      const roadSurfaceY = tf.point.y + tf.right.y * roadClampedLat + 0.008;
      const pitDeckY = tf.point.y + 0.02;
      return THREE.MathUtils.lerp(roadSurfaceY, pitDeckY, metrics.pitBlend) + extraY;
    };

    const tmpWallUp = new THREE.Vector3();
    const totalLenSpan = (pitConfig.exitOpenEnd - pitConfig.entryOpenStart) * trackLength;
    for (let s = 0; s <= pitSegs; s++) {
      const u = s / pitSegs;
      const t = THREE.MathUtils.lerp(pitConfig.entryOpenStart, pitConfig.exitOpenEnd, u);
      const tf = sampleTrackFrame(tmpTrackData, t);
      const metrics = samplePitRibbonMetrics(halfW, curbW, pitLaneOffset, t, pitConfig);

      const outerEdgeLat = metrics.outerBarrierLat - 0.15;
      const innerEdgeLat = metrics.innerEdgeLat + 0.15;

      const pOuter = tf.point.clone().addScaledVector(tf.right, outerEdgeLat);
      const pInner = tf.point.clone().addScaledVector(tf.right, innerEdgeLat);
      pOuter.y = samplePitCorridorSurfaceY(tf, metrics, outerEdgeLat);
      pInner.y = samplePitCorridorSurfaceY(tf, metrics, innerEdgeLat);

      pitVerts.push(pOuter.x, pOuter.y, pOuter.z, pInner.x, pInner.y, pInner.z);
      pitNorms.push(0, 1, 0, 0, 1, 0);
      pitColors.push(0.92, 0.94, 0.96, 0.92, 0.94, 0.96);
      const vCoord = (u * totalLenSpan) / 9;
      pitUvs.push(0, vCoord, 1, vCoord);

      // Outer Pit Guardrail following outerBarrierLat (connects flush to main track left guardrail at entryStart & exitEnd)
      const wBase = tf.point.clone().addScaledVector(tf.right, metrics.outerBarrierLat);
      const wTrackBaseY =
        tf.point.y +
        tf.right.y * THREE.MathUtils.clamp(metrics.outerBarrierLat, -(halfW + curbW), halfW);
      wBase.y = THREE.MathUtils.lerp(wTrackBaseY, tf.point.y + 0.02, metrics.pitBlend) - 0.02;
      tmpWallUp.copy(tf.normal).lerp(worldUp, metrics.pitBlend).normalize();
      const wTop = wBase.clone().addScaledVector(tmpWallUp, wallH);
      outerWallVerts.push(wBase.x, wBase.y, wBase.z, wTop.x, wTop.y, wTop.z);
      outerWallNorms.push(tmpWallUp.x, tmpWallUp.y, tmpWallUp.z, tmpWallUp.x, tmpWallUp.y, tmpWallUp.z);
      const wallV = (u * totalLenSpan) / 6;
      outerWallUvs.push(0, wallV, 1, wallV);

      if (s < pitSegs) {
        const a = s * 2;
        const b = s * 2 + 1;
        const cIdx = (s + 1) * 2;
        const dIdx = (s + 1) * 2 + 1;
        pitIndices.push(a, b, cIdx, b, dIdx, cIdx);
        outerWallIndices.push(a, b, cIdx, b, dIdx, cIdx);
      }
    }

    pitRibbonGeo.setAttribute('position', new THREE.Float32BufferAttribute(pitVerts, 3));
    pitRibbonGeo.setAttribute('normal', new THREE.Float32BufferAttribute(pitNorms, 3));
    pitRibbonGeo.setAttribute('uv', new THREE.Float32BufferAttribute(pitUvs, 2));
    pitRibbonGeo.setAttribute('color', new THREE.Float32BufferAttribute(pitColors, 3));
    pitRibbonGeo.setIndex(pitIndices);
    pitRibbonGeo.computeVertexNormals();
    pitRibbonGeo.computeBoundingSphere();

    const pitRibbonMesh = new THREE.Mesh(pitRibbonGeo, straightRoadMaterial);
    pitRibbonMesh.receiveShadow = true;
    pitRibbonMesh.updateMatrix();
    pitRibbonMesh.matrixAutoUpdate = false;
    sceneryGroup.add(pitRibbonMesh);

    outerWallGeo.setAttribute('position', new THREE.Float32BufferAttribute(outerWallVerts, 3));
    outerWallGeo.setAttribute('normal', new THREE.Float32BufferAttribute(outerWallNorms, 3));
    outerWallGeo.setAttribute('uv', new THREE.Float32BufferAttribute(outerWallUvs, 2));
    outerWallGeo.setIndex(outerWallIndices);
    outerWallGeo.computeVertexNormals();
    outerWallGeo.computeBoundingSphere();

    const pitOuterWallMesh = new THREE.Mesh(outerWallGeo, wallMaterial);
    pitOuterWallMesh.castShadow = true;
    pitOuterWallMesh.receiveShadow = true;
    pitOuterWallMesh.updateMatrix();
    pitOuterWallMesh.matrixAutoUpdate = false;
    sceneryGroup.add(pitOuterWallMesh);

    // Spline-following Concrete Pit Divider Wall separating Main Track & Pit Straight
    const divSegs = 28;
    const divHalfThick = 0.24;
    const divHeight = 1.05;
    const divGeo = new THREE.BufferGeometry();
    const divVerts: number[] = [];
    const divIndices: number[] = [];
    for (let s = 0; s <= divSegs; s++) {
      const u = s / divSegs;
      const t = THREE.MathUtils.lerp(pitConfig.dividerStart, pitConfig.dividerEnd, u);
      const tf = sampleTrackFrame(tmpTrackData, t);
      const metrics = samplePitRibbonMetrics(halfW, curbW, pitLaneOffset, t, pitConfig);
      const cPt = tf.point.clone().addScaledVector(tf.right, metrics.dividerLat);
      const pitDeckY = tf.point.y + 0.02;
      const trackEdgeY =
        tf.point.y +
        tf.right.y * THREE.MathUtils.clamp(metrics.dividerLat, -(halfW + curbW), -halfW);
      const divBotY = Math.min(pitDeckY, trackEdgeY) - 0.16;
      const divTopY = Math.max(pitDeckY, trackEdgeY) + divHeight;
      const pL = cPt.clone().addScaledVector(tf.right, -divHalfThick);
      const pR = cPt.clone().addScaledVector(tf.right, divHalfThick);
      divVerts.push(
        pL.x, divBotY, pL.z,
        pL.x, divTopY, pL.z,
        pR.x, divTopY, pR.z,
        pR.x, divBotY, pR.z
      );
      if (s < divSegs) {
        const b0 = s * 4;
        const b1 = (s + 1) * 4;
        // Left face (pit side)
        divIndices.push(b0, b0 + 1, b1, b0 + 1, b1 + 1, b1);
        // Top cap
        divIndices.push(b0 + 1, b0 + 2, b1 + 1, b0 + 2, b1 + 2, b1 + 1);
        // Right face (track side)
        divIndices.push(b0 + 2, b0 + 3, b1 + 2, b0 + 3, b1 + 3, b1 + 2);
      }
    }
    divGeo.setAttribute('position', new THREE.Float32BufferAttribute(divVerts, 3));
    divGeo.setIndex(divIndices);
    divGeo.computeVertexNormals();
    divGeo.computeBoundingSphere();

    const pitDividerWallMesh = new THREE.Mesh(
      divGeo,
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.45, metalness: 0.25, side: THREE.DoubleSide })
    );
    pitDividerWallMesh.castShadow = true;
    pitDividerWallMesh.receiveShadow = true;
    pitDividerWallMesh.updateMatrix();
    pitDividerWallMesh.matrixAutoUpdate = false;
    sceneryGroup.add(pitDividerWallMesh);

    // Painted Pit Entry & Pit Exit Guide Markings + Directional Arrows on Asphalt
    const guideMarkMat = new THREE.MeshBasicMaterial({
      color: '#facc15',
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const whiteStripeMat = new THREE.MeshBasicMaterial({
      color: '#f8fafc',
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const arrowGeo = new THREE.BoxGeometry(0.95, 0.02, 2.4);
    const stripeGeo = new THREE.BoxGeometry(0.22, 0.02, 3.6);
    const stripeBasis = new THREE.Matrix4();
    const entryStep = Math.max(0.002, (pitConfig.dividerStart - pitConfig.entryOpenStart) * 0.14);
    const entryGuideTs = [0.14, 0.38, 0.62, 0.86].map((u) =>
      THREE.MathUtils.lerp(pitConfig.entryOpenStart, pitConfig.dividerStart, u)
    );
    entryGuideTs.forEach((gt) => {
      const tf = sampleTrackFrame(tmpTrackData, gt);
      const tfNext = sampleTrackFrame(tmpTrackData, gt + entryStep);
      const m = samplePitRibbonMetrics(halfW, curbW, pitLaneOffset, gt, pitConfig);
      const mNext = samplePitRibbonMetrics(halfW, curbW, pitLaneOffset, gt + entryStep, pitConfig);
      const p0 = tf.point.clone().addScaledVector(tf.right, m.centerLat);
      const p1 = tfNext.point.clone().addScaledVector(tfNext.right, mNext.centerLat);
      p0.y = samplePitCorridorSurfaceY(tf, m, m.centerLat, 0.015);
      p1.y = samplePitCorridorSurfaceY(tfNext, mNext, mNext.centerLat, 0.015);

      const arrow = new THREE.Mesh(arrowGeo, guideMarkMat);
      arrow.position.copy(p0);
      arrow.lookAt(p1);
      sceneryGroup.add(arrow);

      const stripe = new THREE.Mesh(stripeGeo, whiteStripeMat);
      stripe.position
        .copy(tf.point)
        .addScaledVector(tf.right, -halfW + 0.45)
        .addScaledVector(tf.normal, 0.025);
      stripeBasis.makeBasis(tf.right, tf.normal, tf.tangent);
      stripe.quaternion.setFromRotationMatrix(stripeBasis);
      sceneryGroup.add(stripe);
    });

    const exitStep = Math.max(0.002, (pitConfig.exitOpenEnd - pitConfig.dividerEnd) * 0.22);
    const exitGuideTs = [0.24, 0.64].map((u) =>
      THREE.MathUtils.lerp(pitConfig.dividerEnd, pitConfig.exitOpenEnd, u)
    );
    exitGuideTs.forEach((gt) => {
      const tf = sampleTrackFrame(tmpTrackData, gt);
      const tfNext = sampleTrackFrame(tmpTrackData, gt + exitStep);
      const m = samplePitRibbonMetrics(halfW, curbW, pitLaneOffset, gt, pitConfig);
      const mNext = samplePitRibbonMetrics(halfW, curbW, pitLaneOffset, gt + exitStep, pitConfig);
      const p0 = tf.point.clone().addScaledVector(tf.right, m.centerLat);
      const p1 = tfNext.point.clone().addScaledVector(tfNext.right, mNext.centerLat);
      p0.y = samplePitCorridorSurfaceY(tf, m, m.centerLat, 0.015);
      p1.y = samplePitCorridorSurfaceY(tfNext, mNext, mNext.centerLat, 0.015);

      const arrow = new THREE.Mesh(arrowGeo, guideMarkMat);
      arrow.position.copy(p0);
      arrow.lookAt(p1);
      sceneryGroup.add(arrow);
    });

    // Crash Attenuator Noses + Visual Pit Entry / Speed Limit / Pit Exit Signs
    const postStdMat = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.7, roughness: 0.35 });
    const buildPitSign = (
      tPos: number,
      latPos: number,
      title: string,
      sub: string,
      bg: string,
      fg: string,
      acc: string,
      withAttenuator: boolean,
      boardHeight: number = 3.2,
      boardWidth: number = 3.6
    ) => {
      const tf = sampleTrackFrame(tmpTrackData, tPos);
      const m = samplePitRibbonMetrics(halfW, curbW, pitLaneOffset, tPos, pitConfig);
      const basePos = tf.point.clone().addScaledVector(tf.right, latPos);
      const pitBaseY = samplePitCorridorSurfaceY(tf, m, latPos, -0.02);
      if (withAttenuator) {
        const trackSideY =
          tf.point.y +
          tf.right.y * THREE.MathUtils.clamp(latPos, -(halfW + curbW), -halfW) -
          0.02;
        basePos.y = Math.min(pitBaseY, trackSideY);
      } else {
        basePos.y = pitBaseY;
      }
      const yaw = Math.atan2(tf.tangent.x, tf.tangent.z);

      const signGroup = new THREE.Group();
      signGroup.position.copy(basePos);
      signGroup.rotation.set(0, yaw, 0);

      if (withAttenuator) {
        const cushion = new THREE.Mesh(
          new THREE.BoxGeometry(0.95, 1.05, 1.45),
          new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.45 })
        );
        cushion.position.set(0, 0.525, 0);
        const stripeBand = new THREE.Mesh(
          new THREE.BoxGeometry(0.99, 0.32, 1.49),
          new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.5 })
        );
        stripeBand.position.set(0, 0.58, 0);
        signGroup.add(cushion, stripeBand);
      }

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, boardHeight, 8), postStdMat);
      pole.position.set(0, boardHeight * 0.5, 0);
      signGroup.add(pole);

      const tex = createSponsorBannerTexture(title, sub, bg, fg, acc, gd.anisotropy);
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(boardWidth, 1.08, 0.22),
        new THREE.MeshStandardMaterial({
          map: tex,
          emissiveMap: tex,
          emissive: new THREE.Color('#ffffff'),
          emissiveIntensity: skyDome.isNight ? 0.55 : 0.22,
          roughness: 0.35,
        })
      );
      board.position.set(0, boardHeight + 0.3, 0);
      signGroup.add(board);

      const beaconMat = new THREE.MeshBasicMaterial({ color: acc });
      pitBeaconMats.push(beaconMat);
      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 10, 10),
        beaconMat
      );
      beacon.position.set(0, boardHeight + 1.02, 0);
      signGroup.add(beacon);

      sceneryGroup.add(signGroup);
    };

    // 1) Pit Entry Portal Sign just outside the barrier opening lip
    buildPitSign(
      pitConfig.entryOpenStart - 0.002,
      -(halfW + curbW + 1.15),
      '◄ BOXES / PIT IN',
      'ENTRADA DOS BOXES',
      '#064e3b',
      '#ffffff',
      '#22c55e',
      false,
      3.5,
      4.0
    );

    // 2) Pit Fork Attenuator Nose & Speed Limiter Sign at Divider Start
    buildPitSign(
      pitConfig.dividerStart,
      -(halfW + 1.05),
      'PIT LANE 80',
      'LIMITE NOS BOXES',
      '#0f172a',
      '#facc15',
      '#f97316',
      true,
      2.8,
      2.8
    );

    // 3) Pit Exit Attenuator Nose & Exit Sign at Divider End
    buildPitSign(
      pitConfig.dividerEnd,
      -(halfW + 1.05),
      'SAÍDA BOXES ►',
      'RETORNO À PISTA',
      '#0f172a',
      '#ffffff',
      '#38bdf8',
      true,
      2.8,
      3.2
    );

    // 4) Main Track Merge Warning Sign at Pit Exit End
    buildPitSign(
      pitConfig.exitOpenEnd,
      -(halfW + curbW + 1.15),
      'PIT EXIT ▲',
      'ATENÇÃO SAÍDA BOXES',
      '#78350f',
      '#fef08a',
      '#f59e0b',
      false,
      3.2,
      3.4
    );
  }

  // Standing Water Puddles when track is wet (batched into 1 InstancedMesh)
  const waterPuddles: WaterPuddleZone[] = [];
  let puddleMatRef: THREE.MeshStandardMaterial | null = null;
  if (theme.weather === 'rain') {
    const puddleMat = new THREE.MeshStandardMaterial({
      color: '#1e3a8a',
      roughness: 0.08,
      metalness: 0.10,
      envMapIntensity: 0.72,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    puddleMatRef = puddleMat;
    const puddleTs = [0.09, 0.19, 0.31, 0.44, 0.58, 0.71, 0.85];
    const puddleInst = new THREE.InstancedMesh(
      new THREE.CircleGeometry(1, 16),
      puddleMat,
      puddleTs.length
    );
    const puddleBasis = new THREE.Matrix4();
    const puddleRotX = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
    puddleTs.forEach((ptT, idx) => {
      const lat = ((idx % 3) - 1) * (halfW * 0.42);
      const rad = 2.6 + (idx % 2) * 1.0;
      const f = sampleTrackFrame(
        {
          samplePoints,
          sampleTangents,
          sampleNormals,
          sampleBinormals,
          samples,
        } as TrackData,
        ptT
      );
      gridDummy.position
        .copy(f.point)
        .addScaledVector(f.right, lat)
        .addScaledVector(f.normal, 0.032);
      puddleBasis.makeBasis(f.right, f.normal, f.tangent);
      gridDummy.quaternion.setFromRotationMatrix(puddleBasis).multiply(puddleRotX);
      gridDummy.scale.set(rad, rad, 1);
      gridDummy.updateMatrix();
      puddleInst.setMatrixAt(idx, gridDummy.matrix);
      waterPuddles.push({ t: ptT, lateral: lat, radius: rad });
    });
    puddleInst.instanceMatrix.needsUpdate = true;
    puddleInst.matrixAutoUpdate = false;
    puddleInst.computeBoundingSphere();
    sceneryGroup.add(puddleInst);
  }

  const sceneryBuild = buildThemeScenery(
    theme.id,
    sceneryGroup,
    curve,
    samples,
    samplePoints,
    sampleTangents,
    sampleBinormals,
    sampleNormals,
    sampleRunoffLeft,
    sampleRunoffRight,
    sampleHalfWidthLeft,
    sampleHalfWidthRight,
    curvVecs,
    targetSpeeds,
    stepDist,
    halfW,
    curbW,
    pitBoxT,
    pitLaneOffset,
    pitBoxFrame,
    gd,
    skyDome.isNight,
    eraOptions?.eraYear,
    eraOptions?.playerLivery,
    terrainMesh,
    gantryLedMats,
    pitBeaconMats,
    puddleMatRef,
    theme.weather
  );

  if (bridgePierColliders.length > 0) {
    sceneryBuild.buildingColliders.push(...bridgePierColliders);
  }

  // Place 3D Race Start Marshal beside grid pole / start gantry platform outside right barrier
  const startMarshalRig = sceneryBuild.startMarshalRig;
  const startRight = new THREE.Vector3().crossVectors(startTangent, worldUp).normalize();
  const marshalLatDist = halfW + curbW + sampleRunoffRight[0] + 1.55;
  const marshalPos = startPt
    .clone()
    .addScaledVector(startRight, marshalLatDist)
    .addScaledVector(startTangent, -1.6);
  const marshalTerrainY = sampleTerrainMeshFootprintRange(
    terrainMesh,
    theme.id,
    marshalPos.x,
    marshalPos.z,
    0,
    samplePoints,
    halfW,
    curbW,
    sampleBinormals,
    pitLaneOffset,
    sampleRunoffLeft,
    sampleRunoffRight
  ).centerY;
  marshalPos.y = marshalTerrainY;
  startMarshalRig.group.position.copy(marshalPos);
  startMarshalRig.group.lookAt(startPt.clone().addScaledVector(startTangent, -12));
  sceneryGroup.add(startMarshalRig.group);
  applyPerfVisibilityToObject(sceneryGroup);

  const setRacingLineVisible = (visible: boolean) => {
    racingLineMesh.visible = visible;
  };

  const updateRacingLine = (
    playerSpeed: number,
    playerT: number,
    timeSec: number,
    cornersOnly = false
  ) => {
    if (!racingLineMesh.visible) return;
    racingLineUniforms.uPlayerSpeed.value = Math.max(0, playerSpeed);
    racingLineUniforms.uPlayerT.value = ((playerT % 1) + 1) % 1;
    racingLineUniforms.uTime.value = timeSec;
    racingLineUniforms.uCornersOnly.value = cornersOnly ? 1.0 : 0.0;
  };

  // Track all textures & materials whose anisotropy/normal/env intensity adjust live
  const trackTextures: THREE.Texture[] = [
    asphaltMap,
    cautionAsphaltMap,
    curbMap,
    wallMap,
    vergeMap,
    finishLineTex,
    gridSlotTex,
    signTex,
    ...sceneryBuild.anisoTextures,
  ];
  if (asphaltNormal) trackTextures.push(asphaltNormal);
  if (asphaltRough) trackTextures.push(asphaltRough);
  if (curbNormal) trackTextures.push(curbNormal);
  if (wallNormal) trackTextures.push(wallNormal);
  if (vergeNormal) trackTextures.push(vergeNormal);
  if (gravelMap) trackTextures.push(gravelMap);
  if (gravelNormal) trackTextures.push(gravelNormal);

  const normalMatList: { mat: THREE.MeshStandardMaterial; baseScale: number }[] = [
    { mat: straightRoadMaterial, baseScale: 0.72 },
    { mat: curveCautionRoadMaterial, baseScale: 0.72 },
    { mat: curbMaterial, baseScale: 0.75 },
    { mat: wallMaterial, baseScale: 0.85 },
    { mat: vergeMat, baseScale: 0.55 },
    ...(gravelMat && gravelNormal ? [{ mat: gravelMat, baseScale: 0.75 }] : []),
    ...sceneryBuild.normalMatList,
  ];

  const applyLiveGraphicsProfile: TrackData['applyLiveGraphicsProfile'] = (profile) => {
    for (let i = 0; i < trackTextures.length; i++) {
      const tex = trackTextures[i];
      if (tex.anisotropy !== profile.anisotropy) {
        tex.anisotropy = profile.anisotropy;
        tex.needsUpdate = true;
      }
    }
    const nScale = profile.useNormalMap ? 1 : 0;
    for (let i = 0; i < normalMatList.length; i++) {
      const entry = normalMatList[i];
      entry.mat.normalScale.set(entry.baseScale * nScale, entry.baseScale * nScale);
    }
    straightRoadMaterial.envMapIntensity = (isWet ? 1.25 : 0.72) * Math.max(0.5, profile.envIntensity);
    curveCautionRoadMaterial.envMapIntensity = straightRoadMaterial.envMapIntensity;
    wallMaterial.envMapIntensity = (isStreetCircuit ? 0.5 : 1.0) * Math.max(0.5, profile.envIntensity);
    signMesh.visible = theme.id !== 'interlagos' && (profile.advertisingLevel ?? 'high') !== 'off';
    sceneryBuild.applyLiveGraphicsProfile(profile);
  };

  const dispose = () => {
    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();
    const disposedTexs = new Set<THREE.Texture>();

    const disposeMat = (m: THREE.Material) => {
      if (!m || m.userData?.isSharedGlbResource || m.userData?.isSharedMaterial || disposedMats.has(m)) return;
      disposedMats.add(m);
      const anyM = m as unknown as Record<string, unknown>;
      for (const key of [
        'map',
        'normalMap',
        'bumpMap',
        'roughnessMap',
        'metalnessMap',
        'clearcoatNormalMap',
        'emissiveMap',
        'alphaMap',
        'aoMap',
      ]) {
        const val = anyM[key];
        if (val && typeof (val as THREE.Texture).dispose === 'function') {
          const t = val as THREE.Texture;
          if (
            !t.userData?.isSharedTexture &&
            !t.userData?.isSharedGlbResource &&
            !disposedTexs.has(t)
          ) {
            disposedTexs.add(t);
            t.dispose();
          }
        }
      }
      m.dispose();
    };

    const disposeObj = (root: THREE.Object3D) => {
      root.traverse((obj) => {
        if (obj.userData?.characterLodEntry) {
          unregisterCharacterLod(obj);
        }
        const mesh = obj as THREE.Mesh;
        if (
          mesh.geometry &&
          !mesh.geometry.userData?.isSharedGlbResource &&
          !mesh.geometry.userData?.isSharedGeometry &&
          !disposedGeos.has(mesh.geometry)
        ) {
          disposedGeos.add(mesh.geometry);
          mesh.geometry.dispose();
        }
        if (mesh.material) {
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach(disposeMat);
          } else {
            disposeMat(mesh.material);
          }
        }
      });
    };

    disposeObj(roadMesh);
    disposeObj(curbsMesh);
    disposeObj(guardrailsMesh);
    disposeObj(finishLineMesh);
    disposeObj(racingLineMesh);
    disposeObj(sceneryGroup);
    skyDome.dispose();
    trackTextures.forEach((t) => {
      if (
        !t.userData?.isSharedTexture &&
        !t.userData?.isSharedGlbResource &&
        !disposedTexs.has(t)
      ) {
        disposedTexs.add(t);
        t.dispose();
      }
    });
  };

  return {
    theme,
    curve,
    samples,
    samplePoints,
    sampleTangents,
    sampleNormals,
    sampleBinormals,
    sampleBankings,
    sampleRunoffLeft,
    sampleRunoffRight,
    sampleBumpAmp,
    sampleGripMap,
    targetSpeeds,
    roadWidth,
    curbWidth: curbW,
    trackLength,
    gridPositions,
    sceneryGroup,
    roadMesh,
    curbsMesh,
    guardrailsMesh,
    finishLineMesh,
    racingLineMesh,
    pitBoxT,
    pitLaneOffset,
    pitBoxFrame,
    pitCorridor: pitConfig,
    pitCrewRig: sceneryBuild.pitCrewRig,
    startMarshalRig,
    grandstandPositions: sceneryBuild.grandstandPositions,
    waterBarrels: sceneryBuild.waterBarrels,
    waterPuddles,
    buildingColliders: sceneryBuild.buildingColliders,
    skyDome,
    setRacingLineVisible,
    updateRacingLine,
    setMarshalFlagColor: sceneryBuild.setMarshalFlagColor,
    setStartLights,
    setStartMarshalMode: sceneryBuild.setStartMarshalMode,
    updateTrackAtmosphere: sceneryBuild.updateTrackAtmosphere,
    applyLiveGraphicsProfile,
    dispose,
  };
}

interface SceneryBuildResult {
  pitCrewRig: PitCrewRig;
  startMarshalRig: StartMarshalRig;
  grandstandPositions: THREE.Vector3[];
  waterBarrels: WaterBarrelCollider[];
  buildingColliders: BuildingCollider[];
  anisoTextures: THREE.Texture[];
  normalMatList: { mat: THREE.MeshStandardMaterial; baseScale: number }[];
  setMarshalFlagColor: (flag: RaceFlagStatus) => void;
  setStartMarshalMode: (mode: 'prep' | 'lights' | 'go' | 'checkered' | 'idle') => void;
  updateTrackAtmosphere: (timeSec: number, celebrationLevel: number, camera?: THREE.Camera) => void;
  applyLiveGraphicsProfile: (profile: {
    anisotropy: number;
    envIntensity: number;
    enableTreeShadows: boolean;
    useNormalMap: boolean;
    lodDistanceScale: number;
    advertisingLevel?: AdvertisingLevel;
    advertisingDensityRatio?: number;
    advertisingMobilePitOnly?: boolean;
  }) => void;
}

function buildThemeScenery(
  themeId: string,
  group: THREE.Group,
  curve: THREE.CatmullRomCurve3,
  samples: number,
  samplePoints: THREE.Vector3[],
  sampleTangents: THREE.Vector3[],
  sampleBinormals: THREE.Vector3[],
  sampleNormals: THREE.Vector3[],
  sampleRunoffLeft: number[],
  sampleRunoffRight: number[],
  sampleHalfWidthLeft: number[],
  sampleHalfWidthRight: number[],
  curvVecs: THREE.Vector3[],
  targetSpeeds: number[],
  stepDist: number,
  halfW: number,
  curbW: number,
  pitBoxT: number,
  pitLaneOffset: number,
  pitBoxFrame: TrackFrame,
  gd: TrackGraphicsDetailOptions,
  isNight: boolean,
  eraYear?: string,
  playerLivery?: TeamLiveryDef,
  terrainMesh?: THREE.Mesh,
  gantryLedMats?: THREE.MeshStandardMaterial[],
  pitBeaconMats?: THREE.MeshBasicMaterial[],
  puddleMat?: THREE.MeshStandardMaterial | null,
  weatherOverride?: TrackTheme['weather']
): SceneryBuildResult {
  const baseTheme = TRACK_THEMES[themeId] || TRACK_THEMES.interlagos;
  const theme: TrackTheme = weatherOverride
    ? { ...baseTheme, weather: weatherOverride }
    : baseTheme;
  const eraOptions: BuildTrackOptions | undefined =
    eraYear || playerLivery ? { eraYear, playerLivery } : undefined;
  const parsedEraMatch = eraYear?.match(/\d{4}/);
  const parsedEraYear = parsedEraMatch ? Number(parsedEraMatch[0]) : null;
  const isHistoricEra = Boolean(parsedEraYear && parsedEraYear <= 1994);
  const buildingColliders: BuildingCollider[] = [];
  const pitConfig = getPitCorridorConfig(themeId);
  const checker = createTrackClearanceChecker(
    samplePoints,
    sampleBinormals,
    halfW,
    curbW,
    pitLaneOffset,
    sampleRunoffLeft,
    sampleRunoffRight,
    pitConfig
  );
  const getRunoff = (tVal: number, side: number) => {
    const idx = Math.floor((((tVal % 1) + 1) % 1) * samples) % samples;
    return side < 0 ? sampleRunoffLeft[idx] : sampleRunoffRight[idx];
  };
  const meshTerrainRange = (wx: number, wz: number, r: number) =>
    sampleTerrainMeshFootprintRange(
      terrainMesh,
      themeId,
      wx,
      wz,
      r,
      samplePoints,
      halfW,
      curbW,
      sampleBinormals,
      pitLaneOffset,
      sampleRunoffLeft,
      sampleRunoffRight
    );
  const meshTerrainY = (wx: number, wz: number) => meshTerrainRange(wx, wz, 0).centerY;
  const isNearScenicLake = (wx: number, wz: number) =>
    themeId !== 'monaco' &&
    themeId !== 'marina_bay' &&
    themeId !== 'zandvoort' &&
    themeId !== 'yas_marina' &&
    themeId !== 'spa' &&
    themeId !== 'cota' &&
    themeId !== 'imola' &&
    themeId !== 'montreal' &&
    themeId !== 'nurburgring' &&
    Math.hypot(wx + 140, wz - 195) < 68;
  const dummy = new THREE.Object3D();
  const worldUp = new THREE.Vector3(0, 1, 0);
  const zForward = new THREE.Vector3(0, 0, 1);
  const xRight = new THREE.Vector3(1, 0, 0);
  const tmpVec = new THREE.Vector3();
  const freezeStatic = (obj: THREE.Object3D) => {
    obj.updateMatrix();
    obj.matrixAutoUpdate = false;
  };
  const _beamHead = new THREE.Vector3();
  const _beamTarget = new THREE.Vector3();
  const _beamDir = new THREE.Vector3();
  const _coneDownAxis = new THREE.Vector3(0, -1, 0);
  const createFloodlightPoolMaterial = (maxOpacity: number) =>
    new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color('#fef3c7') },
        uOpacity: { value: maxOpacity },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 localPos = vec4(position, 1.0);
          #ifdef USE_INSTANCING
            localPos = instanceMatrix * localPos;
          #endif
          gl_Position = projectionMatrix * modelViewMatrix * localPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          float dist = clamp(length(vUv - vec2(0.5)) * 2.0, 0.0, 1.0);
          float falloff = pow(1.0 - dist, 2.2) * smoothstep(1.0, 0.52, dist);
          float alpha = uOpacity * falloff;
          if (alpha < 0.001) discard;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      toneMapped: false,
    });
  const createFloodlightBeamMaterial = (maxOpacity: number) =>
    new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color('#fef3c7') },
        uOpacity: { value: maxOpacity },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vViewNormal;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 localPos = vec4(position, 1.0);
          vec3 objNormal = normal;
          #ifdef USE_INSTANCING
            localPos = instanceMatrix * localPos;
            vec3 c0 = instanceMatrix[0].xyz;
            vec3 c1 = instanceMatrix[1].xyz;
            vec3 c2 = instanceMatrix[2].xyz;
            mat3 invTransInst = mat3(
              c0 / max(dot(c0, c0), 1e-6),
              c1 / max(dot(c1, c1), 1e-6),
              c2 / max(dot(c2, c2), 1e-6)
            );
            objNormal = invTransInst * objNormal;
          #endif
          vec4 mvPosition = modelViewMatrix * localPos;
          vViewNormal = normalize(normalMatrix * objNormal);
          vViewDir = normalize(-mvPosition.xyz);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;
        varying vec3 vViewNormal;
        varying vec3 vViewDir;
        void main() {
          float topFade = smoothstep(1.0, 0.86, vUv.y);
          float bottomFade = smoothstep(0.08, 0.56, vUv.y);
          float edgeFade = pow(abs(dot(normalize(vViewNormal), normalize(vViewDir))), 2.4);
          float alpha = uOpacity * topFade * bottomFade * edgeFade;
          if (alpha < 0.001) discard;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.FrontSide,
      toneMapped: false,
    });
  const brazilFlagTex = createBrazilianFlagTexture();
  const anisoTextures: THREE.Texture[] = [brazilFlagTex];
  const normalMatList: { mat: THREE.MeshStandardMaterial; baseScale: number }[] = [];
  const treeShadowMeshes: THREE.InstancedMesh[] = [];
  const fineDetailChunks: { obj: THREE.Object3D; center: THREE.Vector3; maxDist: number }[] = [];
  const nightLightAnchors: THREE.Vector3[] = [];
  const vegetationLodChunks: {
    center: THREE.Vector3;
    radius: number;
    highObjs: THREE.Object3D[];
    medObjs: THREE.Object3D[];
    lowObjs: THREE.Object3D[];
    highDist: number;
    medDist: number;
    maxDist: number;
  }[] = [];
  let currentLodScale = gd.lodDistanceScale;
  let adLevelState: AdvertisingLevel = gd.advertisingLevel ?? 'high';
  let adDensityState = gd.advertisingDensityRatio ?? 0.6;
  let adMobilePitOnlyState = Boolean(gd.advertisingMobilePitOnly);
  const useAtlasAds = true;
  const legacyAdMeshes: THREE.Object3D[] = [];

  interface AdBoardSpec {
    matrix: THREE.Matrix4;
    slotIdx: number;
    pos: THREE.Vector3;
    tier: 0 | 1 | 2 | 3;
    supportMatrices: THREE.Matrix4[];
  }
  const adSpecs: AdBoardSpec[] = [];
  const adBasis = new THREE.Matrix4();
  const adXAxis = new THREE.Vector3();
  const adYAxis = new THREE.Vector3();
  const adZAxis = new THREE.Vector3();
  const adQuat = new THREE.Quaternion();
  const BASE_AD_W = 6.5;
  const BASE_AD_H = 1.12;
  const BASE_AD_D = 0.22;

  const pushAdBoardSpec = (
    centerPos: THREE.Vector3,
    xDir: THREE.Vector3,
    upDir: THREE.Vector3,
    width: number,
    height: number,
    depth: number,
    slotIdx: number,
    tier: 0 | 1 | 2 | 3,
    supports?: { pos: THREE.Vector3; height: number; thickness?: number }[]
  ) => {
    adXAxis.copy(xDir);
    if (adXAxis.lengthSq() < 1e-6) return;
    adXAxis.normalize();
    adZAxis.crossVectors(adXAxis, upDir);
    if (adZAxis.lengthSq() < 1e-6) return;
    adZAxis.normalize();
    adYAxis.crossVectors(adZAxis, adXAxis).normalize();
    if (adYAxis.y < 0) {
      adXAxis.negate();
      adZAxis.negate();
      adYAxis.negate();
    }
    adBasis.makeBasis(adXAxis, adYAxis, adZAxis);
    adQuat.setFromRotationMatrix(adBasis);
    dummy.position.copy(centerPos);
    dummy.quaternion.copy(adQuat);
    dummy.scale.set(width / BASE_AD_W, height / BASE_AD_H, depth / BASE_AD_D);
    dummy.updateMatrix();
    const boardMat = dummy.matrix.clone();

    const supMats: THREE.Matrix4[] = [];
    if (supports && supports.length > 0) {
      for (let s = 0; s < supports.length; s++) {
        const sup = supports[s];
        const th = sup.thickness ?? 1.0;
        dummy.position.copy(sup.pos);
        dummy.quaternion.copy(adQuat);
        dummy.scale.set(th, sup.height, th);
        dummy.updateMatrix();
        supMats.push(dummy.matrix.clone());
      }
    }

    adSpecs.push({
      matrix: boardMat,
      slotIdx,
      pos: centerPos.clone(),
      tier,
      supportMatrices: supMats,
    });
  };

  // 1. Curve-following Tire Barriers stacked cleanly flush along outer barriers
  const tireBarrierGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.92, 12);
  const tireBarrierMat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.08 });
  const tireTransforms: { pos: THREE.Vector3; rotY: number; color: THREE.Color }[] = [];
  const tireStackCenters: {
    pos: THREE.Vector3;
    baseY: number;
    tan: THREE.Vector3;
    right: THREE.Vector3;
    sideSign: -1 | 1;
  }[] = [];
  const occupiedBarrierWindows: { idx: number; side: number }[] = [];
  const colRed = new THREE.Color('#dc2626');
  const colWhite = new THREE.Color('#f8fafc');
  const colYellow = new THREE.Color('#eab308');

  const sampleCurveBarrierFrame = (centerIdx: number, arcOffsetM: number, sideSign: -1 | 1) => {
    const fIdx = (((centerIdx + arcOffsetM / stepDist) % samples) + samples) % samples;
    const i0 = Math.floor(fIdx) % samples;
    const i1 = (i0 + 1) % samples;
    const frac = fIdx - Math.floor(fIdx);
    const p = samplePoints[i0].clone().lerp(samplePoints[i1], frac);
    const t = sampleTangents[i0].clone().lerp(sampleTangents[i1], frac).normalize();
    const r = sampleBinormals[i0].clone().lerp(sampleBinormals[i1], frac).normalize();
    const rSide = THREE.MathUtils.lerp(
      sideSign < 0 ? sampleRunoffLeft[i0] : sampleRunoffRight[i0],
      sideSign < 0 ? sampleRunoffLeft[i1] : sampleRunoffRight[i1],
      frac
    );
    return { p, t, r, rSide, idx: i0 };
  };

  let placedTireClusters = 0;
  for (let i = 8; i < samples - 8; i += 13) {
    if (placedTireClusters >= 16) break;
    const tCur = i / samples;
    const curv = curvVecs[i];
    if (curv.length() > 0.13) {
      const right = sampleBinormals[i];
      const outerSign: -1 | 1 = curv.dot(right) > 0 ? -1 : 1;
      const rOuter = outerSign < 0 ? sampleRunoffLeft[i] : sampleRunoffRight[i];

      if (outerSign === -1 && (tCur >= 0.835 || tCur <= 0.015)) continue;

      if (themeId !== 'monaco' && rOuter >= 1.2) {
        let clusterValid = false;
        const centerFrame = sampleCurveBarrierFrame(i, 0, outerSign);
        const centerDist = halfW + curbW + centerFrame.rSide - 0.56;
        const centerYaw = Math.atan2(centerFrame.t.x, centerFrame.t.z);
        for (let tRow = -3; tRow <= 3; tRow++) {
          const sf = sampleCurveBarrierFrame(i, tRow * 1.15, outerSign);
          if (sf.rSide < 1.0) continue;
          const sfT = sf.idx / samples;
          if (outerSign === -1 && (sfT >= 0.855 || sfT <= 0.02)) continue;
          const tireDist = halfW + curbW + sf.rSide - 0.56;
          const bPos = sf.p.clone().addScaledVector(sf.r, outerSign * tireDist);
          bPos.y = sf.p.y + sf.r.y * (outerSign * tireDist) + 0.44;
          const colDarkTire = new THREE.Color('#1f2937');
          const c = isHistoricEra
            ? Math.abs(tRow) % 3 === 0
              ? colDarkTire
              : Math.abs(tRow) % 2 === 0
              ? themeId === 'interlagos'
                ? colYellow
                : colRed
              : colWhite
            : Math.abs(tRow) % 2 === 0
            ? themeId === 'interlagos'
              ? colYellow
              : colRed
            : colWhite;
          tireTransforms.push({ pos: bPos, rotY: Math.atan2(sf.t.x, sf.t.z), color: c });
          clusterValid = true;
        }
        if (clusterValid) {
          const stackCenter = centerFrame.p.clone().addScaledVector(centerFrame.r, outerSign * centerDist);
          const stackCenterY = centerFrame.p.y + centerFrame.r.y * (outerSign * centerDist);
          buildingColliders.push({
            x: stackCenter.x,
            z: stackCenter.z,
            halfW: 0.54,
            halfD: 3.95,
            rotY: centerYaw,
            height: 1.05,
            radius: 4.1,
            y: stackCenterY,
            label: 'Barreira de Pneus',
          });
          tireStackCenters.push({
            pos: stackCenter,
            baseY: stackCenterY,
            tan: centerFrame.t,
            right: centerFrame.r,
            sideSign: outerSign,
          });
          occupiedBarrierWindows.push({ idx: i, side: outerSign });
          placedTireClusters++;
        }
      }
    }
  }

  if (tireTransforms.length > 0) {
    const tireBarrierInst = new THREE.InstancedMesh(
      tireBarrierGeo,
      tireBarrierMat,
      tireTransforms.length
    );
    tireTransforms.forEach((tb, idx) => {
      dummy.position.copy(tb.pos);
      dummy.rotation.set(0, tb.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      tireBarrierInst.setMatrixAt(idx, dummy.matrix);
      tireBarrierInst.setColorAt(idx, tb.color);
    });
    tireBarrierInst.instanceMatrix.needsUpdate = true;
    if (tireBarrierInst.instanceColor) tireBarrierInst.instanceColor.needsUpdate = true;
    tireBarrierInst.computeBoundingSphere();
    freezeStatic(tireBarrierInst);
    group.add(tireBarrierInst);
  }

  // 1B. Braking Distance Marker Boards (200m, 150m, 100m, 50m) anchored backward from real corner turn-in points
  const postMat = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.72, roughness: 0.3 });
  const tex200 = createDistanceBoardTexture('200', gd.anisotropy);
  const tex150 = createDistanceBoardTexture('150', gd.anisotropy);
  const tex100 = createDistanceBoardTexture('100', gd.anisotropy);
  const tex50 = createDistanceBoardTexture('50', gd.anisotropy);
  anisoTextures.push(tex200, tex150, tex100, tex50);
  const boardGeo = new THREE.BoxGeometry(1.75, 1.15, 0.14);
  const boardLegGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.0, 6);
  const makeBoardMat = (tex: THREE.CanvasTexture) =>
    new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: isNight ? 0.42 : 0.08,
      roughness: 0.42,
      metalness: 0.08,
    });
  const mat200 = makeBoardMat(tex200);
  const mat150 = makeBoardMat(tex150);
  const mat100 = makeBoardMat(tex100);
  const mat50 = makeBoardMat(tex50);

  const boardLegMatrices: THREE.Matrix4[] = [];
  const panelMatricesByDist: Record<'200' | '150' | '100' | '50', THREE.Matrix4[]> = {
    '200': [],
    '150': [],
    '100': [],
    '50': [],
  };

  // Detect heavy braking zones by finding local speed drops ahead of corners and stepping BACKWARD 200/150/100/50m
  const decalBasis = new THREE.Matrix4();
  const decalFlatRot = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
  const skidMatrices: THREE.Matrix4[] = [];
  let lastTurnInIdx = -40;
  const checkAheadSteps = Math.max(8, Math.round(75 / stepDist));
  const checkBackSteps = Math.max(8, Math.round(95 / stepDist));

  for (let i = 15; i < samples - 15; i++) {
    if (i - lastTurnInIdx < Math.max(24, Math.round(180 / stepDist))) continue;
    const apexIdx = (i + Math.round(28 / stepDist)) % samples;
    const approachIdx = (i - checkBackSteps + samples) % samples;
    const dropRatio = targetSpeeds[approachIdx] - targetSpeeds[apexIdx];
    const isTurnIn =
      targetSpeeds[approachIdx] > 64 &&
      targetSpeeds[apexIdx] < 53 &&
      dropRatio > 18 &&
      targetSpeeds[i] <= targetSpeeds[(i - 2 + samples) % samples] - 0.5 &&
      targetSpeeds[(i + checkAheadSteps) % samples] <= targetSpeeds[i];

    if (!isTurnIn) continue;
    lastTurnInIdx = i;

    const aheadCurve = curvVecs[(i + Math.round(36 / stepDist)) % samples];
    const boardSide = aheadCurve.dot(sampleBinormals[i]) > 0 ? -1 : 1;
    const offsets: { distM: number; key: '200' | '150' | '100' | '50' }[] = [
      ...(targetSpeeds[approachIdx] > 76 ? [{ distM: 200, key: '200' as const }] : []),
      { distM: 150, key: '150' },
      { distM: 100, key: '100' },
      { distM: 50, key: '50' },
    ];

    offsets.forEach(({ distM, key }) => {
      const stepsBack = Math.round(distM / stepDist);
      const bIdx = ((i - stepsBack) % samples + samples) % samples;
      const bT = bIdx / samples;
      if (boardSide === -1 && bT >= 0.84) return;
      const bPt = samplePoints[bIdx];
      const bTan = sampleTangents[bIdx];
      const bRight = sampleBinormals[bIdx];
      const bRunoff = boardSide < 0 ? sampleRunoffLeft[bIdx] : sampleRunoffRight[bIdx];
      const boardDist = halfW + curbW + bRunoff + TRACK_CORRIDOR_MARGIN + 1.1;

      const basePos = tmpVec.copy(bPt).addScaledVector(bRight, boardSide * boardDist);
      if (!checker.canPlace(basePos.x, basePos.z, 0.9, TRACK_CORRIDOR_MARGIN)) return;
      checker.registerFootprint(basePos.x, basePos.z, 0.9);
      basePos.y = bPt.y + bRight.y * (boardSide * boardDist);
      const boardYaw = Math.atan2(-bTan.x, -bTan.z);

      dummy.position.set(basePos.x, basePos.y + 1.65, basePos.z);
      dummy.rotation.set(0, boardYaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      panelMatricesByDist[key].push(dummy.matrix.clone());

      buildingColliders.push({
        x: basePos.x,
        z: basePos.z,
        halfW: 0.9,
        halfD: 0.22,
        rotY: boardYaw,
        height: 2.3,
        radius: 1.05,
        y: basePos.y,
        label: `Placa de ${key}m`,
      });

      const legTerrain = meshTerrainRange(basePos.x, basePos.z, 0.9);
      const legBottomY = Math.min(basePos.y, legTerrain.minY) - 0.5;
      const legTopY = basePos.y + 1.65;
      const legH = Math.max(1.8, legTopY - legBottomY);
      const sideCos = Math.cos(boardYaw);
      const sideSin = Math.sin(boardYaw);
      for (const lx of [-0.55, 0.55]) {
        dummy.position.set(
          basePos.x + lx * sideCos,
          legBottomY + legH * 0.5,
          basePos.z - lx * sideSin
        );
        dummy.rotation.set(0, boardYaw, 0);
        dummy.scale.set(1, legH, 1);
        dummy.updateMatrix();
        boardLegMatrices.push(dummy.matrix.clone());
      }
    });

    // Rubber lockup & threshold braking tire streaks along the final 135m..14m braking approach
    const skidStartBack = Math.round(135 / stepDist);
    const skidEndBack = Math.round(14 / stepDist);
    for (let sb = skidStartBack; sb >= skidEndBack; sb -= 2) {
      const sIdx = ((i - sb) % samples + samples) % samples;
      const pt = samplePoints[sIdx];
      const tan = sampleTangents[sIdx];
      const right = sampleBinormals[sIdx];
      const norm = sampleNormals[sIdx];
      const approachLatBias = -boardSide * 0.85;
      decalBasis.makeBasis(right, norm, tan);
      for (const trackSide of [-1.05, 1.05]) {
        dummy.position
          .copy(pt)
          .addScaledVector(right, approachLatBias + trackSide)
          .addScaledVector(norm, 0.03);
        dummy.quaternion.setFromRotationMatrix(decalBasis).multiply(decalFlatRot);
        dummy.scale.set(0.38, 5.8, 1);
        dummy.updateMatrix();
        skidMatrices.push(dummy.matrix.clone());
      }
    }
  }

  const addBoardPanelInst = (mats: THREE.Matrix4[], mat: THREE.Material) => {
    if (mats.length === 0) return;
    const inst = new THREE.InstancedMesh(boardGeo, mat, mats.length);
    mats.forEach((m, idx) => inst.setMatrixAt(idx, m));
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    freezeStatic(inst);
    group.add(inst);
  };
  addBoardPanelInst(panelMatricesByDist['200'], mat200);
  addBoardPanelInst(panelMatricesByDist['150'], mat150);
  addBoardPanelInst(panelMatricesByDist['100'], mat100);
  addBoardPanelInst(panelMatricesByDist['50'], mat50);

  if (boardLegMatrices.length > 0) {
    const legInst = new THREE.InstancedMesh(boardLegGeo, postMat, boardLegMatrices.length);
    boardLegMatrices.forEach((m, idx) => legInst.setMatrixAt(idx, m));
    legInst.instanceMatrix.needsUpdate = true;
    legInst.computeBoundingSphere();
    freezeStatic(legInst);
    group.add(legInst);
  }

  // 1C. Track Surface Micro-Details: Braking Zone Skid Marks, Drainage Grates, TecPro Barriers & Safety Cones
  if (skidMatrices.length > 0) {
    const skidInst = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        color: '#030712',
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
      skidMatrices.length
    );
    skidMatrices.forEach((m, idx) => skidInst.setMatrixAt(idx, m));
    skidInst.instanceMatrix.needsUpdate = true;
    skidInst.computeBoundingSphere();
    freezeStatic(skidInst);
    group.add(skidInst);
  }

  // Drainage grates along road shoulders + TecPro energy-absorbing barriers flush against outer barriers
  const grateMatrices: THREE.Matrix4[] = [];
  const tecproTransforms: { pos: THREE.Vector3; yaw: number; isRed: boolean }[] = [];
  for (let i = 4; i < samples; i += 7) {
    const pt = samplePoints[i];
    const tan = sampleTangents[i];
    const right = sampleBinormals[i];
    const norm = sampleNormals[i];
    const yaw = Math.atan2(tan.x, tan.z);
    const side = i % 14 === 4 ? 1 : -1;
    const edgeHalfW = side < 0 ? sampleHalfWidthLeft[i] : sampleHalfWidthRight[i];
    decalBasis.makeBasis(right, norm, tan);
    dummy.position
      .copy(pt)
      .addScaledVector(right, side * (edgeHalfW - 0.35))
      .addScaledVector(norm, 0.022);
    dummy.quaternion.setFromRotationMatrix(decalBasis);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    grateMatrices.push(dummy.matrix.clone());

    const tCur = i / samples;
    if (curvVecs[i].length() > 0.16 && i % 14 === 4) {
      const outer: -1 | 1 = curvVecs[i].dot(right) > 0 ? -1 : 1;
      const rOuter = outer < 0 ? sampleRunoffLeft[i] : sampleRunoffRight[i];
      const overlapsTireCluster = occupiedBarrierWindows.some((occ) => {
        if (occ.side !== outer) return false;
        const dIdx = Math.min(Math.abs(i - occ.idx), samples - Math.abs(i - occ.idx));
        return dIdx * stepDist < 11.5;
      });
      if (!overlapsTireCluster && !(outer === -1 && (tCur >= 0.835 || tCur <= 0.015)) && rOuter >= 0.9) {
        const centerFrame = sampleCurveBarrierFrame(i, 0, outer);
        const centerDist = halfW + curbW + centerFrame.rSide - 0.52;
        const centerYaw = Math.atan2(centerFrame.t.x, centerFrame.t.z);
        let placedAnyTec = false;
        for (let b = -2; b <= 2; b++) {
          const sf = sampleCurveBarrierFrame(i, b * 1.4, outer);
          if (sf.rSide < 0.85) continue;
          const sfT = sf.idx / samples;
          if (outer === -1 && (sfT >= 0.855 || sfT <= 0.02)) continue;
          const tecDist = halfW + curbW + sf.rSide - 0.52;
          const tpPos = sf.p.clone().addScaledVector(sf.r, outer * tecDist);
          tpPos.y = sf.p.y + sf.r.y * (outer * tecDist) + 0.50;
          tecproTransforms.push({
            pos: tpPos,
            yaw: Math.atan2(sf.t.x, sf.t.z),
            isRed: Math.abs(b) % 2 === 0,
          });
          placedAnyTec = true;
        }
        if (placedAnyTec) {
          const tecCenter = centerFrame.p.clone().addScaledVector(centerFrame.r, outer * centerDist);
          const tecCenterY = centerFrame.p.y + centerFrame.r.y * (outer * centerDist);
          buildingColliders.push({
            x: tecCenter.x,
            z: tecCenter.z,
            halfW: 0.44,
            halfD: 3.48,
            rotY: centerYaw,
            height: 1.08,
            radius: 3.6,
            y: tecCenterY,
            label: 'Barreira TecPro',
          });
        }
      }
    }
  }
  if (grateMatrices.length > 0 && gd.enableDetailProps) {
    const grateInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.42, 0.036, 0.95),
      new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.75, roughness: 0.35 }),
      grateMatrices.length
    );
    grateMatrices.forEach((m, idx) => grateInst.setMatrixAt(idx, m));
    grateInst.instanceMatrix.needsUpdate = true;
    grateInst.computeBoundingSphere();
    freezeStatic(grateInst);
    group.add(grateInst);
  }

  // Structural steel H-posts anchoring Armco/FIA barriers behind the outer barrier line (sector-chunked for LOD culling)
  if (gd.enableDetailProps) {
    const SECTOR_COUNT = 6;
    const postBuckets: { pos: THREE.Vector3; mat: THREE.Matrix4 }[][] = Array.from(
      { length: SECTOR_COUNT },
      () => []
    );
    const postGeo = new THREE.BoxGeometry(0.14, themeId === 'monaco' ? 1.55 : 1.18, 0.14);
    const postStep = gd.sceneryDetail === 'extreme' || gd.sceneryDetail === 'ultra' ? 4 : 6;
    for (let i = 0; i < samples; i += postStep) {
      const t = i / samples;
      // Skip Monaco Louis II tunnel zone
      if (themeId === 'monaco' && t >= 0.505 && t <= 0.590) continue;
      const pt = samplePoints[i];
      const tan = sampleTangents[i];
      const right = sampleBinormals[i];
      const normal = sampleNormals[i];
      const yaw = Math.atan2(tan.x, tan.z);
      const secIdx = Math.min(SECTOR_COUNT - 1, Math.floor(t * SECTOR_COUNT));
      for (const side of [-1, 1]) {
        if (side === -1 && t >= pitConfig.entryOpenStart && t <= pitConfig.exitOpenEnd) continue;
        const rSide = side < 0 ? sampleRunoffLeft[i] : sampleRunoffRight[i];
        const postDist = halfW + curbW + rSide + 0.18;
        const pPos = pt
          .clone()
          .addScaledVector(right, side * postDist)
          .addScaledVector(normal, themeId === 'monaco' ? 0.78 : 0.6);
        dummy.position.copy(pPos);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        postBuckets[secIdx].push({ pos: pPos, mat: dummy.matrix.clone() });
      }
    }
    postBuckets.forEach((bucket) => {
      if (bucket.length === 0) return;
      const pInst = new THREE.InstancedMesh(postGeo, postMat, bucket.length);
      const center = new THREE.Vector3();
      bucket.forEach((b, idx) => {
        pInst.setMatrixAt(idx, b.mat);
        center.add(b.pos);
      });
      center.divideScalar(bucket.length);
      pInst.instanceMatrix.needsUpdate = true;
      pInst.computeBoundingSphere();
      freezeStatic(pInst);
      group.add(pInst);
      fineDetailChunks.push({ obj: pInst, center, maxDist: 230 });
    });
  }
  if (tecproTransforms.length > 0) {
    const tecInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.82, 1.02, 1.32),
      new THREE.MeshStandardMaterial({ roughness: 0.52 }),
      tecproTransforms.length
    );
    const tpColRed = new THREE.Color(themeId === 'yas_marina' ? '#0284c7' : '#dc2626');
    const tpColWhite = new THREE.Color('#f8fafc');
    tecproTransforms.forEach((tp, idx) => {
      dummy.position.copy(tp.pos);
      dummy.rotation.set(0, tp.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      tecInst.setMatrixAt(idx, dummy.matrix);
      tecInst.setColorAt(idx, tp.isRed ? tpColRed : tpColWhite);
    });
    tecInst.instanceMatrix.needsUpdate = true;
    if (tecInst.instanceColor) tecInst.instanceColor.needsUpdate = true;
    tecInst.computeBoundingSphere();
    freezeStatic(tecInst);
    group.add(tecInst);
  }

  // Orange safety cones hugging outer pit shoulder & divider noses (strictly clear of driving line)
  const coneGeo = new THREE.ConeGeometry(0.24, 0.68, 8);
  const coneMat = new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.45 });
  const coneTs = [
    THREE.MathUtils.lerp(pitConfig.entryOpenStart, pitConfig.dividerStart, 0.29),
    THREE.MathUtils.lerp(pitConfig.entryOpenStart, pitConfig.dividerStart, 0.58),
    THREE.MathUtils.lerp(pitConfig.entryOpenStart, pitConfig.dividerStart, 0.85),
    THREE.MathUtils.lerp(pitConfig.dividerEnd, pitConfig.exitOpenEnd, 0.24),
    THREE.MathUtils.lerp(pitConfig.dividerEnd, pitConfig.exitOpenEnd, 0.67),
  ];
  const coneInst = new THREE.InstancedMesh(coneGeo, coneMat, coneTs.length);
  coneTs.forEach((ct, idx) => {
    const cf = sampleTrackFrame(
      { samplePoints, sampleTangents, sampleNormals, sampleBinormals, samples } as TrackData,
      ct
    );
    const m = samplePitRibbonMetrics(halfW, curbW, pitLaneOffset, ct, pitConfig);
    const lat = m.outerBarrierLat + 0.42;
    const cPos = cf.point.clone().addScaledVector(cf.right, lat);
    const roadClampedLat = THREE.MathUtils.clamp(lat, -(halfW + curbW), halfW);
    const roadSurfaceY = cf.point.y + cf.right.y * roadClampedLat + 0.008;
    const cY = THREE.MathUtils.lerp(roadSurfaceY, cf.point.y + 0.02, m.pitBlend);
    dummy.position.set(cPos.x, cY + 0.34, cPos.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    coneInst.setMatrixAt(idx, dummy.matrix);
    buildingColliders.push({
      x: cPos.x,
      z: cPos.z,
      halfW: 0.35,
      halfD: 0.35,
      rotY: 0,
      height: 0.7,
      radius: 0.38,
      y: cY,
      isCircle: true,
      label: 'Cone de Segurança',
    });
  });
  coneInst.instanceMatrix.needsUpdate = true;
  coneInst.computeBoundingSphere();
  freezeStatic(coneInst);
  group.add(coneInst);

  // 2. Trackside Pit-Lane Apron, Garage Complex, Control Tower & Animated Pit Crew
  // Project pit apron/garage coordinates onto the corresponding spline t so pit road, garages, tower & mechanics
  // sit flush at spline asphalt elevation (+0.02m clearance) on sloped pit straights like Interlagos & Spa.
  const pitApronOrigin = pitBoxFrame.point
    .clone()
    .addScaledVector(pitBoxFrame.right, pitLaneOffset);
  const pitApronOriginY = pitBoxFrame.point.y + 0.02;
  const centerPitSampleIdx = Math.round(pitBoxT * samples) % samples;
  const pitSearchRad = Math.max(18, Math.ceil(115 / Math.max(1, stepDist)));

  const sampleSplinePitDeckWorldY = (wx: number, wz: number): number => {
    let bestSq = Infinity;
    let bestT = pitBoxT;
    for (let off = -pitSearchRad; off <= pitSearchRad; off++) {
      const i0 = (centerPitSampleIdx + off + samples) % samples;
      const i1 = (i0 + 1) % samples;
      const a = samplePoints[i0];
      const b = samplePoints[i1];
      const abx = b.x - a.x;
      const abz = b.z - a.z;
      const lenSq = abx * abx + abz * abz;
      const u =
        lenSq > 1e-6
          ? THREE.MathUtils.clamp(((wx - a.x) * abx + (wz - a.z) * abz) / lenSq, 0, 1)
          : 0;
      const cx = a.x + abx * u;
      const cz = a.z + abz * u;
      const dSq = (wx - cx) * (wx - cx) + (wz - cz) * (wz - cz);
      if (dSq < bestSq) {
        bestSq = dSq;
        bestT = ((i0 + u) / samples) % 1;
      }
    }
    return curve.getPointAt(bestT).y + 0.02;
  };

  const pitHorizontalFwd = new THREE.Vector3(pitBoxFrame.tangent.x, 0, pitBoxFrame.tangent.z);
  if (pitHorizontalFwd.lengthSq() < 1e-6) pitHorizontalFwd.copy(zForward);
  else pitHorizontalFwd.normalize();
  const pitHorizontalRight = new THREE.Vector3().crossVectors(pitHorizontalFwd, worldUp).normalize();

  const samplePitLocalDeltaY = (lx: number, lz: number): number => {
    const wx = pitApronOrigin.x - pitHorizontalRight.x * lx + pitHorizontalFwd.x * lz;
    const wz = pitApronOrigin.z - pitHorizontalRight.z * lx + pitHorizontalFwd.z * lz;
    return sampleSplinePitDeckWorldY(wx, wz) - pitApronOriginY;
  };

  const warpGeoToPitSlope = (
    geo: THREE.BufferGeometry,
    localXCenter: number,
    zCenter: number = 0
  ) => {
    const posAttr = geo.attributes.position;
    for (let vi = 0; vi < posAttr.count; vi++) {
      const vx = posAttr.getX(vi);
      const vy = posAttr.getY(vi);
      const vz = posAttr.getZ(vi);
      const dy = samplePitLocalDeltaY(localXCenter + vx, zCenter + vz);
      posAttr.setY(vi, vy + dy);
    }
    posAttr.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    return geo;
  };

  const pitApronGroup = new THREE.Group();
  const pitLen = 64;
  const pitRoadMesh = new THREE.Mesh(
    warpGeoToPitSlope(new THREE.BoxGeometry(7.2, 0.18, pitLen, 1, 1, 20), 0, 0),
    new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.78 })
  );
  pitRoadMesh.position.set(0, -0.094, 0);
  pitRoadMesh.receiveShadow = true;

  // Deep concrete terrace foundation under the entire pit apron & garages so high-elevation pit straights never float
  const pitTerraceBase = new THREE.Mesh(
    warpGeoToPitSlope(new THREE.BoxGeometry(20.4, 24.0, pitLen + 14.0, 1, 1, 20), 7.2, 4.0),
    new THREE.MeshStandardMaterial({
      color: theme.id === 'monaco' || theme.id === 'marina_bay' ? '#334155' : '#475569',
      roughness: 0.88,
    })
  );
  pitTerraceBase.position.set(7.2, -12.06, 4.0);
  pitTerraceBase.receiveShadow = true;
  freezeStatic(pitTerraceBase);
  pitApronGroup.add(pitTerraceBase);

  const pitLineMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.45 });
  const pitBoxSideDyF = samplePitLocalDeltaY(0, 3.25);
  const pitBoxSideDyR = samplePitLocalDeltaY(0, -3.25);
  const pitBoxSideMidY = 0.012 + 0.5 * (pitBoxSideDyF + pitBoxSideDyR);
  const pitBoxPitch = -Math.atan2(pitBoxSideDyF - pitBoxSideDyR, 6.5);
  const pitBoxLinesGeo = mergeStaticParts([
    {
      geo: new THREE.BoxGeometry(3.5, 0.014, 0.28),
      pos: [0, 0.012 + samplePitLocalDeltaY(0, 3.25), 3.25],
    },
    {
      geo: new THREE.BoxGeometry(3.5, 0.014, 0.22),
      pos: [0, 0.012 + samplePitLocalDeltaY(0, -3.25), -3.25],
    },
    {
      geo: new THREE.BoxGeometry(0.22, 0.014, 6.7),
      pos: [-1.64, pitBoxSideMidY, 0],
      rot: [pitBoxPitch, 0, 0],
    },
    {
      geo: new THREE.BoxGeometry(0.22, 0.014, 6.7),
      pos: [1.64, pitBoxSideMidY, 0],
      rot: [pitBoxPitch, 0, 0],
    },
  ]);
  const pitBoxLines = new THREE.Mesh(pitBoxLinesGeo ?? new THREE.BoxGeometry(0.01, 0.01, 0.01), pitLineMat);

  // Team Pit Garage Building with chamfered bays, overhanging pit canopy eave & structural steel beams
  const makeBeveledCapGeo = (w: number, h: number, d: number, bevel = 0.16): THREE.BufferGeometry => {
    const hw = Math.max(0.1, w * 0.5 - bevel);
    const hd = Math.max(0.1, d * 0.5 - bevel);
    const s = new THREE.Shape();
    s.moveTo(-hw, -hd);
    s.lineTo(hw, -hd);
    s.lineTo(hw, hd);
    s.lineTo(-hw, hd);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {
      depth: Math.max(0.05, h - bevel * 2),
      steps: 1,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
    });
    g.rotateX(Math.PI / 2);
    g.center();
    return g;
  };
  const steelBeamMat = new THREE.MeshStandardMaterial({
    color: '#334155',
    roughness: 0.36,
    metalness: 0.68,
  });
  const concreteTrimMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    roughness: 0.65,
    metalness: 0.12,
  });

  const garageBody = new THREE.Mesh(
    warpGeoToPitSlope(new THREE.BoxGeometry(8.5, 5.4, 68, 1, 1, 24), 8.6, 0),
    new THREE.MeshStandardMaterial({
      color: isHistoricEra ? '#d6d3d1' : '#e2e8f0',
      roughness: isHistoricEra ? 0.72 : 0.48,
      metalness: 0.08,
    })
  );
  garageBody.position.set(8.6, 2.7, 0);
  garageBody.castShadow = true;
  garageBody.receiveShadow = true;

  // Chamfered overhanging pit roof eave extending over the pit lane bays (7 sloped bay canopy modules)
  const garageRoof = new THREE.InstancedMesh(
    makeBeveledCapGeo(11.6, 0.72, 10.12, 0.2),
    new THREE.MeshStandardMaterial({
      color: isHistoricEra ? '#991b1b' : '#dc2626',
      roughness: isHistoricEra ? 0.62 : 0.35,
    }),
    7
  );
  // Chamfered concrete plinth along garage base (7 sloped bay plinth modules)
  const garagePlinth = new THREE.InstancedMesh(
    makeBeveledCapGeo(9.1, 0.62, 9.9, 0.14),
    concreteTrimMat,
    7
  );
  for (let bIdx = 0; bIdx < 7; bIdx++) {
    const zBay = -30.15 + bIdx * 10.05;
    const roofDy = samplePitLocalDeltaY(7.6, zBay);
    const roofPitch = -Math.atan2(
      samplePitLocalDeltaY(7.6, zBay + 4.8) - samplePitLocalDeltaY(7.6, zBay - 4.8),
      9.6
    );
    dummy.position.set(7.6, 5.65 + roofDy, zBay);
    dummy.rotation.set(roofPitch, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    garageRoof.setMatrixAt(bIdx, dummy.matrix);

    const plinthZ = -29.4 + bIdx * 9.8;
    const plinthDy = samplePitLocalDeltaY(8.6, plinthZ);
    const plinthPitch = -Math.atan2(
      samplePitLocalDeltaY(8.6, plinthZ + 4.6) - samplePitLocalDeltaY(8.6, plinthZ - 4.6),
      9.2
    );
    dummy.position.set(8.6, 0.21 + plinthDy, plinthZ);
    dummy.rotation.set(plinthPitch, 0, 0);
    dummy.updateMatrix();
    garagePlinth.setMatrixAt(bIdx, dummy.matrix);
  }
  garageRoof.instanceMatrix.needsUpdate = true;
  garagePlinth.instanceMatrix.needsUpdate = true;
  garageRoof.computeBoundingSphere();
  garagePlinth.computeBoundingSphere();

  // Structural steel cantilevered I-beams (vigas) under the overhanging pit canopy + bay pillars (chanfros)
  const bayPillarInst = new THREE.InstancedMesh(makeBeveledCapGeo(0.55, 5.3, 0.65, 0.08), concreteTrimMat, 8);
  const pitRoofBeamInst = new THREE.InstancedMesh(new THREE.BoxGeometry(3.4, 0.32, 0.28), steelBeamMat, 8);
  for (let pIdx = 0; pIdx < 8; pIdx++) {
    const zOff = -28 + pIdx * 8;
    const pillarDy = samplePitLocalDeltaY(4.32, zOff);
    dummy.position.set(4.32, 2.65 + pillarDy, zOff);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    bayPillarInst.setMatrixAt(pIdx, dummy.matrix);

    const beamDy = samplePitLocalDeltaY(3.2, zOff);
    dummy.position.set(3.2, 5.2 + beamDy, zOff);
    dummy.rotation.set(0, 0, -0.14);
    dummy.updateMatrix();
    pitRoofBeamInst.setMatrixAt(pIdx, dummy.matrix);
  }
  bayPillarInst.instanceMatrix.needsUpdate = true;
  pitRoofBeamInst.instanceMatrix.needsUpdate = true;
  bayPillarInst.computeBoundingSphere();
  pitRoofBeamInst.computeBoundingSphere();
  freezeStatic(bayPillarInst);
  freezeStatic(pitRoofBeamInst);
  pitApronGroup.add(bayPillarInst, pitRoofBeamInst);

  // Dark recessed garage bay doors batched into 1 InstancedMesh (facing -X toward pit lane)
  const bayMat = new THREE.MeshStandardMaterial({ color: '#090d16', roughness: 0.6 });
  const bayInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.25, 3.6, 5.6), bayMat, 7);
  for (let bIdx = 0; bIdx < 7; bIdx++) {
    const zBay = -24 + bIdx * 8;
    const bayDy = samplePitLocalDeltaY(4.32, zBay);
    dummy.position.set(4.32, 1.85 + bayDy, zBay);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    bayInst.setMatrixAt(bIdx, dummy.matrix);
  }
  bayInst.instanceMatrix.needsUpdate = true;
  freezeStatic(bayInst);
  pitApronGroup.add(bayInst);

  const pitBoxLiveries = getPitBoxLiveries(
    isHistoricEra,
    eraOptions?.playerLivery,
    eraOptions?.eraYear
  );
  const playerBoxLivery = pitBoxLiveries[3];

  const pitHeaderTex = createSponsorBannerTexture(
    isHistoricEra
      ? `BOXES · ${eraOptions?.eraYear || 'HISTÓRICO'} · ${playerBoxLivery.sponsors.primary}`
      : `PADDOCK & PIT LANE · ${playerBoxLivery.sponsors.primary}`,
    isHistoricEra
      ? `${playerBoxLivery.teamName.toUpperCase()} · ${playerBoxLivery.engine}`
      : `${playerBoxLivery.teamName.toUpperCase()} · ${playerBoxLivery.engine}`,
    isHistoricEra ? '#991b1b' : '#0f172a',
    '#ffffff',
    playerBoxLivery.colors.accent || '#38bdf8',
    gd.anisotropy
  );
  anisoTextures.push(pitHeaderTex);
  const pitSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, 1.5, 18),
    new THREE.MeshStandardMaterial({
      map: pitHeaderTex,
      emissiveMap: pitHeaderTex,
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: isNight ? 0.65 : isHistoricEra ? 0.03 : 0.24,
      roughness: isHistoricEra ? 0.58 : 0.3,
    })
  );
  pitSign.position.set(3.4, 4.95 + samplePitLocalDeltaY(3.4, 0), 0);

  // Team-branded garage bay header boards & interior garage wall banners across all 7 pit bays
  // (Uses cached 1024x512 shared textures — includes 80s & 90s sponsors/motors in Story Mode)
  const bayHeaderGeo = new THREE.BoxGeometry(0.18, 0.72, 5.5);
  const bayWallGeo = new THREE.BoxGeometry(0.08, 2.7, 5.2);
  for (let bIdx = 0; bIdx < 7; bIdx++) {
    const zBay = -24 + bIdx * 8;
    const bayDy = samplePitLocalDeltaY(4.10, zBay);
    const bayLivery = pitBoxLiveries[bIdx];
    const headerTex = getCachedPitBoxBoardTexture(bayLivery, 'header', gd.anisotropy);
    const headerMat = new THREE.MeshStandardMaterial({
      map: headerTex,
      roughness: isHistoricEra ? 0.54 : 0.32,
      metalness: isHistoricEra ? 0.08 : 0.2,
      emissiveMap: isNight && !isHistoricEra ? headerTex : null,
      emissive: isNight && !isHistoricEra ? new THREE.Color('#ffffff') : new THREE.Color('#000000'),
      emissiveIntensity: isNight && !isHistoricEra ? 0.28 : 0,
    });
    const headerMesh = new THREE.Mesh(bayHeaderGeo, headerMat);
    headerMesh.position.set(4.10, 4.02 + bayDy, zBay);
    freezeStatic(headerMesh);
    pitApronGroup.add(headerMesh);

    if (gd.enableDetailProps || bIdx === 3) {
      const wallTex = getCachedPitBoxBoardTexture(bayLivery, 'garage_wall', gd.anisotropy);
      const wallMat = new THREE.MeshStandardMaterial({
        map: wallTex,
        roughness: isHistoricEra ? 0.62 : 0.4,
        metalness: 0.1,
      });
      const wallMesh = new THREE.Mesh(bayWallGeo, wallMat);
      wallMesh.position.set(4.16, 1.85 + bayDy, zBay);
      freezeStatic(wallMesh);
      pitApronGroup.add(wallMesh);
    }
  }

  if (gd.enableDetailProps) {
    // Pit-wall telemetry/timing shelter stands & team sponsor gantry boards inside pit apron
    const wallScreenMat = new THREE.MeshStandardMaterial({
      color: '#020617',
      emissive: new THREE.Color('#38bdf8'),
      emissiveIntensity: isHistoricEra ? 0.25 : 1.25,
      roughness: 0.2,
    });
    const standAwningMat = new THREE.MeshStandardMaterial({
      color: isHistoricEra ? '#334155' : '#1e293b',
      roughness: 0.42,
      metalness: 0.45,
    });
    const standGantryGeo = new THREE.BoxGeometry(0.1, 0.72, 4.1);
    const standPostParts: { geo: THREE.BufferGeometry; pos: [number, number, number] }[] = [];
    const standRoofParts: { geo: THREE.BufferGeometry; pos: [number, number, number] }[] = [];
    const timingMonitorParts: { geo: THREE.BufferGeometry; pos: [number, number, number] }[] = [];
    [-14, 0, 14].forEach((sz, sIdx) => {
      const standDy = samplePitLocalDeltaY(-2.55, sz);
      standPostParts.push({
        geo: new THREE.BoxGeometry(0.22, 2.25, 0.22),
        pos: [-2.55, 1.12 + standDy, sz],
      });
      standRoofParts.push({
        geo: new THREE.BoxGeometry(1.4, 0.14, 4.6),
        pos: [-2.55, 2.28 + standDy, sz],
      });
      const standLivery = pitBoxLiveries[sIdx === 1 ? 3 : sIdx === 0 ? 1 : 5];
      const standTex = getCachedPitBoxBoardTexture(standLivery, 'gantry', gd.anisotropy);
      const standBanner = new THREE.Mesh(
        standGantryGeo,
        new THREE.MeshStandardMaterial({
          map: standTex,
          roughness: isHistoricEra ? 0.56 : 0.34,
          metalness: 0.15,
        })
      );
      standBanner.position.set(-2.52, 2.66 + standDy, sz);
      freezeStatic(standBanner);
      markPerfCategory(standBanner, 'buildings');
      pitApronGroup.add(standBanner);

      if (!isHistoricEra) {
        timingMonitorParts.push({
          geo: new THREE.BoxGeometry(0.08, 0.56, 1.35),
          pos: [-2.45, 1.48 + standDy, sz],
        });
      }
    });
    const mergedStandPosts = mergeStaticParts(standPostParts);
    if (mergedStandPosts) {
      const m = new THREE.Mesh(mergedStandPosts, steelBeamMat);
      freezeStatic(m);
      markPerfCategory(m, 'buildings');
      pitApronGroup.add(m);
    }
    const mergedStandRoofs = mergeStaticParts(standRoofParts);
    if (mergedStandRoofs) {
      const m = new THREE.Mesh(mergedStandRoofs, standAwningMat);
      freezeStatic(m);
      markPerfCategory(m, 'buildings');
      pitApronGroup.add(m);
    }
    const mergedTimingMonitors = mergeStaticParts(timingMonitorParts);
    if (mergedTimingMonitors) {
      const m = new THREE.Mesh(mergedTimingMonitors, wallScreenMat);
      freezeStatic(m);
      markPerfCategory(m, 'buildings');
      pitApronGroup.add(m);
    }
  }

  // Race Control Observation Tower (simple concrete/painted steel timing tower in historic eras)
  const towerDy = samplePitLocalDeltaY(10.2, 38);
  const towerFacadeTex = isHistoricEra
    ? createModernFacadeTexture('#475569', '#d6d3d1', '#b45309', false)
    : createModernFacadeTexture('#1e293b', '#0ea5e9', '#facc15', isNight);
  towerFacadeTex.anisotropy = gd.anisotropy;
  anisoTextures.push(towerFacadeTex);
  const towerBase = new THREE.Mesh(
    new THREE.BoxGeometry(6.2, 15, 6.2),
    new THREE.MeshStandardMaterial({
      map: towerFacadeTex,
      roughness: isHistoricEra ? 0.72 : 0.42,
      metalness: isHistoricEra ? 0.12 : 0.25,
    })
  );
  towerBase.position.set(10.2, 7.5 + towerDy, 38);
  towerBase.castShadow = true;
  towerBase.receiveShadow = true;
  const towerConcreteGeo = mergeStaticParts([
    { geo: makeBeveledCapGeo(7.2, 1.3, 7.2, 0.22), pos: [10.2, 0.45 + towerDy, 38] },
    { geo: makeBeveledCapGeo(7.8, 0.45, 7.8, 0.14), pos: [10.2, 12.4 + towerDy, 38] },
  ]);
  const towerConcreteMesh = new THREE.Mesh(
    towerConcreteGeo ?? makeBeveledCapGeo(7.2, 1.3, 7.2, 0.22),
    concreteTrimMat
  );
  const towerGlass = new THREE.Mesh(
    new THREE.BoxGeometry(6.9, 3.4, 6.9),
    new THREE.MeshStandardMaterial({
      color: isHistoricEra ? '#1e293b' : '#0f172a',
      roughness: isHistoricEra ? 0.35 : 0.16,
      metalness: isHistoricEra ? 0.18 : 0.28,
      envMapIntensity: isHistoricEra ? 0.42 : 0.7,
      emissive: isNight && !isHistoricEra ? '#0369a1' : '#000000',
      emissiveIntensity: isNight && !isHistoricEra ? 0.35 : 0,
    })
  );
  towerGlass.position.set(10.2, 14.2 + towerDy, 38);
  const towerSteelParts: { geo: THREE.BufferGeometry; pos: [number, number, number] }[] = [
    { geo: makeBeveledCapGeo(8.8, 0.65, 8.8, 0.22), pos: [10.2, 16.1 + towerDy, 38] },
    { geo: new THREE.CylinderGeometry(0.08, 0.16, 4.2, 8), pos: [10.2, 18.4 + towerDy, 38] },
  ];
  for (const sx of [-3.15, 3.15]) {
    for (const sz of [-3.15, 3.15]) {
      towerSteelParts.push({
        geo: new THREE.BoxGeometry(0.38, 15.8, 0.38),
        pos: [10.2 + sx, 7.9 + towerDy, 38 + sz],
      });
    }
  }
  const towerSteelMesh = new THREE.Mesh(
    mergeStaticParts(towerSteelParts) ?? makeBeveledCapGeo(8.8, 0.65, 8.8, 0.22),
    steelBeamMat
  );

  const pitBuildingParts = [
    garageBody,
    garageRoof,
    garagePlinth,
    pitSign,
    towerBase,
    towerConcreteMesh,
    towerGlass,
    towerSteelMesh,
  ];
  markPerfCategory(bayPillarInst, 'buildings');
  markPerfCategory(pitRoofBeamInst, 'buildings');
  markPerfCategory(bayInst, 'buildings');
  pitBuildingParts.forEach((p) => {
    markPerfCategory(p, 'buildings');
  });
  const staticPitParts = [
    pitRoadMesh,
    pitBoxLines,
    ...pitBuildingParts,
  ];
  staticPitParts.forEach((p) => {
    freezeStatic(p);
    pitApronGroup.add(p);
  });

  const pitCrewRig = buildPitCrewRig(gd.maxAnimatedCrew, playerBoxLivery);
  anisoTextures.push(pitCrewRig.lollipopStopTex, pitCrewRig.lollipopGoTex);
  pitCrewRig.group.position.set(0, samplePitLocalDeltaY(0, 0), 0);
  pitApronGroup.add(pitCrewRig.group);

  const pitWorldPos = pitApronOrigin.clone();
  pitWorldPos.y = pitApronOriginY;
  pitApronGroup.position.copy(pitWorldPos);
  pitApronGroup.quaternion.setFromUnitVectors(zForward, pitHorizontalFwd);
  group.add(pitApronGroup);
  checker.registerFootprint(pitWorldPos.x, pitWorldPos.z, 14);

  // Register solid colliders for the full Pit Garage & Race Control Tower structures (local +X = -pitHorizontalRight)
  const pitYaw = Math.atan2(pitHorizontalFwd.x, pitHorizontalFwd.z);
  const localXToWorld = pitHorizontalRight.clone().negate();
  const garPos = pitWorldPos.clone().addScaledVector(localXToWorld, 8.6);
  checker.registerFootprint(garPos.x, garPos.z, 12);
  const garGround = meshTerrainRange(garPos.x, garPos.z, 34.0);
  let minGarDeckY = pitWorldPos.y;
  let maxGarDeckY = pitWorldPos.y;
  for (let gz = -34; gz <= 34; gz += 8.5) {
    const dY = pitApronOriginY + samplePitLocalDeltaY(8.6, gz);
    if (dY < minGarDeckY) minGarDeckY = dY;
    if (dY > maxGarDeckY) maxGarDeckY = dY;
  }
  const garBaseY = Math.min(garGround.minY, minGarDeckY);
  buildingColliders.push({
    x: garPos.x,
    z: garPos.z,
    halfW: 4.25,
    halfD: 34.0,
    rotY: pitYaw,
    height: 6.0 + Math.max(0, maxGarDeckY - garBaseY),
    radius: 34.4,
    y: garBaseY,
    label: 'Boxes F1',
  });
  const towerPos = pitWorldPos
    .clone()
    .addScaledVector(localXToWorld, 10.2)
    .addScaledVector(pitHorizontalFwd, 38);
  checker.registerFootprint(towerPos.x, towerPos.z, 5.0);
  const towerPadGround = meshTerrainRange(towerPos.x, towerPos.z, 4.5);
  const towerDeckY = pitApronOriginY + towerDy;
  const towerBaseY = Math.min(towerPadGround.minY, towerDeckY);
  buildingColliders.push({
    x: towerPos.x,
    z: towerPos.z,
    halfW: 3.25,
    halfD: 3.25,
    rotY: pitYaw,
    height: 15.0 + Math.max(0, towerDeckY - towerBaseY),
    radius: 4.8,
    y: towerBaseY,
    label: 'Torre de Controle',
  });

  if (useAtlasAds) {
    // Pit Garage canopy fascia boards facing pit lane & main straight (tier 0)
    const pitFasciaZs = isHistoricEra ? [-16, 16] : [-24, -8, 8, 24];
    pitFasciaZs.forEach((lz, fIdx) => {
      const fDy = samplePitLocalDeltaY(1.74, lz);
      const fPos = pitWorldPos
        .clone()
        .addScaledVector(localXToWorld, 1.74)
        .addScaledVector(pitBoxFrame.tangent, lz)
        .addScaledVector(worldUp, 5.66 + fDy);
      pushAdBoardSpec(fPos, pitBoxFrame.tangent, worldUp, 7.4, 1.04, 0.2, fIdx, 0, [
        { pos: fPos.clone().addScaledVector(pitBoxFrame.tangent, -2.5).addScaledVector(worldUp, -0.35), height: 0.72, thickness: 0.9 },
        { pos: fPos.clone().addScaledVector(pitBoxFrame.tangent, 2.5).addScaledVector(worldUp, -0.35), height: 0.72, thickness: 0.9 },
      ]);
    });

    // Control Tower trackside sponsor banner (tier 2)
    const towerBannerPos = towerPos
      .clone()
      .addScaledVector(localXToWorld, -4.02)
      .addScaledVector(worldUp, 12.42 + towerDeckY - towerPos.y);
    pushAdBoardSpec(towerBannerPos, pitBoxFrame.tangent, worldUp, 5.6, 1.06, 0.22, 1, 2, [
      { pos: towerBannerPos.clone().addScaledVector(pitBoxFrame.tangent, -1.8), height: 0.85, thickness: 0.9 },
      { pos: towerBannerPos.clone().addScaledVector(pitBoxFrame.tangent, 1.8), height: 0.85, thickness: 0.9 },
    ]);
  }
  void pitBoxT;

  // 3. Distant Scenic Mountain Horizon Ring (Sculpted ridgeline silhouettes strictly outside real circuit perimeter)
  let minTrackX = Infinity, maxTrackX = -Infinity, minTrackZ = Infinity, maxTrackZ = -Infinity;
  for (let i = 0; i < samplePoints.length; i++) {
    const p = samplePoints[i];
    if (p.x < minTrackX) minTrackX = p.x;
    if (p.x > maxTrackX) maxTrackX = p.x;
    if (p.z < minTrackZ) minTrackZ = p.z;
    if (p.z > maxTrackZ) maxTrackZ = p.z;
  }
  const mtnCenterX = (minTrackX + maxTrackX) * 0.5;
  const mtnCenterZ = (minTrackZ + maxTrackZ) * 0.5;
  let trackMaxHorizonRad = 360;
  for (let i = 0; i < samplePoints.length; i++) {
    const d = Math.hypot(samplePoints[i].x - mtnCenterX, samplePoints[i].z - mtnCenterZ);
    if (d > trackMaxHorizonRad) trackMaxHorizonRad = d;
  }
  const mountainBaseRad = Math.max(920, trackMaxHorizonRad + 560);
  const mountainCount =
    themeId === 'marina_bay' || themeId === 'zandvoort' || themeId === 'montreal'
      ? 0
      : themeId === 'monaco'
      ? 16
      : 26;
  if (mountainCount > 0) {
    const mountainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.03,
      flatShading: false,
    });
    const mtnInst = new THREE.InstancedMesh(
      createSculptedMountainGeometry(themeId),
      mountainMat,
      mountainCount
    );
    let placedMtns = 0;
    for (let m = 0; m < mountainCount; m++) {
      // In Monaco, place coastal Alps strictly on the landward North/West arc, leaving Port Hercule open to the sea
      const angle =
        themeId === 'monaco'
          ? Math.PI + 0.08 + (m / Math.max(1, mountainCount - 1)) * (Math.PI - 0.16)
          : (m / mountainCount) * Math.PI * 2;
      const hScale = 0.72 + ((m * 37) % 10) * 0.1;
      const sxScale = 1.1 + (m % 2) * 0.35;
      const szScale = 1.1 + ((m + 1) % 2) * 0.35;
      const mtnFootprintR = 138 * 1.48 * 1.48 * Math.max(sxScale, szScale);
      let dist = Math.max(mountainBaseRad, trackMaxHorizonRad + mtnFootprintR + 220) + (m % 3) * 95;
      let mx = mtnCenterX + Math.cos(angle) * dist;
      let mz = mtnCenterZ + Math.sin(angle) * dist;
      const isMountainFootprintClear = (cx: number, cz: number): boolean => {
        if (isPointInTrackLoop(cx, cz, samplePoints)) return false;
        if (!checker.isClearOfTrackCorridor(cx, cz, mtnFootprintR, 140)) return false;
        const probeR = mtnFootprintR * 0.55;
        for (let k = 0; k < 8; k++) {
          const ka = (k / 8) * Math.PI * 2;
          const px = cx + Math.cos(ka) * probeR;
          const pz = cz + Math.sin(ka) * probeR;
          if (isPointInTrackLoop(px, pz, samplePoints)) return false;
          if (!checker.isClearOfTrackCorridor(px, pz, 0, 140)) return false;
        }
        return true;
      };
      // Guarantee mountain skirt stays strictly outside closed track loops & every asphalt point
      for (let push = 0; push < 24; push++) {
        if (isMountainFootprintClear(mx, mz)) break;
        dist += 140;
        mx = mtnCenterX + Math.cos(angle) * dist;
        mz = mtnCenterZ + Math.sin(angle) * dist;
      }
      if (!isMountainFootprintClear(mx, mz)) continue;
      const mtnGroundY = meshTerrainY(mx, mz);
      dummy.position.set(mx, mtnGroundY + 42 * hScale - 24, mz);
      dummy.scale.set(sxScale, hScale, szScale);
      dummy.rotation.y = angle;
      dummy.updateMatrix();
      mtnInst.setMatrixAt(placedMtns++, dummy.matrix);
    }
    mtnInst.count = placedMtns;
    mtnInst.instanceMatrix.needsUpdate = true;
    mtnInst.computeBoundingSphere();
    freezeStatic(mtnInst);
    group.add(mtnInst);
  }

  // 4. Real-World Trackside Billboards, Barrier-Top Boards & Overhead Sponsor Bridges
  const isClassic80sScenery =
    eraYear === '1984' || eraYear === '1985' || eraYear === '1988';
  const sceneryWallH = themeId === 'monaco' ? (isClassic80sScenery ? 1.4 : 1.6) : 1.2;
  const sponsorPalette = getCircuitSponsorPalette(themeId, isHistoricEra, parsedEraYear, eraYear);

  // Crossover exclusion helper so boards never clip under/over Interlagos / Suzuka track bridges
  const minCrossoverIdxGap = Math.max(10, Math.round(samples * 0.03));
  const nearCrossoverSpan: boolean[] = new Array(samples).fill(false);
  const crossoverPad = Math.max(8, Math.round(30 / stepDist));
  for (let i = 0; i < samples; i++) {
    const p = samplePoints[i];
    for (let j = 0; j < samples; j++) {
      const dIdx = Math.min(Math.abs(i - j), samples - Math.abs(i - j));
      if (dIdx < minCrossoverIdxGap) continue;
      const d = Math.hypot(samplePoints[j].x - p.x, samplePoints[j].z - p.z);
      if (d < 30 && Math.abs(p.y - samplePoints[j].y) >= 4.5) {
        for (let k = -crossoverPad; k <= crossoverPad; k++) {
          nearCrossoverSpan[(i + k + samples) % samples] = true;
        }
        break;
      }
    }
  }

  const placedBarrierBoardBuckets: number[] = [];

  const isBoardPositionFree = (
    wx: number,
    wz: number,
    idx: number,
    minSameWallSpacingM = 12.5
  ): boolean => {
    const minSq = minSameWallSpacingM * minSameWallSpacingM;
    for (let b = 0; b < placedBarrierBoardBuckets.length; b += 2) {
      const dx = wx - placedBarrierBoardBuckets[b];
      const dz = wz - placedBarrierBoardBuckets[b + 1];
      if (dx * dx + dz * dz < minSq) return false;
    }
    const p = samplePoints[idx];
    for (let j = 0; j < samples; j += 2) {
      const dIdx = Math.min(Math.abs(idx - j), samples - Math.abs(idx - j));
      if (dIdx < minCrossoverIdxGap) continue;
      const o = samplePoints[j];
      const dx = wx - o.x;
      const dz = wz - o.z;
      if (dx * dx + dz * dz < Math.pow(halfW + curbW + 2.2, 2) && Math.abs(p.y - o.y) < 3.6) {
        return false;
      }
    }
    return true;
  };

  if (useAtlasAds) {
    // === SINGLE-ATLAS INSTANCED REAL-LIFE F1 SPONSOR SYSTEM (ALL 16 CIRCUITS) ===
    // 1) Start/Finish Gantry Twin Sponsor Banners (tier 0)
    const startPt0 = samplePoints[0];
    const startTan0 = sampleTangents[0];
    const startRight0 = sampleBinormals[0];
    const roadW0 = halfW * 2;
    const mainBannerPos = startPt0
      .clone()
      .addScaledVector(startTan0, 0.85)
      .addScaledVector(worldUp, 8.5);
    pushAdBoardSpec(mainBannerPos, startRight0, worldUp, roadW0 * 0.74, 1.48, 0.24, 0, 0);

    const upperBannerPos = startPt0.clone().addScaledVector(worldUp, 9.78);
    pushAdBoardSpec(upperBannerPos, startRight0, worldUp, roadW0 * 0.68, 1.06, 0.2, 1, 0, [
      { pos: upperBannerPos.clone().addScaledVector(startRight0, -roadW0 * 0.24).addScaledVector(worldUp, -0.82), height: 1.15, thickness: 1.2 },
      { pos: upperBannerPos.clone().addScaledVector(startRight0, roadW0 * 0.24).addScaledVector(worldUp, -0.82), height: 1.15, thickness: 1.2 },
    ]);

    let seqCursor = 0;
    const nextSeqSlot = (repeatEvery = 4) => {
      const slot = Math.floor(seqCursor / Math.max(1, repeatEvery));
      seqCursor++;
      return slot;
    };

    const addAtlasBarrierBoard = (
      idx: number,
      sideSign: -1 | 1,
      latDist: number,
      baseRelY: number,
      slotIdx: number,
      width: number,
      height: number,
      depth: number,
      tier: 0 | 1 | 2 | 3,
      isPitDivider = false,
      wallFlush = true
    ) => {
      const prevIdx = (idx - 1 + samples) % samples;
      const nextIdx = (idx + 1) % samples;
      const prevPt = samplePoints[prevIdx].clone().addScaledVector(sampleBinormals[prevIdx], sideSign * latDist);
      const nextPt = samplePoints[nextIdx].clone().addScaledVector(sampleBinormals[nextIdx], sideSign * latDist);
      const centerPt = samplePoints[idx].clone().addScaledVector(sampleBinormals[idx], sideSign * latDist);
      const tVal = idx / samples;

      if (!isPitDivider) {
        if (nearCrossoverSpan[idx]) return;
        if (themeId === 'monaco' && tVal >= 0.498 && tVal <= 0.602) return;
        if (sideSign === -1 && (tVal >= 0.855 || tVal <= 0.032)) return;
        const rEdge = sideSign < 0 ? sampleRunoffLeft[idx] : sampleRunoffRight[idx];
        if (!isBoardPositionFree(centerPt.x, centerPt.z, idx, wallFlush ? width * 0.94 : 12.5)) return;
        if (!wallFlush) {
          for (let tc = 0; tc < occupiedBarrierWindows.length; tc++) {
            const occ = occupiedBarrierWindows[tc];
            if (occ.side === sideSign) {
              const dIdx = Math.min(Math.abs(idx - occ.idx), samples - Math.abs(idx - occ.idx));
              if (dIdx * stepDist < 7.5 && rEdge >= 1.2) return;
            }
          }
        }
      } else if (!isBoardPositionFree(centerPt.x, centerPt.z, idx, width * 0.94)) {
        return;
      }

      const tanDir = nextPt.clone().sub(prevPt);
      if (tanDir.lengthSq() < 1e-6) return;
      tanDir.normalize();

      if (wallFlush) {
        // Real-world F1 barrier/pit-wall wrap: seated flush at ground/wall height without floating stilts
        const boardCenterY = centerPt.y + baseRelY + height * 0.52;
        const bPos = new THREE.Vector3(centerPt.x, boardCenterY, centerPt.z);
        pushAdBoardSpec(bPos, tanDir, worldUp, width, height, depth, slotIdx, tier);
      } else {
        // Braking-zone overhead wall board seated right along the upper rail with short anchors
        const boardCenterY = centerPt.y + baseRelY + height * 0.5 + 0.06;
        const bPos = new THREE.Vector3(centerPt.x, boardCenterY, centerPt.z);
        const halfSpan = width * 0.34;
        const legH = Math.max(0.75, height * 0.72 + 0.32);
        const legCenterY = boardCenterY - height * 0.32;
        pushAdBoardSpec(bPos, tanDir, worldUp, width, height, depth, slotIdx, tier, [
          { pos: new THREE.Vector3(bPos.x - tanDir.x * halfSpan, legCenterY, bPos.z - tanDir.z * halfSpan), height: legH, thickness: 1.25 },
          { pos: new THREE.Vector3(bPos.x + tanDir.x * halfSpan, legCenterY, bPos.z + tanDir.z * halfSpan), height: legH, thickness: 1.25 },
        ]);
      }
      placedBarrierBoardBuckets.push(centerPt.x, centerPt.z);
    };

    // 2) Pit Wall Divider Continuous Wraps (6.5m x 1.08m x 0.56m straddling the concrete wall cleanly on both sides, tier 0)
    const pitPanelW = 6.5;
    const pitDivStep = Math.max(1, Math.round((isHistoricEra ? 14.5 : 6.9) / stepDist));
    const pitDivStartIdx = Math.ceil((pitConfig.dividerStart + 0.002) * samples);
    const pitDivEndIdx = Math.floor((pitConfig.dividerEnd - 0.002) * samples);
    for (let i = pitDivStartIdx; i <= pitDivEndIdx; i += pitDivStep) {
      const tVal = i / samples;
      const metrics = samplePitRibbonMetrics(halfW, curbW, pitLaneOffset, tVal, pitConfig);
      const divLatAbs = Math.abs(metrics.dividerLat);
      const pitWallBaseRelY =
        Math.max(0.02, sampleBinormals[i].y * THREE.MathUtils.clamp(metrics.dividerLat, -(halfW + curbW), -halfW)) -
        sampleBinormals[i].y * metrics.dividerLat;
      addAtlasBarrierBoard(i, -1, divLatAbs, pitWallBaseRelY, nextSeqSlot(isHistoricEra ? 2 : 5), pitPanelW, 1.08, 0.56, 0, true, true);
    }

    // 3) Main Straight Right Wall Continuous Wraps (6.5m x 1.14m flush on barrier face at car height, tier 0)
    const mainStraightStep = Math.max(1, Math.round((isHistoricEra ? 18 : 7.4) / stepDist));
    for (
      let offsetSteps = -Math.round(samples * 0.11);
      offsetSteps <= Math.round(samples * 0.045);
      offsetSteps += mainStraightStep
    ) {
      const idx = ((offsetSteps % samples) + samples) % samples;
      const hwR = sampleHalfWidthRight[idx] || halfW;
      const barrierR = Math.max(hwR + curbW + 0.02, halfW + curbW + sampleRunoffRight[idx]);
      addAtlasBarrierBoard(idx, 1, barrierR, 0.04, nextSeqSlot(isHistoricEra ? 2 : 5), 6.5, 1.14, 0.24, 0, false, true);
    }

    // 4) End-of-Straight & Heavy Braking Zone Boards mounted above barrier rail (7.8m x 1.48m, tier 1)
    let lastBrakingSponsorIdx = -40;
    const brkAheadSteps = Math.max(8, Math.round(75 / stepDist));
    const brkBackSteps = Math.max(8, Math.round(95 / stepDist));
    const brakingOffsetsM = isHistoricEra ? [145, 70] : [170, 118, 66];
    for (let i = 15; i < samples - 15; i++) {
      if (i - lastBrakingSponsorIdx < Math.max(24, Math.round(180 / stepDist))) continue;
      const apexIdx = (i + Math.round(28 / stepDist)) % samples;
      const approachIdx = (i - brkBackSteps + samples) % samples;
      const dropRatio = targetSpeeds[approachIdx] - targetSpeeds[apexIdx];
      const isTurnIn =
        targetSpeeds[approachIdx] > 64 &&
        targetSpeeds[apexIdx] < 53 &&
        dropRatio > 18 &&
        targetSpeeds[i] <= targetSpeeds[(i - 2 + samples) % samples] - 0.5 &&
        targetSpeeds[(i + brkAheadSteps) % samples] <= targetSpeeds[i];
      if (!isTurnIn) continue;
      lastBrakingSponsorIdx = i;

      const aheadCurve = curvVecs[(i + Math.round(36 / stepDist)) % samples];
      const outerSide: -1 | 1 = aheadCurve.dot(sampleBinormals[i]) > 0 ? -1 : 1;
      brakingOffsetsM.forEach((distM) => {
        const bIdx = ((i - Math.round(distM / stepDist)) % samples + samples) % samples;
        const hwO = outerSide < 0 ? sampleHalfWidthLeft[bIdx] || halfW : sampleHalfWidthRight[bIdx] || halfW;
        const rO = outerSide < 0 ? sampleRunoffLeft[bIdx] : sampleRunoffRight[bIdx];
        const latDist = Math.max(hwO + curbW + 0.02, halfW + curbW + rO) + 0.26;
        addAtlasBarrierBoard(bIdx, outerSide, latDist, sceneryWallH - 0.08, nextSeqSlot(1), 7.8, 1.48, 0.22, 1, false, false);
      });
    }

    // 5) Tire Barrier Front/Top Sponsor Boards (3.6m x 0.78m, tier 2)
    tireStackCenters.forEach((tc, tcIdx) => {
      if (isHistoricEra && tcIdx % 2 === 1) return;
      const boardPos = tc.pos.clone().addScaledVector(worldUp, 1.18 + tc.baseY - tc.pos.y);
      const halfSpan = 1.25;
      pushAdBoardSpec(boardPos, tc.tan, worldUp, 3.6, 0.78, 0.16, nextSeqSlot(2), 2, [
        { pos: boardPos.clone().addScaledVector(tc.tan, -halfSpan).addScaledVector(worldUp, -0.45), height: 0.7, thickness: 0.85 },
        { pos: boardPos.clone().addScaledVector(tc.tan, halfSpan).addScaledVector(worldUp, -0.45), height: 0.7, thickness: 0.85 },
      ]);
    });

    // 6) Outer Corner Barrier Continuous Wraps (6.5m x 1.14m flush at wall height, 40-80m TV runs, tier 2)
    const cornerBoardStep = Math.max(2, Math.round((isHistoricEra ? 18 : 8.2) / stepDist));
    for (let i = 6; i < samples - 6; i += cornerBoardStep) {
      const curv = curvVecs[i];
      if (curv.length() < 0.085) continue;
      const outerSign: -1 | 1 = curv.dot(sampleBinormals[i]) > 0 ? -1 : 1;
      const hwO = outerSign < 0 ? sampleHalfWidthLeft[i] || halfW : sampleHalfWidthRight[i] || halfW;
      const rO = outerSign < 0 ? sampleRunoffLeft[i] : sampleRunoffRight[i];
      const latDist = Math.max(hwO + curbW + 0.02, halfW + curbW + rO);
      addAtlasBarrierBoard(i, outerSign, latDist, 0.04, nextSeqSlot(isHistoricEra ? 2 : 5), 6.5, 1.14, 0.24, 2, false, true);
    }

    // 7) Straight Wall Sponsor Sequences (6.5m x 1.14m flush at wall height, 40-80m TV runs, tier 3 — omitted in Story Mode)
    if (!isHistoricEra) {
      const straightStep = Math.max(2, Math.round(13.5 / stepDist));
      let straightSeqSide: -1 | 1 = 1;
      let straightRunIdx = 0;
      for (let i = Math.round(samples * 0.06); i < Math.round(samples * 0.88); i += straightStep) {
        if (curvVecs[i].length() >= 0.085) continue;
        if (straightRunIdx % 4 === 0) straightSeqSide = straightSeqSide === 1 ? -1 : 1;
        straightRunIdx++;
        const hwS = straightSeqSide < 0 ? sampleHalfWidthLeft[i] || halfW : sampleHalfWidthRight[i] || halfW;
        const rS = straightSeqSide < 0 ? sampleRunoffLeft[i] : sampleRunoffRight[i];
        const latDist = Math.max(hwS + curbW + 0.02, halfW + curbW + rS);
        addAtlasBarrierBoard(i, straightSeqSide, latDist, 0.04, nextSeqSlot(4), 6.5, 1.14, 0.24, 3, false, true);
      }
    }

    // 8) Overhead Steel-Truss Bridges spanning straights & fast sectors (tier 1 fascia inside shared atlas!)
    const bridgeTargets = isHistoricEra ? [0.16, 0.57] : [0.16, 0.37, 0.57, 0.74];
    const trussDarkMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.42,
      metalness: 0.72,
    });
    bridgeTargets.forEach((targetT, brIdx) => {
      const centerIdx = Math.round(targetT * samples) % samples;
      const searchRad = Math.max(4, Math.round(samples * 0.045));
      let bestIdx = -1;
      let bestScore = Infinity;

      for (let off = -searchRad; off <= searchRad; off++) {
        const cIdx = (centerIdx + off + samples) % samples;
        const cT = cIdx / samples;
        if (nearCrossoverSpan[cIdx]) continue;
        if (cT >= 0.845 || cT <= 0.065) continue;
        if (themeId === 'monaco' && cT >= 0.48 && cT <= 0.62) continue;
        if (themeId === 'yas_marina' && Math.abs(cT - 0.812) < 0.065) continue;
        if (curvVecs[cIdx].length() > 0.095) continue;

        const pt = samplePoints[cIdx];
        const tan = sampleTangents[cIdx];
        const right = sampleBinormals[cIdx];
        const spanHalf =
          halfW + curbW + Math.max(sampleRunoffLeft[cIdx], sampleRunoffRight[cIdx]) + 1.65;
        const pLeft = pt.clone().addScaledVector(right, -spanHalf);
        const pRight = pt.clone().addScaledVector(right, spanHalf);

        if (
          !checker.canPlace(pLeft.x, pLeft.z, 1.3, TRACK_CORRIDOR_MARGIN) ||
          !checker.canPlace(pRight.x, pRight.z, 1.3, TRACK_CORRIDOR_MARGIN)
        ) {
          continue;
        }

        let selfOverlap = false;
        for (let j = 0; j < samples; j += 3) {
          const dIdx = Math.min(Math.abs(cIdx - j), samples - Math.abs(cIdx - j));
          if (dIdx < minCrossoverIdxGap) continue;
          const o = samplePoints[j];
          if (
            Math.hypot(pLeft.x - o.x, pLeft.z - o.z) < halfW + curbW + 2.8 ||
            Math.hypot(pRight.x - o.x, pRight.z - o.z) < halfW + curbW + 2.8
          ) {
            selfOverlap = true;
            break;
          }
        }
        if (selfOverlap) continue;

        const score = curvVecs[cIdx].length() * 10 + Math.abs(off) * 0.02 + Math.abs(tan.y) * 2.0;
        if (score < bestScore) {
          bestScore = score;
          bestIdx = cIdx;
        }
      }

      if (bestIdx < 0) return;

      const bPt = samplePoints[bestIdx];
      const bTan = sampleTangents[bestIdx];
      const bRight = sampleBinormals[bestIdx];
      const rLeft = sampleRunoffLeft[bestIdx];
      const rRight = sampleRunoffRight[bestIdx];
      const leftPierLat = -(halfW + curbW + rLeft + 1.65);
      const rightPierLat = +(halfW + curbW + rRight + 1.65);
      const totalSpanW = rightPierLat - leftPierLat;
      const centerLat = (leftPierLat + rightPierLat) * 0.5;

      const pLeftWorld = bPt.clone().addScaledVector(bRight, leftPierLat);
      const pRightWorld = bPt.clone().addScaledVector(bRight, rightPierLat);
      checker.registerFootprint(pLeftWorld.x, pLeftWorld.z, 1.4);
      checker.registerFootprint(pRightWorld.x, pRightWorld.z, 1.4);

      const gLeft = meshTerrainRange(pLeftWorld.x, pLeftWorld.z, 1.2);
      const gRight = meshTerrainRange(pRightWorld.x, pRightWorld.z, 1.2);
      const deckClearY = Math.max(bPt.y, pLeftWorld.y, pRightWorld.y) + 6.45;
      const leftBottomY = gLeft.minY - 5.0;
      const rightBottomY = gRight.minY - 5.0;
      const bridgeTopY = deckClearY + 1.95;

      const bridgeGroup = new THREE.Group();
      const bYaw = Math.atan2(bTan.x, bTan.z);

      [
        { relX: totalSpanW * 0.5, botY: leftBottomY, worldP: pLeftWorld, minGroundY: gLeft.minY },
        { relX: -totalSpanW * 0.5, botY: rightBottomY, worldP: pRightWorld, minGroundY: gRight.minY },
      ].forEach((pier) => {
        const pierH = Math.max(6.5, bridgeTopY - pier.botY);
        const towerCol = new THREE.Mesh(new THREE.BoxGeometry(0.62, pierH, 0.85), trussDarkMat);
        towerCol.position.set(pier.relX, pier.botY - bPt.y + pierH * 0.5, 0);
        towerCol.castShadow = true;
        bridgeGroup.add(towerCol);

        const footPad = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.2, 1.25), trussDarkMat);
        footPad.position.set(pier.relX, pier.minGroundY - bPt.y + 0.1, 0);
        bridgeGroup.add(footPad);

        buildingColliders.push({
          x: pier.worldP.x,
          z: pier.worldP.z,
          halfW: 0.65,
          halfD: 0.75,
          rotY: bYaw,
          height: pierH,
          radius: 0.95,
          y: pier.minGroundY,
          label: 'Pórtico de Patrocínio',
        });
      });

      const beamTop = new THREE.Mesh(new THREE.BoxGeometry(totalSpanW + 0.8, 0.34, 1.15), trussDarkMat);
      beamTop.position.set(0, deckClearY - bPt.y + 1.82, 0);
      const beamBot = new THREE.Mesh(new THREE.BoxGeometry(totalSpanW + 0.6, 0.24, 1.05), trussDarkMat);
      beamBot.position.set(0, deckClearY - bPt.y - 0.08, 0);
      bridgeGroup.add(beamTop, beamBot);

      const bridgeCenterWorld = bPt.clone().addScaledVector(bRight, centerLat);
      bridgeGroup.position.set(bridgeCenterWorld.x, bPt.y, bridgeCenterWorld.z);
      bridgeGroup.rotation.set(0, bYaw, 0);
      freezeStatic(bridgeGroup);
      group.add(bridgeGroup);

      // Push fascia board into shared atlas InstancedMesh (tier 1)
      const fasciaWorldPos = bridgeCenterWorld.clone();
      fasciaWorldPos.y = deckClearY + 0.88;
      pushAdBoardSpec(
        fasciaWorldPos,
        bRight,
        worldUp,
        Math.max(10, totalSpanW - 1.2),
        1.68,
        0.54,
        brIdx,
        1
      );
    });
  } else {
  const allSponsorBrands: SponsorBrandSpec[] = [
    sponsorPalette.local[0],
    sponsorPalette.global[0],
    sponsorPalette.global[1],
    sponsorPalette.global[2],
    sponsorPalette.local[1] || sponsorPalette.global[3],
    sponsorPalette.global[3],
    sponsorPalette.global[4],
    sponsorPalette.global[5],
    ...(sponsorPalette.global.slice(6)),
  ];

  // Outfield Grandstand / Banking Billboards (6 large real-brand panels along key track sectors)
  const billboardTs = [0.08, 0.22, 0.36, 0.54, 0.72, 0.88];
  const billboardDefs = billboardTs.map((tVal, bIdx) => {
    const spec =
      bIdx === 0
        ? sponsorPalette.local[0]
        : bIdx === 3 && sponsorPalette.local[1]
        ? sponsorPalette.local[1]
        : sponsorPalette.global[bIdx % sponsorPalette.global.length];
    return { t: tVal, ...spec };
  });

  const bbPanelGeo = new THREE.BoxGeometry(11.5, 2.9, 0.32);
  const bbLegGeo = new THREE.BoxGeometry(0.28, 16.0, 0.28);
  const bbLegInst = new THREE.InstancedMesh(bbLegGeo, postMat, billboardDefs.length * 2);
  let bbLegIdx = 0;
  billboardDefs.forEach((bd, idx) => {
    const pt = curve.getPointAt(bd.t);
    const tan = curve.getTangentAt(bd.t).normalize();
    const right = new THREE.Vector3().crossVectors(tan, worldUp).normalize();
    let side = idx % 2 === 0 ? -1 : 1;
    if (bd.t >= 0.84 || bd.t <= 0.04) side = 1;

    const rSideA = getRunoff(bd.t, side);
    let bx = pt.x + right.x * side * (halfW + curbW + rSideA + TRACK_CORRIDOR_MARGIN + 3.0);
    let bz = pt.z + right.z * side * (halfW + curbW + rSideA + TRACK_CORRIDOR_MARGIN + 3.0);
    const canFitBillboard = (cx: number, cz: number) =>
      checker.canPlace(cx, cz, 2.6, TRACK_CORRIDOR_MARGIN) &&
      checker.canPlace(cx + tan.x * 5.2, cz + tan.z * 5.2, 1.4, TRACK_CORRIDOR_MARGIN) &&
      checker.canPlace(cx - tan.x * 5.2, cz - tan.z * 5.2, 1.4, TRACK_CORRIDOR_MARGIN);
    if (!canFitBillboard(bx, bz)) {
      if (bd.t >= 0.84) return;
      side = -side;
      const rSideB = getRunoff(bd.t, side);
      bx = pt.x + right.x * side * (halfW + curbW + rSideB + TRACK_CORRIDOR_MARGIN + 3.0);
      bz = pt.z + right.z * side * (halfW + curbW + rSideB + TRACK_CORRIDOR_MARGIN + 3.0);
      if (!canFitBillboard(bx, bz)) return;
    }
    checker.registerFootprint(bx, bz, 3.0);

    const yaw = Math.atan2(tan.x, tan.z);
    const sideCos = Math.cos(yaw);
    const sideSin = Math.sin(yaw);
    const bbGround = meshTerrainRange(bx, bz, 4.5);
    const groundY = bbGround.maxY;

    const tex = createSponsorBannerTexture(
      bd.title,
      bd.sub,
      bd.bg,
      bd.fg,
      bd.acc,
      gd.anisotropy,
      bd.style || 'standard'
    );
    anisoTextures.push(tex);
    const panel = new THREE.Mesh(
      bbPanelGeo,
      new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: isNight ? 0.52 : isHistoricEra ? 0.02 : 0.12,
        roughness: isHistoricEra ? 0.62 : 0.38,
        metalness: 0.06,
      })
    );
    panel.position.set(bx, groundY + 3.3, bz);
    panel.rotation.set(0, yaw, 0);
    panel.castShadow = true;
    freezeStatic(panel);
    group.add(panel);
    legacyAdMeshes.push(panel);

    buildingColliders.push({
      x: bx,
      z: bz,
      halfW: 5.75,
      halfD: 0.45,
      rotY: yaw,
      height: 4.8,
      radius: 5.9,
      y: groundY,
      label: bd.title,
    });

    [-4.3, 4.3].forEach((lx) => {
      dummy.position.set(bx + lx * sideCos, groundY - 4.65, bz - lx * sideSin);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bbLegInst.setMatrixAt(bbLegIdx++, dummy.matrix);
    });
  });
  bbLegInst.count = bbLegIdx;
  bbLegInst.instanceMatrix.needsUpdate = true;
  bbLegInst.computeBoundingSphere();
  freezeStatic(bbLegInst);
  group.add(bbLegInst);

  // 4B. Real-Life Barrier-Top Sponsor Boards: Pit Wall Divider, Main Straight Fence, Braking Zones & Outer Corner Apexes
  const brandBoardMatrices: THREE.Matrix4[][] = allSponsorBrands.map(() => []);
  const barrierBoardPostMatrices: THREE.Matrix4[] = [];
  const boardBasis = new THREE.Matrix4();
  const boardXAxis = new THREE.Vector3();
  const boardYAxis = new THREE.Vector3();
  const boardZAxis = new THREE.Vector3();
  const boardQuat = new THREE.Quaternion();
  const boardPos = new THREE.Vector3();

  const addBarrierSponsorBoard = (
    idx: number,
    sideSign: -1 | 1,
    latDist: number,
    topOffsetY: number,
    brandIdx: number,
    scaleLen = 1.0,
    isPitDivider = false
  ) => {
    const prevIdx = (idx - 1 + samples) % samples;
    const nextIdx = (idx + 1) % samples;
    const prevPt = samplePoints[prevIdx].clone().addScaledVector(sampleBinormals[prevIdx], sideSign * latDist);
    const nextPt = samplePoints[nextIdx].clone().addScaledVector(sampleBinormals[nextIdx], sideSign * latDist);
    const centerPt = samplePoints[idx].clone().addScaledVector(sampleBinormals[idx], sideSign * latDist);
    const tVal = idx / samples;

    if (!isPitDivider) {
      if (nearCrossoverSpan[idx]) return;
      if (themeId === 'monaco' && tVal >= 0.498 && tVal <= 0.602) return;
      if (sideSign === -1 && (tVal >= 0.855 || tVal <= 0.032)) return;
      const rEdge = sideSign < 0 ? sampleRunoffLeft[idx] : sampleRunoffRight[idx];
      if (!isBoardPositionFree(centerPt.x, centerPt.z, idx)) return;
      for (let tc = 0; tc < occupiedBarrierWindows.length; tc++) {
        const occ = occupiedBarrierWindows[tc];
        if (occ.side === sideSign) {
          const dIdx = Math.min(Math.abs(idx - occ.idx), samples - Math.abs(idx - occ.idx));
          if (dIdx * stepDist < 7.5 && rEdge >= 1.2) {
            return;
          }
        }
      }
    } else if (!isBoardPositionFree(centerPt.x, centerPt.z, idx)) {
      return;
    }

    boardXAxis.subVectors(nextPt, prevPt);
    if (boardXAxis.lengthSq() < 1e-6) return;
    boardXAxis.normalize();
    boardZAxis.crossVectors(boardXAxis, worldUp);
    if (boardZAxis.lengthSq() < 1e-6) return;
    boardZAxis.normalize();
    boardYAxis.crossVectors(boardZAxis, boardXAxis).normalize();
    if (boardYAxis.y < 0) {
      boardXAxis.negate();
      boardZAxis.negate();
      boardYAxis.negate();
    }
    boardBasis.makeBasis(boardXAxis, boardYAxis, boardZAxis);
    boardQuat.setFromRotationMatrix(boardBasis);

    const baseWallTopY = centerPt.y + topOffsetY;
    boardPos.set(centerPt.x, baseWallTopY + 0.44, centerPt.z);
    dummy.position.copy(boardPos);
    dummy.quaternion.copy(boardQuat);
    dummy.scale.set(scaleLen, 1, 1);
    dummy.updateMatrix();
    brandBoardMatrices[brandIdx % allSponsorBrands.length].push(dummy.matrix.clone());
    placedBarrierBoardBuckets.push(centerPt.x, centerPt.z);

    const postOffset = 1.85 * scaleLen;
    [-postOffset, postOffset].forEach((px) => {
      dummy.position.copy(boardPos).addScaledVector(boardXAxis, px).addScaledVector(boardYAxis, -0.32);
      dummy.quaternion.copy(boardQuat);
      dummy.scale.set(1, 0.92, 1);
      dummy.updateMatrix();
      barrierBoardPostMatrices.push(dummy.matrix.clone());
    });
  };

  // A) Pit Divider Wall Boards
  const pitDivStep = Math.max(2, Math.round(11.8 / stepDist));
  const pitDivStartIdx = Math.ceil((pitConfig.dividerStart + 0.0025) * samples);
  const pitDivEndIdx = Math.floor((pitConfig.dividerEnd - 0.0025) * samples);
  let pitDivBrand = 0;
  for (let i = pitDivStartIdx; i <= pitDivEndIdx; i += pitDivStep) {
    const tVal = i / samples;
    const metrics = samplePitRibbonMetrics(halfW, curbW, pitLaneOffset, tVal, pitConfig);
    const divLatAbs = Math.abs(metrics.dividerLat);
    const pitWallRelY =
      Math.max(0.02, sampleBinormals[i].y * THREE.MathUtils.clamp(metrics.dividerLat, -(halfW + curbW), -halfW)) -
      sampleBinormals[i].y * metrics.dividerLat +
      1.05;
    addBarrierSponsorBoard(i, -1, divLatAbs, pitWallRelY, pitDivBrand++, 0.9, true);
  }

  // B) Main Straight Right-Side Guardrail Boards
  const straightStep = Math.max(3, Math.round(16.5 / stepDist));
  let mainStraightBrand = 1;
  for (let offsetSteps = -Math.round((samples * 0.11)); offsetSteps <= Math.round((samples * 0.045)); offsetSteps += straightStep) {
    const idx = ((offsetSteps % samples) + samples) % samples;
    const hwR = sampleHalfWidthRight[idx] || halfW;
    const barrierR = Math.max(hwR + curbW + 0.02, halfW + curbW + sampleRunoffRight[idx]) + 0.16;
    addBarrierSponsorBoard(idx, 1, barrierR, sceneryWallH, mainStraightBrand++);
  }

  // C) Heavy Braking Zone Approach Wall Boards
  let lastBrakingSponsorIdx = -40;
  const brkAheadSteps = Math.max(8, Math.round(75 / stepDist));
  const brkBackSteps = Math.max(8, Math.round(95 / stepDist));
  let brakingBrand = 2;
  for (let i = 15; i < samples - 15; i++) {
    if (i - lastBrakingSponsorIdx < Math.max(24, Math.round(180 / stepDist))) continue;
    const apexIdx = (i + Math.round(28 / stepDist)) % samples;
    const approachIdx = (i - brkBackSteps + samples) % samples;
    const dropRatio = targetSpeeds[approachIdx] - targetSpeeds[apexIdx];
    const isTurnIn =
      targetSpeeds[approachIdx] > 64 &&
      targetSpeeds[apexIdx] < 53 &&
      dropRatio > 18 &&
      targetSpeeds[i] <= targetSpeeds[(i - 2 + samples) % samples] - 0.5 &&
      targetSpeeds[(i + brkAheadSteps) % samples] <= targetSpeeds[i];
    if (!isTurnIn) continue;
    lastBrakingSponsorIdx = i;

    const aheadCurve = curvVecs[(i + Math.round(36 / stepDist)) % samples];
    const outerSide: -1 | 1 = aheadCurve.dot(sampleBinormals[i]) > 0 ? -1 : 1;
    [175, 125, 75].forEach((distM) => {
      const bIdx = ((i - Math.round(distM / stepDist)) % samples + samples) % samples;
      const hwO = outerSide < 0 ? sampleHalfWidthLeft[bIdx] || halfW : sampleHalfWidthRight[bIdx] || halfW;
      const rO = outerSide < 0 ? sampleRunoffLeft[bIdx] : sampleRunoffRight[bIdx];
      const latDist = Math.max(hwO + curbW + 0.02, halfW + curbW + rO) + 0.16;
      addBarrierSponsorBoard(bIdx, outerSide, latDist, sceneryWallH, brakingBrand++);
    });
  }

  // D) Outer Corner Apex & Exit Barrier Sponsor Boards
  const cornerBoardStep = Math.max(3, Math.round(15.5 / stepDist));
  let cornerBrand = 0;
  for (let i = 6; i < samples - 6; i += cornerBoardStep) {
    const curv = curvVecs[i];
    if (curv.length() < 0.085) continue;
    const outerSign: -1 | 1 = curv.dot(sampleBinormals[i]) > 0 ? -1 : 1;
    const hwO = outerSign < 0 ? sampleHalfWidthLeft[i] || halfW : sampleHalfWidthRight[i] || halfW;
    const rO = outerSign < 0 ? sampleRunoffLeft[i] : sampleRunoffRight[i];
    const latDist = Math.max(hwO + curbW + 0.02, halfW + curbW + rO) + 0.16;
    addBarrierSponsorBoard(i, outerSign, latDist, sceneryWallH, cornerBrand++);
  }

  const barrierBoardGeo = new THREE.BoxGeometry(5.2, 0.86, 0.14);
  const barrierPostGeo = new THREE.BoxGeometry(0.11, 1.05, 0.11);
  brandBoardMatrices.forEach((matrices, bIdx) => {
    if (matrices.length === 0) return;
    const spec = allSponsorBrands[bIdx];
    const tex = createSponsorBannerTexture(
      spec.title,
      spec.sub,
      spec.bg,
      spec.fg,
      spec.acc,
      gd.anisotropy,
      spec.style || 'standard'
    );
    anisoTextures.push(tex);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: isNight ? 0.56 : isHistoricEra ? 0.03 : 0.16,
      roughness: isHistoricEra ? 0.58 : 0.34,
      metalness: 0.08,
    });
    const inst = new THREE.InstancedMesh(barrierBoardGeo, mat, matrices.length);
    matrices.forEach((m, mIdx) => inst.setMatrixAt(mIdx, m));
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    freezeStatic(inst);
    group.add(inst);
    legacyAdMeshes.push(inst);
  });

  if (barrierBoardPostMatrices.length > 0) {
    const postInst = new THREE.InstancedMesh(barrierPostGeo, postMat, barrierBoardPostMatrices.length);
    barrierBoardPostMatrices.forEach((m, pIdx) => postInst.setMatrixAt(pIdx, m));
    postInst.instanceMatrix.needsUpdate = true;
    postInst.computeBoundingSphere();
    freezeStatic(postInst);
    group.add(postInst);
    legacyAdMeshes.push(postInst);
  }

  // 4C. Overhead Steel-Truss Sponsor Bridges spanning straights & fast sectors
  const bridgeTargets = [0.16, 0.37, 0.57, 0.74];
  const trussDarkMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    roughness: 0.42,
    metalness: 0.72,
  });
  const overheadBrands: SponsorBrandSpec[] = [
    sponsorPalette.global[1],
    sponsorPalette.local[0],
    sponsorPalette.global[2],
    sponsorPalette.global[4] || sponsorPalette.global[0],
  ];
  bridgeTargets.forEach((targetT, brIdx) => {
    const centerIdx = Math.round(targetT * samples) % samples;
    const searchRad = Math.max(4, Math.round(samples * 0.045));
    let bestIdx = -1;
    let bestScore = Infinity;

    for (let off = -searchRad; off <= searchRad; off++) {
      const cIdx = (centerIdx + off + samples) % samples;
      const cT = cIdx / samples;
      if (nearCrossoverSpan[cIdx]) continue;
      if (cT >= 0.845 || cT <= 0.065) continue;
      if (themeId === 'monaco' && cT >= 0.48 && cT <= 0.62) continue;
      if (themeId === 'yas_marina' && Math.abs(cT - 0.812) < 0.065) continue;

      const curvScore = curvVecs[cIdx].length();
      if (curvScore > 0.095) continue;

      const pt = samplePoints[cIdx];
      const tan = sampleTangents[cIdx];
      const right = sampleBinormals[cIdx];
      const spanHalf =
        halfW + curbW + Math.max(sampleRunoffLeft[cIdx], sampleRunoffRight[cIdx]) + 1.65;
      const pLeft = pt.clone().addScaledVector(right, -spanHalf);
      const pRight = pt.clone().addScaledVector(right, spanHalf);

      if (
        !checker.canPlace(pLeft.x, pLeft.z, 1.3, TRACK_CORRIDOR_MARGIN) ||
        !checker.canPlace(pRight.x, pRight.z, 1.3, TRACK_CORRIDOR_MARGIN)
      ) {
        continue;
      }

      let selfOverlap = false;
      for (let j = 0; j < samples; j += 3) {
        const dIdx = Math.min(Math.abs(cIdx - j), samples - Math.abs(cIdx - j));
        if (dIdx < minCrossoverIdxGap) continue;
        const o = samplePoints[j];
        if (
          Math.hypot(pLeft.x - o.x, pLeft.z - o.z) < halfW + curbW + 2.8 ||
          Math.hypot(pRight.x - o.x, pRight.z - o.z) < halfW + curbW + 2.8
        ) {
          selfOverlap = true;
          break;
        }
      }
      if (selfOverlap) continue;

      const score = curvScore * 10 + Math.abs(off) * 0.02 + Math.abs(tan.y) * 2.0;
      if (score < bestScore) {
        bestScore = score;
        bestIdx = cIdx;
      }
    }

    if (bestIdx < 0) return;

    const bPt = samplePoints[bestIdx];
    const bTan = sampleTangents[bestIdx];
    const bRight = sampleBinormals[bestIdx];
    const rLeft = sampleRunoffLeft[bestIdx];
    const rRight = sampleRunoffRight[bestIdx];
    const leftPierLat = -(halfW + curbW + rLeft + 1.65);
    const rightPierLat = +(halfW + curbW + rRight + 1.65);
    const totalSpanW = rightPierLat - leftPierLat;
    const centerLat = (leftPierLat + rightPierLat) * 0.5;

    const pLeftWorld = bPt.clone().addScaledVector(bRight, leftPierLat);
    const pRightWorld = bPt.clone().addScaledVector(bRight, rightPierLat);
    checker.registerFootprint(pLeftWorld.x, pLeftWorld.z, 1.4);
    checker.registerFootprint(pRightWorld.x, pRightWorld.z, 1.4);

    const gLeft = meshTerrainRange(pLeftWorld.x, pLeftWorld.z, 1.2);
    const gRight = meshTerrainRange(pRightWorld.x, pRightWorld.z, 1.2);
    const deckClearY = Math.max(bPt.y, pLeftWorld.y, pRightWorld.y) + 6.45;
    const leftBottomY = gLeft.minY - 5.0;
    const rightBottomY = gRight.minY - 5.0;
    const bridgeTopY = deckClearY + 1.95;

    const bridgeGroup = new THREE.Group();
    const bYaw = Math.atan2(bTan.x, bTan.z);

    [
      { relX: totalSpanW * 0.5, botY: leftBottomY, worldP: pLeftWorld, minGroundY: gLeft.minY },
      { relX: -totalSpanW * 0.5, botY: rightBottomY, worldP: pRightWorld, minGroundY: gRight.minY },
    ].forEach((pier) => {
      const pierH = Math.max(6.5, bridgeTopY - pier.botY);
      const towerCol = new THREE.Mesh(new THREE.BoxGeometry(0.62, pierH, 0.85), trussDarkMat);
      towerCol.position.set(pier.relX, pier.botY - bPt.y + pierH * 0.5, 0);
      towerCol.castShadow = true;
      bridgeGroup.add(towerCol);

      const footPad = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.2, 1.25), trussDarkMat);
      footPad.position.set(pier.relX, pier.minGroundY - bPt.y + 0.1, 0);
      bridgeGroup.add(footPad);

      buildingColliders.push({
        x: pier.worldP.x,
        z: pier.worldP.z,
        halfW: 0.65,
        halfD: 0.75,
        rotY: bYaw,
        height: pierH,
        radius: 0.95,
        y: pier.minGroundY,
        label: 'Pórtico de Patrocínio',
      });
    });

    const beamTop = new THREE.Mesh(new THREE.BoxGeometry(totalSpanW + 0.8, 0.34, 1.15), trussDarkMat);
    beamTop.position.set(0, deckClearY - bPt.y + 1.82, 0);
    const beamBot = new THREE.Mesh(new THREE.BoxGeometry(totalSpanW + 0.6, 0.24, 1.05), trussDarkMat);
    beamBot.position.set(0, deckClearY - bPt.y - 0.08, 0);
    bridgeGroup.add(beamTop, beamBot);

    const bSpec = overheadBrands[brIdx % overheadBrands.length];
    const bridgeTex = createSponsorBannerTexture(
      bSpec.title,
      bSpec.sub,
      bSpec.bg,
      bSpec.fg,
      bSpec.acc,
      gd.anisotropy,
      bSpec.style || 'stripe'
    );
    anisoTextures.push(bridgeTex);
    const fasciaGeo = new THREE.BoxGeometry(Math.max(10, totalSpanW - 1.2), 1.68, 0.58);
    const fasciaMesh = new THREE.Mesh(
      fasciaGeo,
      new THREE.MeshStandardMaterial({
        map: bridgeTex,
        emissiveMap: bridgeTex,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: isNight ? 0.62 : isHistoricEra ? 0.04 : 0.22,
        roughness: isHistoricEra ? 0.54 : 0.3,
        metalness: 0.08,
      })
    );
    fasciaMesh.position.set(0, deckClearY - bPt.y + 0.88, 0);
    fasciaMesh.castShadow = true;
    bridgeGroup.add(fasciaMesh);
    legacyAdMeshes.push(fasciaMesh);

    const bridgeCenterWorld = bPt.clone().addScaledVector(bRight, centerLat);
    bridgeGroup.position.set(bridgeCenterWorld.x, bPt.y, bridgeCenterWorld.z);
    bridgeGroup.rotation.set(0, bYaw, 0);
    freezeStatic(bridgeGroup);
    group.add(bridgeGroup);
  });
  }

  // 5. Trackside Marshals, Electronic FIA LED Flag Panels, Windsocks & Photographers
  const marshalFlags: THREE.Mesh[] = [];
  const windSockMeshes: { mesh: THREE.Mesh; baseYaw: number; phase: number }[] = [];
  const marshalTs = [0.16, 0.32, 0.5, 0.66, 0.84];
  const mCount = marshalTs.length;
  const orangeMat = new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.65 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.65 });
  const flagMat = new THREE.MeshBasicMaterial({ color: '#22c55e', side: THREE.DoubleSide });
  const ledPanelMat = new THREE.MeshStandardMaterial({
    color: '#064e3b',
    emissive: new THREE.Color('#22c55e'),
    emissiveIntensity: isNight ? 1.75 : 1.15,
    roughness: 0.25,
    metalness: 0.15,
  });
  const ledHousingMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.4, metalness: 0.65 });
  const ledHousingGeo = new THREE.BoxGeometry(1.18, 0.86, 0.18);
  const ledScreenGeo = new THREE.PlaneGeometry(0.98, 0.68);
  const ledMastGeo = new THREE.CylinderGeometry(0.05, 0.065, 2.75, 6);
  const flagGeo = new THREE.PlaneGeometry(0.62, 0.4);

  const validMarshals: { pos: THREE.Vector3; yaw: number }[] = [];
  const validPhotos: { pos: THREE.Vector3; yaw: number }[] = [];

  marshalTs.forEach((mt, idx) => {
    const pt = curve.getPointAt(mt);
    const tan = curve.getTangentAt(mt).normalize();
    const right = new THREE.Vector3().crossVectors(tan, worldUp).normalize();
    const side = idx % 2 === 0 ? 1 : -1;

    const rSideM = getRunoff(mt, side);
    const mBase = pt.clone().addScaledVector(right, side * (halfW + curbW + rSideM + TRACK_CORRIDOR_MARGIN + 1.6));
    const inPitCorridor = side === -1 && mt >= 0.835 && mt <= 0.998;
    if (!inPitCorridor && checker.canPlace(mBase.x, mBase.z, 1.4, TRACK_CORRIDOR_MARGIN)) {
      checker.registerFootprint(mBase.x, mBase.z, 1.4);
      mBase.y = meshTerrainY(mBase.x, mBase.z);
      const mYaw = Math.atan2(pt.x - mBase.x, pt.z - mBase.z);
      validMarshals.push({ pos: mBase, yaw: mYaw });
      buildingColliders.push({
        x: mBase.x,
        z: mBase.z,
        halfW: 0.55,
        halfD: 0.55,
        rotY: mYaw,
        height: 1.8,
        radius: 0.58,
        y: mBase.y,
        isCircle: true,
        label: 'Fiscal de Pista',
      });

      // Electronic FIA LED Marshal Flag Board mounted adjacent to the post facing oncoming drivers
      if (!isHistoricEra) {
        const panelGroup = new THREE.Group();
        const panelPos = mBase.clone().addScaledVector(tan, -2.1);
        panelPos.y = meshTerrainY(panelPos.x, panelPos.z);
        const panelYaw = Math.atan2(-tan.x, -tan.z);
        const mast = new THREE.Mesh(ledMastGeo, ledHousingMat);
        mast.position.set(0, 1.375, 0);
        const housing = new THREE.Mesh(ledHousingGeo, ledHousingMat);
        housing.position.set(0, 2.75, 0);
        const ledScreen = new THREE.Mesh(ledScreenGeo, ledPanelMat);
        ledScreen.position.set(0, 2.75, 0.095);
        panelGroup.add(mast, housing, ledScreen);
        panelGroup.position.copy(panelPos);
        panelGroup.rotation.set(0, panelYaw, 0);
        freezeStatic(panelGroup);
        group.add(panelGroup);
      }

      // Dynamic trackside windsock near alternating marshal stations
      if (idx % 2 === 0 && gd.enableDetailProps !== false) {
        const sockPos = mBase.clone().addScaledVector(tan, 2.6);
        sockPos.y = meshTerrainY(sockPos.x, sockPos.z);
        const sockPole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.035, 0.045, 3.6, 6),
          postMat
        );
        sockPole.position.set(sockPos.x, sockPos.y + 1.8, sockPos.z);
        freezeStatic(sockPole);
        group.add(sockPole);

        const sockGeo = new THREE.ConeGeometry(0.24, 1.35, 8, 1, true);
        sockGeo.translate(0, -0.675, 0);
        sockGeo.rotateX(Math.PI * 0.44);
        const sockMesh = new THREE.Mesh(
          sockGeo,
          new THREE.MeshStandardMaterial({
            color: idx === 0 ? '#f97316' : '#ef4444',
            emissive: new THREE.Color('#7c2d12'),
            emissiveIntensity: 0.15,
            roughness: 0.65,
            side: THREE.DoubleSide,
          })
        );
        sockMesh.position.set(sockPos.x, sockPos.y + 3.45, sockPos.z);
        const baseSockYaw = Math.atan2(tan.x, tan.z) + 0.6;
        sockMesh.rotation.y = baseSockYaw;
        windSockMeshes.push({ mesh: sockMesh, baseYaw: baseSockYaw, phase: idx * 1.37 });
        group.add(sockMesh);
      }
    }

    const phSide = -side;
    const rSidePh = getRunoff(mt, phSide);
    const phBase = pt
      .clone()
      .addScaledVector(tan, 3.2)
      .addScaledVector(right, phSide * (halfW + curbW + rSidePh + TRACK_CORRIDOR_MARGIN + 1.6));
    const phInPit = phSide === -1 && mt >= 0.835 && mt <= 0.998;
    if (!phInPit && checker.canPlace(phBase.x, phBase.z, 1.4, TRACK_CORRIDOR_MARGIN)) {
      checker.registerFootprint(phBase.x, phBase.z, 1.4);
      phBase.y = meshTerrainY(phBase.x, phBase.z);
      const phYaw = Math.atan2(pt.x - phBase.x, pt.z - phBase.z);
      validPhotos.push({ pos: phBase, yaw: phYaw });
      buildingColliders.push({
        x: phBase.x,
        z: phBase.z,
        halfW: 0.55,
        halfD: 0.55,
        rotY: phYaw,
        height: 1.7,
        radius: 0.58,
        y: phBase.y,
        isCircle: true,
        label: 'Fotógrafo',
      });
    }
  });

  if (validMarshals.length > 0) {
    const mBodyInst = new THREE.InstancedMesh(
      new THREE.CapsuleGeometry(0.22, 0.65, 4, 8),
      orangeMat,
      validMarshals.length
    );
    const mHeadInst = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.18, 8, 8),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4 }),
      validMarshals.length
    );
    const mPoleInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.022, 0.022, 1.25, 6),
      darkMat,
      validMarshals.length
    );

    validMarshals.forEach(({ pos: mBase, yaw: mYaw }, idx) => {
      const mCos = Math.cos(mYaw);
      const mSin = Math.sin(mYaw);

      dummy.position.set(mBase.x, mBase.y + 0.7, mBase.z);
      dummy.rotation.set(0, mYaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mBodyInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(mBase.x, mBase.y + 1.42, mBase.z);
      dummy.updateMatrix();
      mHeadInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(mBase.x + 0.32 * mCos, mBase.y + 1.35, mBase.z - 0.32 * mSin);
      dummy.updateMatrix();
      mPoleInst.setMatrixAt(idx, dummy.matrix);

      const flagMesh = new THREE.Mesh(flagGeo, flagMat);
      flagMesh.position.set(mBase.x + 0.62 * mCos, mBase.y + 1.76, mBase.z - 0.62 * mSin);
      flagMesh.rotation.set(0, mYaw, 0);
      marshalFlags.push(flagMesh);
      group.add(flagMesh);
    });

    [mBodyInst, mHeadInst, mPoleInst].forEach((inst) => {
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      freezeStatic(inst);
      group.add(inst);
    });
  }

  if (validPhotos.length > 0) {
    const phBodyInst = new THREE.InstancedMesh(
      new THREE.CapsuleGeometry(0.21, 0.6, 4, 8),
      darkMat,
      validPhotos.length
    );
    const phHeadInst = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.17, 8, 8),
      new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.5 }),
      validPhotos.length
    );
    const phLensInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.07, 0.09, 0.4, 8),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.3 }),
      validPhotos.length
    );

    validPhotos.forEach(({ pos: phBase, yaw: phYaw }, idx) => {
      const phCos = Math.cos(phYaw);
      const phSin = Math.sin(phYaw);

      dummy.position.set(phBase.x, phBase.y + 0.65, phBase.z);
      dummy.rotation.set(0, phYaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      phBodyInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(phBase.x, phBase.y + 1.32, phBase.z);
      dummy.updateMatrix();
      phHeadInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(phBase.x + 0.25 * phSin, phBase.y + 1.18, phBase.z + 0.25 * phCos);
      dummy.rotation.set(Math.PI / 2, 0, -phYaw);
      dummy.updateMatrix();
      phLensInst.setMatrixAt(idx, dummy.matrix);
    });

    [phBodyInst, phHeadInst, phLensInst].forEach((inst) => {
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      freezeStatic(inst);
      group.add(inst);
    });
  }

  // 6. Upgraded Real-Circuit 3D Grandstands (Start/Finish + Real Corners) + 3D Seats + Stairs + Multi-Part Spectators
  const getCircuitGrandstandSlots = (id: string): { t: number; side: 1 | -1 }[] => {
    // Always frame Start/Finish Straight on side = 1 (opposite pit lane on side = -1)
    const startFinish: { t: number; side: 1 | -1 }[] = [
      { t: 0.945, side: 1 },
      { t: 0.016, side: 1 },
      { t: 0.062, side: 1 },
    ];
    switch (id) {
      case 'interlagos':
        // S do Senna / Curva do Sol (0.145), Reta Oposta Setor G (0.255), Descida do Lago (0.34), Junção (0.775)
        return [...startFinish, { t: 0.145, side: 1 }, { t: 0.255, side: 1 }, { t: 0.34, side: 1 }, { t: 0.775, side: 1 }];
      case 'monaco':
        // Sainte Dévote (0.036), Massenet/Casino (0.195), Portier (0.425), Piscine Tribune K (0.765), Rascasse (0.855)
        return [...startFinish, { t: 0.036, side: -1 }, { t: 0.195, side: -1 }, { t: 0.425, side: -1 }, { t: 0.765, side: -1 }, { t: 0.855, side: 1 }];
      case 'monza':
        // Prima Variante / Rettifilo (0.102), Curva Grande (0.220), Roggia (0.315), Lesmo 1 (0.390), Ascari (0.635), Parabolica (0.855)
        return [...startFinish, { t: 0.102, side: -1 }, { t: 0.220, side: -1 }, { t: 0.315, side: -1 }, { t: 0.390, side: -1 }, { t: 0.635, side: -1 }, { t: 0.855, side: -1 }];
      case 'silverstone':
        // Abbey (0.030), Village (0.110), Luffield (0.345), Woodcote (0.435), Copse (0.485), Maggotts-Becketts (0.635), Stowe (0.815), Club (0.925)
        return [
          ...startFinish,
          { t: 0.030, side: -1 },
          { t: 0.110, side: -1 },
          { t: 0.345, side: -1 },
          { t: 0.435, side: -1 },
          { t: 0.485, side: -1 },
          { t: 0.635, side: -1 },
          { t: 0.815, side: -1 },
          { t: 0.925, side: 1 },
        ];
      case 'suzuka':
        // Turn 1/2 (0.045), Esses (0.135), Hairpin (0.430), Spoon (0.585), Casio Chicane (0.858)
        return [...startFinish, { t: 0.045, side: 1 }, { t: 0.135, side: 1 }, { t: 0.430, side: -1 }, { t: 0.585, side: 1 }, { t: 0.858, side: 1 }];
      case 'spa':
        // Main Straight (0.945, 0.975), La Source (0.028), Endurance Straight (0.062), Eau Rouge (0.112), Raidillon (0.145), Les Combes (0.320), Bruxelles (0.400), Pouhon (0.515), Blanchimont (0.855)
        return [
          { t: 0.945, side: 1 },
          { t: 0.975, side: 1 },
          { t: 0.028, side: -1 },
          { t: 0.062, side: 1 },
          { t: 0.112, side: 1 },
          { t: 0.145, side: 1 },
          { t: 0.320, side: -1 },
          { t: 0.400, side: -1 },
          { t: 0.515, side: -1 },
          { t: 0.855, side: 1 },
        ];
      case 'yas_marina':
        // Main Straight (0.975, 0.015), Turn 1/2 (0.062), North Hairpin (0.250), Back Straight West (0.450), Marsa Approach (0.575), Marsa Corner (0.690), Marina Harbour (0.778), Turn 15 (0.895)
        return [
          { t: 0.975, side: 1 },
          { t: 0.015, side: 1 },
          { t: 0.062, side: 1 },
          { t: 0.250, side: 1 },
          { t: 0.450, side: 1 },
          { t: 0.575, side: -1 },
          { t: 0.690, side: 1 },
          { t: 0.778, side: 1 },
          { t: 0.895, side: 1 },
        ];
      case 'marina_bay':
        // Pit Straight (0.945, 0.975, 0.012), Sheares T1-2 (0.036), Raffles Blvd T5 (0.145), Memorial T7 (0.305), Padang T9-10 (0.440), Anderson/Connaught T13 (0.578), Esplanade Waterfront T14-15 (0.720), Bayfront/Helix T16-17 (0.815), Flyer Pit Entry T18-19 (0.880)
        return [
          { t: 0.945, side: 1 },
          { t: 0.975, side: 1 },
          { t: 0.012, side: 1 },
          { t: 0.036, side: 1 },
          { t: 0.145, side: 1 },
          { t: 0.305, side: -1 },
          { t: 0.440, side: -1 },
          { t: 0.578, side: 1 },
          { t: 0.720, side: 1 },
          { t: 0.815, side: 1 },
          { t: 0.880, side: 1 },
        ];
      case 'red_bull_ring':
        // Start-Ziel (0.945, 0.016, 0.062), Niki Lauda (0.088), Remus (0.285), Rauch (0.485), Wurth (0.675), Rindt (0.855)
        return [
          ...startFinish,
          { t: 0.088, side: -1 },
          { t: 0.285, side: -1 },
          { t: 0.485, side: -1 },
          { t: 0.675, side: 1 },
          { t: 0.855, side: -1 },
        ];
      case 'cota':
        // Main Straight (0.945, 0.975, 0.016), Turn 1 Big Red (0.073), Esses (0.165), Turn 9 (0.305), Turn 11 (0.420), Turn 12 (0.635), Turn 15 (0.728), Turn 19 (0.875)
        return [
          { t: 0.945, side: 1 },
          { t: 0.975, side: 1 },
          { t: 0.016, side: 1 },
          { t: 0.073, side: 1 },
          { t: 0.165, side: 1 },
          { t: 0.305, side: -1 },
          { t: 0.420, side: 1 },
          { t: 0.635, side: 1 },
          { t: 0.728, side: 1 },
          { t: 0.875, side: 1 },
        ];
      case 'donington':
        // Redgate/Hollywood (0.08), Craner Curves (0.19), McLeans (0.42), Melbourne Hairpin (0.80)
        return [...startFinish, { t: 0.08, side: -1 }, { t: 0.19, side: 1 }, { t: 0.42, side: -1 }, { t: 0.80, side: -1 }];
      case 'hungaroring':
        // Main Straight Super Gold / Gold (0.945, 0.975, 0.016, 0.052), Turn 1 Gold 4 (0.086), Turn 2-3 Silver Bowl (0.188), Turn 4 Mansell Hillside (0.352), Turn 11 Ridge (0.655), Turn 13 Bowl (0.805), Turn 14 Silver Final (0.870)
        return [
          { t: 0.945, side: 1 },
          { t: 0.975, side: 1 },
          { t: 0.016, side: 1 },
          { t: 0.052, side: 1 },
          { t: 0.086, side: -1 },
          { t: 0.188, side: -1 },
          { t: 0.352, side: -1 },
          { t: 0.655, side: -1 },
          { t: 0.805, side: 1 },
          { t: 0.870, side: -1 },
        ];
      case 'zandvoort':
        // Ben Pon Main Straight (0.945, 0.975, 0.996, 0.056), Tarzanbocht (0.102), Hugenholtzbocht West (0.227), Scheivlak Dune (0.388), Mastersbocht East (0.488), Arena Hans Ernst (0.750, 0.780), Luyendykbocht Bowl (0.876)
        return [
          { t: 0.945, side: 1 },
          { t: 0.975, side: 1 },
          { t: 0.996, side: 1 },
          { t: 0.056, side: 1 },
          { t: 0.102, side: -1 },
          { t: 0.227, side: -1 },
          { t: 0.388, side: -1 },
          { t: 0.488, side: -1 },
          { t: 0.750, side: -1 },
          { t: 0.780, side: -1 },
          { t: 0.876, side: -1 },
        ];
      case 'imola':
        // Tribuna Centrale (0.955, 0.982, 0.014), Tamburello (0.142), Villeneuve (0.285), Tosa (0.348), Acque Minerali (0.562, 0.584), Variante Alta (0.686), Rivazza (0.846, 0.870)
        return [
          { t: 0.955, side: 1 },
          { t: 0.982, side: 1 },
          { t: 0.014, side: 1 },
          { t: 0.142, side: 1 },
          { t: 0.285, side: 1 },
          { t: 0.348, side: 1 },
          { t: 0.562, side: 1 },
          { t: 0.584, side: 1 },
          { t: 0.686, side: 1 },
          { t: 0.846, side: 1 },
          { t: 0.870, side: 1 },
        ];
      case 'montreal':
        // Main Straight (0.958, 0.982, 0.014), Virage Senna (0.095, 0.125), T3-4 (0.215), T6-7 (0.335), T8-9 (0.505), L'Épingle (0.635, 0.654, 0.672), Mur des Champions (0.915)
        return [
          { t: 0.958, side: 1 },
          { t: 0.982, side: 1 },
          { t: 0.014, side: 1 },
          { t: 0.095, side: 1 },
          { t: 0.125, side: -1 },
          { t: 0.215, side: -1 },
          { t: 0.335, side: -1 },
          { t: 0.505, side: 1 },
          { t: 0.635, side: 1 },
          { t: 0.654, side: -1 },
          { t: 0.672, side: 1 },
          { t: 0.915, side: 1 },
        ];
      case 'nurburgring':
      default:
        // Haupttribüne (0.960, 0.985, 0.015), Yokohama-S T1 (0.062), Mercedes-Arena (0.132, 0.165), Dunlop-Kehre (0.435), Schumacher-S (0.585), NGK/Veedol (0.838), Coca-Cola (0.902)
        return [
          { t: 0.960, side: 1 },
          { t: 0.985, side: 1 },
          { t: 0.015, side: 1 },
          { t: 0.062, side: -1 },
          { t: 0.132, side: 1 },
          { t: 0.165, side: -1 },
          { t: 0.435, side: -1 },
          { t: 0.585, side: -1 },
          { t: 0.838, side: -1 },
          { t: 0.902, side: -1 },
        ];
    }
  };

  const standDefs = getCircuitGrandstandSlots(themeId);
  const validStandSlots: {
    pos: THREE.Vector3;
    tan: THREE.Vector3;
    right: THREE.Vector3;
    side: number;
    fencePos: THREE.Vector3;
  }[] = [];

  standDefs.forEach((def) => {
    const stT = def.t;
    const pt = curve.getPointAt(stT);
    const tan = curve.getTangentAt(stT).normalize();
    const right = new THREE.Vector3().crossVectors(tan, worldUp).normalize();
    const inPitZoneT = stT >= 0.82 || stT <= 0.025;
    const candidateSides = inPitZoneT ? [1] : [def.side, -def.side];
    const radialSteps = [12.4, 16.2, 20.2];

    let placedSide = 0;
    let placedX = 0;
    let placedZ = 0;
    let placedRunoff = 0;

    for (const candSide of candidateSides) {
      const rSide = getRunoff(stT, candSide);
      for (const extraR of radialSteps) {
        const cx = pt.x + right.x * candSide * (halfW + curbW + rSide + extraR);
        const cz = pt.z + right.z * candSide * (halfW + curbW + rSide + extraR);
        const endsClear =
          checker.canPlace(cx, cz, 8.2, TRACK_CORRIDOR_MARGIN) &&
          checker.canPlace(cx + tan.x * 12.5, cz + tan.z * 12.5, 6.2, TRACK_CORRIDOR_MARGIN) &&
          checker.canPlace(cx - tan.x * 12.5, cz - tan.z * 12.5, 6.2, TRACK_CORRIDOR_MARGIN);
        if (endsClear) {
          placedSide = candSide;
          placedX = cx;
          placedZ = cz;
          placedRunoff = rSide;
          break;
        }
      }
      if (placedSide !== 0) break;
    }

    if (placedSide === 0) return;
    checker.registerFootprint(placedX, placedZ, 12.5);
    checker.registerFootprint(placedX + tan.x * 12.0, placedZ + tan.z * 12.0, 7.5);
    checker.registerFootprint(placedX - tan.x * 12.0, placedZ - tan.z * 12.0, 7.5);

    const standGround = meshTerrainRange(placedX, placedZ, 15.5);
    const standDeckY = Math.max(standGround.maxY + 0.1, pt.y - 0.5);
    const standPos = new THREE.Vector3(placedX, standDeckY, placedZ);
    const fencePos = pt
      .clone()
      .addScaledVector(right, placedSide * (halfW + curbW + placedRunoff + 0.65));
    fencePos.y = pt.y + right.y * (placedSide * (halfW + curbW + placedRunoff + 0.65)) + 2.05;
    validStandSlots.push({ pos: standPos, tan, right, side: placedSide, fencePos });

    const yaw = Math.atan2(tan.x, tan.z);
    buildingColliders.push({
      x: placedX,
      z: placedZ,
      halfW: 5.2,
      halfD: 16.5,
      rotY: yaw,
      height: 8.2 + Math.max(0, standDeckY - standGround.minY),
      radius: 17.5,
      y: standGround.minY,
      label: 'ARQUIBANCADA',
    });
  });

  // Helper to merge non-indexed BufferGeometries with baked vertex colors for varied instanced spectators
  const mergeColoredParts = (
    parts: { geo: THREE.BufferGeometry; color: string }[]
  ): THREE.BufferGeometry => {
    const nonIndexed = parts.map((p) => ({
      geo: p.geo.index ? p.geo.toNonIndexed() : p.geo,
      col: new THREE.Color(p.color),
    }));
    let totalVerts = 0;
    for (const p of nonIndexed) totalVerts += p.geo.attributes.position.count;
    const posArr = new Float32Array(totalVerts * 3);
    const normArr = new Float32Array(totalVerts * 3);
    const colArr = new Float32Array(totalVerts * 3);
    let offset = 0;
    for (const p of nonIndexed) {
      if (!p.geo.attributes.normal) p.geo.computeVertexNormals();
      const vCount = p.geo.attributes.position.count;
      posArr.set(p.geo.attributes.position.array as Float32Array, offset * 3);
      normArr.set(p.geo.attributes.normal.array as Float32Array, offset * 3);
      for (let v = 0; v < vCount; v++) {
        const cIdx = (offset + v) * 3;
        colArr[cIdx] = p.col.r;
        colArr[cIdx + 1] = p.col.g;
        colArr[cIdx + 2] = p.col.b;
      }
      offset += vCount;
      p.geo.dispose();
    }
    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
    merged.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
    merged.computeBoundingSphere();
    return merged;
  };

  interface SpectatorArchetypeSpec {
    shoulderW: number;
    torsoW: number;
    torsoD: number;
    torsoH: number;
    outfit: 'tshirt_cheer' | 'hoodie_relaxed' | 'jacket_clap' | 'polo_casual' | 'jersey_wave';
    skin: string;
    hair: string;
    pants: string;
    shoes: string;
    headgear: 'cap_forward' | 'cap_back' | 'beanie' | 'hair_swept' | 'hair_curly';
    headgearColor: string;
  }

  const SPECTATOR_ARCHETYPES: SpectatorArchetypeSpec[] = [
    {
      shoulderW: 0.44,
      torsoW: 0.40,
      torsoD: 0.23,
      torsoH: 0.46,
      outfit: 'tshirt_cheer',
      skin: '#e0ac69',
      hair: '#1c1917',
      pants: '#1e3a5f',
      shoes: '#f8fafc',
      headgear: 'cap_forward',
      headgearColor: '#dc2626',
    },
    {
      shoulderW: 0.48,
      torsoW: 0.46,
      torsoD: 0.27,
      torsoH: 0.48,
      outfit: 'hoodie_relaxed',
      skin: '#f1c27d',
      hair: '#5c3a21',
      pants: '#1e293b',
      shoes: '#334155',
      headgear: 'beanie',
      headgearColor: '#0f172a',
    },
    {
      shoulderW: 0.39,
      torsoW: 0.36,
      torsoD: 0.21,
      torsoH: 0.44,
      outfit: 'jacket_clap',
      skin: '#c68642',
      hair: '#171717',
      pants: '#334155',
      shoes: '#e2e8f0',
      headgear: 'hair_curly',
      headgearColor: '#171717',
    },
    {
      shoulderW: 0.43,
      torsoW: 0.39,
      torsoD: 0.22,
      torsoH: 0.45,
      outfit: 'polo_casual',
      skin: '#f5d0a9',
      hair: '#a16207',
      pants: '#78716c',
      shoes: '#1e293b',
      headgear: 'hair_swept',
      headgearColor: '#a16207',
    },
    {
      shoulderW: 0.47,
      torsoW: 0.44,
      torsoD: 0.25,
      torsoH: 0.47,
      outfit: 'jersey_wave',
      skin: '#8d5524',
      hair: '#0f172a',
      pants: '#0f172a',
      shoes: '#f1f5f9',
      headgear: 'cap_back',
      headgearColor: '#facc15',
    },
  ];

  // Builds the colored shirt/jacket/hoodie + sleeves (strictly Low LOD for InstancedMesh crowd)
  const buildSpectatorBodyGeo = (spec: SpectatorArchetypeSpec): THREE.BufferGeometry => {
    const parts: { geo: THREE.BufferGeometry; color: string }[] = [];
    const torso = new THREE.BoxGeometry(spec.torsoW, spec.torsoH, spec.torsoD);
    torso.translate(0, 0.39, 0);
    parts.push({ geo: torso, color: '#ffffff' });

    const chestPad = new THREE.BoxGeometry(spec.shoulderW, spec.torsoH * 0.44, spec.torsoD + 0.02);
    chestPad.translate(0, 0.49, 0);
    parts.push({ geo: chestPad, color: '#f4f4f5' });

    if (spec.outfit === 'hoodie_relaxed') {
      const hood = new THREE.CylinderGeometry(0.14, 0.17, 0.14, 6, 1, true);
      hood.rotateX(0.45);
      hood.translate(0, 0.62, -0.09);
      parts.push({ geo: hood, color: '#e4e4e7' });
      const pocket = new THREE.BoxGeometry(spec.torsoW * 0.68, 0.13, 0.04);
      pocket.translate(0, 0.27, spec.torsoD * 0.5 + 0.015);
      parts.push({ geo: pocket, color: '#d4d4d8' });
    } else if (spec.outfit === 'jacket_clap') {
      const lapelL = new THREE.BoxGeometry(0.08, spec.torsoH * 0.72, 0.03);
      lapelL.translate(-0.075, 0.43, spec.torsoD * 0.5 + 0.015);
      const lapelR = new THREE.BoxGeometry(0.08, spec.torsoH * 0.72, 0.03);
      lapelR.translate(0.075, 0.43, spec.torsoD * 0.5 + 0.015);
      const innerTee = new THREE.BoxGeometry(0.11, spec.torsoH * 0.76, 0.02);
      innerTee.translate(0, 0.43, spec.torsoD * 0.5 + 0.005);
      parts.push(
        { geo: lapelL, color: '#e5e7eb' },
        { geo: lapelR, color: '#e5e7eb' },
        { geo: innerTee, color: '#9ca3af' }
      );
    } else if (spec.outfit === 'polo_casual') {
      const collar = new THREE.CylinderGeometry(0.095, 0.11, 0.06, 6, 1, true);
      collar.translate(0, 0.62, 0.01);
      parts.push({ geo: collar, color: '#d4d4d8' });
    } else if (spec.outfit === 'jersey_wave') {
      const stripe = new THREE.BoxGeometry(spec.torsoW + 0.01, 0.09, spec.torsoD + 0.015);
      stripe.translate(0, 0.43, 0);
      parts.push({ geo: stripe, color: '#d4d4d8' });
    }

    const sx = spec.shoulderW * 0.56;
    if (spec.outfit === 'tshirt_cheer') {
      const armL = new THREE.CylinderGeometry(0.062, 0.052, 0.38, 5, 1, true);
      armL.rotateZ(-2.55);
      armL.rotateX(0.28);
      armL.translate(-sx - 0.07, 0.74, 0.08);
      const armR = new THREE.CylinderGeometry(0.062, 0.052, 0.38, 5, 1, true);
      armR.rotateZ(2.55);
      armR.rotateX(0.28);
      armR.translate(sx + 0.07, 0.74, 0.08);
      parts.push({ geo: armL, color: '#f8fafc' }, { geo: armR, color: '#f8fafc' });
    } else if (spec.outfit === 'jersey_wave') {
      const armL = new THREE.CylinderGeometry(0.066, 0.055, 0.36, 5, 1, true);
      armL.rotateZ(0.24);
      armL.translate(-sx - 0.04, 0.45, 0.04);
      const armR = new THREE.CylinderGeometry(0.066, 0.055, 0.40, 5, 1, true);
      armR.rotateZ(2.65);
      armR.rotateX(0.22);
      armR.translate(sx + 0.08, 0.76, 0.07);
      parts.push({ geo: armL, color: '#f8fafc' }, { geo: armR, color: '#f8fafc' });
    } else if (spec.outfit === 'jacket_clap') {
      const armL = new THREE.CylinderGeometry(0.056, 0.048, 0.36, 5, 1, true);
      armL.rotateX(-1.05);
      armL.rotateZ(-0.45);
      armL.translate(-sx + 0.02, 0.49, 0.14);
      const armR = new THREE.CylinderGeometry(0.056, 0.048, 0.36, 5, 1, true);
      armR.rotateX(-1.05);
      armR.rotateZ(0.45);
      armR.translate(sx - 0.02, 0.49, 0.14);
      parts.push({ geo: armL, color: '#f4f4f5' }, { geo: armR, color: '#f4f4f5' });
    } else {
      const armL = new THREE.CylinderGeometry(0.064, 0.054, 0.36, 5, 1, true);
      armL.rotateZ(0.26);
      armL.rotateX(-0.32);
      armL.translate(-sx - 0.03, 0.44, 0.07);
      const armR = new THREE.CylinderGeometry(0.064, 0.054, 0.36, 5, 1, true);
      armR.rotateZ(-0.26);
      armR.rotateX(-0.32);
      armR.translate(sx + 0.03, 0.44, 0.07);
      parts.push({ geo: armL, color: '#f4f4f5' }, { geo: armR, color: '#f4f4f5' });
    }

    return mergeColoredParts(parts);
  };

  // Builds trousers + sneakers + neck + tapered Low-LOD head + hair/hat/cap (baked vertexColors)
  const buildSpectatorDetailsGeo = (spec: SpectatorArchetypeSpec): THREE.BufferGeometry => {
    const parts: { geo: THREE.BufferGeometry; color: string }[] = [];

    // Seated / standing-leaning legs + shoes
    const hipW = spec.torsoW * 0.27;
    const thighL = new THREE.CylinderGeometry(0.075, 0.066, 0.28, 5, 1, true);
    thighL.rotateX(Math.PI * 0.46);
    thighL.translate(-hipW, 0.17, 0.12);
    const thighR = new THREE.CylinderGeometry(0.075, 0.066, 0.28, 5, 1, true);
    thighR.rotateX(Math.PI * 0.46);
    thighR.translate(hipW, 0.17, 0.12);
    const shinL = new THREE.CylinderGeometry(0.062, 0.052, 0.26, 5, 1, true);
    shinL.translate(-hipW, 0.04, 0.23);
    const shinR = new THREE.CylinderGeometry(0.062, 0.052, 0.26, 5, 1, true);
    shinR.translate(hipW, 0.04, 0.23);
    const shoeL = new THREE.BoxGeometry(0.11, 0.06, 0.18);
    shoeL.translate(-hipW, -0.08, 0.26);
    const shoeR = new THREE.BoxGeometry(0.11, 0.06, 0.18);
    shoeR.translate(hipW, -0.08, 0.26);
    parts.push(
      { geo: thighL, color: spec.pants },
      { geo: thighR, color: spec.pants },
      { geo: shinL, color: spec.pants },
      { geo: shinR, color: spec.pants },
      { geo: shoeL, color: spec.shoes },
      { geo: shoeR, color: spec.shoes }
    );

    // Neck + tapered jaw-sculpted Low-LOD head
    const neck = new THREE.CylinderGeometry(0.056, 0.064, 0.09, 6, 1, true);
    neck.translate(0, 0.64, 0.01);
    const head = new THREE.SphereGeometry(0.138, 7, 5);
    const hPos = head.attributes.position;
    for (let i = 0; i < hPos.count; i++) {
      const hx = hPos.getX(i);
      const hy = hPos.getY(i);
      const hz = hPos.getZ(i);
      const jawTaper = hy < 0 ? 1 - Math.abs(hy / 0.138) * 0.28 : 1;
      const chinPush = hy < -0.04 && hz > 0 ? 0.015 : 0;
      hPos.setXYZ(i, hx * 0.92 * jawTaper, hy * 1.12, hz * 0.98 + chinPush);
    }
    head.computeVertexNormals();
    head.translate(0, 0.76, 0.02);
    parts.push({ geo: neck, color: spec.skin }, { geo: head, color: spec.skin });

    // Hair / headgear variety (compact Low-LOD silhouettes)
    if (spec.headgear === 'cap_forward' || spec.headgear === 'cap_back') {
      const capDome = new THREE.SphereGeometry(0.144, 7, 4, 0, Math.PI * 2, 0, Math.PI * 0.56);
      capDome.translate(0, 0.79, 0.015);
      const brim = new THREE.BoxGeometry(0.20, 0.028, 0.14);
      brim.rotateX(spec.headgear === 'cap_forward' ? 0.12 : -0.15);
      brim.translate(0, 0.805, spec.headgear === 'cap_forward' ? 0.12 : -0.10);
      parts.push({ geo: capDome, color: spec.headgearColor }, { geo: brim, color: spec.headgearColor });
    } else if (spec.headgear === 'beanie') {
      const beanie = new THREE.SphereGeometry(0.146, 7, 5, 0, Math.PI * 2, 0, Math.PI * 0.62);
      beanie.scale(0.96, 1.08, 0.98);
      beanie.translate(0, 0.80, 0.01);
      const cuff = new THREE.CylinderGeometry(0.148, 0.148, 0.036, 8, 1, true);
      cuff.translate(0, 0.79, 0.015);
      parts.push({ geo: beanie, color: spec.headgearColor }, { geo: cuff, color: spec.headgearColor });
    } else if (spec.headgear === 'hair_curly') {
      const crown = new THREE.IcosahedronGeometry(0.152, 1);
      crown.scale(1.02, 0.88, 1.02);
      crown.translate(0, 0.81, 0.0);
      parts.push({ geo: crown, color: spec.hair });
    } else {
      const swept = new THREE.SphereGeometry(0.145, 7, 4, 0, Math.PI * 2, 0, Math.PI * 0.62);
      swept.scale(0.96, 1.02, 1.04);
      swept.translate(0, 0.795, 0.005);
      const crest = new THREE.BoxGeometry(0.14, 0.055, 0.18);
      crest.rotateX(-0.18);
      crest.translate(0, 0.88, 0.02);
      parts.push({ geo: swept, color: spec.hair }, { geo: crest, color: spec.hair });
    }

    return mergeColoredParts(parts);
  };

  const standCount = Math.max(1, validStandSlots.length);
  const grandstandPositions: THREE.Vector3[] = [];
  const crowdBodyMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: 0.76,
    metalness: 0.02,
  });
  const crowdDetailMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: 0.66,
    metalness: 0.02,
  });
  // 6 stepped rows x 14 seats = 84 spectators per stand on Ultra/High, gracefully scaled down for lower tiers
  const crowdCols = gd.sceneryDensityRatio >= 0.7 ? 14 : gd.sceneryDensityRatio >= 0.45 ? 11 : 8;
  const crowdRows = 6;
  const crowdPerStand = crowdCols * crowdRows;
  const totalCrowd = validStandSlots.length * crowdPerStand;
  const variantMaxCount = Math.max(1, Math.ceil(totalCrowd / SPECTATOR_ARCHETYPES.length) + 16);

  const crowdBodyInsts: THREE.InstancedMesh[] = [];
  const crowdHeadInsts: THREE.InstancedMesh[] = [];
  const crowdVariantCounts: number[] = [];
  SPECTATOR_ARCHETYPES.forEach((arch) => {
    const bodyInst = new THREE.InstancedMesh(buildSpectatorBodyGeo(arch), crowdBodyMat, variantMaxCount);
    const headInst = new THREE.InstancedMesh(buildSpectatorDetailsGeo(arch), crowdDetailMat, variantMaxCount);
    bodyInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    headInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    crowdBodyInsts.push(bodyInst);
    crowdHeadInsts.push(headInst);
    crowdVariantCounts.push(0);
  });

  const crowdBasePositions: THREE.Vector3[] = [];
  const crowdBaseRots: number[] = [];
  const crowdBaseScales: number[] = [];
  const crowdVariantIdx: number[] = [];
  const crowdVariantSlot: number[] = [];
  const windUniform = { value: 0 };

  const crowdPalette = isHistoricEra
    ? [
        new THREE.Color('#9c5723'), // mustard 70s/80s
        new THREE.Color('#324d7d'), // vintage denim
        new THREE.Color('#802a2a'), // burgundy jacket
        new THREE.Color('#d6d4cf'), // cream/beige
        new THREE.Color('#415426'), // olive/retro green
        new THREE.Color('#ab7f26'), // ochre/gold
        new THREE.Color('#38414d'), // charcoal wool
        new THREE.Color('#2b5c34'), // Brazil vintage green
      ]
    : [
        new THREE.Color('#cfb246'),
        new THREE.Color('#2e693f'),
        new THREE.Color('#b54141'),
        new THREE.Color('#668fa8'),
        new THREE.Color('#bd6836'),
        new THREE.Color('#e5e7eb'),
        new THREE.Color('#27303d'),
        new THREE.Color('#7a5b94'),
      ];

  // FIA Safety Catch Fence diamond-mesh texture screen in front of grandstands
  const fenceGeo = new THREE.PlaneGeometry(34, 2.8);
  const catchFenceTex = createCatchFenceTexture();
  catchFenceTex.anisotropy = gd.anisotropy;
  anisoTextures.push(catchFenceTex);
  const fenceMat = new THREE.MeshStandardMaterial({
    map: catchFenceTex,
    transparent: true,
    alphaTest: 0.35,
    metalness: 0.82,
    roughness: 0.28,
    side: THREE.DoubleSide,
  });

  const seatAccentHex = isHistoricEra
    ? themeId === 'interlagos' || themeId === 'imola'
      ? '#2b5932'
      : '#57534e'
    : themeId === 'interlagos' || themeId === 'imola'
    ? '#2d633b'
    : themeId === 'yas_marina' || themeId === 'marina_bay'
    ? '#356a8c'
    : themeId === 'spa' || themeId === 'red_bull_ring'
    ? '#9e3838'
    : themeId === 'zandvoort'
    ? '#b56135'
    : '#43678f';
  const standSeatTex = createGrandstandSeatTexture(seatAccentHex);
  standSeatTex.anisotropy = gd.anisotropy;
  anisoTextures.push(standSeatTex);
  const concreteStandMat = new THREE.MeshStandardMaterial({
    color: isHistoricEra ? '#44403c' : '#3a414a',
    roughness: 0.8,
  });
  const standSeatMat = new THREE.MeshStandardMaterial({
    map: standSeatTex,
    roughness: 0.56,
    metalness: 0.08,
  });
  const bucketSeatMat = new THREE.MeshStandardMaterial({
    color: seatAccentHex,
    roughness: isHistoricEra ? 0.65 : 0.44,
    metalness: 0.1,
  });
  const stairMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.78 });
  const canopyColor = isHistoricEra
    ? themeId === 'interlagos' || themeId === 'imola'
      ? '#2a4d2f'
      : '#78716c'
    : themeId === 'interlagos' || themeId === 'imola'
    ? '#2d633b'
    : themeId === 'monaco' || themeId === 'cota'
    ? '#d8dde3'
    : themeId === 'yas_marina' || themeId === 'marina_bay'
    ? '#356a8c'
    : themeId === 'zandvoort'
    ? '#b86839'
    : '#9e3838';

  // Grounded deep plinth + 3 concrete deck tiers + 6 3D seat rows + 2 access stairways
  const standPlinthInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(11.6, 48.0, 33.4),
    concreteStandMat,
    standCount
  );
  const tier1Inst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(3.2, 2.0, 33),
    standSeatMat,
    standCount
  );
  const tier2Inst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(3.2, 3.6, 33),
    standSeatMat,
    standCount
  );
  const tier3Inst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(3.2, 5.2, 33),
    concreteStandMat,
    standCount
  );
  const seatBackRowInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.18, 0.54, 31.2),
    bucketSeatMat,
    standCount * 6
  );
  const seatPanRowInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.54, 0.14, 31.2),
    bucketSeatMat,
    standCount * 6
  );
  const stairAisleInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(9.6, 0.25, 1.45),
    stairMat,
    standCount * 2
  );
  const standBackWallInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.6, 7.2, 33.4),
    concreteStandMat,
    standCount
  );
  const standColumnInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.22, 0.26, 8.2, 8),
    postMat,
    standCount * 4
  );
  const canopyInst = new THREE.InstancedMesh(
    makeBeveledCapGeo(12.4, 0.52, 35.2, 0.14),
    new THREE.MeshStandardMaterial({ color: canopyColor, roughness: 0.36 }),
    standCount
  );
  const canopyTrussInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(10.8, 0.34, 0.28),
    steelBeamMat,
    standCount * 4
  );
  const fasciaInst = new THREE.InstancedMesh(
    makeBeveledCapGeo(0.38, 0.96, 35.4, 0.08),
    new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.32, metalness: 0.6 }),
    standCount
  );
  const standLightInst = isNight
    ? new THREE.InstancedMesh(
        new THREE.BoxGeometry(0.35, 0.22, 32),
        new THREE.MeshStandardMaterial({
          color: '#fef9c3',
          emissive: new THREE.Color('#fef08a'),
          emissiveIntensity: 1.85,
        }),
        standCount
      )
    : !isHistoricEra && gd.enableDetailProps
    ? new THREE.InstancedMesh(
        new THREE.BoxGeometry(0.18, 0.22, 33.8),
        new THREE.MeshStandardMaterial({
          color: seatAccentHex,
          emissive: new THREE.Color(seatAccentHex),
          emissiveIntensity: 0.85,
          roughness: 0.3,
        }),
        standCount
      )
    : null;
  tier3Inst.receiveShadow = true;

  const fenceInst = new THREE.InstancedMesh(fenceGeo, fenceMat, standCount);
  const fPoleInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.05, 0.05, 3.2, 6),
    postMat,
    standCount * 3
  );
  const flagPlaneGeo = new THREE.PlaneGeometry(2.6, 1.7, 4, 2);
  const brazilFlagMat = new THREE.MeshStandardMaterial({
    map: brazilFlagTex,
    side: THREE.DoubleSide,
    roughness: 0.55,
  });
  brazilFlagMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windUniform;
    shader.vertexShader =
      `uniform float uWindTime;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        float wave = sin(uWindTime * 4.2 + position.x * 2.1) * uv.x * 0.22;
        transformed.z += wave;
        `
      );
  };
  const bFlagInst =
    standCount > 0 ? new THREE.InstancedMesh(flagPlaneGeo, brazilFlagMat, standCount * 3) : null;
  let flagIdx = 0;

  let crowdIdx = 0;
  let poleIdx = 0;
  let colIdx = 0;
  let seatRowIdx = 0;
  let stairIdx = 0;
  const standQuat = new THREE.Quaternion();
  const standSlopeQuat = new THREE.Quaternion();
  const crowdStandRanges: { start: number; count: number; center: THREE.Vector3 }[] = [];

  validStandSlots.forEach((slot, sIdx) => {
    const { pos: standPos, tan, right, side, fencePos } = slot;
    standQuat.setFromUnitVectors(zForward, tan);
    grandstandPositions.push(standPos.clone());
    const standCrowdStart = crowdIdx;

    // Grounded concrete plinth reaching -47.5m below stand deck so stands never float on steep slopes
    dummy.position.copy(standPos).addScaledVector(right, side * 0.2);
    dummy.position.y -= 23.5;
    dummy.quaternion.copy(standQuat);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    standPlinthInst.setMatrixAt(sIdx, dummy.matrix);

    // 3 stepped concrete tiers stepped away from track (+side)
    [
      { inst: tier1Inst, xOff: -2.9, yOff: 1.0 },
      { inst: tier2Inst, xOff: 0.0, yOff: 1.8 },
      { inst: tier3Inst, xOff: 2.9, yOff: 2.6 },
    ].forEach((tier) => {
      dummy.position.copy(standPos).addScaledVector(right, side * tier.xOff);
      dummy.position.y += tier.yOff;
      dummy.quaternion.copy(standQuat);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      tier.inst.setMatrixAt(sIdx, dummy.matrix);
    });

    // 6 distinct 3D seat rows (seat pans + backrests facing track)
    for (let r = 0; r < 6; r++) {
      const rxOff = (-3.7 + r * 1.48) * side;
      const ryOff = 2.08 + r * 0.64;
      dummy.position.copy(standPos).addScaledVector(right, rxOff);
      dummy.position.y += ryOff;
      dummy.quaternion.copy(standQuat);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      seatPanRowInst.setMatrixAt(seatRowIdx, dummy.matrix);

      dummy.position.copy(standPos).addScaledVector(right, rxOff + side * 0.26);
      dummy.position.y += ryOff + 0.26;
      dummy.updateMatrix();
      seatBackRowInst.setMatrixAt(seatRowIdx, dummy.matrix);
      seatRowIdx++;
    }

    // 2 sloped central/lateral concrete stairways cutting cleanly across tiers
    for (const szOff of [-7.2, 7.2]) {
      dummy.position
        .copy(standPos)
        .addScaledVector(tan, szOff)
        .addScaledVector(right, side * 0.1);
      dummy.position.y += 3.65;
      standSlopeQuat.setFromAxisAngle(zForward, side * 0.36);
      dummy.quaternion.copy(standQuat).multiply(standSlopeQuat);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      stairAisleInst.setMatrixAt(stairIdx++, dummy.matrix);
    }

    // Rear wind/noise wall behind top tier
    dummy.position.copy(standPos).addScaledVector(right, side * 4.5);
    dummy.position.y += 3.5;
    dummy.quaternion.copy(standQuat);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    standBackWallInst.setMatrixAt(sIdx, dummy.matrix);

    // 4 steel support columns & under-canopy roof trusses (vigas) supporting the overhanging canopy
    [-14, -4.6, 4.6, 14].forEach((cz) => {
      dummy.position
        .copy(standPos)
        .addScaledVector(right, side * 4.2)
        .addScaledVector(tan, cz);
      dummy.position.y += 3.7;
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      standColumnInst.setMatrixAt(colIdx, dummy.matrix);

      dummy.position
        .copy(standPos)
        .addScaledVector(right, side * 0.1)
        .addScaledVector(tan, cz);
      dummy.position.y += 7.36;
      dummy.quaternion.copy(standQuat);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      canopyTrussInst.setMatrixAt(colIdx, dummy.matrix);
      colIdx++;
    });

    // Canopy roof tilted cleanly over the 6 seating rows + front fascia beam
    dummy.position.copy(standPos).addScaledVector(right, side * 0.15);
    dummy.position.y += 7.72;
    dummy.quaternion.copy(standQuat);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    canopyInst.setMatrixAt(sIdx, dummy.matrix);

    dummy.position.copy(standPos).addScaledVector(right, -side * 5.6);
    dummy.position.y += 7.5;
    dummy.quaternion.copy(standQuat);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    fasciaInst.setMatrixAt(sIdx, dummy.matrix);

    if (standLightInst) {
      dummy.position.copy(standPos).addScaledVector(right, -side * 4.9);
      dummy.position.y += 7.25;
      dummy.quaternion.copy(standQuat);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      standLightInst.setMatrixAt(sIdx, dummy.matrix);
    }

    // FIA Catch Fence
    dummy.position.copy(fencePos);
    dummy.quaternion.setFromUnitVectors(xRight, tan);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    fenceInst.setMatrixAt(sIdx, dummy.matrix);

    for (let f = -1; f <= 1; f++) {
      const fPos = standPos
        .clone()
        .addScaledVector(tan, f * 10)
        .addScaledVector(right, -side * 3.8);
      fPos.y += 8.05;

      dummy.position.copy(fPos);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      fPoleInst.setMatrixAt(poleIdx++, dummy.matrix);

      if (bFlagInst) {
        dummy.position.set(fPos.x, fPos.y + 0.9, fPos.z);
        dummy.quaternion.copy(standQuat);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        bFlagInst.setMatrixAt(flagIdx++, dummy.matrix);
      }
    }

    const faceTrackYaw = Math.atan2(-right.x * side, -right.z * side);
    for (let r = 0; r < crowdRows; r++) {
      for (let col = 0; col < crowdCols; col++) {
        // Leave aisle corridors around z = ±7.2 clear of seated fans
        const rawZ = ((col + 0.5) / crowdCols - 0.5) * 29.5;
        const localZ = Math.abs(Math.abs(rawZ) - 7.2) < 0.75 ? rawZ + (rawZ >= 0 ? 0.8 : -0.8) : rawZ;
        const localX = (-3.7 + r * 1.48) * side;
        const cPos = standPos
          .clone()
          .addScaledVector(tan, localZ)
          .addScaledVector(right, localX);
        cPos.y += 2.15 + r * 0.64;

        const rotY = faceTrackYaw + (Math.random() - 0.5) * 0.4;
        const sc = 0.88 + Math.random() * 0.22;
        const variant = (crowdIdx * 3 + col * 2 + r) % SPECTATOR_ARCHETYPES.length;
        const slot = crowdVariantCounts[variant]++;

        crowdBasePositions.push(cPos);
        crowdBaseRots.push(rotY);
        crowdBaseScales.push(sc);
        crowdVariantIdx.push(variant);
        crowdVariantSlot.push(slot);

        dummy.position.copy(cPos);
        dummy.rotation.set(0, rotY, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        crowdBodyInsts[variant].setMatrixAt(slot, dummy.matrix);
        crowdHeadInsts[variant].setMatrixAt(slot, dummy.matrix);
        crowdBodyInsts[variant].setColorAt(slot, crowdPalette[(crowdIdx + col + r) % crowdPalette.length]);
        crowdIdx++;
      }
    }
    crowdStandRanges.push({
      start: standCrowdStart,
      count: crowdIdx - standCrowdStart,
      center: standPos.clone(),
    });
  });

  if (validStandSlots.length > 0) {
    seatPanRowInst.count = seatRowIdx;
    seatBackRowInst.count = seatRowIdx;
    stairAisleInst.count = stairIdx;
    standColumnInst.count = colIdx;
    canopyTrussInst.count = colIdx;
    const standMeshes: THREE.InstancedMesh[] = [
      standPlinthInst,
      tier1Inst,
      tier2Inst,
      tier3Inst,
      seatPanRowInst,
      seatBackRowInst,
      stairAisleInst,
      standBackWallInst,
      standColumnInst,
      canopyTrussInst,
      canopyInst,
      fasciaInst,
      fenceInst,
      fPoleInst,
    ];
    if (bFlagInst) {
      bFlagInst.count = flagIdx;
      standMeshes.push(bFlagInst);
    }
    if (standLightInst) standMeshes.push(standLightInst);
    standMeshes.forEach((inst) => {
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      freezeStatic(inst);
      markPerfCategory(inst, 'buildings');
      group.add(inst);
    });
    for (let v = 0; v < SPECTATOR_ARCHETYPES.length; v++) {
      const count = crowdVariantCounts[v];
      const bInst = crowdBodyInsts[v];
      const hInst = crowdHeadInsts[v];
      bInst.count = count;
      hInst.count = count;
      bInst.instanceMatrix.needsUpdate = true;
      hInst.instanceMatrix.needsUpdate = true;
      if (bInst.instanceColor) bInst.instanceColor.needsUpdate = true;
      bInst.computeBoundingSphere();
      hInst.computeBoundingSphere();
      markPerfCategory(bInst, 'crowd');
      markPerfCategory(hInst, 'crowd');
      group.add(bInst, hInst);
    }

    if (useAtlasAds) {
      validStandSlots.forEach((slot, sIdx) => {
        const isMainStand = sIdx < 3;
        if (isHistoricEra && !isMainStand && sIdx % 2 === 1) return;
        const fasciaPos = slot.pos
          .clone()
          .addScaledVector(slot.right, -slot.side * 5.88)
          .addScaledVector(worldUp, 7.50);
        pushAdBoardSpec(
          fasciaPos,
          slot.tan,
          worldUp,
          19.0,
          0.94,
          0.18,
          sIdx + 2,
          isMainStand ? 0 : 2
        );
      });
    }
  }

  // 6B. FIA Metallic Catch Fences mounted above Armco/concrete barriers on corners & main straight
  if (gd.enableDetailProps) {
    const perimFencePanels: THREE.Matrix4[] = [];
    const perimFencePosts: THREE.Matrix4[] = [];
    const perimGeo = new THREE.PlaneGeometry(14, 2.5);
    const perimPostGeo = new THREE.CylinderGeometry(0.05, 0.06, 2.9, 6);
    const baseWallH = themeId === 'monaco' ? 1.55 : 1.2;
    const fenceStep = Math.max(8, Math.round(samples / 36));
    for (let i = 0; i < samples; i += fenceStep) {
      const tCur = i / samples;
      // Skip Monaco Louis II tunnel roof
      if (themeId === 'monaco' && tCur >= 0.505 && tCur <= 0.590) continue;
      const pt = samplePoints[i];
      const tan = sampleTangents[i];
      const right = sampleBinormals[i];
      const curv = curvVecs[i];
      const isCorner = curv.length() > 0.095;
      const isMainStraight = tCur < 0.08 || tCur > 0.92;
      if (!isCorner && !isMainStraight) continue;

      const sidesToFence = isCorner ? [curv.dot(right) > 0 ? -1 : 1] : [1];
      for (const side of sidesToFence) {
        if (side === -1 && tCur >= 0.85) continue;
        const rSide = side < 0 ? sampleRunoffLeft[i] : sampleRunoffRight[i];
        const lat = side * (halfW + curbW + rSide + 0.28);
        const fPos = pt.clone().addScaledVector(right, lat);
        const fY = pt.y + right.y * lat + baseWallH + 1.15;

        dummy.position.set(fPos.x, fY, fPos.z);
        dummy.quaternion.setFromUnitVectors(xRight, tan);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        perimFencePanels.push(dummy.matrix.clone());

        for (const pzOff of [-6.8, 0, 6.8]) {
          dummy.position.set(
            fPos.x + tan.x * pzOff,
            fY - 0.15,
            fPos.z + tan.z * pzOff
          );
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          perimFencePosts.push(dummy.matrix.clone());
        }
      }
    }
    if (perimFencePanels.length > 0) {
      const pfInst = new THREE.InstancedMesh(perimGeo, fenceMat, perimFencePanels.length);
      perimFencePanels.forEach((m, idx) => pfInst.setMatrixAt(idx, m));
      pfInst.instanceMatrix.needsUpdate = true;
      pfInst.computeBoundingSphere();
      freezeStatic(pfInst);
      markPerfCategory(pfInst, 'buildings');
      group.add(pfInst);

      const ppInst = new THREE.InstancedMesh(perimPostGeo, postMat, perimFencePosts.length);
      perimFencePosts.forEach((m, idx) => ppInst.setMatrixAt(idx, m));
      ppInst.instanceMatrix.needsUpdate = true;
      ppInst.computeBoundingSphere();
      freezeStatic(ppInst);
      markPerfCategory(ppInst, 'buildings');
      group.add(ppInst);
    }
  }

  // 7. Circuit-Specific Skylines, Flora, Terrain Landmarks & Wind-Animated Foliage
  const applyShaderWind = (mat: THREE.MeshStandardMaterial, amp = 0.18) => {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = windUniform;
      shader.vertexShader =
        `uniform float uWindTime;\n` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          float wFactor = max(0.0, position.y + 1.2) * ${amp.toFixed(3)};
          transformed.x += sin(uWindTime * 1.7 + position.z * 0.7) * wFactor;
          transformed.z += cos(uWindTime * 1.3 + position.x * 0.7) * wFactor * 0.7;
          `
        );
    };
  };
  let updateAnimatedLandmarks: ((timeSec: number) => void) | undefined;

  const waterNormalTex = createWaterNormalTexture(256);
  waterNormalTex.anisotropy = gd.anisotropy;
  anisoTextures.push(waterNormalTex);
  let hasAnimatedWater = false;

  const isLowVegetationTier = gd.sceneryDetail === 'very_low' || gd.sceneryDetail === 'low';
  const vegPassOpts = {
    densityRatio: gd.sceneryDensityRatio,
    isLowDetail: isLowVegetationTier,
    anisotropy: gd.anisotropy,
  };

  if (themeId === 'monaco') {
    const monacoColliders = buildMonacoCityscape(
      group,
      curve,
      samplePoints,
      sampleTangents,
      sampleBinormals,
      halfW,
      curbW,
      checker,
      terrainMesh,
      vegPassOpts
    );
    buildingColliders.push(...monacoColliders);
    if (isNight) {
      [0.515, 0.538, 0.562, 0.584].forEach((tt) => {
        const sIdx = Math.floor(tt * samples) % samples;
        const pt = samplePoints[sIdx];
        nightLightAnchors.push(new THREE.Vector3(pt.x, pt.y + 6.5, pt.z));
      });
    }
  } else if (themeId === 'yas_marina' || themeId === 'marina_bay') {
    // Night Circuit: Floodlight pylons batched + warm ground flood pools + modern skyscrapers + palms
    const pylonCount = themeId === 'marina_bay' ? 36 : 28;
    const pylonPoleInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.32, 0.48, 20, 8),
      new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.72, roughness: 0.3 }),
      pylonCount
    );
    pylonPoleInst.receiveShadow = false;
    pylonPoleInst.castShadow = false;
    const pylonHeadInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(3.8, 0.48, 1.15),
      new THREE.MeshBasicMaterial({ color: isNight ? '#fffbeb' : '#cbd5e1' }),
      pylonCount
    );
    pylonHeadInst.castShadow = false;
    pylonHeadInst.receiveShadow = false;
    if (isNight) pylonHeadInst.userData.skipAO = true;

    const poolRadius = Math.min(11.5, halfW * 0.98);
    const floodPoolInst = isNight
      ? new THREE.InstancedMesh(
          new THREE.CircleGeometry(poolRadius, 20),
          createFloodlightPoolMaterial(0.18),
          pylonCount
        )
      : null;
    if (floodPoolInst) {
      floodPoolInst.castShadow = false;
      floodPoolInst.receiveShadow = false;
      floodPoolInst.userData.skipAO = true;
    }

    const isTightStreetNight = themeId === 'marina_bay';
    const floodBeamInst =
      isNight && !isTightStreetNight && gd.sceneryDetail !== 'very_low' && gd.sceneryDetail !== 'low'
        ? new THREE.InstancedMesh(
            new THREE.ConeGeometry(Math.min(4.2, halfW * 0.58), 1.0, 18, 1, true),
            createFloodlightBeamMaterial(0.075),
            pylonCount
          )
        : null;
    if (floodBeamInst) {
      floodBeamInst.castShadow = false;
      floodBeamInst.receiveShadow = false;
      floodBeamInst.userData.skipAO = true;
    }

    let placedPylons = 0;
    const poolBasis = new THREE.Matrix4();
    const poolRotX = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
    for (let f = 0; f < pylonCount; f++) {
      const ft = f / pylonCount;
      const sIdx = Math.floor(ft * samples) % samples;
      const pt = samplePoints[sIdx];
      const tan = sampleTangents[sIdx];
      const right = sampleBinormals[sIdx];
      const norm = sampleNormals[sIdx];
      if (isNight) {
        nightLightAnchors.push(new THREE.Vector3(pt.x, pt.y + 8.6, pt.z));
      }
      let side = f % 2 === 0 ? 1 : -1;
      const rSideA = getRunoff(ft, side);
      let bx = pt.x + right.x * side * (halfW + curbW + rSideA + TRACK_CORRIDOR_MARGIN + 8.5);
      let bz = pt.z + right.z * side * (halfW + curbW + rSideA + TRACK_CORRIDOR_MARGIN + 8.5);
      if (!checker.canPlace(bx, bz, 2.2, TRACK_CORRIDOR_MARGIN)) {
        side = -side;
        const rSideB = getRunoff(ft, side);
        bx = pt.x + right.x * side * (halfW + curbW + rSideB + TRACK_CORRIDOR_MARGIN + 8.5);
        bz = pt.z + right.z * side * (halfW + curbW + rSideB + TRACK_CORRIDOR_MARGIN + 8.5);
        if (!checker.canPlace(bx, bz, 2.2, TRACK_CORRIDOR_MARGIN)) continue;
      }
      checker.registerFootprint(bx, bz, 2.2);
      const yaw = Math.atan2(pt.x - bx, pt.z - bz);
      const pylonY = meshTerrainRange(bx, bz, 1.4).minY - 0.15;

      dummy.position.set(bx, pylonY + 9.2, bz);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      pylonPoleInst.setMatrixAt(placedPylons, dummy.matrix);

      dummy.position.set(bx, pylonY + 19.35, bz);
      dummy.rotation.set(0, yaw, 0);
      dummy.rotateX(-0.38);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      pylonHeadInst.setMatrixAt(placedPylons, dummy.matrix);

      if (floodPoolInst) {
        dummy.position.copy(pt).addScaledVector(norm, 0.045);
        poolBasis.makeBasis(right, norm, tan);
        dummy.quaternion.setFromRotationMatrix(poolBasis).multiply(poolRotX);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        floodPoolInst.setMatrixAt(placedPylons, dummy.matrix);
      }

      if (floodBeamInst) {
        _beamHead.set(bx, pylonY + 19.35, bz);
        _beamTarget.set(pt.x, pt.y + 0.3, pt.z);
        _beamDir.subVectors(_beamTarget, _beamHead);
        const beamLen = Math.max(4.0, _beamDir.length());
        _beamDir.divideScalar(beamLen);
        dummy.position.copy(_beamHead).addScaledVector(_beamDir, beamLen * 0.5);
        dummy.quaternion.setFromUnitVectors(_coneDownAxis, _beamDir);
        dummy.scale.set(1, beamLen, 1);
        dummy.updateMatrix();
        floodBeamInst.setMatrixAt(placedPylons, dummy.matrix);
      }
      buildingColliders.push({
        x: bx,
        z: bz,
        halfW: 0.55,
        halfD: 0.55,
        rotY: yaw,
        height: 20,
        radius: 0.62,
        y: pylonY,
        isCircle: true,
        label: 'Torre de Iluminação',
      });
      placedPylons++;
    }
    pylonPoleInst.count = placedPylons;
    pylonHeadInst.count = placedPylons;
    pylonPoleInst.instanceMatrix.needsUpdate = true;
    pylonHeadInst.instanceMatrix.needsUpdate = true;
    pylonPoleInst.computeBoundingSphere();
    pylonHeadInst.computeBoundingSphere();
    freezeStatic(pylonPoleInst);
    freezeStatic(pylonHeadInst);
    markPerfCategory(pylonPoleInst, 'buildings');
    markPerfCategory(pylonHeadInst, 'buildings');
    group.add(pylonPoleInst, pylonHeadInst);
    if (floodPoolInst) {
      floodPoolInst.count = placedPylons;
      floodPoolInst.instanceMatrix.needsUpdate = true;
      floodPoolInst.computeBoundingSphere();
      freezeStatic(floodPoolInst);
      group.add(floodPoolInst);
    }
    if (floodBeamInst) {
      floodBeamInst.count = placedPylons;
      floodBeamInst.instanceMatrix.needsUpdate = true;
      floodBeamInst.computeBoundingSphere();
      freezeStatic(floodBeamInst);
      group.add(floodBeamInst);
    }

    // Modern illuminated skyscrapers with detailed curtain-wall facade texture
    const towerCount = themeId === 'marina_bay' ? 54 : 34;
    const skyFacadeTex = createModernFacadeTexture('#0f172a', '#1e3a5f', '#38bdf8', true);
    skyFacadeTex.anisotropy = gd.anisotropy;
    anisoTextures.push(skyFacadeTex);
    const towerInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(14, 56, 14),
      new THREE.MeshStandardMaterial({
        map: skyFacadeTex,
        emissiveMap: skyFacadeTex,
        emissive: new THREE.Color('#38bdf8'),
        emissiveIntensity: 0.28,
        roughness: 0.32,
        metalness: 0.35,
      }),
      towerCount
    );
    const crownHex = themeId === 'marina_bay' ? '#06b6d4' : '#38bdf8';
    const towerCrownInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(14.4, 1.4, 14.4),
      new THREE.MeshStandardMaterial({
        color: crownHex,
        emissive: new THREE.Color(crownHex),
        emissiveIntensity: 0.9,
        roughness: 0.25,
      }),
      towerCount
    );
    const towerPalette = [
      new THREE.Color('#e2e8f0'),
      new THREE.Color('#bae6fd'),
      new THREE.Color('#fde68a'),
      new THREE.Color('#cbd5e1'),
    ];
    const cbdSeeds: [number, number, number, number][] = [
      [-825, -1495, 1.85, 0.2],
      [-890, -1535, 2.05, 0.6],
      [-760, -1455, 1.65, 1.1],
      [-945, -1470, 1.92, 0.35],
      [-860, -1410, 1.55, 0.8],
      [-1015, -1525, 2.15, 0.1],
      [-960, -1385, 1.72, 0.45],
      [-1085, -1440, 1.88, 0.9],
      [-1035, -1310, 1.62, 0.25],
      [-1140, -1360, 1.98, 0.7],
      [-1195, -1245, 2.10, 0.15],
      [-1255, -1185, 1.82, 0.5],
      [-1155, -1155, 1.68, 1.0],
      [-1280, -1320, 1.95, 0.3],
      [-735, -1565, 1.58, 0.65],
      [-800, -1610, 1.78, 0.85],
      [-910, -1625, 1.90, 0.4],
      [-1220, -980, 1.50, 0.2],
      [-1280, -860, 1.62, 0.75],
      [-1230, -720, 1.48, 0.5],
    ];
    let placedTowers = 0;
    const skyOriginX = mtnCenterX;
    const skyOriginZ = mtnCenterZ;
    for (let i = 0; i < towerCount; i++) {
      let tx: number;
      let tz: number;
      let h: number;
      let ang: number;
      if (themeId === 'marina_bay' && i >= 34) {
        const seed = cbdSeeds[(i - 34) % cbdSeeds.length];
        tx = seed[0];
        tz = seed[1];
        h = seed[2];
        ang = seed[3];
      } else {
        ang = (i / 34) * Math.PI * 2;
        const r =
          trackMaxHorizonRad +
          (themeId === 'marina_bay' ? 115 : 150) +
          (i % 4) * 75;
        h = 0.7 + (i % 5) * 0.28;
        tx = skyOriginX + Math.cos(ang) * r;
        tz = skyOriginZ + Math.sin(ang) * r;
      }
      if (
        isPointInTrackLoop(tx, tz, samplePoints) ||
        (themeId === 'marina_bay' && isMarinaBayHarborWater(tx, tz)) ||
        !checker.isClearOfTrackCorridor(tx, tz, 12, 70)
      ) {
        continue;
      }
      const towerGround = meshTerrainRange(tx, tz, 14);
      const baseY = towerGround.minY - 8.0;
      const sx = 0.9 + (i % 3) * 0.22;
      const sz = 0.9 + ((i + 1) % 2) * 0.2;
      dummy.position.set(tx, baseY + 28 * h, tz);
      dummy.scale.set(sx, h, sz);
      dummy.rotation.set(0, ang, 0);
      dummy.updateMatrix();
      towerInst.setMatrixAt(placedTowers, dummy.matrix);
      towerInst.setColorAt(placedTowers, towerPalette[i % towerPalette.length]);

      dummy.position.set(tx, baseY + 56 * h + 0.7, tz);
      dummy.scale.set(sx, 1, sz);
      dummy.updateMatrix();
      towerCrownInst.setMatrixAt(placedTowers, dummy.matrix);
      placedTowers++;
    }
    towerInst.count = placedTowers;
    towerCrownInst.count = placedTowers;
    towerInst.instanceMatrix.needsUpdate = true;
    towerCrownInst.instanceMatrix.needsUpdate = true;
    if (towerInst.instanceColor) towerInst.instanceColor.needsUpdate = true;
    towerInst.computeBoundingSphere();
    towerCrownInst.computeBoundingSphere();
    freezeStatic(towerInst);
    freezeStatic(towerCrownInst);
    markPerfCategory(towerInst, 'buildings');
    markPerfCategory(towerCrownInst, 'buildings');
    group.add(towerInst, towerCrownInst);

    if (themeId === 'yas_marina') {
      // Iconic glowing twin-wing W Abu Dhabi Hotel Bridge spanning cleanly outside barriers over Turn 12-14 (t = 0.812)
      const hT = 0.812;
      const hPt = curve.getPointAt(hT);
      const hTan = curve.getTangentAt(hT).normalize();
      const hRight = new THREE.Vector3().crossVectors(hTan, worldUp).normalize();
      const hotelSpanR = halfW + curbW + Math.max(getRunoff(hT, -1), getRunoff(hT, 1)) + 4.8;
      const bridgeGroup = new THREE.Group();
      const canopyMat = new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#0284c7',
        emissiveIntensity: 0.85,
        roughness: 0.2,
      });
      const ribMat = new THREE.MeshStandardMaterial({
        color: '#e0f2fe',
        emissive: '#0ea5e9',
        emissiveIntensity: 0.45,
        roughness: 0.25,
        metalness: 0.5,
      });
      const glassWingMat = new THREE.MeshStandardMaterial({
        color: '#1e3a5f',
        roughness: 0.16,
        metalness: 0.82,
      });
      [-7.5, 0, 7.5].forEach((zOff, ribIdx) => {
        const arch = new THREE.Mesh(
          new THREE.TorusGeometry(hotelSpanR, ribIdx === 1 ? 2.4 : 1.55, 12, 26, Math.PI),
          ribIdx === 1 ? canopyMat : ribMat
        );
        arch.position.set(0, -0.5, zOff);
        bridgeGroup.add(arch);
      });
      bridgeGroup.position.copy(hPt);
      bridgeGroup.quaternion.setFromUnitVectors(zForward, hTan);
      freezeStatic(bridgeGroup);
      markPerfCategory(bridgeGroup, 'buildings');
      group.add(bridgeGroup);

      [-hotelSpanR, hotelSpanR].forEach((offsetX) => {
        const px = hPt.x + hRight.x * offsetX;
        const pz = hPt.z + hRight.z * offsetX;
        const pGround = meshTerrainRange(px, pz, 4.5);
        const pierH = hPt.y + 11.5 - (pGround.minY - 22.0);
        const pier = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 4.2, pierH, 16), glassWingMat);
        pier.position.set(px, pGround.minY - 22.0 + pierH * 0.5, pz);
        freezeStatic(pier);
        markPerfCategory(pier, 'buildings');
        group.add(pier);

        const halo = new THREE.Mesh(new THREE.CylinderGeometry(3.85, 3.85, 1.1, 16), canopyMat);
        halo.position.set(px, hPt.y + 11.0, pz);
        freezeStatic(halo);
        markPerfCategory(halo, 'buildings');
        group.add(halo);

        buildingColliders.push({
          x: px,
          z: pz,
          halfW: 3.6,
          halfD: 3.6,
          rotY: 0,
          height: pierH,
          radius: 4.1,
          y: pGround.minY,
          isCircle: true,
          label: 'Ponte W Hotel',
        });
      });
      const yasSig = buildCircuitSignatureLandmarks(
        themeId,
        group,
        curve,
        halfW,
        curbW,
        checker,
        terrainMesh,
        vegPassOpts
      );
      buildingColliders.push(...yasSig.colliders);
    } else {
      const mbSig = buildMarinaBaySignature(group, curve, halfW, checker, terrainMesh);
      buildingColliders.push(...mbSig.colliders);
      updateAnimatedLandmarks = mbSig.updateAnimatedLandmarks;
    }

    // Reflective illuminated Marina Bay with animated water ripple normal map + moored superyachts + Palm trees
    hasAnimatedWater = true;
    const marinaMat = new THREE.MeshStandardMaterial({
      color: '#0369a1',
      normalMap: gd.useNormalMap ? waterNormalTex : undefined,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.12,
      metalness: 0.12,
      envMapIntensity: 0.72,
    });
    if (gd.useNormalMap) normalMatList.push({ mat: marinaMat, baseScale: 0.45 });

    if (themeId === 'yas_marina') {
      const marina = new THREE.Mesh(new THREE.CircleGeometry(78, 32), marinaMat);
      marina.rotation.x = -Math.PI / 2;
      marina.position.set(165, -3.5, 425);
      freezeStatic(marina);
      markPerfCategory(marina, 'terrain');
      group.add(marina);

      const hullMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.3, metalness: 0.2 });
      const cabinMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.2, metalness: 0.65 });
      const yachtCoords: [number, number, number][] = [
        [140, 410, 0.35],
        [182, 405, -0.4],
        [156, 448, 0.9],
        [198, 438, -1.1],
      ];
      yachtCoords.forEach(([yx, yz, yaw]) => {
        const yacht = new THREE.Group();
        const hull = new THREE.Mesh(new THREE.BoxGeometry(5.4, 2.2, 16.5), hullMat);
        hull.position.y = 0.6;
        const deck = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.0, 10.2), hullMat);
        deck.position.set(0, 2.3, -1.2);
        const glassBridge = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.3, 4.6), cabinMat);
        glassBridge.position.set(0, 3.6, 0.5);
        yacht.add(hull, deck, glassBridge);
        yacht.position.set(yx, -3.5, yz);
        yacht.rotation.y = yaw;
        freezeStatic(yacht);
        markPerfCategory(yacht, 'buildings');
        group.add(yacht);
      });
    } else {
      const bayMain = new THREE.Mesh(new THREE.CircleGeometry(1, 48), marinaMat);
      bayMain.rotation.x = -Math.PI / 2;
      bayMain.scale.set(342, 282, 1);
      bayMain.position.set(-760, -3.4, -855);
      freezeStatic(bayMain);
      markPerfCategory(bayMain, 'terrain');
      group.add(bayMain);

      const bayChannel = new THREE.Mesh(new THREE.CircleGeometry(1, 32), marinaMat);
      bayChannel.rotation.x = -Math.PI / 2;
      bayChannel.scale.set(142, 132, 1);
      bayChannel.position.set(-560, -3.4, -495);
      freezeStatic(bayChannel);
      markPerfCategory(bayChannel, 'terrain');
      group.add(bayChannel);

      const hullMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.3, metalness: 0.2 });
      const cabinMat = new THREE.MeshStandardMaterial({
        color: '#0f172a',
        emissive: new THREE.Color('#38bdf8'),
        emissiveIntensity: 0.35,
        roughness: 0.2,
        metalness: 0.65,
      });
      const ferryCoords: [number, number, number][] = [
        [-780, -820, 0.45],
        [-640, -760, -0.55],
        [-880, -960, 1.1],
        [-690, -990, -0.9],
      ];
      ferryCoords.forEach(([yx, yz, yaw]) => {
        const boat = new THREE.Group();
        const hull = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.2, 18), hullMat);
        hull.position.y = 0.6;
        const deck = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.9, 11), hullMat);
        deck.position.set(0, 2.2, -1.0);
        const bridge = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.4, 5.2), cabinMat);
        bridge.position.set(0, 3.6, 0.5);
        boat.add(hull, deck, bridge);
        boat.position.set(yx, -3.4, yz);
        boat.rotation.y = yaw;
        freezeStatic(boat);
        markPerfCategory(boat, 'buildings');
        group.add(boat);
      });
    }

    // Palms + Ornamental Shrubs for Yas Marina & Marina Bay with 3-tier InstancedMesh LOD & low-profile scaling
    const NIGHT_SECTOR_COUNT = 6;
    const palmTarget = Math.max(22, Math.round(145 * gd.sceneryDensityRatio));
    const palmBarkTex = createBarkTexture('palm');
    palmBarkTex.anisotropy = gd.anisotropy;
    anisoTextures.push(palmBarkTex);
    const palmLeafTex = createFoliageLeafTexture('palm');
    palmLeafTex.anisotropy = gd.anisotropy;
    anisoTextures.push(palmLeafTex);

    const palmTrunkMat = new THREE.MeshStandardMaterial({
      map: palmBarkTex,
      color: '#b88f68',
      vertexColors: true,
      roughness: 0.92,
    });
    const palmCrownMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: palmLeafTex,
      alphaTest: 0.42,
      vertexColors: true,
      roughness: 0.86,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    applyShaderWind(palmCrownMat, 0.14);

    const palmTints = [
      new THREE.Color('#1d7438'),
      new THREE.Color('#2c8540'),
      new THREE.Color('#185e2e'),
      new THREE.Color('#3b8f44'),
      new THREE.Color('#4d8f3d'),
    ];
    const palmBuckets: { pos: THREE.Vector3; trunk: THREE.Matrix4; crown: THREE.Matrix4; color: THREE.Color }[][] =
      Array.from({ length: NIGHT_SECTOR_COUNT }, () => []);

    let placedPalms = 0;
    for (let i = 0; i < palmTarget * 4 && placedPalms < palmTarget; i++) {
      const t = ((i / (palmTarget * 4)) * 0.92 + 0.04) % 1;
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t);
      const right = new THREE.Vector3().crossVectors(tan, worldUp).normalize();
      const side = i % 2 === 0 ? 1 : -1;
      const rSideP = getRunoff(t, side);
      const dist = halfW + curbW + rSideP + TRACK_CORRIDOR_MARGIN + 4.5 + ((i * 19) % 62);
      const px = pt.x + right.x * side * dist;
      const pz = pt.z + right.z * side * dist;
      if (themeId === 'yas_marina' && Math.hypot(px - 165, pz - 425) < 95) continue;
      if (themeId === 'marina_bay' && isMarinaBayHarborWater(px, pz)) continue;
      const sc = 0.8 + ((i * 7) % 5) * 0.15;
      if (!checker.canPlace(px, pz, 2.1 * sc, TRACK_CORRIDOR_MARGIN)) continue;
      checker.registerFootprint(px, pz, 1.9 * sc);
      const palmY = meshTerrainRange(px, pz, 1.4).minY - 0.35;
      if (palmY < -0.5) continue;

      const rotY = ((i * 1.37) % (Math.PI * 2));
      const leanX = Math.sin(i * 2.3) * 0.045;
      const leanZ = Math.cos(i * 1.9) * 0.045;
      dummy.position.set(px, palmY + 3.25 * sc, pz);
      dummy.rotation.set(leanX, rotY, leanZ);
      dummy.scale.set(sc, sc * (0.94 + (i % 3) * 0.09), sc);
      dummy.updateMatrix();
      const trunkM = dummy.matrix.clone();

      const crownOffX = Math.sin(rotY) * 0.24 * sc;
      const crownOffZ = Math.cos(rotY) * 0.14 * sc;
      dummy.position.set(px + crownOffX, palmY + 6.7 * sc, pz + crownOffZ);
      dummy.rotation.set(leanX * 0.5, rotY + 0.4, leanZ * 0.5);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      const crownM = dummy.matrix.clone();

      const secIdx = Math.min(NIGHT_SECTOR_COUNT - 1, Math.floor(t * NIGHT_SECTOR_COUNT));
      palmBuckets[secIdx].push({
        pos: new THREE.Vector3(px, palmY + 3.5 * sc, pz),
        trunk: trunkM,
        crown: crownM,
        color: palmTints[placedPalms % palmTints.length],
      });
      buildingColliders.push({
        x: px,
        z: pz,
        halfW: 0.58 * sc,
        halfD: 0.58 * sc,
        rotY: 0,
        height: 7.2 * sc,
        radius: 0.58 * sc,
        y: palmY,
        isCircle: true,
        label: 'Palmeira',
      });
      placedPalms++;
    }

    const palmTrunkGeoHigh = isLowVegetationTier
      ? createPalmTrunkGeometry(7.0, 0.22, 0.46, 'low')
      : createPalmTrunkGeometry(7.0, 0.22, 0.46, 'high');
    const palmCrownGeoHigh = isLowVegetationTier
      ? createPalmCrownGeometry(1.08, 'low')
      : createPalmCrownGeometry(1.08, 'high');
    const palmTrunkGeoMed = isLowVegetationTier ? null : createPalmTrunkGeometry(7.0, 0.22, 0.46, 'medium');
    const palmCrownGeoMed = isLowVegetationTier ? null : createPalmCrownGeometry(1.08, 'medium');
    const palmTrunkGeoLow = isLowVegetationTier ? null : createPalmTrunkGeometry(7.0, 0.22, 0.46, 'low');
    const palmCrownGeoLow = isLowVegetationTier ? null : createPalmCrownGeometry(1.08, 'low');

    palmBuckets.forEach((bucket) => {
      if (bucket.length === 0) return;
      const center = new THREE.Vector3();
      bucket.forEach((e) => center.add(e.pos));
      center.divideScalar(bucket.length);
      let maxR = 20;
      bucket.forEach((e) => {
        const d = center.distanceTo(e.pos) + 8;
        if (d > maxR) maxR = d;
      });

      const fillPalmInst = (tGeo: THREE.BufferGeometry, cGeo: THREE.BufferGeometry, visible: boolean) => {
        const tInst = new THREE.InstancedMesh(tGeo, palmTrunkMat, bucket.length);
        const cInst = new THREE.InstancedMesh(cGeo, palmCrownMat, bucket.length);
        tInst.castShadow = false;
        cInst.castShadow = gd.enableTreeShadows;
        treeShadowMeshes.push(cInst);
        bucket.forEach((entry, idx) => {
          tInst.setMatrixAt(idx, entry.trunk);
          cInst.setMatrixAt(idx, entry.crown);
          cInst.setColorAt(idx, entry.color);
        });
        tInst.instanceMatrix.needsUpdate = true;
        cInst.instanceMatrix.needsUpdate = true;
        if (cInst.instanceColor) cInst.instanceColor.needsUpdate = true;
        tInst.computeBoundingSphere();
        cInst.computeBoundingSphere();
        tInst.visible = visible;
        cInst.visible = visible;
        freezeStatic(tInst);
        freezeStatic(cInst);
        markPerfCategory(tInst, 'trees');
        markPerfCategory(cInst, 'trees');
        group.add(tInst, cInst);
        return [tInst, cInst];
      };

      if (isLowVegetationTier) {
        const lowObjs = fillPalmInst(palmTrunkGeoHigh, palmCrownGeoHigh, true);
        vegetationLodChunks.push({
          center,
          radius: maxR,
          highObjs: lowObjs,
          medObjs: lowObjs,
          lowObjs,
          highDist: 220,
          medDist: 380,
          maxDist: 520,
        });
      } else {
        const highObjs = fillPalmInst(palmTrunkGeoHigh, palmCrownGeoHigh, false);
        const medObjs = fillPalmInst(palmTrunkGeoMed!, palmCrownGeoMed!, true);
        const lowObjs = fillPalmInst(palmTrunkGeoLow!, palmCrownGeoLow!, false);
        vegetationLodChunks.push({
          center,
          radius: maxR,
          highObjs,
          medObjs,
          lowObjs,
          highDist: 145,
          medDist: 350,
          maxDist: 820,
        });
      }
    });

    // Night Circuit Coastal / Desert Ornamental Shrubs (strictly outside corridor & water)
    const nightShrubCount = Math.max(16, Math.round(88 * gd.sceneryDensityRatio));
    const nightShrubGeo = createOrganicShrubClusterGeometry(isLowVegetationTier ? 'low' : 'medium');
    const nightShrubMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      vertexColors: true,
      roughness: 0.9,
    });
    const nightShrubColors =
      themeId === 'yas_marina'
        ? [
            new THREE.Color('#476938'),
            new THREE.Color('#5f7841'),
            new THREE.Color('#707b43'),
            new THREE.Color('#b04d6c'),
          ]
        : [
            new THREE.Color('#275933'),
            new THREE.Color('#346e3c'),
            new THREE.Color('#457d42'),
            new THREE.Color('#b84c78'),
          ];
    const nightShrubBuckets: { pos: THREE.Vector3; mat: THREE.Matrix4; col: THREE.Color }[][] =
      Array.from({ length: NIGHT_SECTOR_COUNT }, () => []);
    let placedNightShrubs = 0;
    for (let i = 0; i < nightShrubCount * 3.5 && placedNightShrubs < nightShrubCount; i++) {
      const t = ((i / (nightShrubCount * 3.5)) * 0.92 + 0.04) % 1;
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t);
      const right = new THREE.Vector3().crossVectors(tan, worldUp).normalize();
      const side = i % 2 === 0 ? 1 : -1;
      const rSide = getRunoff(t, side);
      const dist = halfW + curbW + rSide + TRACK_CORRIDOR_MARGIN + 2.2 + (i % 6) * 2.5;
      const sx = pt.x + right.x * side * dist;
      const sz = pt.z + right.z * side * dist;
      if (themeId === 'yas_marina' && Math.hypot(sx - 165, sz - 425) < 95) continue;
      if (themeId === 'marina_bay' && isMarinaBayHarborWater(sx, sz)) continue;
      const sc = 0.65 + (i % 4) * 0.2;
      if (!checker.canPlace(sx, sz, 1.15 * sc, TRACK_CORRIDOR_MARGIN)) continue;
      checker.registerFootprint(sx, sz, 0.95 * sc);
      const sy = meshTerrainRange(sx, sz, 1.0).minY - 0.15;
      if (sy < -0.5) continue;
      const sPos = new THREE.Vector3(sx, sy + 0.34 * sc, sz);
      dummy.position.copy(sPos);
      dummy.scale.set(sc * 1.16, sc * 0.84, sc * 1.1);
      dummy.rotation.set(0, (i * 1.29) % (Math.PI * 2), 0);
      dummy.updateMatrix();
      const secIdx = Math.min(NIGHT_SECTOR_COUNT - 1, Math.floor(t * NIGHT_SECTOR_COUNT));
      nightShrubBuckets[secIdx].push({
        pos: sPos,
        mat: dummy.matrix.clone(),
        col: nightShrubColors[placedNightShrubs % nightShrubColors.length],
      });
      placedNightShrubs++;
    }
    nightShrubBuckets.forEach((bucket) => {
      if (bucket.length === 0) return;
      const sInst = new THREE.InstancedMesh(nightShrubGeo, nightShrubMat, bucket.length);
      const center = new THREE.Vector3();
      bucket.forEach((entry, idx) => {
        sInst.setMatrixAt(idx, entry.mat);
        sInst.setColorAt(idx, entry.col);
        center.add(entry.pos);
      });
      center.divideScalar(bucket.length);
      sInst.instanceMatrix.needsUpdate = true;
      if (sInst.instanceColor) sInst.instanceColor.needsUpdate = true;
      sInst.computeBoundingSphere();
      freezeStatic(sInst);
      markPerfCategory(sInst, 'trees');
      group.add(sInst);
      fineDetailChunks.push({ obj: sInst, center, maxDist: isLowVegetationTier ? 170 : 250 });
    });
  } else {
    const sigResult = buildCircuitSignatureLandmarks(
      themeId,
      group,
      curve,
      halfW,
      curbW,
      checker,
      terrainMesh,
      vegPassOpts
    );
    buildingColliders.push(...sigResult.colliders);
    updateAnimatedLandmarks = sigResult.updateAnimatedLandmarks;

    if (themeId === 'zandvoort') {
      hasAnimatedWater = true;
      const northSeaMat = new THREE.MeshStandardMaterial({
        color: '#0e4c6d',
        normalMap: gd.useNormalMap ? waterNormalTex : undefined,
        normalScale: new THREE.Vector2(0.42, 0.42),
        roughness: 0.16,
        metalness: 0.14,
        envMapIntensity: 0.82,
      });
      if (gd.useNormalMap) normalMatList.push({ mat: northSeaMat, baseScale: 0.42 });
      const northSeaPlane = new THREE.Mesh(new THREE.PlaneGeometry(3400, 1400), northSeaMat);
      northSeaPlane.rotation.x = -Math.PI / 2;
      northSeaPlane.position.set(0, -2.0, -875);
      freezeStatic(northSeaPlane);
      markPerfCategory(northSeaPlane, 'terrain');
      group.add(northSeaPlane);
    } else if (themeId === 'imola') {
      hasAnimatedWater = true;
      const riverMat = new THREE.MeshStandardMaterial({
        color: '#1e5266',
        normalMap: gd.useNormalMap ? waterNormalTex : undefined,
        normalScale: new THREE.Vector2(0.38, 0.38),
        roughness: 0.18,
        metalness: 0.14,
        envMapIntensity: 0.78,
      });
      if (gd.useNormalMap) normalMatList.push({ mat: riverMat, baseScale: 0.38 });
      const santernoPlane = new THREE.Mesh(new THREE.PlaneGeometry(1760, 190), riverMat);
      santernoPlane.rotation.x = -Math.PI / 2;
      santernoPlane.position.set(110, -2.2, 258);
      freezeStatic(santernoPlane);
      markPerfCategory(santernoPlane, 'terrain');
      group.add(santernoPlane);
    } else if (themeId === 'montreal') {
      hasAnimatedWater = true;
      const stLawrenceMat = new THREE.MeshStandardMaterial({
        color: '#22526e',
        normalMap: gd.useNormalMap ? waterNormalTex : undefined,
        normalScale: new THREE.Vector2(0.36, 0.36),
        roughness: 0.16,
        metalness: 0.18,
        envMapIntensity: 0.82,
      });
      if (gd.useNormalMap) normalMatList.push({ mat: stLawrenceMat, baseScale: 0.36 });
      const montrealWaterPlane = new THREE.Mesh(new THREE.PlaneGeometry(3600, 2800), stLawrenceMat);
      montrealWaterPlane.rotation.x = -Math.PI / 2;
      montrealWaterPlane.position.set(-500, -2.2, 120);
      freezeStatic(montrealWaterPlane);
      markPerfCategory(montrealWaterPlane, 'terrain');
      group.add(montrealWaterPlane);
    }

    const SECTOR_COUNT = 8;
    const baseTreeCount =
      themeId === 'spa'
        ? 380
        : themeId === 'nurburgring'
        ? 360
        : themeId === 'suzuka' ||
          themeId === 'monza' ||
          themeId === 'interlagos' ||
          themeId === 'montreal'
        ? 330
        : 295;
    const treeCount = Math.max(32, Math.round(baseTreeCount * gd.sceneryDensityRatio));

    const barkTex = createBarkTexture('broadleaf');
    barkTex.anisotropy = gd.anisotropy;
    anisoTextures.push(barkTex);
    const pineBarkTex = createBarkTexture('pine');
    pineBarkTex.anisotropy = gd.anisotropy;
    anisoTextures.push(pineBarkTex);

    const broadleafTex = createFoliageLeafTexture('broadleaf');
    broadleafTex.anisotropy = gd.anisotropy;
    anisoTextures.push(broadleafTex);

    const trunkMat = new THREE.MeshStandardMaterial({
      map: barkTex,
      vertexColors: true,
      roughness: 0.92,
    });
    const pineTrunkMat = new THREE.MeshStandardMaterial({
      map: pineBarkTex,
      vertexColors: true,
      roughness: 0.92,
    });
    const foliageMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.0,
    });
    applyShaderWind(foliageMat, 0.1);

    const leafCardMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: broadleafTex,
      alphaTest: 0.42,
      vertexColors: true,
      roughness: 0.86,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    applyShaderWind(leafCardMat, 0.14);

    // LOD Geometries created once per track and shared across all sector InstancedMeshes
    const trunkGeoHigh = createOrganicTreeTrunkGeometry(3.3, 0.34, 0.64, isLowVegetationTier ? 'low' : 'high');
    const crownGeoHigh = createOrganicTreeCrownGeometry(isLowVegetationTier ? 'low' : 'high');
    const leafCardGeoHigh = isLowVegetationTier ? null : createCrossedLeafCardsGeometry('broadleaf', 'high');
    const trunkGeoMed = isLowVegetationTier ? null : createOrganicTreeTrunkGeometry(3.3, 0.34, 0.64, 'medium');
    const crownGeoMed = isLowVegetationTier ? null : createOrganicTreeCrownGeometry('medium');
    const trunkGeoLow = isLowVegetationTier ? null : createOrganicTreeTrunkGeometry(3.3, 0.34, 0.64, 'low');
    const crownGeoLow = isLowVegetationTier ? null : createOrganicTreeCrownGeometry('low');

    const treeTints =
      themeId === 'suzuka' || themeId === 'red_bull_ring'
        ? [
            new THREE.Color('#2c582b'),
            new THREE.Color('#3a6b35'),
            new THREE.Color('#4f6d34'),
            new THREE.Color('#244a26'),
            new THREE.Color('#5a783a'),
          ]
        : themeId === 'donington' || themeId === 'silverstone' || themeId === 'montreal'
        ? [
            new THREE.Color('#285029'),
            new THREE.Color('#346032'),
            new THREE.Color('#486332'),
            new THREE.Color('#214223'),
            new THREE.Color('#3f6b3a'),
          ]
        : themeId === 'spa' || themeId === 'nurburgring'
        ? [
            new THREE.Color('#20422d'),
            new THREE.Color('#2b522d'),
            new THREE.Color('#2c4b37'),
            new THREE.Color('#193624'),
            new THREE.Color('#365e38'),
          ]
        : themeId === 'zandvoort' || themeId === 'cota'
        ? [
            new THREE.Color('#5a7230'),
            new THREE.Color('#4c602a'),
            new THREE.Color('#6b8238'),
            new THREE.Color('#415628'),
            new THREE.Color('#7a8c40'),
          ]
        : [
            new THREE.Color('#2e5c2f'),
            new THREE.Color('#254d27'),
            new THREE.Color('#3b6d38'),
            new THREE.Color('#49753c'),
            new THREE.Color('#1f4222'),
          ];

    const treeBuckets: { pos: THREE.Vector3; trunk: THREE.Matrix4; crown: THREE.Matrix4; color: THREE.Color }[][] =
      Array.from({ length: SECTOR_COUNT }, () => []);

    let placedTrees = 0;
    for (let i = 0; i < treeCount * 3.5 && placedTrees < treeCount; i++) {
      const t = 0.015 + Math.random() * 0.96;
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t);
      const right = new THREE.Vector3().crossVectors(tan, worldUp).normalize();
      const side = Math.random() > 0.5 ? 1 : -1;
      const rSideT = getRunoff(t, side);
      const dist = halfW + curbW + rSideT + TRACK_CORRIDOR_MARGIN + 4.2 + Math.random() * 82;

      const tx = pt.x + right.x * side * dist;
      const tz = pt.z + right.z * side * dist;
      if (isNearScenicLake(tx, tz)) continue;
      if (themeId === 'zandvoort' && isZandvoortNorthSeaWater(tx, tz)) continue;
      if (themeId === 'imola' && isImolaSanternoRiver(tx, tz)) continue;
      if (themeId === 'montreal' && isMontrealWater(tx, tz)) continue;
      const sc = 0.78 + Math.random() * 0.86;
      if (!checker.canPlace(tx, tz, Math.max(2.4, 2.5 * sc), TRACK_CORRIDOR_MARGIN + 0.6)) continue;
      checker.registerFootprint(tx, tz, 1.85 * sc);

      const treeRange = meshTerrainRange(tx, tz, 1.8);
      const ty = treeRange.minY - 0.35;
      const rotY = Math.random() * Math.PI * 2;
      const leanX = (Math.random() - 0.5) * 0.07;
      const leanZ = (Math.random() - 0.5) * 0.07;
      const sxMul = 0.92 + Math.random() * 0.18;
      const syMul = 0.92 + Math.random() * 0.2;
      const szMul = 0.92 + Math.random() * 0.18;

      dummy.position.set(tx, ty + 1.5 * sc * syMul, tz);
      dummy.scale.set(sc * sxMul, sc * syMul, sc * szMul);
      dummy.rotation.set(leanX, rotY, leanZ);
      dummy.updateMatrix();
      const trunkM = dummy.matrix.clone();

      dummy.position.set(tx, ty + 4.3 * sc * syMul, tz);
      dummy.scale.set(sc * 1.06 * sxMul, sc * 1.18 * syMul, sc * 1.06 * szMul);
      dummy.rotation.set(leanX * 0.6, rotY + 0.45, leanZ * 0.6);
      dummy.updateMatrix();
      const crownM = dummy.matrix.clone();

      const secIdx = Math.min(SECTOR_COUNT - 1, Math.floor(t * SECTOR_COUNT));
      treeBuckets[secIdx].push({
        pos: new THREE.Vector3(tx, ty + 3.0 * sc, tz),
        trunk: trunkM,
        crown: crownM,
        color: treeTints[placedTrees % treeTints.length],
      });
      buildingColliders.push({
        x: tx,
        z: tz,
        halfW: 0.65 * sc,
        halfD: 0.65 * sc,
        rotY: 0,
        height: 5.0 * sc,
        radius: 0.68 * sc,
        y: ty,
        isCircle: true,
        label: 'Árvore',
      });
      placedTrees++;
    }

    treeBuckets.forEach((bucket) => {
      if (bucket.length === 0) return;
      const center = new THREE.Vector3();
      bucket.forEach((e) => center.add(e.pos));
      center.divideScalar(bucket.length);
      let maxR = 24;
      bucket.forEach((e) => {
        const d = center.distanceTo(e.pos) + 10;
        if (d > maxR) maxR = d;
      });

      const buildBroadleafLod = (
        tGeo: THREE.BufferGeometry,
        cGeo: THREE.BufferGeometry,
        cardGeo: THREE.BufferGeometry | null,
        visible: boolean
      ) => {
        const objs: THREE.Object3D[] = [];
        const tInst = new THREE.InstancedMesh(tGeo, trunkMat, bucket.length);
        const fInst = new THREE.InstancedMesh(cGeo, foliageMat, bucket.length);
        tInst.castShadow = false;
        fInst.castShadow = gd.enableTreeShadows;
        treeShadowMeshes.push(fInst);
        bucket.forEach((entry, idx) => {
          tInst.setMatrixAt(idx, entry.trunk);
          fInst.setMatrixAt(idx, entry.crown);
          fInst.setColorAt(idx, entry.color);
        });
        tInst.instanceMatrix.needsUpdate = true;
        fInst.instanceMatrix.needsUpdate = true;
        if (fInst.instanceColor) fInst.instanceColor.needsUpdate = true;
        tInst.computeBoundingSphere();
        fInst.computeBoundingSphere();
        tInst.visible = visible;
        fInst.visible = visible;
        freezeStatic(tInst);
        freezeStatic(fInst);
        markPerfCategory(tInst, 'trees');
        markPerfCategory(fInst, 'trees');
        group.add(tInst, fInst);
        objs.push(tInst, fInst);

        if (cardGeo) {
          const cardInst = new THREE.InstancedMesh(cardGeo, leafCardMat, bucket.length);
          cardInst.castShadow = false;
          bucket.forEach((entry, idx) => {
            cardInst.setMatrixAt(idx, entry.crown);
            cardInst.setColorAt(idx, entry.color);
          });
          cardInst.instanceMatrix.needsUpdate = true;
          if (cardInst.instanceColor) cardInst.instanceColor.needsUpdate = true;
          cardInst.computeBoundingSphere();
          cardInst.visible = visible;
          freezeStatic(cardInst);
          markPerfCategory(cardInst, 'trees');
          group.add(cardInst);
          objs.push(cardInst);
        }
        return objs;
      };

      if (isLowVegetationTier) {
        const lowObjs = buildBroadleafLod(trunkGeoHigh, crownGeoHigh, null, true);
        vegetationLodChunks.push({
          center,
          radius: maxR,
          highObjs: lowObjs,
          medObjs: lowObjs,
          lowObjs,
          highDist: 200,
          medDist: 360,
          maxDist: 520,
        });
      } else {
        const highObjs = buildBroadleafLod(trunkGeoHigh, crownGeoHigh, leafCardGeoHigh, false);
        const medObjs = buildBroadleafLod(trunkGeoMed!, crownGeoMed!, null, true);
        const lowObjs = buildBroadleafLod(trunkGeoLow!, crownGeoLow!, null, false);
        vegetationLodChunks.push({
          center,
          radius: maxR,
          highObjs,
          medObjs,
          lowObjs,
          highDist: 135,
          medDist: 340,
          maxDist: 780,
        });
      }
    });

    // 7B. Multi-tier Conifer Pines / Mediterranean Cypresses + Tropical Palms (Interlagos) + Shrubs + Grass
    const isItalianPark = themeId === 'monza' || themeId === 'imola';
    const basePineCount =
      themeId === 'spa' || themeId === 'nurburgring'
        ? 245
        : themeId === 'red_bull_ring'
        ? 215
        : 175;
    const pineCount = Math.max(20, Math.round(basePineCount * gd.sceneryDensityRatio));
    const pineTrunkGeoHigh = createOrganicTreeTrunkGeometry(3.5, 0.26, 0.46, isLowVegetationTier ? 'low' : 'high');
    const pineTrunkGeoMed = isLowVegetationTier ? null : createOrganicTreeTrunkGeometry(3.5, 0.26, 0.46, 'medium');
    const pineTrunkGeoLow = isLowVegetationTier ? null : createOrganicTreeTrunkGeometry(3.5, 0.26, 0.46, 'low');

    const pineCrownGeoHigh = isItalianPark
      ? createCypressCrownGeometry(isLowVegetationTier ? 'low' : 'high')
      : createLayeredPineCrownGeometry(isLowVegetationTier ? 'low' : 'high');
    const pineCrownGeoMed = isLowVegetationTier
      ? null
      : isItalianPark
      ? createCypressCrownGeometry('medium')
      : createLayeredPineCrownGeometry('medium');
    const pineCrownGeoLow = isLowVegetationTier
      ? null
      : isItalianPark
      ? createCypressCrownGeometry('low')
      : createLayeredPineCrownGeometry('low');

    const pineMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.0,
    });
    const pineTints = isItalianPark
      ? [
          new THREE.Color('#213f28'),
          new THREE.Color('#2b4e31'),
          new THREE.Color('#1c3422'),
          new THREE.Color('#345836'),
        ]
      : themeId === 'suzuka' || themeId === 'spa' || themeId === 'nurburgring' || themeId === 'red_bull_ring'
      ? [
          new THREE.Color('#193a2b'),
          new THREE.Color('#214830'),
          new THREE.Color('#285134'),
          new THREE.Color('#163024'),
        ]
      : [
          new THREE.Color('#234729'),
          new THREE.Color('#2c5430'),
          new THREE.Color('#1d3d23'),
          new THREE.Color('#355e36'),
        ];

    const pineBuckets: { pos: THREE.Vector3; trunk: THREE.Matrix4; crown: THREE.Matrix4; color: THREE.Color }[][] =
      Array.from({ length: SECTOR_COUNT }, () => []);
    let placedPines = 0;
    for (let i = 0; i < pineCount * 3.5 && placedPines < pineCount; i++) {
      const t = ((i / (pineCount * 3.5)) * 0.94 + 0.03) % 1;
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t);
      const right = new THREE.Vector3().crossVectors(tan, worldUp).normalize();
      const side = i % 2 === 0 ? 1 : -1;
      const rSideP = getRunoff(t, side);
      const dist = halfW + curbW + rSideP + TRACK_CORRIDOR_MARGIN + 6.0 + ((i * 23) % 72);
      const px = pt.x + right.x * side * dist;
      const pz = pt.z + right.z * side * dist;
      if (isNearScenicLake(px, pz)) continue;
      if (themeId === 'zandvoort' && isZandvoortNorthSeaWater(px, pz)) continue;
      if (themeId === 'imola' && isImolaSanternoRiver(px, pz)) continue;
      if (themeId === 'montreal' && isMontrealWater(px, pz)) continue;
      const sc = 0.82 + (i % 5) * 0.16;
      if (!checker.canPlace(px, pz, Math.max(2.0, 2.0 * sc), TRACK_CORRIDOR_MARGIN + 0.5)) continue;
      checker.registerFootprint(px, pz, 1.75 * sc);
      const pineRange = meshTerrainRange(px, pz, 1.8);
      const py = pineRange.minY - 0.35;
      const rotY = ((i * 1.13) % (Math.PI * 2));
      dummy.position.set(px, py + 1.6 * sc, pz);
      dummy.scale.setScalar(sc);
      dummy.rotation.set(Math.sin(i * 1.7) * 0.03, rotY, Math.cos(i * 2.1) * 0.03);
      dummy.updateMatrix();
      const tMat = dummy.matrix.clone();
      dummy.position.y = py + (isItalianPark ? 5.4 : 5.1) * sc;
      dummy.scale.set(sc * (0.94 + (i % 3) * 0.08), sc * (0.95 + (i % 4) * 0.07), sc * (0.94 + ((i + 1) % 3) * 0.08));
      dummy.updateMatrix();
      const cMat = dummy.matrix.clone();
      const secIdx = Math.min(SECTOR_COUNT - 1, Math.floor(t * SECTOR_COUNT));
      pineBuckets[secIdx].push({
        pos: new THREE.Vector3(px, py + 3.4 * sc, pz),
        trunk: tMat,
        crown: cMat,
        color: pineTints[placedPines % pineTints.length],
      });
      buildingColliders.push({
        x: px,
        z: pz,
        halfW: 0.56 * sc,
        halfD: 0.56 * sc,
        rotY: 0,
        height: 6.5 * sc,
        radius: 0.58 * sc,
        y: py,
        isCircle: true,
        label: isItalianPark ? 'Cipreste' : 'Pinheiro',
      });
      placedPines++;
    }

    pineBuckets.forEach((bucket) => {
      if (bucket.length === 0) return;
      const center = new THREE.Vector3();
      bucket.forEach((e) => center.add(e.pos));
      center.divideScalar(bucket.length);
      let maxR = 24;
      bucket.forEach((e) => {
        const d = center.distanceTo(e.pos) + 10;
        if (d > maxR) maxR = d;
      });

      const buildPineLod = (tGeo: THREE.BufferGeometry, cGeo: THREE.BufferGeometry, visible: boolean) => {
        const ptInst = new THREE.InstancedMesh(tGeo, pineTrunkMat, bucket.length);
        const pcInst = new THREE.InstancedMesh(cGeo, pineMat, bucket.length);
        ptInst.castShadow = false;
        pcInst.castShadow = gd.enableTreeShadows;
        treeShadowMeshes.push(pcInst);
        bucket.forEach((entry, idx) => {
          ptInst.setMatrixAt(idx, entry.trunk);
          pcInst.setMatrixAt(idx, entry.crown);
          pcInst.setColorAt(idx, entry.color);
        });
        ptInst.instanceMatrix.needsUpdate = true;
        pcInst.instanceMatrix.needsUpdate = true;
        if (pcInst.instanceColor) pcInst.instanceColor.needsUpdate = true;
        ptInst.computeBoundingSphere();
        pcInst.computeBoundingSphere();
        ptInst.visible = visible;
        pcInst.visible = visible;
        freezeStatic(ptInst);
        freezeStatic(pcInst);
        markPerfCategory(ptInst, 'trees');
        markPerfCategory(pcInst, 'trees');
        group.add(ptInst, pcInst);
        return [ptInst, pcInst];
      };

      if (isLowVegetationTier) {
        const lowObjs = buildPineLod(pineTrunkGeoHigh, pineCrownGeoHigh, true);
        vegetationLodChunks.push({
          center,
          radius: maxR,
          highObjs: lowObjs,
          medObjs: lowObjs,
          lowObjs,
          highDist: 200,
          medDist: 360,
          maxDist: 520,
        });
      } else {
        const highObjs = buildPineLod(pineTrunkGeoHigh, pineCrownGeoHigh, false);
        const medObjs = buildPineLod(pineTrunkGeoMed!, pineCrownGeoMed!, true);
        const lowObjs = buildPineLod(pineTrunkGeoLow!, pineCrownGeoLow!, false);
        vegetationLodChunks.push({
          center,
          radius: maxR,
          highObjs,
          medObjs,
          lowObjs,
          highDist: 140,
          medDist: 350,
          maxDist: 780,
        });
      }
    });

    // Scattered Brazilian Tropical Palms (Jerivá / Imperial Palms) at Interlagos outside track corridor
    if (themeId === 'interlagos') {
      const ilPalmCount = Math.max(14, Math.round(52 * gd.sceneryDensityRatio));
      const ilPalmBark = createBarkTexture('palm');
      ilPalmBark.anisotropy = gd.anisotropy;
      anisoTextures.push(ilPalmBark);
      const ilPalmLeaf = createFoliageLeafTexture('palm');
      ilPalmLeaf.anisotropy = gd.anisotropy;
      anisoTextures.push(ilPalmLeaf);
      const ilLod = isLowVegetationTier ? 'low' : 'medium';
      const ilPalmTInst = new THREE.InstancedMesh(
        createPalmTrunkGeometry(6.8, 0.2, 0.42, ilLod),
        new THREE.MeshStandardMaterial({ map: ilPalmBark, color: '#a8835e', vertexColors: true, roughness: 0.92 }),
        ilPalmCount
      );
      const ilPalmCInst = new THREE.InstancedMesh(
        createPalmCrownGeometry(1.02, ilLod),
        new THREE.MeshStandardMaterial({
          color: '#ffffff',
          map: ilPalmLeaf,
          alphaTest: 0.42,
          vertexColors: true,
          roughness: 0.86,
          side: THREE.DoubleSide,
        }),
        ilPalmCount
      );
      const ilPalmTints = [
        new THREE.Color('#2b6a34'),
        new THREE.Color('#397a3b'),
        new THREE.Color('#22572b'),
      ];
      let placedIlPalms = 0;
      for (let i = 0; i < ilPalmCount * 3.5 && placedIlPalms < ilPalmCount; i++) {
        const t = ((i * 0.381966) % 0.92) + 0.04;
        const pt = curve.getPointAt(t);
        const tan = curve.getTangentAt(t);
        const right = new THREE.Vector3().crossVectors(tan, worldUp).normalize();
        const side = i % 2 === 0 ? 1 : -1;
        const rSideP = getRunoff(t, side);
        const dist = halfW + curbW + rSideP + TRACK_CORRIDOR_MARGIN + 6.5 + ((i * 17) % 48);
        const px = pt.x + right.x * side * dist;
        const pz = pt.z + right.z * side * dist;
        if (isNearScenicLake(px, pz)) continue;
        const sc = 0.85 + (i % 4) * 0.14;
        if (!checker.canPlace(px, pz, 2.1 * sc, TRACK_CORRIDOR_MARGIN + 0.5)) continue;
        checker.registerFootprint(px, pz, 1.85 * sc);
        const py = meshTerrainRange(px, pz, 1.4).minY - 0.35;
        const rotY = ((i * 1.61) % (Math.PI * 2));
        dummy.position.set(px, py + 3.2 * sc, pz);
        dummy.rotation.set(Math.sin(i) * 0.04, rotY, Math.cos(i) * 0.04);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        ilPalmTInst.setMatrixAt(placedIlPalms, dummy.matrix);

        dummy.position.set(px + Math.sin(rotY) * 0.22 * sc, py + 6.5 * sc, pz + Math.cos(rotY) * 0.12 * sc);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        ilPalmCInst.setMatrixAt(placedIlPalms, dummy.matrix);
        ilPalmCInst.setColorAt(placedIlPalms, ilPalmTints[placedIlPalms % ilPalmTints.length]);
        buildingColliders.push({
          x: px,
          z: pz,
          halfW: 0.56 * sc,
          halfD: 0.56 * sc,
          rotY: 0,
          height: 6.8 * sc,
          radius: 0.58 * sc,
          y: py,
          isCircle: true,
          label: 'Palmeira',
        });
        placedIlPalms++;
      }
      ilPalmTInst.count = placedIlPalms;
      ilPalmCInst.count = placedIlPalms;
      ilPalmTInst.instanceMatrix.needsUpdate = true;
      ilPalmCInst.instanceMatrix.needsUpdate = true;
      if (ilPalmCInst.instanceColor) ilPalmCInst.instanceColor.needsUpdate = true;
      ilPalmTInst.computeBoundingSphere();
      ilPalmCInst.computeBoundingSphere();
      freezeStatic(ilPalmTInst);
      freezeStatic(ilPalmCInst);
      markPerfCategory(ilPalmTInst, 'trees');
      markPerfCategory(ilPalmCInst, 'trees');
      group.add(ilPalmTInst, ilPalmCInst);
    }

    // Trackside Low Shrubs & Wildflower Clusters (multi-layer jittered lobes + crossed leaf cards on High/Ultra, sector-chunked LOD)
    const shrubCount = Math.max(24, Math.round(210 * gd.sceneryDensityRatio));
    const shrubGeo = createOrganicShrubClusterGeometry(isLowVegetationTier ? 'low' : 'high');
    const shrubMat = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.9 });
    let shrubLeafCardGeo: THREE.BufferGeometry | null = null;
    let shrubLeafCardMat: THREE.MeshStandardMaterial | null = null;
    if (!isLowVegetationTier) {
      const shrubLeafTex = createFoliageLeafTexture('shrub');
      shrubLeafTex.anisotropy = gd.anisotropy;
      anisoTextures.push(shrubLeafTex);
      shrubLeafCardGeo = createCrossedLeafCardsGeometry('shrub', 'high');
      shrubLeafCardMat = new THREE.MeshStandardMaterial({
        color: '#ffffff',
        map: shrubLeafTex,
        alphaTest: 0.42,
        vertexColors: true,
        roughness: 0.88,
        side: THREE.DoubleSide,
      });
      applyShaderWind(shrubLeafCardMat, 0.16);
    }

    const shrubColors =
      themeId === 'cota' || themeId === 'zandvoort'
        ? [
            new THREE.Color('#4a6630'),
            new THREE.Color('#5a7439'),
            new THREE.Color('#787a3d'),
            new THREE.Color('#9c863c'),
          ]
        : [
            new THREE.Color('#2b4c2d'),
            new THREE.Color('#395d36'),
            new THREE.Color('#496b3d'),
            new THREE.Color('#8e7b38'),
            new THREE.Color(themeId === 'suzuka' ? '#b07b92' : '#55788f'),
          ];
    const shrubBuckets: { pos: THREE.Vector3; mat: THREE.Matrix4; col: THREE.Color }[][] =
      Array.from({ length: SECTOR_COUNT }, () => []);
    let placedShrubs = 0;
    for (let i = 0; i < shrubCount * 3 && placedShrubs < shrubCount; i++) {
      const t = ((i / (shrubCount * 3)) * 0.94 + 0.03) % 1;
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t);
      const right = new THREE.Vector3().crossVectors(tan, worldUp).normalize();
      const side = i % 2 === 0 ? 1 : -1;
      const rSide = getRunoff(t, side);
      const dist = halfW + curbW + rSide + TRACK_CORRIDOR_MARGIN + 1.8 + (i % 7) * 2.3;
      const sx = pt.x + right.x * side * dist;
      const sz = pt.z + right.z * side * dist;
      if (isNearScenicLake(sx, sz)) continue;
      if (themeId === 'zandvoort' && isZandvoortNorthSeaWater(sx, sz)) continue;
      if (themeId === 'imola' && isImolaSanternoRiver(sx, sz)) continue;
      if (themeId === 'montreal' && isMontrealWater(sx, sz)) continue;
      const sc = 0.62 + (i % 5) * 0.22;
      if (!checker.canPlace(sx, sz, 1.15 * sc, TRACK_CORRIDOR_MARGIN)) continue;
      checker.registerFootprint(sx, sz, 0.95 * sc);
      const sy = meshTerrainRange(sx, sz, 1.0).minY - 0.15;
      const sPos = new THREE.Vector3(sx, sy + 0.34 * sc, sz);
      dummy.position.copy(sPos);
      dummy.scale.set(sc * (1.06 + (i % 3) * 0.1), sc * (0.78 + (i % 4) * 0.08), sc * (1.04 + ((i + 1) % 3) * 0.1));
      dummy.rotation.set(0, (i * 1.17) % (Math.PI * 2), 0);
      dummy.updateMatrix();
      const secIdx = Math.min(SECTOR_COUNT - 1, Math.floor(t * SECTOR_COUNT));
      shrubBuckets[secIdx].push({
        pos: sPos,
        mat: dummy.matrix.clone(),
        col: shrubColors[placedShrubs % shrubColors.length],
      });
      buildingColliders.push({
        x: sx,
        z: sz,
        halfW: 0.85 * sc,
        halfD: 0.85 * sc,
        rotY: 0,
        height: 1.1 * sc,
        radius: 0.88 * sc,
        y: sy,
        isCircle: true,
        label: 'Arbusto',
      });
      placedShrubs++;
    }
    shrubBuckets.forEach((bucket) => {
      if (bucket.length === 0) return;
      const sInst = new THREE.InstancedMesh(shrubGeo, shrubMat, bucket.length);
      const center = new THREE.Vector3();
      bucket.forEach((entry, idx) => {
        sInst.setMatrixAt(idx, entry.mat);
        sInst.setColorAt(idx, entry.col);
        center.add(entry.pos);
      });
      center.divideScalar(bucket.length);
      sInst.instanceMatrix.needsUpdate = true;
      if (sInst.instanceColor) sInst.instanceColor.needsUpdate = true;
      sInst.computeBoundingSphere();
      freezeStatic(sInst);
      markPerfCategory(sInst, 'trees');
      group.add(sInst);
      fineDetailChunks.push({ obj: sInst, center, maxDist: isLowVegetationTier ? 165 : 260 });

      if (shrubLeafCardGeo && shrubLeafCardMat) {
        const scInst = new THREE.InstancedMesh(shrubLeafCardGeo, shrubLeafCardMat, bucket.length);
        bucket.forEach((entry, idx) => {
          scInst.setMatrixAt(idx, entry.mat);
          scInst.setColorAt(idx, entry.col);
        });
        scInst.instanceMatrix.needsUpdate = true;
        if (scInst.instanceColor) scInst.instanceColor.needsUpdate = true;
        scInst.computeBoundingSphere();
        freezeStatic(scInst);
        markPerfCategory(scInst, 'trees');
        group.add(scInst);
        fineDetailChunks.push({ obj: scInst, center, maxDist: 145 });
      }
    });

    // Verge grass tuft clusters strictly along/outside barriers so drivable grass runoff stays clear
    if (gd.enableDetailProps) {
      const grassBaseCount =
        gd.sceneryDetail === 'extreme'
          ? 680
          : gd.sceneryDetail === 'ultra'
          ? 520
          : gd.sceneryDetail === 'high'
          ? 360
          : gd.sceneryDetail === 'medium'
          ? 210
          : 110;
      const bladeSpecs = [
        { ang: 0.0, tilt: 0.14, w: 0.42, h: 0.56, ox: 0.0, oz: 0.0 },
        { ang: 1.05, tilt: 0.28, w: 0.36, h: 0.48, ox: 0.12, oz: -0.08 },
        { ang: 2.25, tilt: 0.32, w: 0.38, h: 0.52, ox: -0.1, oz: 0.09 },
        { ang: 3.45, tilt: 0.24, w: 0.34, h: 0.44, ox: -0.14, oz: -0.06 },
        { ang: 4.95, tilt: 0.3, w: 0.36, h: 0.5, ox: 0.1, oz: 0.11 },
      ];
      const vertsPerBlade = 6;
      const totalVerts = bladeSpecs.length * vertsPerBlade;
      const gPositions = new Float32Array(totalVerts * 3);
      const gColors = new Float32Array(totalVerts * 3);
      const gIndices: number[] = [];
      bladeSpecs.forEach((b, bIdx) => {
        const cosA = Math.cos(b.ang);
        const sinA = Math.sin(b.ang);
        const baseV = bIdx * vertsPerBlade;
        const rows = [
          { y: -0.24, halfW: b.w * 0.5, lean: 0, ao: 0.34 },
          { y: 0.04, halfW: b.w * 0.34, lean: b.tilt * 0.42, ao: 0.72 },
          { y: -0.24 + b.h, halfW: b.w * 0.08, lean: b.tilt, ao: 1.08 },
        ];
        rows.forEach((row, rIdx) => {
          [-1, 1].forEach((side, sIdx) => {
            const vIdx = baseV + rIdx * 2 + sIdx;
            const lx = side * row.halfW;
            const lz = row.lean * 0.45;
            const wx = lx * cosA - lz * sinA + b.ox;
            const wz = lx * sinA + lz * cosA + b.oz;
            gPositions[vIdx * 3] = wx;
            gPositions[vIdx * 3 + 1] = row.y;
            gPositions[vIdx * 3 + 2] = wz;
            gColors[vIdx * 3] = row.ao;
            gColors[vIdx * 3 + 1] = row.ao;
            gColors[vIdx * 3 + 2] = row.ao;
          });
        });
        gIndices.push(
          baseV + 0, baseV + 1, baseV + 2,
          baseV + 1, baseV + 3, baseV + 2,
          baseV + 2, baseV + 3, baseV + 4,
          baseV + 3, baseV + 5, baseV + 4
        );
      });
      const grassGeo = new THREE.BufferGeometry();
      grassGeo.setAttribute('position', new THREE.BufferAttribute(gPositions, 3));
      grassGeo.setAttribute('color', new THREE.BufferAttribute(gColors, 3));
      grassGeo.setIndex(gIndices);
      grassGeo.computeVertexNormals();

      const grassMat = new THREE.MeshStandardMaterial({
        color: '#ffffff',
        vertexColors: true,
        roughness: 0.88,
        side: THREE.DoubleSide,
      });
      applyShaderWind(grassMat, 0.22);

      const grassPalette =
        themeId === 'cota' || themeId === 'zandvoort'
          ? [new THREE.Color('#5a6b31'), new THREE.Color('#697a3a'), new THREE.Color('#495727')]
          : [new THREE.Color('#2b4728'), new THREE.Color('#34522f'), new THREE.Color('#223b1f')];

      const grassBuckets: { pos: THREE.Vector3; mat: THREE.Matrix4; col: THREE.Color }[][] =
        Array.from({ length: SECTOR_COUNT }, () => []);
      for (let i = 0; i < grassBaseCount; i++) {
        const t = ((i / grassBaseCount) * 0.94 + 0.03) % 1;
        const pt = curve.getPointAt(t);
        const tan = curve.getTangentAt(t);
        const right = new THREE.Vector3().crossVectors(tan, worldUp).normalize();
        const side = i % 2 === 0 ? 1 : -1;
        const rSide = getRunoff(t, side);
        const dist = halfW + curbW + rSide + TRACK_CORRIDOR_MARGIN + 0.7 + ((i * 7) % 11) * 0.75;
        const gx = pt.x + right.x * side * dist;
        const gz = pt.z + right.z * side * dist;
        if (themeId === 'montreal' && isMontrealWater(gx, gz)) continue;
        if (!checker.canPlace(gx, gz, 0.55, TRACK_CORRIDOR_MARGIN)) continue;
        const gy = meshTerrainY(gx, gz);
        const gPos = new THREE.Vector3(gx, gy + 0.22, gz);
        dummy.position.copy(gPos);
        dummy.rotation.set(0, i * 1.73, 0);
        const scXZ = 0.82 + (i % 4) * 0.22;
        const scY = 0.78 + ((i * 3) % 4) * 0.22;
        dummy.scale.set(scXZ, scY, scXZ);
        dummy.updateMatrix();
        const secIdx = Math.min(SECTOR_COUNT - 1, Math.floor(t * SECTOR_COUNT));
        grassBuckets[secIdx].push({
          pos: gPos,
          mat: dummy.matrix.clone(),
          col: grassPalette[i % grassPalette.length],
        });
      }
      grassBuckets.forEach((bucket) => {
        if (bucket.length === 0) return;
        const gInst = new THREE.InstancedMesh(grassGeo, grassMat, bucket.length);
        const center = new THREE.Vector3();
        bucket.forEach((entry, idx) => {
          gInst.setMatrixAt(idx, entry.mat);
          gInst.setColorAt(idx, entry.col);
          center.add(entry.pos);
        });
        center.divideScalar(bucket.length);
        gInst.instanceMatrix.needsUpdate = true;
        if (gInst.instanceColor) gInst.instanceColor.needsUpdate = true;
        gInst.computeBoundingSphere();
        freezeStatic(gInst);
        markPerfCategory(gInst, 'trees');
        group.add(gInst);
        fineDetailChunks.push({ obj: gInst, center, maxDist: 185 });
      });
    }

    // Scenic Autodrome Lake / Pond with animated water ripple normal map
    if (themeId !== 'spa' && themeId !== 'cota' && checker.isClearOfTrackCorridor(-140, 195, 50, 10)) {
      hasAnimatedWater = true;
      const lakeMat = new THREE.MeshStandardMaterial({
        color: '#2d556e',
        normalMap: gd.useNormalMap ? waterNormalTex : undefined,
        normalScale: new THREE.Vector2(0.4, 0.4),
        roughness: 0.14,
        metalness: 0.12,
        envMapIntensity: 0.72,
      });
      if (gd.useNormalMap) normalMatList.push({ mat: lakeMat, baseScale: 0.4 });
      const lakeMesh = new THREE.Mesh(new THREE.CircleGeometry(50, 28), lakeMat);
      lakeMesh.rotation.x = -Math.PI / 2;
      lakeMesh.position.set(-140, -2.5, 195);
      freezeStatic(lakeMesh);
      markPerfCategory(lakeMesh, 'terrain');
      group.add(lakeMesh);
    }

    // Distant Hillside Forest Groves seated cleanly on sculpted terrain ridges using lightweight Low-LOD geometry
    const hillTreeTarget = Math.max(28, Math.round(260 * gd.sceneryDensityRatio));
    const hillTrunkGeo = trunkGeoLow ?? trunkGeoHigh;
    const hillCrownGeo = crownGeoLow ?? crownGeoHigh;
    const hillPineTrunkGeo = pineTrunkGeoLow ?? pineTrunkGeoHigh;
    const hillPineCrownGeo = pineCrownGeoLow ?? pineCrownGeoHigh;

    const hillTrunkMats: THREE.Matrix4[] = [];
    const hillCrownMats: THREE.Matrix4[] = [];
    const hillCrownCols: THREE.Color[] = [];
    const hillPineTrunkMats: THREE.Matrix4[] = [];
    const hillPineCrownMats: THREE.Matrix4[] = [];
    const hillPineCols: THREE.Color[] = [];
    for (
      let i = 0;
      i < hillTreeTarget * 3.2 && hillTrunkMats.length + hillPineTrunkMats.length < hillTreeTarget;
      i++
    ) {
      const t = ((i * 0.6180339887) % 0.96) + 0.02;
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t);
      const right = new THREE.Vector3().crossVectors(tan, worldUp).normalize();
      const side = i % 2 === 0 ? 1 : -1;
      const rSideH = getRunoff(t, side);
      const dist = halfW + curbW + rSideH + TRACK_CORRIDOR_MARGIN + 52 + ((i * 37) % 145);
      const hx = pt.x + right.x * side * dist;
      const hz = pt.z + right.z * side * dist;
      if (isNearScenicLake(hx, hz)) continue;
      if (themeId === 'zandvoort' && isZandvoortNorthSeaWater(hx, hz)) continue;
      if (themeId === 'imola' && isImolaSanternoRiver(hx, hz)) continue;
      if (themeId === 'montreal' && isMontrealWater(hx, hz)) continue;
      if (!checker.isClearOfTrackCorridor(hx, hz, 3.5, 50)) continue;
      const hillRange = meshTerrainRange(hx, hz, 2.2);
      if (hillRange.minY < -1.0) continue;
      const hy = hillRange.minY - 0.45;
      const sc = 1.2 + (i % 5) * 0.24;
      const rotY = ((i * 1.17) % (Math.PI * 2));
      if (i % 3 === 0) {
        dummy.position.set(hx, hy + 1.55 * sc, hz);
        dummy.rotation.set(0, rotY, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        hillPineTrunkMats.push(dummy.matrix.clone());
        dummy.position.y = hy + 5.1 * sc;
        dummy.updateMatrix();
        hillPineCrownMats.push(dummy.matrix.clone());
        hillPineCols.push(pineTints[hillPineCols.length % pineTints.length]);
      } else {
        dummy.position.set(hx, hy + 1.45 * sc, hz);
        dummy.rotation.set(0, rotY, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        hillTrunkMats.push(dummy.matrix.clone());
        dummy.position.y = hy + 4.3 * sc;
        dummy.scale.set(sc * 1.08, sc * 1.22, sc * 1.08);
        dummy.updateMatrix();
        hillCrownMats.push(dummy.matrix.clone());
        hillCrownCols.push(treeTints[hillCrownCols.length % treeTints.length]);
      }
    }
    if (hillTrunkMats.length > 0) {
      const hTInst = new THREE.InstancedMesh(hillTrunkGeo, trunkMat, hillTrunkMats.length);
      const hFInst = new THREE.InstancedMesh(hillCrownGeo, foliageMat, hillCrownMats.length);
      hillTrunkMats.forEach((m, idx) => hTInst.setMatrixAt(idx, m));
      hillCrownMats.forEach((m, idx) => {
        hFInst.setMatrixAt(idx, m);
        hFInst.setColorAt(idx, hillCrownCols[idx]);
      });
      hTInst.instanceMatrix.needsUpdate = true;
      hFInst.instanceMatrix.needsUpdate = true;
      if (hFInst.instanceColor) hFInst.instanceColor.needsUpdate = true;
      hTInst.computeBoundingSphere();
      hFInst.computeBoundingSphere();
      freezeStatic(hTInst);
      freezeStatic(hFInst);
      markPerfCategory(hTInst, 'trees');
      markPerfCategory(hFInst, 'trees');
      group.add(hTInst, hFInst);
    }
    if (hillPineTrunkMats.length > 0) {
      const hpTInst = new THREE.InstancedMesh(hillPineTrunkGeo, pineTrunkMat, hillPineTrunkMats.length);
      const hpCInst = new THREE.InstancedMesh(hillPineCrownGeo, pineMat, hillPineCrownMats.length);
      hillPineTrunkMats.forEach((m, idx) => hpTInst.setMatrixAt(idx, m));
      hillPineCrownMats.forEach((m, idx) => {
        hpCInst.setMatrixAt(idx, m);
        hpCInst.setColorAt(idx, hillPineCols[idx]);
      });
      hpTInst.instanceMatrix.needsUpdate = true;
      hpCInst.instanceMatrix.needsUpdate = true;
      if (hpCInst.instanceColor) hpCInst.instanceColor.needsUpdate = true;
      hpTInst.computeBoundingSphere();
      hpCInst.computeBoundingSphere();
      freezeStatic(hpTInst);
      freezeStatic(hpCInst);
      markPerfCategory(hpTInst, 'trees');
      markPerfCategory(hpCInst, 'trees');
      group.add(hpTInst, hpCInst);
    }
  }

  // Trackside Marshal Observation Huts strictly outside outer physical barriers
  if (gd.enableDetailProps) {
    const marshalPts: { pos: THREE.Vector3; rotY: number; minY: number }[] = [];
    [0.2, 0.42, 0.66, 0.83].forEach((mt, idx) => {
      const pt = curve.getPointAt(mt);
      const tan = curve.getTangentAt(mt).normalize();
      const right = new THREE.Vector3().crossVectors(tan, worldUp).normalize();
      const side = idx % 2 === 0 ? 1 : -1;
      const rSide = getRunoff(mt, side);
      const dist = halfW + curbW + rSide + TRACK_CORRIDOR_MARGIN + 2.5;
      const mx = pt.x + right.x * side * dist;
      const mz = pt.z + right.z * side * dist;
      if (checker.canPlace(mx, mz, 2.2, TRACK_CORRIDOR_MARGIN)) {
        checker.registerFootprint(mx, mz, 2.2);
        const hutGround = meshTerrainRange(mx, mz, 2.2);
        const hutRotY = Math.atan2(pt.x - mx, pt.z - mz);
        marshalPts.push({
          pos: new THREE.Vector3(mx, hutGround.maxY, mz),
          rotY: hutRotY,
          minY: hutGround.minY,
        });
        buildingColliders.push({
          x: mx,
          z: mz,
          halfW: 1.25,
          halfD: 1.15,
          rotY: hutRotY,
          height: 3.6 + Math.max(0, hutGround.maxY - hutGround.minY),
          radius: 1.85,
          y: hutGround.minY,
          label: 'Cabine dos Comissários',
        });
      }
    });
    if (marshalPts.length > 0) {
      const hutBaseInst = new THREE.InstancedMesh(
        new THREE.BoxGeometry(2.4, 26.0, 2.2),
        new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.55 }),
        marshalPts.length
      );
      const hutRoofInst = new THREE.InstancedMesh(
        makeBeveledCapGeo(3.3, 0.44, 3.1, 0.12),
        new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.4 }),
        marshalPts.length
      );
      const hutWinInst = new THREE.InstancedMesh(
        new THREE.BoxGeometry(2.48, 0.85, 2.28),
        new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.14, metalness: 0.82 }),
        marshalPts.length
      );
      const hutBeamInst = new THREE.InstancedMesh(
        new THREE.BoxGeometry(0.18, 26.0, 0.18),
        steelBeamMat,
        marshalPts.length * 4
      );
      let hutBeamIdx = 0;
      marshalPts.forEach((mp, idx) => {
        dummy.position.set(mp.pos.x, mp.pos.y - 10.5, mp.pos.z);
        dummy.rotation.set(0, mp.rotY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        hutBaseInst.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(mp.pos.x, mp.pos.y + 1.85, mp.pos.z);
        dummy.updateMatrix();
        hutWinInst.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(mp.pos.x, mp.pos.y + 2.72, mp.pos.z);
        dummy.updateMatrix();
        hutRoofInst.setMatrixAt(idx, dummy.matrix);

        const cosY = Math.cos(mp.rotY);
        const sinY = Math.sin(mp.rotY);
        for (const cx of [-1.18, 1.18]) {
          for (const cz of [-1.08, 1.08]) {
            dummy.position.set(
              mp.pos.x + cx * cosY + cz * sinY,
              mp.pos.y - 10.5,
              mp.pos.z - cx * sinY + cz * cosY
            );
            dummy.updateMatrix();
            hutBeamInst.setMatrixAt(hutBeamIdx++, dummy.matrix);
          }
        }
      });
      [hutBaseInst, hutRoofInst, hutWinInst, hutBeamInst].forEach((inst) => {
        inst.instanceMatrix.needsUpdate = true;
        inst.computeBoundingSphere();
        freezeStatic(inst);
        markPerfCategory(inst, 'buildings');
        group.add(inst);
      });
    }
  }

  // 8. Expanded Autodrome Buildings (track-clearance verified so zero buildings encroach asphalt/curbs)
  const findClearPitBuildingPos = (
    lateralSteps: number[],
    tanOffset: number,
    radius: number,
    margin = TRACK_CORRIDOR_MARGIN
  ): THREE.Vector3 | null => {
    for (let s = 0; s < lateralSteps.length; s++) {
      const candidate = pitBoxFrame.point
        .clone()
        .addScaledVector(pitBoxFrame.right, pitLaneOffset - lateralSteps[s])
        .addScaledVector(pitBoxFrame.tangent, tanOffset);
      if (checker.canPlace(candidate.x, candidate.z, radius, margin)) {
        const pitGround = meshTerrainRange(candidate.x, candidate.z, radius * 0.85);
        const localSplineDeckY = sampleSplinePitDeckWorldY(candidate.x, candidate.z);
        candidate.y = Math.max(pitGround.maxY, localSplineDeckY - 0.15);
        return candidate;
      }
    }
    return null;
  };

  // Medical Center with beveled parapet cornice, ambulance canopy eave & deep grounded podium
  const medicalBase = findClearPitBuildingPos([22, 26, 31, 37], -26, 8.5);
  if (medicalBase) {
    checker.registerFootprint(medicalBase.x, medicalBase.z, 8.5);
    const medicalGroup = new THREE.Group();
    const medConcreteGeo = mergeStaticParts([
      { geo: new THREE.BoxGeometry(11.8, 36.0, 14.8), pos: [0, -18.0, 0] },
      { geo: makeBeveledCapGeo(3.2, 0.28, 7.6, 0.08), pos: [-6.6, 2.35, 0] },
    ]);
    const medConcreteMesh = new THREE.Mesh(
      medConcreteGeo ?? new THREE.BoxGeometry(11.8, 36.0, 14.8),
      concreteTrimMat
    );
    const medBldg = new THREE.Mesh(
      new THREE.BoxGeometry(11, 6.2, 14),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45 })
    );
    medBldg.position.y = 1.7;
    const medRoofEave = new THREE.Mesh(
      makeBeveledCapGeo(12.2, 0.56, 15.2, 0.16),
      new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.4 })
    );
    medRoofEave.position.y = 4.95;
    const medStrutsGeo = mergeStaticParts(
      [-3.1, 3.1].map((cz) => ({
        geo: new THREE.BoxGeometry(2.8, 0.2, 0.22),
        pos: [-6.4, 2.1, cz] as [number, number, number],
        rot: [0, 0, 0.22] as [number, number, number],
      }))
    );
    if (medStrutsGeo) medicalGroup.add(new THREE.Mesh(medStrutsGeo, steelBeamMat));
    const medGlass = new THREE.Mesh(
      new THREE.BoxGeometry(11.16, 1.15, 11.4),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.14, metalness: 0.8 })
    );
    medGlass.position.y = 1.3;
    const medCrossGeo = mergeStaticParts([
      { geo: new THREE.BoxGeometry(0.2, 0.9, 2.8), pos: [-5.56, 3.3, 0] },
      { geo: new THREE.BoxGeometry(0.2, 2.8, 0.9), pos: [-5.56, 3.3, 0] },
    ]);
    const medCross = new THREE.Mesh(
      medCrossGeo ?? new THREE.BoxGeometry(0.2, 2.8, 0.9),
      new THREE.MeshBasicMaterial({ color: '#dc2626' })
    );
    medicalGroup.add(medConcreteMesh, medBldg, medRoofEave, medGlass, medCross);
    medicalGroup.position.copy(medicalBase);
    medicalGroup.quaternion.setFromUnitVectors(zForward, pitBoxFrame.tangent);
    freezeStatic(medicalGroup);
    markPerfCategory(medicalGroup, 'buildings');
    group.add(medicalGroup);
    buildingColliders.push({
      x: medicalBase.x,
      z: medicalBase.z,
      halfW: 5.5,
      halfD: 7.0,
      rotY: pitYaw,
      y: medicalBase.y,
      height: 5.2,
      radius: 9.0,
      label: 'Centro Médico',
    });
  }

  // Paddock Club VIP Hospitality with cantilevered beveled roof eave, steel trusses & deep grounded podium
  const vipPos = findClearPitBuildingPos([22, 27, 32, 38], 24, 13.0);
  if (vipPos) {
    checker.registerFootprint(vipPos.x, vipPos.z, 13.0);
    const vipGroup = new THREE.Group();
    const vipConcreteGeo = mergeStaticParts([
      { geo: new THREE.BoxGeometry(12.8, 36.0, 24.8), pos: [0, -18.0, 0] },
      { geo: makeBeveledCapGeo(13.0, 0.9, 25.0, 0.18), pos: [0, 0.0, 0] },
      { geo: makeBeveledCapGeo(14.0, 0.34, 24.4, 0.08), pos: [0, 4.3, 0] },
    ]);
    const vipConcreteMesh = new THREE.Mesh(
      vipConcreteGeo ?? new THREE.BoxGeometry(12.8, 36.0, 24.8),
      concreteTrimMat
    );
    const vipFacadeTex = createModernFacadeTexture('#0f172a', '#1e3a5f', '#38bdf8', isNight);
    vipFacadeTex.anisotropy = gd.anisotropy;
    anisoTextures.push(vipFacadeTex);
    const vipHull = new THREE.Mesh(
      new THREE.BoxGeometry(12, 9.6, 24),
      new THREE.MeshStandardMaterial({ map: vipFacadeTex, roughness: 0.32, metalness: 0.38 })
    );
    vipHull.position.y = 3.4;
    vipHull.castShadow = true;
    vipHull.receiveShadow = true;
    const vipGlass = new THREE.Mesh(
      new THREE.BoxGeometry(12.2, 3.2, 22),
      new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.1, metalness: 0.88 })
    );
    vipGlass.position.y = 6.2;
    const vipSteelParts: { geo: THREE.BufferGeometry; pos: [number, number, number] }[] = [
      { geo: makeBeveledCapGeo(14.8, 0.62, 26.4, 0.2), pos: [0, 8.45, 0] },
    ];
    for (let vIdx = 0; vIdx < 6; vIdx++) {
      const vz = -10 + vIdx * 4;
      vipSteelParts.push({ geo: new THREE.BoxGeometry(14.4, 0.36, 0.28), pos: [0, 8.05, vz] });
      vipSteelParts.push({ geo: new THREE.BoxGeometry(12.5, 4.1, 0.24), pos: [0, 6.1, vz] });
    }
    const vipSteelMesh = new THREE.Mesh(
      mergeStaticParts(vipSteelParts) ?? makeBeveledCapGeo(14.8, 0.62, 26.4, 0.2),
      steelBeamMat
    );
    vipGroup.add(vipConcreteMesh, vipHull, vipGlass, vipSteelMesh);
    vipGroup.position.copy(vipPos);
    vipGroup.quaternion.setFromUnitVectors(zForward, pitBoxFrame.tangent);
    freezeStatic(vipGroup);
    markPerfCategory(vipGroup, 'buildings');
    group.add(vipGroup);
    buildingColliders.push({
      x: vipPos.x,
      z: vipPos.z,
      halfW: 6.0,
      halfD: 12.0,
      rotY: pitYaw,
      y: vipPos.y,
      height: 8.8,
      radius: 13.5,
      label: 'Paddock Club VIP',
    });
  }

  // Press Center (Centro de Imprensa) with beveled roof crown, facade beams & deep grounded podium
  const pressPos = findClearPitBuildingPos([22, 26, 31, 37], -52, 11.5);
  if (pressPos) {
    checker.registerFootprint(pressPos.x, pressPos.z, 11.5);
    const pressGroup = new THREE.Group();
    const pressConcreteGeo = mergeStaticParts([
      { geo: new THREE.BoxGeometry(13.8, 36.0, 20.8), pos: [0, -18.0, 0] },
      { geo: makeBeveledCapGeo(2.8, 0.32, 16.4, 0.08), pos: [-7.4, 3.6, 0] },
      {
        geo: new THREE.SphereGeometry(1.1, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.45),
        pos: [1.5, 8.2, 4.5],
        rot: [Math.PI * 0.72, 0, 0],
      },
    ]);
    const pressConcreteMesh = new THREE.Mesh(
      pressConcreteGeo ?? new THREE.BoxGeometry(13.8, 36.0, 20.8),
      concreteTrimMat
    );
    const pressFacadeTex = createModernFacadeTexture('#1e293b', '#0f172a', '#38bdf8', isNight);
    pressFacadeTex.anisotropy = gd.anisotropy;
    anisoTextures.push(pressFacadeTex);
    const pressBody = new THREE.Mesh(
      new THREE.BoxGeometry(13, 8.6, 20),
      new THREE.MeshStandardMaterial({ map: pressFacadeTex, roughness: 0.38, metalness: 0.28 })
    );
    pressBody.position.y = 2.9;
    pressBody.castShadow = true;
    pressBody.receiveShadow = true;
    const pressSteelParts: { geo: THREE.BufferGeometry; pos: [number, number, number] }[] = [
      { geo: makeBeveledCapGeo(14.6, 0.65, 21.8, 0.2), pos: [0, 7.45, 0] },
    ];
    for (let pz = -8; pz <= 8; pz += 4) {
      pressSteelParts.push({ geo: new THREE.BoxGeometry(13.45, 7.6, 0.32), pos: [0, 3.2, pz] });
    }
    const pressSteelMesh = new THREE.Mesh(
      mergeStaticParts(pressSteelParts) ?? makeBeveledCapGeo(14.6, 0.65, 21.8, 0.2),
      steelBeamMat
    );
    const pressSignTex = createSponsorBannerTexture(
      'IMPRENSA FIA',
      'CENTRO DE MÍDIA',
      '#020617',
      '#f8fafc',
      '#38bdf8',
      gd.anisotropy
    );
    anisoTextures.push(pressSignTex);
    const pressSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 1.8, 16),
      new THREE.MeshStandardMaterial({
        map: pressSignTex,
        emissiveMap: pressSignTex,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: isNight ? 0.5 : 0.14,
        roughness: 0.35,
      })
    );
    pressSign.position.set(-6.68, 5.6, 0);
    pressGroup.add(pressConcreteMesh, pressBody, pressSteelMesh, pressSign);
    pressGroup.position.copy(pressPos);
    pressGroup.quaternion.setFromUnitVectors(zForward, pitBoxFrame.tangent);
    freezeStatic(pressGroup);
    markPerfCategory(pressGroup, 'buildings');
    group.add(pressGroup);
    buildingColliders.push({
      x: pressPos.x,
      z: pressPos.z,
      halfW: 6.5,
      halfD: 10.0,
      rotY: pitYaw,
      y: pressPos.y,
      height: 8.6,
      radius: 12.0,
      label: 'Centro de Imprensa',
    });
  }

  // Parc Fermé + Weighing Bay (Área de Pesagem FIA) with beveled roof canopy & deep grounded concrete pad
  const parcPos = findClearPitBuildingPos([16, 22, 28, 34], 54, 9.2);
  if (parcPos) {
    checker.registerFootprint(parcPos.x, parcPos.z, 9.2);
    const parcGroup = new THREE.Group();
    const parcPad = new THREE.Mesh(
      new THREE.BoxGeometry(12.4, 36.0, 16.4),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.75 })
    );
    parcPad.position.y = -17.8;
    const parcCanopy = new THREE.Mesh(
      makeBeveledCapGeo(11.8, 0.52, 15.0, 0.14),
      new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.35 })
    );
    parcCanopy.position.y = 4.65;
    const parcSteelParts: { geo: THREE.BufferGeometry; pos: [number, number, number] }[] = [];
    for (const px of [-4.8, 4.8]) {
      for (const pz of [-6.2, 6.2]) {
        parcSteelParts.push({
          geo: new THREE.CylinderGeometry(0.18, 0.22, 4.7, 8),
          pos: [px, 2.25, pz],
        });
      }
      parcSteelParts.push({
        geo: new THREE.BoxGeometry(0.24, 0.28, 13.8),
        pos: [px, 4.3, 0],
      });
    }
    const parcSteelMesh = mergeStaticParts(parcSteelParts);
    if (parcSteelMesh) parcGroup.add(new THREE.Mesh(parcSteelMesh, steelBeamMat));
    const parcTex = createSponsorBannerTexture(
      'PARC FERMÉ',
      'PESAGEM OFICIAL FIA',
      '#0f172a',
      '#facc15',
      '#38bdf8',
      gd.anisotropy
    );
    anisoTextures.push(parcTex);
    const parcLabel = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 1.3, 12),
      new THREE.MeshStandardMaterial({
        map: parcTex,
        emissiveMap: parcTex,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: isNight ? 0.5 : 0.14,
        roughness: 0.35,
      })
    );
    parcLabel.position.set(-5.85, 4.65, 0);
    parcGroup.add(parcPad, parcCanopy, parcLabel);
    parcGroup.position.copy(parcPos);
    parcGroup.quaternion.setFromUnitVectors(zForward, pitBoxFrame.tangent);
    freezeStatic(parcGroup);
    markPerfCategory(parcGroup, 'buildings');
    group.add(parcGroup);
    buildingColliders.push({
      x: parcPos.x,
      z: parcPos.z,
      halfW: 6.0,
      halfD: 8.0,
      rotY: pitYaw,
      y: parcPos.y,
      height: 4.9,
      radius: 10.0,
      label: 'Parc Fermé',
    });
  }

  // Trackside Ceremonial Podium Balcony overlooking the start straight (placed atop pit garage side)
  const podiumPos = pitBoxFrame.point
    .clone()
    .addScaledVector(pitBoxFrame.right, pitLaneOffset - 10.2)
    .addScaledVector(pitBoxFrame.tangent, 12);
  podiumPos.y = sampleSplinePitDeckWorldY(podiumPos.x, podiumPos.z);
  if (checker.isClearOfTrackCorridor(podiumPos.x, podiumPos.z, 1.6, TRACK_CORRIDOR_MARGIN)) {
    const podiumGroup = new THREE.Group();
    const podiumDeck = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 1.2, 10.5),
      new THREE.MeshStandardMaterial({ color: isHistoricEra ? '#f8fafc' : '#0f172a', roughness: 0.32, metalness: 0.2 })
    );
    podiumDeck.position.y = 6.2;
    const p1Block = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 1.2, 2.2),
      new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.28 })
    );
    p1Block.position.set(-0.5, 7.2, 0);
    podiumGroup.add(podiumDeck, p1Block);
    if (!isHistoricEra && gd.enableDetailProps) {
      const p2Block = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 0.85, 2.0),
        new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.32 })
      );
      p2Block.position.set(-0.5, 7.02, -2.5);
      const p3Block = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 0.65, 2.0),
        new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.36 })
      );
      p3Block.position.set(-0.5, 6.92, 2.5);
      const backdrop = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 2.8, 9.6),
        new THREE.MeshStandardMaterial({
          color: '#090d16',
          emissive: new THREE.Color('#0284c7'),
          emissiveIntensity: 0.45,
          roughness: 0.28,
        })
      );
      backdrop.position.set(1.35, 8.15, 0);
      podiumGroup.add(p2Block, p3Block, backdrop);
    }
    const podiumColsGeo = mergeStaticParts(
      [-3.8, 3.8].map((pzOff) => ({
        geo: new THREE.BoxGeometry(0.65, 22.0, 0.65),
        pos: [0.85, -4.8, pzOff] as [number, number, number],
      }))
    );
    if (podiumColsGeo) podiumGroup.add(new THREE.Mesh(podiumColsGeo, steelBeamMat));
    podiumGroup.position.copy(podiumPos);
    podiumGroup.quaternion.setFromUnitVectors(zForward, pitBoxFrame.tangent);
    freezeStatic(podiumGroup);
    markPerfCategory(podiumGroup, 'buildings');
    group.add(podiumGroup);
  }

  // Autodrome Entry Gate & Spectator Parking Lot with 2-part Parked Cars behind Main Grandstand
  const gatePt = curve.getPointAt(0.05);
  const gateTan = curve.getTangentAt(0.05).normalize();
  const gateRight = new THREE.Vector3().crossVectors(gateTan, worldUp).normalize();
  let parkingCenter: THREE.Vector3 | null = null;
  for (const offsetDist of [halfW + 34, halfW + 44, -(halfW + 36), -(halfW + 48)]) {
    const cand = gatePt.clone().addScaledVector(gateRight, offsetDist);
    const fitsLot =
      checker.canPlace(cand.x, cand.z, 18, TRACK_CORRIDOR_MARGIN) &&
      checker.canPlace(cand.x + gateTan.x * 16, cand.z + gateTan.z * 16, 11, TRACK_CORRIDOR_MARGIN) &&
      checker.canPlace(cand.x - gateTan.x * 16, cand.z - gateTan.z * 16, 11, TRACK_CORRIDOR_MARGIN) &&
      checker.canPlace(cand.x + gateRight.x * 10, cand.z + gateRight.z * 10, 10, TRACK_CORRIDOR_MARGIN) &&
      checker.canPlace(cand.x - gateRight.x * 10, cand.z - gateRight.z * 10, 10, TRACK_CORRIDOR_MARGIN);
    if (fitsLot) {
      parkingCenter = cand;
      break;
    }
  }
  if (parkingCenter) {
    checker.registerFootprint(parkingCenter.x, parkingCenter.z, 22);
    const sampleLotY = (px: number, pz: number) => meshTerrainY(px, pz);
    let lotMinY = sampleLotY(parkingCenter.x, parkingCenter.z);
    let lotMaxY = lotMinY;
    for (const sx of [-13, 0, 13]) {
      for (const sz of [-21, 0, 21]) {
        const py = sampleLotY(
          parkingCenter.x + gateRight.x * sx + gateTan.x * sz,
          parkingCenter.z + gateRight.z * sx + gateTan.z * sz
        );
        if (py < lotMinY) lotMinY = py;
        if (py > lotMaxY) lotMaxY = py;
      }
    }
    const lotDeckTopY = lotMaxY + 0.18;
    const lotBaseBottomY = lotMinY - 12.0;
    const lotSlabH = Math.max(4.0, lotDeckTopY - lotBaseBottomY);
    parkingCenter.y = lotDeckTopY;
    const parkingLot = new THREE.Mesh(
      new THREE.BoxGeometry(28, lotSlabH, 44),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.85 })
    );
    parkingLot.position.set(parkingCenter.x, lotDeckTopY - lotSlabH * 0.5, parkingCenter.z);
    parkingLot.quaternion.setFromUnitVectors(zForward, gateTan);
    parkingLot.receiveShadow = true;
    freezeStatic(parkingLot);
    markPerfCategory(parkingLot, 'buildings');
    group.add(parkingLot);

    const parkedCarColors = [
      new THREE.Color('#e2e8f0'),
      new THREE.Color('#3b82f6'),
      new THREE.Color('#ef4444'),
      new THREE.Color('#10b981'),
      new THREE.Color('#64748b'),
    ];

    // Aerodynamic fastback side silhouette extruded via ExtrudeGeometry (replaces 2 plain boxes)
    const carBodyProfile = new THREE.Shape();
    carBodyProfile.moveTo(-2.12, 0.22);
    carBodyProfile.lineTo(2.14, 0.22);
    carBodyProfile.quadraticCurveTo(2.22, 0.44, 2.02, 0.62);
    carBodyProfile.lineTo(0.95, 0.78);
    carBodyProfile.lineTo(0.24, 1.24);
    carBodyProfile.quadraticCurveTo(-0.35, 1.3, -0.92, 1.22);
    carBodyProfile.lineTo(-1.86, 0.88);
    carBodyProfile.lineTo(-2.1, 0.94); // subtle ducktail lip
    carBodyProfile.lineTo(-2.15, 0.68);
    carBodyProfile.closePath();

    const parkedBodyGeo = new THREE.ExtrudeGeometry(carBodyProfile, {
      depth: 1.66,
      steps: 1,
      bevelEnabled: true,
      bevelThickness: 0.11,
      bevelSize: 0.07,
      bevelSegments: 2,
    });
    parkedBodyGeo.translate(0, 0, -0.83);
    parkedBodyGeo.rotateY(-Math.PI / 2);

    // Sleek wrap-around aerodynamic glass canopy extruded to match roofline
    const carGlassProfile = new THREE.Shape();
    carGlassProfile.moveTo(-1.62, 0.82);
    carGlassProfile.lineTo(0.92, 0.79);
    carGlassProfile.lineTo(0.22, 1.23);
    carGlassProfile.quadraticCurveTo(-0.35, 1.28, -0.88, 1.2);
    carGlassProfile.closePath();

    const parkedGlassGeo = new THREE.ExtrudeGeometry(carGlassProfile, {
      depth: 1.54,
      steps: 1,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.04,
      bevelSegments: 1,
    });
    parkedGlassGeo.translate(0, 0, -0.77);
    parkedGlassGeo.rotateY(-Math.PI / 2);

    // 4 wheels merged into 1 wheel-set BufferGeometry so parked cars sit cleanly on tires
    const wheelOffsets: [number, number][] = [
      [-0.82, 1.32],
      [0.82, 1.32],
      [-0.82, -1.32],
      [0.82, -1.32],
    ];
    const wheelGeos = wheelOffsets.map(([wx, wz]) => {
      const wg = new THREE.CylinderGeometry(0.32, 0.32, 0.24, 12);
      wg.rotateZ(Math.PI / 2);
      wg.translate(wx, 0.32, wz);
      return wg.index ? wg.toNonIndexed() : wg;
    });
    let totalWheelVerts = 0;
    wheelGeos.forEach((wg) => {
      totalWheelVerts += wg.attributes.position.count;
    });
    const wPos = new Float32Array(totalWheelVerts * 3);
    const wNorm = new Float32Array(totalWheelVerts * 3);
    let wOffset = 0;
    wheelGeos.forEach((wg) => {
      wPos.set(wg.attributes.position.array as Float32Array, wOffset * 3);
      wNorm.set(wg.attributes.normal.array as Float32Array, wOffset * 3);
      wOffset += wg.attributes.position.count;
      wg.dispose();
    });
    const parkedWheelGeo = new THREE.BufferGeometry();
    parkedWheelGeo.setAttribute('position', new THREE.BufferAttribute(wPos, 3));
    parkedWheelGeo.setAttribute('normal', new THREE.BufferAttribute(wNorm, 3));

    const parkedBodyInst = new THREE.InstancedMesh(
      parkedBodyGeo,
      new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.52 }),
      18
    );
    const parkedCabinInst = new THREE.InstancedMesh(
      parkedGlassGeo,
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.12, metalness: 0.88 }),
      18
    );
    const parkedWheelInst = new THREE.InstancedMesh(
      parkedWheelGeo,
      new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.84, metalness: 0.12 }),
      18
    );
    const parkYaw = Math.atan2(gateTan.x, gateTan.z);
    for (let pc = 0; pc < 18; pc++) {
      const row = Math.floor(pc / 6);
      const col = pc % 6;
      const pcPos = parkingCenter
        .clone()
        .addScaledVector(gateRight, (row - 1) * 7.5)
        .addScaledVector(gateTan, (col - 2.5) * 6.0);
      dummy.position.set(pcPos.x, parkingCenter.y + 0.04, pcPos.z);
      dummy.rotation.set(0, parkYaw + Math.PI * 0.5, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      parkedBodyInst.setMatrixAt(pc, dummy.matrix);
      parkedBodyInst.setColorAt(pc, parkedCarColors[pc % parkedCarColors.length]);
      parkedCabinInst.setMatrixAt(pc, dummy.matrix);
      parkedWheelInst.setMatrixAt(pc, dummy.matrix);
    }
    [parkedBodyInst, parkedCabinInst, parkedWheelInst].forEach((inst) => {
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.computeBoundingSphere();
      freezeStatic(inst);
      markPerfCategory(inst, 'buildings');
      group.add(inst);
    });
  }

  // Entry Welcome Archway at Parking Entrance (track-cleared)
  let archPos: THREE.Vector3 | null = null;
  for (const offsetDist of [halfW + 22, halfW + 28, -(halfW + 24)]) {
    const cand = gatePt.clone().addScaledVector(gateRight, offsetDist);
    const fitsArch =
      checker.canPlace(cand.x, cand.z, 5.5, TRACK_CORRIDOR_MARGIN) &&
      checker.canPlace(cand.x + gateTan.x * 6.8, cand.z + gateTan.z * 6.8, 2.4, TRACK_CORRIDOR_MARGIN) &&
      checker.canPlace(cand.x - gateTan.x * 6.8, cand.z - gateTan.z * 6.8, 2.4, TRACK_CORRIDOR_MARGIN);
    if (fitsArch) {
      archPos = cand;
      break;
    }
  }
  if (archPos) {
    checker.registerFootprint(archPos.x, archPos.z, 7.5);
    const archGround = meshTerrainRange(archPos.x, archPos.z, 7.2);
    archPos.y = archGround.maxY;
    const pillarBottomY = archGround.minY - 5.0;
    const pillarTopY = archGround.maxY + 6.4;
    const pillarH = Math.max(8.0, pillarTopY - pillarBottomY);
    const pillarCenterRelY = (pillarBottomY + pillarTopY) * 0.5 - archPos.y;
    const archGate = new THREE.Group();
    const archPillarsGeo = mergeStaticParts([
      { geo: new THREE.BoxGeometry(1.2, pillarH, 1.2), pos: [0, pillarCenterRelY, -6.5] },
      { geo: new THREE.BoxGeometry(1.2, pillarH, 1.2), pos: [0, pillarCenterRelY, 6.5] },
    ]);
    const archPillarsMesh = new THREE.Mesh(
      archPillarsGeo ?? new THREE.BoxGeometry(1.2, pillarH, 1.2),
      postMat
    );
    const gateTex = createSponsorBannerTexture(
      themeId.toUpperCase(),
      'PORTÃO PRINCIPAL · F1',
      '#0f172a',
      '#facc15',
      '#16a34a',
      gd.anisotropy
    );
    anisoTextures.push(gateTex);
    const gateBanner = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 1.9, 14.5),
      new THREE.MeshStandardMaterial({
        map: gateTex,
        emissiveMap: gateTex,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: isNight ? 0.5 : 0.14,
        roughness: 0.36,
      })
    );
    gateBanner.position.set(0, 5.8, 0);
    archGate.add(archPillarsMesh, gateBanner);
    archGate.position.copy(archPos);
    archGate.quaternion.setFromUnitVectors(zForward, gateTan);
    freezeStatic(archGate);
    markPerfCategory(archGate, 'buildings');
    group.add(archGate);
    buildingColliders.push({
      x: archPos.x,
      z: archPos.z,
      halfW: 1.4,
      halfD: 7.2,
      rotY: Math.atan2(gateTan.x, gateTan.z),
      height: 6.5 + Math.max(0, archGround.maxY - archGround.minY),
      radius: 7.4,
      y: archGround.minY,
      label: 'Portão Principal',
    });
  }

  // Trackside Digital Jumbotrons (track-cleared outside runoff & barriers, backlit LED screen)
  [0.14, 0.62].forEach((jt) => {
    const pt = curve.getPointAt(jt);
    const tan = curve.getTangentAt(jt).normalize();
    const right = new THREE.Vector3().crossVectors(tan, worldUp).normalize();
    const rPosSide = getRunoff(jt, 1);
    const rNegSide = getRunoff(jt, -1);
    let jx = pt.x + right.x * (halfW + curbW + rPosSide + 10.5);
    let jz = pt.z + right.z * (halfW + curbW + rPosSide + 10.5);
    if (!checker.canPlace(jx, jz, 5.2, TRACK_CORRIDOR_MARGIN)) {
      jx = pt.x - right.x * (halfW + curbW + rNegSide + 10.5);
      jz = pt.z - right.z * (halfW + curbW + rNegSide + 10.5);
      if (!checker.canPlace(jx, jz, 5.2, TRACK_CORRIDOR_MARGIN)) return;
    }
    checker.registerFootprint(jx, jz, 5.2);
    const jGround = meshTerrainRange(jx, jz, 4.6);
    const jTerrainY = jGround.maxY;
    const jGroup = new THREE.Group();
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(9.2, 5.4, 0.55),
      new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.6, roughness: 0.3 })
    );
    frame.position.y = 7.4;
    frame.castShadow = true;
    const jumbotronTex = createSponsorBannerTexture(
      isHistoricEra
        ? `${sponsorPalette.header.title} · ${eraOptions?.eraYear || ''}`.trim()
        : 'ROLEX · F1 TIMING LIVE',
      isHistoricEra
        ? `${theme.name.toUpperCase()} · CRONOMETRAGEM`
        : `${theme.name.toUpperCase()} · TELEMETRIA AO VIVO`,
      sponsorPalette.header.bg,
      sponsorPalette.header.fg,
      sponsorPalette.header.acc,
      gd.anisotropy,
      'crest'
    );
    anisoTextures.push(jumbotronTex);
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(8.4, 4.6),
      new THREE.MeshStandardMaterial({
        map: jumbotronTex,
        emissiveMap: jumbotronTex,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: isNight ? 0.85 : isHistoricEra ? 0.08 : 0.55,
        roughness: isHistoricEra ? 0.52 : 0.22,
      })
    );
    screen.position.set(0, 7.4, 0.3);
    const jPoleBottomRelY = jGround.minY - 5.0 - jTerrainY;
    const jPoleH = Math.max(7.2, 5.0 - jPoleBottomRelY);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.58, jPoleH, 10), postMat);
    pole.position.y = jPoleBottomRelY + jPoleH * 0.5;
    const jFooting = new THREE.Mesh(new THREE.BoxGeometry(2.2, 5.5, 2.2), concreteTrimMat);
    jFooting.position.y = jGround.minY - jTerrainY - 2.2;
    jGroup.add(frame, screen, pole, jFooting);
    if (useAtlasAds) {
      const toTrack = new THREE.Vector3(pt.x - jx, 0, pt.z - jz).normalize();
      const jAxisX = new THREE.Vector3().crossVectors(worldUp, toTrack).normalize();
      const jHeaderPos = new THREE.Vector3(jx, jTerrainY + 10.64, jz);
      pushAdBoardSpec(jHeaderPos, jAxisX, worldUp, 8.8, 1.04, 0.22, 0, 1, [
        { pos: jHeaderPos.clone().addScaledVector(jAxisX, -3.2).addScaledVector(worldUp, -0.42), height: 0.75, thickness: 0.9 },
        { pos: jHeaderPos.clone().addScaledVector(jAxisX, 3.2).addScaledVector(worldUp, -0.42), height: 0.75, thickness: 0.9 },
      ]);
    } else if (!isHistoricEra && gd.enableDetailProps) {
      const topHeader = new THREE.Mesh(
        new THREE.BoxGeometry(9.5, 0.42, 0.72),
        new THREE.MeshStandardMaterial({
          color: '#0f172a',
          emissive: new THREE.Color('#dc2626'),
          emissiveIntensity: 0.75,
          metalness: 0.5,
          roughness: 0.3,
        })
      );
      topHeader.position.set(0, 10.25, 0.05);
      jGroup.add(topHeader);
    }
    jGroup.position.set(jx, jTerrainY, jz);
    jGroup.lookAt(pt.x, jTerrainY, pt.z);
    freezeStatic(jGroup);
    markPerfCategory(jGroup, 'buildings');
    group.add(jGroup);
    buildingColliders.push({
      x: jx,
      z: jz,
      halfW: 4.6,
      halfD: 0.65,
      rotY: Math.atan2(pt.x - jx, pt.z - jz),
      height: 10.2 + Math.max(0, jTerrainY - jGround.minY),
      radius: 4.8,
      y: jGround.minY,
      label: 'Telão GP',
    });
  });

  // 8B. Trackside Lighting Towers & Single-Atlas Instanced Sponsor Board Renderer (Interlagos)
  let adPanelInst: THREE.InstancedMesh | null = null;
  let adSupportInst: THREE.InstancedMesh | null = null;
  let adUvSlotAttr: THREE.InstancedBufferAttribute | null = null;
  let adUvSlotsArr: Float32Array | null = null;
  let adSortedRecords: {
    matrix: THREE.Matrix4;
    uvSlot: [number, number, number, number];
    pos: THREE.Vector3;
    tier: 0 | 1 | 2 | 3;
    supportMatrices: THREE.Matrix4[];
  }[] = [];

  if (useAtlasAds) {
    // Universal trackside floodlight pylons: dense stadium lighting on ALL circuits at night,
    // plus 4 subtle masts on daytime modern circuits.
    const isDedicatedNightCircuit = themeId === 'yas_marina' || themeId === 'marina_bay';
    if (!isDedicatedNightCircuit && (isNight || !isHistoricEra)) {
      const towerCount = isNight ? (themeId === 'monaco' ? 40 : 46) : 4;
      const dayTowerTs = [0.11, 0.31, 0.53, 0.79];
      const towerPoleGeo = new THREE.CylinderGeometry(0.26, 0.4, 19.0, 8);
      const towerHeadGeo = new THREE.BoxGeometry(isNight ? 3.8 : 3.4, 0.48, 1.15);
      const towerHeadMat = new THREE.MeshStandardMaterial({
        color: isNight ? '#fffdf0' : '#e2e8f0',
        emissive: new THREE.Color('#fef9c3'),
        emissiveIntensity: isNight ? 2.15 : 0.12,
        roughness: 0.28,
      });
      const towerPoleMats: THREE.Matrix4[] = [];
      const towerHeadMats: THREE.Matrix4[] = [];
      const nightPoolMats: THREE.Matrix4[] = [];
      const nightBeamMats: THREE.Matrix4[] = [];
      const uPoolBasis = new THREE.Matrix4();
      const uPoolRotX = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);

      for (let tIdx = 0; tIdx < towerCount; tIdx++) {
        const tt = isNight ? tIdx / towerCount : dayTowerTs[tIdx];
        if (themeId === 'monaco' && tt >= 0.495 && tt <= 0.605) continue;
        const sIdx = Math.floor(tt * samples) % samples;
        const pt = samplePoints[sIdx];
        const tan = sampleTangents[sIdx];
        const right = sampleBinormals[sIdx];
        const norm = sampleNormals[sIdx];

        if (isNight) {
          nightLightAnchors.push(new THREE.Vector3(pt.x, pt.y + 8.6, pt.z));
        }

        let side = tIdx % 2 === 0 ? 1 : -1;
        const rSideA = getRunoff(tt, side);
        let tx = pt.x + right.x * side * (halfW + curbW + rSideA + TRACK_CORRIDOR_MARGIN + 8.0);
        let tz = pt.z + right.z * side * (halfW + curbW + rSideA + TRACK_CORRIDOR_MARGIN + 8.0);
        if (!checker.canPlace(tx, tz, 1.8, TRACK_CORRIDOR_MARGIN)) {
          side = -side;
          const rSideB = getRunoff(tt, side);
          tx = pt.x + right.x * side * (halfW + curbW + rSideB + TRACK_CORRIDOR_MARGIN + 8.0);
          tz = pt.z + right.z * side * (halfW + curbW + rSideB + TRACK_CORRIDOR_MARGIN + 8.0);
          if (!checker.canPlace(tx, tz, 1.8, TRACK_CORRIDOR_MARGIN)) continue;
        }
        checker.registerFootprint(tx, tz, 1.8);
        const ty = meshTerrainRange(tx, tz, 1.2).minY - 0.15;
        const yaw = Math.atan2(pt.x - tx, pt.z - tz);

        dummy.position.set(tx, ty + 9.2, tz);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        towerPoleMats.push(dummy.matrix.clone());

        dummy.position.set(tx, ty + 18.85, tz);
        dummy.rotation.set(0, yaw, 0);
        dummy.rotateX(-0.38);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        towerHeadMats.push(dummy.matrix.clone());

        if (isNight) {
          dummy.position.copy(pt).addScaledVector(norm, 0.045);
          uPoolBasis.makeBasis(right, norm, tan);
          dummy.quaternion.setFromRotationMatrix(uPoolBasis).multiply(uPoolRotX);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          nightPoolMats.push(dummy.matrix.clone());

          if (
            themeId !== 'monaco' &&
            themeId !== 'marina_bay' &&
            gd.sceneryDetail !== 'very_low' &&
            gd.sceneryDetail !== 'low'
          ) {
            _beamHead.set(tx, ty + 18.85, tz);
            _beamTarget.set(pt.x, pt.y + 0.3, pt.z);
            _beamDir.subVectors(_beamTarget, _beamHead);
            const beamLen = Math.max(4.0, _beamDir.length());
            _beamDir.divideScalar(beamLen);
            dummy.position.copy(_beamHead).addScaledVector(_beamDir, beamLen * 0.5);
            dummy.quaternion.setFromUnitVectors(_coneDownAxis, _beamDir);
            dummy.scale.set(1, beamLen, 1);
            dummy.updateMatrix();
            nightBeamMats.push(dummy.matrix.clone());
          }
        }

        if (!isHistoricEra && (!isNight || tIdx % 4 === 0)) {
          const toTrack = new THREE.Vector3(pt.x - tx, 0, pt.z - tz).normalize();
          const xAxis = new THREE.Vector3().crossVectors(worldUp, toTrack).normalize();
          const collarPos = new THREE.Vector3(tx, ty + 7.4, tz).addScaledVector(toTrack, 0.42);
          pushAdBoardSpec(collarPos, xAxis, worldUp, 5.2, 1.12, 0.22, tIdx + 3, 3);
        }
      }

      if (towerPoleMats.length > 0) {
        const poleInst = new THREE.InstancedMesh(towerPoleGeo, postMat, towerPoleMats.length);
        poleInst.receiveShadow = false;
        poleInst.castShadow = false;
        const headInst = new THREE.InstancedMesh(towerHeadGeo, towerHeadMat, towerHeadMats.length);
        headInst.castShadow = false;
        headInst.receiveShadow = false;
        if (isNight) headInst.userData.skipAO = true;
        towerPoleMats.forEach((m, idx) => poleInst.setMatrixAt(idx, m));
        towerHeadMats.forEach((m, idx) => headInst.setMatrixAt(idx, m));
        poleInst.instanceMatrix.needsUpdate = true;
        headInst.instanceMatrix.needsUpdate = true;
        poleInst.computeBoundingSphere();
        headInst.computeBoundingSphere();
        freezeStatic(poleInst);
        freezeStatic(headInst);
        markPerfCategory(poleInst, 'buildings');
        markPerfCategory(headInst, 'buildings');
        group.add(poleInst, headInst);
      }

      if (nightPoolMats.length > 0) {
        const uPoolRadius = Math.min(11.5, halfW * 0.98);
        const uPoolInst = new THREE.InstancedMesh(
          new THREE.CircleGeometry(uPoolRadius, 20),
          createFloodlightPoolMaterial(0.165),
          nightPoolMats.length
        );
        uPoolInst.castShadow = false;
        uPoolInst.receiveShadow = false;
        uPoolInst.userData.skipAO = true;
        nightPoolMats.forEach((m, idx) => uPoolInst.setMatrixAt(idx, m));
        uPoolInst.instanceMatrix.needsUpdate = true;
        uPoolInst.computeBoundingSphere();
        freezeStatic(uPoolInst);
        group.add(uPoolInst);
      }

      if (nightBeamMats.length > 0) {
        const uBeamInst = new THREE.InstancedMesh(
          new THREE.ConeGeometry(Math.min(4.2, halfW * 0.58), 1.0, 18, 1, true),
          createFloodlightBeamMaterial(0.068),
          nightBeamMats.length
        );
        uBeamInst.castShadow = false;
        uBeamInst.receiveShadow = false;
        uBeamInst.userData.skipAO = true;
        nightBeamMats.forEach((m, idx) => uBeamInst.setMatrixAt(idx, m));
        uBeamInst.instanceMatrix.needsUpdate = true;
        uBeamInst.computeBoundingSphere();
        freezeStatic(uBeamInst);
        group.add(uBeamInst);
      }
    }

    // Night corner reflector beacons along outer barriers on ALL circuits so braking zones and apexes stay crisp
    if (isNight) {
      const reflMats: THREE.Matrix4[] = [];
      const reflStep = Math.max(3, Math.round(samples / 110));
      for (let i = 0; i < samples; i += reflStep) {
        const tCur = i / samples;
        if (themeId === 'monaco' && tCur >= 0.505 && tCur <= 0.59) continue;
        if (curvVecs[i].length() <= 0.13) continue;
        const pt = samplePoints[i];
        const tan = sampleTangents[i];
        const right = sampleBinormals[i];
        const norm = sampleNormals[i];
        const outer: -1 | 1 = curvVecs[i].dot(right) > 0 ? -1 : 1;
        const rOuter = outer < 0 ? sampleRunoffLeft[i] : sampleRunoffRight[i];
        if (outer === -1 && tCur >= pitConfig.entryOpenStart && tCur <= pitConfig.exitOpenEnd) {
          continue;
        }
        const dist = halfW + curbW + rOuter + 0.08;
        dummy.position
          .copy(pt)
          .addScaledVector(right, outer * dist)
          .addScaledVector(norm, 1.05);
        dummy.rotation.set(0, Math.atan2(tan.x, tan.z), 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        reflMats.push(dummy.matrix.clone());
      }
      if (reflMats.length > 0) {
        const reflInst = new THREE.InstancedMesh(
          new THREE.BoxGeometry(0.18, 0.24, 0.85),
          new THREE.MeshBasicMaterial({ color: '#fde047' }),
          reflMats.length
        );
        reflInst.castShadow = false;
        reflInst.receiveShadow = false;
        reflInst.userData.skipAO = true;
        reflMats.forEach((m, idx) => reflInst.setMatrixAt(idx, m));
        reflInst.instanceMatrix.needsUpdate = true;
        reflInst.computeBoundingSphere();
        freezeStatic(reflInst);
        group.add(reflInst);
      }
    }

    if (adSpecs.length > 0) {
      const atlasBuild = buildSponsorAtlasTexture(
        themeId,
        theme.country,
        isHistoricEra,
        parsedEraYear,
        gd.propTexSize,
        gd.anisotropy
      );
      anisoTextures.push(atlasBuild.texture);

      const adGeo = createRoundedSponsorBoardGeo(BASE_AD_W, BASE_AD_H, BASE_AD_D, 0.045);
      adUvSlotsArr = new Float32Array(adSpecs.length * 4);
      adUvSlotAttr = new THREE.InstancedBufferAttribute(adUvSlotsArr, 4);
      adUvSlotAttr.setUsage(THREE.DynamicDrawUsage);
      adGeo.setAttribute('aUvSlot', adUvSlotAttr);

      const isRainWeather = Boolean(puddleMat) || theme.weather === 'rain';
      const adPanelMat = new THREE.MeshStandardMaterial({
        map: atlasBuild.texture,
        emissiveMap: atlasBuild.texture,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: isNight ? (isHistoricEra ? 0.35 : 0.68) : isHistoricEra ? 0.0 : 0.08,
        roughness: isRainWeather ? 0.16 : isHistoricEra ? 0.56 : 0.34,
        metalness: isRainWeather ? 0.24 : isHistoricEra ? 0.04 : 0.12,
        envMapIntensity: isRainWeather ? 1.18 : isHistoricEra ? 0.48 : 0.72,
      });
      adPanelMat.customProgramCacheKey = () => 'track_sponsor_atlas_v1';
      adPanelMat.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', `#include <common>\nattribute vec4 aUvSlot;`)
          .replace(
            '#include <uv_vertex>',
            `#include <uv_vertex>
            #ifdef USE_MAP
              vMapUv = aUvSlot.xy + vMapUv * aUvSlot.zw;
            #endif
            #ifdef USE_EMISSIVEMAP
              vEmissiveMapUv = aUvSlot.xy + vEmissiveMapUv * aUvSlot.zw;
            #endif`
          );
      };

      const order = atlasBuild.weightedOrder;
      adSortedRecords = [...adSpecs]
        .sort((a, b) => a.tier - b.tier)
        .map((spec) => {
          const pickedAtlasSlot = order[Math.abs(spec.slotIdx) % order.length];
          const uvSlot = atlasBuild.slots[pickedAtlasSlot].uvSlot;
          return {
            matrix: spec.matrix,
            uvSlot,
            pos: spec.pos,
            tier: spec.tier,
            supportMatrices: spec.supportMatrices,
          };
        });

      const totalSupports = adSortedRecords.reduce((sum, r) => sum + r.supportMatrices.length, 0);
      adPanelInst = new THREE.InstancedMesh(adGeo, adPanelMat, adSortedRecords.length);
      adPanelInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      adPanelInst.frustumCulled = false;
      adPanelInst.castShadow = false;
      adPanelInst.count = 0;
      adPanelInst.visible = false;
      group.add(adPanelInst);

      if (totalSupports > 0) {
        const supportGeo = new THREE.BoxGeometry(0.11, 1.0, 0.11);
        adSupportInst = new THREE.InstancedMesh(supportGeo, postMat, totalSupports);
        adSupportInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        adSupportInst.frustumCulled = false;
        adSupportInst.count = 0;
        adSupportInst.visible = false;
        group.add(adSupportInst);
      }
    }
  }

  // 9. Soft Deformable Corner Water Barrels placed flush beside outer physical barrier
  const waterBarrels: WaterBarrelCollider[] = [];
  const barrelSpecs: { pos: THREE.Vector3; isBlue: boolean }[] = [];
  const barrelStep = Math.max(24, Math.round(28 * (samples / 360)));
  for (let i = 18; i < samples - 18; i += barrelStep) {
    if (barrelSpecs.length >= 20) break;
    const tCur = i / samples;
    if (curvVecs[i].length() > 0.14) {
      const pt = samplePoints[i];
      const right = sampleBinormals[i];
      const tan = sampleTangents[i];
      const outerSign = curvVecs[i].dot(right) > 0 ? -1 : 1;
      const rOuter = outerSign < 0 ? sampleRunoffLeft[i] : sampleRunoffRight[i];
      if ((outerSign === -1 && tCur >= 0.835) || rOuter < 1.5) continue;
      const barrelDist = halfW + curbW + rOuter - 0.72;
      for (let b = 0; b < 2; b++) {
        const bPos = pt
          .clone()
          .addScaledVector(tan, (b - 0.5) * 1.15)
          .addScaledVector(right, outerSign * barrelDist);
        if (checker.getMinTrackDist(bPos.x, bPos.z) < halfW + curbW + 1.0) continue;
        bPos.y = pt.y + right.y * (outerSign * barrelDist) + 0.54;
        barrelSpecs.push({ pos: bPos, isBlue: b === 0 });
      }
    }
  }
  let barrelInst: THREE.InstancedMesh | null = null;
  if (barrelSpecs.length > 0) {
    barrelInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.44, 0.48, 1.08, 12),
      new THREE.MeshStandardMaterial({ roughness: 0.38 }),
      barrelSpecs.length
    );
    barrelInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const bColBlue = new THREE.Color('#0284c7');
    const bColWhite = new THREE.Color('#f8fafc');
    barrelSpecs.forEach((spec, idx) => {
      dummy.position.copy(spec.pos);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      barrelInst!.setMatrixAt(idx, dummy.matrix);
      barrelInst!.setColorAt(idx, spec.isBlue ? bColBlue : bColWhite);
      waterBarrels.push({
        x: spec.pos.x,
        y: spec.pos.y,
        z: spec.pos.z,
        radius: 0.65,
        hit: false,
        mesh: {
          position: { x: spec.pos.x, y: spec.pos.y, z: spec.pos.z },
          rotation: { x: 0, y: 0, z: 0 },
          visible: true,
        },
      });
    });
    barrelInst.instanceMatrix.needsUpdate = true;
    if (barrelInst.instanceColor) barrelInst.instanceColor.needsUpdate = true;
    barrelInst.computeBoundingSphere();
    group.add(barrelInst);
  }

  // 10. Orbiting GP TV Broadcast Helicopter high over the circuit
  let heliGroup: THREE.Group | null = null;
  let heliMainRotor: THREE.Mesh | null = null;
  let heliTailRotor: THREE.Mesh | null = null;
  let heliStrobeMat: THREE.MeshBasicMaterial | null = null;
  const heliOrbitCenter = new THREE.Vector3();
  let heliOrbitRadiusX = 95;
  let heliOrbitRadiusZ = 75;
  let heliBaseAlt = 56;
  if (gd.enableDetailProps !== false && gd.sceneryDetail !== 'very_low') {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, maxY = -Infinity;
    for (let i = 0; i < samples; i += 6) {
      const p = samplePoints[i];
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
      if (p.y > maxY) maxY = p.y;
    }
    heliOrbitCenter.set((minX + maxX) * 0.5, 0, (minZ + maxZ) * 0.5);
    heliOrbitRadiusX = Math.max(55, (maxX - minX) * 0.34);
    heliOrbitRadiusZ = Math.max(48, (maxZ - minZ) * 0.34);
    heliBaseAlt = maxY + 54;

    heliGroup = new THREE.Group();
    const heliBodyMat = new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      roughness: 0.28,
      metalness: 0.45,
    });
    const heliAccentMat = new THREE.MeshStandardMaterial({
      color: '#dc2626',
      roughness: 0.32,
      metalness: 0.35,
    });
    const heliGlassMat = new THREE.MeshStandardMaterial({
      color: '#0f172a',
      roughness: 0.1,
      metalness: 0.85,
    });
    const fuse = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.35, 3.8), heliBodyMat);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(1.36, 1.08, 1.3), heliGlassMat);
    nose.position.set(0, -0.08, 2.15);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.32, 3.85), heliAccentMat);
    stripe.position.set(0, -0.15, 0);
    const boom = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 4.0), heliBodyMat);
    boom.position.set(0, 0.22, -3.5);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.1, 0.65), heliAccentMat);
    fin.position.set(0, 0.65, -5.25);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.55, 6), postMat);
    mast.position.set(0, 0.92, 0);

    heliMainRotor = new THREE.Mesh(
      new THREE.BoxGeometry(7.8, 0.05, 0.26),
      new THREE.MeshBasicMaterial({ color: '#1e293b' })
    );
    heliMainRotor.position.set(0, 1.22, 0);
    heliTailRotor = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 1.45, 0.16),
      new THREE.MeshBasicMaterial({ color: '#1e293b' })
    );
    heliTailRotor.position.set(0.2, 0.72, -5.35);

    heliStrobeMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });
    const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6), heliStrobeMat);
    strobe.position.set(0, 1.22, -5.25);

    heliGroup.add(fuse, nose, stripe, boom, fin, mast, heliMainRotor, heliTailRotor, strobe);
    heliGroup.position.set(heliOrbitCenter.x + heliOrbitRadiusX, heliBaseAlt, heliOrbitCenter.z);
    group.add(heliGroup);
  }

  const startMarshalRig = buildStartMarshal3D();
  let startMarshalMode: 'prep' | 'lights' | 'go' | 'checkered' | 'idle' = 'prep';
  const setStartMarshalMode = (mode: 'prep' | 'lights' | 'go' | 'checkered' | 'idle') => {
    startMarshalMode = mode;
  };

  const marshalState: { flag: RaceFlagStatus } = { flag: 'green' };
  const setMarshalFlagColor = (flag: RaceFlagStatus) => {
    marshalState.flag = flag;
    if (flag === 'green') {
      flagMat.color.set('#22c55e');
      ledPanelMat.color.set('#064e3b');
      ledPanelMat.emissive.set('#22c55e');
    } else if (flag === 'yellow' || flag === 'vsc' || flag === 'sc') {
      flagMat.color.set('#facc15');
      ledPanelMat.color.set('#713f12');
      ledPanelMat.emissive.set('#facc15');
    } else {
      flagMat.color.set('#ef4444');
      ledPanelMat.color.set('#7f1d1d');
      ledPanelMat.emissive.set('#ef4444');
    }
  };

  // Dynamic zero-GC PointLight pool for night track illumination (fixed light count prevents mid-race shader recompilation)
  const NIGHT_POOL_COUNT = 5;
  const nightPointLights: THREE.PointLight[] = [];
  const nightPoolBestIdx = new Int32Array(NIGHT_POOL_COUNT);
  const nightPoolBestDistSq = new Float64Array(NIGHT_POOL_COUNT);
  const _nightCamDir = new THREE.Vector3();
  const _nightDelta = new THREE.Vector3();
  if (isNight && nightLightAnchors.length > 0) {
    for (let i = 0; i < NIGHT_POOL_COUNT; i++) {
      const pl = new THREE.PointLight('#fff4dc', 36, 98, 1.22);
      pl.castShadow = false;
      const anchor = nightLightAnchors[i % nightLightAnchors.length];
      pl.position.copy(anchor);
      group.add(pl);
      nightPointLights.push(pl);
    }
  }

  let lastAtmoTickSec = -1;
  let prevMarshalTimeSec = -1;
  let lastAdFilterKey = '';
  const lastAdCamPos = new THREE.Vector3(Infinity, Infinity, Infinity);
  const lastLodCamPos = new THREE.Vector3(Infinity, Infinity, Infinity);
  let lastLodScaleUsed = -1;
  const cullFrustum = new THREE.Frustum();
  const projScreenMat = new THREE.Matrix4();
  const standTestSphere = new THREE.Sphere(new THREE.Vector3(), 22);

  const updateTrackAtmosphere = (
    timeSec: number,
    celebrationLevel: number,
    camera?: THREE.Camera
  ) => {
    windUniform.value = timeSec;

    if (nightPointLights.length > 0 && nightLightAnchors.length > 0) {
      const refPos = camera ? camera.position : samplePoints[0];
      if (camera) {
        camera.getWorldDirection(_nightCamDir);
      } else {
        _nightCamDir.set(0, 0, 1);
      }
      for (let slot = 0; slot < NIGHT_POOL_COUNT; slot++) {
        nightPoolBestIdx[slot] = -1;
        nightPoolBestDistSq[slot] = Infinity;
      }
      for (let a = 0; a < nightLightAnchors.length; a++) {
        const anc = nightLightAnchors[a];
        _nightDelta.subVectors(anc, refPos);
        const rawDistSq = _nightDelta.lengthSq();
        // Slightly prioritize floodlights ahead of the camera so braking zones stay brilliantly lit
        const forwardProj = Math.max(0, _nightDelta.dot(_nightCamDir));
        const score = rawDistSq - forwardProj * 26;
        if (score >= nightPoolBestDistSq[NIGHT_POOL_COUNT - 1]) continue;
        let insertAt = NIGHT_POOL_COUNT - 1;
        while (insertAt > 0 && score < nightPoolBestDistSq[insertAt - 1]) {
          nightPoolBestDistSq[insertAt] = nightPoolBestDistSq[insertAt - 1];
          nightPoolBestIdx[insertAt] = nightPoolBestIdx[insertAt - 1];
          insertAt--;
        }
        nightPoolBestDistSq[insertAt] = score;
        nightPoolBestIdx[insertAt] = a;
      }
      for (let slot = 0; slot < nightPointLights.length; slot++) {
        const idx = nightPoolBestIdx[slot];
        if (idx >= 0) {
          nightPointLights[slot].position.copy(nightLightAnchors[idx]);
        }
      }
    }

    if (hasAnimatedWater) {
      waterNormalTex.offset.set(timeSec * 0.014, timeSec * 0.009);
    }

    // Dynamic trackside LEDs: start gantry strips, pit lane beacons, wet puddle shimmer, FIA flag boards
    if (gantryLedMats && gantryLedMats.length > 0) {
      for (let g = 0; g < gantryLedMats.length; g++) {
        gantryLedMats[g].emissiveIntensity =
          (isNight ? 1.1 : 0.72) + Math.sin(timeSec * 2.6 + g * 1.1) * 0.3;
      }
    }
    if (pitBeaconMats && pitBeaconMats.length > 0) {
      const pulse = 0.6 + 0.4 * Math.sin(timeSec * 4.8);
      for (let b = 0; b < pitBeaconMats.length; b++) {
        const s = 0.72 + 0.28 * Math.sin(timeSec * 4.8 + b * 1.4);
        pitBeaconMats[b].color.setRGB(
          0.35 + 0.65 * s * pulse,
          0.45 + 0.55 * s,
          0.3 + 0.7 * (1 - s * 0.3)
        );
      }
    }
    if (puddleMat) {
      puddleMat.envMapIntensity = 0.72 + Math.sin(timeSec * 2.2) * 0.14;
      puddleMat.opacity = 0.5 + Math.sin(timeSec * 1.6) * 0.04;
    }

    // FIA LED Marshal Panel dynamic pulse (double-strobe on Yellow/VSC/SC, steady glow on Green)
    if (marshalState.flag === 'yellow' || marshalState.flag === 'vsc' || marshalState.flag === 'sc') {
      const flash = Math.sin(timeSec * 10.5) > -0.15 ? 1.0 : 0.18;
      ledPanelMat.emissiveIntensity = (isNight ? 2.4 : 1.9) * flash;
    } else {
      ledPanelMat.emissiveIntensity = (isNight ? 1.55 : 0.95) + Math.sin(timeSec * 2.4) * 0.2;
    }

    // Wind-driven trackside windsock flutter
    for (let w = 0; w < windSockMeshes.length; w++) {
      const ws = windSockMeshes[w];
      ws.mesh.rotation.y = ws.baseYaw + Math.sin(timeSec * 1.9 + ws.phase) * 0.22;
      ws.mesh.rotation.x = Math.sin(timeSec * 5.2 + ws.phase) * 0.09;
    }

    // Orbiting TV Broadcast Helicopter (zero-GC)
    if (heliGroup) {
      const angle = timeSec * 0.085;
      const hx = heliOrbitCenter.x + Math.sin(angle) * heliOrbitRadiusX;
      const hz = heliOrbitCenter.z + Math.sin(angle * 2) * heliOrbitRadiusZ * 0.68;
      const hy = heliBaseAlt + Math.sin(timeSec * 0.45) * 4.5;
      const vx = Math.cos(angle) * heliOrbitRadiusX * 0.085;
      const vz = Math.cos(angle * 2) * 2 * heliOrbitRadiusZ * 0.68 * 0.085;
      heliGroup.position.set(hx, hy, hz);
      heliGroup.rotation.set(0.14, Math.atan2(vx, vz), Math.sin(angle * 2) * 0.18);
      if (heliMainRotor) heliMainRotor.rotation.y = timeSec * 26;
      if (heliTailRotor) heliTailRotor.rotation.x = timeSec * 36;
      if (heliStrobeMat) {
        const blink = Math.sin(timeSec * 9.0) > 0.72;
        heliStrobeMat.color.setHex(blink ? 0xffffff : 0xef4444);
      }
    }

    const marshalDt =
      prevMarshalTimeSec < 0
        ? 0.016
        : THREE.MathUtils.clamp(timeSec - prevMarshalTimeSec, 0.001, 0.08);
    prevMarshalTimeSec = timeSec;

    const lodCamMoved =
      camera &&
      (lastLodCamPos.x === Infinity ||
        lastLodScaleUsed !== currentLodScale ||
        camera.position.distanceToSquared(lastLodCamPos) > 2.25);

    // Distance LOD toggling for fine roadside details (shrubs, grass tufts, barrier H-posts)
    if (lodCamMoved && camera && fineDetailChunks.length > 0) {
      const camPos = camera.position;
      for (let c = 0; c < fineDetailChunks.length; c++) {
        const chunk = fineDetailChunks[c];
        if (PERF_FLAGS.noTrees && chunk.obj.userData?.perfCategory === 'trees') {
          chunk.obj.visible = false;
          continue;
        }
        const maxD = chunk.maxDist * currentLodScale;
        chunk.obj.visible = camPos.distanceToSquared(chunk.center) <= maxD * maxD;
      }
    }

    // 250m Camera Distance Culling & Quality Density LOD for Single-Atlas Sponsor Boards
    if (adPanelInst && adUvSlotAttr && adUvSlotsArr && adSortedRecords.length > 0) {
      const maxTier =
        adLevelState === 'off'
          ? -1
          : adMobilePitOnlyState
          ? 0
          : adDensityState <= 0.35
          ? 1
          : adDensityState <= 0.68
          ? 2
          : 3;
      const filterKey = `${adLevelState}_${maxTier}_${camera ? 1 : 0}`;
      const camMoved =
        camera &&
        (lastAdCamPos.x === Infinity || camera.position.distanceToSquared(lastAdCamPos) > 4.0);
      if (filterKey !== lastAdFilterKey || camMoved) {
        lastAdFilterKey = filterKey;
        if (camera) lastAdCamPos.copy(camera.position);

        if (maxTier < 0) {
          adPanelInst.count = 0;
          adPanelInst.visible = false;
          if (adSupportInst) {
            adSupportInst.count = 0;
            adSupportInst.visible = false;
          }
        } else {
          const maxDistSq = 250 * 250;
          let visPanels = 0;
          let visSupports = 0;
          for (let i = 0; i < adSortedRecords.length; i++) {
            const rec = adSortedRecords[i];
            if (rec.tier > maxTier) break;
            if (camera && camera.position.distanceToSquared(rec.pos) > maxDistSq) continue;
            adPanelInst.setMatrixAt(visPanels, rec.matrix);
            const baseUv = visPanels * 4;
            adUvSlotsArr[baseUv] = rec.uvSlot[0];
            adUvSlotsArr[baseUv + 1] = rec.uvSlot[1];
            adUvSlotsArr[baseUv + 2] = rec.uvSlot[2];
            adUvSlotsArr[baseUv + 3] = rec.uvSlot[3];
            visPanels++;
            if (adSupportInst) {
              for (let s = 0; s < rec.supportMatrices.length; s++) {
                adSupportInst.setMatrixAt(visSupports++, rec.supportMatrices[s]);
              }
            }
          }
          adPanelInst.count = visPanels;
          adPanelInst.visible = visPanels > 0;
          adPanelInst.instanceMatrix.needsUpdate = true;
          adUvSlotAttr.needsUpdate = true;
          if (adSupportInst) {
            adSupportInst.count = visSupports;
            adSupportInst.visible = visSupports > 0;
            adSupportInst.instanceMatrix.needsUpdate = true;
          }
        }
      }
    }

    // 3-Tier Distance LOD switching for instanced trees & palms (High near track, Medium mid-range, Low far)
    if (lodCamMoved && camera) {
      if (vegetationLodChunks.length > 0) {
        if (PERF_FLAGS.noTrees) {
          for (let c = 0; c < vegetationLodChunks.length; c++) {
            const chunk = vegetationLodChunks[c];
            for (let i = 0; i < chunk.highObjs.length; i++) chunk.highObjs[i].visible = false;
            for (let i = 0; i < chunk.medObjs.length; i++) chunk.medObjs[i].visible = false;
            for (let i = 0; i < chunk.lowObjs.length; i++) chunk.lowObjs[i].visible = false;
          }
        } else {
          const camPos = camera.position;
          for (let c = 0; c < vegetationLodChunks.length; c++) {
            const chunk = vegetationLodChunks[c];
            const maxR = chunk.maxDist * currentLodScale + chunk.radius;
            const dSq = camPos.distanceToSquared(chunk.center);
            if (dSq > maxR * maxR) {
              for (let i = 0; i < chunk.highObjs.length; i++) chunk.highObjs[i].visible = false;
              for (let i = 0; i < chunk.medObjs.length; i++) chunk.medObjs[i].visible = false;
              for (let i = 0; i < chunk.lowObjs.length; i++) chunk.lowObjs[i].visible = false;
            } else if (chunk.highObjs === chunk.lowObjs) {
              for (let i = 0; i < chunk.lowObjs.length; i++) chunk.lowObjs[i].visible = true;
            } else {
              const highR = chunk.highDist * currentLodScale + chunk.radius;
              const medR = chunk.medDist * currentLodScale + chunk.radius;
              const showHigh = dSq <= highR * highR;
              const showMed = !showHigh && dSq <= medR * medR;
              const showLow = !showHigh && !showMed;
              for (let i = 0; i < chunk.highObjs.length; i++) chunk.highObjs[i].visible = showHigh;
              for (let i = 0; i < chunk.medObjs.length; i++) chunk.medObjs[i].visible = showMed;
              for (let i = 0; i < chunk.lowObjs.length; i++) chunk.lowObjs[i].visible = showLow;
            }
          }
        }
      }
      lastLodCamPos.copy(camera.position);
      lastLodScaleUsed = currentLodScale;
    }

    // Update crowd bounce at ~30Hz with camera frustum & distance culling to eliminate off-screen CPU uploads
    const isFirstTick = lastAtmoTickSec < 0;
    const canAnimateCrowd = !PERF_FLAGS.noCrowd && gd.animateCrowd !== false;
    const shouldUpdateCrowd =
      !PERF_FLAGS.noCrowd &&
      (isFirstTick ||
        (canAnimateCrowd && (timeSec < lastAtmoTickSec || timeSec - lastAtmoTickSec >= 0.032)));
    if (shouldUpdateCrowd && crowdBasePositions.length > 0) {
      lastAtmoTickSec = timeSec;
      const bounceAmp = 0.08 + celebrationLevel * 0.42;
      const bounceSpeed = 4.5 + celebrationLevel * 7.5;

      let useFrustum = false;
      if (camera && !isFirstTick && celebrationLevel < 0.45) {
        camera.updateMatrixWorld();
        projScreenMat.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
        cullFrustum.setFromProjectionMatrix(projScreenMat);
        useFrustum = true;
      }
      const maxCrowdDistSq = Math.pow(240 * currentLodScale, 2);
      let anyUpdated = false;

      for (let s = 0; s < crowdStandRanges.length; s++) {
        const range = crowdStandRanges[s];
        if (useFrustum && camera) {
          if (camera.position.distanceToSquared(range.center) > maxCrowdDistSq) continue;
          standTestSphere.center.copy(range.center);
          if (!cullFrustum.intersectsSphere(standTestSphere)) continue;
        }
        anyUpdated = true;
        const end = range.start + range.count;
        for (let i = range.start; i < end; i++) {
          const base = crowdBasePositions[i];
          const jump = Math.max(0, Math.sin(timeSec * bounceSpeed + i * 0.7)) * bounceAmp;
          const v = crowdVariantIdx[i];
          const slot = crowdVariantSlot[i];
          dummy.position.set(base.x, base.y + jump, base.z);
          dummy.rotation.set(0, crowdBaseRots[i], 0);
          dummy.scale.setScalar(crowdBaseScales[i]);
          dummy.updateMatrix();
          crowdBodyInsts[v].setMatrixAt(slot, dummy.matrix);
          crowdHeadInsts[v].setMatrixAt(slot, dummy.matrix);
        }
      }
      if (anyUpdated) {
        for (let v = 0; v < crowdBodyInsts.length; v++) {
          crowdBodyInsts[v].instanceMatrix.needsUpdate = true;
          crowdHeadInsts[v].instanceMatrix.needsUpdate = true;
        }
      }
    }

    // Grandstand flags animate in GPU vertex shader; only update sparse marshal flags on CPU
    const flagWaveSpeed = marshalState.flag === 'green' ? 6 : 11;
    const flagAmp = marshalState.flag === 'green' ? 0.25 : 0.42;
    for (let idx = 0; idx < marshalFlags.length; idx++) {
      marshalFlags[idx].rotation.z = Math.sin(timeSec * flagWaveSpeed + idx) * flagAmp;
    }

    // Animate any hit deformable water barrels (skip GPU upload completely until hit)
    if (barrelInst && waterBarrels.length > 0) {
      let barrelMoved = false;
      const damp = Math.exp(-3.8 * marshalDt);
      const rotScale = marshalDt * 60;
      for (let i = 0; i < waterBarrels.length; i++) {
        const wb = waterBarrels[i];
        if (wb.hit && wb.hitVelocity) {
          wb.mesh.position.x += wb.hitVelocity.x * marshalDt;
          wb.mesh.position.y = Math.max(
            wb.y - 0.18,
            wb.mesh.position.y + wb.hitVelocity.y * marshalDt
          );
          wb.mesh.position.z += wb.hitVelocity.z * marshalDt;
          wb.hitVelocity.y -= 14 * marshalDt;
          wb.hitVelocity.x *= damp;
          wb.hitVelocity.z *= damp;
          wb.mesh.rotation.x += 0.14 * rotScale;
          wb.mesh.rotation.z += 0.11 * rotScale;
          dummy.position.set(wb.mesh.position.x, wb.mesh.position.y, wb.mesh.position.z);
          dummy.rotation.set(wb.mesh.rotation.x, wb.mesh.rotation.y, wb.mesh.rotation.z);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          barrelInst.setMatrixAt(i, dummy.matrix);
          barrelMoved = true;
        }
      }
      if (barrelMoved) {
        barrelInst.instanceMatrix.needsUpdate = true;
      }
    }

    // Animate circuit-specific dynamic landmarks (Suzuka Ferris Wheel, Silverstone Wind Turbines)
    updateAnimatedLandmarks?.(timeSec);

    // Animate Trackside Race Starter Marshal
    animateStartMarshal(startMarshalRig, startMarshalMode, timeSec, marshalDt);
  };

  const applyLiveGraphicsProfile: SceneryBuildResult['applyLiveGraphicsProfile'] = (profile) => {
    currentLodScale = profile.lodDistanceScale;
    lastLodScaleUsed = -1;
    if (profile.advertisingLevel !== undefined) adLevelState = profile.advertisingLevel;
    if (profile.advertisingDensityRatio !== undefined) adDensityState = profile.advertisingDensityRatio;
    if (profile.advertisingMobilePitOnly !== undefined) adMobilePitOnlyState = profile.advertisingMobilePitOnly;
    lastAdFilterKey = '';
    for (let i = 0; i < legacyAdMeshes.length; i++) {
      legacyAdMeshes[i].visible = adLevelState !== 'off';
    }
    for (let i = 0; i < treeShadowMeshes.length; i++) {
      treeShadowMeshes[i].castShadow = profile.enableTreeShadows;
    }
  };

  updateTrackAtmosphere(0, 0, undefined);

  return {
    pitCrewRig,
    startMarshalRig,
    grandstandPositions,
    waterBarrels,
    buildingColliders,
    anisoTextures,
    normalMatList,
    setMarshalFlagColor,
    setStartMarshalMode,
    updateTrackAtmosphere,
    applyLiveGraphicsProfile,
  };
}
