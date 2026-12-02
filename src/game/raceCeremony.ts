import * as THREE from 'three';
import {
  CarState,
  GraphicsQuality,
  PodiumCeremonyPhase,
  RaceWeatherForecast,
} from '../types/game';
import {
  AI_RIVALS,
  CHARACTERS,
  PitCrewRig,
  WalkableCharacterRig,
  animateHumanExpression,
  animatePitCrewRig,
  buildDetailedHelmetAssembly,
  buildPitCrewRig,
  buildRealisticHumanHead,
  buildSculptedHandLodParts,
  buildWalkingCharacter3D,
  getPitCornerProgress,
  getSculptedCharacterGeoPack,
  resolveCharacterDef,
  setCarWheelCompoundVisual,
  updateCarVisuals,
} from './carBuilder';
import { countObjectsTriangles, registerCharacterLod, unregisterCharacterLod } from './characterLod';
import {
  TeamLiveryDef,
  getCachedTeamCrewUniformTexture,
  resolveTeamLivery,
} from './teamLiveries';

function resolveCarTeamLivery(physics: PhysicsEngine, car: CarState): TeamLiveryDef {
  const charDef =
    (car.isPlayer && physics.customPlayerCharDef) ||
    (!car.isPlayer ? physics.customRivals?.find((c) => c.id === car.characterId) : undefined) ||
    resolveCharacterDef(car.characterId) ||
    physics.customRivals?.find((c) => c.id === car.characterId) ||
    AI_RIVALS.find((c) => c.id === car.characterId) ||
    CHARACTERS[0];
  return resolveTeamLivery(charDef, car.isPlayer ? physics.customization : undefined);
}
import {
  PIT_CORRIDOR_T,
  TrackData,
  getPitCorridorConfig,
  samplePitSurfaceY,
  sampleTrackFrame,
  sampleTrackFrameInto,
} from './trackBuilder';
import { PHYSICS_TUNING, PhysicsEngine } from './physicsEngine';
import {
  CharacterAnimState,
  CharacterModelRole,
  animateGlbPilotRig,
  createCrewGlbPersonRig,
  getCachedCharacterGlb,
  getCharacterGlbLoadFailureReason,
  logPilotFallback,
  shouldUseGlbForCharacter,
} from './pilotGlbLoader';

export const RACE_START_CONFIG = {
  testDurationSec: 60,
  pitSpeedLimitKmh: 80,
  pitSpeedLimitWorld: PHYSICS_TUNING.maxSpeed.pitSpeedLimit, // 14.92 = 80 km/h on HUD
  garagePrepSec: 2.6,
  gridFadeDurationMs: 650,
} as const;

export type PitGarageTestPhase = 'garage_prep' | 'pit_exit' | 'free_test';

export type PreRaceStagePhase =
  | 'weather_track'
  | 'paddock_prep'
  | 'cockpit_grid'
  | 'strategy_ready';

export type PodiumCameraMode = 'director' | 'p1_hero' | 'wide_press' | 'parc_ferme';

interface TrackedMechanic {
  root: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  head: THREE.Group;
  torso: THREE.Group;
  basePos: THREE.Vector3;
  baseRotY: number;
  clearPos: THREE.Vector3;
  role: 'tire_fl' | 'tire_fr' | 'front_wing' | 'engineer' | 'marshal';
  phaseOffset: number;
}

function createSoftShadowTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(2, 6, 23, 0.58)');
  grad.addColorStop(0.55, 'rgba(2, 6, 23, 0.24)');
  grad.addColorStop(1, 'rgba(2, 6, 23, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGridPlacardTexture(slotNum: number, carNumber: string, teamColor: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#080c15';
  ctx.fillRect(0, 0, 256, 160);
  ctx.fillStyle = teamColor || '#f59e0b';
  ctx.fillRect(0, 0, 256, 22);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 152);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 58px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`P${slotNum}`, 128, 86);
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 28px monospace';
  ctx.fillText(`CAR #${carNumber}`, 128, 134);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPodiumBackdropTexture(
  trackName: string,
  topNames: string[],
  weatherLabel: string,
  teamColors: string[] = []
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 320;
  const ctx = c.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 0, 320);
  bg.addColorStop(0, '#050811');
  bg.addColorStop(0.5, '#0b1324');
  bg.addColorStop(1, '#060a13');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 320);

  // Diagonal Monoposto-style F1 telemetry chevron lines in background
  ctx.save();
  ctx.strokeStyle = 'rgba(239, 68, 68, 0.16)';
  ctx.lineWidth = 12;
  for (let x = -200; x < 1200; x += 84) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 150, 320);
    ctx.stroke();
  }
  ctx.restore();

  // Top & bottom checkered racing strips
  for (let i = 0; i < 32; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#f8fafc' : '#111827';
    ctx.fillRect(i * 32, 0, 32, 14);
    ctx.fillRect(i * 32, 306, 32, 14);
  }

  // Red & Gold Championship Header Bar
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(18, 22, 988, 36);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 21px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`FORMULA GRAND PRIX · OFFICIAL PODIUM · ${weatherLabel.toUpperCase()}`, 512, 47);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 50px sans-serif';
  ctx.fillText(trackName.toUpperCase(), 512, 114);

  // Outer championship gold border
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 22, 988, 276);

  // Winner highlights row (P2 left, P1 center, P3 right)
  const labels = ['2ND', '1ST CHAMPION', '3RD'];
  const orderIdx = [1, 0, 2];
  const xs = [196, 512, 828];
  orderIdx.forEach((rankIdx, col) => {
    const x = xs[col];
    const name = topNames[rankIdx] || `Driver P${rankIdx + 1}`;
    const tColor = teamColors[rankIdx] || (rankIdx === 0 ? '#facc15' : '#38bdf8');
    const cardW = rankIdx === 0 ? 316 : 270;
    const cardH = rankIdx === 0 ? 132 : 118;
    const cardY = rankIdx === 0 ? 148 : 158;

    ctx.fillStyle = rankIdx === 0 ? 'rgba(250, 204, 21, 0.16)' : 'rgba(15, 23, 42, 0.92)';
    ctx.fillRect(x - cardW * 0.5, cardY, cardW, cardH);

    // Team color top stripe
    ctx.fillStyle = tColor;
    ctx.fillRect(x - cardW * 0.5, cardY, cardW, 10);

    ctx.strokeStyle = rankIdx === 0 ? '#facc15' : rankIdx === 1 ? '#e2e8f0' : '#d97706';
    ctx.lineWidth = rankIdx === 0 ? 4 : 3;
    ctx.strokeRect(x - cardW * 0.5, cardY, cardW, cardH);

    ctx.fillStyle = rankIdx === 0 ? '#fde047' : rankIdx === 1 ? '#e2e8f0' : '#fdba74';
    ctx.font = '900 20px monospace';
    ctx.fillText(labels[col], x, cardY + 42);

    ctx.fillStyle = '#ffffff';
    ctx.font = rankIdx === 0 ? '900 28px sans-serif' : 'bold 23px sans-serif';
    ctx.fillText(name.slice(0, 16).toUpperCase(), x, cardY + 92);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createMonopostoFasciaTexture(trackName: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 0, 1024, 128);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, 1024, 14);
  ctx.fillRect(0, 114, 1024, 14);
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#f8fafc' : '#1e293b';
    ctx.fillRect(18 + i * 14, 24, 14, 80);
    ctx.fillRect(838 + i * 14, 24, 14, 80);
  }
  ctx.fillStyle = '#fbbf24';
  ctx.font = '900 38px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${trackName.toUpperCase()} · GRAND PRIX PODIUM`, 512, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createPlinthNumberTex(
  numText: string,
  accent: string,
  driverName?: string,
  carNumber?: string
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#080e1a';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 256, 18);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 240, 240);
  ctx.fillStyle = accent;
  ctx.font = '900 124px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(numText, 128, 108);
  if (driverName) {
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(driverName.slice(0, 12).toUpperCase(), 128, 198);
  }
  if (carNumber) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(`#${carNumber}`, 128, 228);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createDriverFlagTexture(
  flagColors: [string, string, string],
  countryCode: string
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d')!;

  if (countryCode === 'BRA') {
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(0, 0, 256, 160);
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(128, 16);
    ctx.lineTo(234, 80);
    ctx.lineTo(128, 144);
    ctx.lineTo(22, 80);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1e3a8a';
    ctx.beginPath();
    ctx.arc(128, 80, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(128, 92, 34, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  } else if (countryCode === 'JPN') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 256, 160);
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(128, 80, 42, 0, Math.PI * 2);
    ctx.fill();
  } else if (countryCode === 'FIN') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 256, 160);
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(0, 62, 256, 36);
    ctx.fillRect(74, 0, 36, 160);
  } else if (countryCode === 'GBR') {
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(0, 0, 256, 160);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 26;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(256, 160);
    ctx.moveTo(256, 0);
    ctx.lineTo(0, 160);
    ctx.stroke();
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(256, 160);
    ctx.moveTo(256, 0);
    ctx.lineTo(0, 160);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 58, 256, 44);
    ctx.fillRect(106, 0, 44, 160);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, 67, 256, 26);
    ctx.fillRect(115, 0, 26, 160);
  } else {
    const isVertical = countryCode === 'ITA' || countryCode === 'FRA';
    if (isVertical) {
      ctx.fillStyle = flagColors[0];
      ctx.fillRect(0, 0, 86, 160);
      ctx.fillStyle = flagColors[1];
      ctx.fillRect(85, 0, 86, 160);
      ctx.fillStyle = flagColors[2];
      ctx.fillRect(170, 0, 86, 160);
    } else {
      ctx.fillStyle = flagColors[0];
      ctx.fillRect(0, 0, 256, 54);
      ctx.fillStyle = flagColors[1];
      ctx.fillRect(0, 53, 256, 54);
      ctx.fillStyle = flagColors[2];
      ctx.fillRect(0, 106, 256, 54);
    }
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 156);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createParcFermeBoardTex(rankNum: string, accent: string, carNumber: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, 256, 192);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 256, 22);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 184);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 108px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(rankNum, 128, 96);
  ctx.fillStyle = accent;
  ctx.font = 'bold 24px monospace';
  ctx.fillText(`PARC FERMÉ · #${carNumber}`, 128, 166);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function resolveDriverFlagInfo(
  car: CarState,
  customDriverFlag?: [string, string, string],
  customCountryCode?: string,
  suitColor = '#0284c7',
  secondaryColor = '#facc15'
): { flagColors: [string, string, string]; code: string } {
  if (customDriverFlag) {
    return {
      flagColors: customDriverFlag,
      code: customCountryCode || 'BRA',
    };
  }
  const key = `${car.characterId} ${car.name}`.toLowerCase();
  if (
    /senna|brasil|raianderson|vinicius|felipe|landim|mota|ribeiro|barrichello|massa|piquet|fittipaldi/.test(key)
  ) {
    return { flagColors: ['#16a34a', '#facc15', '#1e3a8a'], code: 'BRA' };
  }
  if (/hamilton|norris|russell|mansell|silver/.test(key)) {
    return { flagColors: ['#1e3a8a', '#ffffff', '#dc2626'], code: 'GBR' };
  }
  if (/leclerc/.test(key)) {
    return { flagColors: ['#dc2626', '#ffffff', '#dc2626'], code: 'MON' };
  }
  if (/verstappen/.test(key)) {
    return { flagColors: ['#dc2626', '#ffffff', '#1d4ed8'], code: 'NED' };
  }
  if (/raikkonen|räikkönen|bottas|hakkinen/.test(key)) {
    return { flagColors: ['#ffffff', '#1d4ed8', '#ffffff'], code: 'FIN' };
  }
  if (/schumacher|vettel/.test(key)) {
    return { flagColors: ['#0f172a', '#dc2626', '#facc15'], code: 'GER' };
  }
  if (/alonso|sainz/.test(key)) {
    return { flagColors: ['#dc2626', '#facc15', '#dc2626'], code: 'ESP' };
  }
  if (/prost/.test(key)) {
    return { flagColors: ['#1d4ed8', '#ffffff', '#dc2626'], code: 'FRA' };
  }
  if (/rosso|antonelli/.test(key)) {
    return { flagColors: ['#16a34a', '#ffffff', '#dc2626'], code: 'ITA' };
  }
  if (/tsunoda/.test(key)) {
    return { flagColors: ['#ffffff', '#dc2626', '#ffffff'], code: 'JPN' };
  }
  return { flagColors: [suitColor, secondaryColor, '#f8fafc'], code: 'GP' };
}

function buildRiggedCrewPerson(opts: {
  suitColor: string;
  accentColor: string;
  skinTone: string;
  hairColor: string;
  hairStyle?: 'short' | 'buzz' | 'curly' | 'swept' | 'long';
  faceShape?: 'oval' | 'angular' | 'broad';
  bodyType?: 'lean' | 'athletic' | 'stocky';
  heightScale?: number;
  outfitStyle?: 'racing_suit' | 'pit_vest' | 'team_jacket' | 'press_vest';
  pantsColor?: string;
  gloveColor?: string;
  hasHeadset?: boolean;
  hasHelmet?: boolean;
  hasCap?: boolean;
  helmetColor?: string;
  propType?: 'wheel_gun' | 'wrench' | 'tablet' | 'placard' | 'camera' | 'none';
  placardTex?: THREE.Texture;
  characterRole?: CharacterModelRole;
  animState?: CharacterAnimState;
  randomInitialYaw?: boolean;
  isBackgroundStatic?: boolean;
  isHeroPilot?: boolean;
  seed?: number;
  teamLivery?: TeamLiveryDef;
}): {
  root: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  head: THREE.Group;
  torso: THREE.Group;
  legL?: THREE.Group;
  legR?: THREE.Group;
} {
  const bodyType = opts.bodyType || 'athletic';
  const bodyScaleX = bodyType === 'stocky' ? 1.16 : bodyType === 'lean' ? 0.91 : 1.03;
  const bodyScaleZ = bodyType === 'stocky' ? 1.14 : bodyType === 'lean' ? 0.93 : 1.02;
  const outfit = opts.outfitStyle || (opts.hasHelmet ? 'racing_suit' : 'team_jacket');
  const resolvedRole: CharacterModelRole =
    opts.characterRole ??
    (outfit === 'pit_vest'
      ? 'mechanic'
      : outfit === 'press_vest'
      ? 'photographer'
      : outfit === 'team_jacket'
      ? 'engineer'
      : 'driver');

  const attachCrewProp = (targetArmL: THREE.Group, targetArmR: THREE.Group) => {
    const hostL = (targetArmL.userData?.elbowPivot as THREE.Group | undefined) || targetArmL;
    const hostR = (targetArmR.userData?.elbowPivot as THREE.Group | undefined) || targetArmR;
    const gL =
      hostL !== targetArmL
        ? (targetArmL.userData?.gloveCenterLocal as THREE.Vector3 | undefined)
        : undefined;
    const gR =
      hostR !== targetArmR
        ? (targetArmR.userData?.gloveCenterLocal as THREE.Vector3 | undefined)
        : undefined;

    if (opts.propType === 'wheel_gun') {
      const gun = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.1, 0.34),
        new THREE.MeshStandardMaterial({ color: '#e11d48', metalness: 0.45, roughness: 0.35 })
      );
      if (hostR !== targetArmR) {
        gun.position.set(gR?.x ?? 0.01, (gR?.y ?? -0.24) + 0.02, (gR?.z ?? 0.02) + 0.15);
      } else {
        gun.position.set(0.02, -0.48, 0.2);
      }
      hostR.add(gun);
    } else if (opts.propType === 'wrench') {
      const tool = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, 0.36, 8),
        new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.78, roughness: 0.25 })
      );
      tool.rotation.x = Math.PI / 2;
      if (hostR !== targetArmR) {
        tool.position.set(gR?.x ?? 0.01, (gR?.y ?? -0.24) + 0.02, (gR?.z ?? 0.02) + 0.14);
      } else {
        tool.position.set(0.02, -0.48, 0.18);
      }
      hostR.add(tool);
    } else if (opts.propType === 'tablet') {
      const tab = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.02, 0.2),
        new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.4 })
      );
      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.24, 0.16),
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
      if (hostL !== targetArmL) {
        tab.position.set((gL?.x ?? -0.01) + 0.03, (gL?.y ?? -0.24) + 0.03, (gL?.z ?? 0.02) + 0.12);
      } else {
        tab.position.set(0.04, -0.46, 0.16);
      }
      tab.rotation.x = -0.35;
      hostL.add(tab);
    } else if (opts.propType === 'placard' && opts.placardTex) {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.02, 1.45, 8),
        new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.6, roughness: 0.35 })
      );
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(0.76, 0.48, 0.04),
        new THREE.MeshStandardMaterial({ map: opts.placardTex, roughness: 0.38 })
      );
      if (hostR !== targetArmR) {
        pole.position.set(gR?.x ?? 0.02, (gR?.y ?? -0.24) + 0.56, (gR?.z ?? 0.02) + 0.10);
        board.position.set(gR?.x ?? 0.02, (gR?.y ?? -0.24) + 1.33, (gR?.z ?? 0.02) + 0.10);
      } else {
        pole.position.set(0.04, 0.08, 0.14);
        board.position.set(0.04, 0.85, 0.14);
      }
      hostR.add(pole, board);
    } else if (opts.propType === 'camera') {
      const camX = 0.0;
      const camY = hostR !== targetArmR ? (gR?.y ?? -0.24) + 0.02 : -0.42;
      const camZ = hostR !== targetArmR ? (gR?.z ?? 0.02) + 0.14 : 0.2;
      const camBody = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.12, 0.12),
        new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.4, metalness: 0.35 })
      );
      camBody.position.set(camX, camY, camZ);
      const lens = new THREE.Mesh(
        new THREE.CylinderGeometry(0.048, 0.054, 0.24, 14),
        new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.28, metalness: 0.55 })
      );
      lens.rotation.x = Math.PI / 2;
      lens.position.set(camX, camY, camZ + 0.14);
      const glass = new THREE.Mesh(
        new THREE.CircleGeometry(0.042, 14),
        new THREE.MeshStandardMaterial({ color: '#38bdf8', metalness: 0.9, roughness: 0.08 })
      );
      glass.position.set(camX, camY, camZ + 0.262);
      const flash = new THREE.Mesh(
        new THREE.BoxGeometry(0.09, 0.06, 0.04),
        new THREE.MeshStandardMaterial({
          color: '#94a3b8',
          emissive: '#ffffff',
          emissiveIntensity: 0.0,
          roughness: 0.22,
        })
      );
      flash.name = 'camera_flash_lens';
      flash.position.set(camX, camY + 0.09, camZ + 0.02);
      hostR.add(camBody, lens, glass, flash);
    }
  };

  const crewGlbAllowed = shouldUseGlbForCharacter({
    characterRole: resolvedRole,
    isHeroPilot: false,
    isBackgroundStatic: true,
  });

  if (!crewGlbAllowed.allowed) {
    logPilotFallback(
      `buildRiggedCrewPerson(${resolvedRole})`,
      crewGlbAllowed.reason || 'desativado pelo perfil móvel'
    );
  } else if (!getCachedCharacterGlb(resolvedRole)) {
    logPilotFallback(
      `buildRiggedCrewPerson(${resolvedRole})`,
      getCharacterGlbLoadFailureReason(resolvedRole)
    );
  } else {
    const glbRole =
      outfit === 'pit_vest'
        ? 'mechanic_pit_vest'
        : outfit === 'press_vest'
        ? 'press_vest'
        : outfit === 'team_jacket'
        ? 'team_jacket'
        : 'driver';
    const glbCrew = createCrewGlbPersonRig({
      role: glbRole,
      characterRole: resolvedRole,
      animState: opts.animState,
      randomInitialYaw: opts.randomInitialYaw,
      isBackgroundStatic: opts.isBackgroundStatic,
      seed: opts.seed,
      helmetOn: resolvedRole === 'driver' ? Boolean(opts.hasHelmet) : false,
      suitColor: opts.suitColor,
      secondaryColor: opts.accentColor,
      pantsColor: opts.pantsColor || (outfit === 'racing_suit' ? opts.suitColor : '#0f172a'),
      helmetColor: opts.helmetColor || opts.accentColor,
      skinTone: opts.skinTone,
      hairStyle: opts.hairStyle || 'short',
      hairColor: opts.hairColor,
      faceShape: opts.faceShape || 'oval',
      bodyType: bodyType === 'stocky' ? 'muscular' : bodyType,
      heightCm: opts.heightScale ? Math.round(175 * opts.heightScale) : 175,
      hasHeadset: Boolean(opts.hasHeadset),
      hasCap: Boolean(opts.hasCap),
      hasGoggles: outfit === 'pit_vest' && !opts.hasHelmet,
      teamLivery: opts.teamLivery,
      textureDim: opts.teamLivery ? 512 : 256,
      headFactory: (d) =>
        buildRealisticHumanHead({
          skinTone: d.skinTone,
          hairStyle: d.hairStyle,
          hairColor: d.hairColor,
          faceShape: d.faceShape,
          balaclavaNeck: resolvedRole === 'driver' && Boolean(opts.hasHelmet),
          seed: opts.seed,
        }),
    });
    if (glbCrew) {
      attachCrewProp(glbCrew.armL, glbCrew.armR);
      const glbLegL = glbCrew.root.userData.legL as THREE.Group | undefined;
      const glbLegR = glbCrew.root.userData.legR as THREE.Group | undefined;
      glbCrew.root.userData = {
        ...glbCrew.root.userData,
        headGroup: glbCrew.head,
        armL: glbCrew.armL,
        armR: glbCrew.armR,
        torso: glbCrew.torso,
        legL: glbLegL,
        legR: glbLegR,
      };
      return { ...glbCrew, legL: glbLegL, legR: glbLegR };
    }
    logPilotFallback(
      `buildRiggedCrewPerson(${resolvedRole})`,
      'createCrewGlbPersonRig retornou null após validação do .glb'
    );
  }

  const root = new THREE.Group();
  const crewUniformTex = opts.teamLivery
    ? getCachedTeamCrewUniformTexture(
        opts.teamLivery,
        opts.suitColor,
        outfit === 'pit_vest' ? opts.accentColor : opts.teamLivery.colors.secondary,
        '#bef264'
      )
    : null;

  const suitMat = crewUniformTex && outfit !== 'pit_vest'
    ? new THREE.MeshStandardMaterial({ map: crewUniformTex, roughness: 0.56 })
    : new THREE.MeshStandardMaterial({ color: opts.suitColor, roughness: 0.58 });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: opts.pantsColor || (outfit === 'racing_suit' ? opts.suitColor : '#0f172a'),
    roughness: 0.7,
  });
  const accentMat = new THREE.MeshStandardMaterial({ color: opts.accentColor, roughness: 0.42 });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: opts.gloveColor || (opts.hasHelmet || outfit === 'pit_vest' ? '#111827' : opts.skinTone),
    roughness: 0.6,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: opts.skinTone,
    roughness: 0.58,
  });
  const bootMat = new THREE.MeshStandardMaterial({ color: '#090d16', roughness: 0.66 });
  const soleMat = new THREE.MeshStandardMaterial({ color: '#050811', roughness: 0.86 });

  try {
    const pack = getSculptedCharacterGeoPack();
    const highObjs: THREE.Object3D[] = [];
    const medObjs: THREE.Object3D[] = [];
    const lowObjs: THREE.Object3D[] = [];

    // Sculpted 3-tier LOD articulated legs: hip -> thigh -> kneePivot -> calf -> anklePivot -> boot
    const bootGeoH = new THREE.CapsuleGeometry(0.058, 0.10, 8, 24);
    bootGeoH.rotateX(Math.PI / 2);
    const bootGeoM = new THREE.CapsuleGeometry(0.058, 0.10, 4, 10);
    bootGeoM.rotateX(Math.PI / 2);
    const bootGeoL = new THREE.BoxGeometry(0.11, 0.09, 0.2);

    const buildCrewLeg = (side: -1 | 1) => {
      const lx = side * 0.1 * bodyScaleX;
      const legGroup = new THREE.Group();
      legGroup.name = side < 0 ? 'legL' : 'legR';
      legGroup.position.set(lx, 0.82, 0);

      const hipCapH = new THREE.Mesh(pack.jointCapHigh, pantsMat);
      hipCapH.scale.set(0.068 * bodyScaleX, 0.066, 0.068 * bodyScaleZ);
      const hipCapM = new THREE.Mesh(pack.jointCapMed, pantsMat);
      hipCapM.scale.copy(hipCapH.scale);

      const thighH = new THREE.Mesh(pack.thighHigh, pantsMat);
      thighH.scale.set(bodyScaleX * 0.9, 1.0, bodyScaleZ * 0.9);
      thighH.position.y = -0.18;
      thighH.castShadow = true;
      const thighM = new THREE.Mesh(pack.thighMed, pantsMat);
      thighM.scale.copy(thighH.scale);
      thighM.position.y = -0.18;
      thighM.castShadow = true;
      const thighL = new THREE.Mesh(pack.thighLow, pantsMat);
      thighL.scale.copy(thighH.scale);
      thighL.position.y = -0.18;

      const kneePivot = new THREE.Group();
      kneePivot.name = side < 0 ? 'kneeL' : 'kneeR';
      kneePivot.position.set(0, -0.36, 0.004);

      const kneeH = new THREE.Mesh(pack.jointCapHigh, pantsMat);
      kneeH.scale.set(0.064 * bodyScaleX, 0.06, 0.064 * bodyScaleZ);
      const kneeM = new THREE.Mesh(pack.jointCapMed, pantsMat);
      kneeM.scale.copy(kneeH.scale);

      const calfH = new THREE.Mesh(pack.calfHigh, pantsMat);
      calfH.scale.set(bodyScaleX * 0.9, 1.0, bodyScaleZ * 0.9);
      calfH.position.set(0, -0.18, -0.009);
      calfH.castShadow = true;
      const calfM = new THREE.Mesh(pack.calfMed, pantsMat);
      calfM.scale.copy(calfH.scale);
      calfM.position.copy(calfH.position);
      calfM.castShadow = true;
      const calfL = new THREE.Mesh(pack.calfLow, pantsMat);
      calfL.scale.copy(calfH.scale);
      calfL.position.copy(calfH.position);

      if (outfit === 'pit_vest') {
        const cargoPocket = new THREE.Mesh(
          new THREE.BoxGeometry(0.045, 0.13, 0.085),
          new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.72 })
        );
        cargoPocket.position.set(side * 0.062, -0.22, 0.01);
        legGroup.add(cargoPocket);
        highObjs.push(cargoPocket);
      }

      const anklePivot = new THREE.Group();
      anklePivot.name = side < 0 ? 'ankleL' : 'ankleR';
      anklePivot.position.set(0, -0.36, -0.004);

      const bootH = new THREE.Mesh(bootGeoH, bootMat);
      bootH.position.set(0, -0.02, 0.04);
      const bootM = new THREE.Mesh(bootGeoM, bootMat);
      bootM.position.copy(bootH.position);
      const bootL = new THREE.Mesh(bootGeoL, bootMat);
      bootL.position.set(0, -0.03, 0.04);
      const soleH = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.026, 0.21), soleMat);
      soleH.position.set(0, -0.07, 0.04);

      legGroup.rotation.y = side * -0.045;
      kneePivot.rotation.x = 0.04;
      anklePivot.rotation.x = -0.04;

      highObjs.push(hipCapH, thighH, kneeH, calfH, bootH, soleH);
      medObjs.push(hipCapM, thighM, kneeM, calfM, bootM);
      lowObjs.push(thighL, calfL, bootL);

      anklePivot.add(bootH, bootM, bootL, soleH);
      kneePivot.add(kneeH, kneeM, calfH, calfM, calfL, anklePivot);
      legGroup.add(hipCapH, hipCapM, thighH, thighM, thighL, kneePivot);
      root.add(legGroup);
      return { legGroup, kneePivot, anklePivot };
    };
    const legChainL = buildCrewLeg(-1);
    const legChainR = buildCrewLeg(1);
    const legL = legChainL.legGroup;
    const legR = legChainR.legGroup;

    // Pelvis + Tapered Torso (28-seg High / 14-seg Med / 8-seg Low)
    const pelvisH = new THREE.Mesh(
      new THREE.CylinderGeometry(0.184 * bodyScaleX, 0.172 * bodyScaleX, 0.15, 24),
      pantsMat
    );
    pelvisH.scale.z = 0.68 * bodyScaleZ;
    pelvisH.position.set(0, 0.85, 0);
    const pelvisM = new THREE.Mesh(
      new THREE.CylinderGeometry(0.184 * bodyScaleX, 0.172 * bodyScaleX, 0.15, 12),
      pantsMat
    );
    pelvisM.scale.z = 0.68 * bodyScaleZ;
    pelvisM.position.set(0, 0.85, 0);
    highObjs.push(pelvisH);
    medObjs.push(pelvisM);
    root.add(pelvisH, pelvisM);

    const torso = new THREE.Group();
    torso.name = 'torso';
    torso.position.set(0, 0.86, 0);

    const chestH = new THREE.Mesh(pack.torsoStandHigh, suitMat);
    chestH.scale.set(bodyScaleX, 1.0, bodyScaleZ);
    chestH.position.y = 0.26;
    chestH.castShadow = true;
    const chestM = new THREE.Mesh(pack.torsoStandMed, suitMat);
    chestM.scale.set(bodyScaleX, 1.0, bodyScaleZ);
    chestM.position.y = 0.26;
    chestM.castShadow = true;
    const chestL = new THREE.Mesh(pack.torsoStandLow, suitMat);
    chestL.scale.set(bodyScaleX, 1.0, bodyScaleZ);
    chestL.position.y = 0.26;

    const stripeH = new THREE.Mesh(
      new THREE.CylinderGeometry(0.192 * bodyScaleX, 0.192 * bodyScaleX, 0.1, 24),
      accentMat
    );
    stripeH.scale.z = 0.74 * bodyScaleZ;
    stripeH.position.y = 0.28;

    torso.add(chestH, chestM, chestL, stripeH);
    highObjs.push(chestH, stripeH);
    medObjs.push(chestM);
    lowObjs.push(chestL);

    if (outfit === 'pit_vest' || outfit === 'press_vest') {
      const vestColor = outfit === 'press_vest' ? '#475569' : opts.accentColor;
      const vestMat =
        outfit === 'pit_vest' && crewUniformTex
          ? new THREE.MeshStandardMaterial({ map: crewUniformTex, roughness: 0.56 })
          : new THREE.MeshStandardMaterial({ color: vestColor, roughness: 0.56 });
      const vestH = new THREE.Mesh(
        new THREE.CylinderGeometry(0.198 * bodyScaleX, 0.195 * bodyScaleX, 0.36, 24),
        vestMat
      );
      vestH.scale.z = 0.76 * bodyScaleZ;
      vestH.position.y = 0.24;
      const vestM = new THREE.Mesh(
        new THREE.CylinderGeometry(0.198 * bodyScaleX, 0.195 * bodyScaleX, 0.36, 12),
        vestMat
      );
      vestM.scale.z = 0.76 * bodyScaleZ;
      vestM.position.y = 0.24;
      torso.add(vestH, vestM);
      highObjs.push(vestH);
      medObjs.push(vestM);

      const pocketMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.65 });
      [-0.085 * bodyScaleX, 0.085 * bodyScaleX].forEach((px) => {
        const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.03), pocketMat);
        pocket.position.set(px, 0.18, 0.135 * bodyScaleZ);
        torso.add(pocket);
        highObjs.push(pocket);
      });
      if (outfit === 'pit_vest') {
        const hiVisStripe = new THREE.Mesh(
          new THREE.BoxGeometry(0.39 * bodyScaleX, 0.045, 0.3 * bodyScaleZ),
          new THREE.MeshStandardMaterial({
            color: '#bef264',
            emissive: '#365314',
            emissiveIntensity: 0.2,
            roughness: 0.38,
          })
        );
        hiVisStripe.position.y = 0.30;
        const toolBelt = new THREE.Mesh(
          new THREE.CylinderGeometry(0.198 * bodyScaleX, 0.198 * bodyScaleX, 0.06, 24),
          bootMat
        );
        toolBelt.scale.z = 0.77 * bodyScaleZ;
        toolBelt.position.y = 0.05;
        torso.add(hiVisStripe, toolBelt);
        highObjs.push(hiVisStripe, toolBelt);
      } else if (outfit === 'press_vest') {
        const badge = new THREE.Mesh(
          new THREE.BoxGeometry(0.065, 0.09, 0.015),
          new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35 })
        );
        badge.position.set(0, 0.28, 0.145 * bodyScaleZ);
        torso.add(badge);
        highObjs.push(badge);
      }
    } else if (outfit === 'team_jacket') {
      const collarH = new THREE.Mesh(
        new THREE.CylinderGeometry(0.115, 0.145, 0.065, 24),
        accentMat
      );
      collarH.position.y = 0.50;
      const collarM = new THREE.Mesh(
        new THREE.CylinderGeometry(0.115, 0.145, 0.065, 12),
        accentMat
      );
      collarM.position.y = 0.50;
      const lanyard = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 0.085, 0.014),
        new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.38 })
      );
      lanyard.position.set(0.04, 0.24, 0.138 * bodyScaleZ);
      torso.add(collarH, collarM, lanyard);
      highObjs.push(collarH, lanyard);
      medObjs.push(collarM);
    } else {
      // 'racing_suit' collar, belt & shoulder epaulets
      const collarH = new THREE.Mesh(
        new THREE.CylinderGeometry(0.106, 0.146, 0.062, 24),
        accentMat
      );
      collarH.position.y = 0.50;
      const belt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.194 * bodyScaleX, 0.194 * bodyScaleX, 0.055, 24),
        bootMat
      );
      belt.scale.z = 0.74 * bodyScaleZ;
      belt.position.y = 0.06;
      torso.add(collarH, belt);
      highObjs.push(collarH, belt);
      [-1, 1].forEach((s) => {
        const ep = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.02, 0.07), accentMat);
        ep.position.set(s * 0.19 * bodyScaleX, 0.48, 0);
        ep.rotation.z = s * -0.18;
        torso.add(ep);
        highObjs.push(ep);
      });
    }

    const head = buildRealisticHumanHead({
      skinTone: opts.skinTone,
      hairStyle: opts.hairStyle,
      hairColor: opts.hairColor,
      faceShape: opts.faceShape || 'oval',
      balaclavaNeck: opts.hasHelmet,
      seed: opts.seed,
    });
    head.name = 'headGroup';
    head.position.set(0, 0.70, 0);
    const ht = head.userData.headLodTiers as
      | { high?: THREE.Object3D; medium?: THREE.Object3D; low?: THREE.Object3D }
      | undefined;
    if (ht?.high) highObjs.push(ht.high);
    if (ht?.medium) medObjs.push(ht.medium);
    if (ht?.low) lowObjs.push(ht.low);

    if (opts.hasHelmet) {
      const hMat = new THREE.MeshStandardMaterial({
        color: opts.helmetColor || opts.accentColor,
        roughness: 0.22,
        metalness: 0.18,
      });
      const helmetBaseOpts = {
        shellMaterial: hMat,
        chinColor: opts.helmetColor || opts.accentColor,
        visorColor: '#020617',
        visorOpacity: 0.76,
        visorBrowColor: opts.accentColor,
        scale: 0.82,
        includeInteriorPads: true,
      };
      const helmetH = buildDetailedHelmetAssembly({ ...helmetBaseOpts, lodTier: 'high' });
      const helmetM = buildDetailedHelmetAssembly({ ...helmetBaseOpts, lodTier: 'medium' });
      const helmetL = buildDetailedHelmetAssembly({ ...helmetBaseOpts, lodTier: 'low' });
      [helmetH, helmetM, helmetL].forEach((hm) => {
        hm.helmetGroup.position.set(0, 0.032, 0.002);
        head.add(hm.helmetGroup);
      });
      highObjs.push(helmetH.helmetGroup);
      medObjs.push(helmetM.helmetGroup);
      lowObjs.push(helmetL.helmetGroup);
      head.userData.visorPivot = helmetH.visorPivot;
    } else {
      if (opts.hasCap) {
        const capMat = new THREE.MeshStandardMaterial({ color: opts.accentColor, roughness: 0.56 });
        const capCrownH = new THREE.Mesh(
          new THREE.SphereGeometry(0.089, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52),
          capMat
        );
        capCrownH.scale.set(0.94, 1.0, 1.15);
        capCrownH.position.set(0, 0.078, -0.004);
        const brimH = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.012, 0.082), capMat);
        brimH.position.set(0, 0.088, 0.095);

        const capCrownM = new THREE.Mesh(
          new THREE.SphereGeometry(0.089, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.52),
          capMat
        );
        capCrownM.scale.copy(capCrownH.scale);
        capCrownM.position.copy(capCrownH.position);
        const capCrownL = new THREE.Mesh(
          new THREE.SphereGeometry(0.089, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.52),
          capMat
        );
        capCrownL.scale.copy(capCrownH.scale);
        capCrownL.position.copy(capCrownH.position);

        head.add(capCrownH, brimH, capCrownM, capCrownL);
        highObjs.push(capCrownH, brimH);
        medObjs.push(capCrownM);
        lowObjs.push(capCrownL);
      }
      if (opts.hasHeadset) {
        const hsMat = new THREE.MeshStandardMaterial({
          color: '#020617',
          roughness: 0.4,
          metalness: 0.4,
        });
        const earL = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.029, 0.024, 24), hsMat);
        earL.rotation.z = Math.PI / 2;
        earL.position.set(-0.088, 0.036, -0.008);
        const earR = earL.clone();
        earR.position.set(0.088, 0.036, -0.008);
        const band = new THREE.Mesh(
          new THREE.TorusGeometry(0.092, 0.007, 8, 24, Math.PI),
          hsMat
        );
        band.position.set(0, 0.048, -0.004);
        const mic = new THREE.Mesh(new THREE.CapsuleGeometry(0.005, 0.062, 4, 12), hsMat);
        mic.rotation.x = Math.PI / 2;
        mic.position.set(-0.062, 0.002, 0.072);
        head.add(earL, earR, band, mic);
        highObjs.push(earL, earR, band, mic);
      }
      if (outfit === 'pit_vest') {
        const goggles = new THREE.Mesh(
          new THREE.BoxGeometry(0.128, 0.034, 0.022),
          new THREE.MeshStandardMaterial({
            color: '#e0f2fe',
            transparent: true,
            opacity: 0.55,
            roughness: 0.1,
            metalness: 0.15,
          })
        );
        goggles.position.set(0, 0.054, 0.094);
        head.add(goggles);
        highObjs.push(goggles);
      }
    }
    torso.add(head);

    const buildArm = (side: -1 | 1, name: string) => {
      const pivot = new THREE.Group();
      pivot.name = name;
      pivot.position.set(side * 0.25 * bodyScaleX, 0.46, 0);

      const deltoidH = new THREE.Mesh(pack.jointCapHigh, suitMat);
      deltoidH.scale.setScalar(0.064);
      const deltoidM = new THREE.Mesh(pack.jointCapMed, suitMat);
      deltoidM.scale.setScalar(0.064);

      const upperH = new THREE.Mesh(pack.upperArmHigh, suitMat);
      upperH.position.set(side * 0.015, -0.14, 0);
      upperH.castShadow = true;
      const upperM = new THREE.Mesh(pack.upperArmMed, suitMat);
      upperM.position.copy(upperH.position);
      upperM.castShadow = true;
      const upperL = new THREE.Mesh(pack.upperArmLow, suitMat);
      upperL.position.copy(upperH.position);

      const forearmPivot = new THREE.Group();
      forearmPivot.name = side < 0 ? 'forearmL' : 'forearmR';
      forearmPivot.position.set(side * 0.02, -0.255, 0.01);

      const forearmMat = outfit === 'pit_vest' ? skinMat : suitMat;
      const elbowH = new THREE.Mesh(pack.jointCapHigh, forearmMat);
      elbowH.scale.set(0.046, 0.044, 0.046);
      const elbowM = new THREE.Mesh(pack.jointCapMed, forearmMat);
      elbowM.scale.copy(elbowH.scale);

      const forearmH = new THREE.Mesh(pack.forearmHigh, forearmMat);
      forearmH.position.set(side * 0.002, -0.115, 0.016);
      forearmH.castShadow = true;
      const forearmM = new THREE.Mesh(pack.forearmMed, forearmMat);
      forearmM.position.copy(forearmH.position);
      forearmM.castShadow = true;
      const forearmL = new THREE.Mesh(pack.forearmLow, forearmMat);
      forearmL.position.copy(forearmH.position);

      const handParts = buildSculptedHandLodParts({
        side,
        material: gloveMat,
        fingerCurlX: 0.35,
        pointDown: true,
      });
      handParts.group.position.set(side * 0.004, -0.25, 0.026);

      pivot.rotation.set(-0.04, 0, side * 0.07);
      forearmPivot.rotation.set(-0.22, 0, side * -0.03);

      highObjs.push(deltoidH, upperH, elbowH, forearmH, ...handParts.highObjs);
      medObjs.push(deltoidM, upperM, elbowM, forearmM, ...handParts.medObjs);
      lowObjs.push(upperL, forearmL, ...handParts.lowObjs);

      forearmPivot.add(elbowH, elbowM, forearmH, forearmM, forearmL, handParts.group);
      pivot.add(deltoidH, deltoidM, upperH, upperM, upperL, forearmPivot);
      pivot.userData.elbowPivot = forearmPivot;
      pivot.userData.wristPivot = handParts.group;
      pivot.userData.gloveObj = handParts.group;
      pivot.userData.gloveCenterLocal = new THREE.Vector3(side * 0.004, -0.25, 0.026);
      return { pivot, forearmPivot, wristPivot: handParts.group };
    };
    const armChainL = buildArm(-1, 'armL');
    const armChainR = buildArm(1, 'armR');
    const armL = armChainL.pivot;
    const armR = armChainR.pivot;
    torso.add(armL, armR);

    attachCrewProp(armL, armR);

    torso.userData.basePosY = torso.position.y;
    root.userData = {
      ...root.userData,
      headGroup: head,
      armL,
      armR,
      torso,
      legL,
      legR,
      procArticulated: {
        pelvis: null,
        torso,
        headGroup: head,
        armL,
        armR,
        forearmL: armChainL.forearmPivot,
        forearmR: armChainR.forearmPivot,
        wristL: armChainL.wristPivot,
        wristR: armChainR.wristPivot,
        legL,
        legR,
        kneeL: legChainL.kneePivot,
        kneeR: legChainR.kneePivot,
        ankleL: legChainL.anklePivot,
        ankleR: legChainR.anklePivot,
        baseTorsoY: torso.position.y,
      },
      characterRole: resolvedRole,
      animState: opts.animState ?? 'idle',
      isBackgroundStatic: Boolean(opts.isBackgroundStatic),
    };
    root.add(torso);
    if (opts.heightScale) {
      root.scale.setScalar(opts.heightScale);
    }

    registerCharacterLod({
      root,
      tiers: { high: highObjs, medium: medObjs, low: lowObjs },
      triCounts: {
        high: countObjectsTriangles(highObjs),
        medium: countObjectsTriangles(medObjs),
        low: countObjectsTriangles(lowObjs),
      },
      isHero: Boolean(opts.isHeroPilot),
      minTier: opts.isHeroPilot ? 'high' : !opts.isBackgroundStatic ? 'medium' : undefined,
    });
    return { root, armL, armR, head, torso, legL, legR };
  } catch {
    // Connected anatomical crew fallback preserving headGroup / armL / armR / torso
    root.clear();
    const belt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.165 * bodyScaleX, 0.155 * bodyScaleX, 0.14, 10),
      pantsMat
    );
    belt.scale.z = bodyScaleZ * 0.72;
    belt.position.set(0, 0.85, 0);
    root.add(belt);
    [-0.1 * bodyScaleX, 0.1 * bodyScaleX].forEach((lx) => {
      const leg = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.072 * bodyScaleX, 0.58, 6, 8),
        pantsMat
      );
      leg.position.set(lx, 0.44, 0);
      const boot = new THREE.Mesh(
        new THREE.BoxGeometry(0.105, 0.095, 0.2),
        new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.72 })
      );
      boot.position.set(lx, 0.05, 0.036);
      root.add(leg, boot);
    });
    const torso = new THREE.Group();
    torso.name = 'torso';
    torso.position.set(0, 0.86, 0);
    const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.185, 0.36, 6, 10), suitMat);
    chest.scale.set(bodyScaleX * 1.04, 1.0, bodyScaleZ * 0.72);
    chest.position.y = 0.26;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.064, 0.14, 10), skinMat);
    neck.position.y = 0.57;
    torso.add(chest, neck);
    const head = new THREE.Group();
    head.name = 'headGroup';
    head.position.set(0, 0.69, 0);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.112, 10, 8), skinMat);
    head.add(skull);
    if (opts.hasHelmet) {
      const visor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.118, 0.116, 0.06, 10, 1, false, -1.0, 2.0),
        new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.14, metalness: 0.7 })
      );
      visor.position.set(0, 0.01, 0.016);
      head.add(visor);
    } else {
      const crown = new THREE.Mesh(
        new THREE.SphereGeometry(0.118, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.54),
        new THREE.MeshStandardMaterial({
          color: opts.hasCap ? opts.accentColor : opts.hairColor || '#292524',
          roughness: 0.74,
        })
      );
      crown.position.set(0, 0.018, -0.006);
      head.add(crown);
    }
    torso.add(head);
    const makeSimpleArm = (side: number, name: string) => {
      const p = new THREE.Group();
      p.name = name;
      p.position.set(side * 0.24 * bodyScaleX, 0.46, 0);
      const sh = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), suitMat);
      const am = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.36, 6, 8), suitMat);
      am.position.set(side * 0.015, -0.22, 0.02);
      p.add(sh, am);
      return p;
    };
    const armL = makeSimpleArm(-1, 'armL');
    const armR = makeSimpleArm(1, 'armR');
    torso.add(armL, armR);
    attachCrewProp(armL, armR);
    torso.userData.basePosY = torso.position.y;
    root.add(torso);
    if (opts.heightScale) {
      root.scale.setScalar(opts.heightScale);
    }
    root.userData = {
      ...root.userData,
      headGroup: head,
      armL,
      armR,
      torso,
      characterRole: resolvedRole,
      animState: opts.animState ?? 'idle',
      isBackgroundStatic: Boolean(opts.isBackgroundStatic),
    };
    return { root, armL, armR, head, torso };
  }
}

