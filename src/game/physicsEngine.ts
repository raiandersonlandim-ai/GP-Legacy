import * as THREE from 'three';
import {
  CarState,
  AIDifficulty,
  CarCustomization,
  LegendaryChallenge,
  TireCompound,
  ReplayFrame,
  WheelTelemetry,
  RacingLineMode,
  RealismLevel,
  RaceFlagStatus,
  CharacterDef,
  CustomDriverProfile,
  DriverAttributes,
  CareerRivalState,
  TrackTheme,
  PreRaceStrategy,
  RaceWeatherForecast,
  GridOpponentInfo,
  FuelLoadMode,
  PitPhase,
} from '../types/game';
import {
  CHARACTERS,
  AI_RIVALS,
  CarMeshComponents,
  buildCar3D,
  buildModernF1TeamRivals,
  getDriverShortCode,
  resolveCharacterDef,
  updateCarVisuals,
  updateCarLOD,
  setCarShadowCasting,
  setCarTireCompoundVisual,
  animatePitCrewRig,
} from './carBuilder';
import {
  TrackData,
  PIT_CORRIDOR_T,
  PitCorridorConfig,
  getPitCorridorConfig,
  getEffectiveTrackGrip,
  samplePitRibbonMetrics,
  samplePitSurfaceY,
  sampleTrackFrame,
  sampleTrackFrameInto,
  sampleTargetSpeed,
  sampleTrackRunoff,
  sampleTrackSurfaceDynamic,
} from './trackBuilder';
import { ItemSystem } from './itemSystem';
import { ParticleSystem } from './particles';
import { soundManager } from '../audio/soundManager';
import {
  TYRE_COMPOUNDS,
  computeTireTempGripMultiplier,
  getRecommendedTyreCompound,
  getTyreCompoundMetrics,
  selectAiStartTyreCompound,
} from './tyreCompounds';
import { PERF_FLAGS } from '../utils/perfFlags';

export { TYRE_COMPOUNDS };

/**
 * Configuração dos níveis de dificuldade da IA selecionáveis no menu.
 * Fácil = 85% do jogador | Normal = 97% (padrão) | Difícil = 100%
 */
export const AI_DIFFICULTY = {
  easy: {
    /** Multiplicador de velocidade máxima da IA em relação ao jogador */
    aiSpeedMultiplier: 0.85,
    /** Multiplicador de aceleração da IA em relação ao jogador */
    aiAccelMultiplier: 0.85,
    /** Multiplicador de velocidade alvo da IA em curvas */
    aiCornerSpeedMultiplier: 0.85,
    /** Redução máxima de ritmo quando a IA abre > 150 m à frente do jogador */
    rubberBandStrength: 0.04,
    /** Ganho máximo de recuperação quando a IA está > 80 m atrás do jogador */
    recoveryRubberBandStrength: 0.0,
    /** Chance base de pequeno erro de curva da IA a cada entrada de curva */
    aiMistakeChance: 0.22,
  },
  medium: {
    /** Multiplicador de velocidade máxima da IA em relação ao jogador */
    aiSpeedMultiplier: 0.97,
    /** Multiplicador de aceleração da IA em relação ao jogador */
    aiAccelMultiplier: 0.97,
    /** Multiplicador de velocidade alvo da IA em curvas */
    aiCornerSpeedMultiplier: 0.97,
    /** Redução máxima de ritmo quando a IA abre > 150 m à frente do jogador */
    rubberBandStrength: 0.05,
    /** Ganho máximo de recuperação quando a IA está > 80 m atrás do jogador (+3%, diminuindo ao aproximar) */
    recoveryRubberBandStrength: 0.03,
    /** Chance base de pequeno erro de curva da IA a cada entrada de curva */
    aiMistakeChance: 0.14,
  },
  hard: {
    /** Multiplicador de velocidade máxima da IA em relação ao jogador */
    aiSpeedMultiplier: 1.0,
    /** Multiplicador de aceleração da IA em relação ao jogador */
    aiAccelMultiplier: 1.0,
    /** Multiplicador de velocidade alvo da IA em curvas */
    aiCornerSpeedMultiplier: 1.0,
    /** Redução máxima de ritmo quando a IA abre > 150 m à frente do jogador */
    rubberBandStrength: 0.06,
    /** Ganho máximo de recuperação quando a IA está > 80 m atrás do jogador (+5%, diminuindo ao aproximar) */
    recoveryRubberBandStrength: 0.05,
    /** Chance base de pequeno erro de curva da IA a cada entrada de curva */
    aiMistakeChance: 0.08,
  },
} as const;

export function normalizeAIDifficulty(diff?: string): AIDifficulty {
  if (diff === 'easy') return 'easy';
  if (diff === 'hard' || diff === 'professional') return 'hard';
  return 'medium';
}

/**
 * Configuração centralizada de velocidade, aceleração, frenagem, aerodinâmica e direção.
 * Ajuste estes parâmetros livremente para calibrar a dirigibilidade sem mexer na lógica de corrida.
 */
export const PHYSICS_TUNING = {
  ai: AI_DIFFICULTY,
  /** Velocidade máxima no mundo 3D e sincronização com o velocímetro do HUD */
  maxSpeed: {
    /** Escala mundo 3D por km/h nominal do carro (antes: 0.255; reduzido ~28% para 0.184) */
    worldUnitsPerKmh: 0.184,
    /** Fator aplicado às velocidades-alvo de curva geradas pela pista para manter traçado/IA equilibrados */
    trackTargetSpeedScale: 0.722,
    /** Calibração da velocidade-alvo da IA em curvas para respeitar o limite físico real de contorno (sem trapaça lateral) */
    aiCornerTargetScale: 0.71,
    /** Ganho máximo de velocidade no vácuo (slipstream), mantendo F1 real entre 300 e 350 km/h */
    slipstreamSpeedMult: 1.042,
    /** Multiplicador de largada com combustível leve (modo ataque) */
    launchLightFuelMult: 1.028,
    /** Multiplicador de largada em modo economia */
    launchFullSaveMult: 0.99,
    /** Velocidade máxima no pit lane em unidades do mundo (equivale a 80 km/h no HUD) */
    pitSpeedLimit: 14.92,
    /** Fator de conversão da velocidade física para km/h exibidos no velocímetro do HUD */
    hudDisplayMultiplier: 5.36,
  },

  /** Resposta do acelerador e progressividade de arrancada (jogador e IA) */
  acceleration: {
    /** Força base longitudinal em plena carga (antes: 38.0) */
    baseForce: 22.0,
    /** Fração inicial do torque parado (0..1): evita arrancada instantânea e torna a aceleração progressiva */
    lowSpeedLaunchFraction: 0.56,
    /** Multiplicador da força em marcha à ré */
    reverseForceMult: 0.48,
    /** Velocidade máxima (mundo) em que o bônus de largada atua */
    launchBonusMaxSpeed: 26.0,
    /** Taxa base de aceleração da IA para acompanhar a nova curva do jogador */
    aiRampBase: 2.1,
    /** Ganho adicional da IA conforme o atributo acceleration do piloto */
    aiRampScale: 0.85,
  },

  /** Potência de frenagem e distância de parada */
  brakeForce: {
    /** Desaceleração máxima de frenagem no modo Arcade */
    arcadeMaxDecel: 40.0,
    /** Desaceleração máxima de frenagem nos modos Híbrido / Simulador */
    simMaxDecel: 36.5,
    /** Ganho de frenagem com carga aerodinâmica em alta velocidade */
    downforceBrakeBoost: 0.24,
    /** Desaceleração estimada pela IA para calcular o ponto de freada antes das curvas */
    aiAnticipationDecel: 19.8,
    /** Taxa base de freada aplicada pela IA ao reduzir velocidade */
    aiBrakeRateBase: 3.7,
    /** Escala de confiança de freada por perfil de piloto da IA */
    aiBrakeRateConfScale: 1.25,
  },

  /** Arrasto aerodinâmico, resistência de rolamento e freio motor */
  drag: {
    /** Resistência de rolamento no asfalto seco */
    asphaltRollingResistance: 1.05,
    /** Resistência de rolamento com pista molhada */
    rainRollingResistance: 1.65,
    /** Resistência de rolamento em brita / areia */
    offRoadGravelRollingResistance: 6.4,
    /** Resistência de rolamento na grama */
    offRoadGrassRollingResistance: 9.2,
    /** Freio motor base ao soltar acelerador e freio */
    engineBrakeBase: 0.95,
    /** Incremento de freio motor por marcha engatada */
    engineBrakePerGear: 0.26,
    /** Redução do arrasto aerodinâmico quando no vácuo */
    slipstreamDragMult: 0.88,
  },

  /** Downforce e capacidade lateral dos eixos (equilíbrio subesterço/sobresterço) */
  downforce: {
    /** Ganho de aderência aerodinâmica proporcional ao quadrado da velocidade */
    aeroGripGain: 0.72,
    /** Capacidade lateral base do eixo dianteiro (calibra subesterço sutil em curvas rápidas) */
    baseFrontCapacity: 28.5,
    /** Capacidade lateral base do eixo traseiro (evita rodar à toa mantendo traseira previsível) */
    baseRearCapacity: 31.2,
  },

  /** Perda de velocidade controlada ao esterçar forte ou deslizar em curva */
  turnSpeedLoss: {
    /** Arrasto longitudinal extra proporcional ao esterço em velocidade */
    steerScrubGain: 0.24,
    /** Perda controlada de velocidade ao derrapar lateralmente */
    slipScrubGain: 0.011,
    /** Limite mínimo de retenção de velocidade por quadro em esterço extremo */
    maxCornerScrubFactor: 0.86,
  },

  /** Direção progressiva, suavização de entrada e aderência por tipo de piso */
  steering: {
    /** Multiplicador global da sensibilidade/ângulo de esterço */
    steerSensitivity: 1.0,
    /** Redução progressiva do ângulo máximo de esterço em velocidade máxima (0.80 = 80% menos esterço) */
    highSpeedSteerReduction: 0.80,
    /** Aderência base no asfalto da pista */
    gripAsphalt: 1.0,
    /** Aderência reduzida na grama fora da pista */
    gripGrass: 0.46,
    /** Suavização do esterço e retorno ao centro (>1 deixa volante mais gradual, <1 mais rápido) */
    steerSmoothing: 1.0,
    /** Bônus extra de aderência na linha emborrachada ideal da pista */
    rubberedLineGripBonus: 0.075,
    /** Aderência em áreas de brita / areia fora da pista */
    gripGravel: 0.64,
    /** Aderência sobre zebras */
    gripCurb: 0.92,
  },
} as const;

export interface InputState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  respawn: boolean;
  /** Eixo analógico opcional (-1 = direita, +1 = esquerda) para controles com direcional analógico */
  steerAxis?: number;
  /** Eixo analógico opcional de freio (0 = solto, 1 = força máxima) para gatilhos analógicos */
  brakeAxis?: number;
}

export interface PhysicsSettings {
  racingLineMode?: RacingLineMode;
  brakingAssist?: boolean;
  tractionControl?: boolean;
  steeringAssistEnabled?: boolean;
  steeringAssist?: number;
  steeringSensitivity?: number;
  steeringResponse?: number;
  assistIntensity?: number;
  realismLevel?: RealismLevel;
}

export interface PhysicsOptions extends PhysicsSettings {
  customization?: CarCustomization;
  challenge?: LegendaryChallenge | null;
  weatherOverride?: TrackTheme['weather'];
  lapsOverride?: number;
  startPositionOverride?: number;
  categoryTier?: 'kart' | 'f4' | 'f3' | 'f2' | 'f1';
  customRivals?: CharacterDef[];
  rivalStates?: CareerRivalState[];
  customPlayerCharDef?: CharacterDef;
  customDriverProfile?: CustomDriverProfile;
  driverAttributes?: DriverAttributes;
  gridSize?: number;
  eraProfile?: {
    turboLag?: boolean;
    noDriverAids?: boolean;
    gearPenalty?: boolean;
  };
}

function makeDefaultWheels(baseTemp = 72): WheelTelemetry {
  return {
    flWear: 100,
    frWear: 100,
    rlWear: 100,
    rrWear: 100,
    flTemp: baseTemp,
    frTemp: baseTemp,
    rlTemp: baseTemp,
    rrTemp: baseTemp,
  };
}

export type RacePhysicsEventType =
  | 'overtake'
  | 'best_lap'
  | 'wrong_way'
  | 'final_lap'
  | 'first_corners'
  | 'leader_fight'
  | 'item_hit'
  | 'pit'
  | 'error'
  | 'crash'
  | 'battle'
  | 'weather'
  | 'flag';

export interface RacePhysicsEventMeta {
  playerName?: string;
  opponentName?: string;
  rank?: number;
  lap?: number;
  totalLaps?: number;
  pitStage?: 'requested' | 'entering' | 'jacking' | 'servicing' | 'exiting' | 'released' | 'cancelled';
  compound?: TireCompound;
}

export class PhysicsEngine {
  public cars: CarState[] = [];
  public carMeshComponents: CarMeshComponents[] = [];
  public track: TrackData;
  public itemSystem: ItemSystem;
  public particles: ParticleSystem;
  public difficulty: AIDifficulty;
  public customization?: CarCustomization;
  public activeChallenge?: LegendaryChallenge | null;
  public customRivals?: CharacterDef[];
  public rivalStates?: CareerRivalState[];
  public customPlayerCharDef?: CharacterDef;
  public customDriverProfile?: CustomDriverProfile;
  public driverAttributes?: DriverAttributes;
  public weatherOverride?: TrackTheme['weather'];
  public eraProfile: { turboLag?: boolean; noDriverAids?: boolean; gearPenalty?: boolean } = {};
  public startPositionOverride?: number;
  public categoryTier: 'kart' | 'f4' | 'f3' | 'f2' | 'f1' = 'f1';
  public targetGridSize = 8;

  public settings: Required<PhysicsSettings> = {
    racingLineMode: 'visual',
    brakingAssist: false,
    tractionControl: true,
    steeringAssistEnabled: true,
    steeringAssist: 0.35,
    steeringSensitivity: 1.0,
    steeringResponse: 1.0,
    assistIntensity: 0.5,
    realismLevel: 'balanced',
  };

  public playerIndex = 0;
  public raceLaps = 3;
  public isRaceFinished = false;
  public raceFlag: RaceFlagStatus = 'green';
  private flagTimer = 0;
  private flagCooldown = 0;
  public perfBreakdown = {
    physicsMs: 0,
    aiMs: 0,
    collisionsMs: 0,
    terrainMs: 0,
  };

  // Replay buffer (~30Hz, max 450 frames = 15s of race action)
  public replayFrames: ReplayFrame[] = [];
  private replayAccum = 0;

  // Event & cinematic signals
  public overtakeZoomTimer = 0;
  public crowdCelebrationTimer = 0;
  public playerOvertakes = 0;
  public playerCrashes = 0;

  public onRaceEvent?: (
    type: RacePhysicsEventType,
    text: string,
    meta?: RacePhysicsEventMeta
  ) => void;
  public onFlagChange?: (flag: RaceFlagStatus, reason: string) => void;

  private prevPlayerRank = 1;
  private prevPlayerGear = 1;
  private wrongWayTimer = 0;
  private lastCheerTime = 0;
  private battleCooldown = 0;
  private carYaws: number[] = [];
  private carYawRates: number[] = [];
  private carLateralVels: number[] = [];
  private steerVelocities: number[] = [];
  private playerSteerInput = 0;
  private turboBoostBuild = 0;
  private prevSpeeds: number[] = [];
  private longAccels: number[] = [];
  private pitchVels: number[] = [];
  private rollVels: number[] = [];
  private suspensionHeaves: number[] = [];
  private heaveVels: number[] = [];
  private wallSoundCooldown = 0;
  private carSoundCooldown = 0;
  private carDims: { halfW: number; halfL: number; mass: number; inertia: number; broadR: number }[] = [];
  private aiImpactTimers: number[] = [];
  private static readonly PIT_SERVICE_DURATION = 2.0;
  private static readonly PIT_SPEED_LIMIT = PHYSICS_TUNING.maxSpeed.pitSpeedLimit; // 80 km/h no HUD
  private pitLimiterWarnCooldown = 0;
  private tireWearWarned = false;
  private damageWarnCooldown = 0;
  private carPitStates: {
    boxCenter: THREE.Vector3;
    boxQuat: THREE.Quaternion;
    boxYaw: number;
    entryCurve: THREE.CatmullRomCurve3 | null;
    entryDist: number;
    entryTotalDist: number;
    entryStartNorm: THREE.Vector3;
    exitCurve: THREE.CatmullRomCurve3 | null;
    exitDist: number;
    exitTotalDist: number;
    exitElapsed: number;
    exitEndNorm: THREE.Vector3;
    serviceElapsed: number;
    releaseWaitElapsed: number;
    jackLift: number;
    soundPlayed: boolean;
    releaseGateWarned: boolean;
    stallT: number;
  }[] = [];
  private puddleNarrateCooldown = 0;
  private firstCornersSpoken = false;
  private leaderFightCooldown = 0;
  private aiLaneOffsets: number[] = [];
  private aiProfiles: {
    gridSlot: number;
    isTop3Contender: boolean;
    paceBase: number;
    aggression: number;
    defenseSkill: number;
    brakingConfidence: number;
    consistency: number;
    lineStyle: 'apex' | 'wide' | 'neutral';
    preferredLaneFrac: number;
    committedPassLane: number;
    committedPassTimer: number;
    mistakeType: 'none' | 'late_brake_wide' | 'traction_snap' | 'hesitation';
    mistakeTimer: number;
    mistakeCooldown: number;
    inCornerZone: boolean;
  }[] = [];
  private carDistSqFromCam: number[] = [];
  private readonly SPLIT_BUCKETS = 100;
  private playerBestLapSplits: number[] = [];
  private playerCurrentLapSplits: number[] = [];
  private playerLastSplitBucket = -1;
  private gridBaseSlots: number[] = [];
  private gridAlignProgress = 1;
  private startFuelMode: FuelLoadMode = 'balanced';
  private fuelBurnMultiplier = 1.0;
  private launchPaceBonus = 1.0;
  private raceElapsedTime = 0;
  private finishedCarsCount = 0;
  private carSignedLaps: number[] = [];
  private carLapPeakMidPassed: boolean[] = [];
  private carHighestLapStarted: number[] = [];
  private carFinishOrders: number[] = [];
  private carFinishTimesExact: number[] = [];

  // Reusable scratch buffers to eliminate per-frame heap churn
  private lodSortOrder: number[] = [];
  private _satRes = { hit: false, overlap: 0, nx: 0, nz: 0, cx: 0, cz: 0 };
  private _aiAheadObs: { lat: number; distM: number; speed: number }[] = [];
  private _aiSideObs: { lat: number; distM: number; speed: number }[] = [];
  private _aiAheadObsPool: { lat: number; distM: number; speed: number }[] = Array.from(
    { length: 20 },
    () => ({ lat: 0, distM: 0, speed: 0 })
  );
  private _aiSideObsPool: { lat: number; distM: number; speed: number }[] = Array.from(
    { length: 20 },
    () => ({ lat: 0, distM: 0, speed: 0 })
  );
  private _playerAheadObsScratch = { lat: 0, distM: 0, speed: 0 };
  private _packAudioItems = [
    { gain: 0, pan: 0, rpmNorm: 0, speedNorm: 0, dopplerRatio: 1 },
    { gain: 0, pan: 0, rpmNorm: 0, speedNorm: 0, dopplerRatio: 1 },
  ];
  private _packPayload1: typeof this._packAudioItems = [this._packAudioItems[0]];
  private _packPayload2: typeof this._packAudioItems = [
    this._packAudioItems[0],
    this._packAudioItems[1],
  ];
  private _packPayloadEmpty: typeof this._packAudioItems = [];
  private _rankIndices: number[] = [];
  private rivalByIdMap = new Map<string, CareerRivalState>();
  private rivalByNameList: CareerRivalState[] = [];
  private _tmpVecA = new THREE.Vector3();
  private _tmpVecB = new THREE.Vector3();
  private _tmpVecC = new THREE.Vector3();
  private _tmpVecD = new THREE.Vector3();
  private _tmpVecE = new THREE.Vector3();
  private _tmpVecF = new THREE.Vector3();
  private _tmpFwd = new THREE.Vector3();
  private _tmpMat = new THREE.Matrix4();
  private _tmpQuat = new THREE.Quaternion();
  private _framePt = new THREE.Vector3();
  private _frameTan = new THREE.Vector3();
  private _frameRight = new THREE.Vector3();
  private _frameNorm = new THREE.Vector3();
  private _otherFramePt = new THREE.Vector3();
  private _otherFrameTan = new THREE.Vector3();
  private _otherFrameRight = new THREE.Vector3();
  private _otherFrameNorm = new THREE.Vector3();
  private _targetFramePt = new THREE.Vector3();
  private _targetFrameTan = new THREE.Vector3();
  private _targetFrameRight = new THREE.Vector3();
  private _targetFrameNorm = new THREE.Vector3();
  private _alignFramePt = new THREE.Vector3();
  private _alignFrameTan = new THREE.Vector3();
  private _alignFrameRight = new THREE.Vector3();
  private _alignFrameNorm = new THREE.Vector3();

  constructor(
    track: TrackData,
    itemSystem: ItemSystem,
    particles: ParticleSystem,
    playerCharId: string,
    difficulty: AIDifficulty = 'medium',
    options?: PhysicsOptions
  ) {
    this.track = track;
    this.itemSystem = itemSystem;
    this.particles = particles;
    this.difficulty = normalizeAIDifficulty(options?.challenge?.difficulty || difficulty);
    this.customization = options?.customization;
    this.activeChallenge = options?.challenge || null;
    this.customRivals = options?.customRivals;
    this.rivalStates = options?.rivalStates;
    this.customPlayerCharDef = options?.customPlayerCharDef;
    this.customDriverProfile = options?.customDriverProfile;
    this.driverAttributes = options?.driverAttributes;
    this.weatherOverride = options?.weatherOverride || options?.challenge?.weatherOverride;
    this.eraProfile = {
      turboLag: options?.eraProfile?.turboLag,
      noDriverAids: options?.eraProfile?.noDriverAids,
      gearPenalty: options?.eraProfile?.gearPenalty || options?.challenge?.gearPenalty,
    };
    this.startPositionOverride = options?.startPositionOverride ?? options?.challenge?.startPosition;
    this.categoryTier = options?.categoryTier || 'f1';
    this.targetGridSize = THREE.MathUtils.clamp(Math.round(options?.gridSize ?? 8), 8, 20);
    this.raceLaps = options?.lapsOverride || options?.challenge?.laps || 3;

    this.updateSettings({
      racingLineMode: options?.racingLineMode,
      brakingAssist: options?.brakingAssist,
      tractionControl: options?.tractionControl,
      steeringAssistEnabled: options?.steeringAssistEnabled,
      steeringAssist: options?.steeringAssist,
      steeringSensitivity: options?.steeringSensitivity,
      steeringResponse: options?.steeringResponse,
      assistIntensity: options?.assistIntensity,
      realismLevel: options?.realismLevel,
    });

    if (this.rivalStates && this.rivalStates.length > 0) {
      this.rivalByNameList = this.rivalStates;
      for (let rIdx = 0; rIdx < this.rivalStates.length; rIdx++) {
        const rs = this.rivalStates[rIdx];
        this.rivalByIdMap.set(rs.rivalId, rs);
      }
    }

    this.initCars(playerCharId);
  }

  public updateSettings(next: PhysicsSettings) {
    if (next.racingLineMode !== undefined) this.settings.racingLineMode = next.racingLineMode;
    if (next.brakingAssist !== undefined) this.settings.brakingAssist = next.brakingAssist;
    if (next.tractionControl !== undefined) this.settings.tractionControl = next.tractionControl;
    if (next.steeringAssistEnabled !== undefined)
      this.settings.steeringAssistEnabled = next.steeringAssistEnabled;
    if (next.steeringAssist !== undefined) this.settings.steeringAssist = next.steeringAssist;
    if (next.steeringSensitivity !== undefined)
      this.settings.steeringSensitivity = next.steeringSensitivity;
    if (next.steeringResponse !== undefined)
      this.settings.steeringResponse = next.steeringResponse;
    if (next.assistIntensity !== undefined) this.settings.assistIntensity = next.assistIntensity;
    if (next.realismLevel !== undefined) this.settings.realismLevel = next.realismLevel;

    this.track.setRacingLineVisible(this.settings.racingLineMode !== 'off');
  }

  private setRaceFlag(flag: RaceFlagStatus, durationSec: number, reason: string) {
    if (flag === this.raceFlag && flag !== 'green') {
      this.flagTimer = Math.max(this.flagTimer, durationSec);
      return;
    }
    this.raceFlag = flag;
    this.flagTimer = durationSec;
    this.track.setMarshalFlagColor(flag);
    this.onFlagChange?.(flag, reason);
  }

  private getEffectiveStats(charId: string, isPlayer: boolean) {
    const base =
      (isPlayer && this.customPlayerCharDef) ||
      (!isPlayer ? this.customRivals?.find((c) => c.id === charId) : undefined) ||
      resolveCharacterDef(charId) ||
      this.customRivals?.find((c) => c.id === charId) ||
      AI_RIVALS.find((c) => c.id === charId) ||
      CHARACTERS[0];

    let topSpeed = base.stats.topSpeed;
    let acceleration = base.stats.acceleration;
    let handling = base.stats.handling;
    const weight = base.stats.weight;

    let aeroStiffness = 1.0;
    let cornerStability = 1.0;
    let accelScale = 1.0;
    const isKart = base.carModelType === 'kart' || this.categoryTier === 'kart';
    if (isKart) {
      aeroStiffness = 0.78;
      cornerStability = 1.24;
      accelScale = 0.86;
    } else if (this.categoryTier === 'f4') {
      aeroStiffness = 0.88;
      cornerStability = 1.14;
      accelScale = 0.90;
    } else if (this.categoryTier === 'f3') {
      aeroStiffness = 0.96;
      cornerStability = 1.10;
      accelScale = 0.95;
    } else if (this.categoryTier === 'f2') {
      aeroStiffness = 1.12;
      cornerStability = 1.06;
      accelScale = 1.02;
    } else if (base.carModelType === 'williams') {
      aeroStiffness = 1.25;
      cornerStability = 1.08;
    } else if (base.carModelType === 'toleman') {
      aeroStiffness = 0.85;
      cornerStability = 1.12;
    } else if (base.carModelType === 'lotus') {
      aeroStiffness = 0.94;
      cornerStability = 1.02;
    } else if (base.carModelType === 'modern') {
      aeroStiffness = 1.32;
      cornerStability = 1.12;
    } else if (base.carModelType === 'prototype' || base.carModelType === 'endurance') {
      aeroStiffness = 1.28;
      cornerStability = 1.16;
      accelScale = 1.03;
    } else if (base.carModelType === 'gt3') {
      aeroStiffness = 1.06;
      cornerStability = 1.14;
      accelScale = 0.96;
    } else if (base.carModelType === 'gt4' || base.carModelType === 'touring') {
      aeroStiffness = 0.92;
      cornerStability = 1.18;
      accelScale = 0.91;
    } else if (base.carModelType === 'supercar') {
      aeroStiffness = 1.02;
      cornerStability = 1.04;
      accelScale = 1.04;
    }

    if (isPlayer && this.customization) {
      if (this.customization.setupPreset === 'top_speed') {
        topSpeed += 14;
        acceleration += 4;
        handling -= 6;
      } else if (this.customization.setupPreset === 'downforce') {
        topSpeed -= 8;
        acceleration += 6;
        handling += 12;
        cornerStability += 0.1;
      }
    }

    return {
      topSpeed,
      acceleration: acceleration * accelScale,
      handling,
      weight,
      aeroStiffness,
      cornerStability,
    };
  }

  private getCarCollisionDims(charId: string, isPlayer: boolean) {
    const base =
      (isPlayer && this.customPlayerCharDef) ||
      (!isPlayer ? this.customRivals?.find((c) => c.id === charId) : undefined) ||
      resolveCharacterDef(charId) ||
      this.customRivals?.find((c) => c.id === charId) ||
      AI_RIVALS.find((c) => c.id === charId) ||
      CHARACTERS[0];
    const w = Math.max(40, base.stats.weight);
    const modelType = base.carModelType;
    if (modelType === 'kart' || this.categoryTier === 'kart') {
      const mass = Math.max(42, w * 0.55);
      return { halfW: 0.72, halfL: 1.04, mass, inertia: mass * 0.65, broadR: 1.28 };
    }
    if (
      modelType === 'gt3' ||
      modelType === 'gt4' ||
      modelType === 'supercar' ||
      modelType === 'touring'
    ) {
      return { halfW: 0.98, halfL: 2.24, mass: w, inertia: w * 2.15, broadR: 2.45 };
    }
    return { halfW: 0.99, halfL: 2.32, mass: w, inertia: w * 2.35, broadR: 2.53 };
  }