function buildChampionshipTrophy(
  tier: 'gold' | 'silver' | 'bronze'
): { trophyGroup: THREE.Group; geometries: THREE.BufferGeometry[]; materials: THREE.Material[] } {
  const trophyGroup = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const scale = tier === 'gold' ? 1.18 : tier === 'silver' ? 0.94 : 0.84;
  const colorHex = tier === 'gold' ? '#fbbf24' : tier === 'silver' ? '#e2e8f0' : '#d97706';
  const metalMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    metalness: 0.92,
    roughness: tier === 'gold' ? 0.12 : 0.18,
    emissive: colorHex,
    emissiveIntensity: tier === 'gold' ? 0.16 : 0.08,
  });
  const baseMat = new THREE.MeshStandardMaterial({
    color: '#0f172a',
    roughness: 0.32,
    metalness: 0.18,
  });
  materials.push(metalMat, baseMat);

  const plinthGeo = new THREE.CylinderGeometry(0.085, 0.105, 0.09, 16);
  const plinth = new THREE.Mesh(plinthGeo, baseMat);
  plinth.position.y = 0.045;
  geometries.push(plinthGeo);

  // Sculpted Lathe Cup profile
  const pts = [
    new THREE.Vector2(0.001, 0.09),
    new THREE.Vector2(0.068, 0.095),
    new THREE.Vector2(0.025, 0.15),
    new THREE.Vector2(0.022, 0.22),
    new THREE.Vector2(0.085, 0.30),
    new THREE.Vector2(0.115, 0.43),
    new THREE.Vector2(0.125, 0.46),
    new THREE.Vector2(0.105, 0.46),
    new THREE.Vector2(0.075, 0.33),
    new THREE.Vector2(0.001, 0.28),
  ];
  const cupGeo = new THREE.LatheGeometry(pts, 20);
  const cup = new THREE.Mesh(cupGeo, metalMat);
  cup.castShadow = true;
  geometries.push(cupGeo);

  const handleGeo = new THREE.TorusGeometry(0.052, 0.011, 8, 14, Math.PI * 1.15);
  geometries.push(handleGeo);
  const handleL = new THREE.Mesh(handleGeo, metalMat);
  handleL.position.set(-0.11, 0.38, 0);
  handleL.rotation.z = Math.PI * 0.42;
  const handleR = new THREE.Mesh(handleGeo, metalMat);
  handleR.position.set(0.11, 0.38, 0);
  handleR.rotation.z = -Math.PI * 0.42;
  handleR.rotation.y = Math.PI;

  trophyGroup.add(plinth, cup, handleL, handleR);
  trophyGroup.scale.setScalar(scale);
  return { trophyGroup, geometries, materials };
}

function buildAwardMedal(tier: 'gold' | 'silver' | 'bronze'): {
  medalGroup: THREE.Group;
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
} {
  const medalGroup = new THREE.Group();
  const medalColor = tier === 'gold' ? '#facc15' : tier === 'silver' ? '#e2e8f0' : '#d97706';
  const ribbonColor = tier === 'gold' ? '#16a34a' : tier === 'silver' ? '#1d4ed8' : '#b91c1c';
  const discGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.016, 18);
  const discMat = new THREE.MeshStandardMaterial({
    color: medalColor,
    metalness: 0.9,
    roughness: 0.18,
  });
  const disc = new THREE.Mesh(discGeo, discMat);
  disc.rotation.x = Math.PI / 2;

  const ribbonGeo = new THREE.TorusGeometry(0.11, 0.014, 6, 16, Math.PI);
  const ribbonMat = new THREE.MeshStandardMaterial({ color: ribbonColor, roughness: 0.65 });
  const ribbon = new THREE.Mesh(ribbonGeo, ribbonMat);
  ribbon.position.y = 0.07;

  medalGroup.add(disc, ribbon);
  return {
    medalGroup,
    geometries: [discGeo, ribbonGeo],
    materials: [discMat, ribbonMat],
  };
}

function disposeGroupDeep(root: THREE.Object3D, extraTextures: THREE.Texture[] = []) {
  const texKeys = [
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

  root.traverse((obj) => {
    if (obj.userData?.characterLodEntry) {
      unregisterCharacterLod(obj);
    }
    const mesh = obj as THREE.Mesh;
    if (
      mesh.geometry &&
      !mesh.geometry.userData?.isSharedGlbResource &&
      !mesh.geometry.userData?.isSharedGeometry
    ) {
      mesh.geometry.dispose();
    }
    const mat = mesh.material;
    const list = Array.isArray(mat) ? mat : mat ? [mat] : [];
    list.forEach((m) => {
      if (!m || m.userData?.isSharedGlbResource || m.userData?.isSharedMaterial) return;
      const rec = m as unknown as Record<string, THREE.Texture | undefined>;
      for (const k of texKeys) {
        const tex = rec[k];
        if (tex && !tex.userData?.isSharedTexture && !tex.userData?.isSharedGlbResource) {
          tex.dispose();
        }
      }
      m.dispose();
    });
  });
  extraTextures.forEach((t) => {
    if (t && !t.userData?.isSharedTexture && !t.userData?.isSharedGlbResource) {
      t.dispose();
    }
  });
}

// ============================================================
// PRE-RACE 3D GRID PRESENTATION & MECHANICS STAGE
// ============================================================

export class PreRaceGridStage3D {
  public readonly group = new THREE.Group();
  private scene: THREE.Scene;
  private mechanics: TrackedMechanic[] = [];
  private standingPlayerDriver: WalkableCharacterRig | null = null;
  private driverStandBasePos = new THREE.Vector3();
  private driverStandRotY = 0;
  private driverCockpitEdgePos = new THREE.Vector3();
  private driverEnteredCockpit = false;
  private extraTextures: THREE.Texture[] = [];
  private gridSweepCamCurve: THREE.CatmullRomCurve3 | null = null;
  private gridSweepLookCurve: THREE.CatmullRomCurve3 | null = null;
  private hasSnappedSweepStart = false;

  // Reusable zero-GC scratch vectors
  private _fwd = new THREE.Vector3();
  private _right = new THREE.Vector3();
  private _up = new THREE.Vector3();
  private _look = new THREE.Vector3();
  private _camTarget = new THREE.Vector3();
  private _trackPt = new THREE.Vector3();
  private _trackTan = new THREE.Vector3();
  private _trackRight = new THREE.Vector3();
  private _trackNorm = new THREE.Vector3();

  constructor(
    scene: THREE.Scene,
    physics: PhysicsEngine,
    maxCrewClusters: number = 3,
    options?: { maxAnimatedCrew?: number; animateBackgroundCharacters?: boolean }
  ) {
    this.scene = scene;
    const shadowTex = createSoftShadowTex();
    this.extraTextures.push(shadowTex);
    const shadowGeo = new THREE.PlaneGeometry(0.95, 0.95);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    });

    const addShadowUnder = (parent: THREE.Group) => {
      const s = new THREE.Mesh(shadowGeo, shadowMat);
      s.rotation.x = -Math.PI / 2;
      s.position.y = 0.02;
      parent.add(s);
    };

    const playerCar = physics.cars[0];
    const playerComp = physics.carMeshComponents[0];
    if (!playerCar || !playerComp) {
      this.scene.add(this.group);
      return;
    }

    // Pull cars cleanly to their pre-alignment staging positions before placing driver, crew, and sweep path
    physics.setGridAlignmentProgress(0);

    // Build standing realistic driver beside player cockpit (visible during early prep stages)
    const spec = physics.resolveDriverVisualSpec(playerCar);
    const playerTeamLivery = resolveCarTeamLivery(physics, playerCar);
    const standing = buildWalkingCharacter3D({
      suitColor: spec.suitColor,
      secondaryColor: spec.secondaryColor,
      isSenna: spec.isSenna,
      helmetColor: spec.helmetColor,
      carNumber: spec.carNumber,
      customDriver: spec.customDriver,
      helmetOff: false,
      hairColor: spec.hairColor,
      hairStyle: spec.hairStyle,
      skinTone: spec.skinTone,
      characterRole: 'driver',
      animState: 'talk',
      isHeroPilot: true,
      teamLivery: playerTeamLivery,
      seed: 1,
    });
    addShadowUnder(standing.root);

    const pRoot = playerComp.root;
    this._fwd.set(0, 0, 1).applyQuaternion(pRoot.quaternion).normalize();
    this._right.set(1, 0, 0).applyQuaternion(pRoot.quaternion).normalize();
    const carYaw = Math.atan2(this._fwd.x, this._fwd.z);

    this.driverStandBasePos
      .copy(pRoot.position)
      .addScaledVector(this._right, -1.65)
      .addScaledVector(this._fwd, 0.25);
    this.driverStandBasePos.y -= 0.14;
    this.driverCockpitEdgePos
      .copy(pRoot.position)
      .addScaledVector(this._right, -0.78)
      .addScaledVector(this._fwd, 0.12);
    this.driverCockpitEdgePos.y -= 0.14;
    this.driverStandRotY = carYaw + Math.PI * 0.45;

    standing.root.position.copy(this.driverStandBasePos);
    standing.root.rotation.y = this.driverStandRotY;
    this.group.add(standing.root);
    this.standingPlayerDriver = standing;

    // Hide seated cockpit pilot initially while player stands beside the car
    playerComp.pilotGroup.visible = false;

    // Build grid crew clusters (player car + front row / nearby rivals scaled by graphics tier)
    const opponents = physics.getGridOpponents();
    const focusCarIndices = [0];
    for (let i = 1; i < physics.cars.length && focusCarIndices.length < maxCrewClusters; i++) {
      focusCarIndices.push(i);
    }

    const skinTones = ['#dfa378', '#f1c4a3', '#c6865c', '#e6b894', '#8d5524'];
    const hairColors = ['#1c1410', '#3a2618', '#0f172a', '#5e4328', '#713f12'];
    const hairStyles: ('short' | 'buzz' | 'curly' | 'swept' | 'long')[] = ['short', 'buzz', 'curly', 'swept'];
    const bodyTypes: ('lean' | 'athletic' | 'stocky')[] = ['athletic', 'stocky', 'lean'];
    const faceShapes: ('oval' | 'angular' | 'broad')[] = ['oval', 'angular', 'broad'];

    const maxAnimatedCrew = options?.maxAnimatedCrew ?? 12;
    let humanCrewIdx = 0;

    focusCarIndices.forEach((carIdx, clusterIdx) => {
      const car = physics.cars[carIdx];
      const comp = physics.carMeshComponents[carIdx];
      if (!car || !comp) return;

      const cFwd = new THREE.Vector3(0, 0, 1).applyQuaternion(comp.root.quaternion).normalize();
      const cRight = new THREE.Vector3(1, 0, 0).applyQuaternion(comp.root.quaternion).normalize();
      const cYaw = Math.atan2(cFwd.x, cFwd.z);
      const baseOrigin = comp.root.position.clone();
      baseOrigin.y -= 0.14;

      const crewSuit = car.color || '#0284c7';
      const clusterLivery = resolveCarTeamLivery(physics, car);
      const oppInfo = opponents.find((o) => o.id === car.id);
      const gridSlotNum = oppInfo?.gridPos ?? car.finishPosition ?? carIdx + 1;
      const bgStaticCluster = options?.animateBackgroundCharacters === false && carIdx > 0;

      // 1. Race Engineer with Tablet (only for player or first 2 clusters)
      if (carIdx === 0 || clusterIdx === 1) {
        const engIdx = humanCrewIdx++;
        const engPos = baseOrigin.clone().addScaledVector(cRight, carIdx === 0 ? -2.25 : 1.75).addScaledVector(cFwd, 0.85);
        const engClear = engPos.clone().addScaledVector(cRight, carIdx === 0 ? -2.6 : 2.6);
        const eng = buildRiggedCrewPerson({
          suitColor: clusterIdx === 0 ? '#0f172a' : '#1e293b',
          accentColor: crewSuit,
          pantsColor: '#334155',
          skinTone: skinTones[clusterIdx % skinTones.length],
          hairColor: hairColors[clusterIdx % hairColors.length],
          hairStyle: hairStyles[(clusterIdx + 2) % hairStyles.length],
          faceShape: faceShapes[clusterIdx % faceShapes.length],
          bodyType: clusterIdx === 0 ? 'lean' : 'athletic',
          heightScale: clusterIdx === 0 ? 0.99 : 1.03,
          outfitStyle: 'team_jacket',
          hasHeadset: true,
          hasCap: clusterIdx === 1,
          propType: 'tablet',
          characterRole: 'engineer',
          animState: 'talk',
          randomInitialYaw: true,
          teamLivery: clusterLivery,
          seed: 200 + engIdx,
          isBackgroundStatic: bgStaticCluster || engIdx >= maxAnimatedCrew,
        });
        addShadowUnder(eng.root);
        eng.root.position.copy(engPos);
        eng.root.rotation.y = carIdx === 0 ? cYaw + Math.PI * 0.68 : cYaw - Math.PI * 0.55;
        this.group.add(eng.root);
        this.mechanics.push({
          ...eng,
          basePos: engPos,
          baseRotY: eng.root.rotation.y,
          clearPos: engClear,
          role: 'engineer',
          phaseOffset: clusterIdx * 1.4,
        });
      }

      // 2. Front-left / Front-right Tire Mechanic (Workwear & Radio Headset — NO helmet)
      const tireIdx = humanCrewIdx++;
      const tireSide = carIdx === 0 ? 1 : -1;
      const tirePos = baseOrigin.clone().addScaledVector(cRight, tireSide * 1.45).addScaledVector(cFwd, 1.45);
      const tireClear = tirePos.clone().addScaledVector(cRight, tireSide * 2.4);
      const tireMech = buildRiggedCrewPerson({
        suitColor: '#0f172a',
        accentColor: crewSuit,
        pantsColor: '#1e293b',
        skinTone: skinTones[(clusterIdx + 1) % skinTones.length],
        hairColor: hairColors[(clusterIdx + 1) % hairColors.length],
        hairStyle: hairStyles[(clusterIdx + 1) % hairStyles.length],
        bodyType: bodyTypes[(clusterIdx + 1) % bodyTypes.length],
        heightScale: 0.97 + (clusterIdx % 3) * 0.04,
        outfitStyle: 'pit_vest',
        hasHelmet: false,
        hasHeadset: true,
        hasCap: clusterIdx % 2 === 1,
        propType: 'wheel_gun',
        characterRole: 'mechanic',
        animState: 'work',
        randomInitialYaw: true,
        teamLivery: clusterLivery,
        seed: 220 + tireIdx,
        isBackgroundStatic: bgStaticCluster || tireIdx >= maxAnimatedCrew,
      });
      addShadowUnder(tireMech.root);
      tireMech.root.position.copy(tirePos);
      tireMech.root.rotation.y = cYaw - tireSide * Math.PI * 0.5;
      this.group.add(tireMech.root);
      this.mechanics.push({
        ...tireMech,
        basePos: tirePos,
        baseRotY: tireMech.root.rotation.y,
        clearPos: tireClear,
        role: tireSide > 0 ? 'tire_fr' : 'tire_fl',
        phaseOffset: clusterIdx * 2.1 + 0.7,
      });

      // 3. Front Wing Adjustment Mechanic (Work Polo + Vest + Cap & Headset — NO helmet)
      if (carIdx === 0) {
        const wingIdx = humanCrewIdx++;
        const wingPos = baseOrigin.clone().addScaledVector(cFwd, 2.75).addScaledVector(cRight, 0.35);
        const wingClear = baseOrigin.clone().addScaledVector(cRight, 3.8).addScaledVector(cFwd, 2.4);
        const wingMech = buildRiggedCrewPerson({
          suitColor: '#1e293b',
          accentColor: crewSuit,
          pantsColor: '#0f172a',
          skinTone: '#c6865c',
          hairColor: '#1c1410',
          hairStyle: 'buzz',
          bodyType: 'stocky',
          heightScale: 1.02,
          outfitStyle: 'pit_vest',
          hasHelmet: false,
          hasHeadset: true,
          hasCap: true,
          propType: 'wrench',
          characterRole: 'mechanic',
          animState: 'work',
          randomInitialYaw: true,
          teamLivery: clusterLivery,
          seed: 240 + wingIdx,
          isBackgroundStatic: bgStaticCluster || wingIdx >= maxAnimatedCrew,
        });
        addShadowUnder(wingMech.root);
        wingMech.root.position.copy(wingPos);
        wingMech.root.rotation.y = cYaw + Math.PI;
        this.group.add(wingMech.root);
        this.mechanics.push({
          ...wingMech,
          basePos: wingPos,
          baseRotY: wingMech.root.rotation.y,
          clearPos: wingClear,
          role: 'front_wing',
          phaseOffset: 1.9,
        });

        // 4. Grid Slot Placard Marshal
        const marshalIdx = humanCrewIdx++;
        const placTex = createGridPlacardTexture(gridSlotNum, spec.carNumber, crewSuit);
        this.extraTextures.push(placTex);
        const marshalPos = baseOrigin.clone().addScaledVector(cFwd, 3.45).addScaledVector(cRight, -1.65);
        const marshalClear = marshalPos.clone().addScaledVector(cRight, -2.5);
        const marshal = buildRiggedCrewPerson({
          suitColor: '#1e293b',
          accentColor: '#f59e0b',
          pantsColor: '#0f172a',
          skinTone: '#e6b894',
          hairColor: '#292524',
          hairStyle: 'swept',
          faceShape: 'angular',
          bodyType: 'athletic',
          heightScale: 0.98,
          outfitStyle: 'pit_vest',
          hasHeadset: true,
          hasCap: true,
          propType: 'placard',
          placardTex: placTex,
          characterRole: 'marshal',
          animState: 'idle',
          randomInitialYaw: true,
          seed: 260 + marshalIdx,
          isBackgroundStatic: bgStaticCluster || marshalIdx >= maxAnimatedCrew,
        });
        addShadowUnder(marshal.root);
        marshal.root.position.copy(marshalPos);
        marshal.root.rotation.y = cYaw + Math.PI * 0.88;
        this.group.add(marshal.root);
        this.mechanics.push({
          ...marshal,
          basePos: marshalPos,
          baseRotY: marshal.root.rotation.y,
          clearPos: marshalClear,
          role: 'marshal',
          phaseOffset: 0.4,
        });
      }

      // 5. Team Grid Canopy Umbrella over Cockpit (for quality tiers with >= 2 clusters)
      if (maxCrewClusters >= 2 && (carIdx === 0 || clusterIdx === 1)) {
        const umbGroup = new THREE.Group();
        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.022, 0.022, 2.35, 8),
          new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.72, roughness: 0.25 })
        );
        pole.position.y = 1.18;
        const canopy = new THREE.Mesh(
          new THREE.ConeGeometry(0.95, 0.34, 10),
          new THREE.MeshStandardMaterial({
            color: crewSuit,
            roughness: 0.55,
            side: THREE.DoubleSide,
          })
        );
        canopy.position.y = 2.32;
        umbGroup.add(pole, canopy);
        const umbPos = baseOrigin.clone().addScaledVector(cRight, 0.95).addScaledVector(cFwd, -0.35);
        const umbClear = umbPos.clone().addScaledVector(cRight, 2.8);
        umbGroup.position.copy(umbPos);
        this.group.add(umbGroup);
        this.mechanics.push({
          root: umbGroup,
          armL: umbGroup,
          armR: umbGroup,
          head: umbGroup,
          torso: umbGroup,
          basePos: umbPos,
          baseRotY: cYaw,
          clearPos: umbClear,
          role: 'marshal',
          phaseOffset: clusterIdx * 0.6,
        });
      }
    });

    // Build back-of-grid to player-car broadcast camera sweep curve
    const gridPosByCarId = new Map<string, number>();
    opponents.forEach((opp) => {
      gridPosByCarId.set(opp.id, opp.gridPos);
    });
    const gridEntries: { idx: number; gridPos: number; root: THREE.Group }[] = [];
    for (let i = 0; i < physics.cars.length; i++) {
      const car = physics.cars[i];
      const comp = physics.carMeshComponents[i];
      if (!car || !comp) continue;
      const gPos = gridPosByCarId.get(car.id) ?? car.finishPosition ?? i + 1;
      gridEntries.push({ idx: i, gridPos: gPos, root: comp.root });
    }
    const playerGridPos = gridEntries.find((e) => e.idx === 0)?.gridPos ?? 1;
    const sweepCars = gridEntries
      .filter((e) => e.gridPos >= playerGridPos)
      .sort((a, b) => b.gridPos - a.gridPos);

    if (sweepCars.length > 0) {
      const camPts: THREE.Vector3[] = [];
      const lookPts: THREE.Vector3[] = [];
      const tmpFwd = new THREE.Vector3();
      const tmpRight = new THREE.Vector3();
      const tmpUp = new THREE.Vector3();

      const pushWaypoint = (camPt: THREE.Vector3, lookPt: THREE.Vector3) => {
        if (camPts.length === 0 || camPts[camPts.length - 1].distanceToSquared(camPt) > 0.35) {
          camPts.push(camPt);
          lookPts.push(lookPt);
        }
      };

      const backEntry = sweepCars[0];
      tmpFwd.set(0, 0, 1).applyQuaternion(backEntry.root.quaternion).normalize();
      tmpRight.set(1, 0, 0).applyQuaternion(backEntry.root.quaternion).normalize();
      tmpUp.set(0, 1, 0).applyQuaternion(backEntry.root.quaternion).normalize();

      // Start elevated just behind the rearmost car on the grid
      const backCol = (backEntry.gridPos - 1) % 2;
      const backCenterBias = (backCol === 0 ? 1 : -1) * 1.45;
      pushWaypoint(
        backEntry.root.position
          .clone()
          .addScaledVector(tmpFwd, -9.2)
          .addScaledVector(tmpRight, backCenterBias)
          .addScaledVector(tmpUp, 2.55),
        backEntry.root.position
          .clone()
          .addScaledVector(tmpFwd, 4.2)
          .addScaledVector(tmpUp, 0.95)
      );

      // Traverse along the grid corridor past each car from back to front up to the player
      for (let i = 0; i < sweepCars.length; i++) {
        const entry = sweepCars[i];
        tmpFwd.set(0, 0, 1).applyQuaternion(entry.root.quaternion).normalize();
        tmpRight.set(1, 0, 0).applyQuaternion(entry.root.quaternion).normalize();
        tmpUp.set(0, 1, 0).applyQuaternion(entry.root.quaternion).normalize();

        const isPlayer = entry.idx === 0;
        const col = (entry.gridPos - 1) % 2;
        const aisleShift = (col === 0 ? 1 : -1) * 2.1;

        if (!isPlayer) {
          const heightBob = (i % 2 === 0 ? 1.52 : 1.72);
          pushWaypoint(
            entry.root.position
              .clone()
              .addScaledVector(tmpRight, aisleShift)
              .addScaledVector(tmpFwd, -0.5)
              .addScaledVector(tmpUp, heightBob),
            entry.root.position
              .clone()
              .addScaledVector(tmpFwd, 1.4)
              .addScaledVector(tmpUp, 0.78)
          );
        } else {
          // If player starts at the very back of the grid, include a mid-approach pass
          if (sweepCars.length === 1) {
            pushWaypoint(
              entry.root.position
                .clone()
                .addScaledVector(tmpFwd, -3.6)
                .addScaledVector(tmpRight, -2.55)
                .addScaledVector(tmpUp, 1.85),
              entry.root.position
                .clone()
                .addScaledVector(tmpFwd, 0.6)
                .addScaledVector(tmpUp, 0.9)
            );
          }
          // Arrive cleanly beside the player's car, ready to hand off into paddock_prep
          pushWaypoint(
            entry.root.position
              .clone()
              .addScaledVector(tmpFwd, 1.25)
              .addScaledVector(tmpRight, -4.15)
              .addScaledVector(tmpUp, 1.72),
            entry.root.position
              .clone()
              .addScaledVector(tmpRight, -0.45)
              .addScaledVector(tmpUp, 1.02)
          );
        }
      }

      if (camPts.length >= 2) {
        this.gridSweepCamCurve = new THREE.CatmullRomCurve3(camPts, false, 'centripetal', 0.45);
        this.gridSweepLookCurve = new THREE.CatmullRomCurve3(lookPts, false, 'centripetal', 0.45);
      }
    }

    this.scene.add(this.group);
  }

  public update(
    timeSec: number,
    dt: number,
    phase: PreRaceStagePhase,
    phaseProgress: number,
    camera: THREE.PerspectiveCamera,
    physics: PhysicsEngine,
    trackData: TrackData
  ) {
    const pComp = physics.carMeshComponents[0];
    if (!pComp) return;
    const pRoot = pComp.root;

    const crewClearT =
      phase === 'weather_track' || phase === 'paddock_prep'
        ? 0
        : phase === 'cockpit_grid'
        ? THREE.MathUtils.clamp(phaseProgress * 1.45, 0, 1)
        : 1;

    // 1. Animate mechanics (working around wheels/front wing, or stepping clear of track with articulated knees & elbows)
    for (let i = 0; i < this.mechanics.length; i++) {
      const m = this.mechanics[i];
      const t = timeSec + m.phaseOffset;
      const prevX = m.root.position.x;
      const prevZ = m.root.position.z;
      m.root.position.lerpVectors(m.basePos, m.clearPos, crewClearT);
      if (m.root === m.torso) {
        continue;
      }

      const isGlb = Boolean(m.root.userData?.isGlbPilot);
      const proc = m.root.userData?.procArticulated as
        | {
            torso?: THREE.Object3D;
            forearmL?: THREE.Object3D;
            forearmR?: THREE.Object3D;
            legL?: THREE.Object3D;
            legR?: THREE.Object3D;
            kneeL?: THREE.Object3D;
            kneeR?: THREE.Object3D;
            ankleL?: THREE.Object3D;
            ankleR?: THREE.Object3D;
          }
        | undefined;
      const baseTorsoY = (m.torso.userData?.basePosY as number | undefined) ?? 0.86;
      const crewState: CharacterAnimState =
        m.role === 'engineer'
          ? 'talk'
          : m.role === 'marshal'
          ? 'idle'
          : crewClearT < 0.35
          ? 'work'
          : 'walk';

      if (isGlb) {
        animateGlbPilotRig(m.root, timeSec, {
          dt,
          state: crewState,
          controlArms: false,
          controlHead: false,
          controlLegs: true,
        });
      }
      animateHumanExpression(m.head, timeSec, m.phaseOffset, m.role === 'engineer');

      const moveSpeed = Math.hypot(m.root.position.x - prevX, m.root.position.z - prevZ) / Math.max(0.004, dt);
      const isSteppingClear = moveSpeed > 0.25 && crewClearT >= 0.25 && crewClearT < 0.98;

      if (crewClearT < 0.35) {
        if (m.role === 'tire_fl' || m.role === 'tire_fr' || m.role === 'front_wing') {
          if (!isGlb) {
            m.torso.position.y = THREE.MathUtils.damp(
              m.torso.position.y,
              baseTorsoY - 0.14 + Math.sin(t * 3.4) * 0.03,
              12,
              dt
            );
            m.torso.rotation.x = THREE.MathUtils.damp(
              m.torso.rotation.x,
              0.34 + Math.sin(t * 4.2) * 0.05,
              12,
              dt
            );
            m.torso.rotation.y = THREE.MathUtils.damp(
              m.torso.rotation.y,
              Math.sin(t * 2.1) * 0.09,
              10,
              dt
            );
            if (proc?.legL && proc?.legR && proc?.kneeL && proc?.kneeR) {
              proc.legL.rotation.x = THREE.MathUtils.damp(proc.legL.rotation.x, -0.58, 12, dt);
              proc.legR.rotation.x = THREE.MathUtils.damp(proc.legR.rotation.x, -0.32, 12, dt);
              proc.kneeL.rotation.x = THREE.MathUtils.damp(proc.kneeL.rotation.x, 0.96, 12, dt);
              proc.kneeR.rotation.x = THREE.MathUtils.damp(proc.kneeR.rotation.x, 0.72, 12, dt);
              if (proc.ankleL) proc.ankleL.rotation.x = THREE.MathUtils.damp(proc.ankleL.rotation.x, -0.38, 12, dt);
              if (proc.ankleR) proc.ankleR.rotation.x = THREE.MathUtils.damp(proc.ankleR.rotation.x, -0.40, 12, dt);
            }
          } else {
            m.torso.position.y = baseTorsoY;
          }
          m.armR.rotation.x = THREE.MathUtils.damp(
            m.armR.rotation.x,
            -0.58 + Math.sin(t * 9.5) * 0.18,
            14,
            dt
          );
          m.armL.rotation.x = THREE.MathUtils.damp(
            m.armL.rotation.x,
            -0.52 + Math.cos(t * 5.2) * 0.12,
            14,
            dt
          );
          if (proc?.forearmR) {
            proc.forearmR.rotation.x = THREE.MathUtils.damp(
              proc.forearmR.rotation.x,
              -0.72 - Math.sin(t * 9.5) * 0.16,
              14,
              dt
            );
          }
          if (proc?.forearmL) {
            proc.forearmL.rotation.x = THREE.MathUtils.damp(
              proc.forearmL.rotation.x,
              -0.64 - Math.cos(t * 5.2) * 0.1,
              14,
              dt
            );
          }
          m.head.rotation.y = THREE.MathUtils.damp(
            m.head.rotation.y,
            Math.sin(t * 1.8) * 0.16,
            10,
            dt
          );
        } else if (m.role === 'engineer') {
          m.torso.position.y = THREE.MathUtils.damp(m.torso.position.y, baseTorsoY, 10, dt);
          if (!isGlb) {
            m.torso.rotation.x = THREE.MathUtils.damp(m.torso.rotation.x, 0.06, 10, dt);
            m.torso.rotation.y = THREE.MathUtils.damp(m.torso.rotation.y, Math.sin(t * 1.1) * 0.08, 8, dt);
            if (proc?.legL && proc?.legR && proc?.kneeL && proc?.kneeR) {
              proc.legL.rotation.x = THREE.MathUtils.damp(proc.legL.rotation.x, -0.04, 10, dt);
              proc.legR.rotation.x = THREE.MathUtils.damp(proc.legR.rotation.x, 0.03, 10, dt);
              proc.kneeL.rotation.x = THREE.MathUtils.damp(proc.kneeL.rotation.x, 0.08, 10, dt);
              proc.kneeR.rotation.x = THREE.MathUtils.damp(proc.kneeR.rotation.x, 0.05, 10, dt);
            }
          }
          m.armL.rotation.x = THREE.MathUtils.damp(m.armL.rotation.x, -0.44, 10, dt);
          if (proc?.forearmL) {
            proc.forearmL.rotation.x = THREE.MathUtils.damp(proc.forearmL.rotation.x, -0.68, 10, dt);
          }
          m.armR.rotation.x = THREE.MathUtils.damp(
            m.armR.rotation.x,
            -0.28 + Math.sin(t * 2.8) * 0.14,
            10,
            dt
          );
          if (proc?.forearmR) {
            proc.forearmR.rotation.x = THREE.MathUtils.damp(
              proc.forearmR.rotation.x,
              -0.58 + Math.sin(t * 2.8 - 0.5) * 0.18,
              10,
              dt
            );
          }
          m.head.rotation.y = THREE.MathUtils.damp(
            m.head.rotation.y,
            Math.sin(t * 1.5) * 0.22,
            9,
            dt
          );
        } else {
          // Grid placard marshal
          m.torso.position.y = THREE.MathUtils.damp(m.torso.position.y, baseTorsoY, 10, dt);
          m.armR.rotation.x = THREE.MathUtils.damp(
            m.armR.rotation.x,
            -0.46 + Math.sin(t * 1.6) * 0.04,
            10,
            dt
          );
          if (proc?.forearmR) {
            proc.forearmR.rotation.x = THREE.MathUtils.damp(proc.forearmR.rotation.x, -0.22, 10, dt);
          }
          m.armL.rotation.x = THREE.MathUtils.damp(
            m.armL.rotation.x,
            -0.06 + Math.sin(t * 1.4) * 0.06,
            10,
            dt
          );
          m.head.rotation.y = THREE.MathUtils.damp(
            m.head.rotation.y,
            Math.sin(t * 1.1) * 0.18,
            9,
            dt
          );
        }
      } else {
        // Stepping back cleanly with real procedural leg/knee stride & relaxed elbows
        m.torso.position.y = THREE.MathUtils.damp(
          m.torso.position.y,
          baseTorsoY + (isSteppingClear ? Math.abs(Math.sin(t * 7.8)) * 0.025 : 0),
          10,
          dt
        );
        if (!isGlb) {
          const stride = isSteppingClear ? Math.sin(t * 7.8) * 0.42 : 0;
          const lift = isSteppingClear ? Math.cos(t * 7.8) : 0;
          m.torso.rotation.x = THREE.MathUtils.damp(m.torso.rotation.x, isSteppingClear ? 0.05 : 0.02, 8, dt);
          m.torso.rotation.y = THREE.MathUtils.damp(m.torso.rotation.y, -stride * 0.14, 10, dt);
          if (proc?.legL && proc?.legR && proc?.kneeL && proc?.kneeR) {
            proc.legL.rotation.x = THREE.MathUtils.damp(proc.legL.rotation.x, stride, 14, dt);
            proc.legR.rotation.x = THREE.MathUtils.damp(proc.legR.rotation.x, -stride, 14, dt);
            proc.kneeL.rotation.x = THREE.MathUtils.damp(
              proc.kneeL.rotation.x,
              isSteppingClear ? Math.max(0.06, -lift * 0.48) : 0.05,
              14,
              dt
            );
            proc.kneeR.rotation.x = THREE.MathUtils.damp(
              proc.kneeR.rotation.x,
              isSteppingClear ? Math.max(0.06, lift * 0.48) : 0.05,
              14,
              dt
            );
          }
          if (proc?.forearmL) {
            proc.forearmL.rotation.x = THREE.MathUtils.damp(proc.forearmL.rotation.x, -0.26, 10, dt);
          }
          if (proc?.forearmR) {
            proc.forearmR.rotation.x = THREE.MathUtils.damp(
              proc.forearmR.rotation.x,
              m.role === 'marshal' ? -0.22 : -0.26,
              10,
              dt
            );
          }
        }
        m.armL.rotation.x = THREE.MathUtils.damp(
          m.armL.rotation.x,
          isGlb ? 0 : isSteppingClear ? -Math.sin(t * 7.8) * 0.28 : -0.05,
          10,
          dt
        );
        m.armR.rotation.x = THREE.MathUtils.damp(
          m.armR.rotation.x,
          m.role === 'marshal'
            ? -0.45
            : isGlb
            ? 0
            : isSteppingClear
            ? Math.sin(t * 7.8) * 0.28
            : -0.05,
          10,
          dt
        );
        m.head.rotation.y = THREE.MathUtils.damp(
          m.head.rotation.y,
          Math.sin(t * 1.2) * 0.15,
          9,
          dt
        );
      }
    }

    // 2. Standing driver prep -> walking to cockpit -> seamless cockpit entry -> cars aligning on grid
    if (phase === 'weather_track' || phase === 'paddock_prep') {
      physics.setGridAlignmentProgress(0);
      pComp.pilotGroup.visible = false;
      if (this.standingPlayerDriver) {
        const isStandingGlb = Boolean(this.standingPlayerDriver.root.userData?.isGlbPilot);
        const procDriver = this.standingPlayerDriver.root.userData?.procArticulated as
          | {
              torso?: THREE.Object3D;
              forearmL?: THREE.Object3D;
              forearmR?: THREE.Object3D;
              kneeL?: THREE.Object3D;
              kneeR?: THREE.Object3D;
              ankleL?: THREE.Object3D;
              ankleR?: THREE.Object3D;
            }
          | undefined;
        this.standingPlayerDriver.root.visible = true;
        this.standingPlayerDriver.root.position.copy(this.driverStandBasePos);
        this.standingPlayerDriver.root.rotation.y = THREE.MathUtils.damp(
          this.standingPlayerDriver.root.rotation.y,
          this.driverStandRotY + Math.sin(timeSec * 0.85) * 0.08,
          8,
          dt
        );
        this.standingPlayerDriver.legL.rotation.x = THREE.MathUtils.damp(
          this.standingPlayerDriver.legL.rotation.x,
          isStandingGlb ? 0 : -0.04,
          10,
          dt
        );
        this.standingPlayerDriver.legR.rotation.x = THREE.MathUtils.damp(
          this.standingPlayerDriver.legR.rotation.x,
          isStandingGlb ? 0 : 0.03,
          10,
          dt
        );
        if (isStandingGlb) {
          this.standingPlayerDriver.armL.rotation.x = THREE.MathUtils.damp(
            this.standingPlayerDriver.armL.rotation.x,
            0,
            10,
            dt
          );
          this.standingPlayerDriver.armR.rotation.x = THREE.MathUtils.damp(
            this.standingPlayerDriver.armR.rotation.x,
            0,
            10,
            dt
          );
          this.standingPlayerDriver.headGroup.rotation.y = THREE.MathUtils.damp(
            this.standingPlayerDriver.headGroup.rotation.y,
            0,
            10,
            dt
          );
          animateGlbPilotRig(this.standingPlayerDriver.root, timeSec, {
            dt,
            state: phase === 'paddock_prep' ? 'talk' : 'idle',
            controlArms: true,
            controlHead: true,
            controlLegs: true,
          });
        } else {
          // Driver adjusts gloves / confers with race engineer with bent elbows & relaxed torso sway
          const breathe = Math.sin(timeSec * 2.1) * 0.022;
          const sway = Math.sin(timeSec * 1.05);
          if (procDriver?.torso) {
            procDriver.torso.rotation.x = THREE.MathUtils.damp(procDriver.torso.rotation.x, 0.04 + breathe, 8, dt);
            procDriver.torso.rotation.y = THREE.MathUtils.damp(procDriver.torso.rotation.y, sway * 0.06, 8, dt);
          }
          if (procDriver?.kneeL) procDriver.kneeL.rotation.x = THREE.MathUtils.damp(procDriver.kneeL.rotation.x, 0.08, 10, dt);
          if (procDriver?.kneeR) procDriver.kneeR.rotation.x = THREE.MathUtils.damp(procDriver.kneeR.rotation.x, 0.04, 10, dt);
          this.standingPlayerDriver.armL.rotation.x = THREE.MathUtils.damp(
            this.standingPlayerDriver.armL.rotation.x,
            phase === 'paddock_prep' ? -0.46 + Math.sin(timeSec * 2.6) * 0.1 : -0.10 + breathe,
            9,
            dt
          );
          this.standingPlayerDriver.armL.rotation.z = THREE.MathUtils.damp(
            this.standingPlayerDriver.armL.rotation.z,
            -0.12,
            9,
            dt
          );
          if (procDriver?.forearmL) {
            procDriver.forearmL.rotation.x = THREE.MathUtils.damp(
              procDriver.forearmL.rotation.x,
              phase === 'paddock_prep' ? -0.68 + Math.sin(timeSec * 2.6 - 0.4) * 0.14 : -0.28,
              9,
              dt
            );
          }
          this.standingPlayerDriver.armR.rotation.x = THREE.MathUtils.damp(
            this.standingPlayerDriver.armR.rotation.x,
            phase === 'paddock_prep' ? -0.54 + Math.cos(timeSec * 3.1) * 0.12 : -0.16 - breathe,
            9,
            dt
          );
          this.standingPlayerDriver.armR.rotation.z = THREE.MathUtils.damp(
            this.standingPlayerDriver.armR.rotation.z,
            0.12,
            9,
            dt
          );
          if (procDriver?.forearmR) {
            procDriver.forearmR.rotation.x = THREE.MathUtils.damp(
              procDriver.forearmR.rotation.x,
              phase === 'paddock_prep' ? -0.76 + Math.cos(timeSec * 3.1 - 0.4) * 0.14 : -0.34,
              9,
              dt
            );
          }
          this.standingPlayerDriver.headGroup.rotation.y = THREE.MathUtils.damp(
            this.standingPlayerDriver.headGroup.rotation.y,
            Math.sin(timeSec * 1.4) * 0.22,
            8,
            dt
          );
        }
        animateHumanExpression(
          this.standingPlayerDriver.headGroup,
          timeSec,
          0.2,
          phase === 'paddock_prep'
        );
      }
      for (let i = 1; i < physics.cars.length; i++) {
        physics.setDriverPresentation('entering', 0.15, i, 0, dt);
      }
      this.driverEnteredCockpit = false;
    } else if (phase === 'cockpit_grid') {
      const p = THREE.MathUtils.clamp(phaseProgress, 0, 1);
      if (p < 0.34 && this.standingPlayerDriver) {
        // Walk briskly up to cockpit rim with smooth stride & slight turn toward tub
        const walkT = p / 0.34;
        const walkSmooth = THREE.MathUtils.smoothstep(walkT, 0, 1);
        pComp.pilotGroup.visible = false;
        this.standingPlayerDriver.root.visible = true;
        this.standingPlayerDriver.root.position.lerpVectors(
          this.driverStandBasePos,
          this.driverCockpitEdgePos,
          walkSmooth
        );
        const turnToCar = THREE.MathUtils.lerp(this.driverStandRotY, 0.28, walkSmooth);
        this.standingPlayerDriver.root.rotation.y = THREE.MathUtils.damp(
          this.standingPlayerDriver.root.rotation.y,
          turnToCar,
          10,
          dt
        );
        if (this.standingPlayerDriver.root.userData?.isGlbPilot) {
          this.standingPlayerDriver.legL.rotation.x = THREE.MathUtils.damp(
            this.standingPlayerDriver.legL.rotation.x,
            0,
            10,
            dt
          );
          this.standingPlayerDriver.legR.rotation.x = THREE.MathUtils.damp(
            this.standingPlayerDriver.legR.rotation.x,
            0,
            10,
            dt
          );
          this.standingPlayerDriver.armL.rotation.x = THREE.MathUtils.damp(
            this.standingPlayerDriver.armL.rotation.x,
            0,
            10,
            dt
          );
          this.standingPlayerDriver.armR.rotation.x = THREE.MathUtils.damp(
            this.standingPlayerDriver.armR.rotation.x,
            0,
            10,
            dt
          );
          animateGlbPilotRig(this.standingPlayerDriver.root, timeSec, {
            dt,
            state: 'walk',
            controlArms: true,
            controlHead: true,
            controlLegs: true,
          });
        } else {
          const walkPhase = walkT * Math.PI * 4;
          const stride = Math.sin(walkPhase) * 0.48;
          const stepCos = Math.cos(walkPhase);
          const procDriver = this.standingPlayerDriver.root.userData?.procArticulated as
            | {
                torso?: THREE.Object3D;
                forearmL?: THREE.Object3D;
                forearmR?: THREE.Object3D;
                kneeL?: THREE.Object3D;
                kneeR?: THREE.Object3D;
                ankleL?: THREE.Object3D;
                ankleR?: THREE.Object3D;
              }
            | undefined;
          this.standingPlayerDriver.root.position.y += Math.abs(Math.sin(walkPhase)) * 0.028;
          this.standingPlayerDriver.legL.rotation.x = stride;
          this.standingPlayerDriver.legR.rotation.x = -stride;
          if (procDriver?.kneeL) procDriver.kneeL.rotation.x = Math.max(0.06, -stepCos * 0.56);
          if (procDriver?.kneeR) procDriver.kneeR.rotation.x = Math.max(0.06, stepCos * 0.56);
          if (procDriver?.ankleL) procDriver.ankleL.rotation.x = -stepCos * 0.14;
          if (procDriver?.ankleR) procDriver.ankleR.rotation.x = stepCos * 0.14;
          if (procDriver?.torso) {
            procDriver.torso.rotation.x = 0.06;
            procDriver.torso.rotation.y = -stride * 0.16;
          }
          this.standingPlayerDriver.armL.rotation.set(-stride * 0.65 - 0.04, 0, -0.09);
          this.standingPlayerDriver.armR.rotation.set(stride * 0.65 - 0.04, 0, 0.09);
          if (procDriver?.forearmL) {
            procDriver.forearmL.rotation.x = -0.32 - Math.max(0, stride) * 0.25;
          }
          if (procDriver?.forearmR) {
            procDriver.forearmR.rotation.x = -0.32 - Math.max(0, -stride) * 0.25;
          }
          this.standingPlayerDriver.headGroup.rotation.y = THREE.MathUtils.damp(
            this.standingPlayerDriver.headGroup.rotation.y,
            0,
            10,
            dt
          );
        }
      } else {
        // Driver steps into cockpit & all cars roll forward cleanly into their grid boxes
        if (this.standingPlayerDriver) this.standingPlayerDriver.root.visible = false;
        pComp.pilotGroup.visible = true;
        const enterP = THREE.MathUtils.clamp((p - 0.34) / 0.56, 0, 1);
        physics.setDriverPresentation('entering', enterP, 0, 0, dt);
        for (let i = 1; i < physics.cars.length; i++) {
          physics.setDriverPresentation('entering', Math.min(1, 0.25 + enterP * 0.75), i, 0, dt);
        }
        const alignP = THREE.MathUtils.clamp((p - 0.28) / 0.68, 0, 1);
        physics.setGridAlignmentProgress(alignP);
        this.driverEnteredCockpit = true;
      }
    } else {
      // strategy_ready: all aligned & drivers settled in cockpits
      if (!this.driverEnteredCockpit) {
        physics.setGridAlignmentProgress(1);
        this.driverEnteredCockpit = true;
      }
      if (this.standingPlayerDriver) this.standingPlayerDriver.root.visible = false;
      pComp.pilotGroup.visible = true;
      for (let i = 0; i < physics.cars.length; i++) {
        physics.setDriverPresentation('entering', 1, i, 0, dt);
      }
    }

    // 3. Multi-Stage Director Camera Choreography
    this._fwd.set(0, 0, 1).applyQuaternion(pRoot.quaternion).normalize();
    this._right.set(1, 0, 0).applyQuaternion(pRoot.quaternion).normalize();
    this._up.set(0, 1, 0).applyQuaternion(pRoot.quaternion).normalize();

    const lerpAlpha = 1 - Math.exp(-3.6 * Math.max(0.008, dt));

    if (phase === 'weather_track') {
      // Grid sweep camera gliding from the rearmost car all the way forward to the player's car
      const rawT = THREE.MathUtils.clamp(phaseProgress, 0, 1);
      const smoothT = rawT * rawT * (3 - 2 * rawT);
      const u = THREE.MathUtils.clamp(THREE.MathUtils.lerp(rawT, smoothT, 0.55), 0, 1);
      if (this.gridSweepCamCurve && this.gridSweepLookCurve) {
        this.gridSweepCamCurve.getPointAt(u, this._camTarget);
        this.gridSweepLookCurve.getPointAt(u, this._look);
      } else {
        this._camTarget
          .copy(pRoot.position)
          .addScaledVector(this._fwd, THREE.MathUtils.lerp(-11, 1.25, u))
          .addScaledVector(this._right, THREE.MathUtils.lerp(0.6, -4.15, u))
          .addScaledVector(this._up, THREE.MathUtils.lerp(2.4, 1.72, u));
        this._look
          .copy(pRoot.position)
          .addScaledVector(this._right, -0.35)
          .addScaledVector(this._up, 0.98);
      }
      if (!this.hasSnappedSweepStart) {
        this.hasSnappedSweepStart = true;
        camera.fov = 50;
        camera.updateProjectionMatrix();
        camera.position.copy(this._camTarget);
        camera.lookAt(this._look);
      } else {
        camera.fov = THREE.MathUtils.damp(camera.fov, 49, 4.5, dt);
        camera.updateProjectionMatrix();
        const sweepAlpha = 1 - Math.exp(-5.2 * Math.max(0.008, dt));
        camera.position.lerp(this._camTarget, sweepAlpha);
        camera.lookAt(this._look);
      }
    } else {
      this.hasSnappedSweepStart = false;
      if (phase === 'paddock_prep') {
      // Intimate TV grid-walk camera around mechanics, standing driver & engineer
      const arc = -1.35 + phaseProgress * 2.35;
      const rad = 4.75 - phaseProgress * 0.6;
      this._camTarget
        .copy(pRoot.position)
        .addScaledVector(this._fwd, Math.cos(arc) * rad)
        .addScaledVector(this._right, Math.sin(arc) * rad);
      this._camTarget.y += 1.72 + Math.sin(phaseProgress * Math.PI) * 0.32;
      camera.fov = THREE.MathUtils.damp(camera.fov, 45, 4.5, dt);
      camera.updateProjectionMatrix();
      camera.position.lerp(this._camTarget, lerpAlpha);
      this._look.copy(pRoot.position).addScaledVector(this._right, -0.45);
      this._look.y += 1.08;
      camera.lookAt(this._look);
    } else if (phase === 'cockpit_grid') {
      // Hero driver cockpit entry & cars rolling smoothly onto grid slots
      const angle = 0.78 - phaseProgress * 1.55;
      const rad = 4.35 + phaseProgress * 1.95;
      this._camTarget
        .copy(pRoot.position)
        .addScaledVector(this._fwd, Math.cos(angle) * rad)
        .addScaledVector(this._right, Math.sin(angle) * rad);
      this._camTarget.y += 1.65 + phaseProgress * 0.65;
      camera.fov = THREE.MathUtils.damp(camera.fov, 47, 4.5, dt);
      camera.updateProjectionMatrix();
      camera.position.lerp(this._camTarget, lerpAlpha);
      this._look.copy(pRoot.position).addScaledVector(this._fwd, 0.85);
      this._look.y += 0.94;
      camera.lookAt(this._look);
    } else {
      // strategy_ready: dramatic front-three-quarter broadcast shot showing grid & lights gantry
      const gentleOrbit = Math.sin(timeSec * 0.38) * 0.52;
      this._camTarget
        .copy(pRoot.position)
        .addScaledVector(this._fwd, 5.5)
        .addScaledVector(this._right, -2.55 + gentleOrbit);
      this._camTarget.y += 1.94;
      camera.fov = THREE.MathUtils.damp(camera.fov, 48, 4.5, dt);
      camera.updateProjectionMatrix();
      camera.position.lerp(this._camTarget, lerpAlpha);
      this._look.copy(pRoot.position).addScaledVector(this._fwd, 0.45);
      this._look.y += 0.88;
      camera.lookAt(this._look);
      }
    }
  }

  public finalizeForCountdown(physics: PhysicsEngine) {
    physics.setGridAlignmentProgress(1);
    for (let i = 0; i < physics.carMeshComponents.length; i++) {
      physics.carMeshComponents[i].pilotGroup.visible = true;
      physics.setDriverPresentation('race', 1, i);
    }
    this.group.visible = false;
  }

  public dispose() {
    this.scene.remove(this.group);
    disposeGroupDeep(this.group, this.extraTextures);
    this.mechanics = [];
    this.standingPlayerDriver = null;
  }
}

// ============================================================
// GARAGE PIT-LANE PREP, 80 KM/H PIT EXIT & 60S TRACK TEST STAGE
// ============================================================

export class PitGarageTestStage3D {
  public readonly group = new THREE.Group();
  private scene: THREE.Scene;
  private physicsRef: PhysicsEngine | null = null;
  private pitCrewRig: PitCrewRig;
  private trackPitCrewGroup: THREE.Group | null = null;
  private exitCurve: THREE.CatmullRomCurve3;
  private exitLength = 24;
  private exitDist = 0;
  private phase: PitGarageTestPhase = 'garage_prep';
  private prepElapsed = 0;
  private exitConfirmed = false;
  private pitBoxT = 0.955;
  private mergeEndT = 0.995;
  private pitWorldPos = new THREE.Vector3();
  private pitTangent = new THREE.Vector3(0, 0, 1);
  private pitRight = new THREE.Vector3(1, 0, 0);
  private pitUp = new THREE.Vector3(0, 1, 0);
  private exitEndNorm = new THREE.Vector3(0, 1, 0);
  private jackCrewBaseX = 0;

  // Zero-GC scratch helpers
  private _fwd = new THREE.Vector3();
  private _right = new THREE.Vector3();
  private _up = new THREE.Vector3();
  private _xAxis = new THREE.Vector3();
  private _yAxis = new THREE.Vector3();
  private _zAxis = new THREE.Vector3();
  private _rotMat = new THREE.Matrix4();
  private _camTarget = new THREE.Vector3();
  private _camLook = new THREE.Vector3();

  constructor(
    scene: THREE.Scene,
    physics: PhysicsEngine,
    trackData: TrackData,
    options?: { maxAnimatedCrew?: number }
  ) {
    this.scene = scene;
    this.physicsRef = physics;

    const playerCar = physics.cars[0];
    const playerComp = physics.carMeshComponents[0];
    if (
      !playerCar ||
      !playerComp ||
      !trackData.pitBoxFrame ||
      !trackData.pitCrewRig ||
      Math.abs(trackData.pitLaneOffset) < 0.1
    ) {
      throw new Error('PitGarageTestStage3D prerequisites missing');
    }

    const pitConfig = trackData.pitCorridor ?? getPitCorridorConfig(trackData.theme.id);
    this.pitBoxT = trackData.pitBoxT ?? pitConfig.pitBoxT;
    const divEnd = pitConfig.dividerEnd;
    this.mergeEndT = Math.min(0.996, pitConfig.exitOpenEnd + 0.001);

    const pFrame = trackData.pitBoxFrame;
    this.pitTangent.copy(pFrame.tangent).normalize();
    const horizFwd = this.pitTangent.clone().setY(0);
    if (horizFwd.lengthSq() < 1e-6) horizFwd.set(0, 0, 1);
    else horizFwd.normalize();
    this.pitRight.set(-horizFwd.z, 0, horizFwd.x).normalize();
    this.pitUp.crossVectors(this.pitRight, this.pitTangent).normalize();

    this.pitWorldPos
      .copy(pFrame.point)
      .addScaledVector(pFrame.right, trackData.pitLaneOffset);
    this.pitWorldPos.y = samplePitSurfaceY(trackData, this.pitBoxT, trackData.pitLaneOffset, 0.02);

    // Temporarily hide the static track pit crew so our animated garage crew occupies the box cleanly
    this.trackPitCrewGroup = trackData.pitCrewRig.group;
    this.trackPitCrewGroup.visible = false;

    const activeLivery = resolveCarTeamLivery(physics, playerCar);
    this.pitCrewRig = buildPitCrewRig(options?.maxAnimatedCrew ?? 12, activeLivery);
    this.pitCrewRig.group.position.set(
      this.pitWorldPos.x,
      this.pitWorldPos.y - 0.02,
      this.pitWorldPos.z
    );
    this.pitCrewRig.group.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 0, 1),
      horizFwd
    );
    const jackIdx = this.pitCrewRig.crewBaseTransforms?.findIndex((c) => c.prop === 'jack_crew') ?? 4;
    const jackCrew = this.pitCrewRig.mechanics[jackIdx >= 0 ? jackIdx : 4];
    if (jackCrew) {
      this.jackCrewBaseX = jackCrew.position.x;
    }
    this.group.add(this.pitCrewRig.group);

    // Ensure player is seated inside cockpit and position car in the garage pit box
    playerComp.pilotGroup.visible = true;
    physics.setDriverPresentation('race', 1, 0);
    this.orientCar(playerComp.root, this.pitTangent, this.pitUp);
    playerComp.root.position.copy(this.pitWorldPos);

    playerCar.speed = 0;
    playerCar.rpm = 3900;
    playerCar.gear = 1;
    playerCar.steerAngle = 0;
    playerCar.pitPhase = 'servicing';
    playerCar.engineRunning = true;
    playerCar.steeringUnlocked = false;
    playerCar.currentSplineT = this.pitBoxT;
    playerCar.lastSplineT = this.pitBoxT;
    playerCar.position = {
      x: this.pitWorldPos.x,
      y: this.pitWorldPos.y,
      z: this.pitWorldPos.z,
    };

    // Build smooth pit-lane exit spline along the inner pit apron straight merging onto main track at this.mergeEndT
    const exitPts: THREE.Vector3[] = [this.pitWorldPos.clone()];
    for (let t = this.pitBoxT + 0.005; t <= this.mergeEndT + 0.0005; t += 0.004) {
      const clampedT = Math.min(this.mergeEndT, t);
      const frame = sampleTrackFrame(trackData, clampedT);
      let lat = trackData.pitLaneOffset;
      if (clampedT > divEnd) {
        const u = THREE.MathUtils.clamp((clampedT - divEnd) / Math.max(0.005, this.mergeEndT - divEnd), 0, 1);
        const smoothU = u * u * (3 - 2 * u);
        lat = THREE.MathUtils.lerp(trackData.pitLaneOffset, 0, smoothU);
      }
      const pt = frame.point.clone().addScaledVector(frame.right, lat);
      pt.y = samplePitSurfaceY(trackData, clampedT, lat, 0.02);
      if (exitPts[exitPts.length - 1].distanceTo(pt) > 1.2) {
        exitPts.push(pt);
      }
    }

    const finalFrame = sampleTrackFrame(trackData, this.mergeEndT);
    const finalPt = finalFrame.point.clone().addScaledVector(finalFrame.normal, 0.02);
    if (exitPts[exitPts.length - 1].distanceTo(finalPt) > 0.5) {
      exitPts.push(finalPt);
    }
    this.exitEndNorm.copy(finalFrame.normal).normalize();

    this.exitCurve = new THREE.CatmullRomCurve3(exitPts, false, 'centripetal');
    this.exitLength = Math.max(12, this.exitCurve.getLength());
    this.scene.add(this.group);
  }

  public getPhase(): PitGarageTestPhase {
    return this.phase;
  }

  public releaseToTrack() {
    if (this.phase !== 'garage_prep') return;
    this.exitConfirmed = true;
    this.phase = 'pit_exit';
    this.exitDist = 0;
    const pCar = this.physicsRef?.cars?.[0];
    const pComp = this.physicsRef?.carMeshComponents?.[0];
    if (pComp) {
      [
        pComp.wheelFrontLeft,
        pComp.wheelFrontRight,
        pComp.wheelRearLeft,
        pComp.wheelRearRight,
      ].forEach((wg) => {
        if (wg?.children[0]) wg.children[0].visible = true;
      });
    }
    if (pCar) {
      pCar.pitPhase = 'exiting';
      pCar.speed = 3.2;
    }
  }

  private orientCar(root: THREE.Object3D, tangent: THREE.Vector3, up: THREE.Vector3) {
    this._zAxis.copy(tangent);
    if (this._zAxis.lengthSq() < 1e-6) this._zAxis.set(0, 0, 1);
    else this._zAxis.normalize();

    this._xAxis.crossVectors(up, this._zAxis);
    if (this._xAxis.lengthSq() < 1e-6) this._xAxis.set(1, 0, 0);
    else this._xAxis.normalize();

    this._yAxis.crossVectors(this._zAxis, this._xAxis).normalize();
    this._rotMat.makeBasis(this._xAxis, this._yAxis, this._zAxis);
    root.quaternion.setFromRotationMatrix(this._rotMat);
  }

  public update(
    timeSec: number,
    dt: number,
    camera: THREE.PerspectiveCamera,
    physics: PhysicsEngine
  ): { phase: PitGarageTestPhase; exitedJustNow: boolean } {
    const pCar = physics.cars[0];
    const pComp = physics.carMeshComponents[0];
    if (!pCar || !pComp) {
      return { phase: this.phase, exitedJustNow: false };
    }

    if (this.phase === 'garage_prep') {
      this.prepElapsed += dt;

      // Live looping 3.9s articulated pit-crew rehearsal in Pit Garage (jack -> staggered wheel swap -> green light)
      const cycleSec = 3.9;
      const cycleT = this.prepElapsed % cycleSec;
      let demoPhase: 'jacking' | 'servicing' | 'idle' = 'servicing';
      let demoJack = 0;
      let demoProgress = 0;
      if (cycleT < 0.48) {
        demoPhase = 'jacking';
        demoJack = THREE.MathUtils.clamp(cycleT / 0.48, 0, 1);
      } else if (cycleT < 2.95) {
        demoPhase = 'servicing';
        demoProgress = THREE.MathUtils.clamp((cycleT - 0.48) / 2.47, 0, 1);
        demoJack = 1;
      } else {
        demoPhase = 'idle';
        demoJack = 0;
      }

      animatePitCrewRig(this.pitCrewRig, demoPhase, timeSec, undefined, dt, {
        progress: demoProgress,
        jackProgress: demoJack,
        oldCompound: pCar.tireCompound,
        newCompound: pCar.tireCompound,
      });

      const carWheels = [
        pComp.wheelFrontLeft,
        pComp.wheelFrontRight,
        pComp.wheelRearLeft,
        pComp.wheelRearRight,
      ];
      for (let wi = 0; wi < carWheels.length; wi++) {
        const wContainer = carWheels[wi]?.children[0];
        if (!wContainer) continue;
        if (demoPhase === 'servicing') {
          const cp = getPitCornerProgress(demoProgress, wi);
          wContainer.visible = !(cp >= 0.22 && cp < 0.70);
        } else {
          wContainer.visible = true;
        }
      }

      let visualLift = 0;
      if (demoPhase === 'jacking') {
        visualLift = THREE.MathUtils.smoothstep(demoJack, 0.1, 0.95) * 0.048;
      } else if (demoPhase === 'servicing') {
        visualLift =
          demoProgress < 0.80
            ? 0.048
            : (1 - THREE.MathUtils.smoothstep((demoProgress - 0.80) / 0.12, 0, 1)) * 0.048;
      }

      pCar.speed = 0;
      pCar.rpm = 3850 + Math.sin(timeSec * 14) * 260;
      pCar.gear = 1;
      pCar.pitPhase = 'servicing';
      pComp.root.position.copy(this.pitWorldPos);
      pComp.root.position.y += visualLift;
      this.orientCar(pComp.root, this.pitTangent, this.pitUp);
      updateCarVisuals(pComp, 0, 0, true, dt, {
        rpm: pCar.rpm,
        suspensionPitch: visualLift > 0.005 ? -0.015 : -0.004,
        suspensionHeave: visualLift * 0.6,
        driverMode: 'race',
      });

      // Clear front-3/4 pit-box framing showing car & wheel compound stripes above the bottom tyre menu
      const sway = Math.sin(timeSec * 0.42);
      const sideOffset = -3.75 + sway * 0.28;
      const fwdOffset = 3.15 + Math.cos(timeSec * 0.35) * 0.22;
      const heightOffset = 1.48;

      this._camTarget
        .copy(this.pitWorldPos)
        .addScaledVector(this.pitRight, sideOffset)
        .addScaledVector(this.pitTangent, fwdOffset);
      this._camTarget.y += heightOffset;

      if (this.prepElapsed <= dt * 1.5) {
        camera.position.copy(this._camTarget);
      } else {
        camera.position.lerp(this._camTarget, 1 - Math.exp(-4.5 * dt));
      }
      camera.fov = THREE.MathUtils.damp(camera.fov, 50, 6, dt);
      camera.updateProjectionMatrix();

      this._camLook
        .copy(this.pitWorldPos)
        .addScaledVector(this.pitTangent, 0.35);
      this._camLook.y += 0.35;
      camera.lookAt(this._camLook);

      if (this.exitConfirmed) {
        this.phase = 'pit_exit';
        this.exitDist = 0;
        pCar.pitPhase = 'exiting';
        pCar.speed = 3.2;
      }

      return { phase: this.phase, exitedJustNow: false };
    }

    if (this.phase === 'pit_exit') {
      animatePitCrewRig(this.pitCrewRig, 'exiting', timeSec, undefined, dt);

      // Step front-jack crew member smoothly out of the pit lane path as car pulls out
      const exitJackIdx = this.pitCrewRig.crewBaseTransforms?.findIndex((c) => c.prop === 'jack_crew') ?? 4;
      const jackCrew = this.pitCrewRig.mechanics[exitJackIdx >= 0 ? exitJackIdx : 4];
      if (jackCrew) {
        jackCrew.position.x = THREE.MathUtils.damp(
          jackCrew.position.x,
          this.jackCrewBaseX - 2.2,
          8,
          dt
        );
      }

      const targetSpeed = RACE_START_CONFIG.pitSpeedLimitWorld;
      pCar.speed = Math.min(
        targetSpeed,
        THREE.MathUtils.damp(pCar.speed, targetSpeed, 4.4, dt)
      );
      pCar.gear = pCar.speed < 8.5 ? 1 : 2;
      pCar.rpm = 4100 + (pCar.speed / targetSpeed) * 4400;
      pCar.pitPhase = 'exiting';

      this.exitDist = Math.min(this.exitLength, this.exitDist + Math.max(3.5, pCar.speed) * dt);
      const u = THREE.MathUtils.clamp(this.exitDist / this.exitLength, 0, 1);

      const pos = this.exitCurve.getPointAt(u);
      const tan = this.exitCurve.getTangentAt(u).normalize();
      const normBlend = THREE.MathUtils.smoothstep(u, 0.45, 1.0);
      this._up.copy(this.pitUp).lerp(this.exitEndNorm, normBlend).normalize();

      pComp.root.position.copy(pos);
      this.orientCar(pComp.root, tan, this._up);

      pCar.position = { x: pos.x, y: pos.y, z: pos.z };
      pCar.currentSplineT = THREE.MathUtils.lerp(this.pitBoxT, this.mergeEndT, u);
      pCar.lastSplineT = pCar.currentSplineT;

      const steerPreview = u > 0.48 && u < 0.92 ? -0.18 : 0;
      pCar.steerAngle = THREE.MathUtils.damp(pCar.steerAngle, steerPreview, 8, dt);

      updateCarVisuals(pComp, pCar.steerAngle, pCar.speed, false, dt, {
        rpm: pCar.rpm,
        suspensionPitch: -0.012,
        driverMode: 'race',
      });

      this._fwd.set(0, 0, 1).applyQuaternion(pComp.root.quaternion).normalize();
      this._right.set(1, 0, 0).applyQuaternion(pComp.root.quaternion).normalize();
      this._camTarget
        .copy(pos)
        .addScaledVector(this._fwd, -8.2)
        .addScaledVector(this._right, -0.15);
      this._camTarget.y = Math.max(pos.y + 3.1, pos.y + 0.55);
      camera.fov = THREE.MathUtils.damp(camera.fov, 66, 6.5, dt);
      camera.updateProjectionMatrix();
      camera.position.lerp(this._camTarget, 1 - Math.exp(-9.5 * dt));
      this._camLook.copy(pos).addScaledVector(this._fwd, 4.2);
      this._camLook.y += 1.0;
      camera.lookAt(this._camLook);

      if (u >= 0.996) {
        pCar.currentSplineT = this.mergeEndT;
        physics.resetPlayerToTrack();
        pCar.speed = RACE_START_CONFIG.pitSpeedLimitWorld;
        pCar.gear = 2;
        pCar.rpm = 6800;
        pCar.pitPhase = 'none';
        pCar.steeringUnlocked = true;
        physics.setDriverPresentation('race', 1, 0);

        // Restore default track pit crew visibility now that test driving is on the open circuit
        this.pitCrewRig.group.visible = false;
        if (this.trackPitCrewGroup) {
          this.trackPitCrewGroup.visible = true;
        }
        this.phase = 'free_test';
        return { phase: 'free_test', exitedJustNow: true };
      }
    }

    return { phase: this.phase, exitedJustNow: false };
  }

  public dispose() {
    if (this.trackPitCrewGroup) {
      this.trackPitCrewGroup.visible = true;
      this.trackPitCrewGroup = null;
    }
    this.pitCrewRig.lollipopStopTex?.dispose();
    this.pitCrewRig.lollipopGoTex?.dispose();
    this.scene.remove(this.group);
    disposeGroupDeep(this.group);
  }
}