  private initCars(playerCharId: string) {
    this.cars = [];
    this.carMeshComponents = [];
    this.carYaws = [];
    this.carYawRates = [];
    this.carLateralVels = [];
    this.steerVelocities = [];
    this.turboBoostBuild = 0;
    this.prevSpeeds = [];
    this.longAccels = [];
    this.pitchVels = [];
    this.rollVels = [];
    this.suspensionHeaves = [];
    this.heaveVels = [];
    this.aiLaneOffsets = [];
    this.carDims = [];
    this.aiImpactTimers = [];
    this.wallSoundCooldown = 0;
    this.carSoundCooldown = 0;
    this.pitLimiterWarnCooldown = 0;
    this.carPitStates = [];
    this.aiProfiles = [];
    this.carDistSqFromCam = [];
    this.puddleNarrateCooldown = 0;
    this.firstCornersSpoken = false;
    this.leaderFightCooldown = 0;
    this.replayFrames = [];
    this.playerBestLapSplits = [];
    this.playerCurrentLapSplits = new Array(this.SPLIT_BUCKETS).fill(-1);
    this.playerLastSplitBucket = -1;
    this.gridBaseSlots = [];
    this.gridAlignProgress = 1;
    this.raceElapsedTime = 0;
    this.finishedCarsCount = 0;
    this.carSignedLaps = [];
    this.carLapPeakMidPassed = [];
    this.carHighestLapStarted = [];
    this.carFinishOrders = [];
    this.carFinishTimesExact = [];

    const gridSize = THREE.MathUtils.clamp(Math.round(this.targetGridSize || 8), 8, 20);
    const playerChar =
      this.customPlayerCharDef ||
      resolveCharacterDef(playerCharId) ||
      CHARACTERS[0];
    const halfW = this.track.roadWidth * 0.5;
    const effWeather = this.weatherOverride || this.track.theme.weather;
    const isRainRace = effWeather === 'rain';
    const isFogRace = effWeather === 'fog';
    const startCompound: TireCompound =
      this.customization?.tireWallColor ||
      getRecommendedTyreCompound(effWeather, this.raceLaps, this.track.theme.id);

    const desiredPlayerSlot = Math.max(
      0,
      Math.min(gridSize - 1, (this.startPositionOverride || 1) - 1)
    );
    this.prevPlayerRank = desiredPlayerSlot + 1;
    this.prevPlayerGear = this.eraProfile.gearPenalty ? 6 : 1;

    const entries: {
      isPlayer: boolean;
      gridSlot: number;
      charDef: typeof playerChar;
      displayName: string;
    }[] = [];

    const playerPilotName =
      this.customization?.driverName?.trim() || playerChar.name;

    entries.push({
      isPlayer: true,
      gridSlot: desiredPlayerSlot,
      charDef: playerChar,
      displayName: `${playerPilotName} (Você)`,
    });

    // Build a duplicate-free rival pool up to gridSize - 1, keeping tier, era & modality parity
    const refStoryTier =
      playerChar.storyTier ||
      (playerChar.carModelType === 'kart' || this.categoryTier === 'kart'
        ? 'kart'
        : this.categoryTier === 'f4' || this.categoryTier === 'f3'
        ? this.categoryTier
        : undefined);
    const isKartSession = playerChar.carModelType === 'kart' || refStoryTier === 'kart';
    const isFormulaJuniorSession = refStoryTier === 'f4' || refStoryTier === 'f3';
    const isHistoricSession =
      !isKartSession &&
      !isFormulaJuniorSession &&
      (playerChar.carModelType === 'toleman' ||
        playerChar.carModelType === 'lotus' ||
        playerChar.carModelType === 'mp4' ||
        playerChar.carModelType === 'williams');
    const isClosedCategory =
      playerChar.carModelType === 'gt3' ||
      playerChar.carModelType === 'gt4' ||
      playerChar.carModelType === 'prototype' ||
      playerChar.carModelType === 'endurance' ||
      playerChar.carModelType === 'supercar' ||
      playerChar.carModelType === 'touring';

    const refTopSpeed = playerChar.stats.topSpeed;
    const refModel = playerChar.carModelType;
    const refChassisVariant = playerChar.eraChassisVariant;

    const enforceCategoryParity = (r: CharacterDef, speedOffset = 0): CharacterDef => {
      if (isKartSession) {
        const maxAllowedKartSpeed = Math.min(150, Math.max(145, refTopSpeed));
        const clampedKartSpeed = THREE.MathUtils.clamp(
          Math.round(
            r.carModelType === 'kart'
              ? r.stats.topSpeed + speedOffset
              : refTopSpeed - 3 + speedOffset
          ),
          105,
          maxAllowedKartSpeed
        );
        return {
          ...r,
          carModelType: 'kart',
          storyTier: 'kart',
          eraChassisVariant: 'kart',
          stats: {
            ...r.stats,
            topSpeed: clampedKartSpeed,
            weight: playerChar.stats.weight,
          },
        };
      }

      if (isFormulaJuniorSession) {
        const minTierSpeed = refStoryTier === 'f4' ? 215 : 246;
        const maxTierSpeed = refStoryTier === 'f4' ? 242 : 272;
        const baseScaled =
          r.storyTier === refStoryTier
            ? r.stats.topSpeed + speedOffset
            : Math.round(refTopSpeed - 3 + speedOffset);
        return {
          ...r,
          carModelType: refModel,
          storyTier: refStoryTier,
          eraChassisVariant:
            refChassisVariant || (refStoryTier === 'f4' ? 'ff1600' : 'f3'),
          stats: {
            ...r.stats,
            topSpeed: THREE.MathUtils.clamp(baseScaled, minTierSpeed, maxTierSpeed),
            weight: playerChar.stats.weight,
          },
        };
      }

      if (isClosedCategory) {
        if (this.customRivals && r.carModelType === refModel) return r;
        const tierRatio = THREE.MathUtils.clamp(refTopSpeed / 320, 0.72, 1.05);
        return {
          ...r,
          carModelType: refModel,
          stats: {
            ...r.stats,
            topSpeed: Math.round(r.stats.topSpeed * tierRatio + speedOffset),
            weight: playerChar.stats.weight,
          },
        };
      }

      if (isHistoricSession) {
        const isHistoricModel =
          r.carModelType === 'toleman' ||
          r.carModelType === 'lotus' ||
          r.carModelType === 'mp4' ||
          r.carModelType === 'williams';
        const minHistoricSpeed = Math.max(295, refTopSpeed - 14);
        const maxHistoricSpeed = refTopSpeed + 3;
        const baseTopSpeed = isHistoricModel
          ? r.stats.topSpeed + speedOffset
          : Math.round(
              r.stats.topSpeed * THREE.MathUtils.clamp(refTopSpeed / 320, 0.85, 1.05) +
                speedOffset
            );
        return {
          ...r,
          carModelType: isHistoricModel ? r.carModelType : refModel,
          storyTier: 'f1',
          eraChassisVariant: r.eraChassisVariant || refChassisVariant,
          stats: {
            ...r.stats,
            topSpeed: THREE.MathUtils.clamp(
              Math.round(baseTopSpeed),
              minHistoricSpeed,
              maxHistoricSpeed
            ),
            weight: playerChar.stats.weight,
          },
        };
      }

      return r;
    };

    const rawPool =
      this.customRivals && this.customRivals.length > 0
        ? [...this.customRivals]
        : isKartSession
        ? Array.from({ length: Math.max(7, gridSize - 1) }, (_, idx) => ({
            ...playerChar,
            id: `kart_grid_rival_${idx + 1}`,
            name: `Kartista #${10 + idx}`,
            teamName: `Kart Racing #${10 + idx}`,
            color: AI_RIVALS[idx % AI_RIVALS.length].color,
            secondaryColor: AI_RIVALS[idx % AI_RIVALS.length].secondaryColor,
            suitColor: AI_RIVALS[idx % AI_RIVALS.length].color,
            helmetColor: AI_RIVALS[idx % AI_RIVALS.length].helmetColor,
            helmetStripes: false,
            carNumber: String(10 + idx === Number(playerChar.carNumber) ? 30 + idx : 10 + idx),
            stats: {
              ...playerChar.stats,
              topSpeed: Math.max(115, Math.min(150, refTopSpeed - (idx % 5) * 2)),
            },
          }))
        : isHistoricSession
        ? AI_RIVALS.filter(
            (r) =>
              r.carModelType === 'toleman' ||
              r.carModelType === 'lotus' ||
              r.carModelType === 'mp4' ||
              r.carModelType === 'williams'
          )
        : isClosedCategory
        ? AI_RIVALS.filter((r) => r.carModelType === 'modern')
        : [
            ...buildModernF1TeamRivals(playerChar.id, playerPilotName),
            ...AI_RIVALS.filter((r) => r.carModelType === 'modern'),
          ];
    const basePool = rawPool.length > 0 ? rawPool : [...AI_RIVALS];
    const usedIds = new Set<string>([playerChar.id]);
    const usedNames = new Set<string>([
      playerChar.name.toLowerCase(),
      playerPilotName.toLowerCase(),
    ]);
    const uniquePool: CharacterDef[] = [];

    for (const r of basePool) {
      if (usedIds.has(r.id) || usedNames.has(r.name.toLowerCase())) continue;
      usedIds.add(r.id);
      usedNames.add(r.name.toLowerCase());
      uniquePool.push(enforceCategoryParity(r));
    }

    const neededRivals = gridSize - 1;
    if (uniquePool.length < neededRivals) {
      if (isKartSession || isFormulaJuniorSession || (this.customRivals && this.customRivals.length > 0)) {
        const seedSource = uniquePool.length > 0 ? [...uniquePool] : [playerChar];
        let cloneSeq = 1;
        while (uniquePool.length < neededRivals) {
          const tpl = seedSource[(cloneSeq - 1) % seedSource.length];
          const palette = AI_RIVALS[(cloneSeq + 2) % AI_RIVALS.length];
          const clonedId = `${tpl.id}_slot_${cloneSeq}`;
          const clonedNum = String(60 + cloneSeq);
          uniquePool.push(
            enforceCategoryParity(
              {
                ...tpl,
                id: clonedId,
                name: `${tpl.name.split(' #')[0]} #${clonedNum}`,
                color: palette.color,
                secondaryColor: palette.secondaryColor,
                suitColor: palette.color,
                helmetColor: palette.helmetColor,
                carNumber: clonedNum,
              },
              -((cloneSeq % 4) + 1)
            )
          );
          cloneSeq++;
        }
      } else {
        for (let idx = 0; idx < AI_RIVALS.length && uniquePool.length < neededRivals; idx++) {
          const extra = AI_RIVALS[idx];
          if (usedIds.has(extra.id) || usedNames.has(extra.name.toLowerCase())) continue;
          usedIds.add(extra.id);
          usedNames.add(extra.name.toLowerCase());
          const tierRatio = THREE.MathUtils.clamp(refTopSpeed / 320, 0.42, 1.05);
          const speedSpread = ((idx % 5) - 2) * 2.5;
          uniquePool.push(
            enforceCategoryParity({
              ...extra,
              carModelType:
                this.categoryTier === 'f2' || isClosedCategory || !isHistoricSession
                  ? isClosedCategory
                    ? refModel
                    : 'modern'
                  : extra.carModelType,
              stats: {
                ...extra.stats,
                topSpeed: Math.round(extra.stats.topSpeed * tierRatio + speedSpread),
                weight: playerChar.stats.weight,
              },
            })
          );
        }
      }
    }

    const BACK_GRID_RIVAL_IDS = new Set([
      'rival_vinicius_natan',
      'rival_raianderson',
      'rival_felipe',
    ]);
    const frontRivals = uniquePool.filter((r) => !BACK_GRID_RIVAL_IDS.has(r.id));
    const backRivals = uniquePool.filter((r) => BACK_GRID_RIVAL_IDS.has(r.id));

    // In Quick Race / open sessions (without fixed Story/Career/Legendary grids), AI draws remaining rivals randomly
    if (!this.customRivals && !this.activeChallenge && frontRivals.length > 1) {
      for (let idx = frontRivals.length - 1; idx > 0; idx--) {
        const swapIdx = Math.floor(Math.random() * (idx + 1));
        const tmp = frontRivals[idx];
        frontRivals[idx] = frontRivals[swapIdx];
        frontRivals[swapIdx] = tmp;
      }
    }

    const orderedPool =
      backRivals.length > 0
        ? [
            ...frontRivals.slice(0, Math.max(0, neededRivals - backRivals.length)),
            ...backRivals,
          ].slice(0, neededRivals)
        : frontRivals.slice(0, neededRivals);

    let rivalIdx = 0;
    for (let slot = 0; slot < gridSize; slot++) {
      if (slot === desiredPlayerSlot) continue;
      const rival = orderedPool[rivalIdx % orderedPool.length];
      entries.push({
        isPlayer: false,
        gridSlot: slot,
        charDef: rival,
        displayName: rival.name,
      });
      rivalIdx++;
    }

    const hashSeed = (str: string) => {
      let h = 2166136261;
      for (let c = 0; c < str.length; c++) {
        h ^= str.charCodeAt(c);
        h = Math.imul(h, 16777619);
      }
      return ((h >>> 0) % 10000) / 10000;
    };

    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      const slot = entry.gridSlot;
      const row = Math.floor(slot / 2);
      const col = slot % 2;
      const backDist = 11 + row * 7.6 + (col === 1 ? 2.2 : 0);
      const laneOffset = (col === 0 ? -1 : 1) * (halfW * 0.38);
      const spawnT = (((this.track.trackLength - backDist) / this.track.trackLength) % 1 + 1) % 1;

      const frame = sampleTrackFrame(this.track, spawnT);
      const spawnPos = frame.point
        .clone()
        .addScaledVector(frame.right, laneOffset)
        .addScaledVector(frame.normal, 0.015);

      const zAxis = frame.tangent.clone().normalize();
      const xAxis = new THREE.Vector3().crossVectors(frame.normal, zAxis).normalize();
      const yAxis = new THREE.Vector3().crossVectors(zAxis, xAxis).normalize();
      const rotMatrix = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis);

      const carCompound: TireCompound = entry.isPlayer
        ? startCompound
        : selectAiStartTyreCompound(effWeather, this.raceLaps, slot);

      const meshComp = buildCar3D(
        entry.charDef,
        entry.isPlayer ? this.customization : undefined,
        entry.isPlayer ? this.customDriverProfile : undefined,
        {
          isPlayerCar: entry.isPlayer,
          carIndex: entry.isPlayer ? 0 : slot < 2 ? slot + 1 : 99,
        }
      );
      meshComp.root.rotation.order = 'YXZ';
      meshComp.root.position.copy(spawnPos);
      meshComp.root.quaternion.setFromRotationMatrix(rotMatrix);
      if (PERF_FLAGS.noAI && !entry.isPlayer) {
        meshComp.root.visible = false;
      }
      setCarTireCompoundVisual(meshComp, carCompound);

      this.gridBaseSlots.push(slot);
      this.carSignedLaps.push(0);
      this.carLapPeakMidPassed.push(false);
      this.carHighestLapStarted.push(0);
      this.carFinishOrders.push(0);
      this.carFinishTimesExact.push(Infinity);

      this.carMeshComponents.push(meshComp);
      this.carYaws.push(Math.atan2(zAxis.x, zAxis.z));
      this.carYawRates.push(0);
      this.carLateralVels.push(0);
      this.steerVelocities.push(0);
      this.prevSpeeds.push(0);
      this.longAccels.push(0);
      this.pitchVels.push(0);
      this.rollVels.push(0);
      this.suspensionHeaves.push(0);
      this.heaveVels.push(0);
      this.aiLaneOffsets.push(laneOffset);
      this.carDims.push(this.getCarCollisionDims(entry.charDef.id, entry.isPlayer));
      this.aiImpactTimers.push(0);
      this.carDistSqFromCam.push(0);

      const h1 = hashSeed(`${entry.charDef.id}_${slot}_${this.track.theme.id}`);
      const h2 = hashSeed(`${entry.charDef.id}_b_${i}`);
      const h3 = hashSeed(`${entry.charDef.id}_c_${this.difficulty}`);
      const isTop3Contender = !entry.isPlayer && (slot < 3 || (desiredPlayerSlot < 3 && slot === 3));
      const tierRankFactor = isTop3Contender
        ? THREE.MathUtils.clamp(0.996 - slot * 0.002, 0.99, 0.996)
        : THREE.MathUtils.clamp(
            0.985 - (slot / Math.max(7, gridSize - 1)) * 0.075,
            0.91,
            0.985
          );
      const statSkill =
        ((entry.charDef.stats.handling - 90) * 0.0015 +
          (entry.charDef.stats.acceleration - 90) * 0.0012);
      const lineStyles: ('apex' | 'wide' | 'neutral')[] = ['apex', 'wide', 'neutral'];
      this.aiProfiles.push({
        gridSlot: slot,
        isTop3Contender,
        paceBase: isTop3Contender
          ? THREE.MathUtils.clamp(tierRankFactor + statSkill * 0.45 + (h1 - 0.5) * 0.006, 0.986, 1.0)
          : THREE.MathUtils.clamp(tierRankFactor + statSkill + (h1 - 0.5) * 0.02, 0.9, 0.992),
        aggression: isTop3Contender
          ? THREE.MathUtils.clamp(0.7 + h2 * 0.26, 0.7, 0.96)
          : THREE.MathUtils.clamp(0.32 + h2 * 0.62, 0.25, 0.96),
        defenseSkill: isTop3Contender
          ? THREE.MathUtils.clamp(0.55 + h3 * 0.4, 0.55, 0.95)
          : THREE.MathUtils.clamp(0.28 + h3 * 0.65, 0.2, 0.95),
        brakingConfidence: isTop3Contender
          ? THREE.MathUtils.clamp(0.97 + h1 * 0.09, 0.97, 1.06)
          : THREE.MathUtils.clamp(0.9 + h1 * 0.16, 0.88, 1.07),
        consistency: isTop3Contender
          ? THREE.MathUtils.clamp(0.68 + (entry.charDef.stats.handling / 100) * 0.2 + h2 * 0.08, 0.68, 0.96)
          : THREE.MathUtils.clamp(0.45 + (entry.charDef.stats.handling / 100) * 0.32 + h2 * 0.18, 0.38, 0.96),
        lineStyle: lineStyles[Math.floor(h3 * 3) % 3],
        preferredLaneFrac: (h1 - 0.5) * 0.85,
        committedPassLane: 0,
        committedPassTimer: 0,
        mistakeType: 'none',
        mistakeTimer: 0,
        mistakeCooldown: 6 + h2 * 6,
        inCornerZone: false,
      });

      this.carPitStates.push({
        boxCenter: new THREE.Vector3(),
        boxQuat: new THREE.Quaternion(),
        boxYaw: 0,
        entryCurve: null,
        entryDist: 0,
        entryTotalDist: 1,
        entryStartNorm: new THREE.Vector3(0, 1, 0),
        exitCurve: null,
        exitDist: 0,
        exitTotalDist: 1,
        exitElapsed: 0,
        exitEndNorm: new THREE.Vector3(0, 1, 0),
        serviceElapsed: 0,
        releaseWaitElapsed: 0,
        jackLift: 0,
        soundPlayed: false,
        releaseGateWarned: false,
        stallT: this.track.pitBoxT,
      });

      const effStats = this.getEffectiveStats(entry.charDef.id, entry.isPlayer);
      const carColor = entry.isPlayer
        ? this.customization?.primaryColor || entry.charDef.color
        : entry.charDef.color;

      const initCompoundTemp =
        (TYRE_COMPOUNDS[carCompound]?.idealTempC ?? 78) - (isRainRace ? 6 : isFogRace ? 5 : 4);

      const carState: CarState = {
        id: `car_${i}`,
        name: entry.displayName,
        shortCode:
          entry.isPlayer && this.customization?.driverName?.trim()
            ? getDriverShortCode(playerPilotName)
            : getDriverShortCode(entry.displayName, entry.charDef.shortCode),
        characterId: entry.charDef.id,
        isPlayer: entry.isPlayer,
        color: carColor,
        position: { x: spawnPos.x, y: spawnPos.y, z: spawnPos.z },
        quaternion: {
          x: meshComp.root.quaternion.x,
          y: meshComp.root.quaternion.y,
          z: meshComp.root.quaternion.z,
          w: meshComp.root.quaternion.w,
        },
        speed: 0,
        maxSpeed: effStats.topSpeed * PHYSICS_TUNING.maxSpeed.worldUnitsPerKmh,
        steerAngle: 0,
        driftFactor: 0,
        isDrifting: false,
        isBraking: false,
        brakeIntensity: 0,
        wheelLockup: 0,
        brakeTemp: 150,
        absActive: false,
        brakeFade: 0,
        brakingAssistActive: false,
        spinTimer: 0,
        currentLap: 0,
        currentSplineT: spawnT,
        lastSplineT: spawnT,
        lapTimes: [],
        currentLapTime: 0,
        bestLapTime: 9999,
        splitDelta: null,
        gapSeconds: 0,
        gapText: slot === 0 ? 'LÍDER' : `+${(slot * 0.35).toFixed(2)}s`,
        totalTime: 0,
        finished: false,
        finishPosition: slot + 1,
        gear: this.eraProfile.gearPenalty && entry.isPlayer ? 6 : 1,
        rpm: 3200,
        tireCompound: carCompound,
        nextPitCompound: carCompound,
        tireWear: 100,
        tireTemp: initCompoundTemp,
        wheels: makeDefaultWheels(initCompoundTemp),
        frontWingHealth: 100,
        rearWingHealth: 100,
        suspensionHealth: 100,
        chassisHealth: 100,
        pitPhase: 'none',
        pitTimer: 0,
        pitStopsCount: 0,
        engineRunning: true,
        steeringUnlocked: true,
        fuelLevel: 100,
        suspensionPitch: 0,
        suspensionRoll: 0,
        steeringSlipInfo: { understeer: 0, oversteer: 0, speedSteerRatio: 1 },
        slipstreamActive: false,
        onWaterPuddle: false,
      };