/**
 * Monoposto-faithful Pit Stop Broadcast Camera & Synchronized Wheel-Swap Visual Director.
 * Reads physics state read-only without modifying physics timing, speeds, or trajectories.
 */
export class MonopostoPitStopDirector3D {
  private camBlend = 0;
  private swappedCorners: [boolean, boolean, boolean, boolean] = [false, false, false, false];
  private lastPhase = 'none';

  private _fwd = new THREE.Vector3();
  private _right = new THREE.Vector3();
  private _up = new THREE.Vector3(0, 1, 0);
  private _pitPos = new THREE.Vector3();
  private _pitLook = new THREE.Vector3();
  private _currPitPos = new THREE.Vector3();
  private _currPitLook = new THREE.Vector3();
  private _blendedPos = new THREE.Vector3();
  private _blendedLook = new THREE.Vector3();
  private _camInitialized = false;

  public reset(physics?: PhysicsEngine | null) {
    this.camBlend = 0;
    this.swappedCorners = [false, false, false, false];
    this.lastPhase = 'none';
    this._camInitialized = false;
    if (physics?.carMeshComponents[0]) {
      this.setWheelTiresVisible(physics.carMeshComponents[0], true);
    }
  }

  private setWheelTiresVisible(
    comp: PhysicsEngine['carMeshComponents'][number],
    visible: boolean
  ) {
    const wheels = [
      comp.wheelFrontLeft,
      comp.wheelFrontRight,
      comp.wheelRearLeft,
      comp.wheelRearRight,
    ];
    for (let i = 0; i < wheels.length; i++) {
      const container = wheels[i]?.children[0];
      if (container) container.visible = visible;
    }
  }

  private setSingleWheelTireVisible(
    comp: PhysicsEngine['carMeshComponents'][number],
    wheelIndex: number,
    visible: boolean
  ) {
    const wheels = [
      comp.wheelFrontLeft,
      comp.wheelFrontRight,
      comp.wheelRearLeft,
      comp.wheelRearRight,
    ];
    const container = wheels[wheelIndex]?.children[0];
    if (container) container.visible = visible;
  }

  public isPitCameraActive(): boolean {
    return this.camBlend > 0.005;
  }

  /**
   * Updates staggered per-wheel visibility, visual suspension lift/drop, and broadcast camera blend.
   * Returns true if the pit camera blended/controlled `camera`, false when standard driving camera owns it.
   */
  public update(
    physics: PhysicsEngine,
    camera: THREE.PerspectiveCamera,
    timeSec: number,
    dt: number,
    normalCamPos: THREE.Vector3,
    normalLookAt: THREE.Vector3,
    normalFov: number
  ): boolean {
    const pitVis = physics.getPlayerPitVisualState();
    const playerComp = physics.carMeshComponents[0];
    if (!pitVis || !playerComp) {
      this.camBlend = 0;
      return false;
    }

    const phase = pitVis.phase;
    if (phase !== this.lastPhase) {
      if (phase === 'entering' || phase === 'none' || phase === 'requested' || phase === 'jacking') {
        this.swappedCorners[0] = false;
        this.swappedCorners[1] = false;
        this.swappedCorners[2] = false;
        this.swappedCorners[3] = false;
      }
      this.lastPhase = phase;
    }

    // 1) Synchronize each individual car wheel independently using staggered corner timings
    if (phase === 'servicing') {
      const p = pitVis.serviceProgress;
      for (let wi = 0; wi < 4; wi++) {
        const cp = getPitCornerProgress(p, wi);
        const hideThisWheel = cp >= 0.22 && cp < 0.70;
        this.setSingleWheelTireVisible(playerComp, wi, !hideThisWheel);
        if (cp >= 0.68 && !this.swappedCorners[wi]) {
          setCarWheelCompoundVisual(playerComp, wi, pitVis.newCompound);
          this.swappedCorners[wi] = true;
        }
      }
      // Visual chassis suspension lift + rebound settle synced with front/rear jacks
      const jackHold =
        p < 0.80 ? 1 : 1 - THREE.MathUtils.smoothstep((p - 0.80) / 0.12, 0, 1);
      const dropBounce =
        p >= 0.88 && p <= 0.98
          ? -Math.sin(((p - 0.88) / 0.10) * Math.PI) * 0.02
          : 0;
      playerComp.chassisGroup.position.y += jackHold * 0.032 + dropBounce;
    } else {
      this.setWheelTiresVisible(playerComp, true);
      if (phase === 'jacking') {
        const jackHold = THREE.MathUtils.smoothstep(pitVis.jackProgress, 0.08, 0.95);
        playerComp.chassisGroup.position.y += jackHold * 0.032;
      }
    }

    // 2) Determine Monoposto broadcast camera engagement window
    const wantsPitCam =
      (phase === 'entering' && pitVis.entryRemainingM <= 18) ||
      phase === 'jacking' ||
      phase === 'servicing' ||
      (phase === 'exiting' && pitVis.exitElapsed < 1.35);

    this.camBlend = THREE.MathUtils.damp(
      this.camBlend,
      wantsPitCam ? 1 : 0,
      wantsPitCam ? 5.8 : 4.0,
      dt
    );

    if (this.camBlend <= 0.004) {
      this.camBlend = 0;
      this._camInitialized = false;
      return false;
    }

    // 3) Compute Monoposto pit broadcast framing anchored on the player's pit box (or moving car on exit)
    const anchorQuat = phase === 'exiting' ? playerComp.root.quaternion : pitVis.boxQuat;
    const anchorPos = phase === 'exiting' ? playerComp.root.position : pitVis.boxCenter;

    this._fwd.set(0, 0, 1).applyQuaternion(anchorQuat).normalize();
    this._right.set(1, 0, 0).applyQuaternion(anchorQuat).normalize();

    let sideOffset = 3.4;
    let fwdOffset = 3.1;
    let heightOffset = 1.56;
    let lookFwdOffset = 0.42;
    let lookUpOffset = 0.45;
    let targetPitFov = 49;

    if (phase === 'entering') {
      const approachU = THREE.MathUtils.clamp(1 - pitVis.entryRemainingM / 18, 0, 1);
      sideOffset = THREE.MathUtils.lerp(3.25, 3.42, approachU);
      fwdOffset = THREE.MathUtils.lerp(4.25, 3.2, approachU);
      heightOffset = THREE.MathUtils.lerp(1.78, 1.58, approachU);
      lookFwdOffset = THREE.MathUtils.lerp(0.1, 0.42, approachU);
      lookUpOffset = 0.48;
      targetPitFov = THREE.MathUtils.lerp(52, 49, approachU);
    } else if (phase === 'jacking') {
      const j = pitVis.jackProgress;
      sideOffset = THREE.MathUtils.lerp(3.42, 3.48, j);
      fwdOffset = THREE.MathUtils.lerp(3.2, 2.95, j);
      heightOffset = THREE.MathUtils.lerp(1.58, 1.52, j);
      lookFwdOffset = 0.45;
      lookUpOffset = 0.44;
      targetPitFov = 48;
    } else if (phase === 'servicing') {
      const p = pitVis.serviceProgress;
      const inGun = p < 0.24 || (p >= 0.74 && p <= 0.88);
      const gunVibX = inGun ? Math.sin(timeSec * 52) * 0.014 : 0;
      const gunVibY = inGun ? Math.cos(timeSec * 68) * 0.011 : 0;
      sideOffset = THREE.MathUtils.lerp(3.48, 3.12, p) + gunVibX;
      fwdOffset = THREE.MathUtils.lerp(2.95, 2.05, p);
      heightOffset = THREE.MathUtils.lerp(1.52, 1.44, p) + gunVibY;
      lookFwdOffset = THREE.MathUtils.lerp(0.45, 0.25, p);
      lookUpOffset = 0.42;
      targetPitFov = THREE.MathUtils.lerp(48, 46.5, p);
    } else if (phase === 'exiting') {
      const eU = THREE.MathUtils.clamp(pitVis.exitElapsed / 1.35, 0, 1);
      sideOffset = THREE.MathUtils.lerp(3.05, 1.45, eU);
      fwdOffset = THREE.MathUtils.lerp(1.85, -3.5, eU);
      heightOffset = THREE.MathUtils.lerp(1.48, 2.25, eU);
      lookFwdOffset = THREE.MathUtils.lerp(0.55, 2.2, eU);
      lookUpOffset = THREE.MathUtils.lerp(0.45, 0.75, eU);
      targetPitFov = THREE.MathUtils.lerp(48, 60, eU);
    }

    this._pitPos
      .copy(anchorPos)
      .addScaledVector(this._right, sideOffset)
      .addScaledVector(this._fwd, fwdOffset)
      .addScaledVector(this._up, heightOffset);
    this._pitLook
      .copy(anchorPos)
      .addScaledVector(this._fwd, lookFwdOffset)
      .addScaledVector(this._up, lookUpOffset);

    if (!this._camInitialized) {
      this._currPitPos.copy(this._pitPos);
      this._currPitLook.copy(this._pitLook);
      this._camInitialized = true;
    } else {
      const camAlpha = 1 - Math.exp(-9.5 * dt);
      this._currPitPos.lerp(this._pitPos, camAlpha);
      this._currPitLook.lerp(this._pitLook, camAlpha);
    }

    const w = THREE.MathUtils.smoothstep(this.camBlend, 0, 1);
    this._blendedPos.copy(normalCamPos).lerp(this._currPitPos, w);
    this._blendedLook.copy(normalLookAt).lerp(this._currPitLook, w);

    camera.position.copy(this._blendedPos);
    camera.fov = THREE.MathUtils.lerp(normalFov, targetPitFov, w);
    camera.updateProjectionMatrix();
    camera.lookAt(this._blendedLook);
    return true;
  }
}

// ============================================================
// POST-RACE 3D MONOPOSTO F1 PODIUM CEREMONY (ELEVATED TERRACE + PARC FERMÉ + FLAGS)
// ============================================================

interface PhotographerRig {
  root: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  flashMesh: THREE.Mesh;
  nextFlashAt: number;
  flashGlow: number;
}

interface ChampagneParticle {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  sourceIdx: number;
}

interface WavingFlagItem {
  geo: THREE.PlaneGeometry;
  baseZ: Float32Array;
  phase: number;
}

interface PodiumModularPivots {
  upperBodyPivot?: THREE.Group | null;
  headMountPivot?: THREE.Group | null;
  forearmLPivot?: THREE.Group | null; // on rig.armR (+X)
  forearmRPivot?: THREE.Group | null; // on rig.armL (-X)
  kneeLPivot?: THREE.Group | null;    // on rig.legR (+X)
  kneeRPivot?: THREE.Group | null;    // on rig.legL (-X)
}

export class PodiumCeremony3D {
  public readonly group = new THREE.Group();
  private scene: THREE.Scene;
  private elapsed = 0;
  private topCars: CarState[] = [];
  private topCarIndices: number[] = [];
  private driverRigs: WalkableCharacterRig[] = [];
  private driverStartPos: THREE.Vector3[] = [];
  private driverStairMidPos: THREE.Vector3[] = [];
  private driverPlinthPos: THREE.Vector3[] = [];
  private driverStepHeights = [0.92, 0.58, 0.40]; // P1, P2, P3
  private readonly TERRACE_Y = 1.68;

  // Hand sockets attached to real elbow/forearm pivots (or procedural wrists) for zero-drift props
  private driverHandSocketsR: THREE.Group[] = [];
  private driverHandSocketsL: THREE.Group[] = [];
  private awardGripXOffsets = [2.25, 2.25, 2.25];
  private bottleGripXOffsets = [1.45, 1.45, 1.45];

  private presenterRig: {
    root: THREE.Group;
    armL: THREE.Group;
    armR: THREE.Group;
    head: THREE.Group;
    torso: THREE.Group;
  } | null = null;
  private presenterTablePos = new THREE.Vector3(2.85, 1.68, 0.85);

  private interviewerRig: {
    root: THREE.Group;
    armL: THREE.Group;
    armR: THREE.Group;
    head: THREE.Group;
    torso: THREE.Group;
  } | null = null;
  private interviewerBasePos = new THREE.Vector3(-2.85, 1.68, 1.05);

  private awardGroups: THREE.Group[] = []; // [0]=P1 gold, [1]=P2 silver, [2]=P3 bronze
  private awardTableSlots: THREE.Vector3[] = [];
  private awardDelivered = [false, false, false];
  private champagneBottles: THREE.Group[] = [];
  private champagneDelivered = false;
  private wavingFlags: WavingFlagItem[] = [];

  private photographers: PhotographerRig[] = [];
  private flashLight: THREE.PointLight;
  private canopySpotLight: THREE.PointLight;
  private manualBurstTimer = 0;

  // Lightweight pooled InstancedMesh champagne spray (zero GC)
  private sprayMesh: THREE.InstancedMesh;
  private sprayParticles: ChampagneParticle[] = [];
  private readonly MAX_SPRAY = 120;
  private sprayEmitAccum = 0;
  private _sprayDummy = new THREE.Object3D();

  // Stage origin transform
  private stageOrigin = new THREE.Vector3();
  private stageForward = new THREE.Vector3();
  private stageRight = new THREE.Vector3();
  private extraTextures: THREE.Texture[] = [];

  // Saved original car positions/visibility for clean Replay restoration
  private savedCarsState: {
    pos: THREE.Vector3;
    quat: THREE.Quaternion;
    visible: boolean;
    pilotVisible: boolean;
  }[] = [];

  // Reusable zero-GC math scratch helpers
  private _camPos = new THREE.Vector3();
  private _camLook = new THREE.Vector3();
  private _worldTarget = new THREE.Vector3();
  private _trackPt = new THREE.Vector3();
  private _trackTan = new THREE.Vector3();
  private _trackRight = new THREE.Vector3();
  private _trackNorm = new THREE.Vector3();
  private _tmpPos = new THREE.Vector3();
  private _tmpDir = new THREE.Vector3();
  private _tmpQuat = new THREE.Quaternion();
  private _tmpGripQuat = new THREE.Quaternion();
  private _groupQuatInv = new THREE.Quaternion();
  private _eulerScratch = new THREE.Euler();

  constructor(
    scene: THREE.Scene,
    physics: PhysicsEngine,
    trackData: TrackData,
    forecast: RaceWeatherForecast,
    options?: { animateBackgroundCharacters?: boolean }
  ) {
    this.scene = scene;

    // 1. Identify REAL Top 3 Finishers sorted by finishPosition
    const ranked = physics.cars
      .map((car, index) => ({ car, index }))
      .sort((a, b) => a.car.finishPosition - b.car.finishPosition);

    this.topCars = ranked.slice(0, 3).map((r) => r.car);
    this.topCarIndices = ranked.slice(0, 3).map((r) => r.index);

    // Save original track car states so Replay restores them cleanly
    this.savedCarsState = physics.carMeshComponents.map((comp) => ({
      pos: comp.root.position.clone(),
      quat: comp.root.quaternion.clone(),
      visible: comp.root.visible,
      pilotVisible: comp.pilotGroup.visible,
    }));

    // 2. Anchor Podium Stage cleanly on main straight just past the start/finish gantry
    sampleTrackFrameInto(
      trackData,
      0.016,
      this._trackPt,
      this._trackTan,
      this._trackRight,
      this._trackNorm
    );
    this.stageOrigin.copy(this._trackPt);
    this.stageForward.copy(this._trackTan).normalize();
    this.stageRight.copy(this._trackRight).normalize();

    const zAxis = this.stageForward.clone();
    const xAxis = new THREE.Vector3().crossVectors(this._trackNorm, zAxis).normalize();
    const yAxis = new THREE.Vector3().crossVectors(zAxis, xAxis).normalize();
    const rotMat = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis);

    this.group.position.copy(this.stageOrigin);
    this.group.quaternion.setFromRotationMatrix(rotMat);
    this.group.updateMatrixWorld(true);

    const topSpecs = this.topCars.map((car) => physics.resolveDriverVisualSpec(car));

    // 3. Build MONOPOSTO F1 Elevated Podium Complex + Ground Parc Fermé Pad
    const carbonMat = new THREE.MeshStandardMaterial({
      color: '#0b1120',
      roughness: 0.72,
      metalness: 0.16,
    });
    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.36,
      metalness: 0.62,
    });
    const brushedAluMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      roughness: 0.24,
      metalness: 0.85,
    });
    const crimsonCarpetMat = new THREE.MeshStandardMaterial({
      color: '#7f1d1d',
      roughness: 0.88,
      metalness: 0.02,
    });
    const redLedMat = new THREE.MeshStandardMaterial({
      color: '#ef4444',
      emissive: '#dc2626',
      emissiveIntensity: 0.9,
      roughness: 0.25,
    });
    const goldLedMat = new THREE.MeshStandardMaterial({
      color: '#facc15',
      emissive: '#f59e0b',
      emissiveIntensity: 0.85,
      roughness: 0.25,
    });
    const glassRailMat = new THREE.MeshStandardMaterial({
      color: '#bae6fd',
      transparent: true,
      opacity: 0.2,
      roughness: 0.08,
      metalness: 0.12,
      depthWrite: false,
    });

    // Ground Parc Fermé Apron
    const groundApron = new THREE.Mesh(
      new THREE.BoxGeometry(13.8, 0.08, 12.0),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.84, metalness: 0.06 })
    );
    groundApron.position.set(0, -0.02, 1.5);
    groundApron.receiveShadow = true;
    this.group.add(groundApron);

    // Painted Parc Fermé bay lines on tarmac below terrace
    const bayLineMat = new THREE.MeshBasicMaterial({ color: '#e2e8f0' });
    [-4.25, 0, 4.25].forEach((bx, bIdx) => {
      const bz = bIdx === 0 ? 4.2 : 3.6;
      const lineL = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 4.2), bayLineMat);
      lineL.rotation.x = -Math.PI / 2;
      lineL.position.set(bx - 1.15, 0.026, bz);
      const lineR = lineL.clone();
      lineR.position.x = bx + 1.15;
      const lineFront = new THREE.Mesh(new THREE.PlaneGeometry(2.38, 0.08), bayLineMat);
      lineFront.rotation.x = -Math.PI / 2;
      lineFront.position.set(bx, 0.026, bz + 2.1);
      this.group.add(lineL, lineR, lineFront);
    });

    // Elevated Podium Undercroft & Support Columns
    const undercroft = new THREE.Mesh(new THREE.BoxGeometry(9.4, 1.52, 3.6), carbonMat);
    undercroft.position.set(0, 0.78, -0.75);
    undercroft.castShadow = true;
    undercroft.receiveShadow = true;
    this.group.add(undercroft);

    // 4 Front Structural Support Columns framing the cantilevered balcony
    [-4.3, -1.9, 1.9, 4.3].forEach((cx) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.62, 0.28), brushedAluMat);
      col.position.set(cx, 0.82, 1.48);
      col.castShadow = true;
      const baseFoot = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.44), darkMetalMat);
      baseFoot.position.set(cx, 0.08, 1.48);
      this.group.add(col, baseFoot);
    });

    // Cantilevered Balcony Terrace Deck (y top = 1.68)
    const terraceDeck = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.16, 4.45), darkMetalMat);
    terraceDeck.position.set(0, this.TERRACE_Y - 0.1, -0.42);
    terraceDeck.receiveShadow = true;
    terraceDeck.castShadow = true;
    this.group.add(terraceDeck);

    // Monoposto Illuminated Front Fascia Banner across balcony edge
    const fasciaTex = createMonopostoFasciaTexture(trackData.theme.name);
    this.extraTextures.push(fasciaTex);
    const frontFascia = new THREE.Mesh(
      new THREE.PlaneGeometry(9.5, 0.52),
      new THREE.MeshStandardMaterial({
        map: fasciaTex,
        emissiveMap: fasciaTex,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 0.34,
        roughness: 0.32,
      })
    );
    frontFascia.position.set(0, this.TERRACE_Y - 0.26, 1.825);
    this.group.add(frontFascia);

    const underLedStrip = new THREE.Mesh(new THREE.BoxGeometry(9.7, 0.05, 0.06), redLedMat);
    underLedStrip.position.set(0, this.TERRACE_Y - 0.02, 1.82);
    this.group.add(underLedStrip);

    // Championship Carpet on Terrace
    const carpet = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.03, 3.8), crimsonCarpetMat);
    carpet.position.set(0, this.TERRACE_Y - 0.005, -0.32);
    carpet.receiveShadow = true;
    this.group.add(carpet);

    // Side & Front Glass Balustrade (left & right wings + low center sightline glass so 1/2/3 stay clear!)
    const buildBalustradeSegment = (x1: number, z1: number, x2: number, z2: number, height = 0.72) => {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      const midX = (x1 + x2) * 0.5;
      const midZ = (z1 + z2) * 0.5;
      const yaw = Math.atan2(dx, dz);

      const glass = new THREE.Mesh(new THREE.BoxGeometry(0.03, height - 0.1, len), glassRailMat);
      glass.position.set(midX, this.TERRACE_Y + height * 0.5, midZ);
      glass.rotation.y = yaw;

      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, len, 10), brushedAluMat);
      rail.rotation.x = Math.PI / 2;
      const railHolder = new THREE.Group();
      railHolder.position.set(midX, this.TERRACE_Y + height, midZ);
      railHolder.rotation.y = yaw;
      railHolder.add(rail);

      const pA = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, height, 8), brushedAluMat);
      pA.position.set(x1, this.TERRACE_Y + height * 0.5, z1);
      const pB = pA.clone();
      pB.position.set(x2, this.TERRACE_Y + height * 0.5, z2);
      this.group.add(glass, railHolder, pA, pB);
    };
    buildBalustradeSegment(-4.78, 1.72, -2.15, 1.72, 0.68);
    buildBalustradeSegment(2.15, 1.72, 4.78, 1.72, 0.68);
    buildBalustradeSegment(-2.15, 1.72, 2.15, 1.72, 0.34); // Low crystal press ledge in center
    buildBalustradeSegment(-4.78, -2.55, -4.78, 1.72, 0.76);
    buildBalustradeSegment(4.78, -2.55, 4.78, 1.72, 0.76);

    // Rear Championship Access Staircase rising from tarmac to Terrace
    const numStairs = 7;
    for (let s = 0; s < numStairs; s++) {
      const frac = (s + 1) / numStairs;
      const stepY = frac * this.TERRACE_Y;
      const stepZ = -4.25 + frac * 1.75;
      const stepMesh = new THREE.Mesh(
        new THREE.BoxGeometry(4.4, 0.24, 0.32),
        darkMetalMat
      );
      stepMesh.position.set(0, stepY - 0.12, stepZ);
      stepMesh.receiveShadow = true;
      const stepTrim = new THREE.Mesh(new THREE.BoxGeometry(4.42, 0.03, 0.05), goldLedMat);
      stepTrim.position.set(0, stepY - 0.01, stepZ - 0.14);
      this.group.add(stepMesh, stepTrim);
    }

    // 4. Illuminated Monoposto Backdrop LED Wall + Central Entrance Tunnel + Overhead Canopy
    const backdropTex = createPodiumBackdropTexture(
      trackData.theme.name,
      this.topCars.map((c) => c.name.replace(' (Você)', '')),
      forecast.weatherLabel,
      topSpecs.map((s) => s.suitColor)
    );
    this.extraTextures.push(backdropTex);

    // Upper wide LED championship banner mounted cleanly above entrance portal
    const backdropHeaderFrame = new THREE.Mesh(new THREE.BoxGeometry(8.35, 2.05, 0.26), carbonMat);
    backdropHeaderFrame.position.set(0, this.TERRACE_Y + 3.02, -2.02);
    backdropHeaderFrame.castShadow = true;

    const backdropScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(8.05, 1.92),
      new THREE.MeshStandardMaterial({
        map: backdropTex,
        emissiveMap: backdropTex,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 0.34,
        roughness: 0.32,
      })
    );
    backdropScreen.position.set(0, this.TERRACE_Y + 3.02, -1.88);
    this.group.add(backdropHeaderFrame, backdropScreen);

    // Two Lower Carbon Backdrop Wings flanking a 2.8m-wide Center Podium Entrance Tunnel
    [-2.8, 2.8].forEach((wx) => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(2.75, 2.02, 0.24), carbonMat);
      wing.position.set(wx, this.TERRACE_Y + 1.01, -2.02);
      const wingBar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.96, 0.06), redLedMat);
      wingBar.position.set(wx > 0 ? wx - 1.32 : wx + 1.32, this.TERRACE_Y + 1.01, -1.88);
      const wingAccent = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.08, 0.04), goldLedMat);
      wingAccent.position.set(wx, this.TERRACE_Y + 1.94, -1.88);
      this.group.add(wing, wingBar, wingAccent);
    });

    // Overhead Canopy Roof + Brushed Steel Pylons (Monoposto F1 Podium Gantry)
    const canopyY = this.TERRACE_Y + 4.18;
    [-4.35, 4.35].forEach((px) => {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.24, 4.28, 0.36), brushedAluMat);
      pylon.position.set(px, this.TERRACE_Y + 2.12, -1.92);
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 3.6), darkMetalMat);
      brace.position.set(px, canopyY - 0.06, -0.3);
      this.group.add(pylon, brace);
    });

    const canopyRoof = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.26, 3.85), carbonMat);
    canopyRoof.position.set(0, canopyY, -0.26);
    canopyRoof.castShadow = true;
    const canopyFrontTrim = new THREE.Mesh(new THREE.BoxGeometry(9.45, 0.08, 0.1), redLedMat);
    canopyFrontTrim.position.set(0, canopyY - 0.06, 1.66);
    this.group.add(canopyRoof, canopyFrontTrim);

    // 4 Downlight Fixtures inside Canopy Ceiling
    const lampMat = new THREE.MeshStandardMaterial({
      color: '#fef9c3',
      emissive: '#fef08a',
      emissiveIntensity: 1.4,
      roughness: 0.18,
    });
    [-2.7, -0.9, 0.9, 2.7].forEach((lx) => {
      const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.1, 12), darkMetalMat);
      housing.position.set(lx, canopyY - 0.16, 0.25);
      const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.13, 12), lampMat);
      bulb.rotation.x = Math.PI / 2;
      bulb.position.set(lx, canopyY - 0.215, 0.25);
      this.group.add(housing, bulb);
    });

    // Overhead warm key light illuminating drivers (zero shadow casting for 60 FPS)
    this.canopySpotLight = new THREE.PointLight('#fffbeb', 3.4, 12, 1.4);
    this.canopySpotLight.position.set(0, canopyY - 0.35, 0.65);
    this.group.add(this.canopySpotLight);

    // 5. Three Animated National Flags Behind Top-3 Drivers (P2 left, P1 tall center, P3 right)
    const flagSlotConfigs = [
      { rankIdx: 0, x: 0, topY: this.TERRACE_Y + 3.82, z: -1.32 },
      { rankIdx: 1, x: -1.78, topY: this.TERRACE_Y + 3.48, z: -1.32 },
      { rankIdx: 2, x: 1.78, topY: this.TERRACE_Y + 3.48, z: -1.32 },
    ];
    flagSlotConfigs.forEach((fCfg) => {
      const car = this.topCars[fCfg.rankIdx];
      const spec = topSpecs[fCfg.rankIdx];
      if (!car || !spec) return;
      const flagInfo = resolveDriverFlagInfo(
        car,
        spec.customDriver?.flagColors,
        spec.customDriver?.countryCode,
        spec.suitColor,
        spec.secondaryColor
      );
      const flagTex = createDriverFlagTexture(flagInfo.flagColors, flagInfo.code);
      this.extraTextures.push(flagTex);

      const mast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.026, fCfg.topY - this.TERRACE_Y + 0.15, 8),
        brushedAluMat
      );
      mast.position.set(fCfg.x - 0.48, (this.TERRACE_Y + fCfg.topY) * 0.5, fCfg.z);
      const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.98, 8), brushedAluMat);
      crossbar.rotation.z = Math.PI / 2;
      crossbar.position.set(fCfg.x, fCfg.topY + 0.04, fCfg.z);

      const flagGeo = new THREE.PlaneGeometry(0.92, 0.58, 10, 4);
      const posAttr = flagGeo.attributes.position;
      const baseZ = new Float32Array(posAttr.count);
      for (let i = 0; i < posAttr.count; i++) {
        baseZ[i] = posAttr.getZ(i);
      }
      const flagMesh = new THREE.Mesh(
        flagGeo,
        new THREE.MeshStandardMaterial({
          map: flagTex,
          roughness: 0.65,
          side: THREE.DoubleSide,
        })
      );
      flagMesh.position.set(fCfg.x, fCfg.topY - 0.27, fCfg.z);
      this.group.add(mast, crossbar, flagMesh);
      this.wavingFlags.push({ geo: flagGeo, baseZ, phase: fCfg.rankIdx * 1.4 });
    });

    // 6. 3-Tier Monoposto Championship Plinths (`1`, `2`, `3`) on Elevated Terrace
    const stepConfigs = [
      { rankIdx: 0, x: 0, h: 0.92, w: 1.56, d: 1.38, accent: '#fbbf24', label: '1' },
      { rankIdx: 1, x: -1.68, h: 0.58, w: 1.4, d: 1.28, accent: '#e2e8f0', label: '2' },
      { rankIdx: 2, x: 1.68, h: 0.4, w: 1.4, d: 1.28, accent: '#d97706', label: '3' },
    ];
    const plinthBodyMat = new THREE.MeshStandardMaterial({
      color: '#111827',
      roughness: 0.42,
      metalness: 0.28,
    });

    stepConfigs.forEach((cfg) => {
      const baseY = this.TERRACE_Y;
      const block = new THREE.Mesh(new THREE.BoxGeometry(cfg.w, cfg.h, cfg.d), plinthBodyMat);
      block.position.set(cfg.x, baseY + cfg.h * 0.5, -0.18);
      block.castShadow = true;
      block.receiveShadow = true;

      const capMat = new THREE.MeshStandardMaterial({
        color: cfg.accent,
        metalness: 0.78,
        roughness: 0.22,
      });
      const topCap = new THREE.Mesh(new THREE.BoxGeometry(cfg.w + 0.08, 0.06, cfg.d + 0.08), capMat);
      topCap.position.set(cfg.x, baseY + cfg.h, -0.18);

      const ledRim = new THREE.Mesh(
        new THREE.BoxGeometry(cfg.w + 0.1, 0.025, cfg.d + 0.1),
        new THREE.MeshStandardMaterial({
          color: cfg.accent,
          emissive: cfg.accent,
          emissiveIntensity: 0.65,
          roughness: 0.25,
        })
      );
      ledRim.position.set(cfg.x, baseY + cfg.h - 0.04, -0.18);

      const car = this.topCars[cfg.rankIdx];
      const spec = topSpecs[cfg.rankIdx];
      const dName = car ? car.name.replace(' (Você)', '') : `Driver ${cfg.label}`;
      const numTex = createPlinthNumberTex(cfg.label, cfg.accent, dName, spec?.carNumber);
      this.extraTextures.push(numTex);
      const frontPlate = new THREE.Mesh(
        new THREE.PlaneGeometry(0.76, Math.min(0.68, cfg.h * 0.84)),
        new THREE.MeshStandardMaterial({
          map: numTex,
          emissiveMap: numTex,
          emissive: new THREE.Color('#ffffff'),
          emissiveIntensity: 0.18,
          roughness: 0.34,
        })
      );
      frontPlate.position.set(cfg.x, baseY + cfg.h * 0.48, -0.18 + cfg.d * 0.5 + 0.014);

      const rearStep = new THREE.Mesh(new THREE.BoxGeometry(0.95, cfg.h * 0.48, 0.48), plinthBodyMat);
      rearStep.position.set(cfg.x, baseY + cfg.h * 0.24, -0.18 - cfg.d * 0.5 - 0.24);
      rearStep.receiveShadow = true;

      this.group.add(block, topCap, ledRim, frontPlate, rearStep);

      this.driverPlinthPos[cfg.rankIdx] = new THREE.Vector3(cfg.x, baseY + cfg.h + 0.03, -0.18);
      this.driverStairMidPos[cfg.rankIdx] = new THREE.Vector3(cfg.x * 0.42, baseY + 0.02, -1.38);
      this.driverStartPos[cfg.rankIdx] = new THREE.Vector3(cfg.x * 0.28, 0.12, -3.75);
      this.driverStepHeights[cfg.rankIdx] = cfg.h;
    });

    // 7. Awards Presentation Table on Right Side of Terrace
    const tableLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.13, 0.82, 12), darkMetalMat);
    tableLeg.position.set(3.25, this.TERRACE_Y + 0.41, 0.72);
    const tableTop = new THREE.Mesh(
      new THREE.BoxGeometry(1.12, 0.07, 0.72),
      new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.7 })
    );
    tableTop.position.set(3.25, this.TERRACE_Y + 0.84, 0.72);
    tableTop.castShadow = true;
    this.group.add(tableLeg, tableTop);

    // Build Individual Trophies + Medals (P1 Gold, P2 Silver, P3 Bronze)
    const tiers: ('gold' | 'silver' | 'bronze')[] = ['gold', 'silver', 'bronze'];
    this.awardTableSlots = [
      new THREE.Vector3(3.25, this.TERRACE_Y + 0.88, 0.72),
      new THREE.Vector3(2.94, this.TERRACE_Y + 0.88, 0.78),
      new THREE.Vector3(3.56, this.TERRACE_Y + 0.88, 0.78),
    ];
    tiers.forEach((tier, idx) => {
      const awardPair = new THREE.Group();
      const { trophyGroup } = buildChampionshipTrophy(tier);
      const { medalGroup } = buildAwardMedal(tier);
      medalGroup.position.set(0.16, 0.16, 0.08);
      awardPair.add(trophyGroup, medalGroup);
      awardPair.position.copy(this.awardTableSlots[idx]);
      this.group.add(awardPair);
      this.awardGroups[idx] = awardPair;
    });

    // 8. Build Champagne Bottles on P1/P2/P3 Plinth Corners
    const bottleMat = new THREE.MeshStandardMaterial({
      color: '#14532d',
      roughness: 0.16,
      metalness: 0.18,
    });
    const foilMat = new THREE.MeshStandardMaterial({
      color: '#facc15',
      metalness: 0.86,
      roughness: 0.2,
    });
    [0, 1, 2].forEach((rankIdx) => {
      const bGroup = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.048, 0.24, 10), bottleMat);
      body.position.y = 0.12;
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.042, 0.12, 10), foilMat);
      neck.position.y = 0.3;
      bGroup.add(body, neck);
      const plinth = this.driverPlinthPos[rankIdx];
      bGroup.position.set(plinth.x - 0.42, plinth.y, plinth.z + 0.36);
      this.group.add(bGroup);
      this.champagneBottles.push(bGroup);
    });

    // 9. Build REAL Top-3 Drivers + Hand Sockets for Trophy & Champagne
    const shadowTex = createSoftShadowTex();
    this.extraTextures.push(shadowTex);
    const contactShadowGeo = new THREE.PlaneGeometry(0.95, 0.95);
    const contactShadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    });

    const createHandSocket = (
      rig: WalkableCharacterRig,
      side: 'R' | 'L'
    ): THREE.Group => {
      this.group.updateMatrixWorld(true);
      const pivots = rig.root.userData?.glbModularPivots as PodiumModularPivots | undefined;
      const armRef = side === 'R' ? rig.armR : rig.armL;
      const elbowFallback = armRef.userData?.elbowPivot as THREE.Object3D | undefined;
      const targetPivot =
        side === 'R'
          ? pivots?.forearmLPivot || elbowFallback || rig.armR
          : pivots?.forearmRPivot || elbowFallback || rig.armL;

      const anchorWorld = new THREE.Vector3();
      let foundGlove = false;
      const gloveCenterLocal = armRef.userData?.gloveCenterLocal as THREE.Vector3 | undefined;
      if (gloveCenterLocal && targetPivot === elbowFallback) {
        anchorWorld.copy(gloveCenterLocal);
        targetPivot.localToWorld(anchorWorld);
        foundGlove = true;
      } else if (pivots?.forearmLPivot || pivots?.forearmRPivot) {
        let lowestMesh: THREE.Mesh | null = null;
        let lowestY = Infinity;
        targetPivot.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh) return;
          const b = new THREE.Box3().setFromObject(m, true);
          if (b.isEmpty()) return;
          if (m.name.toLowerCase().includes('glove') || (m.parent && m.parent.name.toLowerCase().includes('glove'))) {
            b.getCenter(anchorWorld);
            foundGlove = true;
          } else if (!foundGlove && b.min.y < lowestY) {
            lowestY = b.min.y;
            lowestMesh = m;
          }
        });
        if (!foundGlove && lowestMesh) {
          new THREE.Box3().setFromObject(lowestMesh, true).getCenter(anchorWorld);
          foundGlove = true;
        }
      }

      if (!foundGlove) {
        if (targetPivot !== armRef) {
          anchorWorld.set(side === 'R' ? 0.01 : -0.01, -0.27, 0.02);
        } else {
          anchorWorld.set(side === 'R' ? 0.03 : -0.03, -0.49, 0.05);
        }
        targetPivot.localToWorld(anchorWorld);
      }

      const socket = new THREE.Group();
      socket.name = `podium_hand_socket_${side}`;
      socket.position.copy(anchorWorld);
      socket.quaternion.copy(this.group.quaternion);
      this.group.add(socket);
      socket.updateMatrixWorld(true);
      targetPivot.attach(socket);
      return socket;
    };

    this.topCars.forEach((car, rankIdx) => {
      const spec = topSpecs[rankIdx];
      const driverLivery = resolveCarTeamLivery(physics, car);
      const rig = buildWalkingCharacter3D({
        suitColor: spec.suitColor,
        secondaryColor: spec.secondaryColor,
        isSenna: spec.isSenna,
        helmetColor: spec.helmetColor,
        carNumber: spec.carNumber,
        customDriver: spec.customDriver,
        helmetOff: true,
        hairColor: spec.hairColor,
        hairStyle: spec.hairStyle,
        skinTone: spec.skinTone,
        characterRole: 'driver',
        animState: 'walk',
        isHeroPilot: rankIdx < 3,
        teamLivery: driverLivery,
        seed: 10 + rankIdx,
      });
      const cShadow = new THREE.Mesh(contactShadowGeo, contactShadowMat);
      cShadow.rotation.x = -Math.PI / 2;
      cShadow.position.y = 0.025;
      rig.root.add(cShadow);

      rig.root.position.copy(this.driverStartPos[rankIdx]);
      rig.root.rotation.y = 0; // Walking forward (+Z) up the stairs
      this.group.add(rig.root);
      this.driverRigs.push(rig);

      this.driverHandSocketsR.push(createHandSocket(rig, 'R'));
      this.driverHandSocketsL.push(createHandSocket(rig, 'L'));
      this.awardGripXOffsets[rankIdx] = 2.25;
      this.bottleGripXOffsets[rankIdx] = 1.45;

      // Display Driver's Real Helmet on a Carbon Pedestal beside their plinth
      const plinth = this.driverPlinthPos[rankIdx];
      const standX = rankIdx === 0 ? plinth.x + 0.52 : rankIdx === 1 ? plinth.x - 0.46 : plinth.x + 0.46;
      const stand = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.14, 0.22, 14),
        new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.4 })
      );
      stand.position.set(standX, plinth.y + 0.11, plinth.z + 0.38);
      const miniHelmet = new THREE.Mesh(
        new THREE.SphereGeometry(0.155, 20, 18),
        new THREE.MeshStandardMaterial({
          color: spec.isSenna ? '#facc15' : spec.helmetColor,
          roughness: 0.18,
          metalness: 0.2,
        })
      );
      miniHelmet.position.set(standX, plinth.y + 0.34, plinth.z + 0.38);
      const miniVisor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.161, 0.161, 0.06, 18, 1, false, -0.85, 1.7),
        new THREE.MeshStandardMaterial({
          color: '#020617',
          roughness: 0.08,
          metalness: 0.35,
        })
      );
      miniVisor.position.copy(miniHelmet.position);
      const miniSeal = new THREE.Mesh(
        new THREE.TorusGeometry(0.14, 0.011, 6, 18),
        new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.78 })
      );
      miniSeal.rotation.x = Math.PI / 2;
      miniSeal.position.set(standX, plinth.y + 0.25, plinth.z + 0.38);
      this.group.add(stand, miniHelmet, miniVisor, miniSeal);
    });

    // 10. Ceremonial Presenter & Flash-Interview Reporter on Elevated Terrace
    const presenter = buildRiggedCrewPerson({
      suitColor: '#0f172a',
      accentColor: '#facc15',
      pantsColor: '#1e293b',
      skinTone: '#d99b72',
      hairColor: '#3a2618',
      hairStyle: 'swept',
      faceShape: 'angular',
      bodyType: 'athletic',
      heightScale: 1.03,
      outfitStyle: 'team_jacket',
      hasHeadset: false,
      propType: 'none',
      characterRole: 'teamPrincipal',
      animState: 'idle',
      seed: 20,
    });
    presenter.root.position.copy(this.presenterTablePos);
    presenter.root.rotation.y = -Math.PI * 0.42;
    this.group.add(presenter.root);
    this.presenterRig = presenter;

    const reporter = buildRiggedCrewPerson({
      suitColor: '#0f172a',
      accentColor: '#38bdf8',
      pantsColor: '#1e293b',
      skinTone: '#e5b08a',
      hairColor: '#1c1410',
      hairStyle: 'long',
      faceShape: 'oval',
      bodyType: 'lean',
      heightScale: 0.97,
      outfitStyle: 'press_vest',
      hasHeadset: true,
      propType: 'none',
      characterRole: 'photographer',
      animState: 'talk',
      seed: 21,
    });
    const micHost =
      (reporter.armR.userData?.elbowPivot as THREE.Group | undefined) || reporter.armR;
    const micGlove =
      micHost !== reporter.armR
        ? (reporter.armR.userData?.gloveCenterLocal as THREE.Vector3 | undefined)
        : undefined;
    const micHandle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.014, 0.19, 8),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.4, metalness: 0.4 })
    );
    micHandle.rotation.x = Math.PI * 0.32;
    const micFoam = new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 10, 8),
      new THREE.MeshStandardMaterial({ color: '#0ea5e9', roughness: 0.85 })
    );
    if (micHost !== reporter.armR) {
      const mx = micGlove?.x ?? 0.01;
      const my = (micGlove?.y ?? -0.24) + 0.02;
      const mz = (micGlove?.z ?? 0.02) + 0.06;
      micHandle.position.set(mx, my, mz);
      micFoam.position.set(mx, my + 0.08, mz + 0.07);
    } else {
      micHandle.position.set(0.02, -0.45, 0.14);
      micFoam.position.set(0.02, -0.37, 0.21);
    }
    micHost.add(micHandle, micFoam);
    reporter.root.position.copy(this.interviewerBasePos);
    reporter.root.rotation.y = Math.PI * 0.32;
    this.group.add(reporter.root);
    this.interviewerRig = reporter;

    // 11. Press Photographers in Front Below Balcony (aiming upward at elevated podium!)
    const pressPositions = [
      new THREE.Vector3(-2.15, 0.02, 2.35),
      new THREE.Vector3(0.0, 0.02, 2.25),
      new THREE.Vector3(2.15, 0.02, 2.35),
    ];
    const pressConfigs: {
      suitColor: string;
      accentColor: string;
      pantsColor: string;
      skinTone: string;
      hairColor: string;
      hairStyle: 'short' | 'buzz' | 'curly' | 'swept' | 'long';
      bodyType: 'lean' | 'athletic' | 'stocky';
      heightScale: number;
      hasCap: boolean;
    }[] = [
      {
        suitColor: '#1e293b',
        accentColor: '#f59e0b',
        pantsColor: '#334155',
        skinTone: '#dfa378',
        hairColor: '#1c1410',
        hairStyle: 'short',
        bodyType: 'stocky',
        heightScale: 0.98,
        hasCap: true,
      },
      {
        suitColor: '#334155',
        accentColor: '#38bdf8',
        pantsColor: '#0f172a',
        skinTone: '#f1c4a3',
        hairColor: '#3a2618',
        hairStyle: 'curly',
        bodyType: 'lean',
        heightScale: 1.03,
        hasCap: false,
      },
      {
        suitColor: '#1e293b',
        accentColor: '#ef4444',
        pantsColor: '#1e293b',
        skinTone: '#c6865c',
        hairColor: '#4b3621',
        hairStyle: 'swept',
        bodyType: 'athletic',
        heightScale: 1.0,
        hasCap: false,
      },
    ];
    pressPositions.forEach((pPos, idx) => {
      const pc = pressConfigs[idx];
      const pRig = buildRiggedCrewPerson({
        suitColor: pc.suitColor,
        accentColor: pc.accentColor,
        pantsColor: pc.pantsColor,
        skinTone: pc.skinTone,
        hairColor: pc.hairColor,
        hairStyle: pc.hairStyle,
        bodyType: pc.bodyType,
        heightScale: pc.heightScale,
        outfitStyle: 'press_vest',
        hasCap: pc.hasCap,
        propType: 'camera',
        characterRole: 'photographer',
        animState: 'photo',
        randomInitialYaw: true,
        seed: 30 + idx,
        isBackgroundStatic: options?.animateBackgroundCharacters === false && idx > 0,
      });
      pRig.root.position.copy(pPos);
      pRig.root.rotation.y = Math.PI + (idx - 1) * -0.22; // Facing podium up on balcony
      pRig.armR.rotation.x = -0.82;
      pRig.armL.rotation.x = -0.72;
      this.group.add(pRig.root);

      const flashMesh =
        (pRig.armR.getObjectByName('camera_flash_lens') as THREE.Mesh) ||
        new THREE.Mesh(
          new THREE.BoxGeometry(0.05, 0.05, 0.02),
          new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#ffffff', emissiveIntensity: 0 })
        );
      this.photographers.push({
        root: pRig.root,
        armL: pRig.armL,
        armR: pRig.armR,
        flashMesh,
        nextFlashAt: 1.1 + idx * 0.42,
        flashGlow: 0,
      });
    });

    // Shared fast flash PointLight (zero shadows for 60 FPS)
    this.flashLight = new THREE.PointLight('#ffffff', 0, 16, 1.4);
    this.flashLight.position.set(0, this.TERRACE_Y + 0.85, 2.2);
    this.group.add(this.flashLight);

    // 12. Parc Fermé 1 / 2 / 3 Pit-Boards Below Podium Balcony
    const pfBoards = [
      { rankIdx: 0, label: '1', accent: '#fbbf24', x: 1.05, z: 6.2 },
      { rankIdx: 1, label: '2', accent: '#e2e8f0', x: -3.2, z: 5.55 },
      { rankIdx: 2, label: '3', accent: '#d97706', x: 3.2, z: 5.55 },
    ];
    pfBoards.forEach((pb) => {
      const spec = topSpecs[pb.rankIdx];
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 1.05, 8), brushedAluMat);
      post.position.set(pb.x, 0.54, pb.z);
      const tex = createParcFermeBoardTex(pb.label, pb.accent, spec?.carNumber || pb.label);
      this.extraTextures.push(tex);
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.52, 0.05),
        new THREE.MeshStandardMaterial({
          map: tex,
          emissiveMap: tex,
          emissive: new THREE.Color('#ffffff'),
          emissiveIntensity: 0.22,
          roughness: 0.36,
        })
      );
      board.position.set(pb.x, 1.12, pb.z);
      board.rotation.y = pb.rankIdx === 1 ? 0.35 : pb.rankIdx === 2 ? -0.35 : 0.08;
      this.group.add(post, board);
    });

    // 13. Pooled InstancedMesh for High-Visibility Monoposto Champagne Spray
    const dropGeo = new THREE.SphereGeometry(0.038, 6, 6);
    const dropMat = new THREE.MeshBasicMaterial({
      color: '#fef9c3',
      transparent: true,
      opacity: 0.9,
    });
    this.sprayMesh = new THREE.InstancedMesh(dropGeo, dropMat, this.MAX_SPRAY);
    this.sprayMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.sprayMesh.frustumCulled = false;
    for (let i = 0; i < this.MAX_SPRAY; i++) {
      this.sprayParticles.push({
        pos: new THREE.Vector3(0, -10, 0),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        sourceIdx: 0,
      });
      this._sprayDummy.position.set(0, -20, 0);
      this._sprayDummy.scale.setScalar(0.001);
      this._sprayDummy.updateMatrix();
      this.sprayMesh.setMatrixAt(i, this._sprayDummy.matrix);
    }
    this.group.add(this.sprayMesh);

    // 14. Park REAL Top-3 Cars in Parc Fermé directly in front/below the Monoposto podium!
    this.applyParcFermeCars(physics);

    this.scene.add(this.group);
  }

  public applyParcFermeCars(physics: PhysicsEngine) {
    this.group.visible = true;
    const topSet = new Set(this.topCarIndices);

    physics.carMeshComponents.forEach((comp, idx) => {
      if (!topSet.has(idx)) {
        comp.root.visible = false;
        return;
      }
      comp.root.visible = true;
      comp.pilotGroup.visible = false;
    });

    // Monoposto Parc Fermé showcase directly below & in front of the elevated podium balcony
    const carSlots = [
      { lx: 0, lz: 4.15, yawOffset: 0.12 },    // P1 front-center hero bay
      { lx: -4.25, lz: 3.55, yawOffset: 0.45 }, // P2 left wing bay
      { lx: 4.25, lz: 3.55, yawOffset: -0.45 }, // P3 right wing bay
    ];

    this.topCarIndices.forEach((carIdx, rankIdx) => {
      const comp = physics.carMeshComponents[carIdx];
      const slot = carSlots[rankIdx];
      if (!comp || !slot) return;
      const worldPos = this._worldTarget
        .set(slot.lx, 0.04, slot.lz)
        .applyQuaternion(this.group.quaternion)
        .add(this.group.position);
      comp.root.position.copy(worldPos);
      comp.root.quaternion.copy(this.group.quaternion);
      comp.root.rotateY(slot.yawOffset);
    });
  }

  public restoreCarsForReplay(physics: PhysicsEngine) {
    this.group.visible = false;
    physics.carMeshComponents.forEach((comp, idx) => {
      const saved = this.savedCarsState[idx];
      if (saved) {
        comp.root.position.copy(saved.pos);
        comp.root.quaternion.copy(saved.quat);
        comp.root.visible = saved.visible;
        comp.pilotGroup.visible = saved.pilotVisible;
      }
    });
  }

  public triggerPhotoBurst() {
    this.manualBurstTimer = 1.6;
    this.photographers.forEach((p, idx) => {
      p.nextFlashAt = this.elapsed + idx * 0.12;
      p.flashGlow = 1.0;
    });
  }

  public getPhaseInfo(): { phase: PodiumCeremonyPhase; activeDriverName: string; elapsed: number } {
    if (this.elapsed < 3.4) {
      return {
        phase: 'climb',
        activeDriverName: this.topCars[0]?.name.replace(' (Você)', '') || '',
        elapsed: this.elapsed,
      };
    }
    if (this.elapsed < 5.9) {
      return {
        phase: 'award_p3',
        activeDriverName: this.topCars[2]?.name.replace(' (Você)', '') || '',
        elapsed: this.elapsed,
      };
    }
    if (this.elapsed < 8.5) {
      return {
        phase: 'award_p2',
        activeDriverName: this.topCars[1]?.name.replace(' (Você)', '') || '',
        elapsed: this.elapsed,
      };
    }
    if (this.elapsed < 11.5) {
      return {
        phase: 'award_p1',
        activeDriverName: this.topCars[0]?.name.replace(' (Você)', '') || '',
        elapsed: this.elapsed,
      };
    }
    return {
      phase: 'celebration',
      activeDriverName: this.topCars[0]?.name.replace(' (Você)', '') || '',
      elapsed: this.elapsed,
    };
  }

  private attachAwardToDriver(awardIdx: number, rankIdx: number) {
    if (this.awardDelivered[awardIdx]) return;
    this.awardDelivered[awardIdx] = true;
  }

  private attachChampagneToDrivers() {
    if (this.champagneDelivered) return;
    this.champagneDelivered = true;
  }

  private syncPropToHandSocket(
    prop: THREE.Object3D | undefined,
    socket: THREE.Group | undefined,
    gripPitchX: number,
    gripRollZ = 0
  ) {
    if (!prop || !socket) return;
    socket.updateWorldMatrix(true, false);
    socket.getWorldPosition(this._tmpPos);
    this.group.worldToLocal(this._tmpPos);
    prop.position.copy(this._tmpPos);

    socket.getWorldQuaternion(this._tmpQuat);
    this._tmpQuat.premultiply(this._groupQuatInv);
    this._eulerScratch.set(gripPitchX, 0, gripRollZ, 'XYZ');
    this._tmpGripQuat.setFromEuler(this._eulerScratch);
    this._tmpQuat.multiply(this._tmpGripQuat);
    prop.quaternion.copy(this._tmpQuat);
  }

  public update(
    dt: number,
    timeSec: number,
    camera: THREE.PerspectiveCamera,
    camMode: PodiumCameraMode
  ) {
    this.elapsed += dt;
    this.manualBurstTimer = Math.max(0, this.manualBurstTimer - dt);
    const t = this.elapsed;

    this.group.updateWorldMatrix(true, false);
    this.group.getWorldQuaternion(this._groupQuatInv);
    this._groupQuatInv.invert();

    // Gently ripple the 3 national flags behind P1/P2/P3
    for (let f = 0; f < this.wavingFlags.length; f++) {
      const fl = this.wavingFlags[f];
      const posAttr = fl.geo.attributes.position;
      for (let i = 0; i < posAttr.count; i++) {
        const vx = posAttr.getX(i);
        const vy = posAttr.getY(i);
        const pinFactor = THREE.MathUtils.clamp((vx + 0.46) / 0.92, 0, 1);
        const wave =
          Math.sin(timeSec * 4.4 + vx * 5.2 + vy * 2.1 + fl.phase) * 0.065 * pinFactor;
        posAttr.setZ(i, fl.baseZ[i] + wave);
      }
      posAttr.needsUpdate = true;
    }

    // 1. Animate Top-3 Drivers: Stair Climb -> Trophy Salute & Applause -> Champagne Shake & Spray -> Interview
    if (t >= 11.5) {
      this.attachChampagneToDrivers();
    }
    const activeRecipientX = t < 5.9 ? 1.68 : t < 8.5 ? -1.68 : 0;

    const dampEuler = (
      obj: THREE.Object3D | null | undefined,
      tx: number,
      ty: number,
      tz: number,
      lambda = 10
    ) => {
      if (!obj) return;
      obj.rotation.x = THREE.MathUtils.damp(obj.rotation.x, tx, lambda, dt);
      obj.rotation.y = THREE.MathUtils.damp(obj.rotation.y, ty, lambda, dt);
      obj.rotation.z = THREE.MathUtils.damp(obj.rotation.z, tz, lambda, dt);
    };

    const resolveJoints = (
      root: THREE.Group,
      armL: THREE.Object3D,
      armR: THREE.Object3D,
      head: THREE.Object3D,
      torso?: THREE.Object3D
    ) => {
      type JointCache = {
        torso: THREE.Object3D;
        head: THREE.Object3D;
        armL: THREE.Object3D;
        armR: THREE.Object3D;
        elbowL: THREE.Object3D | null;
        elbowR: THREE.Object3D | null;
        legL: THREE.Object3D | null;
        legR: THREE.Object3D | null;
        kneeL: THREE.Object3D | null;
        kneeR: THREE.Object3D | null;
        ankleL: THREE.Object3D | null;
        ankleR: THREE.Object3D | null;
        isGlb: boolean;
      };
      const existing = root.userData?._podiumJoints as JointCache | undefined;
      if (existing) return existing;
      const glbPiv = root.userData?.glbModularPivots as PodiumModularPivots | undefined;
      const proc = root.userData?.procArticulated as
        | {
            torso?: THREE.Object3D;
            headGroup?: THREE.Object3D;
            armL?: THREE.Object3D;
            armR?: THREE.Object3D;
            forearmL?: THREE.Object3D;
            forearmR?: THREE.Object3D;
            legL?: THREE.Object3D;
            legR?: THREE.Object3D;
            kneeL?: THREE.Object3D;
            kneeR?: THREE.Object3D;
            ankleL?: THREE.Object3D;
            ankleR?: THREE.Object3D;
          }
        | undefined;
      const isGlb = Boolean(root.userData?.isGlbPilot);
      const cached: JointCache = {
        torso:
          glbPiv?.upperBodyPivot ||
          proc?.torso ||
          (root.userData?.torso as THREE.Object3D | undefined) ||
          torso ||
          root,
        head: glbPiv?.headMountPivot || proc?.headGroup || head,
        armL: proc?.armL || armL,
        armR: proc?.armR || armR,
        elbowL:
          glbPiv?.forearmRPivot ||
          proc?.forearmL ||
          (armL.userData?.elbowPivot as THREE.Object3D | undefined) ||
          null,
        elbowR:
          glbPiv?.forearmLPivot ||
          proc?.forearmR ||
          (armR.userData?.elbowPivot as THREE.Object3D | undefined) ||
          null,
        legL: proc?.legL || (root.userData?.legL as THREE.Object3D | undefined) || null,
        legR: proc?.legR || (root.userData?.legR as THREE.Object3D | undefined) || null,
        kneeL: glbPiv?.kneeRPivot || proc?.kneeL || null,
        kneeR: glbPiv?.kneeLPivot || proc?.kneeR || null,
        ankleL: proc?.ankleL || null,
        ankleR: proc?.ankleR || null,
        isGlb,
      };
      if (root.userData) {
        root.userData._podiumJoints = cached;
      }
      return cached;
    };

    const driveTranslatingCrewWalk = (
      root: THREE.Group,
      armL: THREE.Object3D,
      armR: THREE.Object3D,
      head: THREE.Object3D,
      torso: THREE.Object3D,
      phaseSeed: number
    ): number => {
      let ws = root.userData._walkState as
        | { prevX: number; prevZ: number; walkPhase: number; walkBlend: number }
        | undefined;
      if (!ws) {
        ws = { prevX: root.position.x, prevZ: root.position.z, walkPhase: phaseSeed, walkBlend: 0 };
        root.userData._walkState = ws;
      }
      const dx = root.position.x - ws.prevX;
      const dz = root.position.z - ws.prevZ;
      ws.prevX = root.position.x;
      ws.prevZ = root.position.z;
      const speed = Math.hypot(dx, dz) / Math.max(0.004, dt);
      const targetBlend = speed > 0.14 ? THREE.MathUtils.clamp((speed - 0.1) / 0.85, 0, 1) : 0;
      ws.walkBlend = THREE.MathUtils.damp(ws.walkBlend, targetBlend, 10, dt);
      if (ws.walkBlend > 0.02) {
        ws.walkPhase += dt * THREE.MathUtils.clamp(speed * 4.5, 4.8, 10.5);
      }
      const j = resolveJoints(root, armL, armR, head, torso);
      const w = ws.walkBlend;
      const stride = Math.sin(ws.walkPhase) * 0.44 * w;
      const lift = Math.cos(ws.walkPhase);
      if (w > 0.03) {
        dampEuler(j.legL, stride, 0, 0, 12);
        dampEuler(j.legR, -stride, 0, 0, 12);
        dampEuler(j.kneeL, Math.max(0.05, -lift * 0.52 * w), 0, 0, 12);
        dampEuler(j.kneeR, Math.max(0.05, lift * 0.52 * w), 0, 0, 12);
        dampEuler(j.ankleL, -lift * 0.14 * w, 0, 0, 12);
        dampEuler(j.ankleR, lift * 0.14 * w, 0, 0, 12);
        dampEuler(j.torso, 0.05 * w, -stride * 0.14, stride * 0.03, 10);
      } else {
        // Athletic relaxed stance when stationary
        dampEuler(j.legL, -0.04, -0.05, 0, 8);
        dampEuler(j.legR, 0.03, 0.05, 0, 8);
        dampEuler(j.kneeL, 0.08, 0, 0, 8);
        dampEuler(j.kneeR, 0.04, 0, 0, 8);
        dampEuler(j.ankleL, -0.04, 0, 0, 8);
        dampEuler(j.ankleR, -0.04, 0, 0, 8);
      }
      return w;
    };

    this.driverRigs.forEach((rig, rankIdx) => {
      const isInterviewingP1 = rankIdx === 0 && t >= 14.5;
      animateHumanExpression(rig.headGroup, timeSec, rankIdx * 1.1, isInterviewingP1);

      const j = resolveJoints(rig.root, rig.armL, rig.armR, rig.headGroup);
      const elbowR = j.elbowR;
      const elbowL = j.elbowL;
      const kneeR = j.kneeR;
      const kneeL = j.kneeL;

      const start = this.driverStartPos[rankIdx];
      const stairMid = this.driverStairMidPos[rankIdx];
      const end = this.driverPlinthPos[rankIdx];
      const stagger = (2 - rankIdx) * 0.42; // P3 enters first, P2 second, P1 Champion last
      const localClimbT = THREE.MathUtils.clamp((t - stagger) / 2.35, 0, 1);
      let driverAnimState: CharacterAnimState = 'idle';

      let targetGripPitchR = 2.25;
      let targetGripPitchL = 1.45;
      let targetGripRollL = 0;

      if (localClimbT < 1) {
        driverAnimState = 'walk';
        const stepP = localClimbT;
        if (stepP < 0.62) {
          // Climb main rear staircase from tarmac up to elevated balcony terrace
          const stairT = stepP / 0.62;
          rig.root.position.x = THREE.MathUtils.lerp(start.x, stairMid.x, stairT);
          rig.root.position.z = THREE.MathUtils.lerp(start.z, stairMid.z, stairT);
          rig.root.position.y =
            THREE.MathUtils.lerp(start.y, stairMid.y, stairT) +
            Math.abs(Math.sin(t * 8.4)) * 0.04;
        } else {
          // Step across balcony onto championship plinth step
          const plinthT = (stepP - 0.62) / 0.38;
          rig.root.position.x = THREE.MathUtils.lerp(stairMid.x, end.x, plinthT);
          rig.root.position.z = THREE.MathUtils.lerp(stairMid.z, end.z, plinthT);
          const climbPlinthY =
            plinthT < 0.45
              ? THREE.MathUtils.lerp(stairMid.y, (stairMid.y + end.y) * 0.5, plinthT / 0.45)
              : THREE.MathUtils.lerp((stairMid.y + end.y) * 0.5, end.y, (plinthT - 0.45) / 0.55);
          rig.root.position.y = climbPlinthY + Math.abs(Math.sin(t * 8.4)) * 0.035;
        }
        rig.root.rotation.y = 0;

        const climbPhase = t * 8.6 + rankIdx;
        const stride = Math.sin(climbPhase) * 0.56;
        const stepLift = Math.cos(climbPhase);
        dampEuler(j.torso, 0.14, -stride * 0.16, stride * 0.04, 12);
        dampEuler(rig.legL, stride, 0, 0, 14);
        dampEuler(rig.legR, -stride, 0, 0, 14);
        dampEuler(kneeL, Math.max(0.10, -stepLift * 0.66), 0, 0, 14);
        dampEuler(kneeR, Math.max(0.10, stepLift * 0.66), 0, 0, 14);
        dampEuler(j.ankleL, -stepLift * 0.16, 0, 0, 14);
        dampEuler(j.ankleR, stepLift * 0.16, 0, 0, 14);

        if (stepP > 0.78 && rankIdx === 0) {
          // Monoposto P1 Champion fist-pump entrance upon reaching top step
          driverAnimState = 'cheer';
          const pump = Math.sin(t * 9.0) * 0.18;
          dampEuler(j.torso, -0.06, Math.sin(t * 3.5) * 0.08, 0, 10);
          dampEuler(rig.armR, -2.35 + pump, 0, 0.24, 10);
          dampEuler(elbowR, -0.36 - Math.max(0, pump), 0, 0, 10);
          dampEuler(rig.armL, -1.85 - pump * 0.6, 0, -0.22, 10);
          dampEuler(elbowL, -0.34, 0, 0, 10);
        } else {
          dampEuler(rig.armL, -stride * 0.68 - 0.06, 0, -0.1, 14);
          dampEuler(rig.armR, stride * 0.68 - 0.06, 0, 0.1, 14);
          dampEuler(elbowL, -0.44 - Math.max(0, stride) * 0.28, 0, 0, 14);
          dampEuler(elbowR, -0.44 - Math.max(0, -stride) * 0.28, 0, 0, 14);
        }
        dampEuler(rig.headGroup, -0.06, Math.sin(t * 2.1) * 0.18, 0, 10);
      } else {
        // Settled on Plinth! Smooth Monoposto podium choreography
        rig.root.position.x = THREE.MathUtils.damp(rig.root.position.x, end.x, 8, dt);
        rig.root.position.z = THREE.MathUtils.damp(rig.root.position.z, end.z, 8, dt);

        const targetFacing = isInterviewingP1 ? -0.26 : 0;
        rig.root.rotation.y = THREE.MathUtils.damp(rig.root.rotation.y, targetFacing, 6.5, dt);

        const idleSway = Math.sin(t * 1.15 + rankIdx * 1.4);
        const breathe = Math.sin(t * 2.1 + rankIdx);

        if (t < 11.5) {
          rig.root.position.y = THREE.MathUtils.damp(rig.root.position.y, end.y, 10, dt);
          // Relaxed athletic stance (slight asymmetrical weight shift onto one leg instead of rigid frozen legs)
          const shiftBias = (rankIdx === 1 ? 1 : -1) * 0.04;
          dampEuler(rig.legL, -0.05 + shiftBias, 0.05, -0.02, 10);
          dampEuler(rig.legR, 0.04 + shiftBias, -0.05, 0.02, 10);
          dampEuler(kneeL, 0.10, 0, 0, 10);
          dampEuler(kneeR, 0.05, 0, 0, 10);
          dampEuler(j.ankleL, -0.05, 0, 0, 10);
          dampEuler(j.ankleR, -0.05, 0, 0, 10);

          const myAwardTime = rankIdx === 2 ? 3.4 : rankIdx === 1 ? 5.9 : 8.5;
          const sinceAward = t - myAwardTime;

          if (sinceAward >= 1.45 && rankIdx === 0) {
            // P1 Champion Monoposto Double-Arm Trophy Hoist & Crowd Sweep!
            driverAnimState = 'cheer';
            const hoistPump = Math.sin(sinceAward * 4.2) * 0.14;
            const scanYaw = Math.sin(sinceAward * 1.65) * 0.28;
            dampEuler(j.torso, -0.09 + Math.sin(sinceAward * 4.2) * 0.03, scanYaw * 0.35, -scanYaw * 0.08, 9);
            dampEuler(rig.armR, -2.52 + hoistPump, 0.05, 0.22, 9);
            dampEuler(elbowR, -0.22, 0, 0, 9);
            dampEuler(rig.armL, -2.35 + hoistPump * 0.85, -0.05, -0.28, 9);
            dampEuler(elbowL, -0.26, 0, 0, 9);
            dampEuler(rig.headGroup, -0.14, scanYaw * 0.72, 0, 9);
            targetGripPitchR = 2.45;
          } else if (sinceAward >= 0.85) {
            // Trophy Kiss / Salute -> Proud Overhead Lift
            driverAnimState = 'cheer';
            const isKissBeat = rankIdx === 0 && sinceAward < 1.45;
            if (isKissBeat) {
              dampEuler(j.torso, 0.08, -0.08, 0.04, 11);
              dampEuler(rig.armR, -1.64, 0.24, 0.14, 11);
              dampEuler(elbowR, -1.04, 0, 0, 11);
              dampEuler(rig.armL, -0.78, -0.15, -0.18, 11);
              dampEuler(elbowL, -0.64, 0, 0, 11);
              dampEuler(rig.headGroup, 0.18, -0.1, 0, 11);
              targetGripPitchR = 1.95;
            } else {
              const liftWave = Math.sin(sinceAward * 3.8) * 0.12;
              const cameraScan = Math.sin(sinceAward * 1.7 + rankIdx) * 0.24;
              dampEuler(j.torso, -0.07, cameraScan * 0.35, 0, 9);
              dampEuler(rig.armR, -2.38 + liftWave, 0, 0.22, 9);
              dampEuler(elbowR, -0.26, 0, 0, 9);
              dampEuler(rig.armL, -0.95, 0.12, -0.24, 9);
              dampEuler(elbowL, -0.45, 0, 0, 9);
              dampEuler(rig.headGroup, -0.1, cameraScan * 0.72, 0, 9);
              targetGripPitchR = 2.35;
            }
          } else if (sinceAward >= 0) {
            // Bow gracefully & extend hands to accept trophy from official
            driverAnimState = 'wave';
            const bowSide = rankIdx === 1 ? 1 : -1;
            dampEuler(j.torso, 0.18, 0.14 * bowSide, 0, 10);
            dampEuler(kneeL, 0.12, 0, 0, 10);
            dampEuler(kneeR, 0.10, 0, 0, 10);
            dampEuler(rig.armR, -1.04, 0.14, 0.1, 10);
            dampEuler(elbowR, -0.56, 0, 0, 10);
            dampEuler(rig.armL, -0.82, -0.12, -0.1, 10);
            dampEuler(elbowL, -0.54, 0, 0, 10);
            dampEuler(rig.headGroup, 0.16, 0.12 * bowSide, 0, 10);
            targetGripPitchR = 1.65;
          } else {
            // Monoposto Rhythmic Teammate Applause (bent elbows meeting in front of chest, torso turned toward recipient)
            driverAnimState = 'idle';
            const clapOsc = Math.sin(t * 10.6 + rankIdx * 0.9);
            const clapIn = 0.36 + clapOsc * 0.18;
            const glanceAngle = THREE.MathUtils.clamp((activeRecipientX - end.x) * 0.18, -0.36, 0.36);
            dampEuler(j.torso, 0.04 + breathe * 0.015, glanceAngle * 0.45, idleSway * 0.025, 10);
            dampEuler(rig.armL, -0.78, clapIn, -0.06, 14);
            dampEuler(elbowL, -1.02 + clapOsc * 0.12, 0.26, 0, 14);
            dampEuler(rig.armR, -0.78, -clapIn, 0.06, 14);
            dampEuler(elbowR, -1.02 + clapOsc * 0.12, -0.26, 0, 14);
            dampEuler(rig.headGroup, -0.02, glanceAngle * 0.65 + Math.sin(t * 1.4) * 0.06, 0, 10);
          }
        } else if (isInterviewingP1) {
          // Post-Champagne Flash Interview for P1 holding gold trophy proudly
          driverAnimState = 'talk';
          const gesture = Math.sin(t * 3.1) * 0.16 + Math.sin(t * 5.2) * 0.06;
          rig.root.position.y = THREE.MathUtils.damp(rig.root.position.y, end.y, 10, dt);
          dampEuler(rig.legL, -0.06, 0.06, -0.02, 10);
          dampEuler(rig.legR, 0.04, -0.06, 0.02, 10);
          dampEuler(kneeL, 0.12, 0, 0, 10);
          dampEuler(kneeR, 0.04, 0, 0, 10);
          dampEuler(j.ankleL, -0.06, 0, 0, 10);
          dampEuler(j.ankleR, -0.04, 0, 0, 10);
          dampEuler(j.torso, 0.03 + breathe * 0.02, -0.14 + Math.sin(t * 1.6) * 0.06, 0.02, 9);
          dampEuler(rig.armR, -1.36 + gesture * 0.25, 0.08, 0.16, 9);
          dampEuler(elbowR, -0.68, 0, 0, 9);
          dampEuler(rig.armL, -0.78 + gesture, 0.26, -0.18, 9);
          dampEuler(elbowL, -0.76 + gesture * 0.55, 0, 0, 9);
          dampEuler(rig.headGroup, 0.05, -0.22 + Math.sin(t * 2.1) * 0.10, Math.sin(t * 1.7) * 0.03, 9);
          targetGripPitchR = 1.9;
        } else {
          // MONOPOSTO CHAMPAGNE CELEBRATION (11.5-12.4s Shake -> 12.4s+ Wide Fountain Spray & Victory Hop!)
          driverAnimState = 'cheer';
          const isShakePhase = t < 12.4;
          const cheer = Math.sin(t * 5.2 + rankIdx * 1.15);
          const hop = isShakePhase ? 0 : Math.max(0, cheer) * 0.068;
          rig.root.position.y = THREE.MathUtils.damp(rig.root.position.y, end.y + hop, 14, dt);

          // Athletic knee bounce synced to victory hop
          const kneeFlex = isShakePhase ? 0.22 : 0.26 * (1 - Math.max(0, cheer));
          dampEuler(rig.legL, -kneeFlex * 0.45, 0.06, 0.03, 12);
          dampEuler(rig.legR, -kneeFlex * 0.45, -0.06, -0.03, 12);
          dampEuler(kneeL, kneeFlex, 0, 0, 12);
          dampEuler(kneeR, kneeFlex, 0, 0, 12);
          dampEuler(j.ankleL, -kneeFlex * 0.5, 0, 0, 12);
          dampEuler(j.ankleR, -kneeFlex * 0.5, 0, 0, 12);

          // Trophy arm hoisted cheering
          dampEuler(rig.armR, -2.42 + cheer * 0.22, 0, 0.24, 10);
          dampEuler(elbowR, -0.24, 0, 0, 10);
          targetGripPitchR = 2.38;

          if (isShakePhase) {
            // Vigorous two-beat champagne bottle shake with torso twist!
            const vigShake = Math.sin(t * 17.5 + rankIdx * 1.3) * 0.34;
            dampEuler(j.torso, 0.12, vigShake * 0.22, vigShake * 0.08, 16);
            dampEuler(rig.armL, -1.28 + vigShake * 0.45, 0.14, -0.12, 18);
            dampEuler(elbowL, -0.92 + vigShake * 0.65, 0, 0, 18);
            targetGripPitchL = 1.75;
          } else {
            // Cork popped! Sweep bottle & upper torso wide toward crowd and rivals!
            const sweepYaw =
              rankIdx === 0
                ? Math.sin(t * 2.6) * 0.48
                : rankIdx === 1
                ? 0.38 + Math.sin(t * 2.9) * 0.24
                : -0.38 + Math.sin(t * 2.9 + 1.0) * 0.24;
            const pulsePump = Math.sin(t * 7.8 + rankIdx) * 0.16;
            dampEuler(j.torso, -0.07 + cheer * 0.04, sweepYaw * 0.42, -sweepYaw * 0.08, 10);
            dampEuler(rig.armL, -1.48 + pulsePump, sweepYaw * 0.65, -0.18, 12);
            dampEuler(elbowL, -0.56 + pulsePump * 0.5, 0, 0, 12);
            targetGripPitchL = 1.38;
            targetGripRollL = sweepYaw * 0.25;
          }
          dampEuler(rig.headGroup, -0.14, Math.sin(t * 2.6 + rankIdx) * 0.26, 0, 10);
        }
      }

      if (rig.root.userData?.isGlbPilot) {
        animateGlbPilotRig(rig.root, timeSec, {
          dt,
          state: driverAnimState,
          controlArms: false,
          controlHead: false,
          controlLegs: false,
        });
      }

      // Sync held Trophy & Champagne Bottle cleanly to real forearm hand sockets
      if (this.awardDelivered[rankIdx]) {
        this.awardGripXOffsets[rankIdx] = THREE.MathUtils.damp(
          this.awardGripXOffsets[rankIdx],
          targetGripPitchR,
          12,
          dt
        );
        this.syncPropToHandSocket(
          this.awardGroups[rankIdx],
          this.driverHandSocketsR[rankIdx],
          this.awardGripXOffsets[rankIdx]
        );
      }
      if (this.champagneDelivered) {
        this.bottleGripXOffsets[rankIdx] = THREE.MathUtils.damp(
          this.bottleGripXOffsets[rankIdx],
          targetGripPitchL,
          12,
          dt
        );
        this.syncPropToHandSocket(
          this.champagneBottles[rankIdx],
          this.driverHandSocketsL[rankIdx],
          this.bottleGripXOffsets[rankIdx],
          targetGripRollL
        );
      }
    });

    // 2. Animate Ceremonial Official / Presenter & Award Transfers on Terrace
    if (this.presenterRig) {
      let targetX = this.presenterTablePos.x;
      let targetZ = this.presenterTablePos.z;
      let targetRotY = -Math.PI * 0.42;
      let extendArms = 0;

      if (t >= 3.4 && t < 5.9 && this.driverPlinthPos[2]) {
        const p = (t - 3.4) / 2.5;
        targetX = this.driverPlinthPos[2].x - 0.12;
        targetZ = 0.85;
        targetRotY = Math.PI;
        extendArms = p > 0.32 && p < 0.88 ? 1 : 0;
        if (p > 0.55) this.attachAwardToDriver(2, 2);
      } else if (t >= 5.9 && t < 8.5 && this.driverPlinthPos[1]) {
        const p = (t - 5.9) / 2.6;
        targetX = this.driverPlinthPos[1].x + 0.12;
        targetZ = 0.85;
        targetRotY = Math.PI;
        extendArms = p > 0.32 && p < 0.88 ? 1 : 0;
        if (p > 0.55) this.attachAwardToDriver(1, 1);
      } else if (t >= 8.5 && t < 11.5 && this.driverPlinthPos[0]) {
        const p = (t - 8.5) / 3.0;
        targetX = 0;
        targetZ = 0.88;
        targetRotY = Math.PI;
        extendArms = p > 0.32 && p < 0.88 ? 1 : 0;
        if (p > 0.55) this.attachAwardToDriver(0, 0);
      } else if (t >= 11.5) {
        targetX = 3.35;
        targetZ = 0.95;
        targetRotY = -Math.PI * 0.55;
      }

      this.presenterRig.root.position.x = THREE.MathUtils.damp(
        this.presenterRig.root.position.x,
        targetX,
        4.4,
        dt
      );
      this.presenterRig.root.position.z = THREE.MathUtils.damp(
        this.presenterRig.root.position.z,
        targetZ,
        4.4,
        dt
      );
      this.presenterRig.root.rotation.y = THREE.MathUtils.damp(
        this.presenterRig.root.rotation.y,
        targetRotY,
        6,
        dt
      );

      const walkBlendP = driveTranslatingCrewWalk(
        this.presenterRig.root,
        this.presenterRig.armL,
        this.presenterRig.armR,
        this.presenterRig.head,
        this.presenterRig.torso,
        0.5
      );
      const pJoints = resolveJoints(
        this.presenterRig.root,
        this.presenterRig.armL,
        this.presenterRig.armR,
        this.presenterRig.head,
        this.presenterRig.torso
      );
      const clapPresenter = t >= 11.5 ? Math.sin(t * 9.5) * 0.16 : 0;
      const armReachX =
        extendArms > 0
          ? -1.06
          : t >= 11.5
          ? -0.76
          : walkBlendP > 0.15
          ? Math.sin((this.presenterRig.root.userData._walkState?.walkPhase as number) || 0) * 0.34
          : -0.18;
      const armReachR =
        extendArms > 0
          ? -1.06
          : t >= 11.5
          ? -0.76
          : walkBlendP > 0.15
          ? -Math.sin((this.presenterRig.root.userData._walkState?.walkPhase as number) || 0) * 0.34
          : -0.22;
      this.presenterRig.armL.rotation.x = THREE.MathUtils.damp(
        this.presenterRig.armL.rotation.x,
        armReachX,
        8,
        dt
      );
      this.presenterRig.armR.rotation.x = THREE.MathUtils.damp(
        this.presenterRig.armR.rotation.x,
        armReachR,
        8,
        dt
      );
      this.presenterRig.armL.rotation.y = THREE.MathUtils.damp(
        this.presenterRig.armL.rotation.y,
        t >= 11.5 ? 0.34 + clapPresenter : 0.05,
        9,
        dt
      );
      this.presenterRig.armR.rotation.y = THREE.MathUtils.damp(
        this.presenterRig.armR.rotation.y,
        t >= 11.5 ? -0.34 - clapPresenter : -0.05,
        9,
        dt
      );
      dampEuler(
        pJoints.elbowL,
        extendArms > 0 ? -0.48 : t >= 11.5 ? -0.96 + clapPresenter * 0.6 : -0.32,
        t >= 11.5 ? 0.24 : 0,
        0,
        10
      );
      dampEuler(
        pJoints.elbowR,
        extendArms > 0 ? -0.48 : t >= 11.5 ? -0.96 + clapPresenter * 0.6 : -0.32,
        t >= 11.5 ? -0.24 : 0,
        0,
        10
      );
      if (walkBlendP <= 0.03) {
        dampEuler(
          pJoints.torso,
          extendArms > 0 ? 0.14 : 0.03 + Math.sin(t * 1.9) * 0.015,
          Math.sin(t * 1.1) * 0.05,
          0,
          8
        );
      }
      if (this.presenterRig.root.userData?.isGlbPilot) {
        animateGlbPilotRig(this.presenterRig.root, timeSec, {
          dt,
          state: extendArms > 0 ? 'wave' : t >= 11.5 ? 'cheer' : walkBlendP > 0.15 ? 'walk' : 'idle',
          controlArms: false,
          controlHead: true,
          controlLegs: false,
        });
      }
    }

    // 2b. Animate Broadcast Flash-Interview Reporter on Terrace
    if (this.interviewerRig) {
      const interviewActive = t >= 13.8;
      const targetIx = interviewActive ? -0.82 : this.interviewerBasePos.x;
      const targetIz = interviewActive ? 0.85 : this.interviewerBasePos.z;
      const targetIRotY = interviewActive ? Math.PI * 0.78 : Math.PI * 0.32;
      this.interviewerRig.root.position.x = THREE.MathUtils.damp(
        this.interviewerRig.root.position.x,
        targetIx,
        3.8,
        dt
      );
      this.interviewerRig.root.position.z = THREE.MathUtils.damp(
        this.interviewerRig.root.position.z,
        targetIz,
        3.8,
        dt
      );
      this.interviewerRig.root.rotation.y = THREE.MathUtils.damp(
        this.interviewerRig.root.rotation.y,
        targetIRotY,
        4.5,
        dt
      );
      const walkBlendI = driveTranslatingCrewWalk(
        this.interviewerRig.root,
        this.interviewerRig.armL,
        this.interviewerRig.armR,
        this.interviewerRig.head,
        this.interviewerRig.torso,
        1.7
      );
      const iJoints = resolveJoints(
        this.interviewerRig.root,
        this.interviewerRig.armL,
        this.interviewerRig.armR,
        this.interviewerRig.head,
        this.interviewerRig.torso
      );
      const micTarget = interviewActive ? -0.68 + Math.sin(t * 2.6) * 0.07 : -0.22;
      this.interviewerRig.armR.rotation.x = THREE.MathUtils.damp(
        this.interviewerRig.armR.rotation.x,
        micTarget,
        6.5,
        dt
      );
      dampEuler(
        iJoints.elbowR,
        interviewActive ? -0.78 + Math.sin(t * 2.6 + 0.4) * 0.12 : -0.34,
        0,
        0,
        7
      );
      const leftGest = interviewActive ? Math.sin(t * 3.4) * 0.18 : 0;
      this.interviewerRig.armL.rotation.x = THREE.MathUtils.damp(
        this.interviewerRig.armL.rotation.x,
        interviewActive ? -0.44 + leftGest : -0.1,
        6.5,
        dt
      );
      dampEuler(
        iJoints.elbowL,
        interviewActive ? -0.72 + Math.cos(t * 3.4) * 0.22 : -0.28,
        0,
        0,
        7
      );
      if (walkBlendI <= 0.03) {
        dampEuler(
          iJoints.torso,
          interviewActive ? 0.05 : 0.02,
          interviewActive ? Math.sin(t * 1.4) * 0.06 : 0,
          0,
          7
        );
      }
      this.interviewerRig.head.rotation.x = interviewActive ? -0.14 + Math.sin(t * 1.9) * 0.05 : 0;
      if (this.interviewerRig.root.userData?.isGlbPilot) {
        animateGlbPilotRig(this.interviewerRig.root, timeSec, {
          dt,
          state: interviewActive ? 'talk' : walkBlendI > 0.15 ? 'walk' : 'idle',
          controlArms: false,
          controlHead: false,
          controlLegs: false,
        });
      }
      animateHumanExpression(this.interviewerRig.head, timeSec, 1.9, interviewActive);
    }

    // 3. Animate Photographers Looking Up at Balcony & Flash Bursts (bent-elbow telephoto aim + shutter recoil)
    let strongestFlash = 0;
    let strongestFlashX = 0;
    const isActivePress = t > 1.6;
    this.photographers.forEach((ph, idx) => {
      if (isActivePress && t >= ph.nextFlashAt) {
        ph.flashGlow = 1.0;
        const interval =
          this.manualBurstTimer > 0 || t >= 11.5
            ? 0.28 + ((idx * 37) % 10) * 0.04
            : 0.72 + ((idx * 53) % 10) * 0.085;
        ph.nextFlashAt = t + interval;
      }
      ph.flashGlow = Math.max(0, ph.flashGlow - dt * 11.5);
      const mat = ph.flashMesh.material as THREE.MeshStandardMaterial;
      mat.color.setRGB(
        0.55 + ph.flashGlow * 0.45,
        0.6 + ph.flashGlow * 0.4,
        0.65 + ph.flashGlow * 0.35
      );
      if (mat.emissive) {
        mat.emissive.setRGB(1, 0.98, 0.92);
        mat.emissiveIntensity = ph.flashGlow * 4.2;
      }
      const pJoints = resolveJoints(
        ph.root,
        ph.armL,
        ph.armR,
        (ph.root.userData?.headGroup as THREE.Group) || ph.root,
        (ph.root.userData?.torso as THREE.Group) || ph.root
      );
      const shutterKick = ph.flashGlow * 0.09;
      const aimYaw = THREE.MathUtils.clamp((activeRecipientX - ph.root.position.x) * 0.07, -0.22, 0.22);
      const breatheP = Math.sin(timeSec * 1.9 + idx * 1.3) * 0.035;
      dampEuler(ph.armR, -0.78 + breatheP + shutterKick, 0.16, 0.06, 12);
      dampEuler(pJoints.elbowR, -0.96 - shutterKick * 0.7, 0, 0, 12);
      dampEuler(ph.armL, -0.68 + breatheP + shutterKick, -0.18, -0.06, 12);
      dampEuler(pJoints.elbowL, -0.92 - shutterKick * 0.6, 0, 0, 12);
      dampEuler(pJoints.torso, 0.08 - shutterKick * 0.3, aimYaw, 0, 8);
      dampEuler(pJoints.kneeL, 0.18, 0, 0, 8);
      dampEuler(pJoints.kneeR, 0.14, 0, 0, 8);
      dampEuler(pJoints.legL, -0.10, 0.06, 0, 8);
      dampEuler(pJoints.legR, -0.06, -0.06, 0, 8);
      if (ph.root.userData?.isGlbPilot) {
        animateGlbPilotRig(ph.root, timeSec, {
          dt,
          state: 'photo',
          controlArms: false,
          controlHead: true,
          controlLegs: false,
        });
      }
      if (ph.flashGlow > strongestFlash) {
        strongestFlash = ph.flashGlow;
        strongestFlashX = ph.root.position.x;
      }
    });
    this.flashLight.intensity = strongestFlash * 7.2;
    this.flashLight.position.x = strongestFlashX;

    // 4. Emit Champagne Fountain Particles directly out of the Bottle Nozzle (12.4s+ cork popped!)
    if (t >= 12.4 && this.driverPlinthPos.length > 0) {
      this.sprayEmitAccum += dt;
      if (this.sprayEmitAccum >= 0.022) {
        this.sprayEmitAccum = 0;
        for (let b = 0; b < Math.min(3, this.driverPlinthPos.length); b++) {
          if (b === 0 && t >= 14.5) continue; // P1 stops spraying during flash interview
          const slot = this.sprayParticles.find((sp) => sp.life <= 0);
          if (!slot) break;
          const bottle = this.champagneBottles[b];
          if (bottle && this.champagneDelivered) {
            this._tmpPos.set(0, 0.36, 0).applyQuaternion(bottle.quaternion).add(bottle.position);
            this._tmpDir.set(0, 1, 0).applyQuaternion(bottle.quaternion).normalize();
            slot.pos.copy(this._tmpPos);
            const jetSpeed = 4.6 + Math.random() * 1.8;
            slot.vel.set(
              this._tmpDir.x * jetSpeed + (Math.random() - 0.5) * 1.15,
              this._tmpDir.y * jetSpeed + (Math.random() - 0.3) * 1.1,
              this._tmpDir.z * jetSpeed + (Math.random() - 0.5) * 1.15
            );
          } else {
            const origin = this.driverPlinthPos[b];
            slot.pos.set(origin.x - 0.18, origin.y + 1.38, origin.z + 0.25);
            slot.vel.set((Math.random() - 0.5) * 2.2, 3.2 + Math.random() * 2.0, 2.4 + Math.random() * 2.0);
          }
          slot.maxLife = 0.9 + Math.random() * 0.45;
          slot.life = slot.maxLife;
        }
      }
    }

    for (let i = 0; i < this.MAX_SPRAY; i++) {
      const p = this.sprayParticles[i];
      if (p.life > 0) {
        p.life -= dt;
        p.vel.y -= 7.6 * dt;
        p.pos.addScaledVector(p.vel, dt);
        const s = Math.max(0.01, (p.life / p.maxLife) * 1.25);
        this._sprayDummy.position.copy(p.pos);
        this._sprayDummy.scale.setScalar(s);
      } else {
        this._sprayDummy.position.set(0, -25, 0);
        this._sprayDummy.scale.setScalar(0.001);
      }
      this._sprayDummy.updateMatrix();
      this.sprayMesh.setMatrixAt(i, this._sprayDummy.matrix);
    }
    this.sprayMesh.instanceMatrix.needsUpdate = true;

    // 5. Monoposto Broadcast Camera Framing (Elevated Balcony + Parc Fermé Below!)
    let localCamX = 0;
    let localCamY = 3.85;
    let localCamZ = 8.4;
    let lookX = 0;
    let lookY = this.TERRACE_Y + 1.25;
    let lookZ = -0.35;
    let fov = 48;

    if (camMode === 'p1_hero') {
      localCamX = Math.sin(timeSec * 0.42) * 1.25;
      localCamY = this.TERRACE_Y + 1.9;
      localCamZ = 3.35;
      lookX = 0;
      lookY = this.TERRACE_Y + 1.92;
      lookZ = -0.22;
      fov = 40;
    } else if (camMode === 'wide_press') {
      localCamX = Math.sin(timeSec * 0.24) * 2.6;
      localCamY = this.TERRACE_Y + 2.05;
      localCamZ = 8.9;
      lookX = 0;
      lookY = this.TERRACE_Y + 0.9;
      lookZ = 0.2;
      fov = 50;
    } else if (camMode === 'parc_ferme') {
      const ang = timeSec * 0.22;
      localCamX = Math.sin(ang) * 8.4;
      localCamY = 3.45;
      localCamZ = 6.2 + Math.cos(ang) * 4.2;
      lookX = 0;
      lookY = 1.45;
      lookZ = 2.4;
      fov = 52;
    } else {
      // 'director' auto-choreography matching Monoposto ceremony beats
      if (t < 3.4) {
        // Low Parc Fermé hero angle watching drivers climb onto the Monoposto balcony above the Top-3 cars!
        localCamX = THREE.MathUtils.lerp(-3.8, 3.2, t / 3.4);
        localCamY = 3.25;
        localCamZ = 7.6;
        lookX = 0;
        lookY = this.TERRACE_Y + 1.15;
        lookZ = -0.2;
        fov = 47;
      } else if (t < 5.9) {
        // Focus P3 award delivery
        localCamX = 2.45;
        localCamY = this.TERRACE_Y + 1.55;
        localCamZ = 3.25;
        lookX = 1.68;
        lookY = this.TERRACE_Y + 1.42;
        lookZ = -0.18;
        fov = 41;
      } else if (t < 8.5) {
        // Focus P2 award delivery
        localCamX = -2.45;
        localCamY = this.TERRACE_Y + 1.72;
        localCamZ = 3.25;
        lookX = -1.68;
        lookY = this.TERRACE_Y + 1.6;
        lookZ = -0.18;
        fov = 41;
      } else if (t < 11.5) {
        // Focus P1 Champion Trophy Kiss & Double-Arm Hoist
        localCamX = 0.72;
        localCamY = this.TERRACE_Y + 1.98;
        localCamZ = 3.2;
        lookX = 0;
        lookY = this.TERRACE_Y + 1.92;
        lookZ = -0.18;
        fov = 39;
      } else {
        // Grand Monoposto Celebration Sweep framing balcony flags, champagne spray & Parc Fermé cars below!
        const sweep = (t - 11.5) * 0.32;
        localCamX = Math.sin(sweep) * 4.4;
        localCamY = this.TERRACE_Y + 1.85 + Math.cos(sweep * 0.7) * 0.45;
        localCamZ = 7.4 + Math.cos(sweep) * 1.15;
        lookX = 0;
        lookY = this.TERRACE_Y + 1.05;
        lookZ = 0.3;
        fov = 48;
      }
    }

    this._camPos
      .set(localCamX, localCamY, localCamZ)
      .applyQuaternion(this.group.quaternion)
      .add(this.group.position);
    this._camLook
      .set(lookX, lookY, lookZ)
      .applyQuaternion(this.group.quaternion)
      .add(this.group.position);

    camera.fov = fov;
    camera.updateProjectionMatrix();
    const dampAlpha = 1 - Math.exp(-4.2 * Math.max(0.008, dt));
    camera.position.lerp(this._camPos, dampAlpha);
    camera.lookAt(this._camLook);
  }

  public dispose(physics?: PhysicsEngine | null) {
    if (physics) {
      this.restoreCarsForReplay(physics);
    }
    this.scene.remove(this.group);
    disposeGroupDeep(this.group, this.extraTextures);
    this.driverRigs = [];
    this.driverHandSocketsR = [];
    this.driverHandSocketsL = [];
    this.photographers = [];
    this.awardGroups = [];
    this.champagneBottles = [];
    this.wavingFlags = [];
  }
}