      meshComp.root.visible = true;
      this.cars.push(carState);
    }
  }

  private checkSlipstream(carIdx: number): boolean {
    const car = this.cars[carIdx];
    const comp = this.carMeshComponents[carIdx];
    if (!car || !comp || car.speed < 20) return false;
    const myPos = comp.root.position;
    const myFwd = this.getCarForward(comp);
    for (let j = 0; j < this.cars.length; j++) {
      if (j === carIdx) continue;
      const other = this.cars[j];
      const otherComp = this.carMeshComponents[j];
      if (!other || !otherComp || other.pitPhase !== 'none') continue;
      const delta = this._tmpVecA.subVectors(otherComp.root.position, myPos);
      const forwardDist = delta.dot(myFwd);
      if (forwardDist > 3.2 && forwardDist < 28) {
        const lateralDistSq = delta.lengthSq() - forwardDist * forwardDist;
        if (lateralDistSq < 6.2) {
          return true;
        }
      }
    }
    return false;
  }

  public setNextPitCompound(compound: TireCompound) {
    if (!this.cars[0]) return;
    this.cars[0].nextPitCompound = compound;
  }

  public getWeatherForecast(): RaceWeatherForecast {
    const weather = this.weatherOverride || this.track.theme.weather;
    const id = this.track.theme.id;
    let ambientTempC = 25;
    let trackTempC = 36;
    let rainProbabilityPct = 10;
    let humidityPct = 52;
    let windKmh = 14;
    let weatherLabel = 'Tempo Firme';
    let trackConditionLabel = 'Pista Seca';
    const recommendedCompound = getRecommendedTyreCompound(weather, this.raceLaps, id);

    if (weather === 'rain') {
      ambientTempC = 18;
      trackTempC = 20;
      rainProbabilityPct = 94;
      humidityPct = 95;
      windKmh = 26;
      weatherLabel = 'Chuva Intensa';
      trackConditionLabel = "Pista Encharcada · Poças d'Água";
    } else if (weather === 'fog') {
      ambientTempC = 14;
      trackTempC = 17;
      rainProbabilityPct = 48;
      humidityPct = 86;
      windKmh = 21;
      weatherLabel = 'Neblina Densa';
      trackConditionLabel = 'Asfalto Frio & Úmido';
    } else if (weather === 'night') {
      const warmNight = id === 'yas_marina' || id === 'marina_bay';
      ambientTempC = warmNight ? 24 : 18;
      trackTempC = warmNight ? 28 : 22;
      rainProbabilityPct = 4;
      humidityPct = warmNight ? 48 : 62;
      windKmh = 16;
      weatherLabel = 'Noite Sob Refletores';
      trackConditionLabel = 'Pista Fresca · Iluminada';
    } else if (weather === 'sunset') {
      ambientTempC = 22;
      trackTempC = 27;
      rainProbabilityPct = 18;
      humidityPct = 62;
      windKmh = 18;
      weatherLabel = 'Entardecer';
      trackConditionLabel = 'Pista em Resfriamento';
    } else if (weather === 'monaco_sun') {
      ambientTempC = 29;
      trackTempC = 43;
      rainProbabilityPct = 5;
      humidityPct = 44;
      windKmh = 11;
      weatherLabel = id === 'monaco' ? 'Sol Mediterrâneo' : 'Sol Forte';
      trackConditionLabel = 'Asfalto Quente · Aderência Elevada';
    } else {
      ambientTempC = id === 'interlagos' ? 26 : id === 'silverstone' ? 19 : 24;
      trackTempC = id === 'interlagos' ? 37 : id === 'silverstone' ? 27 : 34;
      rainProbabilityPct = id === 'silverstone' || id === 'interlagos' ? 24 : 12;
      humidityPct = id === 'interlagos' ? 64 : 54;
      windKmh = id === 'silverstone' ? 22 : 14;
      weatherLabel = 'Tempo Firme';
      trackConditionLabel = 'Pista Seca · Emborrachada';
    }

    const effGrip = Math.round(getEffectiveTrackGrip(id, weather) * 100);

    return {
      weather,
      weatherLabel,
      ambientTempC,
      trackTempC,
      rainProbabilityPct,
      humidityPct,
      windKmh,
      trackConditionLabel,
      gripPct: effGrip,
      recommendedCompound,
    };
  }

  public applyPreRaceStrategy(strategy: PreRaceStrategy): CarCustomization {
    const playerCar = this.cars[0];
    const playerComp = this.carMeshComponents[0];

    this.customization = {
      primaryColor: this.customization?.primaryColor || playerCar?.color || '#0284c7',
      secondaryColor: this.customization?.secondaryColor || '#f8fafc',
      wingColor: this.customization?.wingColor || '#0f172a',
      carNumber: this.customization?.carNumber || '1',
      ...this.customization,
      setupPreset: strategy.setupPreset,
      tireWallColor: strategy.tireCompound,
    };

    this.startFuelMode = strategy.fuelLoadMode;
    if (strategy.fuelLoadMode === 'light_attack') {
      this.fuelBurnMultiplier = 1.14;
      this.launchPaceBonus = PHYSICS_TUNING.maxSpeed.launchLightFuelMult;
    } else if (strategy.fuelLoadMode === 'full_save') {
      this.fuelBurnMultiplier = 0.78;
      this.launchPaceBonus = PHYSICS_TUNING.maxSpeed.launchFullSaveMult;
    } else {
      this.fuelBurnMultiplier = 1.0;
      this.launchPaceBonus = 1.0;
    }

    if (playerCar && playerComp) {
      playerCar.tireCompound = strategy.tireCompound;
      playerCar.nextPitCompound = strategy.tireCompound;
      setCarTireCompoundVisual(playerComp, strategy.tireCompound);
      playerCar.fuelLevel =
        strategy.fuelLoadMode === 'light_attack'
          ? 78
          : strategy.fuelLoadMode === 'full_save'
          ? 100
          : 92;

      const effStats = this.getEffectiveStats(playerCar.characterId, true);
      playerCar.maxSpeed = effStats.topSpeed * PHYSICS_TUNING.maxSpeed.worldUnitsPerKmh;

      const baseTemp = (TYRE_COMPOUNDS[strategy.tireCompound]?.idealTempC ?? 80) - 4;
      playerCar.tireTemp = baseTemp;
      playerCar.wheels = makeDefaultWheels(baseTemp);
    }

    return this.customization;
  }

  public getGridOpponents(): GridOpponentInfo[] {
    return this.cars
      .map((car, idx) => {
        const charDef =
          (car.isPlayer && this.customPlayerCharDef) ||
          (!car.isPlayer ? this.customRivals?.find((c) => c.id === car.characterId) : undefined) ||
          resolveCharacterDef(car.characterId) ||
          this.customRivals?.find((c) => c.id === car.characterId) ||
          AI_RIVALS.find((c) => c.id === car.characterId) ||
          CHARACTERS[0];
        const eff = this.getEffectiveStats(car.characterId, car.isPlayer);
        return {
          id: car.id,
          gridPos: (this.gridBaseSlots[idx] ?? idx) + 1,
          name: car.name.replace(' (Você)', ''),
          shortCode: car.shortCode || getDriverShortCode(car.name, charDef.shortCode),
          teamName: charDef.teamName,
          carNumber: car.isPlayer && this.customization?.carNumber ? this.customization.carNumber : charDef.carNumber,
          color: car.color,
          secondaryColor:
            car.isPlayer && this.customization?.secondaryColor
              ? this.customization.secondaryColor
              : charDef.secondaryColor,
          tireCompound: car.tireCompound,
          isPlayer: car.isPlayer,
          topSpeed: Math.round(eff.topSpeed),
          acceleration: Math.round(eff.acceleration),
          handling: Math.round(eff.handling),
        };
      })
      .sort((a, b) => a.gridPos - b.gridPos);
  }

  public setGridAlignmentProgress(progress: number) {
    const p = THREE.MathUtils.clamp(progress, 0, 1);
    const smooth = p * p * (3 - 2 * p);
    const deltaRoll = (p - this.gridAlignProgress) * 4.2;
    this.gridAlignProgress = p;
    const halfW = this.track.roadWidth * 0.5;
    // Cars approach from ~4.2m behind their staggered grid box up to 0m at p=1
    const extraBack = (1 - smooth) * 4.2;

    for (let i = 0; i < this.cars.length; i++) {
      const car = this.cars[i];
      const comp = this.carMeshComponents[i];
      if (!car || !comp) continue;
      const slot = this.gridBaseSlots[i] ?? Math.max(0, car.finishPosition - 1);
      const row = Math.floor(slot / 2);
      const col = slot % 2;
      const backDist = 11 + row * 7.6 + (col === 1 ? 2.2 : 0) + extraBack;
      const laneOffset = (col === 0 ? -1 : 1) * (halfW * 0.38);
      const spawnT = (((this.track.trackLength - backDist) / this.track.trackLength) % 1 + 1) % 1;

      sampleTrackFrameInto(
        this.track,
        spawnT,
        this._alignFramePt,
        this._alignFrameTan,
        this._alignFrameRight,
        this._alignFrameNorm
      );
      comp.root.position
        .copy(this._alignFramePt)
        .addScaledVector(this._alignFrameRight, laneOffset)
        .addScaledVector(this._alignFrameNorm, 0.14);

      const zAxis = this._tmpVecA.copy(this._alignFrameTan).normalize();
      const xAxis = this._tmpVecB.crossVectors(this._alignFrameNorm, zAxis).normalize();
      const yAxis = this._tmpVecC.crossVectors(zAxis, xAxis).normalize();
      this._tmpMat.makeBasis(xAxis, yAxis, zAxis);
      comp.root.quaternion.setFromRotationMatrix(this._tmpMat);

      this.carYaws[i] = Math.atan2(zAxis.x, zAxis.z);
      car.currentSplineT = spawnT;
      car.lastSplineT = spawnT;
      car.position.x = comp.root.position.x;
      car.position.y = comp.root.position.y;
      car.position.z = comp.root.position.z;
      car.quaternion.x = comp.root.quaternion.x;
      car.quaternion.y = comp.root.quaternion.y;
      car.quaternion.z = comp.root.quaternion.z;
      car.quaternion.w = comp.root.quaternion.w;

      if (Math.abs(deltaRoll) > 0.0001) {
        const rollAngle = deltaRoll / (comp.wheelRadius || 0.38);
        const wheels = [
          comp.wheelFrontLeft.children[0],
          comp.wheelFrontRight.children[0],
          comp.wheelRearLeft.children[0],
          comp.wheelRearRight.children[0],
        ];
        for (let w = 0; w < wheels.length; w++) {
          if (wheels[w]) wheels[w].rotation.x += rollAngle;
        }
      }
    }
  }

  public resolveDriverVisualSpec(car: CarState): {
    suitColor: string;
    secondaryColor: string;
    helmetColor: string;
    isSenna: boolean;
    carNumber: string;
    teamName: string;
    customDriver?: CustomDriverProfile;
    skinTone: string;
    hairStyle: CustomDriverProfile['hairStyle'];
    hairColor: string;
  } {
    const charDef =
      (car.isPlayer && this.customPlayerCharDef) ||
      (!car.isPlayer ? this.customRivals?.find((c) => c.id === car.characterId) : undefined) ||
      resolveCharacterDef(car.characterId) ||
      this.customRivals?.find((c) => c.id === car.characterId) ||
      AI_RIVALS.find((c) => c.id === car.characterId) ||
      CHARACTERS[0];

    const isSenna = car.characterId.startsWith('senna');
    const customDriver = car.isPlayer ? this.customDriverProfile : undefined;
    const suitColor =
      customDriver?.suit.primaryColor ||
      (car.isPlayer && this.customization?.primaryColor) ||
      charDef.suitColor ||
      car.color ||
      '#0284c7';
    const secondaryColor =
      customDriver?.suit.secondaryColor ||
      (car.isPlayer && this.customization?.secondaryColor) ||
      charDef.secondaryColor ||
      '#facc15';
    const helmetColor =
      customDriver?.helmet.baseColor ||
      (car.isPlayer && this.customization?.helmetColor) ||
      charDef.helmetColor ||
      '#facc15';
    const carNumber =
      customDriver?.carNumber ||
      (car.isPlayer && this.customization?.carNumber) ||
      charDef.carNumber ||
      '1';

    let h = 2166136261;
    const seedKey = car.characterId + car.name;
    for (let i = 0; i < seedKey.length; i++) {
      h ^= seedKey.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const skins = ['#f1c4a3', '#dfa378', '#c6865c', '#e6b894', '#8d5524'];
    const hairs: CustomDriverProfile['hairStyle'][] = ['short', 'swept', 'curly', 'buzz'];
    const hairColors = ['#1c1410', '#3a2618', '#5e4328', '#0f172a', '#8c5a2b'];
    const idx = h >>> 0;

    return {
      suitColor,
      secondaryColor,
      helmetColor,
      isSenna,
      carNumber,
      teamName: charDef.teamName,
      customDriver,
      skinTone: customDriver?.skinTone || (isSenna ? '#dfa378' : skins[idx % skins.length]),
      hairStyle: customDriver?.hairStyle || (isSenna ? 'curly' : hairs[(idx >> 3) % hairs.length]),
      hairColor: customDriver?.hairColor || (isSenna ? '#241913' : hairColors[(idx >> 5) % hairColors.length]),
    };
  }

  private getPitConfig(): PitCorridorConfig {
    return this.track.pitCorridor ?? getPitCorridorConfig(this.track.theme.id);
  }

  private getPitMetrics(t: number) {
    const halfW = this.track.roadWidth * 0.5;
    const curbW = this.track.curbWidth ?? 1.7;
    return samplePitRibbonMetrics(
      halfW,
      curbW,
      this.track.pitLaneOffset,
      t,
      this.getPitConfig()
    );
  }

  public requestPitStop() {
    const player = this.cars[0];
    if (!player) return;
    const pitConfig = this.getPitConfig();
    const pName = player.name.replace(' (Você)', '');
    if (player.pitPhase === 'none') {
      player.pitPhase = 'requested';
      const comp = this.carMeshComponents[0];
      let insidePitCorridor = false;
      if (
        comp &&
        player.currentSplineT >= pitConfig.entryOpenStart &&
        player.currentSplineT <= pitConfig.dividerEnd
      ) {
        const f = sampleTrackFrame(this.track, player.currentSplineT);
        const lat = this._tmpVecA.subVectors(comp.root.position, f.point).dot(f.right);
        insidePitCorridor = lat < this.getPitMetrics(player.currentSplineT).dividerLat;
      }
      if (player.currentSplineT > pitConfig.dividerStart && !insidePitCorridor) {
        this.onRaceEvent?.('pit', 'BOXES CONFIRMADO! Entrada liberada na próxima volta.', {
          pitStage: 'requested',
          playerName: pName,
        });
      } else {
        this.onRaceEvent?.('pit', 'BOXES CONFIRMADO! Entre na faixa interna na reta principal.', {
          pitStage: 'requested',
          playerName: pName,
        });
      }
    } else if (player.pitPhase === 'requested') {
      player.pitPhase = 'none';
      this.onRaceEvent?.('pit', 'Parada nos Boxes Cancelada', {
        pitStage: 'cancelled',
        playerName: pName,
      });
    }
  }

  public setDriverPresentation(
    mode: 'race' | 'entering' | 'celebrating' | 'victory_gesture' | 'victory_salute',
    progress: number,
    carIndex: number = 0,
    speakPulse: number = 0,
    deltaTime: number = 0.016
  ) {
    const car = this.cars[carIndex];
    const comp = this.carMeshComponents[carIndex];
    if (!car || !comp) return;
    updateCarVisuals(comp, car.steerAngle, car.speed, false, deltaTime, {
      rpm: car.rpm,
      suspensionPitch: car.suspensionPitch,
      suspensionRoll: car.suspensionRoll,
      frontWingHealth: car.frontWingHealth,
      rearWingHealth: car.rearWingHealth,
      suspensionHealth: car.suspensionHealth,
      chassisHealth: car.chassisHealth,
      tireWear: car.tireWear,
      driverMode: mode,
      animProgress: progress,
      speakPulse,
    });
  }

  public updateCarLODs(
    cameraPos: THREE.Vector3,
    lodDistanceScale = 1,
    cameraForward?: THREE.Vector3
  ) {
    const n = this.carMeshComponents.length;
    if (PERF_FLAGS.noAI) {
      const pComp = this.carMeshComponents[0];
      if (pComp) {
        pComp.root.visible = true;
        const dSq = cameraPos.distanceToSquared(pComp.root.position);
        this.carDistSqFromCam[0] = dSq;
        updateCarLOD(pComp, Math.sqrt(dSq), 68 * Math.max(0.5, lodDistanceScale));
        setCarShadowCasting(pComp, true);
      }
      for (let i = 1; i < n; i++) {
        const comp = this.carMeshComponents[i];
        if (comp) {
          comp.root.visible = false;
          setCarShadowCasting(comp, false);
        }
      }
      return;
    }
    const gridScale = n >= 16 ? 0.82 : n >= 12 ? 0.90 : 1.0;
    const maxDetailDist = 44 * Math.max(0.5, lodDistanceScale) * gridScale;
    const maxDetailDistSq = maxDetailDist * maxDetailDist;
    const shadowDistSq = (52 * Math.max(0.5, lodDistanceScale) * gridScale) ** 2;
    const shadowBudget = lodDistanceScale < 0.8 ? 3 : 4;

    const hasFwd = Boolean(cameraForward);
    const fx = cameraForward?.x ?? 0;
    const fy = cameraForward?.y ?? 0;
    const fz = cameraForward?.z ?? 0;

    // Compute squared distances once, skip sqrt when clearly outside detail LOD radius
    let shadowCount = 0;
    for (let i = 0; i < n; i++) {
      const comp = this.carMeshComponents[i];
      if (!comp) continue;
      const dx = comp.root.position.x - cameraPos.x;
      const dy = comp.root.position.y - cameraPos.y;
      const dz = comp.root.position.z - cameraPos.z;
      const dSq = dx * dx + dy * dy + dz * dz;

      // Penalize cars behind the camera (>14m back) so visible cars ahead get shadow budget
      let shadowScore = dSq;
      if (i > 0 && hasFwd && dSq > 196) {
        const dot = dx * fx + dy * fy + dz * fz;
        if (dot < -3.5) {
          shadowScore = dSq + shadowDistSq;
        }
      }
      this.carDistSqFromCam[i] = shadowScore;

      const dist = dSq >= maxDetailDistSq ? maxDetailDist + 1 : Math.sqrt(dSq);
      updateCarLOD(comp, dist, maxDetailDist, i > 0);
    }

    // Player car always casts shadow if within range; pick closest in-view AI cars up to shadowBudget
    if (n <= shadowBudget) {
      for (let i = 0; i < n; i++) {
        const comp = this.carMeshComponents[i];
        if (comp) {
          setCarShadowCasting(comp, i === 0 || (this.carDistSqFromCam[i] ?? 0) < shadowDistSq);
        }
      }
      return;
    }

    const order = this.lodSortOrder;
    const neededLen = Math.max(0, n - 1);
    if (order.length !== neededLen) {
      order.length = neededLen;
    }
    for (let i = 1; i < n; i++) {
      order[i - 1] = i;
    }
    order.sort((a, b) => (this.carDistSqFromCam[a] ?? 0) - (this.carDistSqFromCam[b] ?? 0));

    if (this.carMeshComponents[0]) {
      setCarShadowCasting(this.carMeshComponents[0], true);
      shadowCount = 1;
    }
    for (let k = 0; k < order.length; k++) {
      const idx = order[k];
      const comp = this.carMeshComponents[idx];
      if (!comp) continue;
      const allow =
        shadowCount < shadowBudget && (this.carDistSqFromCam[idx] ?? 9e9) < shadowDistSq;
      if (allow) shadowCount++;
      setCarShadowCasting(comp, allow);
    }
  }

  public resetPlayerToTrack() {
    const player = this.cars[0];
    const comp = this.carMeshComponents[0];
    if (!player || !comp) return;

    const t = player.currentSplineT;
    const frame = sampleTrackFrame(this.track, t);

    player.speed = 8;
    player.steerAngle = 0;
    player.pitPhase = 'none';
    player.engineRunning = true;
    player.steeringUnlocked = true;
    const ps0 = this.carPitStates[0];
    if (ps0) {
      ps0.entryCurve = null;
      ps0.exitCurve = null;
      ps0.entryDist = 0;
      ps0.exitDist = 0;
      ps0.exitElapsed = 0;
      ps0.serviceElapsed = 0;
      ps0.releaseWaitElapsed = 0;
      ps0.releaseGateWarned = false;
      ps0.jackLift = 0;
      ps0.soundPlayed = false;
    }
    const resetPos = frame.point.clone().addScaledVector(frame.normal, 0.04);
    player.lastSplineT = t;
    player.currentSplineT = t;
    player.position = { x: resetPos.x, y: resetPos.y, z: resetPos.z };
    comp.root.position.copy(resetPos);

    const zAxis = frame.tangent.clone();
    if (zAxis.lengthSq() < 1e-6) zAxis.set(0, 0, 1);
    else zAxis.normalize();
    const xAxis = new THREE.Vector3().crossVectors(frame.normal, zAxis);
    if (xAxis.lengthSq() < 1e-6) xAxis.set(1, 0, 0);
    else xAxis.normalize();
    const yAxis = new THREE.Vector3().crossVectors(zAxis, xAxis);
    if (yAxis.lengthSq() < 1e-6) yAxis.set(0, 1, 0);
    else yAxis.normalize();
    const rotMat = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis);
    comp.root.quaternion.setFromRotationMatrix(rotMat);

    this.carYaws[0] = Math.atan2(zAxis.x, zAxis.z);
    this.carYawRates[0] = 0;
    this.carLateralVels[0] = 0;
    this.steerVelocities[0] = 0;
    this.playerSteerInput = 0;
    this.prevSpeeds[0] = 8;
    this.longAccels[0] = 0;
    this.pitchVels[0] = 0;
    this.rollVels[0] = 0;
    this.heaveVels[0] = 0;
    this.suspensionHeaves[0] = 0;
    this.turboBoostBuild = 0;
    player.spinTimer = 0;
    player.wheelLockup = 0;
    player.brakeTemp = 150;
    player.absActive = false;
    player.brakeFade = 0;
    player.suspensionPitch = 0;
    player.suspensionRoll = 0;
    player.brakeIntensity = 0;
    player.driftFactor = 0;
    player.isDrifting = false;
    player.brakingAssistActive = false;
    this.syncMeshToState(player, comp);
  }

  public update(deltaTime: number, playerInput: InputState) {
    const dt = Math.min(deltaTime, 0.1);
    this.raceElapsedTime += dt;

    this.overtakeZoomTimer = Math.max(0, this.overtakeZoomTimer - dt);
    this.crowdCelebrationTimer = Math.max(0, this.crowdCelebrationTimer - dt);
    this.flagCooldown = Math.max(0, this.flagCooldown - dt);
    this.battleCooldown = Math.max(0, this.battleCooldown - dt);
    this.leaderFightCooldown = Math.max(0, this.leaderFightCooldown - dt);

    if (this.raceFlag !== 'green') {
      this.flagTimer -= dt;
      if (this.flagTimer <= 0) {
        this.setRaceFlag('green', 0, 'Pista liberada — Bandeira Verde!');
      }
    }

    this.perfBreakdown.terrainMs = 0;
    const tPlayer0 = performance.now();
    this.updatePlayerCar(dt, playerInput);
    const tAfterPlayer = performance.now();
    const playerTerrainMs = this.perfBreakdown.terrainMs;

    if (PERF_FLAGS.noAI) {
      for (let i = 1; i < this.carMeshComponents.length; i++) {
        const comp = this.carMeshComponents[i];
        if (comp) comp.root.visible = false;
      }
      this.perfBreakdown.aiMs = 0;
    } else {
      const tAi0 = performance.now();
      this.updateAICars(dt);
      const aiTerrainMs = this.perfBreakdown.terrainMs - playerTerrainMs;
      this.perfBreakdown.aiMs = Math.max(0, performance.now() - tAi0 - aiTerrainMs);
    }

    const tCol0 = performance.now();
    this.resolveCollisions(dt);
    this.perfBreakdown.collisionsMs = performance.now() - tCol0;

    const tMisc0 = performance.now();
    this.sanitizeAllCars();
    this.updateRaceRankings(dt);
    this.updatePitCrewAnimation(dt);
    this.recordReplaySnapshot(dt);
    const miscMs = performance.now() - tMisc0;

    this.perfBreakdown.physicsMs = Math.max(0, tAfterPlayer - tPlayer0 - playerTerrainMs) + miscMs;
  }

  private sanitizeAllCars() {
    for (let i = 0; i < this.cars.length; i++) {
      const car = this.cars[i];
      const comp = this.carMeshComponents[i];
      if (!car || !comp) continue;
      const p = comp.root.position;
      const q = comp.root.quaternion;
      const badPos =
        !Number.isFinite(p.x) ||
        !Number.isFinite(p.y) ||
        !Number.isFinite(p.z) ||
        p.y < -45 ||
        p.y > 180;
      const badQuat =
        !Number.isFinite(q.x) ||
        !Number.isFinite(q.y) ||
        !Number.isFinite(q.z) ||
        !Number.isFinite(q.w);

      if (badPos || badQuat) {
        const safeT = Number.isFinite(car.currentSplineT) ? car.currentSplineT : 0;
        const frame = sampleTrackFrame(this.track, safeT);
        p.copy(frame.point).addScaledVector(frame.normal, 0.22);
        const zA = this._tmpVecB.copy(frame.tangent);
        const xA = this._tmpVecC.crossVectors(frame.normal, zA);
        if (xA.lengthSq() < 1e-6) xA.set(1, 0, 0);
        else xA.normalize();
        const yA = this._tmpVecD.crossVectors(zA, xA);
        if (yA.lengthSq() < 1e-6) yA.set(0, 1, 0);
        else yA.normalize();
        this._tmpMat.makeBasis(xA, yA, zA);
        q.setFromRotationMatrix(this._tmpMat);
        this.carYaws[i] = Math.atan2(zA.x, zA.z);
        this.carYawRates[i] = 0;
        this.carLateralVels[i] = 0;
        car.speed = Number.isFinite(car.speed) ? THREE.MathUtils.clamp(car.speed, 0, car.maxSpeed) : 10;
        this.syncMeshToState(car, comp);
        continue;
      }

      if (!Number.isFinite(this.carYaws[i])) {
        this.carYaws[i] = 0;
      }
      if (!Number.isFinite(this.carYawRates[i])) {
        this.carYawRates[i] = 0;
      }
      if (!Number.isFinite(this.carLateralVels[i])) {
        this.carLateralVels[i] = 0;
      }
      if (!Number.isFinite(car.speed)) {
        car.speed = 10;
      }
    }
  }

  public getPlayerPitVisualState(): {
    phase: PitPhase;
    serviceProgress: number;
    jackProgress: number;
    entryRemainingM: number;
    exitElapsed: number;
    oldCompound: TireCompound;
    newCompound: TireCompound;
    boxCenter: THREE.Vector3;
    boxQuat: THREE.Quaternion;
  } | null {
    const car = this.cars[0];
    const ps = this.carPitStates[0];
    if (!car || !ps) return null;
    return {
      phase: car.pitPhase,
      serviceProgress:
        car.pitPhase === 'servicing'
          ? THREE.MathUtils.clamp(ps.serviceElapsed / PhysicsEngine.PIT_SERVICE_DURATION, 0, 1)
          : car.pitPhase === 'exiting'
          ? 1
          : 0,
      jackProgress:
        car.pitPhase === 'jacking'
          ? THREE.MathUtils.clamp(1 - car.pitTimer / 0.5, 0, 1)
          : car.pitPhase === 'servicing'
          ? 1
          : 0,
      entryRemainingM: Math.max(0, ps.entryTotalDist - ps.entryDist),
      exitElapsed: ps.exitElapsed,
      oldCompound: car.tireCompound,
      newCompound: car.nextPitCompound,
      boxCenter: ps.boxCenter,
      boxQuat: ps.boxQuat,
    };
  }

  private updatePitCrewAnimation(dt: number = 0.016) {
    let activeIdx = -1;
    const p0 = this.cars[0]?.pitPhase || 'none';
    if (p0 === 'entering' || p0 === 'jacking' || p0 === 'servicing' || p0 === 'exiting') {
      activeIdx = 0;
    } else {
      for (let i = 1; i < this.cars.length; i++) {
        const p = this.cars[i]?.pitPhase;
        if (p === 'entering' || p === 'jacking' || p === 'servicing' || p === 'exiting') {
          activeIdx = i;
          break;
        }
      }
    }
    const activeCar = activeIdx >= 0 ? this.cars[activeIdx] : null;
    const activePs = activeIdx >= 0 ? this.carPitStates[activeIdx] : null;
    const activePhase = activeCar?.pitPhase || 'none';
    const rigPhase =
      activePhase === 'entering'
        ? 'entering'
        : activePhase === 'jacking'
        ? 'jacking'
        : activePhase === 'servicing'
        ? 'servicing'
        : activePhase === 'exiting'
        ? 'exiting'
        : 'idle';
    const progress =
      activePhase === 'servicing' && activePs
        ? THREE.MathUtils.clamp(activePs.serviceElapsed / PhysicsEngine.PIT_SERVICE_DURATION, 0, 1)
        : 0;
    const jackProgress =
      activePhase === 'jacking' && activeCar
        ? THREE.MathUtils.clamp(1 - activeCar.pitTimer / 0.5, 0, 1)
        : activePhase === 'servicing'
        ? 1
        : 0;

    animatePitCrewRig(
      this.track.pitCrewRig,
      rigPhase,
      performance.now() * 0.001,
      undefined,
      dt,
      activeCar
        ? {
            progress,
            jackProgress,
            oldCompound: activeCar.tireCompound,
            newCompound: activeCar.nextPitCompound,
          }
        : undefined
    );
  }

  private recordReplaySnapshot(dt: number) {
    this.replayAccum += dt;
    if (this.replayAccum < 0.033) return;
    this.replayAccum = 0;

    const replayCars: ReplayFrame['cars'] = new Array(this.cars.length);
    for (let idx = 0; idx < this.cars.length; idx++) {
      const c = this.cars[idx];
      const comp = this.carMeshComponents[idx];
      replayCars[idx] = {
        position: [c.position.x, c.position.y, c.position.z],
        quaternion: [c.quaternion.x, c.quaternion.y, c.quaternion.z, c.quaternion.w],
        steerAngle: c.steerAngle,
        speed: c.speed,
        isBraking: c.isBraking,
        suspensionPitch: comp?.chassisGroup.rotation.x || 0,
        suspensionRoll: comp?.chassisGroup.rotation.z || 0,
        frontWingHealth: c.frontWingHealth,
        rearWingHealth: c.rearWingHealth,
        suspensionHealth: c.suspensionHealth,
        chassisHealth: c.chassisHealth,
        tireWear: c.tireWear,
      };
    }
    const frame: ReplayFrame = {
      time: this.cars[0]?.totalTime || 0,
      cars: replayCars,
    };

    this.replayFrames.push(frame);
    if (this.replayFrames.length > 450) {
      this.replayFrames.shift();
    }
  }

  public applyReplayFrame(frame: ReplayFrame, dt: number) {
    frame.cars.forEach((snap, idx) => {
      const comp = this.carMeshComponents[idx];
      if (!comp) return;
      comp.root.position.set(snap.position[0], snap.position[1], snap.position[2]);
      comp.root.quaternion.set(
        snap.quaternion[0],
        snap.quaternion[1],
        snap.quaternion[2],
        snap.quaternion[3]
      );
      updateCarVisuals(
        comp,
        snap.steerAngle,
        snap.speed,
        snap.isBraking,
        dt,
        {
          rpm: 9500,
          suspensionPitch: snap.suspensionPitch ?? 0,
          suspensionRoll: snap.suspensionRoll ?? 0,
          frontWingHealth: snap.frontWingHealth,
          rearWingHealth: snap.rearWingHealth ?? 100,
          suspensionHealth: snap.suspensionHealth ?? 100,
          chassisHealth: snap.chassisHealth ?? 100,
          tireWear: snap.tireWear,
          driverMode: 'race',
        }
      );
    });
  }

  private computeGear(speed: number, maxSpeed: number, isLockedSixth: boolean): number {
    if (isLockedSixth) return 6;
    const ratio = Math.min(1.05, Math.abs(speed) / Math.max(1, maxSpeed));
    if (ratio < 0.18) return 1;
    if (ratio < 0.36) return 2;
    if (ratio < 0.54) return 3;
    if (ratio < 0.72) return 4;
    if (ratio < 0.88) return 5;
    return 6;
  }

  private computeRPM(speed: number, maxSpeed: number, gear: number): number {
    const ratio = Math.min(1.08, Math.abs(speed) / Math.max(1, maxSpeed));
    const gMin = (gear - 1) / 6;
    const band = (ratio - gMin * 0.85) / (1 / 6);
    const clamped = Math.max(0.18, Math.min(1.02, band));
    return Math.round(3100 + clamped * 9600);
  }

  private updateSuspension(
    carIdx: number,
    car: CarState,
    dt: number,
    longAccel: number,
    latAccel: number,
    stiffness: number,
    curbBump: number = 0,
    offRoadBump: number = 0
  ) {
    const targetPitch = THREE.MathUtils.clamp(-longAccel * 0.0028 + curbBump * 0.012, -0.058, 0.058);
    const targetRoll = THREE.MathUtils.clamp(latAccel * 0.0032 + curbBump * 0.015, -0.078, 0.078);
    const targetHeave = THREE.MathUtils.clamp(curbBump * 0.035 + offRoadBump * 0.042, -0.06, 0.06);

    const suspStiffMult = 0.60 + 0.40 * ((car.suspensionHealth ?? 100) / 100);
    const kSpring = 42 * stiffness * suspStiffMult;
    const kDamp = 9.5 * (0.72 + 0.28 * suspStiffMult);

    const pForce = (targetPitch - car.suspensionPitch) * kSpring - this.pitchVels[carIdx] * kDamp;
    this.pitchVels[carIdx] += pForce * dt;
    car.suspensionPitch = THREE.MathUtils.clamp(
      car.suspensionPitch + this.pitchVels[carIdx] * dt,
      -0.078,
      0.078
    );

    const rForce = (targetRoll - car.suspensionRoll) * kSpring - this.rollVels[carIdx] * kDamp;
    this.rollVels[carIdx] += rForce * dt;
    car.suspensionRoll = THREE.MathUtils.clamp(
      car.suspensionRoll + this.rollVels[carIdx] * dt,
      -0.092,
      0.092
    );

    const hForce = (targetHeave - (this.suspensionHeaves[carIdx] ?? 0)) * (kSpring * 1.4) - (this.heaveVels[carIdx] ?? 0) * 11.5;
    this.heaveVels[carIdx] = (this.heaveVels[carIdx] ?? 0) + hForce * dt;
    this.suspensionHeaves[carIdx] = THREE.MathUtils.clamp(
      (this.suspensionHeaves[carIdx] ?? 0) + this.heaveVels[carIdx] * dt,
      -0.055,
      0.055
    );
  }

  private getCompoundCharacteristics(
    compound: TireCompound,
    weather: TrackTheme['weather']
  ) {
    return getTyreCompoundMetrics(compound, weather);
  }

  // Look-ahead curvature target check for smart progressive Braking Assist
  private computeBrakingAssistDemand(car: CarState): number {
    const assistEnabled =
      this.settings.brakingAssist || this.settings.racingLineMode === 'braking_assist';
    if (!assistEnabled || car.speed < 16) return 0;

    // Arcade realism gives slightly gentler threshold, Simulator respects user toggle honestly
    const marginMult = this.settings.realismLevel === 'arcade' ? 0.97 : 1.03;
    let maxDemand = 0;

    // Scan 16m .. 86m ahead along spline
    const steps = [16, 28, 44, 64, 86];
    for (let s = 0; s < steps.length; s++) {
      const distMeters = steps[s];
      const lookT = (car.currentSplineT + distMeters / Math.max(100, this.track.trackLength)) % 1;
      const targetV =
        sampleTargetSpeed(this.track, lookT) *
        PHYSICS_TUNING.maxSpeed.trackTargetSpeedScale *
        marginMult;

      if (car.speed > targetV) {
        const reqDecel = (car.speed * car.speed - targetV * targetV) / Math.max(12, 2 * distMeters);
        const demand = THREE.MathUtils.clamp((reqDecel - 8.5) / 18.0, 0, 1);
        if (demand > maxDemand) maxDemand = demand;
      }
    }

    return maxDemand * THREE.MathUtils.clamp(0.45 + this.settings.assistIntensity * 0.65, 0.4, 1.0);
  }

  private orientCarAlongPitTangent(
    comp: CarMeshComponents,
    tangent: THREE.Vector3,
    upNormal: THREE.Vector3
  ) {
    const zAxis = this._tmpVecB.copy(tangent);
    if (zAxis.lengthSq() < 1e-6) zAxis.set(0, 0, 1);
    else zAxis.normalize();
    const xAxis = this._tmpVecC.crossVectors(upNormal, zAxis);
    if (xAxis.lengthSq() < 1e-6) xAxis.set(1, 0, 0);
    else xAxis.normalize();
    const yAxis = this._tmpVecD.crossVectors(zAxis, xAxis);
    if (yAxis.lengthSq() < 1e-6) yAxis.set(0, 1, 0);
    else yAxis.normalize();
    this._tmpMat.makeBasis(xAxis, yAxis, zAxis);
    comp.root.quaternion.setFromRotationMatrix(this._tmpMat);
  }

  private canUnlockPitSteeringAndRelease(car: CarState): boolean {
    const isStopped = Math.abs(car.speed) <= 0.05;
    const isEngineRunning = car.engineRunning !== false && car.rpm >= 1000;
    return isStopped && isEngineRunning;
  }

  private assignPitStallT(carIdx: number, minStallT: number = 0): number {
    const pitConfig = this.getPitConfig();
    if (carIdx === 0) return this.track.pitBoxT;
    const stallStart = pitConfig.dividerStart + 0.0028;
    const stallEnd = pitConfig.dividerEnd - 0.0025;
    const span = Math.max(0.008, stallEnd - stallStart);
    const slotCount = 10;
    const aiStalls: number[] = [];
    for (let s = 0; s < slotCount; s++) {
      const cand = stallStart + (span * s) / (slotCount - 1);
      if (Math.abs(cand - this.track.pitBoxT) >= 0.002) {
        aiStalls.push(cand);
      }
    }
    if (aiStalls.length === 0) aiStalls.push(stallEnd);
    const minSepT = Math.min(0.0022, span / (slotCount * 1.15));
    const startOffset = (carIdx - 1) % aiStalls.length;
    for (let pass = 0; pass < 2; pass++) {
      for (let k = 0; k < aiStalls.length; k++) {
        const candT = aiStalls[(startOffset + k) % aiStalls.length];
        if (pass === 0 && minStallT > 0 && candT < minStallT) continue;
        let occupied = false;
        for (let j = 1; j < this.cars.length; j++) {
          if (j === carIdx) continue;
          const other = this.cars[j];
          if (
            other.pitPhase === 'entering' ||
            other.pitPhase === 'jacking' ||
            other.pitPhase === 'servicing' ||
            other.pitPhase === 'exiting'
          ) {
            const otherStallT = this.carPitStates[j]?.stallT ?? this.track.pitBoxT;
            if (Math.abs(otherStallT - candT) < minSepT) {
              occupied = true;
              break;
            }
          }
        }
        if (!occupied) return Math.max(candT, minStallT > 0 ? Math.min(stallEnd, minStallT) : candT);
      }
    }
    const fallback = aiStalls[startOffset];
    return minStallT > 0 ? THREE.MathUtils.clamp(Math.max(fallback, minStallT), stallStart, stallEnd) : fallback;
  }

  private getPitLaneBlockingCar(
    carIdx: number,
    myPos: THREE.Vector3,
    myT: number
  ): { distM: number; speed: number } | null {
    const trackLen = Math.max(200, this.track.trackLength);
    let closestDist = 999;
    let closestSpeed = 99;
    for (let j = 0; j < this.cars.length; j++) {
      if (j === carIdx) continue;
      const other = this.cars[j];
      if (
        other.pitPhase !== 'entering' &&
        other.pitPhase !== 'jacking' &&
        other.pitPhase !== 'servicing' &&
        other.pitPhase !== 'exiting'
      ) {
        continue;
      }
      const otherComp = this.carMeshComponents[j];
      if (!otherComp) continue;
      let rawDT = (other.currentSplineT - myT + 1) % 1;
      if (rawDT > 0.5) rawDT -= 1;
      const sDistM = rawDT * trackLen;
      if (sDistM > 0.2 && sDistM < 13.0) {
        const dXZ = myPos.distanceTo(otherComp.root.position);
        if (dXZ < closestDist) {
          closestDist = dXZ;
          closestSpeed = Math.max(0, other.speed);
        }
      }
    }
    return closestDist < 13.0 ? { distM: closestDist, speed: closestSpeed } : null;
  }

  private isPitReleaseClear(carIdx: number, myT: number): boolean {
    const trackLen = Math.max(200, this.track.trackLength);
    for (let j = 0; j < this.cars.length; j++) {
      if (j === carIdx) continue;
      const other = this.cars[j];
      if (other.pitPhase !== 'entering' && other.pitPhase !== 'exiting') continue;
      let rawDT = (other.currentSplineT - myT + 1) % 1;
      if (rawDT > 0.5) rawDT -= 1;
      const sDistM = rawDT * trackLen;
      // Hold release briefly if another car is passing immediately alongside/behind in the pit lane
      if (sDistM > -8.5 && sDistM < 4.5) {
        return false;
      }
    }
    return true;
  }

  private hasMainTrackMergeTraffic(carIdx: number, mergeT: number, mergeLat: number): boolean {
    const trackLen = Math.max(200, this.track.trackLength);
    for (let j = 0; j < this.cars.length; j++) {
      if (j === carIdx) continue;
      const other = this.cars[j];
      if (other.pitPhase !== 'none' && other.pitPhase !== 'requested') continue;
      const otherComp = this.carMeshComponents[j];
      if (!otherComp) continue;
      let rawDT = (other.currentSplineT - mergeT + 1) % 1;
      if (rawDT > 0.5) rawDT -= 1;
      const sDistM = rawDT * trackLen;
      if (sDistM > -11.0 && sDistM < 9.0) {
        sampleTrackFrameInto(
          this.track,
          other.currentSplineT,
          this._otherFramePt,
          this._otherFrameTan,
          this._otherFrameRight,
          this._otherFrameNorm
        );
        const oLat = this._tmpVecA
          .subVectors(otherComp.root.position, this._otherFramePt)
          .dot(this._otherFrameRight);
        if (Math.abs(oLat - mergeLat) < 3.1) {
          return true;
        }
      }
    }
    return false;
  }

  private evaluateAIPitStrategy(carIdx: number, car: CarState) {
    if (car.pitPhase !== 'none' || car.finished) return;
    const pitConfig = this.getPitConfig();
    // Do not request pit inside the pit corridor itself or right after pit exit
    if (car.currentSplineT >= pitConfig.dividerStart - 0.008 || car.currentSplineT < 0.08) return;

    const lapsRemaining = this.raceLaps - car.currentLap;
    const finalHalfLap = car.currentLap >= this.raceLaps && car.currentSplineT > 0.62;
    if (finalHalfLap) return;

    const effWeather = this.weatherOverride || this.track.theme.weather;
    const isRain = effWeather === 'rain';
    const isFog = effWeather === 'fog';

    const wrongWetCompound =
      isRain && car.tireCompound !== 'wet' && car.tireCompound !== 'inter';
    const wrongDryCompound =
      !isRain && !isFog && (car.tireCompound === 'wet' || car.tireCompound === 'inter');
    const heavyDamage =
      car.frontWingHealth < 62 ||
      car.rearWingHealth < 62 ||
      car.suspensionHealth < 62 ||
      car.chassisHealth < 68;
    const strategicDamage =
      (car.frontWingHealth < 74 ||
        car.rearWingHealth < 74 ||
        car.suspensionHealth < 74 ||
        car.chassisHealth < 78) &&
      lapsRemaining >= 2;
    const criticalWear = car.tireWear < 20;
    const wearThreshold = 27 + (carIdx % 4) * 3;
    const routineWear = car.tireWear < wearThreshold && lapsRemaining >= 1;
    const lowFuel = car.fuelLevel < 20 && lapsRemaining >= 1;

    if (
      !wrongWetCompound &&
      !wrongDryCompound &&
      !heavyDamage &&
      !strategicDamage &&
      !criticalWear &&
      !routineWear &&
      !lowFuel
    ) {
      return;
    }

    // Stagger routine AI stops if pit lane already has concurrent cars servicing so pits stay orderly
    if (!wrongWetCompound && !heavyDamage && !criticalWear) {
      let busyCount = 0;
      for (let j = 0; j < this.cars.length; j++) {
        const p = this.cars[j]?.pitPhase;
        if (p === 'requested' || p === 'entering' || p === 'jacking' || p === 'servicing' || p === 'exiting') {
          busyCount++;
        }
      }
      const maxConcurrent = this.cars.length >= 16 ? 3 : 2;
      if (busyCount >= maxConcurrent) return;
    }

    // Pick strategic compound based on weather and remaining race distance (same TYRE_COMPOUNDS logic)
    let chosenCompound: TireCompound = getRecommendedTyreCompound(
      effWeather,
      lapsRemaining,
      this.track.theme.id
    );
    if (!isRain && !isFog) {
      if (lapsRemaining <= 2) chosenCompound = 'soft';
      else if (lapsRemaining >= 5 && routineWear) chosenCompound = 'hard';
      else chosenCompound = 'medium';
    }

    car.nextPitCompound = chosenCompound;
    car.pitPhase = 'requested';
  }

  private updateCarPitStop(carIdx: number, car: CarState, comp: CarMeshComponents, dt: number): boolean {
    const ps = this.carPitStates[carIdx];
    if (!ps) return false;
    const isPlayer = carIdx === 0;
    const halfW = this.track.roadWidth * 0.5;
    const pitLat = this.track.pitLaneOffset;
    const pitConfig = this.getPitConfig();
    const manualEntryMaxT = Math.max(pitConfig.pitBoxT - 0.0025, pitConfig.dividerStart + 0.004);

    sampleTrackFrameInto(
      this.track,
      car.currentSplineT,
      this._otherFramePt,
      this._otherFrameTan,
      this._otherFrameRight,
      this._otherFrameNorm
    );
    const currLat = this._tmpVecB
      .subVectors(comp.root.position, this._otherFramePt)
      .dot(this._otherFrameRight);
    const currPitMetrics = this.getPitMetrics(car.currentSplineT);

    // If the player steers manually through the physical pit opening into the pit lane, engage pit box stop
    if (
      isPlayer &&
      car.pitPhase === 'none' &&
      car.speed > 1 &&
      car.currentSplineT >= pitConfig.dividerStart + 0.001 &&
      car.currentSplineT <= manualEntryMaxT &&
      currLat < currPitMetrics.dividerLat - 0.42 &&
      currLat > currPitMetrics.outerBarrierLat + 0.25
    ) {
      car.pitPhase = 'requested';
    }

    if (car.pitPhase === 'requested') {
      const canEnterInsidePit =
        car.currentSplineT >= pitConfig.entryOpenStart &&
        car.currentSplineT <= manualEntryMaxT &&
        currLat < currPitMetrics.dividerLat - 0.35 &&
        currLat > currPitMetrics.outerBarrierLat + 0.35;
      const entryCutoffT =
        currLat <= -(halfW * 0.15)
          ? pitConfig.dividerStart - 0.0035
          : pitConfig.dividerStart - 0.008;
      const canEnterFromTrack =
        car.currentSplineT >= pitConfig.entryOpenStart &&
        car.currentSplineT <= entryCutoffT;

      if (canEnterFromTrack || canEnterInsidePit) {
        const stallT = this.assignPitStallT(carIdx, car.currentSplineT + 0.003);
        ps.stallT = stallT;
        const stallFrame = sampleTrackFrame(this.track, stallT);
        const stallMetrics = this.getPitMetrics(stallT);
        const boxLat = isPlayer
          ? THREE.MathUtils.clamp(pitLat, stallMetrics.outerBarrierLat + 1.55, stallMetrics.dividerLat - 1.45)
          : stallMetrics.centerLat;

        ps.boxCenter
          .copy(stallFrame.point)
          .addScaledVector(stallFrame.right, boxLat);
        ps.boxCenter.y = samplePitSurfaceY(this.track, stallT, boxLat, 0.012);

        const pitFwd = stallFrame.tangent.clone().normalize();
        const pitX = new THREE.Vector3(-pitFwd.z, 0, pitFwd.x);
        if (pitX.lengthSq() < 1e-6) pitX.set(1, 0, 0);
        else pitX.normalize();
        const pitY = new THREE.Vector3().crossVectors(pitFwd, pitX).normalize();
        ps.boxQuat.setFromRotationMatrix(new THREE.Matrix4().makeBasis(pitX, pitY, pitFwd));
        ps.boxYaw = Math.atan2(pitFwd.x, pitFwd.z);
        ps.entryStartNorm.copy(this._otherFrameNorm).normalize();

        // Build spline-accurate waypoints strictly inside the paved pit ribbon corridor without clipping barriers
        const pts: THREE.Vector3[] = [comp.root.position.clone()];
        const t0 = car.currentSplineT;
        const throatT = pitConfig.dividerStart - 0.004;
        const divAnchorT = pitConfig.dividerStart + 0.002;
        const tStep = 0.0035;
        const tStart = Math.max(t0 + 0.0025, pitConfig.entryOpenStart + 0.002);
        let addedThroat = canEnterInsidePit || t0 >= throatT;
        let addedDivAnchor = canEnterInsidePit || t0 >= divAnchorT;

        const pushPitWaypoint = (tk: number, forceCenterLat: boolean) => {
          const fk = sampleTrackFrame(this.track, tk);
          const mk = this.getPitMetrics(tk);
          const safeInner =
            tk >= pitConfig.dividerStart - 0.004
              ? mk.dividerLat - 1.45
              : halfW - 1.3;
          const safeOuter = mk.outerBarrierLat + 1.55;
          let lat = THREE.MathUtils.clamp(mk.centerLat, safeOuter, safeInner);
          if (!forceCenterLat && !canEnterInsidePit && tk < throatT) {
            const throatDenom = Math.max(0.006, throatT - t0);
            const u = THREE.MathUtils.clamp((tk - t0) / throatDenom, 0, 1);
            const smoothU = u * u * (3 - 2 * u);
            const startApproachLat = THREE.MathUtils.clamp(currLat, safeOuter, halfW - 1.2);
            const throatMetrics = this.getPitMetrics(throatT);
            lat = THREE.MathUtils.lerp(startApproachLat, throatMetrics.centerLat, smoothU);
            lat = THREE.MathUtils.clamp(lat, safeOuter, safeInner);
          } else if (isPlayer && tk > stallT - 0.008) {
            const boxBlend = THREE.MathUtils.clamp((tk - (stallT - 0.008)) / 0.008, 0, 1);
            lat = THREE.MathUtils.lerp(lat, boxLat, boxBlend);
            lat = THREE.MathUtils.clamp(lat, safeOuter, safeInner);
          }
          const wp = fk.point.clone().addScaledVector(fk.right, lat);
          wp.y = samplePitSurfaceY(this.track, tk, lat, 0.012);
          if (pts[pts.length - 1].distanceTo(wp) > 1.6) {
            pts.push(wp);
          }
        };

        for (let tk = tStart; tk < stallT - 0.003; tk += tStep) {
          if (!addedThroat && tk >= throatT) {
            pushPitWaypoint(throatT, true);
            addedThroat = true;
          }
          if (!addedDivAnchor && tk >= divAnchorT) {
            pushPitWaypoint(divAnchorT, true);
            addedDivAnchor = true;
          }
          pushPitWaypoint(tk, tk >= throatT);
        }
        if (!addedThroat && stallT > throatT) {
          pushPitWaypoint(throatT, true);
        }
        if (!addedDivAnchor && stallT > divAnchorT) {
          pushPitWaypoint(divAnchorT, true);
        }

        const preBox = ps.boxCenter.clone().addScaledVector(pitFwd, -4.0);
        const preBoxT = Math.max(pitConfig.entryOpenStart + 0.001, stallT - 4.0 / Math.max(200, this.track.trackLength));
        preBox.y = samplePitSurfaceY(this.track, preBoxT, boxLat, 0.012);
        if (pts[pts.length - 1].distanceTo(preBox) > 2.2 && comp.root.position.distanceTo(ps.boxCenter) > 6.5) {
          pts.push(preBox);
        }
        pts.push(ps.boxCenter.clone());

        ps.entryCurve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
        ps.entryTotalDist = Math.max(3.5, ps.entryCurve.getLength());
        ps.entryDist = 0;
        ps.jackLift = 0;
        ps.serviceElapsed = 0;
        ps.releaseWaitElapsed = 0;
        ps.releaseGateWarned = false;
        ps.soundPlayed = false;

        car.speed = Math.min(Math.max(12, car.speed), isPlayer ? 33 : 30);
        if (isPlayer) {
          car.steeringUnlocked = false;
          this.onRaceEvent?.('pit', 'ENTRANDO NO PIT LANE — LIMITADOR 80 KM/H ATIVO', {
            pitStage: 'entering',
            playerName: car.name.replace(' (Você)', ''),
          });
        }
        car.pitPhase = 'entering';
      }
      return false;
    }

    if (car.pitPhase === 'entering') {
      if (isPlayer) {
        car.steeringUnlocked = false;
        this.playerSteerInput = 0;
        this.steerVelocities[0] = 0;
      }

      if (!ps.entryCurve) {
        car.speed = 0;
        car.steerAngle = 0;
        if (car.engineRunning === undefined) car.engineRunning = true;
        car.pitPhase = 'jacking';
        car.pitTimer = 0.5;
        return true;
      }

      const remaining = Math.max(0, ps.entryTotalDist - ps.entryDist);
      const inSpeedZone = car.currentSplineT >= pitConfig.dividerStart - 0.001;
      let targetApproachSpeed = inSpeedZone
        ? Math.min(PhysicsEngine.PIT_SPEED_LIMIT, remaining < 10 ? THREE.MathUtils.lerp(4.5, PhysicsEngine.PIT_SPEED_LIMIT, remaining / 10) : PhysicsEngine.PIT_SPEED_LIMIT)
        : Math.min(24.5, remaining < 18 ? THREE.MathUtils.lerp(PhysicsEngine.PIT_SPEED_LIMIT, 23, (remaining - 6) / 12) : 23);

      // Maintain safe headway behind any car ahead in the pit lane
      const blocker = this.getPitLaneBlockingCar(carIdx, comp.root.position, car.currentSplineT);
      if (blocker) {
        if (blocker.distM < 5.6) {
          targetApproachSpeed = 0;
        } else if (blocker.distM < 11.5) {
          targetApproachSpeed = Math.min(targetApproachSpeed, Math.max(4.5, blocker.speed * 0.85));
        }
      }

      car.speed = THREE.MathUtils.damp(
        car.speed,
        targetApproachSpeed,
        targetApproachSpeed === 0 ? 12 : remaining < 10 ? 5.8 : 4.2,
        dt
      );
      if (targetApproachSpeed === 0 && car.speed < 0.4) car.speed = 0;
      car.isBraking = car.speed > targetApproachSpeed + 1.2;
      car.rpm = this.computeRPM(car.speed, car.maxSpeed, 2);
      car.gear = 2;

      ps.entryDist = Math.min(ps.entryTotalDist, ps.entryDist + Math.max(0, car.speed) * dt);
      const u = THREE.MathUtils.clamp(ps.entryDist / ps.entryTotalDist, 0, 1);

      if (u >= 0.998 || remaining < 0.35) {
        comp.root.position.copy(ps.boxCenter);
        comp.root.quaternion.copy(ps.boxQuat);
        this.carYaws[carIdx] = ps.boxYaw;
        this.carLateralVels[carIdx] = 0;
        this.carYawRates[carIdx] = 0;
        car.speed = 0;
        car.steerAngle = 0;
        if (isPlayer) car.steeringUnlocked = false;
        if (car.engineRunning === undefined) car.engineRunning = true;
        car.suspensionPitch = 0;
        car.suspensionRoll = 0;
        ps.jackLift = 0;
        car.pitPhase = 'jacking';
        car.pitTimer = 0.5;
        if (isPlayer) {
          this.onRaceEvent?.('pit', 'ELEVANDO O CARRO NO MACACO...', {
            pitStage: 'jacking',
            playerName: car.name.replace(' (Você)', ''),
          });
        }
      } else {
        const pos = ps.entryCurve.getPointAt(u);
        const tan = ps.entryCurve.getTangentAt(u).normalize();
        comp.root.position.copy(pos);

        const normBlend = THREE.MathUtils.clamp(u / 0.45, 0, 1);
        const upVec = this._tmpVecE
          .copy(ps.entryStartNorm)
          .lerp(this._tmpVecF.set(0, 1, 0), normBlend)
          .normalize();
        this.orientCarAlongPitTangent(comp, tan, upVec);

        this.carYaws[carIdx] = Math.atan2(tan.x, tan.z);
        this.carLateralVels[carIdx] = 0;
        this.carYawRates[carIdx] = 0;
        car.steerAngle = THREE.MathUtils.damp(car.steerAngle, 0, 8, dt);
        car.suspensionPitch = THREE.MathUtils.lerp(car.suspensionPitch, 0.012, 0.15);
        car.suspensionRoll = THREE.MathUtils.lerp(car.suspensionRoll, 0, 0.2);
        car.currentSplineT = this.findClosestSplineT(comp.root.position, car.currentSplineT);
        car.lastSplineT = car.currentSplineT;
      }

      updateCarVisuals(comp, car.steerAngle, car.speed, car.isBraking, dt, {
        rpm: car.rpm,
        suspensionPitch: car.suspensionPitch,
        suspensionRoll: 0,
        frontWingHealth: car.frontWingHealth,
        rearWingHealth: car.rearWingHealth,
        suspensionHealth: car.suspensionHealth,
        chassisHealth: car.chassisHealth,
        tireWear: car.tireWear,
        driverMode: 'race',
      });
      this.syncMeshToState(car, comp);
      if (isPlayer) soundManager.updateEngineSound(0.18, 2, false);
      return true;
    }

    if (car.pitPhase === 'jacking') {
      car.pitTimer -= dt;
      car.speed = 0;
      car.steerAngle = 0;
      if (isPlayer) {
        this.playerSteerInput = 0;
        this.steerVelocities[0] = 0;
        car.steeringUnlocked = false;
      }
      if (car.engineRunning === undefined) car.engineRunning = true;
      car.rpm = car.engineRunning ? 3800 : 0;
      const jackFrac = THREE.MathUtils.clamp(1 - car.pitTimer / 0.5, 0, 1);
      ps.jackLift = THREE.MathUtils.lerp(0, 0.045, jackFrac);
      comp.root.position.copy(ps.boxCenter);
      comp.root.position.y += ps.jackLift;
      comp.root.quaternion.copy(ps.boxQuat);
      car.suspensionPitch = THREE.MathUtils.lerp(car.suspensionPitch, -0.015, 0.2);

      if (car.pitTimer <= 0) {
        ps.serviceElapsed = 0;
        ps.releaseWaitElapsed = 0;
        ps.releaseGateWarned = false;
        car.pitPhase = 'servicing';
        car.pitTimer = PhysicsEngine.PIT_SERVICE_DURATION;
        if (isPlayer) {
          if (!ps.soundPlayed) {
            soundManager.playPitStopService();
            ps.soundPlayed = true;
          }
          this.onRaceEvent?.(
            'pit',
            `TROCANDO PNEUS (${car.nextPitCompound.toUpperCase()}) + REPAROS + COMBUSTÍVEL`,
            {
              pitStage: 'servicing',
              compound: car.nextPitCompound,
              playerName: car.name.replace(' (Você)', ''),
            }
          );
        }
      }
      updateCarVisuals(comp, 0, 0, true, dt, {
        rpm: car.rpm,
        suspensionPitch: car.suspensionPitch,
        suspensionRoll: 0,
        frontWingHealth: car.frontWingHealth,
        rearWingHealth: car.rearWingHealth,
        suspensionHealth: car.suspensionHealth,
        chassisHealth: car.chassisHealth,
        tireWear: car.tireWear,
      });
      this.syncMeshToState(car, comp);
      if (isPlayer) soundManager.updateEngineSound(0.08, 1, false);
      return true;
    }

    if (car.pitPhase === 'servicing') {
      if (isPlayer) {
        car.steeringUnlocked = false;
        this.playerSteerInput = 0;
        this.steerVelocities[0] = 0;
      }
      car.steerAngle = 0;

      if (Math.abs(car.speed) > 0.05) {
        car.speed = THREE.MathUtils.damp(car.speed, 0, 18, dt);
        if (Math.abs(car.speed) <= 0.05) car.speed = 0;
      } else {
        car.speed = 0;
      }

      if (car.engineRunning === undefined) car.engineRunning = true;
      car.rpm = car.engineRunning ? Math.max(car.rpm || 4200, 4200) : 0;

      ps.serviceElapsed = Math.min(PhysicsEngine.PIT_SERVICE_DURATION, ps.serviceElapsed + dt);
      car.pitTimer = Math.max(0, PhysicsEngine.PIT_SERVICE_DURATION - ps.serviceElapsed);

      // Gradual tire change, wing/suspension/chassis repair, and refueling
      car.tireWear = Math.min(100, car.tireWear + dt * 65);
      car.frontWingHealth = Math.min(100, car.frontWingHealth + dt * 65);
      car.rearWingHealth = Math.min(100, car.rearWingHealth + dt * 65);
      car.suspensionHealth = Math.min(100, car.suspensionHealth + dt * 65);
      car.chassisHealth = Math.min(100, car.chassisHealth + dt * 65);
      car.fuelLevel = Math.min(100, car.fuelLevel + dt * 65);
      car.tireTemp = THREE.MathUtils.lerp(car.tireTemp, 78, 0.15);

      const dropFrac = car.pitTimer < 0.35 ? THREE.MathUtils.clamp(car.pitTimer / 0.35, 0, 1) : 1;
      ps.jackLift = 0.045 * dropFrac;
      comp.root.position.copy(ps.boxCenter);
      comp.root.position.y += ps.jackLift;
      comp.root.quaternion.copy(ps.boxQuat);
      car.suspensionPitch = -0.015 * dropFrac;

      const serviceTimerDone =
        ps.serviceElapsed >= PhysicsEngine.PIT_SERVICE_DURATION && car.pitTimer <= 0;
      if (serviceTimerDone) ps.releaseWaitElapsed += dt;

      const engineReady = !isPlayer || this.canUnlockPitSteeringAndRelease(car);
      const pitLaneClear = this.isPitReleaseClear(carIdx, ps.stallT) || ps.releaseWaitElapsed > 1.25;
      const canRelease = serviceTimerDone && engineReady && pitLaneClear;

      if (serviceTimerDone && !canRelease && isPlayer && !ps.releaseGateWarned) {
        ps.releaseGateWarned = true;
        this.onRaceEvent?.(
          'pit',
          !engineReady
            ? 'AGUARDANDO CARRO PARADO E MOTOR LIGADO PARA LIBERAR...'
            : 'AGUARDANDO TRÁFEGO NO PIT LANE PARA SAÍDA SEGURA...'
        );
      }

      if (canRelease) {
        car.tireCompound = car.nextPitCompound;
        setCarTireCompoundVisual(comp, car.tireCompound);
        car.tireWear = 100;
        car.frontWingHealth = 100;
        car.rearWingHealth = 100;
        car.suspensionHealth = 100;
        car.chassisHealth = 100;
        car.fuelLevel = 100;
        const freshTemp = (TYRE_COMPOUNDS[car.tireCompound]?.idealTempC ?? 80) - 4;
        car.tireTemp = freshTemp;
        car.wheels = makeDefaultWheels(freshTemp);
        car.pitStopsCount++;
        if (isPlayer) {
          car.steeringUnlocked = true;
          this.tireWearWarned = false;
        }

        ps.jackLift = 0;
        comp.root.position.copy(ps.boxCenter);
        comp.root.quaternion.copy(ps.boxQuat);
        car.suspensionPitch = 0;

        // Build spline-accurate Pit Exit Curve clear of divider end and outer pit barrier
        const exitPts: THREE.Vector3[] = [ps.boxCenter.clone()];
        const exitMergeLat = -(halfW * 0.40);
        const exitThroatT = pitConfig.dividerEnd + 0.003;
        const exitEndT = Math.min(0.996, pitConfig.exitOpenEnd + 0.001);
        let addedExitThroat = ps.stallT >= exitThroatT;

        const pushExitWaypoint = (tk: number, forceCorridorCenter: boolean) => {
          const fk = sampleTrackFrame(this.track, tk);
          const mk = this.getPitMetrics(tk);
          const safeOuter = mk.outerBarrierLat + 1.55;
          const safeInner =
            tk <= pitConfig.dividerEnd + 0.0025 ? mk.dividerLat - 1.45 : halfW * 0.35;
          let lat = THREE.MathUtils.clamp(mk.centerLat, safeOuter, safeInner);
          if (!forceCorridorCenter && tk > exitThroatT) {
            const mergeSpan = Math.max(0.008, exitEndT - exitThroatT);
            const mu = THREE.MathUtils.clamp((tk - exitThroatT) / mergeSpan, 0, 1);
            const smoothU = mu * mu * (3 - 2 * mu);
            lat = THREE.MathUtils.lerp(mk.centerLat, exitMergeLat, smoothU);
            lat = THREE.MathUtils.clamp(lat, safeOuter, halfW * 0.35);
          }
          const wp = fk.point.clone().addScaledVector(fk.right, lat);
          wp.y = samplePitSurfaceY(this.track, tk, lat, 0.014);
          if (exitPts[exitPts.length - 1].distanceTo(wp) > 1.8) {
            exitPts.push(wp);
          }
        };

        for (let tk = ps.stallT + 0.0035; tk <= exitEndT; tk += 0.0035) {
          if (!addedExitThroat && tk >= exitThroatT) {
            pushExitWaypoint(exitThroatT, true);
            addedExitThroat = true;
          }
          pushExitWaypoint(tk, tk <= exitThroatT);
        }
        if (!addedExitThroat) {
          pushExitWaypoint(exitThroatT, true);
        }
        const exitFrame = sampleTrackFrame(this.track, exitEndT);
        const endPt = exitFrame.point.clone().addScaledVector(exitFrame.right, exitMergeLat);
        endPt.y = exitFrame.point.y + exitFrame.right.y * exitMergeLat + 0.014;
        if (exitPts[exitPts.length - 1].distanceTo(endPt) > 1.0) {
          exitPts.push(endPt);
        }
        ps.exitEndNorm.copy(exitFrame.normal).normalize();
        ps.exitCurve = new THREE.CatmullRomCurve3(exitPts, false, 'centripetal');
        ps.exitTotalDist = Math.max(10, ps.exitCurve.getLength());
        ps.exitDist = 0;
        ps.exitElapsed = 0;

        car.pitPhase = 'exiting';
        car.pitTimer = 2.4;
        if (isPlayer) {
          soundManager.playPitStopRelease();
          const pitDriverLabel = car.name.replace(' (Você)', '').toUpperCase();
          this.onRaceEvent?.('pit', `🟢 LIBERADO! ACELERA ${pitDriverLabel}!`, {
            pitStage: 'exiting',
            compound: car.tireCompound,
            playerName: car.name.replace(' (Você)', ''),
          });
        } else {
          const cleanName = car.name.replace(' (Você)', '');
          this.onRaceEvent?.(
            'pit',
            `🔧 ${cleanName} completou parada nos boxes (${car.tireCompound.toUpperCase()})`,
            {
              pitStage: 'exiting',
              compound: car.tireCompound,
              opponentName: cleanName,
            }
          );
        }
      }
      updateCarVisuals(comp, 0, 0, true, dt, {
        rpm: car.rpm,
        suspensionPitch: car.suspensionPitch,
        suspensionRoll: 0,
        frontWingHealth: car.frontWingHealth,
        rearWingHealth: car.rearWingHealth,
        suspensionHealth: car.suspensionHealth,
        chassisHealth: car.chassisHealth,
        tireWear: car.tireWear,
      });
      this.syncMeshToState(car, comp);
      return true;
    }

    if (car.pitPhase === 'exiting') {
      ps.exitElapsed += dt;
      car.pitTimer = Math.max(0, car.pitTimer - dt);

      const exitEndT = Math.min(0.996, pitConfig.exitOpenEnd + 0.001);
      const exitFrame = sampleTrackFrame(this.track, exitEndT);
      const exitLat = -(halfW * 0.38);
      const exitTargetPt = exitFrame.point.clone().addScaledVector(exitFrame.right, exitLat);
      exitTargetPt.y = exitFrame.point.y + exitFrame.right.y * exitLat + 0.014;

      const pastLimiterLine = car.currentSplineT >= pitConfig.dividerEnd + 0.001;
      let targetExitSpeed = pastLimiterLine ? 31.5 : PhysicsEngine.PIT_SPEED_LIMIT;

      // Respect pit lane traffic & check merge zone traffic on main straight
      const blocker = this.getPitLaneBlockingCar(carIdx, comp.root.position, car.currentSplineT);
      if (blocker) {
        if (blocker.distM < 5.5) targetExitSpeed = Math.min(targetExitSpeed, Math.max(4, blocker.speed * 0.7));
        else if (blocker.distM < 11.0) targetExitSpeed = Math.min(targetExitSpeed, Math.max(6.5, blocker.speed * 0.92));
      }
      if (pastLimiterLine && this.hasMainTrackMergeTraffic(carIdx, car.currentSplineT, exitLat)) {
        targetExitSpeed = Math.min(targetExitSpeed, 21.5);
      }

      car.speed = THREE.MathUtils.damp(car.speed, targetExitSpeed, 3.6, dt);
      car.gear = this.computeGear(car.speed, car.maxSpeed, isPlayer && !!this.eraProfile.gearPenalty);
      car.rpm = this.computeRPM(car.speed, car.maxSpeed, car.gear);
      car.suspensionPitch = THREE.MathUtils.lerp(car.suspensionPitch, -0.012, 0.12);

      if (ps.exitCurve) {
        ps.exitDist = Math.min(ps.exitTotalDist, ps.exitDist + Math.max(6, car.speed) * dt);
      }
      const u = ps.exitCurve ? THREE.MathUtils.clamp(ps.exitDist / ps.exitTotalDist, 0, 1) : 1;

      if (u >= 0.996 || ps.exitElapsed > 8.5) {
        comp.root.position.copy(ps.exitCurve ? ps.exitCurve.getPointAt(1) : exitTargetPt);
        car.currentSplineT = this.findClosestSplineT(comp.root.position, exitEndT);
        car.lastSplineT = car.currentSplineT;
        this.carYaws[carIdx] = Math.atan2(exitFrame.tangent.x, exitFrame.tangent.z);
        this.carLateralVels[carIdx] = 0;
        this.carYawRates[carIdx] = 0;
        car.steerAngle = 0;
        if (isPlayer) {
          this.steerVelocities[0] = 0;
          this.playerSteerInput = 0;
          car.steeringUnlocked = true;
        }
        this.aiLaneOffsets[carIdx] = exitLat;
        car.suspensionPitch = 0;
        car.suspensionRoll = 0;
        this.orientCarAlongPitTangent(comp, exitFrame.tangent, exitFrame.normal);
        car.pitPhase = 'none';
        ps.entryCurve = null;
        ps.exitCurve = null;
        if (isPlayer) {
          this.onRaceEvent?.('pit', 'De volta à pista! Pé embaixo!', {
            pitStage: 'released',
            compound: car.tireCompound,
            playerName: car.name.replace(' (Você)', ''),
          });
        }
      } else if (ps.exitCurve) {
        const pos = ps.exitCurve.getPointAt(u);
        const tan = ps.exitCurve.getTangentAt(u).normalize();
        comp.root.position.copy(pos);

        const normBlend = THREE.MathUtils.clamp((u - 0.45) / 0.55, 0, 1);
        const upVec = this._tmpVecE
          .set(0, 1, 0)
          .lerp(ps.exitEndNorm, normBlend)
          .normalize();
        this.orientCarAlongPitTangent(comp, tan, upVec);

        this.carYaws[carIdx] = Math.atan2(tan.x, tan.z);
        this.carLateralVels[carIdx] = 0;
        this.carYawRates[carIdx] = 0;
        car.currentSplineT = this.findClosestSplineT(comp.root.position, car.currentSplineT);
        car.lastSplineT = car.currentSplineT;
      }

      updateCarVisuals(comp, 0, car.speed, false, dt, {
        rpm: car.rpm,
        suspensionPitch: car.suspensionPitch,
        suspensionRoll: 0,
        frontWingHealth: car.frontWingHealth,
        rearWingHealth: car.rearWingHealth,
        suspensionHealth: car.suspensionHealth,
        chassisHealth: car.chassisHealth,
        tireWear: car.tireWear,
      });
      this.syncMeshToState(car, comp);
      if (isPlayer) soundManager.updateEngineSound(0.45, car.gear, true);
      return true;
    }

    return false;
  }

  private updatePlayerCar(dt: number, input: InputState) {
    const car = this.cars[0];
    const comp = this.carMeshComponents[0];
    const stats = this.getEffectiveStats(car.characterId, true);

    if (!car.finished) {
      car.totalTime += dt;
      car.currentLapTime += dt;
    }
    this.pitLimiterWarnCooldown = Math.max(0, this.pitLimiterWarnCooldown - dt);
    this.damageWarnCooldown = Math.max(0, this.damageWarnCooldown - dt);

    if (input.respawn) {
      this.resetPlayerToTrack();
      return;
    }

    if (this.updateCarPitStop(0, car, comp, dt)) {
      soundManager.setDriftSound(false);
      return;
    }

    sampleTrackFrameInto(
      this.track,
      car.currentSplineT,
      this._framePt,
      this._frameTan,
      this._frameRight,
      this._frameNorm
    );

    if (car.spinTimer > 0) {
      car.spinTimer -= dt;
      car.speed = THREE.MathUtils.damp(car.speed, 0, 3.6, dt);
      this.carLateralVels[0] = THREE.MathUtils.damp(this.carLateralVels[0], 0, 5.5, dt);
      this.carYaws[0] += dt * 13.5;
      comp.root.position.addScaledVector(this._frameTan, car.speed * 0.4 * dt);
      this.alignCarToTrackSurface(car, comp, this.carYaws[0], dt);
      if (Math.abs(car.speed) > 42) {
        this.particles.emitFloorSparks(
          comp.root.position,
          this.getCarForward(comp),
          Math.abs(car.speed) / Math.max(1, car.maxSpeed)
        );
      }
      soundManager.setDriftSound(false);
      this.syncMeshToState(car, comp);
      return;
    }

    const effWeather = this.weatherOverride || this.track.theme.weather;
    const isRain = effWeather === 'rain';
    const isFog = effWeather === 'fog';
    const compChar = this.getCompoundCharacteristics(car.tireCompound, effWeather);

    car.isDrifting = false;
    let driftAudioIntensity = 0;

    if (isRain && Math.abs(car.speed) > 13 && Math.random() < 0.78) {
      const heavyRain =
        car.onWaterPuddle ||
        this.track.theme.id === 'donington' ||
        Math.abs(car.speed) > car.maxSpeed * 0.72;
      this.particles.emitRainSpray(comp.root.position, this.getCarForward(comp), heavyRain);
    }

    if (
      (car.chassisHealth < 52 ||
        car.frontWingHealth < 38 ||
        car.rearWingHealth < 38 ||
        car.suspensionHealth < 40) &&
      Math.random() < 0.55
    ) {
      this.particles.emitDamageSmoke(comp.root.position);
    }

    const inSlipstream = this.checkSlipstream(0);
    car.slipstreamActive = inSlipstream;

    const aeroPenalty =
      0.88 + 0.06 * (car.frontWingHealth / 100) + 0.06 * (car.rearWingHealth / 100);
    let maxAllowedSpeed =
      car.maxSpeed *
      compChar.paceMult *
      aeroPenalty *
      (inSlipstream ? PHYSICS_TUNING.maxSpeed.slipstreamSpeedMult : 1.0);

    // Track surface detection: rubbered racing line vs dusty outer asphalt vs curbs vs grass/gravel vs puddles
    const latOffset = this._tmpVecA
      .subVectors(comp.root.position, this._framePt)
      .dot(this._frameRight);
    const halfW = this.track.roadWidth * 0.5;
    const pitMetrics = this.getPitMetrics(car.currentSplineT);
    const inPitAsphalt =
      pitMetrics.inPitZone &&
      latOffset <= -(halfW - 0.5) &&
      latOffset >= pitMetrics.outerBarrierLat - 0.25 &&
      (!pitMetrics.inDividerZone || latOffset < pitMetrics.dividerLat);
    const onCurb =
      !inPitAsphalt && Math.abs(latOffset) > halfW - 0.3 && Math.abs(latOffset) <= halfW + 1.5;
    const offRoad = !inPitAsphalt && Math.abs(latOffset) > halfW + 0.25;
    const themeId = this.track.theme.id;
    const isStreetApron = themeId === 'monaco' || themeId === 'marina_bay';
    const isSandApron = themeId === 'yas_marina';
    const isGrassSurface = offRoad && !onCurb && !isStreetApron && !isSandApron;
    const pitConfig = this.getPitConfig();
    const inPitSpeedZone =
      inPitAsphalt &&
      car.currentSplineT >= pitConfig.dividerStart &&
      car.currentSplineT <= pitConfig.dividerEnd;
    if (inPitSpeedZone) {
      maxAllowedSpeed = Math.min(maxAllowedSpeed, PhysicsEngine.PIT_SPEED_LIMIT);
      if (car.speed > PhysicsEngine.PIT_SPEED_LIMIT + 0.5) {
        car.speed = THREE.MathUtils.damp(car.speed, PhysicsEngine.PIT_SPEED_LIMIT, 6.5, dt);
        if (this.pitLimiterWarnCooldown <= 0) {
          this.pitLimiterWarnCooldown = 6;
          this.onRaceEvent?.('pit', 'LIMITADOR DOS BOXES ATIVO (80 KM/H)');
        }
      }
    }
    if (onCurb && Math.abs(car.speed) > 9) {
      soundManager.playCurbRumble();
    }
    if (offRoad && !onCurb) {
      maxAllowedSpeed *= isGrassSurface ? 0.54 : 0.66;
      if (Math.abs(car.speed) > 7 && Math.random() < 0.78) {
        const dustTint = isSandApron
          ? '#d4ae72'
          : isStreetApron
          ? '#64748b'
          : '#4d7c0f';
        this.particles.emitOffroadDust(
          comp.root.position,
          this.getCarForward(comp),
          dustTint,
          isGrassSurface
        );
      }
    }

    let inPuddle = false;
    if (isRain && this.track.waterPuddles?.length) {
      for (let p = 0; p < this.track.waterPuddles.length; p++) {
        const pud = this.track.waterPuddles[p];
        let dtP = Math.abs(car.currentSplineT - pud.t);
        if (dtP > 0.5) dtP = 1 - dtP;
        const arcDist = dtP * this.track.trackLength;
        const latDist = Math.abs(latOffset - pud.lateral);
        if (arcDist < pud.radius && latDist < pud.radius) {
          inPuddle = true;
          break;
        }
      }
    }
    car.onWaterPuddle = inPuddle;
    this.puddleNarrateCooldown = Math.max(0, this.puddleNarrateCooldown - dt);
    if (inPuddle && Math.abs(car.speed) > 11) {
      if (Math.random() < 0.75) {
        this.particles.emitWaterSplash(comp.root.position, 4);
        this.particles.emitRainSpray(comp.root.position, this.getCarForward(comp), true);
      }
      soundManager.playWaterSplash(Math.min(1.1, Math.abs(car.speed) / 34));
      maxAllowedSpeed *= car.tireCompound === 'wet' ? 0.96 : car.tireCompound === 'inter' ? 0.9 : 0.78;
      if (Math.abs(car.speed) > 21 && this.puddleNarrateCooldown <= 0) {
        this.puddleNarrateCooldown = 18;
        this.onRaceEvent?.('weather', '💧 Muita água na pista! Aquaplanagem na poça!');
      }
    }

    const isLockedSixth = !!this.eraProfile.gearPenalty;
    car.gear = this.computeGear(car.speed, car.maxSpeed, isLockedSixth);
    if (car.gear !== this.prevPlayerGear) {
      if (Math.abs(car.speed) > 6) {
        const isUpshift = car.gear > this.prevPlayerGear;
        soundManager.playGearShift(isUpshift);
        if (!isUpshift && car.speed > 20) {
          this.particles.emitBackfireFlash(comp.root.position, this.getCarForward(comp));
        }
      }
      this.prevPlayerGear = car.gear;
    }
    car.rpm = this.computeRPM(car.speed, car.maxSpeed, car.gear);
    car.fuelLevel = Math.max(
      5,
      car.fuelLevel - dt * (Math.abs(car.speed) > 11 ? 0.55 : 0.08) * this.fuelBurnMultiplier
    );

    const lowEndRatio = Math.min(1, Math.abs(car.speed) / Math.max(1, car.maxSpeed * 0.55));
    const sixthPenaltyMult = isLockedSixth ? 0.52 + 0.48 * lowEndRatio : 1.0;

    if (this.eraProfile.turboLag && input.forward) {
      this.turboBoostBuild = THREE.MathUtils.lerp(this.turboBoostBuild, 1.0, dt * 2.4);
    } else if (this.eraProfile.turboLag) {
      this.turboBoostBuild = THREE.MathUtils.lerp(this.turboBoostBuild, 0.25, dt * 4.5);
    } else {
      this.turboBoostBuild = 1.0;
    }
    const turboSpoolMult = this.eraProfile.turboLag ? 0.72 + 0.34 * this.turboBoostBuild : 1.0;

    // === REALISTIC PROGRESSIVE LONGITUDINAL PHYSICS: SMOOTH LAUNCH + QUADRATIC AERO EQUILIBRIUM ===
    const speedMag = Math.abs(car.speed);
    const speedRatioLaunch = THREE.MathUtils.clamp(speedMag / Math.max(1, car.maxSpeed * 0.32), 0, 1);
    const progressiveLaunchMult = THREE.MathUtils.lerp(
      PHYSICS_TUNING.acceleration.lowSpeedLaunchFraction,
      1.0,
      speedRatioLaunch * speedRatioLaunch * (3 - 2 * speedRatioLaunch)
    );
    const fuelWeightBonus = 1.0 + Math.max(0, 100 - car.fuelLevel) * 0.0008;
    const launchBoost =
      car.speed < PHYSICS_TUNING.acceleration.launchBonusMaxSpeed ? this.launchPaceBonus : 1.0;
    const massAccelFactor = (72 / Math.max(55, stats.weight)) * fuelWeightBonus;
    const gearTorqueShape = 1.2 - (car.gear - 1) * 0.072;
    const damageSeverity =
      car.chassisHealth < 80 ? THREE.MathUtils.clamp((80 - car.chassisHealth) / 60, 0, 1) : 0;
    const damagePowerMult = 1.0 - damageSeverity * 0.18;
    const baseAccelForce = PHYSICS_TUNING.acceleration.baseForce;
    const accelPower =
      (stats.acceleration / 100) *
      baseAccelForce *
      compChar.paceMult *
      gearTorqueShape *
      progressiveLaunchMult *
      sixthPenaltyMult *
      massAccelFactor *
      turboSpoolMult *
      damagePowerMult *
      launchBoost *
      (inSlipstream ? 1.055 : 1.0);

    // Progressive Braking Assist evaluation
    const assistBrakeDemand = this.computeBrakingAssistDemand(car);
    car.brakingAssistActive = assistBrakeDemand > 0.06 && !input.backward;

    // Physical aerodynamic drag coefficient tuned so topGearForce = drag at car.maxSpeed seamlessly
    const topGearForce =
      (stats.acceleration / 100) *
      baseAccelForce *
      (1.2 - 5 * 0.072) *
      massAccelFactor *
      damagePowerMult;
    const slipDragMult = inSlipstream ? PHYSICS_TUNING.drag.slipstreamDragMult : 1.0;
    const damageDragMult =
      1.0 +
      (1.0 - car.frontWingHealth / 100) * 0.14 +
      (1.0 - car.rearWingHealth / 100) * 0.14;
    const effectiveCdA =
      (topGearForce / Math.max(80, car.maxSpeed * car.maxSpeed)) *
      slipDragMult *
      damageDragMult;

    const aeroDrag = effectiveCdA * speedMag * speedMag;
    const rollingRes =
      offRoad && !onCurb
        ? isGrassSurface
          ? PHYSICS_TUNING.drag.offRoadGrassRollingResistance
          : PHYSICS_TUNING.drag.offRoadGravelRollingResistance
        : isRain
        ? PHYSICS_TUNING.drag.rainRollingResistance
        : PHYSICS_TUNING.drag.asphaltRollingResistance;
    const engineBrake =
      !input.forward && !input.backward
        ? PHYSICS_TUNING.drag.engineBrakeBase + car.gear * PHYSICS_TUNING.drag.engineBrakePerGear
        : 0;

    // Unified Tire, Surface, Weather & Dynamic Track Grip evaluated BEFORE longitudinal braking
    const tempGrip = computeTireTempGripMultiplier(car.tireTemp);
    const frontWearAvg = (car.wheels.flWear + car.wheels.frWear) * 0.5;
    const rearWearAvg = (car.wheels.rlWear + car.wheels.rrWear) * 0.5;
    const overallCliff = car.tireWear < 28 ? (28 - car.tireWear) * 0.0035 : 0;
    const frontCliff = frontWearAvg < 28 ? (28 - frontWearAvg) * 0.0038 : 0;
    const wearGrip = Math.max(0.56, 0.68 + 0.32 * (car.tireWear / 100) - overallCliff);
    const frontWearFactor = Math.max(0.56, 0.7 + 0.3 * (frontWearAvg / 100) - frontCliff);
    const frontWingGrip = 0.78 + 0.22 * (car.frontWingHealth / 100);
    const rearWingGrip = 0.76 + 0.24 * (car.rearWingHealth / 100);
    const suspGripMult = 0.84 + 0.16 * (car.suspensionHealth / 100);
    const baseTrackGrip = isRain
      ? Math.min(0.76, this.track.theme.gripMultiplier)
      : isFog
      ? Math.min(0.88, this.track.theme.gripMultiplier)
      : this.track.theme.gripMultiplier;

    const absSpeed = Math.abs(car.speed);
    const speedNorm = THREE.MathUtils.clamp(absSpeed / Math.max(1, car.maxSpeed), 0, 1.1);
    const aeroDownforce =
      1.0 +
      PHYSICS_TUNING.downforce.aeroGripGain *
        (speedNorm * speedNorm) *
        (0.70 + 0.15 * (car.frontWingHealth / 100) + 0.15 * (car.rearWingHealth / 100));
    const wetSkillBonus = isRain && this.driverAttributes
      ? 1 + Math.max(0, (this.driverAttributes.wetSkill - 45) / 400)
      : 1;
    const cornerPrecisionBonus = this.driverAttributes
      ? 1 + Math.max(0, (this.driverAttributes.corneringPrecision - 45) / 600)
      : 1;
    const puddleGripMult = inPuddle
      ? car.tireCompound === 'wet'
        ? 0.92
        : car.tireCompound === 'inter'
        ? 0.8
        : 0.54
      : 1.0;

    const surfaceDyn = sampleTrackSurfaceDynamic(
      this.track,
      car.currentSplineT,
      latOffset,
      halfW
    );

    // Surface reaction: rubbered racing line > clean asphalt > dusty outer asphalt / curbs > gravel > grass
    let surfaceGripMult: number = PHYSICS_TUNING.steering.gripAsphalt;
    if (offRoad && !onCurb) {
      surfaceGripMult = isGrassSurface
        ? PHYSICS_TUNING.steering.gripGrass
        : isSandApron
        ? PHYSICS_TUNING.steering.gripGravel
        : 0.7;
    } else if (onCurb) {
      surfaceGripMult = PHYSICS_TUNING.steering.gripAsphalt * PHYSICS_TUNING.steering.gripCurb;
    } else if (!inPitAsphalt) {
      const rubberZoneHalf = Math.max(1.0, halfW * 0.48);
      const absLat = Math.abs(latOffset);
      if (absLat <= rubberZoneHalf) {
        const rubberStrength = 1 - absLat / rubberZoneHalf;
        surfaceGripMult =
          PHYSICS_TUNING.steering.gripAsphalt *
          (1.0 + PHYSICS_TUNING.steering.rubberedLineGripBonus * rubberStrength);
      } else if (absLat > halfW * 0.72) {
        surfaceGripMult = PHYSICS_TUNING.steering.gripAsphalt * 0.955;
      }
      surfaceGripMult *= surfaceDyn.gripFactor;
    }

    const totalTireGrip =
      baseTrackGrip *
      compChar.gripMult *
      tempGrip *
      wearGrip *
      suspGripMult *
      aeroDownforce *
      wetSkillBonus *
      cornerPrecisionBonus *
      puddleGripMult *
      surfaceGripMult;

    // Dynamic Longitudinal Weight Transfer (braking shifts load forward; throttle shifts load rearward)
    const filteredLongAccel = this.longAccels[0] ?? 0;
    const longTransfer = THREE.MathUtils.clamp(filteredLongAccel * 0.0085, -0.22, 0.24);
    const frontLoadMult = 1.0 - longTransfer;
    const rearLoadMult = 1.0 + longTransfer;

    // === REALISTIC BRAKING: ANALOG PRESSURE, THERMAL ROTORS, SMART ABS & LOCKUP FRICTION ===
    car.isBraking = false;
    let targetBrakeIntensity = 0;
    const manualBrakeAxis =
      input.backward && typeof input.brakeAxis === 'number' && Number.isFinite(input.brakeAxis)
        ? THREE.MathUtils.clamp(input.brakeAxis, 0.05, 1.0)
        : input.backward
        ? 1.0
        : 0;

    if (input.backward) {
      if (car.speed > 1.5) {
        car.isBraking = true;
        targetBrakeIntensity = manualBrakeAxis;
      } else {
        car.speed -= accelPower * PHYSICS_TUNING.acceleration.reverseForceMult * dt;
        if (car.speed < -11) car.speed = -11;
      }
    } else if (assistBrakeDemand > 0.06) {
      car.isBraking = true;
      targetBrakeIntensity = assistBrakeDemand;
    }

    car.brakeIntensity = THREE.MathUtils.lerp(
      car.brakeIntensity,
      targetBrakeIntensity,
      Math.min(1, dt * (targetBrakeIntensity > car.brakeIntensity ? 13 : 16))
    );

    // Brake Rotor Thermal Dynamics (cold warmup < 240°C, optimal 280..820°C, thermal fade > 850°C)
    const ambientBrakeTemp = isRain ? 45 : 75;
    const curBrakeTemp = car.brakeTemp ?? 150;
    const brakeHeatInput =
      car.isBraking && car.speed > 1.5
        ? car.brakeIntensity * (0.45 + 0.85 * speedNorm) * 430 * dt
        : 0;
    const brakeCooling =
      (16 + speedMag * 2.35) *
      (isRain ? 1.55 : 1.0) *
      Math.max(0, (curBrakeTemp - ambientBrakeTemp) / 720) *
      dt;
    car.brakeTemp = THREE.MathUtils.clamp(
      curBrakeTemp + brakeHeatInput - brakeCooling,
      ambientBrakeTemp,
      1180
    );

    const brakeTempBite =
      car.brakeTemp < 240
        ? THREE.MathUtils.lerp(0.86, 0.99, THREE.MathUtils.clamp((car.brakeTemp - 60) / 180, 0, 1))
        : car.brakeTemp <= 840
        ? 1.03
        : Math.max(0.68, 1.03 - ((car.brakeTemp - 840) / 340) * 0.35);
    car.brakeFade = THREE.MathUtils.clamp((car.brakeTemp - 850) / 310, 0, 1);

    // Combined-slip traction circle margin: hard braking or wheelspin consumes tire lateral capacity
    const longDemandRatio = THREE.MathUtils.clamp(
      car.isBraking
        ? car.brakeIntensity * 0.78
        : input.forward
        ? (1.0 - speedNorm * 0.55) * 0.52
        : 0,
      0,
      0.86
    );
    const combinedSlipFactor = Math.sqrt(Math.max(0.38, 1.0 - longDemandRatio * longDemandRatio * 0.42));

    // Wheel Lockup vs Smart ABS Evaluation (surface grip, aero drop, bump unload & steering overlap)
    const realismLockupFactor =
      this.settings.realismLevel === 'simulator' ? 1.18 : this.settings.realismLevel === 'arcade' ? 0.52 : 0.88;
    const brakingSkillMult = this.driverAttributes
      ? 1 + Math.max(0, (this.driverAttributes.brakingControl - 45) / 280)
      : 1;
    const bumpUnloadPenalty = 1.0 - Math.min(0.24, Math.abs(surfaceDyn.bumpImpulse) * 0.16);
    const lockupThreshold =
      totalTireGrip * frontLoadMult * frontWearFactor * brakingSkillMult * bumpUnloadPenalty * 1.06;
    const steerExtraStress =
      Math.abs(car.steerAngle) > 0.06
        ? 1.12 + Math.min(0.24, Math.abs(car.steerAngle) * 0.45)
        : 0.96;
    const brakeStress =
      car.brakeIntensity *
      brakeTempBite *
      (1.18 - speedNorm * 0.34) *
      realismLockupFactor *
      steerExtraStress;

    const smartAbsEnabled =
      !(this.eraProfile.noDriverAids && this.settings.realismLevel === 'simulator') &&
      (this.settings.realismLevel === 'arcade' ||
        !!this.settings.brakingAssist ||
        this.settings.racingLineMode === 'braking_assist');

    let absMod = 1.0;
    if (input.backward && car.isBraking && car.speed > 14 && brakeStress > lockupThreshold) {
      if (smartAbsEnabled) {
        car.absActive = true;
        car.wheelLockup = 0.08;
        absMod = 0.89 + 0.11 * Math.sin(car.totalTime * 48);
        soundManager.playAbsPulse(car.brakeIntensity);
      } else {
        car.absActive = false;
        car.wheelLockup = THREE.MathUtils.clamp((brakeStress - lockupThreshold) / 0.44, 0.24, 1);
      }
    } else {
      car.absActive = false;
      car.wheelLockup = 0;
    }

    if (input.forward && !car.isBraking) {
      if (car.speed < 0) {
        car.speed += 32.0 * dt;
        car.isBraking = true;
      } else {
        const surfaceDrag = offRoad && !onCurb ? rollingRes + aeroDrag * 0.45 : rollingRes * 0.5;
        const netAccel = accelPower - aeroDrag - surfaceDrag;
        car.speed += netAccel * dt;
        if (car.speed > maxAllowedSpeed * 1.015) {
          car.speed = THREE.MathUtils.damp(car.speed, maxAllowedSpeed, 4.5, dt);
        }
      }
    } else if (car.isBraking && car.speed > 0) {
      // Braking deceleration governed by true surface/weather/tire grip, aero downforce, rotor temp & sliding lockup friction
      const downforceBrakeBoost =
        1.0 +
        PHYSICS_TUNING.brakeForce.downforceBrakeBoost *
          Math.pow(Math.min(1.1, speedNorm), 2) *
          (0.75 + 0.25 * (car.frontWingHealth / 100));
      const surfaceBrakeGrip = THREE.MathUtils.clamp(
        baseTrackGrip *
          compChar.gripMult *
          tempGrip *
          frontWearFactor *
          puddleGripMult *
          surfaceGripMult *
          wetSkillBonus,
        0.34,
        1.24
      );
      const lockupBrakeEff = 1.0 - car.wheelLockup * 0.26;
      const brakeGripMult =
        surfaceBrakeGrip * downforceBrakeBoost * brakeTempBite * absMod * lockupBrakeEff;
      const maxBrakeDecel =
        (this.settings.realismLevel === 'arcade'
          ? PHYSICS_TUNING.brakeForce.arcadeMaxDecel
          : PHYSICS_TUNING.brakeForce.simMaxDecel) * brakeGripMult;
      const totalDecel = car.brakeIntensity * maxBrakeDecel + aeroDrag + rollingRes;
      car.speed = Math.max(0, car.speed - totalDecel * dt);
    } else if (!input.backward) {
      // Natural Coasting with unified quadratic aero drag + tire rolling friction + gear engine brake
      if (car.speed > 0.05) {
        const coastDecel = rollingRes + aeroDrag + engineBrake;
        car.speed = Math.max(0, car.speed - coastDecel * dt);
      } else if (car.speed < -0.05) {
        car.speed = Math.min(0, car.speed + (rollingRes + 2.4) * dt);
      } else {
        car.speed = 0;
      }
    }

    if (car.wheelLockup > 0.22) {
      driftAudioIntensity = Math.max(driftAudioIntensity, 0.38 + car.wheelLockup * 0.48);
      soundManager.playBrakeSqueal(car.wheelLockup, car.brakeTemp);
      if (Math.random() < 0.85) {
        this.emitWheelHubFX(
          comp,
          this.getCarForward(comp),
          true,
          false,
          0.95 + car.wheelLockup * 0.9
        );
      }
      if (!isRain && Math.random() < 0.85) {
        this.particles.emitSkidMark(comp.root.position, this.carYaws[0], Math.max(0.9, absSpeed * dt * 1.4), 0.48);
      }
      car.wheels.flWear = Math.max(5, car.wheels.flWear - (2.0 + car.wheelLockup * 1.6) * dt);
      car.wheels.frWear = Math.max(5, car.wheels.frWear - (2.0 + car.wheelLockup * 1.6) * dt);
    }

    if (car.isBraking && car.brakeIntensity > 0.56 && absSpeed > 18) {
      const fwdBrake = this.getCarForward(comp);
      if (Math.random() < 0.75) {
        this.emitWheelHubFX(comp, fwdBrake, false, true, car.brakeIntensity * 1.25);
      }
      if (!isRain && car.brakeIntensity > 0.78 && Math.random() < 0.52) {
        this.emitWheelHubFX(comp, fwdBrake, true, false, car.brakeIntensity * 1.05);
      }
    }

    // === 2. PROGRESSIVE SPEED-SENSITIVE STEERING + SMOOTH INPUT & DAMPED RACK ===
    const sens = THREE.MathUtils.clamp(
      this.settings.steeringSensitivity * PHYSICS_TUNING.steering.steerSensitivity,
      0.45,
      1.55
    );
    const resp = THREE.MathUtils.clamp(this.settings.steeringResponse ?? 1.0, 0.55, 1.45);
    const steerSmooth = THREE.MathUtils.clamp(PHYSICS_TUNING.steering.steerSmoothing, 0.4, 2.0);
    const speedSteerCurve = Math.pow(Math.min(1, speedNorm), 0.82);
    const handlingFactor =
      (0.90 + 0.20 * (stats.handling / 100)) * stats.cornerStability * suspGripMult;

    const highSpeedReduction = THREE.MathUtils.clamp(
      PHYSICS_TUNING.steering.highSpeedSteerReduction,
      0.35,
      0.93
    );
    const lowSpeedMaxSteer = 1.08 * (0.82 + 0.18 * sens);
    const highSpeedMaxSteer = lowSpeedMaxSteer * (1.0 - highSpeedReduction) * (0.88 + 0.12 * sens);
    const speedLimitedMaxSteer =
      THREE.MathUtils.lerp(lowSpeedMaxSteer, highSpeedMaxSteer, speedSteerCurve) *
      handlingFactor *
      (car.isDrifting ? 1.2 : 1.0);

    const steerRatioRemaining = THREE.MathUtils.clamp(
      speedLimitedMaxSteer / (lowSpeedMaxSteer * handlingFactor),
      0.14,
      1.0
    );

    const steeringAllowed =
      car.steeringUnlocked !== false &&
      (car.pitPhase === 'none' || car.pitPhase === 'requested');
    const discreteAxis = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    const rawAxis = steeringAllowed
      ? typeof input.steerAxis === 'number' && Number.isFinite(input.steerAxis)
        ? THREE.MathUtils.clamp(input.steerAxis, -1, 1)
        : discreteAxis
      : 0;
    const isSteeringActive = Math.abs(rawAxis) > 0.02;

    if (!steeringAllowed) {
      this.playerSteerInput = 0;
      this.steerVelocities[0] = 0;
      car.steerAngle = 0;
    } else if (isSteeringActive) {
      const rampRate =
        (THREE.MathUtils.lerp(7.4, 4.3, speedSteerCurve) * resp * (0.9 + 0.1 * sens)) /
        steerSmooth;
      this.playerSteerInput = THREE.MathUtils.damp(this.playerSteerInput, rawAxis, rampRate, dt);
    } else {
      const returnRate =
        (THREE.MathUtils.lerp(9.8, 12.6, speedSteerCurve) * (0.78 + 0.22 * resp)) /
        steerSmooth;
      this.playerSteerInput = THREE.MathUtils.damp(this.playerSteerInput, 0, returnRate, dt);
      if (Math.abs(this.playerSteerInput) < 0.004) this.playerSteerInput = 0;
    }

    const absInput = Math.abs(this.playerSteerInput);
    const nonLinearGamma = THREE.MathUtils.lerp(1.0, 1.65, speedSteerCurve);
    const nonLinearInput =
      Math.sign(this.playerSteerInput) *
      (0.30 * absInput + 0.70 * Math.pow(absInput, nonLinearGamma));
    const targetSteer = nonLinearInput * speedLimitedMaxSteer;

    // Sub-stepped weighted steering rack torque for snap-free mechanical feel on keyboard and controller
    const speedTorqueScale = 1.0 + speedNorm * 1.45;
    const driverEffortGain =
      (THREE.MathUtils.lerp(38.0, 26.0, speedSteerCurve) * (0.65 + 0.35 * resp)) /
      Math.sqrt(steerSmooth);
    const rackSteps = Math.max(1, Math.ceil(dt / 0.01));
    const rackDt = dt / rackSteps;
    for (let rs = 0; rs < rackSteps; rs++) {
      const selfAligningTorque = -car.steerAngle * (16.5 * speedTorqueScale);
      const columnDamping = -this.steerVelocities[0] * (10.6 + speedNorm * 6.8) * Math.sqrt(steerSmooth);
      const driverAppliedTorque = isSteeringActive
        ? (targetSteer - car.steerAngle) * driverEffortGain +
          targetSteer * (16.5 * speedTorqueScale) * 0.95
        : -car.steerAngle * (17.5 * speedTorqueScale);

      const rackAcceleration = driverAppliedTorque + selfAligningTorque + columnDamping;
      this.steerVelocities[0] += rackAcceleration * rackDt;
      car.steerAngle = THREE.MathUtils.clamp(
        car.steerAngle + this.steerVelocities[0] * rackDt,
        -speedLimitedMaxSteer * 1.02,
        speedLimitedMaxSteer * 1.02
      );
    }

    if (!Number.isFinite(car.steerAngle) || !Number.isFinite(this.steerVelocities[0])) {
      car.steerAngle = 0;
      this.steerVelocities[0] = 0;
    }
    if (!isSteeringActive && Math.abs(car.steerAngle) < 0.004 && Math.abs(this.steerVelocities[0]) < 0.02) {
      car.steerAngle = 0;
      this.steerVelocities[0] = 0;
    }

    // Front axle saturation (gentle predictable Understeer in fast corners)
    const speedAuthority = Math.min(1.0, Math.abs(car.speed) / 8.0);
    const turnSign = car.speed >= 0 ? 1 : -1;
    const lockupSteerPenalty = car.wheelLockup > 0.2 ? 1.0 - car.wheelLockup * 0.48 : 1.0;
    const trailBrakeTurnBonus =
      car.isBraking && car.wheelLockup <= 0.2 && car.brakeIntensity > 0.14 && car.brakeIntensity < 0.78
        ? 1.0 + Math.sin(((car.brakeIntensity - 0.14) / 0.64) * Math.PI) * 0.075
        : 1.0;
    const wheelSteerEff =
      car.steerAngle * (car.isDrifting ? 1.15 : 1.0) * lockupSteerPenalty * trailBrakeTurnBonus;
    const requestedLatAccel = Math.abs(wheelSteerEff) * Math.abs(car.speed) * 1.48;
    const frontMaxLatCapacity =
      PHYSICS_TUNING.downforce.baseFrontCapacity *
      totalTireGrip *
      frontLoadMult *
      combinedSlipFactor *
      frontWingGrip *
      frontWearFactor *
      (this.eraProfile.noDriverAids && this.settings.realismLevel === 'simulator' ? 0.93 : 1.0);

    const understeer = THREE.MathUtils.clamp(
      (requestedLatAccel - frontMaxLatCapacity * 0.72) / Math.max(6, frontMaxLatCapacity * 0.56) +
        (car.wheelLockup > 0.25 ? car.wheelLockup * 0.35 : 0),
      0,
      1
    );

    const effectiveTurnFactor = (1.0 - understeer * 0.42) * (0.88 + 0.12 * (frontWearAvg / 100));
    const lowSpeedAgilityGain = THREE.MathUtils.lerp(2.42, 2.02, speedSteerCurve);
    const desiredYawRate =
      Math.abs(car.speed) > 0.4
        ? wheelSteerEff *
          speedAuthority *
          turnSign *
          lowSpeedAgilityGain *
          effectiveTurnFactor *
          (0.76 + 0.24 * Math.min(1.25, totalTireGrip))
        : 0;

    const yawRateResponse = THREE.MathUtils.lerp(12.2, 8.2, speedSteerCurve) * (0.78 + 0.22 * resp);
    this.carYawRates[0] = THREE.MathUtils.damp(
      this.carYawRates[0],
      desiredYawRate,
      yawRateResponse,
      dt
    );

    const dYaw = this.carYawRates[0] * dt;
    this.carYaws[0] += dYaw;

    // Damaged chassis or suspension (<80%) or uneven front tire wear induces subtle directional alignment pull proportional to speed
    const frontWearAsym = car.wheels.flWear - car.wheels.frWear;
    const mechAlignDamage = Math.min(car.chassisHealth, car.suspensionHealth);
    if ((mechAlignDamage < 80 || Math.abs(frontWearAsym) > 14) && Math.abs(car.speed) > 9) {
      const pullFactor =
        mechAlignDamage < 80 ? THREE.MathUtils.clamp((80 - mechAlignDamage) / 80, 0, 1) : 0;
      const asymPull =
        Math.abs(frontWearAsym) > 14 ? THREE.MathUtils.clamp(-frontWearAsym / 90, -0.35, 0.35) : 0;
      this.carYaws[0] +=
        (pullFactor * 0.115 + asymPull * 0.045) *
        (Math.abs(car.speed) / Math.max(1, car.maxSpeed)) *
        dt;
    }

    // Optional Beginner Steering Assist (controllable On/Off via steeringAssistEnabled + slider)
    const rawAssistPref =
      this.settings.steeringAssistEnabled === false ? 0 : this.settings.steeringAssist;
    const assistLevel =
      this.settings.steeringAssistEnabled === false
        ? 0
        : this.settings.realismLevel === 'simulator'
        ? rawAssistPref * 0.25
        : this.settings.realismLevel === 'arcade'
        ? Math.max(0.35, rawAssistPref)
        : rawAssistPref * 0.72;

    const suppressEdgeAssistForPit =
      inPitAsphalt ||
      (pitMetrics.inEntryOpening && latOffset < 0 && (input.left || car.pitPhase === 'requested'));

    if (
      !suppressEdgeAssistForPit &&
      !(offRoad && !onCurb) &&
      assistLevel > 0.04 &&
      Math.abs(car.speed) > 11
    ) {
      const trackYaw = Math.atan2(this._frameTan.x, this._frameTan.z);
      const yawDiff = Math.atan2(
        Math.sin(trackYaw - this.carYaws[0]),
        Math.cos(trackYaw - this.carYaws[0])
      );
      if (Math.abs(latOffset) > halfW * 0.82) {
        this.carYaws[0] += yawDiff * assistLevel * 1.55 * dt;
      } else if (!isSteeringActive && Math.abs(yawDiff) > 0.04) {
        // Subtle beginner lane-centering stability when coasting straight or exiting corners
        this.carYaws[0] += yawDiff * assistLevel * 0.45 * dt;
      }
    }

    const horizFwd = this._tmpVecA.set(Math.sin(this.carYaws[0]), 0, Math.cos(this.carYaws[0]));
    const projFwd = this._tmpVecB
      .copy(horizFwd)
      .addScaledVector(this._frameNorm, -horizFwd.dot(this._frameNorm));
    if (projFwd.lengthSq() < 0.0001) projFwd.copy(this._frameTan);
    else projFwd.normalize();
    const projLeft = this._tmpVecC.crossVectors(this._frameNorm, projFwd);
    if (projLeft.lengthSq() < 1e-6) projLeft.set(1, 0, 0);
    else projLeft.normalize();

    car.speed -= projFwd.y * 12.5 * dt;

    const centrifugalAccel = -this.carYawRates[0] * car.speed * 0.48;
    const bankingAssist = -26.0 * projLeft.y;
    const netLatAccel = centrifugalAccel + bankingAssist;

    let latVel = this.carLateralVels[0] - car.speed * dYaw * 0.25 + netLatAccel * dt;

    // Rear tire saturation (Oversteer) + Traction Control modulation (calibrated to avoid spinning easily)
    const rearCliff = rearWearAvg < 28 ? (28 - rearWearAvg) * 0.0042 : 0;
    const rearGripFactor = Math.max(0.56, 0.68 + 0.32 * (rearWearAvg / 100) - rearCliff);
    const effectiveTC =
      this.settings.tractionControl &&
      !(this.eraProfile.noDriverAids && this.settings.realismLevel === 'simulator');
    const rawSlipTrigger =
      this.eraProfile.turboLag ||
      this.eraProfile.noDriverAids ||
      (isRain && car.tireCompound !== 'wet' && car.tireCompound !== 'inter');
    const throttlePowerSlip = input.forward
      ? effectiveTC
        ? rawSlipTrigger
          ? 0.94
          : 0.82
        : rawSlipTrigger
        ? 1.22
        : 1.08
      : 1.0;

    const realismOversteerScale =
      this.settings.realismLevel === 'arcade'
        ? 1.32
        : this.settings.realismLevel === 'simulator'
        ? 0.94
        : 1.08;

    const trailBrakeRearUnload =
      car.isBraking && car.brakeIntensity > 0.42 && Math.abs(car.steerAngle) > 0.1
        ? Math.max(0.84, 1.0 - (car.brakeIntensity - 0.42) * 0.24)
        : 1.0;

    const rearMaxLatCapacity =
      PHYSICS_TUNING.downforce.baseRearCapacity *
      totalTireGrip *
      rearLoadMult *
      combinedSlipFactor *
      rearGripFactor *
      rearWingGrip *
      realismOversteerScale *
      trailBrakeRearUnload *
      (car.isDrifting ? 0.62 : 1.0);

    const rearDemand =
      (Math.abs(latVel) * 2.15 + Math.abs(this.carYawRates[0]) * Math.abs(car.speed) * 0.24) *
      throttlePowerSlip;
    const oversteer = THREE.MathUtils.clamp(
      (rearDemand - rearMaxLatCapacity * 0.84) / Math.max(6, rearMaxLatCapacity * 0.56),
      0,
      1
    );

    // Traction Control smooths corner-exit wheelspin under heavy throttle
    if (effectiveTC && input.forward && oversteer > 0.28 && Math.abs(car.steerAngle) > 0.08) {
      car.speed = THREE.MathUtils.damp(car.speed, car.speed * 0.988, 6.0, dt);
    }

    const grassSlideMult = offRoad && !onCurb ? (isGrassSurface ? 0.56 : 0.78) : 1.0;
    const latGripDamping =
      (car.isDrifting ? 4.2 : 12.4) *
      Math.min(1.38, totalTireGrip) *
      grassSlideMult *
      (1.0 - oversteer * 0.42) *
      (0.82 + 0.18 * (stats.handling / 100));

    latVel = THREE.MathUtils.damp(latVel, 0, latGripDamping, dt);
    latVel = THREE.MathUtils.clamp(latVel, -18, 18);

    if (oversteer > 0.22 && Math.abs(car.speed) > 16) {
      const slipDir = Math.sign(-latVel || car.steerAngle || 1);
      const counterSteerAlign =
        Math.sign(car.steerAngle) !== slipDir ? Math.min(0.85, Math.abs(car.steerAngle) * 1.4) : 0;
      const netKick = Math.max(0, oversteer - counterSteerAlign * 0.8 - assistLevel * 0.4);
      this.carYaws[0] += slipDir * netKick * 0.74 * dt;
      if (Math.random() < 0.82) {
        this.particles.emitDriftSmoke(
          comp.root.position,
          projFwd,
          false,
          Math.min(2.0, 0.85 + oversteer * 1.15)
        );
      }
      if (!isRain && oversteer > 0.36 && Math.random() < 0.8) {
        this.particles.emitSkidMark(comp.root.position, this.carYaws[0], Math.max(0.95, absSpeed * dt * 1.35), 0.46);
      }
      driftAudioIntensity = Math.max(driftAudioIntensity, Math.min(1, 0.3 + oversteer * 0.65));
    } else if (car.isDrifting && !isRain && Math.abs(car.speed) > 14 && Math.random() < 0.75) {
      driftAudioIntensity = Math.max(driftAudioIntensity, 0.45);
      this.particles.emitSkidMark(comp.root.position, this.carYaws[0], Math.max(0.9, absSpeed * dt * 1.3), 0.42);
    }

    if (understeer > 0.35 && Math.abs(car.speed) > 18 && Math.random() < 0.55) {
      this.particles.emitDriftSmoke(comp.root.position, projFwd, false, 0.75 + understeer * 0.65);
    }

    // Smooth real slip angle telemetry for HUD & replays
    const slipAngle = Math.abs(Math.atan2(latVel, Math.max(4, absSpeed)));
    car.driftFactor = THREE.MathUtils.lerp(
      car.driftFactor,
      THREE.MathUtils.clamp(Math.max(oversteer, slipAngle * 2.1), 0, 1),
      Math.min(1, dt * 10)
    );

    // High-speed aero bottoming titanium sparks (strictly gated at high speed)
    if (speedNorm >= 0.82 && Math.random() < 0.28) {
      this.particles.emitFloorSparks(comp.root.position, projFwd, speedNorm);
    }

    this.carLateralVels[0] = latVel;
    car.steeringSlipInfo = {
      understeer,
      oversteer,
      speedSteerRatio: steerRatioRemaining,
    };

    const turnLoad = Math.abs(latVel) * 0.16 + Math.abs(car.steerAngle) * 0.55 + understeer * 0.45;
    const speedFactor = Math.abs(car.speed) / Math.max(1, car.maxSpeed);
    const wearDelta =
      (0.28 +
        turnLoad * 0.60 +
        (car.isDrifting ? 1.1 : 0) +
        oversteer * 0.75 +
        (offRoad && !onCurb ? 1.2 : 0)) *
      compChar.wearRate *
      speedFactor *
      dt;

    const loadR = car.steerAngle > 0.08 ? 1.35 : 0.75;
    const loadL = car.steerAngle < -0.08 ? 1.35 : 0.75;
    car.wheels.flWear = Math.max(5, car.wheels.flWear - wearDelta * loadL * (car.isBraking ? 1.3 : 1));
    car.wheels.frWear = Math.max(5, car.wheels.frWear - wearDelta * loadR * (car.isBraking ? 1.3 : 1));
    car.wheels.rlWear = Math.max(
      5,
      car.wheels.rlWear - wearDelta * loadL * (car.isDrifting || oversteer > 0.25 ? 1.5 : 1)
    );
    car.wheels.rrWear = Math.max(
      5,
      car.wheels.rrWear - wearDelta * loadR * (car.isDrifting || oversteer > 0.25 ? 1.5 : 1)
    );
    car.tireWear =
      (car.wheels.flWear + car.wheels.frWear + car.wheels.rlWear + car.wheels.rrWear) * 0.25;
    if (car.tireWear < 30 && !this.tireWearWarned && car.pitPhase === 'none') {
      this.tireWearWarned = true;
      this.onRaceEvent?.('pit', '🟡 Pneus desgastados (< 30%)! Aderência caindo — parada nos boxes recomendada.');
    }

    const ambientTemp = isRain ? 55 : isFog ? 62 : 70;
    const targetTempBase =
      ambientTemp +
      speedFactor * 22 +
      turnLoad * 18 * compChar.heatRate +
      (car.isDrifting ? 14 : 0) +
      (car.wheelLockup ? 10 : 0);
    car.wheels.flTemp = THREE.MathUtils.lerp(
      car.wheels.flTemp,
      targetTempBase * (0.9 + loadL * 0.12),
      dt * 1.4
    );
    car.wheels.frTemp = THREE.MathUtils.lerp(
      car.wheels.frTemp,
      targetTempBase * (0.9 + loadR * 0.12),
      dt * 1.4
    );
    car.wheels.rlTemp = THREE.MathUtils.lerp(
      car.wheels.rlTemp,
      targetTempBase * (0.92 + loadL * 0.1),
      dt * 1.4
    );
    car.wheels.rrTemp = THREE.MathUtils.lerp(
      car.wheels.rrTemp,
      targetTempBase * (0.92 + loadR * 0.1),
      dt * 1.4
    );
    car.tireTemp =
      (car.wheels.flTemp + car.wheels.frTemp + car.wheels.rlTemp + car.wheels.rrTemp) * 0.25;

    const rawLongAccel = (car.speed - this.prevSpeeds[0]) / Math.max(0.008, dt);
    this.prevSpeeds[0] = car.speed;
    this.longAccels[0] = THREE.MathUtils.lerp(this.longAccels[0] ?? 0, rawLongAccel, Math.min(1, dt * 12));
    const roadSurfaceBump = !inPitAsphalt ? surfaceDyn.bumpImpulse * 0.72 : 0;
    const lockupShudder =
      car.wheelLockup > 0.2 ? Math.sin(car.totalTime * 54) * car.wheelLockup * 0.55 : 0;
    const curbBump =
      (onCurb && Math.abs(car.speed) > 9 ? Math.sin(car.totalTime * 48) * 0.9 : 0) +
      roadSurfaceBump +
      lockupShudder;
    const offRoadBump =
      offRoad && !onCurb && Math.abs(car.speed) > 6
        ? (Math.sin(car.totalTime * 34) * 0.65 + Math.cos(car.totalTime * 52) * 0.45) *
          (isGrassSurface ? 1.28 : 1.0)
        : 0;
    this.updateSuspension(0, car, dt, this.longAccels[0], netLatAccel, stats.aeroStiffness, curbBump, offRoadBump);

    // Controlled speed loss when steering hard at speed or scrubbing laterally
    const absSteerFrac = THREE.MathUtils.clamp(
      Math.abs(car.steerAngle) / Math.max(0.08, speedLimitedMaxSteer),
      0,
      1
    );
    if (car.speed > 8 && absSteerFrac > 0.22 && !car.isBraking) {
      const steerScrub =
        PHYSICS_TUNING.turnSpeedLoss.steerScrubGain *
        (absSteerFrac - 0.22) *
        speedNorm *
        car.speed *
        dt;
      car.speed = Math.max(0, car.speed - steerScrub);
    }

    if (Math.abs(latVel) > 3.8 && !car.isDrifting && Math.abs(car.speed) > 15) {
      if (Math.random() < 0.58) {
        this.particles.emitDriftSmoke(
          comp.root.position,
          projFwd,
          false,
          Math.min(1.65, 0.7 + Math.abs(latVel) * 0.12)
        );
      }
      car.speed *= Math.max(
        PHYSICS_TUNING.turnSpeedLoss.maxCornerScrubFactor,
        1 - Math.abs(latVel) * PHYSICS_TUNING.turnSpeedLoss.slipScrubGain * dt
      );
    }

    comp.root.position.addScaledVector(projFwd, car.speed * dt);
    comp.root.position.addScaledVector(projLeft, latVel * dt);

    this.alignCarToTrackSurface(car, comp, this.carYaws[0], dt);

    updateCarVisuals(
      comp,
      car.steerAngle,
      car.speed,
      car.isBraking,
      dt,
      {
        rpm: car.rpm,
        suspensionPitch: car.suspensionPitch,
        suspensionRoll: car.suspensionRoll,
        suspensionHeave: this.suspensionHeaves[0] ?? 0,
        brakeTemp: car.brakeTemp,
        brakeIntensity: car.brakeIntensity,
        frontWingHealth: car.frontWingHealth,
        rearWingHealth: car.rearWingHealth,
        suspensionHealth: car.suspensionHealth,
        chassisHealth: car.chassisHealth,
        tireWear: car.tireWear,
        wheelWears: {
          fl: car.wheels.flWear,
          fr: car.wheels.frWear,
          rl: car.wheels.rlWear,
          rr: car.wheels.rrWear,
        },
        driverMode: 'race',
      }
    );

    this.syncMeshToState(car, comp);

    soundManager.updateEngineSound(
      Math.abs(car.speed) / car.maxSpeed,
      car.gear,
      input.forward,
      car.rpm / 12800,
      car.isBraking
    );
    soundManager.setSurfaceAudio?.(onCurb, offRoad && !onCurb, speedNorm);
    if (driftAudioIntensity > 0.01) {
      soundManager.setDriftSound(true, driftAudioIntensity);
    } else {
      soundManager.setDriftSound(false);
    }
  }

  private updateAICars(dt: number) {
    const aiDiffConfig = AI_DIFFICULTY[normalizeAIDifficulty(this.difficulty)];
    const diffMultiplier = aiDiffConfig.aiSpeedMultiplier;
    const cornerDiffMultiplier = aiDiffConfig.aiCornerSpeedMultiplier;
    const accelDiffMultiplier = aiDiffConfig.aiAccelMultiplier;
    const flagPaceMult =
      this.raceFlag === 'sc' ? 0.66 : this.raceFlag === 'vsc' ? 0.78 : this.raceFlag === 'yellow' ? 0.9 : 1.0;

    const trackLen = Math.max(200, this.track.trackLength);
    const aiEffWeather = this.weatherOverride || this.track.theme.weather;
    const aiIsRain = aiEffWeather === 'rain';
    const aiIsFog = aiEffWeather === 'fog';
    const aiAmbientTemp = aiIsRain ? 58 : 72;
    const trackGripBase = Math.max(0.7, this.track.theme.gripMultiplier);
    const halfW = this.track.roadWidth * 0.5;
    const playerCarRef = this.cars[0];
    const playerProgLaps = playerCarRef
      ? (this.carSignedLaps[0] ?? 0) + playerCarRef.currentSplineT
      : 0;
    let leadTop3AiProgLaps = -Infinity;
    for (let k = 1; k < this.cars.length; k++) {
      if (this.aiProfiles[k]?.isTop3Contender && this.cars[k]) {
        const kProg = (this.carSignedLaps[k] ?? 0) + this.cars[k].currentSplineT;
        if (kProg > leadTop3AiProgLaps) leadTop3AiProgLaps = kProg;
      }
    }

    for (let i = 1; i < this.cars.length; i++) {
      const car = this.cars[i];
      const comp = this.carMeshComponents[i];
      if (!car || !comp) continue;
      comp.root.visible = true;
      const stats = this.getEffectiveStats(car.characterId, false);
      const profile = this.aiProfiles[i];
      this.aiImpactTimers[i] = Math.max(0, (this.aiImpactTimers[i] ?? 0) - dt);
      if (profile) {
        profile.committedPassTimer = Math.max(0, profile.committedPassTimer - dt);
        profile.mistakeCooldown = Math.max(0, profile.mistakeCooldown - dt);
        if (profile.mistakeTimer > 0) {
          profile.mistakeTimer = Math.max(0, profile.mistakeTimer - dt);
          if (profile.mistakeTimer === 0) profile.mistakeType = 'none';
        }
      }

      if (!car.finished) {
        car.totalTime += dt;
        car.currentLapTime += dt;
      }

      // Realistic AI tire wear per wheel, compound wear rate, fuel burn, and race pit strategy evaluation (shared TYRE_COMPOUNDS rules)
      const aiCompChar = this.getCompoundCharacteristics(car.tireCompound, aiEffWeather);
      const aiSpeedNorm = THREE.MathUtils.clamp(Math.abs(car.speed) / Math.max(1, car.maxSpeed), 0.1, 1.1);
      const aiCornerLoad = 0.24 + Math.abs(car.steerAngle) * 0.36;
      const aiWearStep = aiCornerLoad * aiCompChar.wearRate * aiSpeedNorm * dt;
      const aiLoadL = car.steerAngle < -0.06 ? 1.25 : 0.85;
      const aiLoadR = car.steerAngle > 0.06 ? 1.25 : 0.85;
      car.wheels.flWear = Math.max(6, car.wheels.flWear - aiWearStep * aiLoadL);
      car.wheels.frWear = Math.max(6, car.wheels.frWear - aiWearStep * aiLoadR);
      car.wheels.rlWear = Math.max(6, car.wheels.rlWear - aiWearStep * aiLoadL * 1.08);
      car.wheels.rrWear = Math.max(6, car.wheels.rrWear - aiWearStep * aiLoadR * 1.08);
      car.tireWear = (car.wheels.flWear + car.wheels.frWear + car.wheels.rlWear + car.wheels.rrWear) * 0.25;
      const aiTargetTemp =
        Math.max(aiAmbientTemp, aiCompChar.idealTempC - 12) +
        aiSpeedNorm * 18 +
        Math.abs(car.steerAngle) * 14 * aiCompChar.heatRate;
      car.tireTemp = THREE.MathUtils.lerp(car.tireTemp, aiTargetTemp, dt * 1.2);
      car.wheels.flTemp = car.tireTemp;
      car.wheels.frTemp = car.tireTemp;
      car.wheels.rlTemp = car.tireTemp;
      car.wheels.rrTemp = car.tireTemp;
      car.fuelLevel = Math.max(
        5,
        car.fuelLevel - dt * (Math.abs(car.speed) > 11 ? 0.55 : 0.08) * this.fuelBurnMultiplier
      );
      this.evaluateAIPitStrategy(i, car);

      if (this.updateCarPitStop(i, car, comp, dt)) {
        continue;
      }

      sampleTrackFrameInto(
        this.track,
        car.currentSplineT,
        this._framePt,
        this._frameTan,
        this._frameRight,
        this._frameNorm
      );

      if (car.spinTimer > 0) {
        car.spinTimer -= dt;
        car.speed = THREE.MathUtils.damp(car.speed, 0, 4, dt);
        this.carLateralVels[i] = THREE.MathUtils.damp(this.carLateralVels[i], 0, 6, dt);
        this.carYaws[i] += dt * 15;
        comp.root.position.addScaledVector(this._frameTan, car.speed * 0.35 * dt);
        this.alignCarToTrackSurface(car, comp, this.carYaws[i], dt);
        this.syncMeshToState(car, comp);
        continue;
      }

      // Dynamic speed-adaptive lookAhead so AI tracks cleanly in both tight hairpins and high-speed sweepers
      const lookAheadDist = THREE.MathUtils.clamp(14 + Math.abs(car.speed) * 0.30, 15, 34);
      const lookAhead = lookAheadDist / trackLen;
      const targetT = (car.currentSplineT + lookAhead) % 1;
      sampleTrackFrameInto(
        this.track,
        targetT,
        this._targetFramePt,
        this._targetFrameTan,
        this._targetFrameRight,
        this._targetFrameNorm
      );

      let rivalState = this.rivalByIdMap.get(car.characterId);
      if (!rivalState && this.rivalByNameList.length > 0) {
        for (let rIdx = 0; rIdx < this.rivalByNameList.length; rIdx++) {
          const rs = this.rivalByNameList[rIdx];
          if (car.name.startsWith(rs.name)) {
            rivalState = rs;
            break;
          }
        }
      }
      const rivalAggression =
        rivalState?.aiAggression != null
          ? rivalState.aiAggression / 100
          : profile?.aggression ?? 0.6;
      const rivalTension = (rivalState?.tension ?? 30) / 100;
      const rivalSkillFactor = THREE.MathUtils.clamp(
        (profile?.paceBase ?? 0.95) * (1 + (rivalState?.aiSkillBias ?? 0) * 0.008),
        0.90,
        1.00
      );

      // Compute corner curvature sign ahead for apex-hugging vs wide-arc racing line diversity
      const cornerCrossY =
        this._frameTan.z * this._targetFrameTan.x - this._frameTan.x * this._targetFrameTan.z;
      const cornerCurvature = Math.abs(cornerCrossY);
      const apexSide = cornerCrossY > 0.03 ? -1 : cornerCrossY < -0.03 ? 1 : 0;

      // Pit corridor safety margin
      const pitConfig = this.getPitConfig();
      const pitMetrics = this.getPitMetrics(car.currentSplineT);
      const preEntryWindowStart = Math.max(0.50, pitConfig.entryOpenStart - 0.045);
      const wantsPitThisLap =
        car.pitPhase === 'requested' &&
        car.currentSplineT >= preEntryWindowStart &&
        car.currentSplineT < pitConfig.dividerStart;
      const safeMinLane = wantsPitThisLap
        ? Math.max(pitMetrics.outerBarrierLat + 2.1, -halfW * 0.68)
        : pitMetrics.inPitZone ||
          (car.currentSplineT >= pitConfig.entryOpenStart - 0.015 &&
            car.currentSplineT <= pitConfig.exitOpenEnd + 0.005)
        ? Math.max(-halfW * 0.52, pitMetrics.dividerLat + 2.25)
        : -halfW * 0.68;
      const safeMaxLane = halfW * 0.68;

      // Diverse base racing line per driver (apex hugger vs wide arc vs straight preference)
      let rawBaseLane = (profile?.preferredLaneFrac ?? 0) * (halfW * 0.42);
      if (apexSide !== 0 && cornerCurvature > 0.04) {
        const apexStrength = THREE.MathUtils.clamp(cornerCurvature * 4.5, 0.25, 1.0);
        if (profile?.lineStyle === 'apex') {
          rawBaseLane = apexSide * halfW * 0.52 * apexStrength;
        } else if (profile?.lineStyle === 'wide') {
          rawBaseLane = -apexSide * halfW * 0.26 * apexStrength + rawBaseLane * 0.4;
        } else {
          rawBaseLane = apexSide * halfW * 0.32 * apexStrength;
        }
      }
      const pitApproachTarget =
        car.currentSplineT >= pitConfig.entryOpenStart
          ? pitMetrics.centerLat
          : Math.max(pitMetrics.outerBarrierLat + 2.2, -(halfW * 0.62));
      const baseLane = wantsPitThisLap
        ? pitApproachTarget
        : THREE.MathUtils.clamp(rawBaseLane, safeMinLane, safeMaxLane);

      let curDesiredLane = this.aiLaneOffsets[i] ?? baseLane;
      let aheadBlocked = false;
      let minAheadDistM = 999;
      let blockingSpeed = car.maxSpeed;
      let fastestAttackerBehindDist = 999;
      let fastestAttackerBehindLat = 0;
      let attackerClosingSpeed = 0;
      let playerAheadObs: { lat: number; distM: number; speed: number } | null = null;
      this._aiAheadObs.length = 0;
      this._aiSideObs.length = 0;
      let aheadPoolIdx = 0;
      let sidePoolIdx = 0;

      for (let j = 0; j < this.cars.length; j++) {
        if (j === i) continue;
        const other = this.cars[j];
        if (other.pitPhase !== 'none' && other.pitPhase !== 'requested') continue;
        const otherComp = this.carMeshComponents[j];
        if (!otherComp) continue;

        let rawDT = (other.currentSplineT - car.currentSplineT + 1) % 1;
        if (rawDT > 0.5) rawDT -= 1;
        const sDistM = rawDT * trackLen;

        if (sDistM >= -20.0 && sDistM <= 36.0) {
          sampleTrackFrameInto(
            this.track,
            other.currentSplineT,
            this._otherFramePt,
            this._otherFrameTan,
            this._otherFrameRight,
            this._otherFrameNorm
          );
          const otherLat = this._tmpVecA
            .subVectors(otherComp.root.position, this._otherFramePt)
            .dot(this._otherFrameRight);

          if (sDistM > 0.4) {
            const slotA =
              aheadPoolIdx < this._aiAheadObsPool.length
                ? this._aiAheadObsPool[aheadPoolIdx++]
                : (this._aiAheadObsPool[aheadPoolIdx++] = { lat: 0, distM: 0, speed: 0 });
            slotA.lat = otherLat;
            slotA.distM = sDistM;
            slotA.speed = other.speed;
            this._aiAheadObs.push(slotA);
            if (j === 0) {
              this._playerAheadObsScratch.lat = otherLat;
              this._playerAheadObsScratch.distM = sDistM;
              this._playerAheadObsScratch.speed = other.speed;
              playerAheadObs = this._playerAheadObsScratch;
            }
            if (Math.abs(otherLat - curDesiredLane) < 2.65) {
              aheadBlocked = true;
              if (sDistM < minAheadDistM) minAheadDistM = sDistM;
              blockingSpeed = Math.min(blockingSpeed, other.speed);
            }
          }
          if (Math.abs(sDistM) <= 6.2) {
            const slotS =
              sidePoolIdx < this._aiSideObsPool.length
                ? this._aiSideObsPool[sidePoolIdx++]
                : (this._aiSideObsPool[sidePoolIdx++] = { lat: 0, distM: 0, speed: 0 });
            slotS.lat = otherLat;
            slotS.distM = sDistM;
            slotS.speed = other.speed;
            this._aiSideObs.push(slotS);
          }
          if (sDistM < -1.8 && sDistM > -20.0 && other.speed > car.speed + 0.6) {
            const absD = -sDistM;
            if (absD < fastestAttackerBehindDist) {
              fastestAttackerBehindDist = absD;
              fastestAttackerBehindLat = otherLat;
              attackerClosingSpeed = other.speed - car.speed;
            }
          }
        }
      }

      // 1) Physical stopping-distance multi-probe corner braking calculation
      // Preserva diferença justa de aderência por carro/piloto (handling), sem bônus > 1.00
      const driverCurveSkill = THREE.MathUtils.clamp(
        0.88 + (stats.handling / 100) * 0.12,
        0.90,
        1.0
      );
      const aiWearCliff = car.tireWear < 28 ? (28 - car.tireWear) * 0.0035 : 0;
      const aiWearPace = Math.max(0.56, 0.68 + 0.32 * (car.tireWear / 100) - aiWearCliff);
      const aiBaseTrackGrip = aiIsRain
        ? Math.min(0.76, this.track.theme.gripMultiplier)
        : aiIsFog
        ? Math.min(0.88, this.track.theme.gripMultiplier)
        : this.track.theme.gripMultiplier;
      const aiSuspGripMult = 0.84 + 0.16 * (car.suspensionHealth / 100);
      const aiAeroDownforce =
        1.0 +
        PHYSICS_TUNING.downforce.aeroGripGain *
          (aiSpeedNorm * aiSpeedNorm) *
          (0.70 + 0.15 * (car.frontWingHealth / 100) + 0.15 * (car.rearWingHealth / 100));
      const aiTempGrip = computeTireTempGripMultiplier(car.tireTemp);
      const aiTotalTireGrip =
        aiBaseTrackGrip *
        aiCompChar.gripMult *
        aiTempGrip *
        aiWearPace *
        aiSuspGripMult *
        aiAeroDownforce;
      const aiCornerCompoundMult = THREE.MathUtils.clamp(
        0.76 + 0.24 * aiCompChar.gripMult * aiTempGrip,
        0.74,
        1.08
      );
      const aiWingAeroMult =
        0.86 +
        0.06 * (car.frontWingHealth / 100) +
        0.04 * (car.rearWingHealth / 100) +
        0.04 * (car.suspensionHealth / 100);
      const aiChassisPowerMult = 0.88 + 0.12 * (car.chassisHealth / 100);
      const aiCornerGripMult =
        cornerDiffMultiplier *
        flagPaceMult *
        driverCurveSkill *
        aiWearPace *
        aiCornerCompoundMult *
        aiWingAeroMult;

      const aiBrakeDecel =
        PHYSICS_TUNING.brakeForce.aiAnticipationDecel *
        aiBaseTrackGrip *
        Math.min(1.22, aiCompChar.gripMult * aiTempGrip) *
        aiWearPace *
        (profile?.brakingConfidence ?? 1.0) *
        (aiIsRain ? 0.84 : aiIsFog ? 0.92 : 1.0);
      let splineCornerEntryLimit = car.maxSpeed * 1.25;
      const probeDists = [14, 30, 52, 78, 108, 138];
      for (let p = 0; p < probeDists.length; p++) {
        const dM = probeDists[p];
        const vCorner =
          sampleTargetSpeed(this.track, (car.currentSplineT + dM / trackLen) % 1) *
          PHYSICS_TUNING.maxSpeed.trackTargetSpeedScale *
          PHYSICS_TUNING.maxSpeed.aiCornerTargetScale *
          aiCornerGripMult;
        const vApproach = Math.sqrt(Math.max(60, vCorner * vCorner + 2 * aiBrakeDecel * dM));
        if (vApproach < splineCornerEntryLimit) {
          splineCornerEntryLimit = vApproach;
        }
      }

      // 2) Per-corner human-like mistakes controlled by aiMistakeChance
      const enteringCornerNow =
        (cornerCurvature > 0.05 || splineCornerEntryLimit < car.speed - 5.0) && car.speed > 18;
      if (profile) {
        if (enteringCornerNow && !profile.inCornerZone) {
          profile.inCornerZone = true;
          if (
            profile.mistakeType === 'none' &&
            profile.mistakeCooldown <= 0 &&
            car.totalTime > 5 &&
            this._aiSideObs.length === 0
          ) {
            const underDuelPressure =
              minAheadDistM < 13 || fastestAttackerBehindDist < 12;
            const lowGripRisk =
              car.tireWear < 48 ||
              (aiIsRain && car.tireCompound !== 'wet');
            const consistencyFactor = THREE.MathUtils.clamp(
              1.18 - profile.consistency * 0.45,
              0.65,
              1.25
            );
            const stressBonus = (underDuelPressure ? 1.25 : 1.0) * (lowGripRisk ? 1.2 : 1.0);
            const cornerMistakeProb = THREE.MathUtils.clamp(
              aiDiffConfig.aiMistakeChance * consistencyFactor * stressBonus,
              0.01,
              0.45
            );
            if (Math.random() < cornerMistakeProb) {
              const r = Math.random();
              if (r < 0.5) {
                profile.mistakeType = 'late_brake_wide';
                profile.mistakeTimer = 1.15;
              } else if (r < 0.8) {
                profile.mistakeType = 'hesitation';
                profile.mistakeTimer = 0.95;
              } else {
                profile.mistakeType = 'traction_snap';
                profile.mistakeTimer = 0.8;
                this.carYawRates[i] += (Math.random() < 0.5 ? -1 : 1) * 0.48;
                this.particles.emitDriftSmoke(comp.root.position, this._frameTan, false);
              }
              profile.mistakeCooldown = 5.5 + Math.random() * 4.5;
            }
          }
        } else if (!enteringCornerNow && cornerCurvature < 0.025) {
          profile.inCornerZone = false;
        }
      }

      // 3) Tactical Overtaking & Defensive Line Selection
      let targetLane = baseLane;
      let overtakingSurge = 1.0;
      const inActivePassCommit = Boolean(profile && profile.committedPassTimer > 0 && !wantsPitThisLap);

      if (this._aiAheadObs.length > 0 || this._aiSideObs.length > 0) {
        const candidateLanes = [
          safeMinLane,
          THREE.MathUtils.lerp(safeMinLane, 0, 0.5),
          0,
          THREE.MathUtils.lerp(0, safeMaxLane, 0.5),
          safeMaxLane,
        ];
        let bestLane = curDesiredLane;
        let bestScore = -99999;
        for (let cIdx = 0; cIdx < candidateLanes.length; cIdx++) {
          const cand = candidateLanes[cIdx];
          let minClearance = 99;
          let sideBlockedPenalty = 0;

          for (let aIdx = 0; aIdx < this._aiAheadObs.length; aIdx++) {
            const obs = this._aiAheadObs[aIdx];
            const latDiff = Math.abs(cand - obs.lat);
            const tightPenalty = obs.distM < 24 && latDiff < 2.8 ? (2.8 - latDiff) * 3.8 : 0;
            const c = latDiff + (obs.distM / trackLen) * 95 - tightPenalty;
            if (c < minClearance) minClearance = c;
          }
          for (let sIdx = 0; sIdx < this._aiSideObs.length; sIdx++) {
            const sObs = this._aiSideObs[sIdx];
            const latGap = Math.abs(cand - sObs.lat);
            if (latGap < 2.65) {
              sideBlockedPenalty += (2.65 - latGap) * 52;
            }
          }

          const commitBonus =
            inActivePassCommit && profile
              ? -Math.abs(cand - profile.committedPassLane) * 0.9
              : 0;
          const playerAttackBonus =
            profile?.isTop3Contender && playerAheadObs && playerAheadObs.distM < 34
              ? Math.min(2.8, Math.abs(cand - playerAheadObs.lat)) * 0.42
              : 0;
          const score =
            minClearance -
            sideBlockedPenalty -
            Math.abs(cand - curDesiredLane) * 0.20 -
            Math.abs(cand - baseLane) * 0.14 +
            commitBonus +
            playerAttackBonus;
          if (score > bestScore) {
            bestScore = score;
            bestLane = cand;
          }
        }
        targetLane = bestLane;

        // Commit to overtaking pass when closing on a slower rival or attacking player (without artificial speed surge)
        const passTriggerDist = profile?.isTop3Contender ? 34 : 26;
        const attackingPlayerNow =
          Boolean(profile?.isTop3Contender && playerAheadObs && playerAheadObs.distM < 34 && Math.abs(playerAheadObs.lat - curDesiredLane) < 3.4);
        if (
          profile &&
          ((aheadBlocked && minAheadDistM < passTriggerDist) || attackingPlayerNow) &&
          (car.maxSpeed * rivalSkillFactor > blockingSpeed + 0.35 ||
            rivalAggression > 0.56 ||
            profile.isTop3Contender ||
            car.slipstreamActive)
        ) {
          if (profile.committedPassTimer <= 0) {
            profile.committedPassLane = targetLane;
            profile.committedPassTimer = profile.isTop3Contender ? 1.55 : 1.25;
          }
        }
      } else if (
        !wantsPitThisLap &&
        fastestAttackerBehindDist < 17 &&
        attackerClosingSpeed > 0.8 &&
        ((profile?.defenseSkill ?? 0.5) > 0.45 || rivalTension > 0.42)
      ) {
        // Smart defensive positioning: hold a single decisive inside line smoothly without weaving
        const insideDefense =
          apexSide !== 0
            ? apexSide * halfW * 0.46
            : THREE.MathUtils.clamp(
                fastestAttackerBehindLat >= 0 ? -halfW * 0.36 : halfW * 0.36,
                safeMinLane,
                safeMaxLane
              );
        targetLane = THREE.MathUtils.lerp(baseLane, insideDefense, 0.68);
      }

      if (profile?.mistakeType === 'late_brake_wide') {
        targetLane += (apexSide !== 0 ? -apexSide : 1) * 1.75;
        if (!aiIsRain && Math.random() < 0.45) {
          this.particles.emitDriftSmoke(comp.root.position, this._frameTan, false);
        }
      }

      // Hard safety guard: never steer laterally into a side-by-side car
      for (let sIdx = 0; sIdx < this._aiSideObs.length; sIdx++) {
        const sObs = this._aiSideObs[sIdx];
        if (Math.abs(targetLane - sObs.lat) < 2.55) {
          const pushSign = curDesiredLane >= sObs.lat ? 1 : -1;
          targetLane = THREE.MathUtils.clamp(sObs.lat + pushSign * 2.65, safeMinLane, safeMaxLane);
        }
      }
      targetLane = THREE.MathUtils.clamp(targetLane, safeMinLane, safeMaxLane);

      const laneFollowRate =
        inActivePassCommit
          ? 5.6
          : aheadBlocked
          ? 5.1
          : fastestAttackerBehindDist < 14
          ? 3.4
          : 2.6;
      curDesiredLane = THREE.MathUtils.damp(curDesiredLane, targetLane, laneFollowRate, dt);
      this.aiLaneOffsets[i] = curDesiredLane;

      const targetPt = this._tmpVecA
        .copy(this._targetFramePt)
        .addScaledVector(this._targetFrameRight, curDesiredLane);

      const desiredDir = this._tmpVecB.set(
        targetPt.x - comp.root.position.x,
        0,
        targetPt.z - comp.root.position.z
      );
      if (desiredDir.lengthSq() > 0.0001) desiredDir.normalize();
      else desiredDir.set(this._targetFrameTan.x, 0, this._targetFrameTan.z).normalize();

      const currentHorizFwd = this._tmpVecC.set(
        Math.sin(this.carYaws[i]),
        0,
        Math.cos(this.carYaws[i])
      );

      const crossY = currentHorizFwd.z * desiredDir.x - currentHorizFwd.x * desiredDir.z;
      const dot = currentHorizFwd.x * desiredDir.x + currentHorizFwd.z * desiredDir.z;
      const angleDiff = Math.atan2(crossY, dot);

      // Same speed-sensitive steering limits & front-axle understeer saturation as player
      const aiSteerSpeedNorm = THREE.MathUtils.clamp(
        Math.abs(car.speed) / Math.max(1, car.maxSpeed),
        0,
        1.1
      );
      const aiSpeedSteerCurve = Math.pow(Math.min(1, aiSteerSpeedNorm), 0.82);
      const aiHandlingFactor =
        (0.90 + 0.20 * (stats.handling / 100)) *
        stats.cornerStability *
        aiSuspGripMult;
      const aiHighSpeedRed = THREE.MathUtils.clamp(
        PHYSICS_TUNING.steering.highSpeedSteerReduction,
        0.35,
        0.93
      );
      const aiLowMaxSteer = 1.08;
      const aiHighMaxSteer = aiLowMaxSteer * (1.0 - aiHighSpeedRed);
      const aiSpeedLimitedMaxSteer =
        THREE.MathUtils.lerp(aiLowMaxSteer, aiHighMaxSteer, aiSpeedSteerCurve) *
        aiHandlingFactor;

      car.steerAngle = THREE.MathUtils.clamp(
        angleDiff * 2.5,
        -aiSpeedLimitedMaxSteer,
        aiSpeedLimitedMaxSteer
      );

      const aiSpeedAuthority = Math.min(1.0, Math.abs(car.speed) / 8.0);
      const aiFrontWingGrip = 0.78 + 0.22 * (car.frontWingHealth / 100);
      const aiFrontLatCapacity =
        PHYSICS_TUNING.downforce.baseFrontCapacity *
        aiTotalTireGrip *
        aiFrontWingGrip *
        aiWearPace;
      const aiRequestedLatAccel = Math.abs(car.steerAngle) * Math.abs(car.speed) * 1.48;
      const aiUndersteer = THREE.MathUtils.clamp(
        (aiRequestedLatAccel - aiFrontLatCapacity * 0.72) /
          Math.max(6, aiFrontLatCapacity * 0.56),
        0,
        1
      );
      const aiEffectiveTurnFactor =
        (1.0 - aiUndersteer * 0.42) * (0.88 + 0.12 * (car.tireWear / 100));
      const aiAgilityGain = THREE.MathUtils.lerp(2.42, 2.02, aiSpeedSteerCurve);
      const aiYawRate =
        Math.abs(car.speed) > 0.4
          ? car.steerAngle *
            aiSpeedAuthority *
            aiAgilityGain *
            aiEffectiveTurnFactor *
            (0.76 + 0.24 * Math.min(1.25, aiTotalTireGrip))
          : 0;
      const yawFollowRate =
        this.aiImpactTimers[i] > 0 ? 5.2 : THREE.MathUtils.lerp(12.2, 8.2, aiSpeedSteerCurve);
      this.carYawRates[i] = THREE.MathUtils.damp(this.carYawRates[i], aiYawRate, yawFollowRate, dt);
      const aiDYaw = this.carYawRates[i] * dt;
      this.carYaws[i] += aiDYaw;

      // No artificial battle push — duels rely on slipstream & corner line
      const battlePush = 1.0;

      car.slipstreamActive = this.checkSlipstream(i);
      const aiSlipMult = car.slipstreamActive ? PHYSICS_TUNING.maxSpeed.slipstreamSpeedMult : 1.0;

      const mistakeSpeedMult =
        profile?.mistakeType === 'late_brake_wide'
          ? 0.94
          : profile?.mistakeType === 'traction_snap'
          ? 0.89
          : profile?.mistakeType === 'hesitation'
          ? 0.86
          : 1.0;

      // Recovery rubber banding (> 80m behind player: +3% Normal / +5% Hard, tapering down as closing in; <= 105% nominal pace cap)
      const aiProgLaps = (this.carSignedLaps[i] ?? 0) + car.currentSplineT;
      const distAheadOfPlayerM = (aiProgLaps - playerProgLaps) * trackLen;
      const distBehindPlayerM = -distAheadOfPlayerM;
      let rubberBandMult = 1.0;
      if (playerCarRef && !playerCarRef.finished) {
        if (distAheadOfPlayerM > 150) {
          rubberBandMult =
            1.0 -
            THREE.MathUtils.clamp((distAheadOfPlayerM - 150) / 250, 0, 1) *
              aiDiffConfig.rubberBandStrength;
        } else if (distBehindPlayerM > 80 && aiDiffConfig.recoveryRubberBandStrength > 0) {
          const catchUpFrac = THREE.MathUtils.clamp((distBehindPlayerM - 80) / 220, 0, 1);
          rubberBandMult = 1.0 + catchUpFrac * aiDiffConfig.recoveryRubberBandStrength;
        }
      }

      // Close-quarters pace parity among the top 3 grid contenders battling for P1
      let top3PackMult = 1.0;
      if (profile?.isTop3Contender && Number.isFinite(leadTop3AiProgLaps)) {
        const gapToLeadTop3M = (leadTop3AiProgLaps - aiProgLaps) * trackLen;
        if (gapToLeadTop3M > 8 && gapToLeadTop3M <= 80) {
          top3PackMult = 1.0 + THREE.MathUtils.clamp((gapToLeadTop3M - 8) / 55, 0, 1) * 0.015;
        }
      }

      const combinedRubberBand = Math.min(1.05, Math.max(rubberBandMult, top3PackMult));
      const straightPaceRatio = Math.min(
        diffMultiplier * 1.05,
        1.05,
        diffMultiplier * rivalSkillFactor * aiSlipMult * overtakingSurge * combinedRubberBand
      );
      const cornerRubberBand = Math.min(1.05, combinedRubberBand);

      let targetSpeed = Math.min(
        car.maxSpeed *
          aiCompChar.paceMult *
          flagPaceMult *
          battlePush *
          aiChassisPowerMult *
          mistakeSpeedMult *
          straightPaceRatio,
        splineCornerEntryLimit * mistakeSpeedMult * cornerRubberBand
      );
      if (wantsPitThisLap) {
        targetSpeed = Math.min(targetSpeed, 24.5);
      }
      const followGuardDist = inActivePassCommit ? 9.5 : 12.0;
      if (
        aheadBlocked &&
        blockingSpeed < targetSpeed &&
        (Math.abs(curDesiredLane - targetLane) < 1.35 || minAheadDistM < followGuardDist)
      ) {
        const gapRatio = THREE.MathUtils.clamp((minAheadDistM - 4.8) / 13.0, 0.0, 1.0);
        const safeFollowSpeed = blockingSpeed * (0.83 + 0.15 * gapRatio);
        targetSpeed = Math.min(targetSpeed, Math.max(6, safeFollowSpeed));
      }

      const aiLatNow = this._tmpVecD
        .subVectors(comp.root.position, this._framePt)
        .dot(this._frameRight);
      const aiOffRoad = !pitMetrics.inPitZone && Math.abs(aiLatNow) > halfW + 0.45;
      const aiThemeId = this.track.theme.id;
      const aiIsStreetApron = aiThemeId === 'monaco' || aiThemeId === 'marina_bay';
      const aiIsSandApron = aiThemeId === 'yas_marina';
      const aiIsGrassSurface = aiOffRoad && !aiIsStreetApron && !aiIsSandApron;
      if (aiOffRoad) {
        targetSpeed *= aiIsGrassSurface ? 0.54 : 0.66;
      }

      const updatedHorizFwd = this._tmpVecA.set(
        Math.sin(this.carYaws[i]),
        0,
        Math.cos(this.carYaws[i])
      );
      const projFwd = this._tmpVecB
        .copy(updatedHorizFwd)
        .addScaledVector(this._frameNorm, -updatedHorizFwd.dot(this._frameNorm));
      if (projFwd.lengthSq() < 0.0001) projFwd.copy(this._frameTan);
      else projFwd.normalize();
      const projLeft = this._tmpVecC.crossVectors(this._frameNorm, projFwd);
      if (projLeft.lengthSq() < 1e-6) projLeft.set(1, 0, 0);
      else projLeft.normalize();

      // Same uphill/downhill slope gravity as player
      car.speed = Math.max(0, car.speed - projFwd.y * 12.5 * dt);

      car.gear = this.computeGear(car.speed, car.maxSpeed, false);
      car.rpm = this.computeRPM(car.speed, car.maxSpeed, car.gear);

      // Same longitudinal physics as player: progressive launch, gears, weight, aero drag & rolling resistance
      const aiSpeedMag = Math.abs(car.speed);
      const aiSpeedRatioLaunch = THREE.MathUtils.clamp(
        aiSpeedMag / Math.max(1, car.maxSpeed * 0.32),
        0,
        1
      );
      const aiProgressiveLaunchMult = THREE.MathUtils.lerp(
        PHYSICS_TUNING.acceleration.lowSpeedLaunchFraction,
        1.0,
        aiSpeedRatioLaunch * aiSpeedRatioLaunch * (3 - 2 * aiSpeedRatioLaunch)
      );
      const aiFuelWeightBonus = 1.0 + Math.max(0, 100 - car.fuelLevel) * 0.0008;
      const aiMassAccelFactor = (72 / Math.max(55, stats.weight)) * aiFuelWeightBonus;
      const aiGearTorqueShape = 1.2 - (car.gear - 1) * 0.072;
      const aiDamageSeverity =
        car.chassisHealth < 80 ? THREE.MathUtils.clamp((80 - car.chassisHealth) / 60, 0, 1) : 0;
      const aiDamagePowerMult = 1.0 - aiDamageSeverity * 0.18;
      const baseAccelForce = PHYSICS_TUNING.acceleration.baseForce;
      const aiImpactRecoveryMult = this.aiImpactTimers[i] > 0 ? 0.65 : 1.0;
      const aiEffectiveAccelMult = Math.min(
        accelDiffMultiplier * 1.05,
        1.05,
        accelDiffMultiplier * combinedRubberBand
      );
      const aiAeroRefSpeed =
        car.maxSpeed * Math.max(0.85, Math.min(1.05, diffMultiplier * combinedRubberBand));
      const aiAccelPower =
        (stats.acceleration / 100) *
        baseAccelForce *
        aiCompChar.paceMult *
        aiGearTorqueShape *
        aiProgressiveLaunchMult *
        aiMassAccelFactor *
        aiDamagePowerMult *
        aiEffectiveAccelMult *
        aiImpactRecoveryMult *
        (car.slipstreamActive ? 1.055 : 1.0);

      const aiTopGearForce =
        (stats.acceleration / 100) *
        baseAccelForce *
        (1.2 - 5 * 0.072) *
        aiMassAccelFactor *
        aiDamagePowerMult *
        aiEffectiveAccelMult;
      const aiSlipDragMult = car.slipstreamActive ? PHYSICS_TUNING.drag.slipstreamDragMult : 1.0;
      const aiDamageDragMult =
        1.0 +
        (1.0 - car.frontWingHealth / 100) * 0.14 +
        (1.0 - car.rearWingHealth / 100) * 0.14;
      const aiEffectiveCdA =
        (aiTopGearForce / Math.max(80, aiAeroRefSpeed * aiAeroRefSpeed)) *
        aiSlipDragMult *
        aiDamageDragMult;
      const aiAeroDrag = aiEffectiveCdA * aiSpeedMag * aiSpeedMag;
      const aiRollingRes = aiOffRoad
        ? aiIsGrassSurface
          ? PHYSICS_TUNING.drag.offRoadGrassRollingResistance
          : PHYSICS_TUNING.drag.offRoadGravelRollingResistance
        : aiIsRain
        ? PHYSICS_TUNING.drag.rainRollingResistance
        : PHYSICS_TUNING.drag.asphaltRollingResistance;

      const aiSurfaceDyn = sampleTrackSurfaceDynamic(
        this.track,
        car.currentSplineT,
        aiLatNow,
        halfW
      );
      const needsBrake = Math.abs(angleDiff) > 0.34 || car.speed > targetSpeed * 1.022;
      const needsThrottle = !needsBrake && car.speed < targetSpeed * 0.996;
      car.isBraking = needsBrake && car.speed > 1.5;

      const aiBrakeHeat =
        car.isBraking && car.speed > 1.5
          ? car.brakeIntensity * (0.45 + 0.85 * aiSpeedNorm) * 410 * dt
          : 0;
      const aiCurBrakeTemp = car.brakeTemp ?? 150;
      const aiBrakeCool =
        (16 + aiSpeedMag * 2.35) *
        (aiIsRain ? 1.55 : 1.0) *
        Math.max(0, (aiCurBrakeTemp - (aiIsRain ? 45 : 75)) / 720) *
        dt;
      car.brakeTemp = THREE.MathUtils.clamp(aiCurBrakeTemp + aiBrakeHeat - aiBrakeCool, 45, 1140);

      if (car.isBraking) {
        const overspeedDemand = THREE.MathUtils.clamp((car.speed - targetSpeed) / 7.0, 0, 1);
        const turnDemand = Math.abs(angleDiff) > 0.34 ? 0.55 : 0;
        const targetBrakeInt = THREE.MathUtils.clamp(
          Math.max(overspeedDemand, turnDemand),
          0.18,
          1.0
        );
        car.brakeIntensity = THREE.MathUtils.lerp(
          car.brakeIntensity,
          targetBrakeInt,
          Math.min(1, dt * 11)
        );
        const aiDownforceBrakeBoost =
          1.0 +
          PHYSICS_TUNING.brakeForce.downforceBrakeBoost *
            Math.pow(Math.min(1.1, aiSpeedMag / Math.max(1, car.maxSpeed)), 2);
        const aiOffRoadBrakeMult = aiOffRoad ? (aiIsGrassSurface ? 0.56 : 0.66) : 1.0;
        const aiBrakeGripMult =
          THREE.MathUtils.clamp(
            aiBaseTrackGrip *
              aiCompChar.gripMult *
              aiTempGrip *
              aiWearPace *
              aiSurfaceDyn.gripFactor *
              aiOffRoadBrakeMult,
            0.36,
            1.22
          ) * aiDownforceBrakeBoost;
        const aiMaxBrakeDecel =
          (this.settings.realismLevel === 'arcade'
            ? PHYSICS_TUNING.brakeForce.arcadeMaxDecel
            : PHYSICS_TUNING.brakeForce.simMaxDecel) *
          aiBrakeGripMult *
          THREE.MathUtils.clamp(profile?.brakingConfidence ?? 1.0, 0.88, 1.05);
        const totalDecel = car.brakeIntensity * aiMaxBrakeDecel + aiAeroDrag + aiRollingRes;
        car.speed = Math.max(0, car.speed - totalDecel * dt);
      } else if (needsThrottle) {
        car.brakeIntensity = THREE.MathUtils.lerp(car.brakeIntensity, 0, Math.min(1, dt * 14));
        const gapToTarget = Math.max(0, targetSpeed - car.speed);
        const throttleFrac = gapToTarget < 1.2 ? THREE.MathUtils.clamp(gapToTarget / 1.2, 0.25, 1.0) : 1.0;
        const surfaceDrag = aiOffRoad ? aiRollingRes + aiAeroDrag * 0.45 : aiRollingRes * 0.5;
        const netAccel = aiAccelPower * throttleFrac - aiAeroDrag - surfaceDrag;
        car.speed = Math.max(0, car.speed + netAccel * dt);
        if (car.speed > targetSpeed * 1.015) {
          car.speed = THREE.MathUtils.damp(car.speed, targetSpeed, 4.5, dt);
        }
      } else {
        car.brakeIntensity = THREE.MathUtils.lerp(car.brakeIntensity, 0, Math.min(1, dt * 14));
        if (car.speed > targetSpeed) {
          const engineBrake =
            PHYSICS_TUNING.drag.engineBrakeBase +
            car.gear * PHYSICS_TUNING.drag.engineBrakePerGear;
          const coastDecel = aiRollingRes + aiAeroDrag + engineBrake;
          car.speed = Math.max(targetSpeed, car.speed - coastDecel * dt);
        }
      }

      if (!Number.isFinite(car.speed)) car.speed = 22;

      const aiLatAccel = -this.carYawRates[i] * car.speed * 0.48 - 26.0 * projLeft.y;
      const aiGrassSlideMult = aiOffRoad
        ? aiIsGrassSurface
          ? PHYSICS_TUNING.steering.gripGrass
          : PHYSICS_TUNING.steering.gripGravel
        : 1.0;
      const latGripDamp =
        (this.aiImpactTimers[i] > 0 ? 5.2 : 12.4) *
        Math.min(1.38, aiTotalTireGrip) *
        aiGrassSlideMult *
        (0.82 + 0.18 * (stats.handling / 100));
      const aiLatVelRaw = this.carLateralVels[i] - car.speed * aiDYaw * 0.25 + aiLatAccel * dt;
      this.carLateralVels[i] = THREE.MathUtils.clamp(
        THREE.MathUtils.damp(aiLatVelRaw, 0, latGripDamp, dt),
        -18,
        18
      );
      if (!Number.isFinite(this.carLateralVels[i])) this.carLateralVels[i] = 0;

      // Same cornering scrub loss as player when steering hard or sliding laterally
      const aiTurnSpeedNorm = THREE.MathUtils.clamp(
        Math.abs(car.speed) / Math.max(1, car.maxSpeed),
        0,
        1.1
      );
      const aiMaxSteerRef = Math.max(0.14, aiSpeedLimitedMaxSteer);
      const aiSteerFrac = THREE.MathUtils.clamp(Math.abs(car.steerAngle) / aiMaxSteerRef, 0, 1);
      if (car.speed > 8 && aiSteerFrac > 0.22 && !car.isBraking) {
        const steerScrub =
          PHYSICS_TUNING.turnSpeedLoss.steerScrubGain *
          (aiSteerFrac - 0.22) *
          aiTurnSpeedNorm *
          car.speed *
          dt;
        car.speed = Math.max(0, car.speed - steerScrub);
      }
      if (Math.abs(this.carLateralVels[i]) > 3.8 && Math.abs(car.speed) > 15) {
        car.speed *= Math.max(
          PHYSICS_TUNING.turnSpeedLoss.maxCornerScrubFactor,
          1 - Math.abs(this.carLateralVels[i]) * PHYSICS_TUNING.turnSpeedLoss.slipScrubGain * dt
        );
      }

      const longAccel = (car.speed - this.prevSpeeds[i]) / Math.max(0.008, dt);
      this.prevSpeeds[i] = car.speed;
      this.updateSuspension(
        i,
        car,
        dt,
        longAccel,
        aiLatAccel,
        stats.aeroStiffness,
        !pitMetrics.inPitZone ? aiSurfaceDyn.bumpImpulse * 0.65 : 0,
        0
      );

      comp.root.position.addScaledVector(projFwd, car.speed * dt);
      comp.root.position.addScaledVector(projLeft, this.carLateralVels[i] * dt);
      this.alignCarToTrackSurface(car, comp, this.carYaws[i], dt);

      const distSqFromCam = this.carDistSqFromCam[i] ?? 0;
      const nearCamForFX = distSqFromCam < 92 * 92;
      if (nearCamForFX) {
        if (aiIsRain && aiSpeedMag > 14 && Math.random() < 0.55) {
          this.particles.emitRainSpray(
            comp.root.position,
            projFwd,
            aiSpeedMag > car.maxSpeed * 0.7 || this.track.theme.id === 'donington'
          );
        }
        if (aiOffRoad && aiSpeedMag > 8 && Math.random() < 0.62) {
          const aiDustTint = aiIsSandApron
            ? '#d4ae72'
            : aiIsStreetApron
            ? '#64748b'
            : '#4d7c0f';
          this.particles.emitOffroadDust(comp.root.position, projFwd, aiDustTint, aiIsGrassSurface);
        }
        if (car.isBraking && car.brakeIntensity > 0.62 && aiSpeedMag > 20 && Math.random() < 0.55) {
          this.emitWheelHubFX(
            comp,
            projFwd,
            !aiIsRain && car.brakeIntensity > 0.82 && Math.random() < 0.4,
            true,
            car.brakeIntensity
          );
        }
        if (aiTurnSpeedNorm >= 0.86 && Math.random() < 0.14) {
          this.particles.emitFloorSparks(comp.root.position, projFwd, aiTurnSpeedNorm);
        }
        if (
          (car.chassisHealth < 55 ||
            car.frontWingHealth < 42 ||
            car.rearWingHealth < 42 ||
            car.suspensionHealth < 42) &&
          Math.random() < 0.42
        ) {
          this.particles.emitDamageSmoke(comp.root.position);
        }
      }

      const isFarFromCamera = distSqFromCam > 34 * 34;
      const skipDriverAnim = distSqFromCam > 24 * 24;
      updateCarVisuals(
        comp,
        car.steerAngle,
        car.speed,
        car.isBraking,
        dt,
        {
          rpm: car.rpm,
          suspensionPitch: car.suspensionPitch,
          suspensionRoll: car.suspensionRoll,
          brakeTemp: !isFarFromCamera ? car.brakeTemp : undefined,
          brakeIntensity: car.brakeIntensity,
          frontWingHealth: car.frontWingHealth,
          rearWingHealth: car.rearWingHealth,
          suspensionHealth: car.suspensionHealth,
          chassisHealth: car.chassisHealth,
          tireWear: car.tireWear,
          wheelWears: isFarFromCamera
            ? undefined
            : {
                fl: car.wheels.flWear,
                fr: car.wheels.frWear,
                rl: car.wheels.rlWear,
                rr: car.wheels.rrWear,
              },
          driverMode: 'race',
          lowDetailDistance: isFarFromCamera,
          skipDriverAnim,
        }
      );

      this.syncMeshToState(car, comp);
    }

    const playerComp = this.carMeshComponents[0];
    if (playerCarRef && playerComp) {
      const pYaw = this.carYaws[0] ?? 0;
      const pFwdX = Math.sin(pYaw);
      const pFwdZ = Math.cos(pYaw);
      const pRightX = -pFwdZ;
      const pRightZ = pFwdX;
      const px = playerComp.root.position.x;
      const pz = playerComp.root.position.z;

      let best1Idx = -1;
      let best1DistSq = 48 * 48;
      let best2Idx = -1;
      let best2DistSq = 48 * 48;

      for (let i = 1; i < this.cars.length; i++) {
        const c = this.cars[i];
        const m = this.carMeshComponents[i];
        if (!c || !m || Math.abs(c.speed) < 1.2) continue;
        const dx = m.root.position.x - px;
        const dz = m.root.position.z - pz;
        const dSq = dx * dx + dz * dz;
        if (dSq < best1DistSq) {
          best2Idx = best1Idx;
          best2DistSq = best1DistSq;
          best1Idx = i;
          best1DistSq = dSq;
        } else if (dSq < best2DistSq) {
          best2Idx = i;
          best2DistSq = dSq;
        }
      }

      let packCount = 0;
      for (let k = 0; k < 2; k++) {
        const idx = k === 0 ? best1Idx : best2Idx;
        if (idx < 0) continue;
        const aiC = this.cars[idx];
        const aiM = this.carMeshComponents[idx];
        if (!aiC || !aiM) continue;
        const dx = aiM.root.position.x - px;
        const dz = aiM.root.position.z - pz;
        const dist = Math.max(1.5, Math.sqrt(k === 0 ? best1DistSq : best2DistSq));
        const dirX = dx / dist;
        const dirZ = dz / dist;
        const gain = Math.pow(1 - Math.min(1, dist / 48), 1.65);
        const pan = THREE.MathUtils.clamp(dirX * pRightX + dirZ * pRightZ, -0.92, 0.92);
        const aiYaw = this.carYaws[idx] ?? 0;
        const vRelX = pFwdX * playerCarRef.speed - Math.sin(aiYaw) * aiC.speed;
        const vRelZ = pFwdZ * playerCarRef.speed - Math.cos(aiYaw) * aiC.speed;
        const closing = THREE.MathUtils.clamp(vRelX * dirX + vRelZ * dirZ, -55, 55);
        const dopplerRatio = THREE.MathUtils.clamp(240 / (240 - closing), 0.78, 1.24);
        const slot = this._packAudioItems[packCount++];
        slot.gain = gain;
        slot.pan = pan;
        slot.rpmNorm = THREE.MathUtils.clamp((aiC.rpm - 3100) / 9700, 0.16, 1.05);
        slot.speedNorm = THREE.MathUtils.clamp(Math.abs(aiC.speed) / Math.max(1, aiC.maxSpeed), 0, 1.1);
        slot.dopplerRatio = dopplerRatio;
      }
      soundManager.updatePackCarsAudio(
        packCount === 0
          ? this._packPayloadEmpty
          : packCount === 1
          ? this._packPayload1
          : this._packPayload2
      );
    }
  }

  /**
   * Exact 2D Oriented Bounding Box vs OBB SAT test in XZ plane (zero heap allocations).
   * Basis for any object rotated by `rotY`:
   *   local +X axis u0 = (cos(rotY), -sin(rotY)) with half-extent halfW
   *   local +Z axis u1 = (sin(rotY),  cos(rotY)) with half-extent halfL
   * Populates `this._satRes` with overlap, normal `(nx, nz)` from B -> A, and contact point `(cx, cz)`.
   */
  private testOBBvsOBB(
    ax: number,
    az: number,
    aSin: number,
    aCos: number,
    aHW: number,
    aHL: number,
    bx: number,
    bz: number,
    bSin: number,
    bCos: number,
    bHW: number,
    bHL: number
  ): boolean {
    const res = this._satRes;
    res.hit = false;

    const dx = ax - bx;
    const dz = az - bz;

    // A's local axes: u0 = (aCos, -aSin), u1 = (aSin, aCos)
    // B's local axes: v0 = (bCos, -bSin), v1 = (bSin, bCos)
    let minOverlap = 1e9;
    let bestNx = 1;
    let bestNz = 0;

    // Axis 1: A's X (aCos, -aSin)
    {
      const dist = dx * aCos - dz * aSin;
      const rB = bHW * Math.abs(bCos * aCos + bSin * aSin) + bHL * Math.abs(bSin * aCos - bCos * aSin);
      const ov = aHW + rB - Math.abs(dist);
      if (ov <= 0) return false;
      minOverlap = ov;
      if (dist < 0) {
        bestNx = -aCos;
        bestNz = aSin;
      } else {
        bestNx = aCos;
        bestNz = -aSin;
      }
    }

    // Axis 2: A's Z (aSin, aCos)
    {
      const dist = dx * aSin + dz * aCos;
      const rB = bHW * Math.abs(bCos * aSin - bSin * aCos) + bHL * Math.abs(bSin * aSin + bCos * aCos);
      const ov = aHL + rB - Math.abs(dist);
      if (ov <= 0) return false;
      if (ov < minOverlap) {
        minOverlap = ov;
        if (dist < 0) {
          bestNx = -aSin;
          bestNz = -aCos;
        } else {
          bestNx = aSin;
          bestNz = aCos;
        }
      }
    }

    // Axis 3: B's X (bCos, -bSin)
    {
      const dist = dx * bCos - dz * bSin;
      const rA = aHW * Math.abs(aCos * bCos + aSin * bSin) + aHL * Math.abs(aSin * bCos - aCos * bSin);
      const ov = rA + bHW - Math.abs(dist);
      if (ov <= 0) return false;
      if (ov < minOverlap) {
        minOverlap = ov;
        if (dist < 0) {
          bestNx = -bCos;
          bestNz = bSin;
        } else {
          bestNx = bCos;
          bestNz = -bSin;
        }
      }
    }

    // Axis 4: B's Z (bSin, bCos)
    {
      const dist = dx * bSin + dz * bCos;
      const rA = aHW * Math.abs(aCos * bSin - aSin * bCos) + aHL * Math.abs(aSin * bSin + aCos * bCos);
      const ov = rA + bHL - Math.abs(dist);
      if (ov <= 0) return false;
      if (ov < minOverlap) {
        minOverlap = ov;
        if (dist < 0) {
          bestNx = -bSin;
          bestNz = -bCos;
        } else {
          bestNx = bSin;
          bestNz = bCos;
        }
      }
    }

    // Compute accurate contact point via 1D support-edge overlap along contact tangent
    const tx = -bestNz;
    const tz = bestNx;

    const aProjN0 = Math.abs(aCos * bestNx - aSin * bestNz);
    const aProjN1 = Math.abs(aSin * bestNx + aCos * bestNz);
    let aMinT = 1e9;
    let aMaxT = -1e9;
    let aDeepN = 0;
    for (let sx = -1; sx <= 1; sx += 2) {
      for (let sz = -1; sz <= 1; sz += 2) {
        const px = ax + sx * aHW * aCos + sz * aHL * aSin;
        const pz = az - sx * aHW * aSin + sz * aHL * aCos;
        // Support toward -normal
        const depthProj = -(px - ax) * bestNx - (pz - az) * bestNz;
        const maxSupportA = aHW * aProjN0 + aHL * aProjN1;
        if (maxSupportA - depthProj <= 0.14) {
          const tVal = px * tx + pz * tz;
          if (tVal < aMinT) aMinT = tVal;
          if (tVal > aMaxT) aMaxT = tVal;
          aDeepN = px * bestNx + pz * bestNz;
        }
      }
    }

    const bProjN0 = Math.abs(bCos * bestNx - bSin * bestNz);
    const bProjN1 = Math.abs(bSin * bestNx + bCos * bestNz);
    let bMinT = 1e9;
    let bMaxT = -1e9;
    let bDeepN = 0;
    for (let sx = -1; sx <= 1; sx += 2) {
      for (let sz = -1; sz <= 1; sz += 2) {
        const px = bx + sx * bHW * bCos + sz * bHL * bSin;
        const pz = bz - sx * bHW * bSin + sz * bHL * bCos;
        // Support toward +normal
        const depthProj = (px - bx) * bestNx + (pz - bz) * bestNz;
        const maxSupportB = bHW * bProjN0 + bHL * bProjN1;
        if (maxSupportB - depthProj <= 0.14) {
          const tVal = px * tx + pz * tz;
          if (tVal < bMinT) bMinT = tVal;
          if (tVal > bMaxT) bMaxT = tVal;
          bDeepN = px * bestNx + pz * bestNz;
        }
      }
    }

    const overlapMinT = Math.max(aMinT, bMinT);
    const overlapMaxT = Math.min(aMaxT, bMaxT);
    const contactT =
      overlapMinT <= overlapMaxT
        ? 0.5 * (overlapMinT + overlapMaxT)
        : aMaxT - aMinT <= bMaxT - bMinT
        ? 0.5 * (aMinT + aMaxT)
        : 0.5 * (bMinT + bMaxT);
    const contactN = 0.5 * (aDeepN + bDeepN);

    res.hit = true;
    res.overlap = minOverlap;
    res.nx = bestNx;
    res.nz = bestNz;
    res.cx = contactN * bestNx + contactT * tx;
    res.cz = contactN * bestNz + contactT * tz;
    return true;
  }

  private resolveCollisions(dt: number) {
    const numCars = PERF_FLAGS.noAI ? Math.min(1, this.cars.length) : this.cars.length;
    const halfW = this.track.roadWidth * 0.5;
    const curbW = this.track.curbWidth ?? 1.7;
    const wallFaceDist = halfW + curbW;
    this.wallSoundCooldown = Math.max(0, this.wallSoundCooldown - dt);
    this.carSoundCooldown = Math.max(0, this.carSoundCooldown - dt);

    let closePlayerBattle = false;
    let closeBattleOpponent: string | undefined;

    const pitConfig = this.getPitConfig();
    const isFreeDriven = (car: CarState) =>
      car.pitPhase === 'none' ||
      car.pitPhase === 'requested' ||
      (car.pitPhase === 'exiting' && car.currentSplineT >= pitConfig.dividerEnd + 0.002);
    const isPitBoxParked = (car: CarState) =>
      car.pitPhase === 'jacking' || car.pitPhase === 'servicing';
    const isPitLaneActive = (car: CarState) =>
      car.pitPhase === 'entering' ||
      (car.pitPhase === 'exiting' && car.currentSplineT < pitConfig.dividerEnd + 0.002);

    const applyWallReflection = (
      carIndex: number,
      wnx: number,
      wnz: number,
      restitution: number,
      minBounce: number
    ): number => {
      const car = this.cars[carIndex];
      const yaw = this.carYaws[carIndex];
      const sinY = Math.sin(yaw);
      const cosY = Math.cos(yaw);
      const vx = sinY * car.speed + cosY * this.carLateralVels[carIndex];
      const vz = cosY * car.speed - sinY * this.carLateralVels[carIndex];

      const wtx = -wnz;
      const wtz = wnx;
      const vN = vx * wnx + vz * wnz;
      const vT = vx * wtx + vz * wtz;

      if (vN < 0) {
        const impactNormalSpeed = -vN;
        const speedMag = Math.max(1e-3, Math.hypot(vx, vz));
        const impactAngleRatio = THREE.MathUtils.clamp(impactNormalSpeed / speedMag, 0, 1);
        const nvN =
          impactNormalSpeed > 2.8
            ? impactNormalSpeed * Math.min(restitution, 0.14)
            : Math.max(Math.min(minBounce, 0.22), impactNormalSpeed * 0.1);
        const angleScrub = 0.04 + 0.34 * impactAngleRatio;
        const scrapeRetention = Math.max(
          0.42,
          1.0 - Math.min(0.42, impactNormalSpeed * 0.018 + angleScrub * 0.5) - 0.35 * dt
        );
        const nvT = vT * scrapeRetention;
        const nvx = nvN * wnx + nvT * wtx;
        const nvz = nvN * wnz + nvT * wtz;
        car.speed = nvx * sinY + nvz * cosY;
        this.carLateralVels[carIndex] = (nvx * cosY - nvz * sinY) * 0.55;
        this.carYawRates[carIndex] *= 0.32;
        return impactNormalSpeed;
      }
      return 0;
    };

    const applyImpactDamage = (
      carIndex: number,
      pushNx: number,
      pushNz: number,
      impactSpeed: number,
      softBarrier: boolean
    ) => {
      const car = this.cars[carIndex];
      if (!car || impactSpeed <= 7.5) return;
      const yaw = this.carYaws[carIndex];
      const sinY = Math.sin(yaw);
      const cosY = Math.cos(yaw);
      const noseDot = pushNx * sinY + pushNz * cosY;
      const sideDot = pushNx * cosY - pushNz * sinY;
      const isFrontal = noseDot < -0.3;
      const isRear = noseDot > 0.28;
      const absorb = softBarrier ? 0.56 : 1.0;
      const baseDmg = Math.min(16, (impactSpeed - 5.5) * 0.34 * absorb);
      const wingDmg = baseDmg * (isFrontal ? 1.25 : 0.42);
      const rearWingDmg = baseDmg * (isRear ? 1.28 : isFrontal ? 0.18 : 0.48);
      const suspDmg = baseDmg * (!isFrontal && !isRear ? 1.25 : 0.68);
      const chassisDmg = baseDmg * (isFrontal ? 0.65 : 1.12);

      car.frontWingHealth = Math.max(15, car.frontWingHealth - wingDmg);
      car.rearWingHealth = Math.max(15, car.rearWingHealth - rearWingDmg);
      car.suspensionHealth = Math.max(20, car.suspensionHealth - suspDmg);
      car.chassisHealth = Math.max(20, car.chassisHealth - chassisDmg);

      if (impactSpeed > 11.5) {
        const tireShock = Math.min(2.8, (impactSpeed - 9.5) * 0.14 * absorb);
        if (isFrontal) {
          car.wheels.flWear = Math.max(5, car.wheels.flWear - tireShock);
          car.wheels.frWear = Math.max(5, car.wheels.frWear - tireShock);
        } else if (isRear) {
          car.wheels.rlWear = Math.max(5, car.wheels.rlWear - tireShock * 0.95);
          car.wheels.rrWear = Math.max(5, car.wheels.rrWear - tireShock * 0.95);
        } else if (sideDot > 0) {
          // Impact pushing +local X means right side struck barrier/car
          car.wheels.frWear = Math.max(5, car.wheels.frWear - tireShock * 1.1);
          car.wheels.rrWear = Math.max(5, car.wheels.rrWear - tireShock * 1.0);
        } else {
          car.wheels.flWear = Math.max(5, car.wheels.flWear - tireShock * 1.1);
          car.wheels.rlWear = Math.max(5, car.wheels.rlWear - tireShock * 1.0);
        }
        car.tireWear =
          (car.wheels.flWear + car.wheels.frWear + car.wheels.rlWear + car.wheels.rrWear) * 0.25;
      }

      if (
        car.isPlayer &&
        this.damageWarnCooldown <= 0 &&
        (car.frontWingHealth < 62 ||
          car.rearWingHealth < 62 ||
          car.suspensionHealth < 64 ||
          car.chassisHealth < 66)
      ) {
        this.damageWarnCooldown = 22;
        this.onRaceEvent?.(
          'pit',
          '⚠️ Danos no carro! Pare nos boxes para reparar asas, suspensão e pneus.'
        );
      }
    };

    const resolveWallsAndStructures = (i: number, allowFX: boolean) => {
      const carA = this.cars[i];
      if (!carA || isPitBoxParked(carA)) return;

      const compA = this.carMeshComponents[i];
      const posA = compA.root.position;
      const dimsA = this.carDims[i] ?? { halfW: 0.99, halfL: 2.32, mass: 75, inertia: 176, broadR: 2.53 };

      const tA = this.findClosestSplineT(posA, carA.currentSplineT);
      carA.currentSplineT = tA;
      sampleTrackFrameInto(
        this.track,
        tA,
        this._framePt,
        this._frameTan,
        this._frameRight,
        this._frameNorm
      );

      const yawA = this.carYaws[i];
      const sinA = Math.sin(yawA);
      const cosA = Math.cos(yawA);
      const trackYaw = Math.atan2(this._frameTan.x, this._frameTan.z);
      const relYaw = yawA - trackYaw;
      // Oriented lateral half-extent of car chassis relative to track wall normal
      const extLat =
        Math.abs(Math.cos(relYaw)) * dimsA.halfW + Math.abs(Math.sin(relYaw)) * dimsA.halfL;

      const latOffset = this._tmpVecA.subVectors(posA, this._framePt).dot(this._frameRight);
      const pitMetrics = this.getPitMetrics(tA);

      const runoffA = sampleTrackRunoff(this.track, tA);
      let minLat = -(wallFaceDist + runoffA.left) + extLat;
      let corridorMaxLat = wallFaceDist + runoffA.right - extLat;

      if (pitMetrics.inEntryOpening || pitMetrics.inExitOpening) {
        minLat = Math.min(minLat, pitMetrics.outerBarrierLat + extLat);
      } else if (pitMetrics.inDividerZone) {
        const divThreshold =
          pitMetrics.dividerLat - (tA > pitConfig.dividerStart + 0.003 ? 0.18 : 0);
        if (latOffset < divThreshold) {
          minLat = pitMetrics.outerBarrierLat + extLat;
          corridorMaxLat = Math.max(minLat, pitMetrics.dividerLat - 0.24 - extLat);
        } else {
          minLat = Math.min(corridorMaxLat, pitMetrics.dividerLat + 0.24 + extLat);
        }
      }

      // 1) Pit divider nose crash attenuators (OBB vs circle at dividerStart & dividerEnd)
      if (tA >= pitConfig.entryOpenStart && tA <= pitConfig.exitOpenEnd) {
        const noseTs = [pitConfig.dividerStart, pitConfig.dividerEnd];
        const noseRadius = 0.42;
        for (let nIdx = 0; nIdx < noseTs.length; nIdx++) {
          sampleTrackFrameInto(
            this.track,
            noseTs[nIdx],
            this._otherFramePt,
            this._otherFrameTan,
            this._otherFrameRight,
            this._otherFrameNorm
          );
          const nMetrics = this.getPitMetrics(noseTs[nIdx]);
          const nxPt = this._otherFramePt.x + this._otherFrameRight.x * nMetrics.dividerLat;
          const nzPt = this._otherFramePt.z + this._otherFrameRight.z * nMetrics.dividerLat;

          const relX = nxPt - posA.x;
          const relZ = nzPt - posA.z;
          const localX = relX * cosA - relZ * sinA;
          const localZ = relX * sinA + relZ * cosA;
          const clampedX = THREE.MathUtils.clamp(localX, -dimsA.halfW, dimsA.halfW);
          const clampedZ = THREE.MathUtils.clamp(localZ, -dimsA.halfL, dimsA.halfL);
          const diffX = localX - clampedX;
          const diffZ = localZ - clampedZ;
          const distSq = diffX * diffX + diffZ * diffZ;

          if (distSq < noseRadius * noseRadius) {
            let pushLX = 0;
            let pushLZ = 0;
            if (distSq > 1e-6) {
              const dist = Math.sqrt(distSq);
              const pen = noseRadius - dist + 0.02;
              pushLX = -(diffX / dist) * pen;
              pushLZ = -(diffZ / dist) * pen;
            } else {
              pushLZ = localZ >= 0 ? -(dimsA.halfL + noseRadius) : dimsA.halfL + noseRadius;
            }
            const pushWX = pushLX * cosA + pushLZ * sinA;
            const pushWZ = -pushLX * sinA + pushLZ * cosA;
            const pLen = Math.hypot(pushWX, pushWZ) || 1;
            posA.x += pushWX;
            posA.z += pushWZ;
            const pNx = pushWX / pLen;
            const pNz = pushWZ / pLen;
            const impactN = applyWallReflection(i, pNx, pNz, 0.25, 0.5);
            if (!carA.isPlayer) this.aiImpactTimers[i] = 0.45;
            if (allowFX) {
              this.particles.emitImpactSparks(posA, 5);
              if (impactN > 7.5) {
                applyImpactDamage(i, pNx, pNz, impactN, false);
                this.particles.spawnDebris(posA, carA.color, 3);
              }
              if (carA.isPlayer && this.wallSoundCooldown <= 0) {
                soundManager.playCollision(THREE.MathUtils.clamp(impactN / 28, 0.4, 0.95));
                this.wallSoundCooldown = 0.25;
                if (impactN > 10) this.onRaceEvent?.('error', 'Impacto na divisão dos boxes!');
              }
            }
          }
        }
      }

      // 2) Guardrail & Concrete Pit Wall Containment with Normal Velocity Reflection
      const clampedAfterWall = THREE.MathUtils.clamp(latOffset, minLat, corridorMaxLat);
      if (Math.abs(latOffset - clampedAfterWall) > 0.0005) {
        const correction = clampedAfterWall - latOffset;
        posA.addScaledVector(this._frameRight, correction);
        const bankedFloorY =
          this._framePt.y + this._frameRight.y * clampedAfterWall + 0.14;
        if (Number.isFinite(bankedFloorY) && posA.y < bankedFloorY) {
          posA.y = bankedFloorY;
        }
        const signWall = correction > 0 ? 1 : -1;
        const wnx = this._frameRight.x * signWall;
        const wnz = this._frameRight.z * signWall;

        const impactN = applyWallReflection(i, wnx, wnz, 0.14, 0.18);

        // Smooth self-aligning deflection along wall tangent without excessive spinout
        const yawDiff = Math.atan2(Math.sin(trackYaw - yawA), Math.cos(trackYaw - yawA));
        this.carYaws[i] += yawDiff * Math.min(0.75, 4.4 * dt + (impactN > 5.5 ? 0.22 : 0.06));
        this.carYawRates[i] *= 0.24;
        this.carLateralVels[i] *= 0.45;
        if (!carA.isPlayer && impactN > 3.2) this.aiImpactTimers[i] = 0.4;

        if (allowFX) {
          const effWallImpact = Math.max(
            impactN,
            Math.abs(carA.speed) > 20 && impactN > 2.8 ? Math.abs(carA.speed) * 0.28 : 0
          );
          if (effWallImpact > 6.2) {
            applyImpactDamage(i, wnx, wnz, effWallImpact, false);
            if (impactN > 7.5) {
              this.particles.spawnDebris(posA, carA.color, 3);
            }
            if (carA.isPlayer && impactN > 11 && this.wallSoundCooldown <= 0) {
              this.onRaceEvent?.('error', 'Toque forte no guard-rail!');
            }
          }
          if (Math.abs(carA.speed) > 9 || impactN > 2.5) {
            this.particles.emitImpactSparks(posA, impactN > 9 ? 5 : 2);
          }
          if (carA.isPlayer && this.wallSoundCooldown <= 0 && (impactN > 2.0 || Math.abs(carA.speed) > 12)) {
            soundManager.playCollision(THREE.MathUtils.clamp(impactN / 20, 0.32, 0.9));
            this.wallSoundCooldown = 0.24;
          }
        }
      }

      // 3) Solid OBB-vs-OBB & OBB-vs-Circle collision check against buildings, trees, shrubs, TecPro, tire barriers, arches & trackside objects
      const colliders = this.track.buildingColliders;
      if (colliders && colliders.length > 0) {
        const curSinA = Math.sin(this.carYaws[i]);
        const curCosA = Math.cos(this.carYaws[i]);
        for (let bIdx = 0; bIdx < colliders.length; bIdx++) {
          const b = colliders[bIdx];
          if (
            b.y !== undefined &&
            (posA.y < b.y - 3.0 || posA.y > b.y + b.height + 1.5)
          ) {
            continue;
          }
          const dx = posA.x - b.x;
          const dz = posA.z - b.z;
          const broadR = b.radius + dimsA.broadR + 0.35;
          if (dx * dx + dz * dz > broadR * broadR) continue;

          let overlap = 0;
          let nx = 0;
          let nz = 0;
          let cx = b.x;
          let cz = b.z;

          if (b.isCircle) {
            const relX = b.x - posA.x;
            const relZ = b.z - posA.z;
            const localX = relX * curCosA - relZ * curSinA;
            const localZ = relX * curSinA + relZ * curCosA;
            const clampedX = THREE.MathUtils.clamp(localX, -dimsA.halfW, dimsA.halfW);
            const clampedZ = THREE.MathUtils.clamp(localZ, -dimsA.halfL, dimsA.halfL);
            const diffX = localX - clampedX;
            const diffZ = localZ - clampedZ;
            const distSq = diffX * diffX + diffZ * diffZ;
            if (distSq >= b.radius * b.radius) continue;

            let pushLX = 0;
            let pushLZ = 0;
            if (distSq > 1e-6) {
              const dist = Math.sqrt(distSq);
              overlap = b.radius - dist;
              pushLX = -(diffX / dist);
              pushLZ = -(diffZ / dist);
            } else {
              const penX = dimsA.halfW - Math.abs(localX);
              const penZ = dimsA.halfL - Math.abs(localZ);
              if (penX < penZ) {
                overlap = penX + b.radius;
                pushLX = localX >= 0 ? -1 : 1;
              } else {
                overlap = penZ + b.radius;
                pushLZ = localZ >= 0 ? -1 : 1;
              }
            }
            nx = pushLX * curCosA + pushLZ * curSinA;
            nz = -pushLX * curSinA + pushLZ * curCosA;
            const nLen = Math.hypot(nx, nz) || 1;
            nx /= nLen;
            nz /= nLen;
            cx = posA.x + (clampedX * curCosA + clampedZ * curSinA);
            cz = posA.z + (-clampedX * curSinA + clampedZ * curCosA);
          } else {
            const hit = this.testOBBvsOBB(
              posA.x,
              posA.z,
              curSinA,
              curCosA,
              dimsA.halfW,
              dimsA.halfL,
              b.x,
              b.z,
              Math.sin(b.rotY),
              Math.cos(b.rotY),
              b.halfW,
              b.halfD
            );
            if (!hit) continue;
            overlap = this._satRes.overlap;
            nx = this._satRes.nx;
            nz = this._satRes.nz;
            cx = this._satRes.cx;
            cz = this._satRes.cz;
          }

          posA.x += nx * (overlap + 0.015);
          posA.z += nz * (overlap + 0.015);

          const isSoftShrub =
            b.label === 'Arbusto' || b.label === 'Cone de Segurança';
          const isSoftBarrier =
            isSoftShrub ||
            b.label?.includes('TecPro') ||
            b.label?.includes('Pneus');
          const impactN = applyWallReflection(
            i,
            nx,
            nz,
            isSoftShrub ? 0.08 : isSoftBarrier ? 0.12 : 0.18,
            isSoftShrub ? 0.15 : 0.22
          );

          // Glancing angular kick damped cleanly so hitting a wall never spins the car violently
          if (impactN > 3.2) {
            const rx = cx - posA.x;
            const rz = cz - posA.z;
            const torq = (rz * nx - rx * nz) * Math.min(1.2, impactN * 0.055);
            this.carYawRates[i] = THREE.MathUtils.clamp(
              this.carYawRates[i] * 0.35 + torq * (isSoftShrub ? 0.2 : 0.32),
              -1.8,
              1.8
            );
            if (!carA.isPlayer) this.aiImpactTimers[i] = 0.55;
          }

          if (allowFX) {
            this.particles.emitImpactSparks(
              this._tmpVecB.set(cx, posA.y + 0.35, cz),
              isSoftBarrier ? 3 : 6
            );
            if (impactN > (isSoftShrub ? 12.5 : 7.5)) {
              applyImpactDamage(i, nx, nz, impactN, !!isSoftBarrier);
              if (!isSoftBarrier) this.particles.spawnDebris(posA, carA.color, 3);
            }
            if (carA.isPlayer && this.wallSoundCooldown <= 0) {
              soundManager.playCollision(THREE.MathUtils.clamp(impactN / 24, 0.32, 0.95));
              this.wallSoundCooldown = 0.26;
              if (impactN > (isSoftShrub ? 13 : 8)) {
                this.onRaceEvent?.('error', `Impacto em ${b.label || 'barreira externa'}!`);
              }
            }
          }
        }
      }
    };

    // Initial wall & structure containment + water barrels
    for (let i = 0; i < numCars; i++) {
      const carA = this.cars[i];
      if (!carA || isPitBoxParked(carA)) continue;

      resolveWallsAndStructures(i, !isPitLaneActive(carA));

      // Soft deformable water barrel barriers along corner escape shoulders
      if (this.track.waterBarrels?.length && !isPitLaneActive(carA)) {
        const posA = this.carMeshComponents[i].root.position;
        for (let b = 0; b < this.track.waterBarrels.length; b++) {
          const wb = this.track.waterBarrels[b];
          if (wb.hit) continue;
          const dx = posA.x - wb.x;
          const dz = posA.z - wb.z;
          const r = wb.radius + (this.carDims[i]?.halfW ?? 1.0) + 0.35;
          if (dx * dx + dz * dz < r * r) {
            wb.hit = true;
            const outDir = this._tmpVecA.set(wb.x - posA.x, 0, wb.z - posA.z);
            if (outDir.lengthSq() < 0.001) outDir.set(1, 0, 0);
            else outDir.normalize();
            const spd = Math.max(8, Math.abs(carA.speed) * 0.45);
            wb.hitVelocity = {
              x: outDir.x * spd,
              y: 4.5 + Math.random() * 2.5,
              z: outDir.z * spd,
            };
            carA.speed *= 0.86;
            this.particles.emitWaterSplash(posA, 16);
            if (carA.isPlayer) {
              soundManager.playWaterSplash(1.1);
            }
          }
        }
      }
    }

    // Multi-iteration 2D OBB SAT car-to-car collision solver (3 iterations prevent pack overlaps)
    const SOLVER_ITERS = 3;
    for (let iter = 0; iter < SOLVER_ITERS; iter++) {
      for (let i = 0; i < numCars; i++) {
        const carA = this.cars[i];
        if (!carA || isPitBoxParked(carA)) continue;

        const posA = this.carMeshComponents[i].root.position;
        const dimsA = this.carDims[i] ?? { halfW: 0.99, halfL: 2.32, mass: 75, inertia: 176, broadR: 2.53 };
        const aFree = isFreeDriven(carA);

        for (let j = i + 1; j < numCars; j++) {
          const carB = this.cars[j];
          if (!carB || isPitBoxParked(carB)) continue;
          // Inside pit lane speed-limited queue, headway controller keeps cars cleanly spaced
          if (isPitLaneActive(carA) && isPitLaneActive(carB)) continue;

          const posB = this.carMeshComponents[j].root.position;
          if (Math.abs(posA.y - posB.y) > 1.85) continue;

          const dxAB = posA.x - posB.x;
          const dzAB = posA.z - posB.z;
          const distSq = dxAB * dxAB + dzAB * dzAB;

          if (iter === 0 && (i === 0 || j === 0) && distSq < 38.44 && Math.abs(this.cars[0].speed) > 25) {
            closePlayerBattle = true;
            const rival = i === 0 ? carB : carA;
            closeBattleOpponent = rival.name.replace(' (Você)', '');
          }

          const dimsB = this.carDims[j] ?? { halfW: 0.99, halfL: 2.32, mass: 75, inertia: 176, broadR: 2.53 };
          const maxBroad = dimsA.broadR + dimsB.broadR + 0.3;
          if (distSq > maxBroad * maxBroad) continue;

          const sinA = Math.sin(this.carYaws[i]);
          const cosA = Math.cos(this.carYaws[i]);
          const sinB = Math.sin(this.carYaws[j]);
          const cosB = Math.cos(this.carYaws[j]);

          if (
            !this.testOBBvsOBB(
              posA.x,
              posA.z,
              sinA,
              cosA,
              dimsA.halfW,
              dimsA.halfL,
              posB.x,
              posB.z,
              sinB,
              cosB,
              dimsB.halfW,
              dimsB.halfL
            )
          ) {
            continue;
          }

          const { overlap, nx, nz, cx, cz } = this._satRes;
          const bFree = isFreeDriven(carB);
          const mA = dimsA.mass;
          const mB = dimsB.mass;
          const invMA = aFree ? 1 / mA : 0;
          const invMB = bFree ? 1 / mB : 0;
          const invMSum = invMA + invMB;
          if (invMSum <= 0) continue;

          // 1) Solid positional separation with tiny 4mm anti-tunneling cushion
          const sep = overlap + 0.004;
          if (aFree) {
            const shareA = invMA / invMSum;
            posA.x += nx * sep * shareA;
            posA.z += nz * sep * shareA;
          }
          if (bFree) {
            const shareB = invMB / invMSum;
            posB.x -= nx * sep * shareB;
            posB.z -= nz * sep * shareB;
          }

          // 2) Exact Contact-Point Velocity & Rotational Impulse (Normal + Coulomb Rub Friction)
          const vAx = sinA * carA.speed + cosA * this.carLateralVels[i];
          const vAz = cosA * carA.speed - sinA * this.carLateralVels[i];
          const vBx = sinB * carB.speed + cosB * this.carLateralVels[j];
          const vBz = cosB * carB.speed - sinB * this.carLateralVels[j];

          const rAx = cx - posA.x;
          const rAz = cz - posA.z;
          const rBx = cx - posB.x;
          const rBz = cz - posB.z;

          const wA = aFree ? this.carYawRates[i] : 0;
          const wB = bFree ? this.carYawRates[j] : 0;
          const vAxC = vAx + wA * rAz;
          const vAzC = vAz - wA * rAx;
          const vBxC = vBx + wB * rBz;
          const vBzC = vBz - wB * rBx;

          const rvx = vAxC - vBxC;
          const rvz = vAzC - vBzC;
          const vRelN = rvx * nx + rvz * nz;

          if (vRelN < 0) {
            const closingSpeed = -vRelN;
            const invIA = aFree ? 1 / dimsA.inertia : 0;
            const invIB = bFree ? 1 / dimsB.inertia : 0;

            const rnA = rAz * nx - rAx * nz;
            const rnB = rBz * nx - rBx * nz;
            const denomN = invMSum + rnA * rnA * invIA + rnB * rnB * invIB;

            const restitution = closingSpeed < 5.5 ? 0.2 : 0.32;
            const jn = (-(1 + restitution) * vRelN) / Math.max(1e-5, denomN);

            // Tangential Coulomb friction for realistic side-to-side rubbing
            const tx = -nz;
            const tz = nx;
            const vRelT = rvx * tx + rvz * tz;
            const rtA = rAz * tx - rAx * tz;
            const rtB = rBz * tx - rBx * tz;
            const denomT = invMSum + rtA * rtA * invIA + rtB * rtB * invIB;
            const jtRaw = -vRelT / Math.max(1e-5, denomT);
            const mu = 0.24;
            const maxJt = mu * jn;
            const jt = THREE.MathUtils.clamp(jtRaw, -maxJt, maxJt);

            const impX = jn * nx + jt * tx;
            const impZ = jn * nz + jt * tz;

            if (aFree) {
              const nvAx = vAx + impX * invMA;
              const nvAz = vAz + impZ * invMA;
              carA.speed = nvAx * sinA + nvAz * cosA;
              this.carLateralVels[i] = nvAx * cosA - nvAz * sinA;
              const torqA = rAz * impX - rAx * impZ;
              this.carYawRates[i] = THREE.MathUtils.clamp(
                this.carYawRates[i] + torqA * invIA * 0.72,
                -3.8,
                3.8
              );
              if (!carA.isPlayer) this.aiImpactTimers[i] = 0.55;
            }
            if (bFree) {
              const nvBx = vBx - impX * invMB;
              const nvBz = vBz - impZ * invMB;
              carB.speed = nvBx * sinB + nvBz * cosB;
              this.carLateralVels[j] = nvBx * cosB - nvBz * sinB;
              const torqB = -(rBz * impX - rBx * impZ);
              this.carYawRates[j] = THREE.MathUtils.clamp(
                this.carYawRates[j] + torqB * invIB * 0.72,
                -3.8,
                3.8
              );
              if (!carB.isPlayer) this.aiImpactTimers[j] = 0.55;
            }

            if (iter === 0) {
              const impactMag = Math.hypot(rvx, rvz);
              if (closingSpeed > 9.0) {
                applyImpactDamage(i, nx, nz, closingSpeed * 0.9, false);
                applyImpactDamage(j, -nx, -nz, closingSpeed * 0.9, false);
                const sparkPos = this._tmpVecB.set(cx, 0.5 * (posA.y + posB.y) + 0.35, cz);
                this.particles.spawnDebris(sparkPos, carA.color, 4);

                if (closingSpeed > 21 && this.flagCooldown <= 0) {
                  this.flagCooldown = 26;
                  const severe = closingSpeed > 30;
                  this.setRaceFlag(
                    severe ? 'vsc' : 'yellow',
                    severe ? 9.5 : 6.5,
                    severe
                      ? 'Virtual Safety Car acionado após forte colisão na pista!'
                      : 'Bandeira amarela no setor após toque entre carros!'
                  );
                  if (carA.isPlayer || carB.isPlayer) {
                    this.playerCrashes += 1;
                    const opp = (carA.isPlayer ? carB : carA).name.replace(' (Você)', '');
                    this.onRaceEvent?.('crash', 'Colisão forte roda a roda!', {
                      playerName: this.cars[0]?.name.replace(' (Você)', ''),
                      opponentName: opp,
                      rank: this.cars[0]?.finishPosition,
                    });
                  }
                }
              }

              if (impactMag > 2.5) {
                const sparkPos = this._tmpVecB.set(cx, 0.5 * (posA.y + posB.y) + 0.32, cz);
                this.particles.emitImpactSparks(sparkPos, closingSpeed > 12 ? 7 : 3);
              }

              if ((carA.isPlayer || carB.isPlayer) && this.carSoundCooldown <= 0) {
                soundManager.playCollision(THREE.MathUtils.clamp(closingSpeed / 22, 0.38, 1.0));
                this.carSoundCooldown = 0.14;
              }
            }
          }
        }
      }

      // Re-clamp against walls & structures after each separation pass so pushback never clips barriers
      for (let k = 0; k < numCars; k++) {
        resolveWallsAndStructures(k, false);
      }
    }

    if (closePlayerBattle && this.battleCooldown <= 0 && !this.isRaceFinished) {
      this.battleCooldown = 14;
      this.onRaceEvent?.('battle', 'Disputa intensa lado a lado na pista!', {
        playerName: this.cars[0]?.name.replace(' (Você)', ''),
        opponentName: closeBattleOpponent,
        rank: this.cars[0]?.finishPosition,
        lap: this.cars[0]?.currentLap,
        totalLaps: this.raceLaps,
      });
    }
  }

  private updateRaceRankings(dt: number) {
    const numCars = this.cars.length;

    for (let i = 0; i < numCars; i++) {
      const car = this.cars[i];
      const comp = this.carMeshComponents[i];
      const prevT = car.lastSplineT;

      const newT = this.findClosestSplineT(comp.root.position, car.currentSplineT);
      const rawDeltaT = newT - prevT;

      // Signed wrap detection prevents reversing over start/finish from jumping ranks or faking laps
      const crossedForward = prevT > 0.78 && newT < 0.22;
      const crossedBackward = prevT < 0.22 && newT > 0.78;
      let signedDeltaT = rawDeltaT;

      if (crossedForward) {
        this.carSignedLaps[i] = (this.carSignedLaps[i] ?? 0) + 1;
        signedDeltaT = (1 - prevT) + newT;
        const signedLapNow = this.carSignedLaps[i];

        const distBeforeLine = Math.max(0, 1 - prevT);
        const distAfterLine = Math.max(0, newT);
        const totalSpan = distBeforeLine + distAfterLine;
        const crossFrac =
          totalSpan > 1e-6 ? THREE.MathUtils.clamp(distBeforeLine / totalSpan, 0, 1) : 0.5;
        const postCrossDt = dt * (1 - crossFrac);
        const exactLapTime = Math.max(0.05, car.currentLapTime - postCrossDt);
        const exactTotalTime = Math.max(0.05, car.totalTime - postCrossDt);

        if (car.currentLap === 0 && signedLapNow === 1 && (this.carHighestLapStarted[i] ?? 0) === 0) {
          car.currentLap = 1;
          this.carHighestLapStarted[i] = 1;
          this.carLapPeakMidPassed[i] = false;
          car.currentLapTime = postCrossDt;
          if (car.isPlayer) {
            this.playerCurrentLapSplits.fill(-1);
            this.playerLastSplitBucket = -1;
          }
        } else if (
          car.currentLap >= 1 &&
          signedLapNow > (this.carHighestLapStarted[i] ?? 0) &&
          this.carLapPeakMidPassed[i]
        ) {
          if (car.currentLap < this.raceLaps) {
            if (car.isPlayer) {
              const lastVal =
                this.playerLastSplitBucket >= 0
                  ? this.playerCurrentLapSplits[this.playerLastSplitBucket]
                  : 0;
              for (let b = Math.max(0, this.playerLastSplitBucket + 1); b < this.SPLIT_BUCKETS; b++) {
                this.playerCurrentLapSplits[b] =
                  lastVal +
                  ((exactLapTime - lastVal) * (b - this.playerLastSplitBucket)) /
                    Math.max(1, this.SPLIT_BUCKETS - this.playerLastSplitBucket);
              }
              if (exactLapTime < car.bestLapTime) {
                this.playerBestLapSplits = [...this.playerCurrentLapSplits];
              }
              this.playerCurrentLapSplits.fill(-1);
              this.playerLastSplitBucket = -1;
            }
            car.currentLap++;
            this.carHighestLapStarted[i] = car.currentLap;
            this.carLapPeakMidPassed[i] = false;
            car.lapTimes.push(exactLapTime);
            if (exactLapTime < car.bestLapTime) {
              car.bestLapTime = exactLapTime;
              if (car.isPlayer) {
                const pLabel = car.name.replace(' (Você)', '');
                this.onRaceEvent?.('best_lap', `⚡ Volta Mais Rápida de ${pLabel}!`, {
                  playerName: pLabel,
                  rank: car.finishPosition,
                  lap: car.currentLap,
                  totalLaps: this.raceLaps,
                });
              }
            }
            car.currentLapTime = postCrossDt;

            if (car.isPlayer) {
              soundManager.playLapComplete();
              if (car.currentLap === this.raceLaps) {
                this.onRaceEvent?.('final_lap', '🏁 Última Volta!', {
                  playerName: car.name.replace(' (Você)', ''),
                  rank: car.finishPosition,
                  lap: car.currentLap,
                  totalLaps: this.raceLaps,
                });
                this.crowdCelebrationTimer = 3.2;
                soundManager.playCrowdCheer();
                this.emitGrandstandCelebrationSmoke();
              }
            }
          } else if (!car.finished) {
            car.finished = true;
            car.lapTimes.push(exactLapTime);
            if (exactLapTime < car.bestLapTime) {
              car.bestLapTime = exactLapTime;
              if (car.isPlayer) {
                this.playerBestLapSplits = [...this.playerCurrentLapSplits];
              }
            }
            car.totalTime = exactTotalTime;
            this.finishedCarsCount += 1;
            this.carFinishOrders[i] = this.finishedCarsCount;
            this.carFinishTimesExact[i] = exactTotalTime;

            if (car.isPlayer) {
              this.isRaceFinished = true;
              this.crowdCelebrationTimer = 6.0;
              this.emitGrandstandCelebrationSmoke();
              soundManager.playVictoryFanfare();
            }
          }
        }
      } else if (crossedBackward) {
        this.carSignedLaps[i] = (this.carSignedLaps[i] ?? 0) - 1;
        signedDeltaT = -(prevT + (1 - newT));
      }

      if (
        car.currentLap >= 1 &&
        !car.finished &&
        this.carSignedLaps[i] === car.currentLap &&
        newT >= 0.35 &&
        newT <= 0.72
      ) {
        this.carLapPeakMidPassed[i] = true;
      }

      car.lastSplineT = newT;
      car.currentSplineT = newT;

      if (car.isPlayer) {
        if (car.currentLap >= 1 && !car.finished && this.carSignedLaps[i] === car.currentLap) {
          const newBucket = Math.min(
            this.SPLIT_BUCKETS - 1,
            Math.max(0, Math.floor(newT * this.SPLIT_BUCKETS))
          );
          if (this.playerLastSplitBucket < 0) {
            if (newBucket < 25) {
              for (let b = 0; b <= newBucket; b++) {
                this.playerCurrentLapSplits[b] =
                  newBucket === 0 ? car.currentLapTime : (car.currentLapTime * b) / newBucket;
              }
              this.playerLastSplitBucket = newBucket;
            }
          } else if (newBucket > this.playerLastSplitBucket && newBucket - this.playerLastSplitBucket < 35) {
            const startBucket = this.playerLastSplitBucket;
            const startTime = Math.max(0, this.playerCurrentLapSplits[startBucket]);
            const span = newBucket - startBucket;
            for (let b = startBucket + 1; b <= newBucket; b++) {
              this.playerCurrentLapSplits[b] =
                startTime + ((car.currentLapTime - startTime) * (b - startBucket)) / span;
            }
            this.playerLastSplitBucket = newBucket;
          }
        }

        if (
          car.bestLapTime < 9999 &&
          this.playerBestLapSplits.length === this.SPLIT_BUCKETS &&
          car.currentLap >= 1
        ) {
          const fIdx = THREE.MathUtils.clamp(newT, 0, 0.9999) * this.SPLIT_BUCKETS;
          const i0 = Math.floor(fIdx);
          const frac = fIdx - i0;
          const t0 =
            this.playerBestLapSplits[i0] >= 0
              ? this.playerBestLapSplits[i0]
              : (i0 / this.SPLIT_BUCKETS) * car.bestLapTime;
          const t1 =
            i0 + 1 < this.SPLIT_BUCKETS
              ? this.playerBestLapSplits[i0 + 1] >= 0
                ? this.playerBestLapSplits[i0 + 1]
                : ((i0 + 1) / this.SPLIT_BUCKETS) * car.bestLapTime
              : car.bestLapTime;
          const refElapsed = t0 + (t1 - t0) * frac;
          car.splitDelta = car.currentLapTime - refElapsed;
        } else {
          car.splitDelta = null;
        }
      }

      if (car.isPlayer && signedDeltaT < -0.02 && signedDeltaT > -0.45 && car.speed > 5) {
        this.wrongWayTimer += dt;
        if (this.wrongWayTimer > 1.0) {
          this.onRaceEvent?.('wrong_way', '⚠️ Atenção: Sentido Contrário!');
          this.wrongWayTimer = 0;
        }
      } else if (car.isPlayer) {
        this.wrongWayTimer = 0;
      }
    }

    const getProgressScore = (idx: number) =>
      (this.carSignedLaps[idx] ?? 0) + this.cars[idx].currentSplineT;

    const nCars = this.cars.length;
    if (this._rankIndices.length !== nCars) {
      this._rankIndices.length = nCars;
      for (let i = 0; i < nCars; i++) this._rankIndices[i] = i;
    } else {
      for (let i = 0; i < nCars; i++) this._rankIndices[i] = i;
    }
    const sortedIndices = this._rankIndices;
    sortedIndices.sort((ia, ib) => {
      const a = this.cars[ia];
      const b = this.cars[ib];
      if (a.finished && !b.finished) return -1;
      if (!a.finished && b.finished) return 1;
      if (a.finished && b.finished) {
        const timeDiff = (this.carFinishTimesExact[ia] ?? a.totalTime) - (this.carFinishTimesExact[ib] ?? b.totalTime);
        if (Math.abs(timeDiff) > 1e-5) return timeDiff;
        return (this.carFinishOrders[ia] || 999) - (this.carFinishOrders[ib] || 999);
      }
      const scoreDiff = getProgressScore(ib) - getProgressScore(ia);
      if (Math.abs(scoreDiff) > 1e-6) return scoreDiff;
      return (this.gridBaseSlots[ia] ?? ia) - (this.gridBaseSlots[ib] ?? ib);
    });

    const leaderIdx = sortedIndices[0] ?? 0;
    const leader = this.cars[leaderIdx];
    const finishLineProgress = this.raceLaps + 1;
    const leaderScore = leader
      ? leader.finished
        ? finishLineProgress
        : getProgressScore(leaderIdx)
      : 0;
    const trackLen = Math.max(200, this.track.trackLength);

    for (let idx = 0; idx < nCars; idx++) {
      const carIdx = sortedIndices[idx];
      const c = this.cars[carIdx];
      c.finishPosition = idx + 1;
      if (idx === 0) {
        c.gapSeconds = 0;
        c.gapText = 'LÍDER';
      } else if (c.finished && leader?.finished) {
        const diff = Math.max(0.01, c.totalTime - leader.totalTime);
        c.gapSeconds = diff;
        c.gapText = `+${diff.toFixed(2)}s`;
      } else if (leader?.finished && !c.finished) {
        const carProg = getProgressScore(carIdx);
        const remLaps = Math.max(0.002, finishLineProgress - carProg);
        const remDistM = remLaps * trackLen;
        const refSpeed = Math.max(18, c.speed * 0.55 + c.maxSpeed * 0.45);
        const elapsedSinceLeader = Math.max(0, this.raceElapsedTime - leader.totalTime);
        const rawGap = Math.max(0.01, elapsedSinceLeader + remDistM / refSpeed);
        c.gapSeconds = rawGap;
        c.gapText = remLaps >= 1.0 ? `+${Math.floor(remLaps)}V` : `+${rawGap.toFixed(2)}s`;
      } else {
        const scoreDiff = Math.max(0, leaderScore - getProgressScore(carIdx));
        if (scoreDiff >= 1.0) {
          const lapsBehind = Math.floor(scoreDiff);
          c.gapSeconds = (scoreDiff * trackLen) / Math.max(20, leader?.maxSpeed * 0.72 || 36);
          c.gapText = `+${lapsBehind}V`;
        } else {
          const distGapM = scoreDiff * trackLen;
          const refSpeed = Math.max(18, ((leader?.speed || 0) + c.speed) * 0.5, c.maxSpeed * 0.58);
          const rawGap = Math.max(0.01, distGapM / refSpeed);
          const smoothGap =
            typeof c.gapSeconds === 'number' && Number.isFinite(c.gapSeconds) && c.totalTime > 1.5
              ? THREE.MathUtils.lerp(c.gapSeconds, rawGap, Math.min(1, dt * 6))
              : rawGap;
          c.gapSeconds = smoothGap;
          c.gapText = `+${smoothGap.toFixed(2)}s`;
        }
      }
    }

    // When the race ends on player's checkered flag, finalize realistic projected finish times for remaining cars
    if (this.isRaceFinished && leader) {
      const leaderTime = leader.totalTime;
      for (let idx = 0; idx < nCars; idx++) {
        const carIdx = sortedIndices[idx];
        const c = this.cars[carIdx];
        if (!c.finished) {
          const carProg = getProgressScore(carIdx);
          const remLaps = Math.max(0.002, finishLineProgress - carProg);
          const remDistM = remLaps * trackLen;
          const refSpeed = Math.max(18, c.speed * 0.55 + c.maxSpeed * 0.45);
          const projectedExtra = remDistM / refSpeed;
          const baseClock = Math.max(leaderTime, this.raceElapsedTime);
          const prevTime = idx > 0 ? this.cars[sortedIndices[idx - 1]].totalTime + 0.03 : leaderTime;
          c.totalTime = Math.max(prevTime, baseClock + projectedExtra);
          const finalGap = Math.max(0.01, c.totalTime - leaderTime);
          c.gapSeconds = finalGap;
          c.gapText = remLaps >= 1.0 ? `+${Math.floor(remLaps)}V` : `+${finalGap.toFixed(2)}s`;
        }
      }
    }

    const playerRank = this.cars[0].finishPosition;
    const pLabel = this.cars[0].name.replace(' (Você)', '');
    if (playerRank < this.prevPlayerRank) {
      if (this.cars[0].totalTime > 2.2 && !this.cars[0].finished) {
        this.playerOvertakes += 1;
      }
      const overtakenCarIdx = sortedIndices[playerRank];
      const overtakenCar = overtakenCarIdx !== undefined ? this.cars[overtakenCarIdx] : undefined;
      const opponentName = overtakenCar ? overtakenCar.name.replace(' (Você)', '') : undefined;
      this.onRaceEvent?.('overtake', `🏁 Ultrapassagem de ${pLabel}! P${playerRank}!`, {
        playerName: pLabel,
        opponentName,
        rank: playerRank,
        lap: this.cars[0].currentLap,
        totalLaps: this.raceLaps,
      });
      this.overtakeZoomTimer = 1.4;
      this.crowdCelebrationTimer = 2.4;
      this.emitGrandstandCelebrationSmoke();
      const now = performance.now();
      if (now - this.lastCheerTime > 4500) {
        soundManager.playCrowdCheer();
        this.lastCheerTime = now;
      }
    }
    this.prevPlayerRank = playerRank;

    // First-corners Lap 1 broadcast trigger
    const pCar = this.cars[0];
    if (
      !this.firstCornersSpoken &&
      pCar.currentLap === 1 &&
      pCar.currentSplineT > 0.06 &&
      pCar.currentSplineT < 0.22 &&
      pCar.totalTime > 3.5
    ) {
      this.firstCornersSpoken = true;
      this.onRaceEvent?.('first_corners', 'Primeira curva emocionante — pelotão compacto!', {
        playerName: pLabel,
        rank: playerRank,
        lap: 1,
        totalLaps: this.raceLaps,
      });
    }

    // Leader fight broadcast trigger when P1 and P2 battle closely
    if (nCars >= 2 && !this.isRaceFinished && this.leaderFightCooldown <= 0) {
      const p1 = this.cars[sortedIndices[0]];
      const p2 = this.cars[sortedIndices[1]];
      const gapT = Math.abs(getProgressScore(sortedIndices[0]) - getProgressScore(sortedIndices[1]));
      if (gapT < 0.032 && (p1.currentLap >= 2 || p1.currentLap === this.raceLaps) && (p1.isPlayer || p2.isPlayer)) {
        this.leaderFightCooldown = 26;
        const leaderOpponent = (p1.isPlayer ? p2 : p1).name.replace(' (Você)', '');
        this.onRaceEvent?.('leader_fight', '🔥 Disputa direta pela liderança!', {
          playerName: pLabel,
          opponentName: leaderOpponent,
          rank: playerRank,
          lap: pCar.currentLap,
          totalLaps: this.raceLaps,
        });
      }
    }
  }

  public emitGrandstandCelebrationSmoke() {
    const colors = ['#22c55e', '#facc15', '#38bdf8'];
    this.track.grandstandPositions.forEach((gp, idx) => {
      this.particles.emitCrowdSmoke(gp, colors[idx % colors.length]);
    });
  }

  private findClosestSplineT(pos: THREE.Vector3, prevT: number): number {
    const samples = this.track.samples;
    const pts = this.track.samplePoints;
    const safePrevT = Number.isFinite(prevT) ? prevT : 0;
    if (!Number.isFinite(pos.x) || !Number.isFinite(pos.y) || !Number.isFinite(pos.z)) {
      return ((safePrevT % 1) + 1) % 1;
    }

    const prevIdx = Math.max(
      0,
      Math.min(samples - 1, Math.round((((safePrevT % 1) + 1) % 1) * samples) % samples)
    );

    let bestIdx = prevIdx;
    let bestScore = Infinity;
    let bestRawDistSq = Infinity;

    // Tight local search window with vertical & continuity tie-breaking prevents cross-snapping across hairpins
    for (let k = -12; k <= 14; k++) {
      const idx = (prevIdx + k + samples) % samples;
      const p = pts[idx];
      const dx = pos.x - p.x;
      const dy = pos.y - p.y;
      const dz = pos.z - p.z;
      const rawDistSq = dx * dx + dy * dy + dz * dz;
      const vertPenalty = Math.abs(dy) > 9 ? 1000 : dy * dy * 2.5;
      const score = dx * dx + dz * dz + vertPenalty + Math.abs(k) * 0.08;
      if (score < bestScore) {
        bestScore = score;
        bestRawDistSq = rawDistSq;
        bestIdx = idx;
      }
    }

    const fallbackThresh = (this.track.roadWidth * 0.5 + 14) ** 2;
    if (bestRawDistSq > fallbackThresh) {
      for (let k = -28; k <= 32; k++) {
        const idx = (prevIdx + k + samples) % samples;
        const p = pts[idx];
        const dx = pos.x - p.x;
        const dy = pos.y - p.y;
        const dz = pos.z - p.z;
        const rawDistSq = dx * dx + dy * dy + dz * dz;
        const score = dx * dx + dz * dz + dy * dy * 4 + Math.abs(k) * 0.08;
        if (score < bestScore) {
          bestScore = score;
          bestRawDistSq = rawDistSq;
          bestIdx = idx;
        }
      }
    }

    if (bestRawDistSq > fallbackThresh * 1.8) {
      bestScore = Infinity;
      for (let idx = 0; idx < samples; idx++) {
        const p = pts[idx];
        const dx = pos.x - p.x;
        const dy = pos.y - p.y;
        const dz = pos.z - p.z;
        const score = dx * dx + dz * dz + dy * dy * 4;
        if (score < bestScore) {
          bestScore = score;
          bestIdx = idx;
        }
      }
    }

    let bestContinuousT = bestIdx / samples;
    let minSegDistSq = Infinity;
    const ab = this._tmpVecA;
    const ap = this._tmpVecB;
    const projPt = this._tmpVecC;

    for (const offset of [-1, 0]) {
      const idxA = (bestIdx + offset + samples) % samples;
      const idxB = (idxA + 1) % samples;
      const A = pts[idxA];
      const B = pts[idxB];
      ab.subVectors(B, A);
      const lenSq = ab.lengthSq();
      let u = 0;
      if (lenSq > 0.00001) {
        ap.subVectors(pos, A);
        const rawU = ap.dot(ab) / lenSq;
        u = Number.isFinite(rawU) ? THREE.MathUtils.clamp(rawU, 0, 1) : 0;
      }
      projPt.copy(A).addScaledVector(ab, u);
      const dSq = projPt.distanceToSquared(pos);
      if (Number.isFinite(dSq) && dSq < minSegDistSq) {
        minSegDistSq = dSq;
        bestContinuousT = (((idxA + u) / samples) % 1 + 1) % 1;
      }
    }

    return Number.isFinite(bestContinuousT) ? bestContinuousT : (((safePrevT % 1) + 1) % 1);
  }

  private alignCarToTrackSurface(
    car: CarState,
    comp: CarMeshComponents,
    yaw: number,
    dt: number,
    allowPitLane: boolean = false
  ) {
    const tAlign0 = performance.now();
    const closestT = this.findClosestSplineT(comp.root.position, car.currentSplineT);
    sampleTrackFrameInto(
      this.track,
      closestT,
      this._alignFramePt,
      this._alignFrameTan,
      this._alignFrameRight,
      this._alignFrameNorm
    );
    const latOffset = this._tmpVecA
      .subVectors(comp.root.position, this._alignFramePt)
      .dot(this._alignFrameRight);
    const halfW = this.track.roadWidth * 0.5;
    const curbW = this.track.curbWidth ?? 1.7;
    const alignRunoff = sampleTrackRunoff(this.track, closestT);
    const pitMetrics = this.getPitMetrics(closestT);
    const inPitSurface =
      allowPitLane ||
      (pitMetrics.inPitZone &&
        latOffset < -(halfW - 0.5) &&
        (!pitMetrics.inDividerZone || latOffset < pitMetrics.dividerLat));
    const maxLeft = inPitSurface
      ? Math.max(
          halfW + curbW + alignRunoff.left + 0.6,
          Math.abs(pitMetrics.outerBarrierLat) + 0.6
        )
      : halfW + curbW + alignRunoff.left + 0.6;
    const maxRight = halfW + curbW + alignRunoff.right + 0.6;
    const clampedLat = THREE.MathUtils.clamp(
      Number.isFinite(latOffset) ? latOffset : 0,
      -maxLeft,
      maxRight
    );

    const onCurbHeight =
      !inPitSurface &&
      Math.abs(clampedLat) > halfW - 0.15 &&
      Math.abs(clampedLat) < halfW + curbW
        ? 0.055
        : 0;
    const alignDyn = !inPitSurface
      ? sampleTrackSurfaceDynamic(this.track, closestT, clampedLat, halfW)
      : null;
    const trackSurfaceY =
      this._alignFramePt.y +
      this._alignFrameRight.y * clampedLat +
      0.014 +
      onCurbHeight +
      (alignDyn ? alignDyn.bumpY : 0);
    const pitDeckSurfaceY = this._alignFramePt.y + 0.032;
    const pitWeight = inPitSurface ? pitMetrics.pitBlend : 0;
    const rawSurfaceY = THREE.MathUtils.lerp(trackSurfaceY, pitDeckSurfaceY, pitWeight);
    const surfaceY = Number.isFinite(rawSurfaceY) ? rawSurfaceY : this._alignFramePt.y + 0.014;

    if (!Number.isFinite(comp.root.position.y) || comp.root.position.y < surfaceY - 0.35) {
      comp.root.position.y = surfaceY;
    } else if (comp.root.position.y < surfaceY) {
      comp.root.position.y = Math.max(
        surfaceY - 0.008,
        THREE.MathUtils.damp(comp.root.position.y, surfaceY, 48, dt)
      );
    } else {
      comp.root.position.y = Math.max(
        surfaceY - 0.008,
        THREE.MathUtils.damp(comp.root.position.y, surfaceY, 34, dt)
      );
    }

    const effNorm = this._tmpVecE.copy(this._alignFrameNorm);
    if (pitWeight > 0.001) {
      effNorm.lerp(this._tmpVecF.set(0, 1, 0), pitWeight);
      if (effNorm.lengthSq() < 1e-6) effNorm.set(0, 1, 0);
      else effNorm.normalize();
    }

    const safeYaw = Number.isFinite(yaw) ? yaw : 0;
    const horizFwd = this._tmpVecA.set(Math.sin(safeYaw), 0, Math.cos(safeYaw));
    const zAxis = this._tmpVecB
      .copy(horizFwd)
      .addScaledVector(effNorm, -horizFwd.dot(effNorm));
    if (zAxis.lengthSq() < 0.0001) zAxis.copy(this._alignFrameTan);
    if (zAxis.lengthSq() < 1e-6) zAxis.set(0, 0, 1);
    else zAxis.normalize();

    const xAxis = this._tmpVecC.crossVectors(effNorm, zAxis);
    if (xAxis.lengthSq() < 1e-6) xAxis.set(1, 0, 0);
    else xAxis.normalize();
    const yAxis = this._tmpVecD.crossVectors(zAxis, xAxis);
    if (yAxis.lengthSq() < 1e-6) yAxis.set(0, 1, 0);
    else yAxis.normalize();
    this._tmpMat.makeBasis(xAxis, yAxis, zAxis);
    this._tmpQuat.setFromRotationMatrix(this._tmpMat);
    const slerpFactor = 1 - Math.exp(-18 * dt);
    comp.root.quaternion.slerp(this._tmpQuat, slerpFactor);
    this.perfBreakdown.terrainMs += performance.now() - tAlign0;
  }

  private getCarForward(comp: CarMeshComponents): THREE.Vector3 {
    return this._tmpFwd.set(0, 0, 1).applyQuaternion(comp.root.quaternion).normalize();
  }

  private emitWheelHubFX(
    comp: CarMeshComponents,
    fwd: THREE.Vector3,
    doSmoke: boolean,
    doEmbers: boolean,
    intensity: number
  ) {
    const flPos = this._tmpVecD
      .copy(comp.wheelFrontLeft.position)
      .applyQuaternion(comp.root.quaternion)
      .add(comp.root.position);
    const frPos = this._tmpVecE
      .copy(comp.wheelFrontRight.position)
      .applyQuaternion(comp.root.quaternion)
      .add(comp.root.position);

    if (doSmoke) {
      this.particles.emitTireLockupSmoke(flPos, fwd, intensity);
      this.particles.emitTireLockupSmoke(frPos, fwd, intensity);
    }
    if (doEmbers) {
      this.particles.emitBrakeEmber(flPos, fwd, intensity);
      this.particles.emitBrakeEmber(frPos, fwd, intensity);
    }
  }

  private syncMeshToState(car: CarState, comp: CarMeshComponents) {
    car.position.x = comp.root.position.x;
    car.position.y = comp.root.position.y;
    car.position.z = comp.root.position.z;
    car.quaternion.x = comp.root.quaternion.x;
    car.quaternion.y = comp.root.quaternion.y;
    car.quaternion.z = comp.root.quaternion.z;
    car.quaternion.w = comp.root.quaternion.w;
  }
}