// ============================================================
// END-OF-SEASON 3D CINEMATIC ("MINHA CARREIRA")
// ============================================================

export type SeasonEndCinematicVariant = 'champion' | 'podium_runnerup' | 'garage_summary';

export type SeasonEndCinematicAct =
  | 'aerial'
  | 'parc_ferme'
  | 'driver_walk'
  | 'trophy_lift'
  | 'team_finale'
  | 'runnerup_podium'
  | 'garage_reflection';

export interface SeasonEndCinematicOptions {
  playerChampRank: number;
  seasonYear: number;
  seasonNumber: number;
  tierLabel: string;
  driverName: string;
  teamName: string;
  sponsorName?: string;
  qualityKey: GraphicsQuality;
  isMobile: boolean;
}

export interface SeasonEndCinematicProgress {
  variant: SeasonEndCinematicVariant;
  act: SeasonEndCinematicAct;
  elapsed: number;
  duration: number;
  fadeAlpha: number;
  showTitleCard: boolean;
  finished: boolean;
}

export function resolveSeasonParticleBudget(
  qualityKey: GraphicsQuality,
  isMobile: boolean
): number {
  if (isMobile || qualityKey === 'very_low' || qualityKey === 'low') {
    return 30;
  }
  if (qualityKey === 'medium') {
    return 60;
  }
  if (qualityKey === 'high') {
    return 150;
  }
  return 300;
}

interface SeasonConfettiParticle {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  spin: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface SeasonFireworkParticle {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface SeasonCrewMember {
  rig: {
    root: THREE.Group;
    armL: THREE.Group;
    armR: THREE.Group;
    head: THREE.Group;
    torso: THREE.Group;
    legL?: THREE.Group;
    legR?: THREE.Group;
  };
  basePos: THREE.Vector3;
  gatherPos: THREE.Vector3;
  baseYaw: number;
  gatherYaw: number;
  mode: 'cheer' | 'wave' | 'work';
  phase: number;
}

interface SeasonJointCache {
  torso: THREE.Object3D;
  head: THREE.Object3D;
  armL: THREE.Object3D;
  armR: THREE.Object3D;
  elbowL: THREE.Object3D | null;
  elbowR: THREE.Object3D | null;
  legL: THREE.Object3D | null;
  legR: THREE.Object3D | null;
  kneeL: THREE.Object3D | null;
  kneeR: THREE.Object3D | null;
  ankleL: THREE.Object3D | null;
  ankleR: THREE.Object3D | null;
}

function createSeasonBannerTex(
  title: string,
  subtitle: string,
  primaryColor: string,
  accentColor: string
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, 1024, 256);
  ctx.fillStyle = primaryColor;
  ctx.fillRect(0, 0, 1024, 22);
  ctx.fillRect(0, 234, 1024, 22);
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 28, 1004, 200);
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 54px sans-serif';
  ctx.fillText(title.toUpperCase().slice(0, 32), 512, 102);
  ctx.fillStyle = accentColor;
  ctx.font = '700 30px monospace';
  ctx.fillText(subtitle.toUpperCase().slice(0, 44), 512, 174);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export class SeasonEndCinematic3D {
  public readonly group = new THREE.Group();
  public readonly variant: SeasonEndCinematicVariant;
  public readonly duration: number;
  private scene: THREE.Scene;
  private options: SeasonEndCinematicOptions;
  private elapsed = 0;

  private readonly TERRACE_Y = 1.68;
  private readonly MAX_ANIMATED_CHARACTERS: number;

  // Stage anchor transform in world space
  private stageOrigin = new THREE.Vector3();
  private stageForward = new THREE.Vector3(0, 0, 1);
  private stageRight = new THREE.Vector3(1, 0, 0);
  private stageUp = new THREE.Vector3(0, 1, 0);

  // Saved original cars for clean restore
  private savedCarsState: {
    pos: THREE.Vector3;
    quat: THREE.Quaternion;
    visible: boolean;
    pilotVisible: boolean;
  }[] = [];

  private playerDriverRig: WalkableCharacterRig | null = null;
  private handSocketL: THREE.Group | null = null;
  private handSocketR: THREE.Group | null = null;
  private detachedHelmet: THREE.Group | null = null;
  private helmetPedestalPos = new THREE.Vector3(-1.35, 0.24, -1.95);
  private trophyGroup: THREE.Group | null = null;
  private trophyTablePos = new THREE.Vector3(-2.35, 1.68 + 0.88, 3.65);
  private trophyDelivered = false;
  private presenterRig: SeasonCrewMember | null = null;
  private crewMembers: SeasonCrewMember[] = [];
  private crowdMembers: SeasonCrewMember[] = [];
  private wavingFlags: WavingFlagItem[] = [];
  private extraTextures: THREE.Texture[] = [];
  private trophyGlowLight: THREE.PointLight | null = null;
  private projectorLights: THREE.SpotLight[] = [];
  private projectorBeams: THREE.Mesh[] = [];

  // Pooled Confetti + Fireworks within strict profile particle budget
  private confettiMesh: THREE.InstancedMesh | null = null;
  private confettiParticles: SeasonConfettiParticle[] = [];
  private fireworksMesh: THREE.InstancedMesh | null = null;
  private fireworkParticles: SeasonFireworkParticle[] = [];
  private fireworkNextBurstAt = 16.0;
  private fireworkBurstIndex = 0;

  // Car approach spline points along the main straight into Parc Fermé
  private carApproachStartT = 0.002;
  private carApproachEndT = 0.025;
  private parcFermeLocalPos = new THREE.Vector3(0, 0.04, -2.55);
  private podiumStepTargetPos = new THREE.Vector3(0, 1.68 + 0.92 + 0.03, 4.35);
  private driverWalkStartPos = new THREE.Vector3(-0.92, 0.04, -2.35);
  private driverStairBasePos = new THREE.Vector3(0, 0.04, 1.15);
  private driverTerracePos = new THREE.Vector3(0, 1.68 + 0.02, 2.85);

  // Scratch math helpers (zero per-frame allocations)
  private _camPos = new THREE.Vector3();
  private _camLook = new THREE.Vector3();
  private _tmpPos = new THREE.Vector3();
  private _tmpPosB = new THREE.Vector3();
  private _tmpQuat = new THREE.Quaternion();
  private _tmpQuatB = new THREE.Quaternion();
  private _groupQuatInv = new THREE.Quaternion();
  private _euler = new THREE.Euler();
  private _dummy = new THREE.Object3D();
  private _color = new THREE.Color();
  private _trackPt = new THREE.Vector3();
  private _trackTan = new THREE.Vector3();
  private _trackRight = new THREE.Vector3();
  private _trackNorm = new THREE.Vector3();
  private _xAxis = new THREE.Vector3();
  private _yAxis = new THREE.Vector3();
  private _zAxis = new THREE.Vector3();
  private _rotMat = new THREE.Matrix4();
  private lastCarLocalZ = -26;

  constructor(
    scene: THREE.Scene,
    physics: PhysicsEngine,
    trackData: TrackData,
    options: SeasonEndCinematicOptions
  ) {
    this.scene = scene;
    this.options = options;
    this.MAX_ANIMATED_CHARACTERS = options.isMobile ? 6 : 12;

    if (options.playerChampRank === 1) {
      this.variant = 'champion';
      this.duration = 29.0;
    } else if (options.playerChampRank <= 3) {
      this.variant = 'podium_runnerup';
      this.duration = 14.0;
    } else {
      this.variant = 'garage_summary';
      this.duration = 10.5;
    }

    // Save all cars so Replay / Hub restores cleanly on dispose
    this.savedCarsState = physics.carMeshComponents.map((comp) => ({
      pos: comp.root.position.clone(),
      quat: comp.root.quaternion.clone(),
      visible: comp.root.visible,
      pilotVisible: comp.pilotGroup.visible,
    }));

    // Keep only the player's real F1 car visible for the season finale
    physics.carMeshComponents.forEach((comp, idx) => {
      comp.root.visible = idx === 0;
    });

    const playerCar = physics.cars[0];
    const playerComp = physics.carMeshComponents[0];
    if (!playerCar || !playerComp) {
      throw new Error('SeasonEndCinematic3D missing player car');
    }

    const playerSpec = physics.resolveDriverVisualSpec(playerCar);
    const playerLivery = resolveCarTeamLivery(physics, playerCar);
    const primaryColor = playerLivery.colors.primary || playerSpec.suitColor || '#dc2626';
    const secondaryColor = playerLivery.colors.secondary || playerSpec.secondaryColor || '#facc15';
    const accentColor = playerLivery.colors.accent || '#f8fafc';

    if (this.variant === 'garage_summary') {
      this.buildGarageStage(trackData, playerSpec, playerLivery, primaryColor, secondaryColor, accentColor, playerComp);
    } else {
      this.buildChampionshipPodiumStage(
        physics,
        trackData,
        playerCar,
        playerSpec,
        playerLivery,
        primaryColor,
        secondaryColor,
        accentColor,
        playerComp
      );
    }

    this.scene.add(this.group);
  }

  private createHandSocket(rig: WalkableCharacterRig, side: 'R' | 'L'): THREE.Group {
    this.group.updateMatrixWorld(true);
    const pivots = rig.root.userData?.glbModularPivots as PodiumModularPivots | undefined;
    const armRef = side === 'R' ? rig.armR : rig.armL;
    const elbowFallback = armRef.userData?.elbowPivot as THREE.Object3D | undefined;
    const targetPivot =
      side === 'R'
        ? pivots?.forearmLPivot || elbowFallback || rig.armR
        : pivots?.forearmRPivot || elbowFallback || rig.armL;

    const anchorWorld = new THREE.Vector3();
    const gloveCenterLocal = armRef.userData?.gloveCenterLocal as THREE.Vector3 | undefined;
    if (gloveCenterLocal && targetPivot === elbowFallback) {
      anchorWorld.copy(gloveCenterLocal);
      targetPivot.localToWorld(anchorWorld);
    } else {
      if (targetPivot !== armRef) {
        anchorWorld.set(side === 'R' ? 0.01 : -0.01, -0.26, 0.02);
      } else {
        anchorWorld.set(side === 'R' ? 0.03 : -0.03, -0.49, 0.05);
      }
      targetPivot.localToWorld(anchorWorld);
    }

    const socket = new THREE.Group();
    socket.name = `season_hand_socket_${side}`;
    socket.position.copy(anchorWorld);
    socket.quaternion.copy(this.group.quaternion);
    this.group.add(socket);
    socket.updateMatrixWorld(true);
    targetPivot.attach(socket);
    return socket;
  }

  private buildGarageStage(
    trackData: TrackData,
    playerSpec: ReturnType<PhysicsEngine['resolveDriverVisualSpec']>,
    playerLivery: TeamLiveryDef,
    primaryColor: string,
    secondaryColor: string,
    accentColor: string,
    playerComp: PhysicsEngine['carMeshComponents'][number]
  ) {
    if (trackData.pitBoxFrame && Math.abs(trackData.pitLaneOffset) > 0.1) {
      this._trackPt.copy(trackData.pitBoxFrame.point).addScaledVector(trackData.pitBoxFrame.right, trackData.pitLaneOffset);
      this._trackPt.y = samplePitSurfaceY(trackData, trackData.pitBoxT ?? 0.955, trackData.pitLaneOffset, 0.02);
      this._trackTan.copy(trackData.pitBoxFrame.tangent).normalize();
      this._trackNorm.copy(trackData.pitBoxFrame.normal).normalize();
    } else {
      sampleTrackFrameInto(trackData, 0.025, this._trackPt, this._trackTan, this._trackRight, this._trackNorm);
    }

    this.stageOrigin.copy(this._trackPt);
    this.stageForward.copy(this._trackTan).normalize();
    this._zAxis.copy(this.stageForward);
    this._xAxis.crossVectors(this._trackNorm, this._zAxis).normalize();
    this._yAxis.crossVectors(this._zAxis, this._xAxis).normalize();
    this._rotMat.makeBasis(this._xAxis, this._yAxis, this._zAxis);
    this.group.position.copy(this.stageOrigin);
    this.group.quaternion.setFromRotationMatrix(this._rotMat);
    this.group.updateMatrixWorld(true);

    const floorMat = new THREE.MeshStandardMaterial({
      color: '#0f172a',
      roughness: 0.42,
      metalness: 0.25,
    });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.06, 9.2), floorMat);
    floor.position.set(0, -0.02, 0);
    floor.receiveShadow = true;

    const wallMat = new THREE.MeshStandardMaterial({
      color: '#0b1120',
      roughness: 0.52,
      metalness: 0.28,
    });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(8.6, 3.2, 0.24), wallMat);
    backWall.position.set(0, 1.58, -3.5);
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.2, 8.2), wallMat);
    sideWall.position.set(4.1, 1.58, 0.4);

    const subtitle = this.options.sponsorName
      ? `${this.options.tierLabel} · PATROCÍNIO ${this.options.sponsorName}`
      : `${this.options.tierLabel} · TEMPORADA ${this.options.seasonNumber}`;
    const bannerTex = createSeasonBannerTex(this.options.teamName, subtitle, primaryColor, secondaryColor);
    this.extraTextures.push(bannerTex);
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 1.8),
      new THREE.MeshStandardMaterial({
        map: bannerTex,
        emissiveMap: bannerTex,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 0.38,
        roughness: 0.34,
      })
    );
    screen.position.set(0, 1.75, -3.36);

    const stripMat = new THREE.MeshStandardMaterial({
      color: primaryColor,
      emissive: primaryColor,
      emissiveIntensity: 0.75,
      roughness: 0.25,
    });
    const floorStripL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 6.2), stripMat);
    floorStripL.position.set(-2.3, 0.02, 0);
    const floorStripR = floorStripL.clone();
    floorStripR.position.x = 2.3;

    const garageLight = new THREE.PointLight('#fef3c7', 3.4, 15, 1.4);
    garageLight.position.set(0, 3.2, 0.8);
    this.group.add(floor, backWall, sideWall, screen, floorStripL, floorStripR, garageLight);

    // Park player car cleanly inside garage box
    playerComp.pilotGroup.visible = false;
    playerComp.root.position.set(0.35, 0.04, 0.0).applyQuaternion(this.group.quaternion).add(this.group.position);
    playerComp.root.quaternion.copy(this.group.quaternion);
    playerComp.root.rotateY(-0.14);

    // Player standing helmet-off beside car in full team + sponsor racing suit
    const rig = buildWalkingCharacter3D({
      suitColor: playerSpec.suitColor,
      secondaryColor: playerSpec.secondaryColor,
      isSenna: playerSpec.isSenna,
      helmetColor: playerSpec.helmetColor,
      carNumber: playerSpec.carNumber,
      customDriver: playerSpec.customDriver,
      helmetOff: true,
      hairColor: playerSpec.hairColor,
      hairStyle: playerSpec.hairStyle,
      skinTone: playerSpec.skinTone,
      characterRole: 'driver',
      animState: 'idle',
      isHeroPilot: true,
      teamLivery: playerLivery,
      seed: 101,
    });
    rig.root.position.set(-1.15, 0.02, 0.55);
    rig.root.rotation.y = 0.55;
    this.group.add(rig.root);
    this.playerDriverRig = rig;

    // 2 Team Mechanics in team shirt colors/sponsors (total 3 animated <= 12)
    const maxExtra = Math.min(2, this.MAX_ANIMATED_CHARACTERS - 1);
    const mechPositions = [
      { x: 2.15, z: -1.1, yaw: -0.78 },
      { x: -2.05, z: -1.65, yaw: 0.65 },
    ];
    for (let i = 0; i < maxExtra; i++) {
      const mp = mechPositions[i];
      const mRig = buildRiggedCrewPerson({
        suitColor: primaryColor,
        accentColor: secondaryColor,
        pantsColor: '#0f172a',
        skinTone: i === 0 ? '#dfa378' : '#f1c4a3',
        hairColor: i === 0 ? '#1c1410' : '#4b3621',
        hairStyle: i === 0 ? 'buzz' : 'short',
        outfitStyle: 'pit_vest',
        hasHeadset: true,
        hasCap: i === 0,
        propType: i === 0 ? 'tablet' : 'wrench',
        characterRole: 'mechanic',
        animState: 'work',
        teamLivery: playerLivery,
        seed: 200 + i,
      });
      mRig.root.position.set(mp.x, 0.02, mp.z);
      mRig.root.rotation.y = mp.yaw;
      this.group.add(mRig.root);
      this.crewMembers.push({
        rig: mRig,
        basePos: new THREE.Vector3(mp.x, 0.02, mp.z),
        gatherPos: new THREE.Vector3(mp.x, 0.02, mp.z),
        baseYaw: mp.yaw,
        gatherYaw: mp.yaw,
        mode: 'work',
        phase: i * 1.4,
      });
    }
    void accentColor;
  }

  private buildChampionshipPodiumStage(
    physics: PhysicsEngine,
    trackData: TrackData,
    playerCar: CarState,
    playerSpec: ReturnType<PhysicsEngine['resolveDriverVisualSpec']>,
    playerLivery: TeamLiveryDef,
    primaryColor: string,
    secondaryColor: string,
    accentColor: string,
    playerComp: PhysicsEngine['carMeshComponents'][number]
  ) {
    const isChamp = this.variant === 'champion';
    const isMobile = this.options.isMobile;
    const rankNum = this.options.playerChampRank;
    const trophyTier: 'gold' | 'silver' | 'bronze' =
      rankNum === 1 ? 'gold' : rankNum === 2 ? 'silver' : 'bronze';
    const tierAccent = trophyTier === 'gold' ? '#fbbf24' : trophyTier === 'silver' ? '#e2e8f0' : '#d97706';

    // Anchor stage forward of Start/Finish gantry on straight so local -Z looks toward gantry!
    sampleTrackFrameInto(
      trackData,
      0.026,
      this._trackPt,
      this._trackTan,
      this._trackRight,
      this._trackNorm
    );
    this.stageOrigin.copy(this._trackPt);
    this.stageForward.copy(this._trackTan).normalize();
    this.stageRight.copy(this._trackRight).normalize();
    this.stageUp.copy(this._trackNorm).normalize();

    this._zAxis.copy(this.stageForward);
    this._xAxis.crossVectors(this.stageUp, this._zAxis).normalize();
    this._yAxis.crossVectors(this._zAxis, this._xAxis).normalize();
    this._rotMat.makeBasis(this._xAxis, this._yAxis, this._zAxis);

    this.group.position.copy(this.stageOrigin);
    this.group.quaternion.setFromRotationMatrix(this._rotMat);
    this.group.updateMatrixWorld(true);

    // Materials
    const carbonMat = new THREE.MeshStandardMaterial({ color: '#0b1120', roughness: 0.7, metalness: 0.18 });
    const darkMetalMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.36, metalness: 0.62 });
    const brushedAluMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.24, metalness: 0.85 });
    const carpetMat = new THREE.MeshStandardMaterial({ color: '#7f1d1d', roughness: 0.88, metalness: 0.02 });
    const accentLedMat = new THREE.MeshStandardMaterial({
      color: tierAccent,
      emissive: tierAccent,
      emissiveIntensity: 0.85,
      roughness: 0.24,
    });

    // Parc Fermé apron + red walkway carpet leading to front podium stairs
    const groundApron = new THREE.Mesh(
      new THREE.BoxGeometry(13.2, 0.06, 13.5),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.84, metalness: 0.08 })
    );
    groundApron.position.set(0, -0.02, 0.8);
    groundApron.receiveShadow = true;
    this.group.add(groundApron);

    const redCarpet = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.025, 4.2), carpetMat);
    redCarpet.position.set(0, 0.015, -0.4);
    redCarpet.receiveShadow = true;
    this.group.add(redCarpet);

    // Podium Terrace Complex at local z = +4.6, facing -Z toward approaching car & gantry
    const podiumGroup = new THREE.Group();
    podiumGroup.position.set(0, 0, 4.6);
    podiumGroup.rotation.y = Math.PI; // Faces -Z (toward car / Parc Fermé)
    this.group.add(podiumGroup);

    const undercroft = new THREE.Mesh(new THREE.BoxGeometry(9.0, 1.56, 3.4), carbonMat);
    undercroft.position.set(0, 0.78, -0.2);
    undercroft.castShadow = true;
    undercroft.receiveShadow = true;
    podiumGroup.add(undercroft);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.14, 4.1), darkMetalMat);
    deck.position.set(0, this.TERRACE_Y - 0.08, -0.1);
    deck.receiveShadow = true;
    podiumGroup.add(deck);

    const fasciaTex = createMonopostoFasciaTexture(trackData.theme.name);
    this.extraTextures.push(fasciaTex);
    const fascia = new THREE.Mesh(
      new THREE.PlaneGeometry(9.2, 0.48),
      new THREE.MeshStandardMaterial({
        map: fasciaTex,
        emissiveMap: fasciaTex,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 0.36,
        roughness: 0.32,
      })
    );
    fascia.position.set(0, this.TERRACE_Y - 0.25, 1.96);
    podiumGroup.add(fascia);

    const bannerTitle = isChamp
      ? `CAMPEÃO ${this.options.seasonYear}`
      : `${rankNum}º LUGAR · ${this.options.tierLabel}`;
    const bannerSub = this.options.sponsorName
      ? `${this.options.teamName} · ${this.options.sponsorName}`
      : this.options.teamName;
    const backdropTex = createSeasonBannerTex(bannerTitle, bannerSub, primaryColor, tierAccent);
    this.extraTextures.push(backdropTex);

    const backdropFrame = new THREE.Mesh(new THREE.BoxGeometry(8.2, 2.0, 0.24), carbonMat);
    backdropFrame.position.set(0, this.TERRACE_Y + 2.85, -1.75);
    const backdropScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(7.9, 1.85),
      new THREE.MeshStandardMaterial({
        map: backdropTex,
        emissiveMap: backdropTex,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 0.42,
        roughness: 0.3,
      })
    );
    backdropScreen.position.set(0, this.TERRACE_Y + 2.85, -1.61);
    podiumGroup.add(backdropFrame, backdropScreen);

    // Overhead Canopy + Pylons
    const canopyY = this.TERRACE_Y + 4.02;
    [-4.15, 4.15].forEach((px) => {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.22, 4.1, 0.32), brushedAluMat);
      pylon.position.set(px, this.TERRACE_Y + 2.02, -1.65);
      podiumGroup.add(pylon);
    });
    const canopyRoof = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.22, 3.6), carbonMat);
    canopyRoof.position.set(0, canopyY, -0.1);
    const canopyLed = new THREE.Mesh(new THREE.BoxGeometry(9.04, 0.07, 0.09), accentLedMat);
    canopyLed.position.set(0, canopyY - 0.06, 1.72);
    podiumGroup.add(canopyRoof, canopyLed);

    // Front approach stairs rising cleanly from redCarpet (local podium +Z = 2.0..3.6)
    const stairCount = 7;
    for (let s = 0; s < stairCount; s++) {
      const frac = (s + 1) / stairCount;
      const stepY = frac * this.TERRACE_Y;
      const stepZ = 3.55 - frac * 1.65;
      const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.24, 0.3), darkMetalMat);
      stepMesh.position.set(0, stepY - 0.12, stepZ);
      const stepTrim = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.03, 0.04), accentLedMat);
      stepTrim.position.set(0, stepY - 0.01, stepZ + 0.13);
      podiumGroup.add(stepMesh, stepTrim);
    }

    // Center Champion/Runner-up Hero Plinth on Terrace
    const plinthH = trophyTier === 'gold' ? 0.92 : trophyTier === 'silver' ? 0.62 : 0.48;
    const plinthBlock = new THREE.Mesh(new THREE.BoxGeometry(1.68, plinthH, 1.42), darkMetalMat);
    plinthBlock.position.set(0, this.TERRACE_Y + plinthH * 0.5, 0.22);
    plinthBlock.castShadow = true;
    plinthBlock.receiveShadow = true;
    const plinthCap = new THREE.Mesh(
      new THREE.BoxGeometry(1.76, 0.06, 1.5),
      new THREE.MeshStandardMaterial({ color: tierAccent, metalness: 0.85, roughness: 0.2 })
    );
    plinthCap.position.set(0, this.TERRACE_Y + plinthH, 0.22);
    const plinthNumTex = createPlinthNumberTex(String(rankNum), tierAccent, this.options.driverName, playerSpec.carNumber);
    this.extraTextures.push(plinthNumTex);
    const frontPlate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.84, Math.min(0.76, plinthH * 0.85)),
      new THREE.MeshStandardMaterial({
        map: plinthNumTex,
        emissiveMap: plinthNumTex,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 0.22,
        roughness: 0.34,
      })
    );
    frontPlate.position.set(0, this.TERRACE_Y + plinthH * 0.48, 0.22 + 0.72);
    podiumGroup.add(plinthBlock, plinthCap, frontPlate);

    // Update target podium positions in stage-local coordinates (remember podiumGroup is at z=4.6 rotated PI)
    this.podiumStepTargetPos.set(0, this.TERRACE_Y + plinthH + 0.03, 4.6 - 0.22);
    this.driverTerracePos.set(0, this.TERRACE_Y + 0.02, 4.6 - 1.75);
    this.driverStairBasePos.set(0, 0.04, 1.05);
    this.trophyTablePos.set(-2.35, this.TERRACE_Y + 0.88, 4.6 - 0.65);

    // Waving Flags (Driver country flag + Team flag)
    const driverFlag = resolveDriverFlagInfo(
      playerCar,
      playerSpec.customDriver?.flagColors,
      playerSpec.customDriver?.countryCode,
      primaryColor,
      secondaryColor
    );
    const flagConfigs: { x: number; colors: [string, string, string]; code: string; phase: number }[] = [
      { x: 0, colors: driverFlag.flagColors, code: driverFlag.code, phase: 0 },
      { x: -1.9, colors: [primaryColor, secondaryColor, accentColor], code: 'TM', phase: 1.3 },
      { x: 1.9, colors: [primaryColor, secondaryColor, accentColor], code: 'TM', phase: 2.6 },
    ];
    flagConfigs.forEach((fc) => {
      const fTex = createDriverFlagTexture(fc.colors, fc.code);
      this.extraTextures.push(fTex);
      const topY = this.TERRACE_Y + (fc.x === 0 ? 3.55 : 3.25);
      const mast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.026, topY - this.TERRACE_Y + 0.15, 8),
        brushedAluMat
      );
      mast.position.set(fc.x - 0.48, (this.TERRACE_Y + topY) * 0.5, -1.05);
      const flagGeo = new THREE.PlaneGeometry(0.92, 0.58, 10, 4);
      const posAttr = flagGeo.attributes.position;
      const baseZ = new Float32Array(posAttr.count);
      for (let i = 0; i < posAttr.count; i++) baseZ[i] = posAttr.getZ(i);
      const flagMesh = new THREE.Mesh(
        flagGeo,
        new THREE.MeshStandardMaterial({ map: fTex, roughness: 0.62, side: THREE.DoubleSide })
      );
      flagMesh.position.set(fc.x, topY - 0.27, -1.05);
      podiumGroup.add(mast, flagMesh);
      this.wavingFlags.push({ geo: flagGeo, baseZ, phase: fc.phase });
    });

    // Awards Table + Custom 3D Gold / Silver / Bronze Trophy
    const tableLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.12, 0.82, 10), darkMetalMat);
    tableLeg.position.set(-2.35, this.TERRACE_Y + 0.41, 4.6 - 0.65);
    const tableTop = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.06, 0.65),
      new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.68 })
    );
    tableTop.position.set(-2.35, this.TERRACE_Y + 0.84, 4.6 - 0.65);
    this.group.add(tableLeg, tableTop);

    const { trophyGroup } = buildChampionshipTrophy(trophyTier);
    trophyGroup.scale.multiplyScalar(trophyTier === 'gold' ? 1.15 : 1.04);
    trophyGroup.position.copy(this.trophyTablePos);
    this.group.add(trophyGroup);
    this.trophyGroup = trophyGroup;

    // Podium Spotlight Projectors (3 on desktop, 1 on mobile)
    this.trophyGlowLight = new THREE.PointLight(tierAccent, 2.6, 12, 1.4);
    this.trophyGlowLight.position.set(0, this.TERRACE_Y + 3.4, 4.4);
    this.group.add(this.trophyGlowLight);

    const spotXs = isMobile ? [0] : [-3.2, 0, 3.2];
    spotXs.forEach((sx, idx) => {
      const spot = new THREE.SpotLight('#fffbeb', isMobile ? 4.2 : 3.4, 18, Math.PI * 0.24, 0.55, 1.1);
      spot.castShadow = false;
      spot.position.set(sx, this.TERRACE_Y + 3.9, 2.2);
      spot.target.position.copy(this.podiumStepTargetPos);
      this.group.add(spot, spot.target);
      this.projectorLights.push(spot);

      if (!isMobile) {
        const beamGeo = new THREE.ConeGeometry(1.5, 4.4, 16, 1, true);
        const beamMat = new THREE.MeshBasicMaterial({
          color: idx === 1 ? '#fef08a' : '#e0f2fe',
          transparent: true,
          opacity: 0.08,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });
        const beam = new THREE.Mesh(beamGeo, beamMat);
        beam.position.set(sx * 0.45, this.TERRACE_Y + 2.35, 3.25);
        beam.lookAt(this.podiumStepTargetPos);
        beam.rotateX(Math.PI * 0.5);
        this.group.add(beam);
        this.projectorBeams.push(beam);
      }
    });

    // Helmet Stand next to Parc Fermé bay
    const hStand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.14, 0.22, 12),
      darkMetalMat
    );
    hStand.position.set(this.helmetPedestalPos.x, 0.11, this.helmetPedestalPos.z);
    this.group.add(hStand);

    // Build Driver Rig (preserving exact headGroup/armL/armR hierarchy)
    let animCount = 0;
    const driverRig = buildWalkingCharacter3D({
      suitColor: playerSpec.suitColor,
      secondaryColor: playerSpec.secondaryColor,
      isSenna: playerSpec.isSenna,
      helmetColor: playerSpec.helmetColor,
      carNumber: playerSpec.carNumber,
      customDriver: playerSpec.customDriver,
      helmetOff: true,
      hairColor: playerSpec.hairColor,
      hairStyle: playerSpec.hairStyle,
      skinTone: playerSpec.skinTone,
      characterRole: 'driver',
      animState: 'walk',
      isHeroPilot: true,
      teamLivery: playerLivery,
      seed: 10,
    });
    driverRig.root.position.copy(
      isChamp ? this.driverWalkStartPos : this.podiumStepTargetPos
    );
    driverRig.root.rotation.y = isChamp ? 0 : Math.PI;
    driverRig.root.visible = !isChamp; // Enters visible at 10.0s in champion mode
    this.group.add(driverRig.root);
    this.playerDriverRig = driverRig;
    animCount += 1;

    this.handSocketR = this.createHandSocket(driverRig, 'R');
    this.handSocketL = this.createHandSocket(driverRig, 'L');

    // Standalone removable helmet prop for Act 3 ("tira o capacete")
    if (isChamp) {
      const hColor = playerSpec.customDriver?.helmet.baseColor || playerSpec.helmetColor || primaryColor;
      const hVisor = playerSpec.customDriver?.helmet.accentColor1 || secondaryColor;
      const hMat = new THREE.MeshStandardMaterial({ color: hColor, roughness: 0.2, metalness: 0.22 });
      const builtHelm = buildDetailedHelmetAssembly({
        shellMaterial: hMat,
        chinColor: hColor,
        visorColor: '#020617',
        visorOpacity: 0.78,
        visorBrowColor: hVisor,
        scale: 0.82,
        includeInteriorPads: false,
        lodTier: 'medium',
      });
      builtHelm.helmetGroup.visible = false;
      this.group.add(builtHelm.helmetGroup);
      this.detachedHelmet = builtHelm.helmetGroup;
    }

    // Presenter on terrace (if under character budget)
    if (animCount < this.MAX_ANIMATED_CHARACTERS) {
      const presenter = buildRiggedCrewPerson({
        suitColor: '#0f172a',
        accentColor: tierAccent,
        pantsColor: '#1e293b',
        skinTone: '#d99b72',
        hairColor: '#3a2618',
        hairStyle: 'swept',
        outfitStyle: 'team_jacket',
        hasHeadset: false,
        propType: 'none',
        characterRole: 'teamPrincipal',
        animState: 'idle',
        teamLivery: playerLivery,
        seed: 22,
      });
      const pPos = new THREE.Vector3(-1.85, this.TERRACE_Y + 0.02, 4.6 - 0.55);
      presenter.root.position.copy(pPos);
      presenter.root.rotation.y = Math.PI * 0.62;
      this.group.add(presenter.root);
      this.presenterRig = {
        rig: presenter,
        basePos: pPos.clone(),
        gatherPos: pPos.clone(),
        baseYaw: Math.PI * 0.62,
        gatherYaw: Math.PI * 0.65,
        mode: 'wave',
        phase: 0.4,
      };
      animCount += 1;
    }

    // Team Mechanics (up to 4 in Champion / Runner-up, respecting MAX_ANIMATED_CHARACTERS)
    const teamCrewConfigs = [
      { bx: -2.2, bz: -4.2, gx: -2.15, gz: 1.95, by: 0.55, gy: 0.22, mode: 'cheer' as const },
      { bx: 2.2, bz: -4.2, gx: 2.15, gz: 1.95, by: -0.55, gy: -0.22, mode: 'wave' as const },
      { bx: -2.4, bz: -1.4, gx: -3.25, gz: 2.55, by: 1.05, gy: 0.42, mode: 'wave' as const },
      { bx: 2.4, bz: -1.4, gx: 3.25, gz: 2.55, by: -1.05, gy: -0.42, mode: 'cheer' as const },
    ];
    for (let i = 0; i < teamCrewConfigs.length && animCount < this.MAX_ANIMATED_CHARACTERS; i++) {
      const cfg = teamCrewConfigs[i];
      const crewRig = buildRiggedCrewPerson({
        suitColor: primaryColor,
        accentColor: secondaryColor,
        pantsColor: '#0f172a',
        skinTone: i % 2 === 0 ? '#dfa378' : '#f1c4a3',
        hairColor: i % 2 === 0 ? '#1c1410' : '#4b3621',
        hairStyle: i === 0 ? 'buzz' : i === 1 ? 'short' : 'swept',
        outfitStyle: 'pit_vest',
        hasHeadset: true,
        hasCap: i % 2 === 0,
        propType: 'none',
        characterRole: 'mechanic',
        animState: cfg.mode,
        teamLivery: playerLivery,
        seed: 40 + i,
      });
      const initPos = isChamp
        ? new THREE.Vector3(cfg.bx, 0.02, cfg.bz)
        : new THREE.Vector3(cfg.gx, 0.02, cfg.gz);
      crewRig.root.position.copy(initPos);
      crewRig.root.rotation.y = isChamp ? cfg.by : cfg.gy;
      this.group.add(crewRig.root);
      this.crewMembers.push({
        rig: crewRig,
        basePos: new THREE.Vector3(cfg.bx, 0.02, cfg.bz),
        gatherPos: new THREE.Vector3(cfg.gx, 0.02, cfg.gz),
        baseYaw: cfg.by,
        gatherYaw: cfg.gy,
        mode: cfg.mode,
        phase: i * 1.15,
      });
      animCount += 1;
    }

    // Animated Crowd Spectators along barriers (filling remaining budget up to 12 max / 6 mobile)
    const crowdSlots = [
      { x: -5.4, z: -6.5, yaw: 1.2 },
      { x: 5.4, z: -6.5, yaw: -1.2 },
      { x: -5.5, z: -1.5, yaw: 1.1 },
      { x: 5.5, z: -1.5, yaw: -1.1 },
      { x: -5.2, z: 2.2, yaw: 0.72 },
      { x: 5.2, z: 2.2, yaw: -0.72 },
    ];
    for (let i = 0; i < crowdSlots.length && animCount < this.MAX_ANIMATED_CHARACTERS; i++) {
      const cs = crowdSlots[i];
      const specRig = buildRiggedCrewPerson({
        suitColor: i % 3 === 0 ? primaryColor : i % 3 === 1 ? '#1e293b' : secondaryColor,
        accentColor: accentColor,
        pantsColor: '#0f172a',
        skinTone: i % 2 === 0 ? '#e5b08a' : '#c6865c',
        hairColor: i % 2 === 0 ? '#3a2618' : '#1c1410',
        hairStyle: i % 2 === 0 ? 'short' : 'curly',
        outfitStyle: 'team_jacket',
        hasCap: i % 2 === 0,
        propType: 'none',
        characterRole: 'teamPrincipal',
        animState: i % 2 === 0 ? 'cheer' : 'wave',
        seed: 80 + i,
      });
      const cPos = new THREE.Vector3(cs.x, 0.02, cs.z);
      specRig.root.position.copy(cPos);
      specRig.root.rotation.y = cs.yaw;
      this.group.add(specRig.root);
      this.crowdMembers.push({
        rig: specRig,
        basePos: cPos.clone(),
        gatherPos: cPos.clone(),
        baseYaw: cs.yaw,
        gatherYaw: cs.yaw,
        mode: i % 2 === 0 ? 'cheer' : 'wave',
        phase: i * 0.95,
      });
      animCount += 1;
    }

    // Pooled Confetti + Fireworks strictly capped at resolveSeasonParticleBudget
    const totalBudget = resolveSeasonParticleBudget(this.options.qualityKey, isMobile);
    const confettiBudget = Math.max(10, Math.round(totalBudget * 0.6));
    const fireworkBudget = Math.max(8, totalBudget - confettiBudget);

    const paletteHex = [primaryColor, secondaryColor, '#facc15', '#16a34a', '#38bdf8', '#f8fafc'];

    const cGeo = new THREE.PlaneGeometry(0.14, 0.08);
    const cMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.94,
    });
    this.confettiMesh = new THREE.InstancedMesh(cGeo, cMat, confettiBudget);
    this.confettiMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.confettiMesh.frustumCulled = false;
    for (let i = 0; i < confettiBudget; i++) {
      this._color.set(paletteHex[i % paletteHex.length]);
      this.confettiMesh.setColorAt(i, this._color);
      this.confettiParticles.push({
        pos: new THREE.Vector3(0, -30, 0),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI),
        spin: new THREE.Vector3((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9),
        life: 0,
        maxLife: 1,
      });
      this._dummy.position.set(0, -30, 0);
      this._dummy.scale.setScalar(0.001);
      this._dummy.updateMatrix();
      this.confettiMesh.setMatrixAt(i, this._dummy.matrix);
    }
    if (this.confettiMesh.instanceColor) this.confettiMesh.instanceColor.needsUpdate = true;
    this.group.add(this.confettiMesh);

    const fGeo = new THREE.SphereGeometry(0.11, 6, 5);
    const fMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.fireworksMesh = new THREE.InstancedMesh(fGeo, fMat, fireworkBudget);
    this.fireworksMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.fireworksMesh.frustumCulled = false;
    for (let i = 0; i < fireworkBudget; i++) {
      this._color.set(paletteHex[(i * 2) % paletteHex.length]);
      this.fireworksMesh.setColorAt(i, this._color);
      this.fireworkParticles.push({
        pos: new THREE.Vector3(0, -30, 0),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
      });
      this._dummy.position.set(0, -30, 0);
      this._dummy.scale.setScalar(0.001);
      this._dummy.updateMatrix();
      this.fireworksMesh.setMatrixAt(i, this._dummy.matrix);
    }
    if (this.fireworksMesh.instanceColor) this.fireworksMesh.instanceColor.needsUpdate = true;
    this.group.add(this.fireworksMesh);

    // Position car initially at track approach start
    this.fireworkNextBurstAt = isChamp ? 16.2 : 4.2;
    this.updateCarApproachPose(playerComp, isChamp ? 0 : 1, 0, 0.016);
  }

  private resolveRigJoints(
    root: THREE.Group,
    armL: THREE.Object3D,
    armR: THREE.Object3D,
    head: THREE.Object3D,
    torso?: THREE.Object3D
  ): SeasonJointCache {
    const existing = root.userData?._seasonJoints as SeasonJointCache | undefined;
    if (existing) return existing;
    const glbPiv = root.userData?.glbModularPivots as PodiumModularPivots | undefined;
    const proc = root.userData?.procArticulated as
      | {
          torso?: THREE.Object3D;
          headGroup?: THREE.Object3D;
          armL?: THREE.Object3D;
          armR?: THREE.Object3D;
          forearmL?: THREE.Object3D;
          forearmR?: THREE.Object3D;
          legL?: THREE.Object3D;
          legR?: THREE.Object3D;
          kneeL?: THREE.Object3D;
          kneeR?: THREE.Object3D;
          ankleL?: THREE.Object3D;
          ankleR?: THREE.Object3D;
        }
      | undefined;
    const cached: SeasonJointCache = {
      torso: glbPiv?.upperBodyPivot || proc?.torso || (root.userData?.torso as THREE.Object3D) || torso || root,
      head: glbPiv?.headMountPivot || proc?.headGroup || head,
      armL: proc?.armL || armL,
      armR: proc?.armR || armR,
      elbowL: glbPiv?.forearmRPivot || proc?.forearmL || (armL.userData?.elbowPivot as THREE.Object3D) || null,
      elbowR: glbPiv?.forearmLPivot || proc?.forearmR || (armR.userData?.elbowPivot as THREE.Object3D) || null,
      legL: proc?.legL || (root.userData?.legL as THREE.Object3D) || null,
      legR: proc?.legR || (root.userData?.legR as THREE.Object3D) || null,
      kneeL: glbPiv?.kneeRPivot || proc?.kneeL || null,
      kneeR: glbPiv?.kneeLPivot || proc?.kneeR || null,
      ankleL: proc?.ankleL || null,
      ankleR: proc?.ankleR || null,
    };
    if (root.userData) root.userData._seasonJoints = cached;
    return cached;
  }

  private dampRot(obj: THREE.Object3D | null | undefined, tx: number, ty: number, tz: number, dt: number, lambda = 10) {
    if (!obj) return;
    obj.rotation.x = THREE.MathUtils.damp(obj.rotation.x, tx, lambda, dt);
    obj.rotation.y = THREE.MathUtils.damp(obj.rotation.y, ty, lambda, dt);
    obj.rotation.z = THREE.MathUtils.damp(obj.rotation.z, tz, lambda, dt);
  }

  private updateCarApproachPose(
    comp: PhysicsEngine['carMeshComponents'][number],
    approachU: number,
    speedWorld: number,
    dt: number
  ) {
    const u = THREE.MathUtils.clamp(approachU, 0, 1);
    const smoothU = u * u * (3 - 2 * u);
    const localZ = THREE.MathUtils.lerp(-28.0, this.parcFermeLocalPos.z, smoothU);
    const localX = THREE.MathUtils.lerp(0.15, this.parcFermeLocalPos.x, smoothU);
    this.lastCarLocalZ = localZ;

    this._tmpPos.set(localX, 0.04, localZ).applyQuaternion(this.group.quaternion).add(this.group.position);
    comp.root.position.copy(this._tmpPos);
    comp.root.quaternion.copy(this.group.quaternion);
    if (u > 0.72) {
      const parkTurn = ((u - 0.72) / 0.28) * 0.08;
      comp.root.rotateY(parkTurn);
    }

    updateCarVisuals(comp, 0, speedWorld, speedWorld < 0.3, dt, {
      rpm: speedWorld > 0.5 ? 4200 : 0,
      driverMode: 'race',
    });
  }

  private triggerFireworkBurst(cx: number, cy: number, cz: number, countPerBurst: number) {
    let spawned = 0;
    const baseHue = ((this.fireworkBurstIndex * 0.27) % 1);
    this.fireworkBurstIndex += 1;
    for (let i = 0; i < this.fireworkParticles.length && spawned < countPerBurst; i++) {
      const fp = this.fireworkParticles[i];
      if (fp.life > 0) continue;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = 4.2 + Math.random() * 4.5;
      fp.pos.set(cx, cy, cz);
      fp.vel.set(
        Math.sin(phi) * Math.cos(theta) * speed,
        Math.cos(phi) * speed + 1.2,
        Math.sin(phi) * Math.sin(theta) * speed
      );
      fp.maxLife = 1.1 + Math.random() * 0.55;
      fp.life = fp.maxLife;
      if (this.fireworksMesh) {
        this._color.setHSL((baseHue + spawned * 0.025) % 1, 0.92, 0.64);
        this.fireworksMesh.setColorAt(i, this._color);
      }
      spawned += 1;
    }
    if (this.fireworksMesh?.instanceColor) {
      this.fireworksMesh.instanceColor.needsUpdate = true;
    }
  }

  private updateParticles(dt: number, confettiActive: boolean, fireworksActive: boolean) {
    if (this.confettiMesh) {
      if (confettiActive) {
        for (let i = 0; i < this.confettiParticles.length; i++) {
          const cp = this.confettiParticles[i];
          if (cp.life <= 0) {
            cp.pos.set(
              (Math.random() - 0.5) * 8.4,
              this.TERRACE_Y + 3.8 + Math.random() * 2.2,
              3.4 + (Math.random() - 0.5) * 4.2
            );
            cp.vel.set((Math.random() - 0.5) * 1.4, -1.2 - Math.random() * 1.4, (Math.random() - 0.5) * 1.4);
            cp.maxLife = 2.8 + Math.random() * 1.4;
            cp.life = cp.maxLife;
          }
        }
      }
      for (let i = 0; i < this.confettiParticles.length; i++) {
        const cp = this.confettiParticles[i];
        if (cp.life > 0) {
          cp.life -= dt;
          cp.pos.x += (cp.vel.x + Math.sin(this.elapsed * 3.1 + i) * 0.45) * dt;
          cp.pos.y += cp.vel.y * dt;
          cp.pos.z += (cp.vel.z + Math.cos(this.elapsed * 2.7 + i) * 0.45) * dt;
          cp.rot.x += cp.spin.x * dt;
          cp.rot.y += cp.spin.y * dt;
          cp.rot.z += cp.spin.z * dt;
          if (cp.pos.y < 0.05) cp.life = 0;
          const s = cp.life > 0 ? THREE.MathUtils.clamp(cp.life / 0.4, 0.25, 1.0) : 0.001;
          this._dummy.position.copy(cp.pos);
          this._dummy.rotation.copy(cp.rot);
          this._dummy.scale.setScalar(s);
        } else {
          this._dummy.position.set(0, -30, 0);
          this._dummy.scale.setScalar(0.001);
        }
        this._dummy.updateMatrix();
        this.confettiMesh.setMatrixAt(i, this._dummy.matrix);
      }
      this.confettiMesh.instanceMatrix.needsUpdate = true;
    }

    if (this.fireworksMesh) {
      if (fireworksActive && this.elapsed >= this.fireworkNextBurstAt) {
        const bx = (Math.random() - 0.5) * 11.0;
        const by = 10.5 + Math.random() * 3.8;
        const bz = 8.5 + Math.random() * 5.0;
        const burstSize = Math.max(8, Math.floor(this.fireworkParticles.length * 0.45));
        this.triggerFireworkBurst(bx, by, bz, burstSize);
        this.fireworkNextBurstAt = this.elapsed + 1.05;
      }

      for (let i = 0; i < this.fireworkParticles.length; i++) {
        const fp = this.fireworkParticles[i];
        if (fp.life > 0) {
          fp.life -= dt;
          fp.vel.y -= 3.8 * dt;
          fp.vel.multiplyScalar(0.985);
          fp.pos.addScaledVector(fp.vel, dt);
          const norm = Math.max(0, fp.life / fp.maxLife);
          this._dummy.position.copy(fp.pos);
          this._dummy.rotation.set(0, 0, 0);
          this._dummy.scale.setScalar(Math.max(0.01, norm * 1.45));
        } else {
          this._dummy.position.set(0, -30, 0);
          this._dummy.scale.setScalar(0.001);
        }
        this._dummy.updateMatrix();
        this.fireworksMesh.setMatrixAt(i, this._dummy.matrix);
      }
      this.fireworksMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private animateCrewArray(list: SeasonCrewMember[], t: number, dt: number, gatherProgress: number) {
    for (let i = 0; i < list.length; i++) {
      const m = list[i];
      const rig = m.rig;
      const prevX = rig.root.position.x;
      const prevZ = rig.root.position.z;
      rig.root.position.lerpVectors(m.basePos, m.gatherPos, gatherProgress);
      rig.root.rotation.y = THREE.MathUtils.damp(
        rig.root.rotation.y,
        THREE.MathUtils.lerp(m.baseYaw, m.gatherYaw, gatherProgress),
        6,
        dt
      );
      const speed = Math.hypot(rig.root.position.x - prevX, rig.root.position.z - prevZ) / Math.max(0.004, dt);
      const isWalking = speed > 0.25;
      const j = this.resolveRigJoints(rig.root, rig.armL, rig.armR, rig.head, rig.torso);

      const phase = t * 5.2 + m.phase;
      if (isWalking) {
        const stride = Math.sin(t * 8.4 + m.phase) * 0.45;
        this.dampRot(j.legL, stride, 0, 0, dt, 12);
        this.dampRot(j.legR, -stride, 0, 0, dt, 12);
        this.dampRot(j.kneeL, Math.max(0.06, -Math.cos(t * 8.4 + m.phase) * 0.5), 0, 0, dt, 12);
        this.dampRot(j.kneeR, Math.max(0.06, Math.cos(t * 8.4 + m.phase) * 0.5), 0, 0, dt, 12);
        this.dampRot(j.armL, -stride * 0.65, 0, -0.1, dt, 12);
        this.dampRot(j.armR, stride * 0.65, 0, 0.1, dt, 12);
        this.dampRot(j.torso, 0.06, -stride * 0.12, 0, dt, 10);
      } else if (m.mode === 'cheer') {
        const hop = Math.max(0, Math.sin(phase)) * 0.04;
        rig.root.position.y = m.basePos.y + hop;
        this.dampRot(j.legL, -0.05, 0.04, 0, dt, 10);
        this.dampRot(j.legR, 0.04, -0.04, 0, dt, 10);
        this.dampRot(j.kneeL, 0.12, 0, 0, dt, 10);
        this.dampRot(j.kneeR, 0.1, 0, 0, dt, 10);
        this.dampRot(j.armL, -2.25 + Math.sin(phase) * 0.25, 0, -0.25, dt, 10);
        this.dampRot(j.armR, -2.28 + Math.cos(phase) * 0.25, 0, 0.25, dt, 10);
        this.dampRot(j.elbowL, -0.28, 0, 0, dt, 10);
        this.dampRot(j.elbowR, -0.28, 0, 0, dt, 10);
        this.dampRot(j.torso, -0.05, Math.sin(t * 1.9 + m.phase) * 0.08, 0, dt, 8);
      } else if (m.mode === 'wave') {
        const wv = Math.sin(t * 6.5 + m.phase) * 0.32;
        this.dampRot(j.armR, -2.1, 0, 0.35 + wv, dt, 10);
        this.dampRot(j.elbowR, -0.35 + Math.abs(wv) * 0.25, 0, 0, dt, 10);
        this.dampRot(j.armL, -0.24, 0, -0.14, dt, 10);
        this.dampRot(j.elbowL, -0.32, 0, 0, dt, 10);
        this.dampRot(j.torso, 0.02, Math.sin(t * 1.6 + m.phase) * 0.1, 0, dt, 8);
      } else {
        // work / calm inspection
        const breathe = Math.sin(t * 2.1 + m.phase) * 0.03;
        this.dampRot(j.armL, -0.25 + breathe, 0.12, -0.1, dt, 8);
        this.dampRot(j.armR, -0.35 - breathe, -0.12, 0.1, dt, 8);
        this.dampRot(j.elbowL, -0.55, 0, 0, dt, 8);
        this.dampRot(j.elbowR, -0.62, 0, 0, dt, 8);
        this.dampRot(j.torso, 0.05 + breathe * 0.4, Math.sin(t * 0.9 + m.phase) * 0.06, 0, dt, 8);
      }

      animateHumanExpression(rig.head, t, m.phase, false);
      if (rig.root.userData?.isGlbPilot) {
        animateGlbPilotRig(rig.root, t, {
          dt,
          state: isWalking ? 'walk' : m.mode === 'work' ? 'work' : m.mode,
          controlArms: false,
          controlHead: false,
          controlLegs: false,
        });
      }
    }
  }

  public update(
    dtRaw: number,
    timeSec: number,
    camera: THREE.PerspectiveCamera,
    physics: PhysicsEngine
  ): SeasonEndCinematicProgress {
    const dt = Number.isFinite(dtRaw) ? THREE.MathUtils.clamp(dtRaw, 0.001, 0.06) : 0.016;
    this.elapsed = Math.min(this.duration, this.elapsed + dt);
    const t = this.elapsed;

    this.group.updateMatrixWorld(true);
    this.group.getWorldQuaternion(this._groupQuatInv);
    this._groupQuatInv.invert();

    // Ripple flags
    for (let f = 0; f < this.wavingFlags.length; f++) {
      const fl = this.wavingFlags[f];
      const posAttr = fl.geo.attributes.position;
      for (let i = 0; i < posAttr.count; i++) {
        const vx = posAttr.getX(i);
        const vy = posAttr.getY(i);
        const pinFactor = THREE.MathUtils.clamp((vx + 0.46) / 0.92, 0, 1);
        const wave = Math.sin(timeSec * 4.2 + vx * 5.0 + vy * 2.0 + fl.phase) * 0.06 * pinFactor;
        posAttr.setZ(i, fl.baseZ[i] + wave);
      }
      posAttr.needsUpdate = true;
    }

    const pComp = physics.carMeshComponents[0];

    if (this.variant === 'garage_summary') {
      if (this.playerDriverRig) {
        const j = this.resolveRigJoints(
          this.playerDriverRig.root,
          this.playerDriverRig.armL,
          this.playerDriverRig.armR,
          this.playerDriverRig.headGroup
        );
        const breathe = Math.sin(t * 2.0) * 0.025;
        this.dampRot(j.torso, 0.03 + breathe, Math.sin(t * 0.7) * 0.06, 0, dt, 6);
        this.dampRot(j.armL, -0.14 + breathe, 0.06, -0.1, dt, 6);
        this.dampRot(j.armR, -0.18 - breathe, -0.06, 0.1, dt, 6);
        this.dampRot(j.elbowL, -0.34, 0, 0, dt, 6);
        this.dampRot(j.elbowR, -0.38, 0, 0, dt, 6);
        this.dampRot(j.head, 0.04, 0.25 + Math.sin(t * 0.65) * 0.22, 0, dt, 5);
        animateHumanExpression(this.playerDriverRig.headGroup, timeSec, 0.2, false);
        if (this.playerDriverRig.root.userData?.isGlbPilot) {
          animateGlbPilotRig(this.playerDriverRig.root, timeSec, {
            dt,
            state: 'idle',
            controlArms: false,
            controlHead: false,
            controlLegs: false,
          });
        }
      }
      this.animateCrewArray(this.crewMembers, timeSec, dt, 0);

      const u = THREE.MathUtils.clamp(t / this.duration, 0, 1);
      const localCamX = THREE.MathUtils.lerp(-2.9, -1.65, u);
      const localCamY = THREE.MathUtils.lerp(1.55, 1.72, u);
      const localCamZ = THREE.MathUtils.lerp(2.75, 3.35, u);
      this._camPos.set(localCamX, localCamY, localCamZ).applyQuaternion(this.group.quaternion).add(this.group.position);
      this._camLook.set(-0.55, 1.15, 0.3).applyQuaternion(this.group.quaternion).add(this.group.position);

      camera.fov = 44;
      camera.updateProjectionMatrix();
      if (t <= dt * 1.5) camera.position.copy(this._camPos);
      else camera.position.lerp(this._camPos, 1 - Math.exp(-4.5 * dt));
      camera.lookAt(this._camLook);

      const fadeOut = u > 0.88 ? THREE.MathUtils.clamp((u - 0.88) / 0.12, 0, 1) : 0;
      const fadeIn = t < 0.45 ? 1 - t / 0.45 : 0;
      return {
        variant: 'garage_summary',
        act: 'garage_reflection',
        elapsed: t,
        duration: this.duration,
        fadeAlpha: Math.max(fadeIn, fadeOut),
        showTitleCard: t >= 1.0,
        finished: t >= this.duration - 0.02,
      };
    }

    if (this.variant === 'podium_runnerup') {
      if (pComp) this.updateCarApproachPose(pComp, 1, 0, dt);
      const awardAt = 3.5;
      const gotTrophy = t >= awardAt + 0.8;
      if (gotTrophy) this.trophyDelivered = true;

      if (this.playerDriverRig) {
        const rig = this.playerDriverRig;
        const j = this.resolveRigJoints(rig.root, rig.armL, rig.armR, rig.headGroup);
        rig.root.position.copy(this.podiumStepTargetPos);
        rig.root.rotation.y = Math.PI;
        if (!gotTrophy) {
          this.dampRot(j.torso, 0.08, 0.1, 0, dt, 8);
          this.dampRot(j.armR, -1.0, 0.12, 0.1, dt, 8);
          this.dampRot(j.elbowR, -0.52, 0, 0, dt, 8);
          this.dampRot(j.armL, -0.25, 0, -0.12, dt, 8);
          this.dampRot(j.head, 0.06, Math.sin(t * 1.5) * 0.2, 0, dt, 8);
        } else {
          // Hold trophy in right hand and wave left hand proudly
          const wv = Math.sin(t * 5.2) * 0.24;
          this.dampRot(j.torso, -0.04, Math.sin(t * 1.8) * 0.12, 0, dt, 8);
          this.dampRot(j.armR, -1.65 + Math.sin(t * 3.2) * 0.1, 0.1, 0.18, dt, 9);
          this.dampRot(j.elbowR, -0.68, 0, 0, dt, 9);
          this.dampRot(j.armL, -2.15 + wv, 0, -0.28 - wv * 0.5, dt, 9);
          this.dampRot(j.elbowL, -0.32, 0, 0, dt, 9);
          this.dampRot(j.head, -0.08, Math.sin(t * 1.7) * 0.28, 0, dt, 8);
        }
        animateHumanExpression(rig.headGroup, timeSec, 0.3, false);
        if (rig.root.userData?.isGlbPilot) {
          animateGlbPilotRig(rig.root, timeSec, {
            dt,
            state: gotTrophy ? 'wave' : 'idle',
            controlArms: false,
            controlHead: false,
            controlLegs: false,
          });
        }
      }

      if (this.trophyGroup && this.trophyDelivered && this.handSocketR) {
        this.handSocketR.updateWorldMatrix(true, false);
        this.handSocketR.getWorldPosition(this._tmpPos);
        this.group.worldToLocal(this._tmpPos);
        this.trophyGroup.position.copy(this._tmpPos);
        this.handSocketR.getWorldQuaternion(this._tmpQuat);
        this._tmpQuat.premultiply(this._groupQuatInv);
        this._euler.set(1.85, 0, 0, 'XYZ');
        this._tmpQuatB.setFromEuler(this._euler);
        this._tmpQuat.multiply(this._tmpQuatB);
        this.trophyGroup.quaternion.copy(this._tmpQuat);
      }

      if (this.presenterRig) {
        this.animateCrewArray([this.presenterRig], timeSec, dt, 0);
      }
      this.animateCrewArray(this.crewMembers, timeSec, dt, 1);
      this.animateCrewArray(this.crowdMembers, timeSec, dt, 0);
      this.updateParticles(dt, t >= 4.2, t >= 4.2);

      const u = THREE.MathUtils.clamp(t / this.duration, 0, 1);
      if (t < 3.6) {
        const p = t / 3.6;
        this._camPos
          .set(THREE.MathUtils.lerp(-4.8, -1.8, p), THREE.MathUtils.lerp(4.2, 2.7, p), THREE.MathUtils.lerp(-5.5, -0.8, p))
          .applyQuaternion(this.group.quaternion)
          .add(this.group.position);
        this._camLook.copy(this.podiumStepTargetPos).add(new THREE.Vector3(0, 1.0, 0)).applyQuaternion(this.group.quaternion).add(this.group.position);
      } else if (t < 9.5) {
        const orbit = (t - 3.6) * 0.35;
        this._camPos
          .set(Math.sin(orbit) * 3.1, this.TERRACE_Y + 1.55, 4.6 - Math.cos(orbit) * 3.4)
          .applyQuaternion(this.group.quaternion)
          .add(this.group.position);
        this._camLook.set(0, this.podiumStepTargetPos.y + 1.05, this.podiumStepTargetPos.z).applyQuaternion(this.group.quaternion).add(this.group.position);
      } else {
        const w = (t - 9.5) / (this.duration - 9.5);
        this._camPos
          .set(THREE.MathUtils.lerp(1.5, 4.2, w), THREE.MathUtils.lerp(3.2, 5.4, w), THREE.MathUtils.lerp(0.5, -3.5, w))
          .applyQuaternion(this.group.quaternion)
          .add(this.group.position);
        this._camLook.set(0, this.TERRACE_Y + 1.4, 3.8).applyQuaternion(this.group.quaternion).add(this.group.position);
      }

      camera.fov = 45;
      camera.updateProjectionMatrix();
      if (t <= dt * 1.5) camera.position.copy(this._camPos);
      else camera.position.lerp(this._camPos, 1 - Math.exp(-4.5 * dt));
      camera.lookAt(this._camLook);

      const fadeIn = t < 0.45 ? 1 - t / 0.45 : 0;
      const fadeOut = t > this.duration - 1.2 ? THREE.MathUtils.clamp((t - (this.duration - 1.2)) / 1.2, 0, 1) : 0;
      return {
        variant: 'podium_runnerup',
        act: 'runnerup_podium',
        elapsed: t,
        duration: this.duration,
        fadeAlpha: Math.max(fadeIn, fadeOut),
        showTitleCard: t >= 5.0 && t < this.duration - 0.6,
        finished: t >= this.duration - 0.02,
      };
    }

    // =====================================================
    // CHAMPION (1º) 5-ACT CEREMONY SCRIPT (29.0s)
    // Act 1 (0–5s): Aerial over track & start/finish gantry at dusk
    // Act 2 (5–10s): Car enters Parc Fermé slowly, crew running & cheering
    // Act 3 (10–16s): Driver exits car, takes off helmet, walks to podium
    // Act 4 (16–23s): Top step, receives gold trophy, raises BOTH arms + hop, confetti & fireworks, contra-plongée
    // Act 5 (23–29s): Team gathers, wide rising crane shot, CAMPEÃO [ANO], fade
    // =====================================================
    let act: SeasonEndCinematicAct = 'aerial';
    if (t < 5.0) act = 'aerial';
    else if (t < 10.0) act = 'parc_ferme';
    else if (t < 16.0) act = 'driver_walk';
    else if (t < 23.0) act = 'trophy_lift';
    else act = 'team_finale';

    // Car motion: enters slowly during 5–10s (and pre-positioned at gantry approach during 0–5s)
    if (pComp) {
      if (t < 5.0) {
        this.updateCarApproachPose(pComp, 0.04 + (t / 5.0) * 0.14, 5.2, dt);
        pComp.pilotGroup.visible = true;
      } else if (t < 10.0) {
        const u = (t - 5.0) / 5.0;
        const speedW = (1 - THREE.MathUtils.smoothstep(u, 0.65, 1.0)) * 5.8;
        this.updateCarApproachPose(pComp, 0.18 + u * 0.82, speedW, dt);
        pComp.pilotGroup.visible = true;
      } else {
        this.updateCarApproachPose(pComp, 1.0, 0, dt);
        pComp.pilotGroup.visible = false;
      }
    }

    // Driver animation & helmet removal (10s+)
    if (this.playerDriverRig) {
      const rig = this.playerDriverRig;
      if (t < 10.0) {
        rig.root.visible = false;
      } else {
        rig.root.visible = true;
        const j = this.resolveRigJoints(rig.root, rig.armL, rig.armR, rig.headGroup);

        if (t < 11.7) {
          // Driver steps out beside cockpit & takes off helmet
          const removeP = THREE.MathUtils.clamp((t - 10.0) / 1.7, 0, 1);
          rig.root.position.copy(this.driverWalkStartPos);
          rig.root.rotation.y = THREE.MathUtils.damp(rig.root.rotation.y, 0.25, 8, dt);

          const armLift = removeP < 0.38
            ? THREE.MathUtils.lerp(-0.4, -2.05, removeP / 0.38)
            : THREE.MathUtils.lerp(-2.05, -0.35, (removeP - 0.38) / 0.62);
          this.dampRot(j.armR, armLift, 0.18, 0.22, dt, 14);
          this.dampRot(j.elbowR, -0.85 + Math.sin(removeP * Math.PI) * -0.45, 0, 0, dt, 14);
          this.dampRot(j.armL, -0.35, -0.1, -0.16, dt, 12);
          this.dampRot(j.elbowL, -0.45, 0, 0, dt, 12);
          this.dampRot(j.torso, 0.04, 0.12, 0, dt, 10);
          this.dampRot(j.head, -0.06, Math.sin(removeP * Math.PI) * 0.15, 0, dt, 10);

          if (this.detachedHelmet && this.handSocketR) {
            this.detachedHelmet.visible = true;
            if (removeP < 0.32) {
              // Seated on head before lifting off
              this.detachedHelmet.position.set(
                this.driverWalkStartPos.x,
                this.driverWalkStartPos.y + 1.58,
                this.driverWalkStartPos.z
              );
              this.detachedHelmet.rotation.set(0, rig.root.rotation.y, 0);
            } else if (removeP < 0.88) {
              this.handSocketR.updateWorldMatrix(true, false);
              this.handSocketR.getWorldPosition(this._tmpPos);
              this.group.worldToLocal(this._tmpPos);
              this.detachedHelmet.position.copy(this._tmpPos);
              this.detachedHelmet.rotation.set(0.35, rig.root.rotation.y + 0.4, 0.2);
            } else {
              // Placed cleanly onto side helmet stand
              this.detachedHelmet.position.lerpVectors(
                this.detachedHelmet.position,
                this.helmetPedestalPos,
                THREE.MathUtils.clamp((removeP - 0.88) / 0.12, 0, 1)
              );
              this.detachedHelmet.rotation.set(0, 0.4, 0);
            }
          }
        } else if (t < 16.0) {
          // Driver walks smoothly along red carpet & climbs podium steps to P1
          if (this.detachedHelmet) {
            this.detachedHelmet.visible = true;
            this.detachedHelmet.position.copy(this.helmetPedestalPos);
            this.detachedHelmet.rotation.set(0, 0.4, 0);
          }
          const walkTotal = THREE.MathUtils.clamp((t - 11.7) / 4.0, 0, 1);
          if (walkTotal < 0.45) {
            const w = walkTotal / 0.45;
            rig.root.position.lerpVectors(this.driverWalkStartPos, this.driverStairBasePos, w);
          } else if (walkTotal < 0.78) {
            const w = (walkTotal - 0.45) / 0.33;
            rig.root.position.lerpVectors(this.driverStairBasePos, this.driverTerracePos, w);
          } else {
            const w = (walkTotal - 0.78) / 0.22;
            rig.root.position.lerpVectors(this.driverTerracePos, this.podiumStepTargetPos, w);
          }

          if (walkTotal < 0.96) {
            const walkPhase = t * 8.5;
            const stride = Math.sin(walkPhase) * 0.52;
            const lift = Math.cos(walkPhase);
            rig.root.position.y += Math.abs(Math.sin(walkPhase)) * 0.032;
            rig.root.rotation.y = THREE.MathUtils.damp(rig.root.rotation.y, 0.0, 10, dt);
            this.dampRot(j.legL, stride, 0, 0, dt, 14);
            this.dampRot(j.legR, -stride, 0, 0, dt, 14);
            this.dampRot(j.kneeL, Math.max(0.08, -lift * 0.58), 0, 0, dt, 14);
            this.dampRot(j.kneeR, Math.max(0.08, lift * 0.58), 0, 0, dt, 14);
            this.dampRot(j.armL, -stride * 0.68 - 0.05, 0, -0.1, dt, 14);
            this.dampRot(j.armR, stride * 0.68 - 0.05, 0, 0.1, dt, 14);
            this.dampRot(j.elbowL, -0.38, 0, 0, dt, 14);
            this.dampRot(j.elbowR, -0.38, 0, 0, dt, 14);
            this.dampRot(j.torso, 0.08, -stride * 0.14, 0, dt, 12);
            this.dampRot(j.head, -0.04, Math.sin(t * 2.0) * 0.12, 0, dt, 10);
          } else {
            // Turn to face crowd (-Z, yaw = PI) on P1 plinth
            rig.root.position.copy(this.podiumStepTargetPos);
            rig.root.rotation.y = THREE.MathUtils.damp(rig.root.rotation.y, Math.PI, 8, dt);
            this.dampRot(j.legL, -0.04, 0.05, 0, dt, 10);
            this.dampRot(j.legR, 0.04, -0.05, 0, dt, 10);
            this.dampRot(j.kneeL, 0.08, 0, 0, dt, 10);
            this.dampRot(j.kneeR, 0.05, 0, 0, dt, 10);
            this.dampRot(j.armL, -0.22, 0, -0.12, dt, 10);
            this.dampRot(j.armR, -0.22, 0, 0.12, dt, 10);
            this.dampRot(j.head, -0.05, Math.sin(t * 2.2) * 0.18, 0, dt, 10);
          }
        } else if (t < 23.0) {
          // Act 4: Receive gold trophy (16.0-17.2s) -> Double-Arm Hoist + Victory Hop (17.2-23.0s)
          rig.root.rotation.y = THREE.MathUtils.damp(rig.root.rotation.y, Math.PI, 8, dt);
          if (t < 17.15) {
            rig.root.position.copy(this.podiumStepTargetPos);
            this.dampRot(j.torso, 0.12, -0.14, 0, dt, 10);
            this.dampRot(j.armR, -1.06, 0.18, 0.08, dt, 11);
            this.dampRot(j.elbowR, -0.58, 0, 0, dt, 11);
            this.dampRot(j.armL, -1.02, -0.18, -0.08, dt, 11);
            this.dampRot(j.elbowL, -0.58, 0, 0, dt, 11);
            this.dampRot(j.head, 0.1, -0.12, 0, dt, 10);
            if (t >= 16.65) this.trophyDelivered = true;
          } else {
            this.trophyDelivered = true;
            const hoistT = t - 17.15;
            const cheer = Math.sin(hoistT * 5.2);
            const hop = Math.max(0, cheer) * 0.075;
            rig.root.position.x = this.podiumStepTargetPos.x;
            rig.root.position.z = this.podiumStepTargetPos.z;
            rig.root.position.y = THREE.MathUtils.damp(rig.root.position.y, this.podiumStepTargetPos.y + hop, 14, dt);

            const kneeFlex = 0.22 * (1 - Math.max(0, cheer));
            this.dampRot(j.legL, -kneeFlex * 0.45, 0.06, 0.02, dt, 12);
            this.dampRot(j.legR, -kneeFlex * 0.45, -0.06, -0.02, dt, 12);
            this.dampRot(j.kneeL, kneeFlex, 0, 0, dt, 12);
            this.dampRot(j.kneeR, kneeFlex, 0, 0, dt, 12);

            const hoistPump = Math.sin(hoistT * 4.4) * 0.11;
            const crowdScan = Math.sin(hoistT * 1.4) * 0.24;
            this.dampRot(j.torso, -0.1, crowdScan * 0.35, 0, dt, 10);
            this.dampRot(j.armR, -2.48 + hoistPump, 0.16, 0.14, dt, 10);
            this.dampRot(j.elbowR, -0.24, 0, 0, dt, 10);
            this.dampRot(j.armL, -2.48 + hoistPump, -0.16, -0.14, dt, 10);
            this.dampRot(j.elbowL, -0.24, 0, 0, dt, 10);
            this.dampRot(j.head, -0.16, crowdScan * 0.65, 0, dt, 9);
          }
        } else {
          // Act 5: Proudly hoisting trophy during wide finale crane shot
          this.trophyDelivered = true;
          const cheer = Math.sin(t * 4.2);
          rig.root.position.x = this.podiumStepTargetPos.x;
          rig.root.position.z = this.podiumStepTargetPos.z;
          rig.root.position.y = THREE.MathUtils.damp(rig.root.position.y, this.podiumStepTargetPos.y + Math.max(0, cheer) * 0.045, 10, dt);
          rig.root.rotation.y = THREE.MathUtils.damp(rig.root.rotation.y, Math.PI, 8, dt);
          this.dampRot(j.torso, -0.08, Math.sin(t * 1.2) * 0.15, 0, dt, 8);
          this.dampRot(j.armR, -2.42 + cheer * 0.1, 0.15, 0.14, dt, 8);
          this.dampRot(j.elbowR, -0.26, 0, 0, dt, 8);
          this.dampRot(j.armL, -2.42 + cheer * 0.1, -0.15, -0.14, dt, 8);
          this.dampRot(j.elbowL, -0.26, 0, 0, dt, 8);
          this.dampRot(j.head, -0.14, Math.sin(t * 1.5) * 0.2, 0, dt, 8);
        }

        animateHumanExpression(rig.headGroup, timeSec, 0.1, false);
        if (rig.root.userData?.isGlbPilot) {
          const st: CharacterAnimState =
            t >= 11.7 && t < 15.8 ? 'walk' : t >= 17.15 ? 'cheer' : 'idle';
          animateGlbPilotRig(rig.root, timeSec, {
            dt,
            state: st,
            controlArms: false,
            controlHead: false,
            controlLegs: false,
          });
        }
      }
    }

    // Center raised trophy cleanly between both raised hands when hoisted!
    if (this.trophyGroup && this.trophyDelivered && this.handSocketR && this.handSocketL) {
      this.handSocketR.updateWorldMatrix(true, false);
      this.handSocketL.updateWorldMatrix(true, false);
      this.handSocketR.getWorldPosition(this._tmpPos);
      this.handSocketL.getWorldPosition(this._tmpPosB);
      this._tmpPos.lerp(this._tmpPosB, 0.5);
      this.group.worldToLocal(this._tmpPos);
      this._tmpPos.y += 0.06;
      this.trophyGroup.position.lerp(this._tmpPos, 1 - Math.exp(-16 * dt));
      this.trophyGroup.rotation.set(0, Math.PI + Math.sin(t * 1.2) * 0.18, 0);
    }

    // Presenter animation (extends trophy during 16.0..16.8, then cheers)
    if (this.presenterRig) {
      const pRig = this.presenterRig.rig;
      const pj = this.resolveRigJoints(pRig.root, pRig.armL, pRig.armR, pRig.head, pRig.torso);
      if (t >= 15.8 && t < 17.2) {
        pRig.root.position.x = THREE.MathUtils.damp(pRig.root.position.x, -1.05, 5, dt);
        pRig.root.position.z = THREE.MathUtils.damp(pRig.root.position.z, 4.6 - 0.25, 5, dt);
        this.dampRot(pj.armL, -1.05, 0.1, -0.1, dt, 10);
        this.dampRot(pj.armR, -1.05, -0.1, 0.1, dt, 10);
        this.dampRot(pj.elbowL, -0.45, 0, 0, dt, 10);
        this.dampRot(pj.elbowR, -0.45, 0, 0, dt, 10);
      } else {
        pRig.root.position.x = THREE.MathUtils.damp(pRig.root.position.x, this.presenterRig.basePos.x, 4, dt);
        pRig.root.position.z = THREE.MathUtils.damp(pRig.root.position.z, this.presenterRig.basePos.z, 4, dt);
        this.animateCrewArray([this.presenterRig], timeSec, dt, t >= 17.2 ? 1 : 0);
      }
    }

    // Team mechanics & crowd cheering (crew move smoothly alongside car in Act 2 & gather around podium in Act 5)
    const crewGather =
      t < 5.0 ? 0 : t < 10.0 ? THREE.MathUtils.smoothstep((t - 5.0) / 5.0, 0, 1) * 0.35 : t < 23.0 ? 0.35 + THREE.MathUtils.smoothstep((t - 10.0) / 8.0, 0, 1) * 0.35 : 1.0;
    this.animateCrewArray(this.crewMembers, timeSec, dt, crewGather);
    this.animateCrewArray(this.crowdMembers, timeSec, dt, 0);

    // Confetti & Fireworks in Acts 4 & 5
    this.updateParticles(dt, t >= 16.8, t >= 16.8);

    // Spotlight flicker/pulse polish on trophy
    if (this.trophyGlowLight) {
      this.trophyGlowLight.intensity = t >= 16.5 ? 3.2 + Math.sin(t * 7.2) * 0.45 : 1.8;
    }

    // Camera Choreography across the 5 Champion Acts
    let fov = 46;
    if (t < 5.0) {
      // Act 1: Aerial sweep at sunset over track straight, Start/Finish gantry & podium
      const p = t / 5.0;
      const smoothP = THREE.MathUtils.smoothstep(p, 0, 1);
      this._camPos
        .set(
          THREE.MathUtils.lerp(7.5, -4.5, smoothP),
          THREE.MathUtils.lerp(13.5, 6.2, smoothP),
          THREE.MathUtils.lerp(-42.0, -18.0, smoothP)
        )
        .applyQuaternion(this.group.quaternion)
        .add(this.group.position);
      this._camLook
        .set(0, THREE.MathUtils.lerp(1.8, 2.2, smoothP), THREE.MathUtils.lerp(-14.0, 2.5, smoothP))
        .applyQuaternion(this.group.quaternion)
        .add(this.group.position);
      fov = 52;
    } else if (t < 10.0) {
      // Act 2: Car slowly enters Parc Fermé surrounded by running & cheering crew
      const p = (t - 5.0) / 5.0;
      const trackX = THREE.MathUtils.lerp(-3.4, 3.6, THREE.MathUtils.smoothstep(p, 0, 1));
      this._camPos
        .set(trackX, THREE.MathUtils.lerp(2.25, 1.85, p), this.lastCarLocalZ + 4.8 - p * 0.8)
        .applyQuaternion(this.group.quaternion)
        .add(this.group.position);
      this._camLook
        .set(0, 0.95, this.lastCarLocalZ)
        .applyQuaternion(this.group.quaternion)
        .add(this.group.position);
      fov = 46;
    } else if (t < 16.0) {
      // Act 3: Driver exits, removes helmet, walks to podium (travelling -> close-up)
      const dPos = this.playerDriverRig ? this.playerDriverRig.root.position : this.driverWalkStartPos;
      if (t < 13.8) {
        const p = (t - 10.0) / 3.8;
        this._camPos
          .set(THREE.MathUtils.lerp(-2.55, 2.1, p), dPos.y + 1.52, dPos.z + THREE.MathUtils.lerp(1.4, 2.2, p))
          .applyQuaternion(this.group.quaternion)
          .add(this.group.position);
        this._camLook
          .set(dPos.x, dPos.y + 1.38, dPos.z)
          .applyQuaternion(this.group.quaternion)
          .add(this.group.position);
        fov = 42;
      } else {
        // Close-up framing helmetless driver stepping onto top podium plinth
        const p = (t - 13.8) / 2.2;
        this._camPos
          .set(THREE.MathUtils.lerp(1.15, 0.45, p), dPos.y + 1.68, dPos.z - 1.95)
          .applyQuaternion(this.group.quaternion)
          .add(this.group.position);
        this._camLook
          .set(dPos.x, dPos.y + 1.56, dPos.z)
          .applyQuaternion(this.group.quaternion)
          .add(this.group.position);
        fov = 36;
      }
    } else if (t < 23.0) {
      // Act 4: Contra-plongée (low-angle hero orbit) circling champion raising the gold trophy
      const p = (t - 16.0) / 7.0;
      const orbitAng = -0.35 + p * Math.PI * 0.95;
      const rad = 2.95;
      this._camPos
        .set(
          Math.sin(orbitAng) * rad,
          this.TERRACE_Y + 0.42, // Low angle looking up!
          this.podiumStepTargetPos.z - Math.cos(orbitAng) * rad
        )
        .applyQuaternion(this.group.quaternion)
        .add(this.group.position);
      this._camLook
        .set(this.podiumStepTargetPos.x, this.podiumStepTargetPos.y + 1.42, this.podiumStepTargetPos.z)
        .applyQuaternion(this.group.quaternion)
        .add(this.group.position);
      fov = 44;
    } else {
      // Act 5: Team gathers around podium, wide crane shot rises & pulls back
      const p = THREE.MathUtils.clamp((t - 23.0) / 6.0, 0, 1);
      const smoothP = THREE.MathUtils.smoothstep(p, 0, 1);
      this._camPos
        .set(
          THREE.MathUtils.lerp(1.8, 0.0, smoothP),
          THREE.MathUtils.lerp(3.1, 7.6, smoothP),
          THREE.MathUtils.lerp(0.4, -7.8, smoothP)
        )
        .applyQuaternion(this.group.quaternion)
        .add(this.group.position);
      this._camLook
        .set(0, THREE.MathUtils.lerp(this.TERRACE_Y + 1.35, this.TERRACE_Y + 2.1, smoothP), 4.1)
        .applyQuaternion(this.group.quaternion)
        .add(this.group.position);
      fov = THREE.MathUtils.lerp(48, 54, smoothP);
    }

    camera.fov = THREE.MathUtils.damp(camera.fov, fov, 5.5, dt);
    camera.updateProjectionMatrix();
    if (t <= dt * 1.5) {
      camera.position.copy(this._camPos);
    } else {
      camera.position.lerp(this._camPos, 1 - Math.exp(-5.0 * dt));
    }
    camera.lookAt(this._camLook);

    const fadeIn = t < 0.45 ? 1 - t / 0.45 : 0;
    const fadeOut = t > 27.6 ? THREE.MathUtils.clamp((t - 27.6) / 1.4, 0, 1) : 0;
    return {
      variant: 'champion',
      act,
      elapsed: t,
      duration: this.duration,
      fadeAlpha: Math.max(fadeIn, fadeOut),
      showTitleCard: t >= 23.0 && t < 28.6,
      finished: t >= this.duration - 0.02,
    };
  }

  public dispose(physics?: PhysicsEngine | null) {
    if (physics) {
      physics.carMeshComponents.forEach((comp, idx) => {
        const saved = this.savedCarsState[idx];
        if (saved) {
          comp.root.position.copy(saved.pos);
          comp.root.quaternion.copy(saved.quat);
          comp.root.visible = saved.visible;
          comp.pilotGroup.visible = saved.pilotVisible;
        }
      });
    }
    this.scene.remove(this.group);
    disposeGroupDeep(this.group, this.extraTextures);
    this.extraTextures = [];
    this.crewMembers = [];
    this.crowdMembers = [];
    this.wavingFlags = [];
    this.confettiParticles = [];
    this.fireworkParticles = [];
    this.projectorLights = [];
    this.projectorBeams = [];
    this.playerDriverRig = null;
    this.presenterRig = null;
    this.detachedHelmet = null;
    this.trophyGroup = null;
    this.confettiMesh = null;
    this.fireworksMesh = null;
  }
}
