import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js';
import {
  CameraMode,
  GameState,
  GameMode,
  PlayerSettings,
  TrackRecord,
  ChampionshipStanding,
  CarState,
  CarCustomization,
  LegendaryChallenge,
  TireCompound,
  PaddockNpcDef,
  PaddockZoneId,
  StoryChapter,
  StoryChapterProgress,
  RaceFlagStatus,
  CustomDriverProfile,
  DriverAttributes,
  CareerEventChoice,
  ContractOffer,
  MyCareerSave,
  CareerTierId,
  CharacterDef,
  CareerRivalState,
  CareerSponsorDeal,
  UserAccount,
  AccountProgressPayload,
  RenderResolutionMetrics,
  PreRaceStrategy,
  RaceWeatherForecast,
  GridOpponentInfo,
  LeaderboardEntry,
  PodiumCeremonyPhase,
  AdvertisingLevel,
  WeatherPreference,
  RainDropsSetting,
} from './types/game';
import {
  CHARACTERS,
  STORY_ERA_CARS,
  TROPHIES,
  animateHumanExpression,
  applyCarVisualProfileToObject,
  buildCar3D,
  buildCreatorF1CockpitPod,
  buildDriverShowcase3D,
  buildRealisticHumanHead,
  buildWalkingCharacter3D,
  drawChampionshipRivalIds,
  resolveChampionshipRivals,
  resolveCharacterDef,
  setCarBuilderVisualProfile,
  setCarTireCompoundVisual,
  solveDriverHandsToWheel,
} from './game/carBuilder';
import { resolveTeamLivery } from './game/teamLiveries';
import { TYRE_COMPOUNDS } from './game/tyreCompounds';
import {
  PilotGlbPoseMode,
  animateGlbPilotRig,
  createCareerPilotGlbRig,
  getCachedCareerPilotGlb,
  getCachedCharacterGlb,
  getCharacterGlbLoadFailureReason,
  hasCareerPilotGlbRecentlyFailed,
  loadCareerPilotGlb,
  logPilotFallback,
  preloadAllCharacterModels,
  syncGlbPilotBoneBindings,
} from './game/pilotGlbLoader';
import { unregisterCharacterLod, updateCharacterLODs } from './game/characterLod';
import {
  buildTrack,
  TrackData,
  TrackGraphicsDetailOptions,
  sampleTrackFrameInto,
  TRACK_THEMES,
} from './game/trackBuilder';
import {
  AtmosphericSkyRig,
  buildOutdoorEnvironmentTexture,
  createGroundTerrainTexture,
} from './game/sceneryArchitecture';
import { ParticleSystem, WeatherMode } from './game/particles';
import { LensDirtController, LensDirtFrameInput } from './game/lensDirtEffect';
import {
  RainDropsOverlayController,
  RainDropsFrameInput,
} from './game/rainDropsOverlay';
import { applyColorGradeMode, createColorGradePass } from './game/colorGradePass';
import {
  COLOR_GRADE,
  DEFAULT_CUSTOM_GRAPHICS,
  GpuCapabilities,
  ResolvedGraphicsProfile,
  STORY_FILM_GRADE,
  detectGpuCapabilities,
  detectRecommendedGridSize,
  normalizeGraphicsQuality,
  resolveDynamicResolutionConfig,
  resolveEffectiveGridSize,
  resolveGraphicsProfile,
  resolveTargetResolution,
} from './game/graphicsProfile';
import { ItemSystem } from './game/itemSystem';
import { PhysicsEngine, InputState } from './game/physicsEngine';
import {
  buildKartIntroWorld,
  buildPaddockHubWorld,
  buildShowroomStudioStage,
  buildStoryChapterCutsceneWorld,
  KartIntroWorld,
  PaddockHubWorld,
  StoryCutsceneWorld,
  StoryWorldBuildOptions,
} from './game/paddockWorld';
import {
  buildOpeningCinematicWorld,
  computeOpeningMirrorRect,
  OpeningCinematicWorld,
  OpeningFrameState,
} from './game/openingCinematic';
import {
  STORY_CHAPTERS,
  STORY_PROLOGUE_ACTS,
  buildLegendaryChallengeRivals,
  buildStoryChapterRivals,
} from './data/storyChapters';
import {
  CAREER_CAR_UPGRADES,
  CAREER_TIERS,
  DEFAULT_CUSTOM_DRIVER,
  OFFICIAL_F1_POINTS_TABLE,
  PostRaceRivalFinishSnapshot,
  SIMULATOR_TRAINING_COST_BY_TIER,
  applyRivalDialogueResponse,
  buildCareerCarCustomization,
  buildCareerCelebration,
  buildCareerPlayerCharDef,
  buildCareerRivalsCharDefs,
  buildCareerSeasonFinalSummary,
  buildConstructorStandings,
  computeCareerAeroUpgradeLevel,
  computeRaceAwards,
  createInitialCareerSave,
  evaluateCareerAchievementsAndObjectives,
  evolveRivalAfterRace,
  formatCredits,
  generateBetweenRaceEvent,
  generateContractOffers,
  generateEngineerPreRaceBriefing,
  generatePaddockNewsBatch,
  generatePostRaceRivalMessages,
  generatePreRaceInterview,
  generateScoutInvites,
  getCarUpgradeCost,
  getDriverFullName,
  getTeamById,
  getTierBaseRacePrize,
  grantCareerXp,
  normalizeCareerSave,
  sortConstructorStandings,
  sortDriverStandings,
  startNewSeasonWithOffer,
} from './data/myCareerData';
import { soundManager } from './audio/soundManager';
import {
  raceNarrator,
  NarratorCaption,
  RECORDED_AUDIO_VOICE_VALUE,
  readNarratorMutedFromStorage,
  readVoicePreferenceFromStorage,
  saveNarratorMutedToStorage,
} from './audio/narrator';
import { resolveStoryCutsceneAudioCandidates } from './data/storyNarration';
import { raceEngineer } from './audio/raceEngineer';
import { HUD } from './components/HUD';
import { VirtualControls } from './components/VirtualControls';
import { MobileLandscapeGuard } from './components/MobileLandscapeGuard';
import { isMobileTouchDevice } from './utils/mobileViewport';
import { MainMenu } from './components/MainMenu';
import { AuthScreen } from './components/AuthScreen';
import { AccountModal } from './components/AccountModal';
import { CareerModesModal } from './components/CareerModesModal';
import { MyCareerCreator, PilotViewPreset } from './components/MyCareerCreator';
import { MyCareerHub } from './components/MyCareerHub';
import { CareerCelebrationModal } from './components/CareerCelebrationModal';
import { RivalSocialOverlay } from './components/RivalSocialOverlay';
import { CharacterSelect, CarCameraAngle } from './components/CharacterSelect';
import { TrackSelect } from './components/TrackSelect';
import { LegendarySelect } from './components/LegendarySelect';
import { StoryOverlay, StoryCinematicPhase } from './components/StoryOverlay';
import { TrophiesModal } from './components/TrophiesModal';
import { PodiumScreen, ActiveCareerPodiumSummary } from './components/PodiumScreen';
import {
  ChampionshipFinalScreen,
  FinalChampionshipSummary,
} from './components/ChampionshipFinalScreen';
import { PreRaceOverlay } from './components/PreRaceOverlay';
import { PitGarageTyreMenu } from './components/PitGarageTyreMenu';
import {
  RACE_START_CONFIG,
  PreRaceGridStage3D,
  PreRaceStagePhase,
  PitGarageTestStage3D,
  PitGarageTestPhase,
  MonopostoPitStopDirector3D,
  PodiumCeremony3D,
  PodiumCameraMode,
  SeasonEndCinematic3D,
  SeasonEndCinematicProgress,
} from './game/raceCeremony';
import { SeasonEndCinematicOverlay } from './components/SeasonEndCinematicOverlay';
import { SettingsModal } from './components/SettingsModal';
import { HowToPlayModal } from './components/HowToPlayModal';
import { RaceLoadingTips, TrackLoadBannerInfo } from './components/RaceLoadingTips';
import { CreditsModal } from './components/CreditsModal';
import { GameLogo } from './components/GameLogo';
import { OpeningCinematicOverlay } from './components/OpeningCinematicOverlay';
import { DebugPerfOverlay, PerfDiagSnapshot } from './components/DebugPerfOverlay';
import {
  applyPerfVisibilityToObject,
  getActivePerfFlagLabels,
  markPerfCategory,
  PERF_FLAGS,
} from './utils/perfFlags';
import { pickRandomRacingTip, RacingTip } from './data/racingTips';
import {
  GUEST_USER_ID,
  buildFreshProgressPayload,
  claimUnclaimedLegacyProgress,
  clearChampionshipProgressFromLocalStorage,
  fetchAccountProgress,
  fetchCurrentUser,
  flushAccountProgressKeepalive,
  getPersistentUserProgress,
  loadChampionshipProgressFromLocalStorage,
  logoutAccount,
  saveAccountProgress,
  saveCachedUserProgress,
  saveChampionshipProgressToLocalStorage,
  syncPendingProgressIfOnline,
} from './services/authService';
import {
  buildLeaderboardEntryFromCareer,
  buildMergedLeaderboard,
} from './data/careerLeaderboard';
import {
  fetchLeaderboardEntries,
  flushPendingLeaderboardSync,
  syncOwnLeaderboardEntry,
} from './services/leaderboardService';
import { Play, Pause, Film, SkipForward, ArrowLeft, Radio, Trophy } from 'lucide-react';

const ALL_TRACK_IDS = [
  'interlagos',
  'monaco',
  'donington',
  'suzuka',
  'monza',
  'silverstone',
  'spa',
  'yas_marina',
  'red_bull_ring',
  'cota',
  'marina_bay',
  'hungaroring',
  'zandvoort',
  'imola',
  'montreal',
  'nurburgring',
];
const BASE_CAR_IDS = CHARACTERS.map((c) => c.id);
const ALL_STORY_CAR_IDS = STORY_ERA_CARS.map((c) => c.id);
const CAMERA_MODES: CameraMode[] = ['chase', 'low_chase', 'cockpit', 'tcam', 'far'];
const OPENING_SESSION_STORAGE_KEY = 'gp_legacy_opening_seen_v1';

const INITIAL_OPENING_FRAME_STATE: OpeningFrameState = {
  elapsedSec: 0,
  phase: 'rain_pack',
  isFirstPerson: false,
  showRearview: false,
  isSennaCloseup: false,
  showCloseupDof: false,
  fadeAlpha: 0,
  showLogo: false,
  finished: false,
  cameraSpeedKmh: 225,
  speedRatio: 0.82,
  buffetIntensity: 0,
};

const DEFAULT_SETTINGS: PlayerSettings = {
  soundVolume: 0.8,
  musicVolume: 0.45,
  sfxVolume: 0.75,
  crowdVolume: 0.75,
  radioVolume: 0.85,
  narratorVolume: 0.85,
  engineVolume: 0.8,
  muted: false,
  narratorMuted: readNarratorMutedFromStorage() ?? false,
  narratorVoiceUri: readVoicePreferenceFromStorage(),
  raceEngineerEnabled: true,
  graphicsQuality: 'auto',
  fpsLimit: 60,
  resolutionPreset: 'auto',
  dynamicResolution: true,
  dynamicResolutionMode: 'balanced',
  customGraphics: { ...DEFAULT_CUSTOM_GRAPHICS },
  advertisingLevel: readAdvertisingLevelFromStorage() ?? 'high',
  gridSize: 'auto',
  touchControls: isMobileTouchDevice(),
  showPedalsAlways: true,
  pedalSize: 1.0,
  pedalOpacity: 0.72,
  pedalBottomOffset: 22,
  cameraMode: 'chase',
  cameraSpeedEffects: true,
  rainDropsOnScreen: readRainDropsFromStorage() ?? 'high',
  storyFilmFilter: true,
  difficulty: 'medium',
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

const DEFAULT_CUSTOMIZATION: CarCustomization = {
  primaryColor: '#dc2626',
  secondaryColor: '#f8fafc',
  wingColor: '#f8fafc',
  carNumber: '12',
  setupPreset: 'balanced',
  liveryPattern: 'classic',
  rimColor: '#e2e8f0',
  tireWallColor: 'soft',
  wingStyle: 'standard',
  sponsorText: 'NITRO F1',
  driverName: 'Piloto Nitro',
  helmetColor: '#38bdf8',
  helmetSecondaryColor: '#f8fafc',
  helmetPattern: 'chevron',
};

const STORY_COMPLETED_STORAGE_KEY = 'storyCompleted';

function readStoryCompletedFromStorage(): boolean {
  try {
    return window.localStorage.getItem(STORY_COMPLETED_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function writeStoryCompletedToStorage(completed: boolean): void {
  try {
    if (completed) {
      window.localStorage.setItem(STORY_COMPLETED_STORAGE_KEY, 'true');
    } else {
      window.localStorage.removeItem(STORY_COMPLETED_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

const ADVERTISING_LEVEL_STORAGE_KEY = 'nitro_advertising_level';

function readAdvertisingLevelFromStorage(): AdvertisingLevel | null {
  try {
    const raw = window.localStorage.getItem(ADVERTISING_LEVEL_STORAGE_KEY);
    if (raw === 'off' || raw === 'low' || raw === 'high') return raw;
    return null;
  } catch {
    return null;
  }
}

function writeAdvertisingLevelToStorage(level: AdvertisingLevel): void {
  try {
    window.localStorage.setItem(ADVERTISING_LEVEL_STORAGE_KEY, level);
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

const RAIN_DROPS_STORAGE_KEY = 'nitro_rain_drops_on_screen';

function readRainDropsFromStorage(): RainDropsSetting | null {
  try {
    const raw = window.localStorage.getItem(RAIN_DROPS_STORAGE_KEY);
    if (raw === 'off' || raw === 'low' || raw === 'high') return raw;
    return null;
  } catch {
    return null;
  }
}

function writeRainDropsToStorage(level: RainDropsSetting): void {
  try {
    window.localStorage.setItem(RAIN_DROPS_STORAGE_KEY, level);
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

function hasUnlockAllQueryParam(): boolean {
  try {
    const qs = new URLSearchParams(window.location.search);
    return qs.get('unlockAll') === '1';
  } catch {
    return false;
  }
}

function isStoryEraCarId(carId: string): boolean {
  return STORY_ERA_CARS.some((c) => c.id === carId);
}

// Reusable scratch vectors for zero-allocation render loop math
const _studioCamTargetPos = new THREE.Vector3();
const _studioLookTarget = new THREE.Vector3();
const _camForward = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _camUp = new THREE.Vector3();
const _camTargetPos = new THREE.Vector3();
const _camLookAt = new THREE.Vector3();
const _camTrackPt = new THREE.Vector3();
const _camTrackTan = new THREE.Vector3();
const _camTrackRight = new THREE.Vector3();
const _camTrackNorm = new THREE.Vector3();
const _sunDirScratch = new THREE.Vector3();
const _sunRightScratch = new THREE.Vector3();
const _sunUpScratch = new THREE.Vector3();
const _snappedFocusScratch = new THREE.Vector3();
const _camViewDirScratch = new THREE.Vector3();
const _headlightPosScratch = new THREE.Vector3();
const _headlightTargetScratch = new THREE.Vector3();
const _drawSizeVec = new THREE.Vector2();
const _worldUpVec = new THREE.Vector3(0, 1, 0);
const _lensDirtInputScratch: LensDirtFrameInput = {
  isActiveScene: false,
  weather: 'clear',
  isOffRoad: false,
  isOnCurb: false,
  inWaterPuddle: false,
  inSlipstream: false,
  speedRatio: 0,
  cameraMode: 'chase',
  trackId: '',
  sunGlare: 0,
};
const _rainDropsInputScratch: RainDropsFrameInput = {
  weather: 'clear',
  rainIntensity: 1.0,
  setting: 'high',
  cameraMode: 'chase',
  gameState: 'menu',
  isOpeningCinematic: false,
  pitTestPhase: 'garage_prep',
  speedRatio: 0,
  steerInput: 0,
  inWaterPuddle: false,
  inSlipstream: false,
  qualityKey: 'high',
  isMobile: false,
  fps: 60,
};
const _storyWarmGold = new THREE.Color('#ffd9a0');
const _storyAmberRim = new THREE.Color('#ffcf86');
const _storySoftSky = new THREE.Color('#f7e8cf');
const _storyWarmGround = new THREE.Color('#785c42');

function toTrackGraphicsDetail(profile: ResolvedGraphicsProfile): Partial<TrackGraphicsDetailOptions> {
  return {
    textureQuality: profile.textureQuality,
    sceneryDetail: profile.sceneryDetail,
    anisotropy: profile.anisotropy,
    asphaltTexSize: profile.asphaltTexSize,
    propTexSize: profile.propTexSize,
    useNormalMap: profile.useNormalMap,
    useWetClearcoat: profile.useWetClearcoat,
    enableTreeShadows: profile.enableTreeShadows,
    enableDetailProps: profile.enableDetailProps,
    sceneryDensityRatio: profile.sceneryDensityRatio,
    lodDistanceScale: profile.lodDistanceScale,
    animateCrowd: profile.animateCrowd,
    maxAnimatedCrew: profile.maxAnimatedCrew,
    advertisingLevel: profile.advertisingLevel,
    advertisingDensityRatio: profile.advertisingDensityRatio,
    advertisingMobilePitOnly: profile.advertisingMobilePitOnly,
  };
}

function getTrackBuildSignature(profile: ResolvedGraphicsProfile): string {
  return [
    profile.asphaltTexSize,
    profile.propTexSize,
    profile.sceneryDensityRatio,
    profile.useWetClearcoat ? 1 : 0,
    profile.enableDetailProps ? 1 : 0,
    profile.enableTreeShadows ? 1 : 0,
  ].join('|');
}

const _gtaoTravStack: THREE.Object3D[] = [];

class SceneSafeGTAOPass extends GTAOPass {
  declare _visibilityCache: THREE.Object3D[];
  declare _restoreVisibility: () => void;

  setSize(width: number, height: number): void {
    const aoScale = width >= 2400 ? 0.25 : width >= 1700 ? 0.35 : 0.45;
    const aoW = Math.max(1, Math.round(width * aoScale));
    const aoH = Math.max(1, Math.round(height * aoScale));
    super.setSize(aoW, aoH);
  }

  render(
    renderer: THREE.WebGLRenderer,
    writeBuffer: THREE.WebGLRenderTarget,
    readBuffer: THREE.WebGLRenderTarget,
    deltaTime: number,
    maskActive: boolean
  ): void {
    try {
      super.render(renderer, writeBuffer, readBuffer, deltaTime, maskActive);
    } finally {
      if (this.scene) {
        this.scene.overrideMaterial = null;
      }
      this._restoreVisibility();
    }
  }

  _overrideVisibility(): void {
    const cache = this._visibilityCache;
    const stack = _gtaoTravStack;
    stack.length = 0;
    stack.push(this.scene);

    while (stack.length > 0) {
      const object = stack.pop()!;
      if (!object.visible) continue;
      if (object.userData?.aoSafeOpaque === true) continue;

      const objAny = object as unknown as {
        isPoints?: boolean;
        isLine?: boolean;
        isLine2?: boolean;
        isMesh?: boolean;
        material?: THREE.Material | THREE.Material[];
      };
      let shouldHide = Boolean(
        objAny.isPoints ||
          objAny.isLine ||
          objAny.isLine2 ||
          object.userData?.skipAO === true ||
          object.name === 'atmospheric_sky_dome'
      );
      if (!shouldHide && objAny.isMesh && objAny.material) {
        const firstMat = Array.isArray(objAny.material) ? objAny.material[0] : objAny.material;
        if (firstMat && firstMat.transparent && firstMat.depthWrite === false) {
          shouldHide = true;
        }
      }
      if (shouldHide) {
        object.visible = false;
        cache.push(object);
        continue;
      }

      const children = object.children;
      for (let i = children.length - 1; i >= 0; i--) {
        if (children[i].visible) {
          stack.push(children[i]);
        }
      }
    }
  }

  dispose(): void {
    (GTAOPass.prototype as unknown as { dispose?: () => void }).dispose?.call(this);
    this.gtaoMaterial?.dispose();
    this.blendMaterial?.dispose();
  }
}

class HalfResBloomPass extends UnrealBloomPass {
  setSize(width: number, height: number): void {
    const bw = Math.min(960, Math.max(1, Math.round(width * 0.5)));
    const bh = Math.min(540, Math.max(1, Math.round(height * 0.5)));
    super.setSize(bw, bh);
  }
}

function disposeObject3DResources(root: THREE.Object3D) {
  const texKeys = [
    'map',
    'normalMap',
    'roughnessMap',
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
    const mat = (mesh as { material?: THREE.Material | THREE.Material[] }).material;
    if (mat) {
      const list = Array.isArray(mat) ? mat : [mat];
      list.forEach((m) => {
        if (!m) return;
        const matRecord = m as unknown as Record<string, THREE.Texture | undefined>;
        for (const key of texKeys) {
          const tex = matRecord[key];
          if (tex && !tex.userData?.isSharedTexture && !tex.userData?.isSharedGlbResource) {
            tex.dispose();
          }
        }
        if (!m.userData?.isSharedGlbResource && !m.userData?.isSharedMaterial) {
          m.dispose();
        }
      });
    }
  });
}

export default function App() {
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Account & Session State
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const currentUserRef = useRef<UserAccount | null>(null);
  currentUserRef.current = currentUser;
  const [authChecked, setAuthChecked] = useState<boolean>(false);
  const authCheckedRef = useRef<boolean>(false);
  authCheckedRef.current = authChecked;
  const [showAccountModal, setShowAccountModal] = useState<boolean>(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const hydratedUserIdRef = useRef<string | null>(null);
  const syncTimeoutRef = useRef<number | null>(null);
  const lastHudSyncRef = useRef<number>(0);
  const lastHudAllCarsSyncRef = useRef<number>(0);
  const lastHudLapRef = useRef<number>(0);
  const lastHudPitPhaseRef = useRef<string>('none');
  const lastEngineerUpdateRef = useRef<number>(0);

  const [gameState, setGameState] = useState<GameState>('menu');
  const [gameMode, setGameMode] = useState<GameMode>('quick');
  const gameModeRef = useRef<GameMode>('quick');
  gameModeRef.current = gameMode;
  const [trackBackTarget, setTrackBackTarget] = useState<'menu' | 'char_select'>('menu');
  const [selectedCharId, setSelectedCharId] = useState<string>('nitro_f1_26');
  const [selectedTrackId, setSelectedTrackId] = useState<string>('interlagos');
  const [selectedLaps, setSelectedLaps] = useState<number>(3);
  const [selectedWeather, setSelectedWeather] = useState<WeatherPreference>(() => {
    try {
      const saved = window.localStorage.getItem('f1_selected_weather');
      if (
        saved === 'auto' ||
        saved === 'clear' ||
        saved === 'monaco_sun' ||
        saved === 'sunset' ||
        saved === 'fog' ||
        saved === 'rain' ||
        saved === 'night'
      ) {
        return saved;
      }
    } catch {
      // Ignore storage errors
    }
    return 'auto';
  });
  const updateSelectedWeather = useCallback((w: WeatherPreference) => {
    setSelectedWeather(w);
    try {
      window.localStorage.setItem('f1_selected_weather', w);
    } catch {
      // Ignore storage errors
    }
  }, []);
  const [activeChallenge, setActiveChallenge] = useState<LegendaryChallenge | null>(null);
  const [championshipStage, setChampionshipStage] = useState<number>(0);
  const [championshipPodiumStage, setChampionshipPodiumStage] = useState<number>(0);
  const [championshipLength, setChampionshipLength] = useState<3 | 6 | 16>(6);
  const [championshipCharId, setChampionshipCharId] = useState<string>('');
  const championshipCharIdRef = useRef<string>('');
  championshipCharIdRef.current = championshipCharId;
  const [championshipLaps, setChampionshipLaps] = useState<number>(3);
  const championshipLapsRef = useRef<number>(3);
  championshipLapsRef.current = championshipLaps;
  const [championshipStandings, setChampionshipStandings] = useState<ChampionshipStanding[]>([]);
  const championshipStandingsRef = useRef<ChampionshipStanding[]>([]);
  championshipStandingsRef.current = championshipStandings;
  const [podiumChampionshipStandings, setPodiumChampionshipStandings] = useState<
    ChampionshipStanding[]
  >([]);
  const [finalChampionshipSummary, setFinalChampionshipSummary] =
    useState<FinalChampionshipSummary | null>(null);
  const [championshipRivalIds, setChampionshipRivalIds] = useState<string[]>([]);
  const championshipRivalIdsRef = useRef<string[]>([]);
  championshipRivalIdsRef.current = championshipRivalIds;
  const [newlyUnlockedTrophies, setNewlyUnlockedTrophies] = useState<string[]>([]);

  const [customization, setCustomization] = useState<CarCustomization>(DEFAULT_CUSTOMIZATION);

  const [hudPlayerCar, setHudPlayerCar] = useState<CarState | null>(null);
  const [hudAllCars, setHudAllCars] = useState<CarState[]>([]);
  const [hudTrack, setHudTrack] = useState<TrackData | null>(null);
  const [hudNotification, setHudNotification] = useState<string | null>(null);
  const [narratorCaption, setNarratorCaption] = useState<NarratorCaption | null>(null);
  const [raceFlag, setRaceFlag] = useState<RaceFlagStatus>('green');
  const [countdownNum, setCountdownNum] = useState<number | string | null>(null);
  const [countdownLightsLit, setCountdownLightsLit] = useState<number>(0);

  // Cinematic Replay state
  const [replayPlaying, setReplayPlaying] = useState<boolean>(true);
  const [replaySlowMo, setReplaySlowMo] = useState<boolean>(false);
  const [replayCamMode, setReplayCamMode] = useState<'tv' | 'chase' | 'low_chase' | 'tcam'>('tv');
  const [replayProgress, setReplayProgress] = useState<number>(0);

  const [unlockedTracks, setUnlockedTracks] = useState<string[]>(ALL_TRACK_IDS);
  const [unlockedCars, setUnlockedCars] = useState<string[]>(BASE_CAR_IDS);
  const [unlockedTrophies, setUnlockedTrophies] = useState<string[]>([]);
  const unlockedTrophiesRef = useRef<string[]>([]);
  unlockedTrophiesRef.current = unlockedTrophies;
  const [records, setRecords] = useState<Record<string, TrackRecord>>({});
  const [settings, setSettings] = useState<PlayerSettings>(DEFAULT_SETTINGS);
  const [isMobileDevice, setIsMobileDevice] = useState<boolean>(() => isMobileTouchDevice());
  const isLowSpecOrMobileMenu =
    isMobileDevice ||
    settings.graphicsQuality === 'very_low' ||
    settings.graphicsQuality === 'low' ||
    (settings.graphicsQuality === 'custom' &&
      (settings.customGraphics?.sceneryDetail === 'very_low' ||
        settings.customGraphics?.sceneryDetail === 'low'));
  const isLowSpecOrMobileMenuRef = useRef<boolean>(false);
  isLowSpecOrMobileMenuRef.current = isLowSpecOrMobileMenu;

  const [showSettings, setShowSettings] = useState(false);
  const showSettingsRef = useRef<boolean>(false);
  showSettingsRef.current = showSettings;
  const [renderMetrics, setRenderMetrics] = useState<RenderResolutionMetrics | null>(null);
  const [recommendedGridSize, setRecommendedGridSize] = useState<8 | 12 | 16 | 20>(12);
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [showTrophies, setShowTrophies] = useState(false);
  const [showCredits, setShowCredits] = useState(false);
  const [webglLost, setWebglLost] = useState(false);
  const [trackLoadState, setTrackLoadState] = useState<TrackLoadBannerInfo | null>(null);
  const [racingTip, setRacingTip] = useState<RacingTip>(() => pickRandomRacingTip());
  const trackLoadTokenRef = useRef<number>(0);
  const trackLoadRafRef = useRef<number>(0);
  const trackLoadTimersRef = useRef<number[]>([]);
  const trackLoadFinishCbRef = useRef<(() => void) | null>(null);

  // Story Mode ("Ayrton Senna: O Legado") state
  const [storyUnlockedIndex, setStoryUnlockedIndex] = useState<number>(0);
  const [storyCompleted, setStoryCompleted] = useState<boolean>(false);
  const [storyChaptersProgress, setStoryChaptersProgress] = useState<
    Record<string, StoryChapterProgress>
  >({});
  const [unlockAllOverride, setUnlockAllOverride] = useState<boolean>(() =>
    hasUnlockAllQueryParam()
  );
  const [storyUnlockBannerText, setStoryUnlockBannerText] = useState<string | null>(null);
  const effectiveStoryCompleted = storyCompleted || unlockAllOverride;
  const [activeStoryChapterIndex, setActiveStoryChapterIndex] = useState<number>(0);
  const activeStoryChapterIndexRef = useRef<number>(0);
  activeStoryChapterIndexRef.current = activeStoryChapterIndex;
  const [storyCinematicPhase, setStoryCinematicPhase] =
    useState<StoryCinematicPhase>('prologue');
  const [prologueActIndex, setPrologueActIndex] = useState<number>(0);
  const [storyBeatIndex, setStoryBeatIndex] = useState<number>(0);
  const [currentPaddockZone, setCurrentPaddockZone] = useState<PaddockZoneId>('garagem');
  const [nearestNpc, setNearestNpc] = useState<PaddockNpcDef | null>(null);
  const [activeDialogueNpc, setActiveDialogueNpc] = useState<PaddockNpcDef | null>(null);

  // My Career ("Minha Carreira — Crie Seu Próprio Piloto") independent state
  const [myCareerSave, setMyCareerSave] = useState<MyCareerSave | null>(null);
  const myCareerSaveRef = useRef<MyCareerSave | null>(null);
  myCareerSaveRef.current = myCareerSave;
  const [realLeaderboardEntries, setRealLeaderboardEntries] = useState<LeaderboardEntry[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState<boolean>(false);
  const [draftDriver, setDraftDriver] = useState<CustomDriverProfile>(() => ({
    ...DEFAULT_CUSTOM_DRIVER,
    helmet: { ...DEFAULT_CUSTOM_DRIVER.helmet },
    suit: { ...DEFAULT_CUSTOM_DRIVER.suit },
  }));
  const draftDriverRef = useRef<CustomDriverProfile>(draftDriver);
  draftDriverRef.current = draftDriver;
  const creatorGlbRequestIdRef = useRef<number>(0);
  const [glbPilotLoaded, setGlbPilotLoaded] = useState<boolean>(() => Boolean(getCachedCareerPilotGlb()));

  // Preload CHARACTER_MODELS once authenticated so initial PC/mobile boot renders AuthScreen immediately without 3D/GLB stall
  useEffect(() => {
    if (!authChecked || !currentUser) return;
    if (getCachedCharacterGlb('driver') && getCachedCharacterGlb('mechanic')) {
      setGlbPilotLoaded(true);
      return;
    }
    if (hasCareerPilotGlbRecentlyFailed()) return;
    let mounted = true;
    preloadAllCharacterModels()
      .then(() => {
        if (mounted && getCachedCharacterGlb('driver')) {
          setGlbPilotLoaded(true);
        }
      })
      .catch(() => {
        // Fallback procedural character rigs remain active if download fails.
      });
    return () => {
      mounted = false;
    };
  }, [authChecked, currentUser]);

  const [isEditingExistingDriver, setIsEditingExistingDriver] = useState(false);
  const [creatorHelmetOn, setCreatorHelmetOn] = useState(false);
  const [creatorPoseMode, setCreatorPoseMode] = useState<'standing' | 'f1_seated'>('standing');
  const [creatorCameraZoom, setCreatorCameraZoom] = useState<PilotViewPreset>('full');
  const [creatorZoomScale, setCreatorZoomScale] = useState<number>(1.0);
  const [creatorAutoRotate, setCreatorAutoRotate] = useState<boolean>(false);
  const [creatorPanelCollapsed, setCreatorPanelCollapsed] = useState<boolean>(false);

  // Car Garage 360° Studio Camera state
  const [carCameraAngle, setCarCameraAngle] = useState<CarCameraAngle>('overview');
  const [carZoomScale, setCarZoomScale] = useState<number>(1.0);
  const [carAutoRotate, setCarAutoRotate] = useState<boolean>(true);
  const [carPanelCollapsed, setCarPanelCollapsed] = useState<boolean>(false);

  const [activeCareerSession, setActiveCareerSession] = useState<'practice' | 'qualifying' | 'race'>('race');
  const activeCareerSessionRef = useRef<'practice' | 'qualifying' | 'race'>('race');
  activeCareerSessionRef.current = activeCareerSession;
  const [activeCareerPodiumSummary, setActiveCareerPodiumSummary] = useState<ActiveCareerPodiumSummary | null>(null);
  const [showRivalSocialOverlay, setShowRivalSocialOverlay] = useState<boolean>(false);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const composerRef = useRef<EffectComposer | null>(null);
  const composerRtRef = useRef<THREE.WebGLRenderTarget | null>(null);
  const ssaoPassRef = useRef<SceneSafeGTAOPass | null>(null);
  const bloomPassRef = useRef<UnrealBloomPass | null>(null);
  const colorGradePassRef = useRef<ShaderPass | null>(null);
  const lensDirtPassRef = useRef<ShaderPass | null>(null);
  const fxaaPassRef = useRef<ShaderPass | null>(null);
  const lensDirtRef = useRef<LensDirtController | null>(null);
  const composerMsaaRef = useRef<number>(-1);
  const composerDisabledRef = useRef<boolean>(false);
  const dirLightRef = useRef<THREE.DirectionalLight | null>(null);
  const fillLightRef = useRef<THREE.DirectionalLight | null>(null);
  const rimLightRef = useRef<THREE.DirectionalLight | null>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight | null>(null);
  const carHeadlightRef = useRef<THREE.SpotLight | null>(null);
  const studioEnvTexRef = useRef<THREE.Texture | null>(null);
  const outdoorEnvTexRef = useRef<THREE.Texture | null>(null);
  const outdoorEnvSigRef = useRef<string>('');
  const gpuCapsRef = useRef<GpuCapabilities | null>(null);
  const activeProfileRef = useRef<ResolvedGraphicsProfile | null>(null);
  const prevTrackBuildSigRef = useRef<string>('');
  const isSoftwareGlRef = useRef<boolean>(false);
  const settingsRef = useRef<PlayerSettings>(settings);
  settingsRef.current = settings;
  const dynResScaleRef = useRef<number>(1.0);
  const lastAppliedDprRef = useRef<number>(1.0);
  const lastCssSizeRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });
  const prevResConfigSigRef = useRef<string>('');
  const perfStatsRef = useRef<{
    frames: number;
    totalMs: number;
    lowFpsStartMs: number;
    highFpsStartMs: number;
    lastAdjustMs: number;
    warmupUntilMs: number;
    lastState: string;
  }>({
    frames: 0,
    totalMs: 0,
    lowFpsStartMs: 0,
    highFpsStartMs: 0,
    lastAdjustMs: 0,
    warmupUntilMs: 0,
    lastState: '',
  });
  const lastFrameRenderScheduleMsRef = useRef<number>(0);
  const shadowFrameCounterRef = useRef<number>(0);
  const hudCommitMsRef = useRef<number>(0);
  const metricsWindowRef = useRef<{ frames: number; lastUpdateMs: number; fps: number }>({
    frames: 0,
    lastUpdateMs: performance.now(),
    fps: 60,
  });

  const physicsEngineRef = useRef<PhysicsEngine | null>(null);
  const trackDataRef = useRef<TrackData | null>(null);
  const itemSystemRef = useRef<ItemSystem | null>(null);
  const particleSystemRef = useRef<ParticleSystem | null>(null);
  const showroomGroupRef = useRef<THREE.Group | null>(null);
  const kartIntroWorldRef = useRef<KartIntroWorld | null>(null);
  const storyCutsceneWorldRef = useRef<StoryCutsceneWorld | null>(null);
  const openingCinematicRef = useRef<OpeningCinematicWorld | null>(null);
  const openingRearCamRef = useRef<THREE.PerspectiveCamera | null>(null);
  const openingShowRearviewRef = useRef<boolean>(false);
  const openingIsFirstPersonRef = useRef<boolean>(false);
  const openingSpeedRatioRef = useRef<number>(0.82);
  const openingHudLastPushMsRef = useRef<number>(0);
  const openingHudLastPhaseKeyRef = useRef<string>('');
  const [showOpeningCinematic, setShowOpeningCinematic] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.sessionStorage.getItem(OPENING_SESSION_STORAGE_KEY) !== '1';
    } catch {
      return true;
    }
  });
  const showOpeningCinematicRef = useRef<boolean>(showOpeningCinematic);
  showOpeningCinematicRef.current = showOpeningCinematic;
  const [openingFrameState, setOpeningFrameState] = useState<OpeningFrameState>(
    INITIAL_OPENING_FRAME_STATE
  );
  const storyLastRaceSucceededRef = useRef<boolean>(false);
  const paddockHubRef = useRef<PaddockHubWorld | null>(null);
  const preRaceStageRef = useRef<PreRaceGridStage3D | null>(null);
  const pitTestStageRef = useRef<PitGarageTestStage3D | null>(null);
  const pitStopDirectorRef = useRef<MonopostoPitStopDirector3D>(new MonopostoPitStopDirector3D());
  const podiumCeremonyRef = useRef<PodiumCeremony3D | null>(null);
  const seasonCinematicRef = useRef<SeasonEndCinematic3D | null>(null);
  const seasonCinematicDoneRef = useRef<boolean>(false);
  const seasonCinematicHudLastPushMsRef = useRef<number>(0);
  const seasonCinematicLastKeyRef = useRef<string>('');
  const [seasonCinematicProgress, setSeasonCinematicProgress] =
    useState<SeasonEndCinematicProgress | null>(null);
  const pausedReturnStateRef = useRef<'racing' | 'pit_test'>('racing');
  const lastRaceLoadParamsRef = useRef<{
    trackId: string;
    charId: string;
    challengeOverride: LegendaryChallenge | null;
    storyChapterOverride: StoryChapter | null;
    careerOverride?: Parameters<typeof loadRaceScene>[4];
    weatherOverride?: WeatherMode;
    startingCompoundOverride?: TireCompound;
  } | null>(null);
  const [pitTestPhase, setPitTestPhase] = useState<PitGarageTestPhase>('garage_prep');
  const pitTestPhaseRef = useRef<PitGarageTestPhase>('garage_prep');
  pitTestPhaseRef.current = pitTestPhase;
  const [pitTestForecast, setPitTestForecast] = useState<RaceWeatherForecast | null>(null);
  const [pitTestCompound, setPitTestCompound] = useState<TireCompound>('medium');
  const pitTestCompoundRef = useRef<TireCompound>('medium');
  pitTestCompoundRef.current = pitTestCompound;
  const [pitTestTimeLeft, setPitTestTimeLeft] = useState<number>(RACE_START_CONFIG.testDurationSec);
  const pitTestTimeLeftRef = useRef<number>(RACE_START_CONFIG.testDurationSec);
  const [gridFadeAlpha, setGridFadeAlpha] = useState<number>(0);
  const pitGridFadingRef = useRef<boolean>(false);
  const pitGridFadeTimersRef = useRef<number[]>([]);

  const [preRaceStagePhase, setPreRaceStagePhase] = useState<PreRaceStagePhase>('weather_track');
  const preRaceStagePhaseRef = useRef<PreRaceStagePhase>('weather_track');
  preRaceStagePhaseRef.current = preRaceStagePhase;
  const [preRaceAutoPaused, setPreRaceAutoPaused] = useState<boolean>(false);
  const preRaceAutoPausedRef = useRef<boolean>(false);
  preRaceAutoPausedRef.current = preRaceAutoPaused;
  const [preRaceProgressPct, setPreRaceProgressPct] = useState<number>(0);
  const [preRaceForecast, setPreRaceForecast] = useState<RaceWeatherForecast | null>(null);
  const [preRaceOpponents, setPreRaceOpponents] = useState<GridOpponentInfo[]>([]);
  const [preRaceStrategy, setPreRaceStrategy] = useState<PreRaceStrategy>({
    tireCompound: 'medium',
    setupPreset: 'balanced',
    fuelLoadMode: 'balanced',
  });
  const preRaceStageElapsedRef = useRef<number>(0);
  const preRaceTotalElapsedRef = useRef<number>(0);
  const preRaceNarratedStageRef = useRef<number>(0);

  const [podiumPhase, setPodiumPhase] = useState<PodiumCeremonyPhase>('climb');
  const podiumPhaseRef = useRef<PodiumCeremonyPhase>('climb');
  podiumPhaseRef.current = podiumPhase;
  const [podiumCamMode, setPodiumCamMode] = useState<PodiumCameraMode>('director');
  const podiumCamModeRef = useRef<PodiumCameraMode>('director');
  podiumCamModeRef.current = podiumCamMode;
  const podiumSpokenMilestoneRef = useRef<number>(0);

  const gameStateRef = useRef<GameState>(gameState);
  gameStateRef.current = gameState;
  const nearestNpcRef = useRef<PaddockNpcDef | null>(nearestNpc);
  nearestNpcRef.current = nearestNpc;
  const activeDialogueNpcRef = useRef<PaddockNpcDef | null>(activeDialogueNpc);
  activeDialogueNpcRef.current = activeDialogueNpc;
  const currentPaddockZoneRef = useRef<PaddockZoneId>(currentPaddockZone);
  currentPaddockZoneRef.current = currentPaddockZone;

  const inputRef = useRef<InputState>({
    forward: false,
    backward: false,
    left: false,
    right: false,
    respawn: false,
  });
  const keyboardInputRef = useRef<InputState>({
    forward: false,
    backward: false,
    left: false,
    right: false,
    respawn: false,
  });
  const pointerInputRef = useRef<InputState>({
    forward: false,
    backward: false,
    left: false,
    right: false,
    respawn: false,
  });
  const gamepadInputRef = useRef<InputState>({
    forward: false,
    backward: false,
    left: false,
    right: false,
    respawn: false,
  });

  const lastTimeRef = useRef<number>(performance.now());
  const introTimerRef = useRef<number>(0);
  const careerIntroTimerRef = useRef<number>(5.0);
  const creatorYawRef = useRef<number>(0.25);
  const creatorPitchRef = useRef<number>(0.06);
  const creatorZoomPresetRef = useRef<PilotViewPreset>('full');
  creatorZoomPresetRef.current = creatorCameraZoom;
  const creatorZoomScaleRef = useRef<number>(1.0);
  creatorZoomScaleRef.current = creatorZoomScale;
  const creatorAutoRotateRef = useRef<boolean>(false);
  creatorAutoRotateRef.current = creatorAutoRotate;
  const creatorPanelCollapsedRef = useRef<boolean>(false);
  creatorPanelCollapsedRef.current = creatorPanelCollapsed;
  const creatorHelmetOnRef = useRef<boolean>(false);
  creatorHelmetOnRef.current = creatorHelmetOn;
  const creatorPoseModeRef = useRef<PilotGlbPoseMode>('standing');
  creatorPoseModeRef.current = creatorPoseMode;

  const carYawRef = useRef<number>(0.58);
  const carPitchRef = useRef<number>(0.18);
  const carZoomScaleRef = useRef<number>(1.0);
  carZoomScaleRef.current = carZoomScale;
  const carAutoRotateRef = useRef<boolean>(true);
  carAutoRotateRef.current = carAutoRotate;
  const carPanelCollapsedRef = useRef<boolean>(false);
  carPanelCollapsedRef.current = carPanelCollapsed;
  const carCameraAngleRef = useRef<CarCameraAngle>('overview');
  carCameraAngleRef.current = carCameraAngle;

  const showroomDragRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });
  const pendingGalleryCaptureRef = useRef<{
    title: string;
    subtitle: string;
    season: number;
    tier: CareerTierId;
    trackName: string;
    accentColor: string;
  } | null>(null);
  const prologueTimerRef = useRef<number>(STORY_PROLOGUE_ACTS[0].durationSec);
  const storySpeechHoldRef = useRef<number>(0);
  const countdownElapsedRef = useRef<number>(0);
  const countdownHoldDurationRef = useRef<number>(1.0);
  const countdownLightStepRef = useRef<number>(0);
  const lightsOutBannerTimerRef = useRef<number>(0);
  const replayIndexRef = useRef<number>(0);
  const podiumTimeRef = useRef<number>(0);
  const podiumSmokeCooldownRef = useRef<number>(0);
  const victoryTimeRef = useRef<number>(0);
  const victoryQuoteSpokenRef = useRef<boolean>(false);
  const raceFinishProcessedRef = useRef<boolean>(false);
  const storyRadioSpokenRef = useRef<boolean>(false);
  const weatherSpokenRef = useRef<boolean>(false);
  const gearPenaltyRadioSpokenRef = useRef<boolean>(false);
  const lastCreatorSigRef = useRef<string>('');
  const lastShowroomSigRef = useRef<string>('');
  const lastMenuGarageSigRef = useRef<string>('');
  const notificationTimeoutRef = useRef<number | null>(null);
  const camPrevSpeedRef = useRef<number>(0);
  const camLongGSmoothedRef = useRef<number>(0);
  const camLatRollSmoothedRef = useRef<number>(0);
  const camCurbShakeRef = useRef<number>(0);
  const speedFxStrengthRef = useRef<number>(0);
  const speedVignetteRef = useRef<HTMLDivElement | null>(null);
  const speedLinesCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const speedLinesCtxRef = useRef<CanvasRenderingContext2D | null>(null);
  const speedLinesDrawnRef = useRef<boolean>(false);
  const rainDropsCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rainDropsCtrlRef = useRef<RainDropsOverlayController | null>(null);
  const [debugPerfEnabled, setDebugPerfEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return PERF_FLAGS.debug || window.localStorage.getItem('nitro_debug_perf') === '1';
    } catch {
      return false;
    }
  });
  const debugPerfEnabledRef = useRef<boolean>(debugPerfEnabled);
  debugPerfEnabledRef.current = debugPerfEnabled;
  const [debugPerfSnapshot, setDebugPerfSnapshot] = useState<PerfDiagSnapshot | null>(null);
  const perfDiagAccumRef = useRef({
    frames: 0,
    cpuTickMs: 0,
    physicsMs: 0,
    aiMs: 0,
    collisionsMs: 0,
    terrainMs: 0,
    particlesMs: 0,
    atmosphereMs: 0,
    sceneUpdateMs: 0,
    hudSyncMs: 0,
    hudReactMs: 0,
    renderMs: 0,
    lastPushMs: performance.now(),
  });
  const trackLoadDiagRef = useRef<{
    lastTrackId: string;
    lastTrackLoadMs: number;
    lastBuildTrackMs: number;
    lastPhysicsInitMs: number;
    lastShaderCompileMs: number;
    byTrack: Record<string, { totalMs: number; buildTrackMs: number; physicsMs: number; compileMs: number }>;
  }>({
    lastTrackId: '',
    lastTrackLoadMs: 0,
    lastBuildTrackMs: 0,
    lastPhysicsInitMs: 0,
    lastShaderCompileMs: 0,
    byTrack: {},
  });

  const applyProgressPayload = useCallback((payload: AccountProgressPayload) => {
    const incomingSettings = (payload.settings || {}) as Partial<PlayerSettings>;
    const dynMode =
      incomingSettings.dynamicResolutionMode ??
      (incomingSettings.dynamicResolution === false ? 'off' : 'balanced');
    const mergedSettings: PlayerSettings = {
      ...DEFAULT_SETTINGS,
      ...incomingSettings,
      narratorMuted: readNarratorMutedFromStorage() ?? false,
      raceEngineerEnabled: incomingSettings.raceEngineerEnabled ?? true,
      narratorVoiceUri:
        incomingSettings.narratorVoiceUri && incomingSettings.narratorVoiceUri !== 'recorded_audio'
          ? incomingSettings.narratorVoiceUri
          : readVoicePreferenceFromStorage(),
      graphicsQuality: normalizeGraphicsQuality(incomingSettings.graphicsQuality, 'auto'),
      fpsLimit: incomingSettings.fpsLimit === 30 ? 30 : 60,
      dynamicResolutionMode: dynMode,
      dynamicResolution: dynMode !== 'off',
      customGraphics: {
        ...DEFAULT_CUSTOM_GRAPHICS,
        ...(incomingSettings.customGraphics || {}),
      },
      advertisingLevel:
        incomingSettings.advertisingLevel === 'off' ||
        incomingSettings.advertisingLevel === 'low' ||
        incomingSettings.advertisingLevel === 'high'
          ? incomingSettings.advertisingLevel
          : readAdvertisingLevelFromStorage() ?? 'high',
      rainDropsOnScreen:
        incomingSettings.rainDropsOnScreen === 'off' ||
        incomingSettings.rainDropsOnScreen === 'low' ||
        incomingSettings.rainDropsOnScreen === 'high'
          ? incomingSettings.rainDropsOnScreen
          : readRainDropsFromStorage() ?? 'high',
    };
    if (!CAMERA_MODES.includes(mergedSettings.cameraMode)) {
      mergedSettings.cameraMode = 'chase';
    }
    const rawDiff = mergedSettings.difficulty as string;
    if (rawDiff === 'professional') {
      mergedSettings.difficulty = 'hard';
    } else if (rawDiff !== 'easy' && rawDiff !== 'medium' && rawDiff !== 'hard') {
      mergedSettings.difficulty = 'medium';
    }
    setSettings(mergedSettings);
    setCustomization({
      ...DEFAULT_CUSTOMIZATION,
      ...(payload.customization || {}),
    });
    if (
      typeof payload.selectedCharId === 'string' &&
      (BASE_CAR_IDS.includes(payload.selectedCharId) || ALL_STORY_CAR_IDS.includes(payload.selectedCharId))
    ) {
      setSelectedCharId(payload.selectedCharId);
    } else {
      setSelectedCharId('nitro_f1_26');
    }
    setRecords(payload.records && typeof payload.records === 'object' ? payload.records : {});
    setUnlockedTracks(
      Array.isArray(payload.unlockedTracks)
        ? Array.from(new Set([...payload.unlockedTracks, ...ALL_TRACK_IDS]))
        : ALL_TRACK_IDS
    );
    const hydratedStoryDone = Boolean(payload.storyCompleted);
    const hydratedUnlockedCars = Array.from(
      new Set([
        ...BASE_CAR_IDS,
        ...(Array.isArray(payload.unlockedCars) ? payload.unlockedCars : []),
        ...(hydratedStoryDone ? ALL_STORY_CAR_IDS : []),
      ])
    );
    setUnlockedCars(hydratedUnlockedCars);
    const hydratedTrophies = Array.isArray(payload.unlockedTrophies)
      ? payload.unlockedTrophies
      : [];
    unlockedTrophiesRef.current = hydratedTrophies;
    setUnlockedTrophies(hydratedTrophies);
    setStoryUnlockedIndex(
      Math.min(STORY_CHAPTERS.length - 1, Math.max(0, Number(payload.storyUnlockedIndex) || 0))
    );
    setStoryCompleted(hydratedStoryDone);
    setStoryChaptersProgress(
      payload.storyChaptersProgress && typeof payload.storyChaptersProgress === 'object'
        ? payload.storyChaptersProgress
        : {}
    );
    writeStoryCompletedToStorage(hydratedStoryDone);
    setMyCareerSave(payload.myCareerSave ? normalizeCareerSave(payload.myCareerSave) : null);

    const champTotalStages: 3 | 6 | 16 =
      payload.championshipTotalStages === 3 || payload.championshipTotalStages === 16
        ? payload.championshipTotalStages
        : 6;
    const champRivals = Array.isArray(payload.championshipRivalIds)
      ? payload.championshipRivalIds.filter(
          (id): id is string => typeof id === 'string' && id.trim().length > 0
        )
      : [];
    const champStandings = Array.isArray(payload.championshipStandings)
      ? payload.championshipStandings
      : [];
    const champChar =
      typeof payload.championshipCharId === 'string' && payload.championshipCharId
        ? payload.championshipCharId
        : '';
    const hasActiveChamp = Boolean(champRivals.length > 0 && champChar);
    const champStage = hasActiveChamp
      ? Math.min(champTotalStages - 1, Math.max(0, Number(payload.championshipStage) || 0))
      : 0;
    const champLaps = hasActiveChamp
      ? Math.max(1, Math.min(10, Number(payload.championshipLaps) || 3))
      : 3;

    setChampionshipLength(champTotalStages);
    championshipRivalIdsRef.current = hasActiveChamp ? champRivals : [];
    setChampionshipRivalIds(hasActiveChamp ? champRivals : []);
    championshipStandingsRef.current = hasActiveChamp ? champStandings : [];
    setChampionshipStandings(hasActiveChamp ? champStandings : []);
    setPodiumChampionshipStandings([]);
    setChampionshipCharId(hasActiveChamp ? champChar : '');
    setChampionshipLaps(champLaps);
    setChampionshipStage(champStage);
    setChampionshipPodiumStage(champStage);

    setLastSyncedAt(payload.updatedAt || new Date().toISOString());
  }, []);

  const hydrateAccount = useCallback(
    async (user: UserAccount) => {
      if (syncTimeoutRef.current) {
        clearTimeout(syncTimeoutRef.current);
        syncTimeoutRef.current = null;
      }
      let progress: AccountProgressPayload | null = null;
      try {
        progress = await Promise.race([
          fetchAccountProgress(user.id),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 2500)),
        ]);
      } catch {
        progress = await getPersistentUserProgress(user.id);
      }

      if (!progress) {
        progress = await getPersistentUserProgress(user.id);
      }

      if (!progress) {
        const defaults = {
          selectedCharId: 'nitro_f1_26',
          settings: DEFAULT_SETTINGS,
          customization: DEFAULT_CUSTOMIZATION,
          allTrackIds: ALL_TRACK_IDS,
          baseCarIds: BASE_CAR_IDS,
        };
        const migrated = claimUnclaimedLegacyProgress(user.id, defaults);
        progress = migrated || buildFreshProgressPayload(defaults);
        try {
          const syncedAt = await saveAccountProgress(user.id, progress);
          if (syncedAt) progress.updatedAt = syncedAt;
        } catch {
          // Offline cache already persisted per-user
        }
      }

      if (
        (user.isGuest || user.id === GUEST_USER_ID) &&
        (!progress.championshipRivalIds?.length || !progress.championshipCharId)
      ) {
        const localChamp = loadChampionshipProgressFromLocalStorage(user.id);
        if (localChamp) {
          progress = {
            ...progress,
            ...localChamp,
          };
        }
      }

      applyProgressPayload(progress);
      hydratedUserIdRef.current = user.id;
      setCurrentUser(user);
      setGameState('menu');
    },
    [applyProgressPayload]
  );

  useEffect(() => {
    const syncDeviceType = () => {
      setIsMobileDevice(isMobileTouchDevice());
    };
    syncDeviceType();
    window.addEventListener('resize', syncDeviceType);
    window.addEventListener('orientationchange', syncDeviceType);
    return () => {
      window.removeEventListener('resize', syncDeviceType);
      window.removeEventListener('orientationchange', syncDeviceType);
    };
  }, []);

  // Restore active session on initial load
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const user = await fetchCurrentUser();
        if (!active) return;
        if (user) {
          await hydrateAccount(user);
        }
      } catch {
        // Proceed to AuthScreen if session check fails
      } finally {
        if (active) setAuthChecked(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [hydrateAccount]);

  const buildCurrentPayload = useCallback(
    (): AccountProgressPayload => ({
      version: 1,
      selectedCharId,
      settings,
      customization,
      records,
      unlockedTracks,
      unlockedCars,
      unlockedTrophies,
      storyUnlockedIndex,
      storyCompleted,
      storyChaptersProgress,
      myCareerSave,
      championshipStage,
      championshipStandings,
      championshipCharId,
      championshipLaps,
      championshipRivalIds,
      championshipTotalStages: championshipLength,
    }),
    [
      selectedCharId,
      settings,
      customization,
      records,
      unlockedTracks,
      unlockedCars,
      unlockedTrophies,
      storyUnlockedIndex,
      storyCompleted,
      storyChaptersProgress,
      myCareerSave,
      championshipStage,
      championshipStandings,
      championshipCharId,
      championshipLaps,
      championshipRivalIds,
      championshipLength,
    ]
  );
  const buildCurrentPayloadRef = useRef(buildCurrentPayload);
  buildCurrentPayloadRef.current = buildCurrentPayload;

  // Auto-save per-account progress whenever player progression changes
  useEffect(() => {
    if (!currentUser || hydratedUserIdRef.current !== currentUser.id) return;
    const payload: AccountProgressPayload = {
      ...buildCurrentPayload(),
      updatedAt: new Date().toISOString(),
    };
    // Write local persistent cache immediately so tab close never drops latest state
    saveCachedUserProgress(currentUser.id, payload);
    if (syncTimeoutRef.current) clearTimeout(syncTimeoutRef.current);
    syncTimeoutRef.current = window.setTimeout(() => {
      saveAccountProgress(currentUser.id, payload)
        .then((updatedAt) => {
          if (updatedAt) setLastSyncedAt(updatedAt);
        })
        .catch(() => {});
    }, 280);
    return () => {
      if (syncTimeoutRef.current) clearTimeout(syncTimeoutRef.current);
    };
  }, [currentUser, buildCurrentPayload]);

  // Sync any pending offline localStorage changes to Firestore when internet reconnects
  useEffect(() => {
    if (!currentUser || currentUser.isGuest) return;
    const handleOnline = () => {
      void syncPendingProgressIfOnline(currentUser.id).then((syncedAt) => {
        if (syncedAt) setLastSyncedAt(syncedAt);
      });
      void flushPendingLeaderboardSync(currentUser, myCareerSaveRef.current);
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [currentUser]);

  // Flush pending progress immediately if the browser tab or app window closes
  useEffect(() => {
    if (!currentUser || hydratedUserIdRef.current !== currentUser.id) return;
    const handleFlush = () => {
      flushAccountProgressKeepalive(currentUser.id, buildCurrentPayload());
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        handleFlush();
      }
    };
    window.addEventListener('pagehide', handleFlush);
    window.addEventListener('beforeunload', handleFlush);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('pagehide', handleFlush);
      window.removeEventListener('beforeunload', handleFlush);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [currentUser, buildCurrentPayload]);

  useEffect(() => {
    if (gameState === 'paused') {
      soundManager.stopEngineSound();
      soundManager.setDriftSound(false);
    }
  }, [gameState]);

  const [leaderboardSettled, setLeaderboardSettled] = useState(false);

  const refreshLeaderboard = useCallback(async () => {
    const user = currentUserRef.current;
    if (!user || user.isGuest) {
      setRealLeaderboardEntries([]);
      setLeaderboardSettled(true);
      return;
    }
    setLeaderboardLoading(true);
    try {
      await flushPendingLeaderboardSync(user, myCareerSave);
      const list = await fetchLeaderboardEntries(user);
      setRealLeaderboardEntries(list);
      setLeaderboardSettled(true);
    } finally {
      setLeaderboardLoading(false);
    }
  }, [myCareerSave]);

  useEffect(() => {
    if (!authChecked || !currentUser) {
      setRealLeaderboardEntries([]);
      setLeaderboardSettled(false);
      return;
    }
    if (currentUser.isGuest) {
      setRealLeaderboardEntries([]);
      setLeaderboardSettled(true);
      return;
    }
    if (gameState === 'my_career_hub') {
      void refreshLeaderboard();
    }
  }, [authChecked, currentUser, gameState, refreshLeaderboard]);

  const careerLeaderboardRows = useMemo(() => {
    if (!myCareerSave) return [];
    const userId = currentUser?.id || GUEST_USER_ID;
    const isGuest = !currentUser || Boolean(currentUser.isGuest);
    const playerEntry = buildLeaderboardEntryFromCareer(
      myCareerSave,
      userId,
      isGuest ? undefined : userId
    );
    return buildMergedLeaderboard({
      userId,
      playerEntry,
      realEntries: realLeaderboardEntries,
      isGuest,
      snapshotSettled: isGuest || leaderboardSettled,
    });
  }, [myCareerSave, currentUser, realLeaderboardEntries, leaderboardSettled]);

  const persistMyCareer = useCallback((next: MyCareerSave | null) => {
    const normalized = next ? normalizeCareerSave(next) : null;
    setMyCareerSave(normalized);
    if (normalized) {
      void syncOwnLeaderboardEntry(currentUserRef.current, normalized);
    }
  }, []);

  const showNotification = useCallback((text: string) => {
    setHudNotification(text);
    if (notificationTimeoutRef.current) clearTimeout(notificationTimeoutRef.current);
    notificationTimeoutRef.current = window.setTimeout(() => {
      setHudNotification(null);
    }, 2200);
  }, []);

  const completeFinalStoryUnlock = useCallback(() => {
    setStoryCompleted(true);
    setUnlockedCars((prev) => Array.from(new Set([...prev, ...ALL_STORY_CAR_IDS])));
    writeStoryCompletedToStorage(true);
    setStoryUnlockBannerText('Parabéns! Todos os carros foram desbloqueados');
    showNotification('Parabéns! Todos os carros foram desbloqueados');
  }, [showNotification]);

  useEffect(() => {
    const unsub = raceNarrator.subscribeCaption(setNarratorCaption);
    return () => {
      unsub();
    };
  }, []);

  useEffect(() => {
    soundManager.setVolumes(
      settings.muted,
      settings.sfxVolume,
      settings.musicVolume,
      settings.engineVolume,
      settings.crowdVolume ?? 0.75,
      settings.radioVolume ?? 0.85
    );
    if (settings.narratorVoiceUri) {
      raceNarrator.setVoicePreference(settings.narratorVoiceUri);
    }
    raceNarrator.setSettings(
      settings.muted || settings.narratorMuted,
      settings.narratorVolume,
      settings.radioVolume ?? 0.85
    );
    raceEngineer.setEnabled(
      (settings.raceEngineerEnabled ?? true) &&
        !settings.muted &&
        !settings.narratorMuted &&
        (settings.radioVolume ?? 0.85) > 0.02
    );
    physicsEngineRef.current?.updateSettings({
      racingLineMode: settings.racingLineMode,
      brakingAssist: settings.brakingAssist,
      tractionControl: settings.tractionControl ?? true,
      steeringAssistEnabled: settings.steeringAssistEnabled ?? true,
      steeringAssist: settings.steeringAssist,
      steeringSensitivity: settings.steeringSensitivity,
      steeringResponse: settings.steeringResponse ?? 1.0,
      assistIntensity: settings.assistIntensity,
      realismLevel: settings.realismLevel,
    });
  }, [settings]);

  useEffect(() => {
    const npcOpen = Boolean(activeDialogueNpc);
    if (npcOpen) {
      raceNarrator.stopAll();
    }
    raceNarrator.setImportantSceneActive(gameState === 'countdown' || npcOpen);
  }, [gameState, activeDialogueNpc]);

  const updateSettings = useCallback((newSettings: Partial<PlayerSettings>) => {
    if (newSettings.narratorMuted !== undefined) {
      saveNarratorMutedToStorage(newSettings.narratorMuted);
      if (newSettings.narratorMuted === false) {
        raceNarrator.unlockAudio();
        raceNarrator.resetFailureState();
      }
    }
    if (newSettings.narratorVoiceUri !== undefined) {
      raceNarrator.setVoicePreference(newSettings.narratorVoiceUri);
    }
    if (newSettings.advertisingLevel !== undefined) {
      writeAdvertisingLevelToStorage(newSettings.advertisingLevel);
    }
    if (newSettings.rainDropsOnScreen !== undefined) {
      writeRainDropsToStorage(newSettings.rainDropsOnScreen);
    }
    setSettings((prev) => {
      const next = { ...prev, ...newSettings };
      if (newSettings.dynamicResolutionMode !== undefined && newSettings.dynamicResolution === undefined) {
        next.dynamicResolution = newSettings.dynamicResolutionMode !== 'off';
      } else if (
        newSettings.dynamicResolution !== undefined &&
        newSettings.dynamicResolutionMode === undefined
      ) {
        next.dynamicResolutionMode = newSettings.dynamicResolution ? 'balanced' : 'off';
      }
      return next;
    });
  }, []);

  const handleHudToggleNarratorMute = useCallback(() => {
    updateSettings({ narratorMuted: !settingsRef.current.narratorMuted });
  }, [updateSettings]);

  const handleHudPause = useCallback(() => {
    pausedReturnStateRef.current = gameStateRef.current === 'pit_test' ? 'pit_test' : 'racing';
    setGameState('paused');
  }, []);

  const handleHudToggleCamera = useCallback(() => {
    setSettings((prev) => {
      const next = CAMERA_MODES[(CAMERA_MODES.indexOf(prev.cameraMode) + 1) % CAMERA_MODES.length];
      return { ...prev, cameraMode: next };
    });
  }, []);

  const handleHudRespawn = useCallback(() => {
    physicsEngineRef.current?.resetPlayerToTrack();
  }, []);

  const handleHudSelectPitCompound = useCallback((compound: TireCompound) => {
    physicsEngineRef.current?.setNextPitCompound(compound);
    if (physicsEngineRef.current) {
      setHudPlayerCar({ ...physicsEngineRef.current.cars[0] });
    }
  }, []);

  const handleHudRequestPitStop = useCallback(() => {
    physicsEngineRef.current?.requestPitStop();
    if (physicsEngineRef.current) {
      setHudPlayerCar({ ...physicsEngineRef.current.cars[0] });
    }
  }, []);

  const handleHudRequestEngineerRadio = useCallback(() => {
    soundManager.userGesture();
    const physics = physicsEngineRef.current;
    if (physics && physics.cars[0]) {
      const activeWeather =
        physics.weatherOverride || trackDataRef.current?.theme.weather || 'clear';
      const sessionType =
        gameModeRef.current === 'my_career' ? activeCareerSessionRef.current : 'race';
      raceEngineer.requestRadioUpdate({
        playerCar: physics.cars[0],
        allCars: physics.cars,
        raceFlag: physics.raceFlag,
        weather: activeWeather,
        totalLaps: physics.raceLaps,
        sessionType,
        trackLength: physics.track.trackLength,
      });
    }
  }, []);

  const syncRendererResolution = useCallback(
    (cssW: number, cssH: number, s: PlayerSettings, dynScale: number) => {
      const renderer = rendererRef.current;
      const caps = gpuCapsRef.current;
      if (!renderer || !caps) return null;
      const safeCssW = Math.max(320, Math.round(cssW || window.innerWidth || 1280));
      const safeCssH = Math.max(240, Math.round(cssH || window.innerHeight || 720));
      const plan = resolveTargetResolution(s, safeCssW, safeCssH, caps, dynScale);
      const dprChanged = Math.abs(plan.appliedDpr - lastAppliedDprRef.current) >= 0.005;
      const cssChanged =
        lastCssSizeRef.current.w !== safeCssW || lastCssSizeRef.current.h !== safeCssH;
      const bufferMismatch =
        renderer.domElement.width !== plan.expectedDrawingWidth ||
        renderer.domElement.height !== plan.expectedDrawingHeight;
      const needsResize = dprChanged || cssChanged || bufferMismatch;

      if (needsResize) {
        lastAppliedDprRef.current = plan.appliedDpr;
        lastCssSizeRef.current.w = safeCssW;
        lastCssSizeRef.current.h = safeCssH;
        renderer.setPixelRatio(plan.appliedDpr);
        renderer.setSize(safeCssW, safeCssH, false);
      }

      renderer.getDrawingBufferSize(_drawSizeVec);
      lensDirtRef.current?.setAspect(safeCssW, safeCssH);
      if (composerRef.current) {
        if (needsResize) {
          if (dprChanged && !cssChanged) {
            composerRef.current.setPixelRatio(plan.appliedDpr);
          } else if (cssChanged && !dprChanged) {
            composerRef.current.setSize(safeCssW, safeCssH);
          } else {
            composerRef.current.setPixelRatio(plan.appliedDpr);
            composerRef.current.setSize(safeCssW, safeCssH);
          }
        }
        if (fxaaPassRef.current?.uniforms?.resolution) {
          fxaaPassRef.current.uniforms.resolution.value.set(
            1 / Math.max(1, _drawSizeVec.x),
            1 / Math.max(1, _drawSizeVec.y)
          );
        }
      }
      return plan;
    },
    []
  );

  const rebuildComposerForProfile = useCallback(
    (profile: ResolvedGraphicsProfile, cssW: number, cssH: number) => {
      const renderer = rendererRef.current;
      const scene = sceneRef.current;
      const camera = cameraRef.current;
      const caps = gpuCapsRef.current;
      if (!renderer || !scene || !camera || !caps) return;

      const storyFilmActive =
        gameModeRef.current === 'story' && settingsRef.current.storyFilmFilter !== false;
      const isMobileOrTablet = caps.isMobile || caps.isTablet;
      const useComposer =
        !PERF_FLAGS.noPost &&
        !caps.isSoftwareGl &&
        !isMobileOrTablet &&
        (profile.bloom || profile.ssao || storyFilmActive);
      if (!useComposer) {
        if (ssaoPassRef.current) {
          ssaoPassRef.current.dispose();
          ssaoPassRef.current = null;
        }
        if (colorGradePassRef.current) {
          lensDirtRef.current?.detachCompositePass(colorGradePassRef.current);
          colorGradePassRef.current.dispose();
          colorGradePassRef.current = null;
        }
        if (lensDirtPassRef.current) {
          lensDirtRef.current?.unregisterShaderPass(lensDirtPassRef.current);
          lensDirtPassRef.current.dispose();
          lensDirtPassRef.current = null;
        }
        if (composerRef.current) {
          composerRef.current.dispose();
          composerRef.current = null;
        }
        if (composerRtRef.current) {
          composerRtRef.current.dispose();
          composerRtRef.current = null;
        }
        bloomPassRef.current = null;
        fxaaPassRef.current = null;
        composerMsaaRef.current = -1;
        return;
      }

      // At 1440p/4K UHD (>=2500px), offscreen HalfFloat MSAA resolve wastes ~200MB/frame bandwidth;
      // FXAA handles edges cleanly at 4K pixel density while preserving 60 FPS Ultra performance.
      renderer.getDrawingBufferSize(_drawSizeVec);
      const currentDrawW = Math.max(1, Math.round(_drawSizeVec.x));
      const effectiveMsaaSamples = currentDrawW >= 2500 ? 0 : profile.msaaSamples;

      if (
        composerRef.current &&
        composerMsaaRef.current === effectiveMsaaSamples &&
        Boolean(ssaoPassRef.current) === profile.ssao
      ) {
        if (ssaoPassRef.current) {
          ssaoPassRef.current.enabled = profile.ssao;
          ssaoPassRef.current.blendIntensity = profile.ssaoIntensity;
        }
        if (bloomPassRef.current) {
          bloomPassRef.current.enabled = profile.bloom;
          bloomPassRef.current.strength = profile.bloomStrength;
          bloomPassRef.current.radius = profile.bloomRadius;
          bloomPassRef.current.threshold = profile.bloomThreshold;
        }
        applyColorGradeMode(
          colorGradePassRef.current,
          storyFilmActive,
          profile.toneMappingCalibrated
        );
        if (fxaaPassRef.current) {
          fxaaPassRef.current.enabled = profile.antialias && effectiveMsaaSamples < 2;
        }
        return;
      }

      if (ssaoPassRef.current) {
        ssaoPassRef.current.dispose();
        ssaoPassRef.current = null;
      }
      if (colorGradePassRef.current) {
        lensDirtRef.current?.detachCompositePass(colorGradePassRef.current);
        colorGradePassRef.current.dispose();
        colorGradePassRef.current = null;
      }
      if (lensDirtPassRef.current) {
        lensDirtRef.current?.unregisterShaderPass(lensDirtPassRef.current);
        lensDirtPassRef.current.dispose();
        lensDirtPassRef.current = null;
      }
      if (composerRef.current) {
        composerRef.current.dispose();
        composerRef.current = null;
      }
      if (composerRtRef.current) {
        composerRtRef.current.dispose();
        composerRtRef.current = null;
      }

      composerDisabledRef.current = false;
      try {
        renderer.getDrawingBufferSize(_drawSizeVec);
        const drawW = Math.max(1, Math.round(_drawSizeVec.x));
        const drawH = Math.max(1, Math.round(_drawSizeVec.y));
        const targetMsaaSamples = drawW >= 2500 ? 0 : profile.msaaSamples;
        const safeCssW = Math.max(320, Math.round(cssW || window.innerWidth || 1280));
        const safeCssH = Math.max(240, Math.round(cssH || window.innerHeight || 720));
        const glCtx = renderer.getContext();
        const supportsHalfFloatRt =
          renderer.capabilities.isWebGL2
            ? Boolean(
                glCtx.getExtension('EXT_color_buffer_float') ||
                  glCtx.getExtension('EXT_color_buffer_half_float')
              )
            : Boolean(glCtx.getExtension('EXT_color_buffer_half_float'));
        const rt = new THREE.WebGLRenderTarget(safeCssW, safeCssH, {
          type: supportsHalfFloatRt ? THREE.HalfFloatType : THREE.UnsignedByteType,
          samples: renderer.capabilities.isWebGL2 ? targetMsaaSamples : 0,
        });
        rt.texture.colorSpace = THREE.LinearSRGBColorSpace;
        const composer = new EffectComposer(renderer, rt);
        composer.setPixelRatio(lastAppliedDprRef.current);

        const renderPass = new RenderPass(scene, camera);
        composer.addPass(renderPass);

        if (profile.ssao) {
          const aoScale = drawW >= 2400 ? 0.25 : drawW >= 1700 ? 0.35 : 0.45;
          const aoW = Math.max(1, Math.round(drawW * aoScale));
          const aoH = Math.max(1, Math.round(drawH * aoScale));
          const ssaoPass = new SceneSafeGTAOPass(scene, camera, aoW, aoH);
          ssaoPass.updateGtaoMaterial({
            radius: profile.ssaoRadius,
            samples: profile.ssaoSamples,
            distanceExponent: 1.5,
            thickness: 1.0,
            distanceFallOff: 1.0,
            scale: 1.0,
          });
          ssaoPass.updatePdMaterial({
            lumaPhi: 10,
            depthPhi: 2,
            normalPhi: 3,
            radius: 4,
            rings: 1,
            samples: 4,
          });
          ssaoPass.blendIntensity = profile.ssaoIntensity;
          composer.addPass(ssaoPass);
          ssaoPassRef.current = ssaoPass;
        }

        const bloomPass = new HalfResBloomPass(
          new THREE.Vector2(
            Math.min(960, Math.max(1, Math.round(drawW * 0.5))),
            Math.min(540, Math.max(1, Math.round(drawH * 0.5)))
          ),
          profile.bloomStrength,
          profile.bloomRadius,
          profile.bloomThreshold
        );
        bloomPass.enabled = profile.bloom;
        composer.addPass(bloomPass);

        // ColorGradeOutputPass handles tone mapping + sRGB conversion + color grade + lens dirt in 1 pass
        const colorGradePass = createColorGradePass();
        applyColorGradeMode(colorGradePass, storyFilmActive, profile.toneMappingCalibrated);
        if (lensDirtRef.current) {
          lensDirtRef.current.attachCompositePass(colorGradePass);
        }
        composer.addPass(colorGradePass);

        const fxaaPass = new ShaderPass(FXAAShader);
        fxaaPass.uniforms.resolution.value.set(1 / drawW, 1 / drawH);
        fxaaPass.enabled = profile.antialias && targetMsaaSamples < 2;
        composer.addPass(fxaaPass);

        composerRtRef.current = rt;
        composerRef.current = composer;
        bloomPassRef.current = bloomPass;
        colorGradePassRef.current = colorGradePass;
        lensDirtPassRef.current = null;
        fxaaPassRef.current = fxaaPass;
        composerMsaaRef.current = targetMsaaSamples;
      } catch {
        ssaoPassRef.current?.dispose();
        ssaoPassRef.current = null;
        if (colorGradePassRef.current) {
          lensDirtRef.current?.detachCompositePass(colorGradePassRef.current);
          colorGradePassRef.current.dispose();
        }
        colorGradePassRef.current = null;
        lensDirtRef.current?.unregisterShaderPass(lensDirtPassRef.current);
        lensDirtPassRef.current = null;
        composerRef.current = null;
        composerRtRef.current = null;
        bloomPassRef.current = null;
        fxaaPassRef.current = null;
        composerMsaaRef.current = -1;
      }
    },
    []
  );

  const pushRenderMetrics = useCallback(() => {
    const renderer = rendererRef.current;
    const container = containerRef.current;
    const caps = gpuCapsRef.current;
    const profile = activeProfileRef.current;
    if (!renderer || !container || !caps || !profile) return;

    const cssW = container.clientWidth || window.innerWidth;
    const cssH = container.clientHeight || window.innerHeight;
    renderer.getDrawingBufferSize(_drawSizeVec);
    const plan = resolveTargetResolution(
      settingsRef.current,
      cssW,
      cssH,
      caps,
      dynResScaleRef.current
    );

    const drawW = Math.round(_drawSizeVec.x);
    const drawH = Math.round(_drawSizeVec.y);
    const longDraw = Math.max(drawW, drawH);
    const shortDraw = Math.min(drawW, drawH);
    const is4kReal = longDraw >= 3600 && shortDraw >= 2050;

    setRenderMetrics({
      cssWidth: Math.round(cssW),
      cssHeight: Math.round(cssH),
      drawingWidth: drawW,
      drawingHeight: drawH,
      targetWidth: plan.targetWidth,
      targetHeight: plan.targetHeight,
      effectiveDpr: Number(lastAppliedDprRef.current.toFixed(2)),
      nativeDpr: Number((window.devicePixelRatio || 1).toFixed(2)),
      dynamicScale: Number(dynResScaleRef.current.toFixed(2)),
      fps: Math.max(1, Math.round(metricsWindowRef.current.fps)),
      maxTextureSize: caps.maxTextureSize,
      maxRenderbufferSize: caps.maxRenderbufferSize,
      maxViewportWidth: caps.maxViewportWidth,
      maxViewportHeight: caps.maxViewportHeight,
      maxAnisotropy: caps.maxAnisotropy,
      maxSamples: caps.maxSamples,
      isWebGL2: caps.isWebGL2,
      isSoftwareGl: caps.isSoftwareGl,
      isMobile: caps.isMobile,
      is4kRequested: plan.is4kRequested,
      is4kAchieved: is4kReal && plan.is4kAchieved,
      limitReason: plan.limitReason,
      activeProfileLabel: profile.profileLabel,
      gpuRendererName: caps.gpuRendererName,
    });
  }, []);

  const updateSunShadowTransform = useCallback(
    (focusPos: THREE.Vector3, trackData: TrackData, profile: ResolvedGraphicsProfile) => {
      const dirLight = dirLightRef.current;
      if (!dirLight) return;
      _sunDirScratch.copy(trackData.skyDome.sunDir).normalize();
      if (profile.enableShadows) {
        const shadowAnchor = profile.followCarShadows
          ? focusPos
          : trackData.samplePoints[0] || focusPos;
        const half = profile.shadowFrustumHalf;
        const texelSize = (half * 2) / Math.max(256, profile.shadowMapSize);

        _sunRightScratch.crossVectors(_worldUpVec, _sunDirScratch);
        if (_sunRightScratch.lengthSq() < 0.0001) {
          _sunRightScratch.set(1, 0, 0);
        } else {
          _sunRightScratch.normalize();
        }
        _sunUpScratch.crossVectors(_sunDirScratch, _sunRightScratch).normalize();

        const projX = Math.round(shadowAnchor.dot(_sunRightScratch) / texelSize) * texelSize;
        const projY = Math.round(shadowAnchor.dot(_sunUpScratch) / texelSize) * texelSize;
        const projZ = shadowAnchor.dot(_sunDirScratch);

        _snappedFocusScratch
          .set(0, 0, 0)
          .addScaledVector(_sunRightScratch, projX)
          .addScaledVector(_sunUpScratch, projY)
          .addScaledVector(_sunDirScratch, projZ);

        const targetPosX = _snappedFocusScratch.x + _sunDirScratch.x * 240;
        const targetPosY = _snappedFocusScratch.y + _sunDirScratch.y * 240;
        const targetPosZ = _snappedFocusScratch.z + _sunDirScratch.z * 240;
        if (
          dirLight.target.position.distanceToSquared(_snappedFocusScratch) > 1e-6 ||
          Math.abs(dirLight.position.x - targetPosX) > 0.01 ||
          Math.abs(dirLight.position.y - targetPosY) > 0.01 ||
          Math.abs(dirLight.position.z - targetPosZ) > 0.01
        ) {
          dirLight.target.position.copy(_snappedFocusScratch);
          dirLight.position.set(targetPosX, targetPosY, targetPosZ);
          dirLight.target.updateMatrixWorld();
        }
      } else {
        _sunRightScratch.crossVectors(_worldUpVec, _sunDirScratch);
        if (_sunRightScratch.lengthSq() < 0.0001) _sunRightScratch.set(1, 0, 0);
        else _sunRightScratch.normalize();
      }

      if (fillLightRef.current && fillLightRef.current.intensity > 0.01) {
        fillLightRef.current.position.set(
          focusPos.x - _sunDirScratch.x * 110,
          focusPos.y + 85,
          focusPos.z - _sunDirScratch.z * 110
        );
        fillLightRef.current.target.position.copy(focusPos);
        fillLightRef.current.target.updateMatrixWorld();
      }
      if (rimLightRef.current && rimLightRef.current.intensity > 0.01) {
        rimLightRef.current.position.set(
          focusPos.x - _sunDirScratch.x * 95 + _sunRightScratch.x * 55,
          focusPos.y + 38,
          focusPos.z - _sunDirScratch.z * 95 + _sunRightScratch.z * 55
        );
        rimLightRef.current.target.position.copy(focusPos);
        rimLightRef.current.target.updateMatrixWorld();
      }
    },
    []
  );

  const applyOutdoorLightingAndEnv = useCallback(
    (trackData: TrackData, weatherMode: WeatherMode, profile: ResolvedGraphicsProfile) => {
      const scene = sceneRef.current;
      const renderer = rendererRef.current;
      const dirLight = dirLightRef.current;
      const hemiLight = hemiLightRef.current;
      const camera = cameraRef.current;
      if (!scene || !renderer || !dirLight || !hemiLight) return;

      const sky = trackData.skyDome;
      if (camera) {
        sky.update(0, camera.position);
      }

      const isNightMode = weatherMode === 'night';
      const isSunsetMode = weatherMode === 'sunset';
      const isRainMode = weatherMode === 'rain';
      const isFogMode = weatherMode === 'fog';
      const isMonacoSunMode = weatherMode === 'monaco_sun';
      const baseThemeWeather = TRACK_THEMES[trackData.theme.id]?.weather;
      const usesDefaultClearPalette =
        weatherMode === 'clear' && baseThemeWeather === 'clear';

      const bgColor = isRainMode
        ? '#454e59'
        : isFogMode
        ? '#9aa1ab'
        : isNightMode
        ? '#0d121c'
        : isSunsetMode
        ? '#9e532b'
        : usesDefaultClearPalette
        ? trackData.theme.skyColor
        : isMonacoSunMode
        ? '#4d87be'
        : `#${sky.midColor.getHexString()}`;
      const fogColor = isRainMode
        ? '#58616c'
        : isFogMode
        ? '#c2c7cf'
        : isNightMode
        ? '#141b26'
        : isSunsetMode
        ? '#cfa98a'
        : usesDefaultClearPalette
        ? trackData.theme.horizonColor
        : isMonacoSunMode
        ? '#c4d5e3'
        : `#${sky.fogColor.getHexString()}`;
      const baseFogDensity = isRainMode
        ? 0.0024
        : isFogMode
        ? 0.0068
        : isNightMode
        ? 0.00118
        : isSunsetMode
        ? 0.00105
        : isMonacoSunMode
        ? 0.00088
        : 0.00115;

      scene.background = new THREE.Color(bgColor);
      scene.fog = new THREE.FogExp2(fogColor, baseFogDensity * profile.fogDensityScale);

      dirLight.color.copy(
        isSunsetMode
          ? new THREE.Color('#e8c49e')
          : isNightMode
          ? new THREE.Color('#dbeafe')
          : sky.sunColor
      );
      dirLight.castShadow = profile.enableShadows;
      dirLight.shadow.camera.left = -profile.shadowFrustumHalf;
      dirLight.shadow.camera.right = profile.shadowFrustumHalf;
      dirLight.shadow.camera.top = profile.shadowFrustumHalf;
      dirLight.shadow.camera.bottom = -profile.shadowFrustumHalf;
      dirLight.shadow.camera.near = 10;
      dirLight.shadow.camera.far = 780;
      dirLight.shadow.camera.updateProjectionMatrix();
      dirLight.intensity = isRainMode
        ? 0.94
        : isFogMode
        ? 0.86
        : isNightMode
        ? 1.14
        : isSunsetMode
        ? 1.46
        : isMonacoSunMode
        ? 1.52
        : sky.sunIntensity;

      hemiLight.color.copy(
        isSunsetMode
          ? new THREE.Color('#c47c4f')
          : isNightMode
          ? new THREE.Color('#2c4875')
          : sky.midColor
      );
      hemiLight.groundColor.copy(
        isSunsetMode
          ? new THREE.Color('#4a392b')
          : isNightMode
          ? new THREE.Color('#1e293b')
          : sky.groundColor
      );
      hemiLight.intensity = isNightMode
        ? 0.95
        : isSunsetMode
        ? 0.8
        : sky.hemiIntensity;

      if (fillLightRef.current) {
        fillLightRef.current.color.copy(
          isSunsetMode ? new THREE.Color('#8ea6bf') : isNightMode ? new THREE.Color('#93c5fd') : sky.midColor
        );
        fillLightRef.current.intensity =
          (isNightMode
            ? 0.82
            : isRainMode
            ? 0.48
            : isSunsetMode
            ? 0.54
            : 0.62) * profile.fillLightScale;
      }
      if (rimLightRef.current) {
        rimLightRef.current.color.copy(
          isSunsetMode ? new THREE.Color('#e8ceb2') : isNightMode ? new THREE.Color('#fef3c7') : sky.sunColor
        );
        rimLightRef.current.intensity =
          (isNightMode ? 0.98 : isSunsetMode ? 0.88 : 0.66) * profile.rimLightScale;
      }
      if (carHeadlightRef.current) {
        carHeadlightRef.current.intensity = isNightMode ? 48 : 0;
      }

      // Dynamic wet-asphalt / night / sunset specular reflection calibration (gated by profile.useWetClearcoat)
      const roadMats = Array.isArray(trackData.roadMesh.material)
        ? trackData.roadMesh.material
        : [trackData.roadMesh.material];
      const isWetSurface = isRainMode || isFogMode;
      roadMats.forEach((mat) => {
        if (mat instanceof THREE.MeshStandardMaterial) {
          mat.roughness = isRainMode
            ? 0.30
            : isFogMode
            ? 0.52
            : isNightMode
            ? 0.62
            : isSunsetMode
            ? 0.84
            : 0.92;
          mat.metalness = isRainMode ? 0.14 : isFogMode ? 0.08 : isNightMode ? 0.04 : 0.02;
          mat.envMapIntensity = isRainMode
            ? 1.02 * profile.envIntensity
            : isFogMode
            ? 0.78 * profile.envIntensity
            : isNightMode
            ? 0.78 * profile.envIntensity
            : isSunsetMode
            ? 0.54 * profile.envIntensity
            : 0.38 * profile.envIntensity;
          mat.needsUpdate = true;
        }
      });

      const envSig = `${trackData.theme.id}|${weatherMode}|${profile.envMapSize}`;
      if (outdoorEnvSigRef.current !== envSig || !outdoorEnvTexRef.current) {
        const nextEnv = buildOutdoorEnvironmentTexture(renderer, sky, profile.envMapSize);
        if (nextEnv) {
          if (outdoorEnvTexRef.current) {
            outdoorEnvTexRef.current.dispose();
          }
          outdoorEnvTexRef.current = nextEnv;
          outdoorEnvSigRef.current = envSig;
        }
      }
      scene.environment = outdoorEnvTexRef.current || studioEnvTexRef.current;
      scene.environmentIntensity = profile.envIntensity;

      const hasTerrainRelief = Boolean(
        trackData.sceneryGroup.getObjectByName('track_terrain_relief')
      );
      const ground = scene.getObjectByName('world_ground') as THREE.Mesh;
      if (ground) {
        if (hasTerrainRelief || PERF_FLAGS.noTerrain) {
          // Sculpted 3D track_terrain_relief covers the entire circuit; keeping the flat -6m plane visible slices through depressed sections like Interlagos.
          ground.visible = false;
        } else {
          ground.visible = true;
          ground.receiveShadow = profile.enableShadows;
          const gMat = ground.material as THREE.MeshStandardMaterial;
          gMat.envMapIntensity = (isWetSurface ? 0.42 : 0.25) * profile.envIntensity;
        }
      }
    },
    []
  );

  const applyStoryWorldLighting = useCallback(
    (
      sky: AtmosphericSkyRig,
      weatherMode: WeatherMode,
      shadowFrustum: number,
      profile: ResolvedGraphicsProfile
    ) => {
      const scene = sceneRef.current;
      const renderer = rendererRef.current;
      const dirLight = dirLightRef.current;
      const hemiLight = hemiLightRef.current;
      const camera = cameraRef.current;
      if (!scene || !renderer || !dirLight || !hemiLight) return;

      const filmEnabled = settingsRef.current.storyFilmFilter !== false;

      if (camera) {
        sky.update(0, camera.position);
      }

      _sunDirScratch.copy(sky.sunDir).normalize();
      dirLight.color.copy(sky.sunColor);
      if (filmEnabled) {
        dirLight.color.lerp(_storyWarmGold, sky.isNight ? 0.28 : weatherMode === 'rain' ? 0.16 : 0.24);
      }
      dirLight.castShadow = profile.enableShadows;
      dirLight.target.position.set(0, 0, 0);
      dirLight.position.copy(_sunDirScratch).multiplyScalar(140);
      dirLight.target.updateMatrixWorld();
      dirLight.shadow.camera.left = -shadowFrustum;
      dirLight.shadow.camera.right = shadowFrustum;
      dirLight.shadow.camera.top = shadowFrustum;
      dirLight.shadow.camera.bottom = -shadowFrustum;
      dirLight.shadow.camera.near = 5;
      dirLight.shadow.camera.far = 360;
      dirLight.shadow.camera.updateProjectionMatrix();
      const baseDirIntensity =
        weatherMode === 'rain'
          ? 1.05
          : weatherMode === 'fog'
          ? 0.92
          : sky.isNight
          ? 0.96
          : sky.sunIntensity;
      // Soft contrast: gently tame harsh highlights while raising shadow fill
      dirLight.intensity = filmEnabled ? baseDirIntensity * 0.91 : baseDirIntensity;

      hemiLight.color.copy(sky.midColor);
      hemiLight.groundColor.copy(sky.groundColor);
      if (filmEnabled) {
        hemiLight.color.lerp(_storySoftSky, sky.isNight ? 0.14 : 0.18);
        hemiLight.groundColor.lerp(_storyWarmGround, 0.24);
      }
      hemiLight.intensity = filmEnabled ? sky.hemiIntensity * 1.14 : sky.hemiIntensity;

      if (fillLightRef.current) {
        fillLightRef.current.color.copy(sky.midColor);
        if (filmEnabled) {
          fillLightRef.current.color.lerp(_storySoftSky, 0.22);
        }
        fillLightRef.current.position.set(-_sunDirScratch.x * 95, 72, -_sunDirScratch.z * 95);
        fillLightRef.current.target.position.set(0, 0, 0);
        fillLightRef.current.target.updateMatrixWorld();
        const baseFill = sky.isNight ? 0.58 : weatherMode === 'rain' ? 0.45 : 0.62;
        fillLightRef.current.intensity =
          baseFill * (filmEnabled ? 1.18 : 1.0) * profile.fillLightScale;
      }
      if (rimLightRef.current) {
        rimLightRef.current.color.copy(sky.sunColor);
        if (filmEnabled) {
          rimLightRef.current.color.lerp(_storyAmberRim, 0.34);
        }
        rimLightRef.current.position.set(-_sunDirScratch.x * 75 + 32, 36, -_sunDirScratch.z * 75 - 24);
        rimLightRef.current.target.position.set(0, 0, 0);
        rimLightRef.current.target.updateMatrixWorld();
        const baseRim = sky.isNight ? 0.72 : 0.68;
        rimLightRef.current.intensity =
          baseRim * (filmEnabled ? 1.16 : 1.0) * profile.rimLightScale;
      }
      if (carHeadlightRef.current) {
        carHeadlightRef.current.intensity = sky.isNight ? 36 : 0;
      }

      const envSig = `story|${weatherMode}|${sky.isNight}|${sky.sunDir.x.toFixed(2)}|${profile.envMapSize}`;
      if (outdoorEnvSigRef.current !== envSig || !outdoorEnvTexRef.current) {
        const nextEnv = buildOutdoorEnvironmentTexture(renderer, sky, profile.envMapSize);
        if (nextEnv) {
          if (outdoorEnvTexRef.current) {
            outdoorEnvTexRef.current.dispose();
          }
          outdoorEnvTexRef.current = nextEnv;
          outdoorEnvSigRef.current = envSig;
        }
      }
      scene.environment = outdoorEnvTexRef.current || studioEnvTexRef.current;
      scene.environmentIntensity = filmEnabled
        ? profile.envIntensity * 0.94
        : profile.envIntensity;
      renderer.toneMapping = profile.toneMappingCalibrated
        ? THREE.ACESFilmicToneMapping
        : THREE.LinearToneMapping;
      renderer.toneMappingExposure =
        !profile.toneMappingCalibrated && !filmEnabled
          ? 1.0
          : profile.exposure * (filmEnabled ? STORY_FILM_GRADE.exposure : COLOR_GRADE.exposure);
      applyColorGradeMode(colorGradePassRef.current, filmEnabled, profile.toneMappingCalibrated);
    },
    []
  );

  const ensureStudioEnvTex = useCallback(() => {
    if (studioEnvTexRef.current) return studioEnvTexRef.current;
    const renderer = rendererRef.current;
    if (!renderer) return null;
    try {
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      studioEnvTexRef.current = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
      pmremGenerator.dispose();
      renderer.info.reset();
    } catch (e) {
      console.warn('RoomEnvironment skipped:', e);
    }
    return studioEnvTexRef.current;
  }, []);

  const applyStudioEnvironment = useCallback((profile: ResolvedGraphicsProfile) => {
    const scene = sceneRef.current;
    if (!scene) return;
    const studioEnv = ensureStudioEnvTex();
    if (studioEnv) {
      scene.environment = studioEnv;
    }
    scene.environmentIntensity = THREE.MathUtils.clamp(profile.envIntensity * 0.85, 0.32, 0.7);
    if (dirLightRef.current) dirLightRef.current.intensity = 0;
    if (fillLightRef.current) fillLightRef.current.intensity = 0;
    if (rimLightRef.current) rimLightRef.current.intensity = 0;
    if (carHeadlightRef.current) carHeadlightRef.current.intensity = 0;
    if (hemiLightRef.current) {
      hemiLightRef.current.color.set('#e2e8f0');
      hemiLightRef.current.groundColor.set('#0f172a');
      hemiLightRef.current.intensity = 0.36;
    }
  }, [ensureStudioEnvTex]);

  const updateCustomization = (patch: Partial<CarCustomization>) => {
    setCustomization((prev) => ({ ...prev, ...patch }));
  };

  const grantTrophies = useCallback((trophyIds: string[]) => {
    const uniqueIds = Array.from(new Set(trophyIds));
    if (uniqueIds.length === 0) return;
    const currentUnlocked = unlockedTrophiesRef.current;
    const added = uniqueIds.filter((id) => !currentUnlocked.includes(id));
    if (added.length === 0) {
      setNewlyUnlockedTrophies([]);
      return;
    }
    const nextUnlocked = [...currentUnlocked, ...added];
    unlockedTrophiesRef.current = nextUnlocked;
    setNewlyUnlockedTrophies(added);
    setUnlockedTrophies(nextUnlocked);
  }, []);

  const unlockNextTrack = useCallback((finishedTrackId: string) => {
    const curIdx = ALL_TRACK_IDS.indexOf(finishedTrackId);
    if (curIdx !== -1 && curIdx < ALL_TRACK_IDS.length - 1) {
      const nextId = ALL_TRACK_IDS[curIdx + 1];
      setUnlockedTracks((prev) => {
        if (!prev.includes(nextId)) {
          return [...prev, nextId];
        }
        return prev;
      });
    }
  }, []);

  const saveRaceRecord = useCallback(
    (trackId: string, lapTime: number, totalTime: number, won: boolean) => {
      setRecords((prev) => {
        const existing = prev[trackId] || { trackId, bestLap: 9999, bestTotal: 9999, wins: 0 };
        const updated: TrackRecord = {
          trackId,
          bestLap: Math.min(existing.bestLap, lapTime),
          bestTotal: Math.min(existing.bestTotal, totalTime),
          wins: existing.wins + (won ? 1 : 0),
        };
        return { ...prev, [trackId]: updated };
      });
    },
    []
  );

  // Initialize Three.js WebGL Scene once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return false;
      }
    })();
    isSoftwareGlRef.current = isSoftwareGl;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0f172a');
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(65, width / Math.max(1, height), 0.1, 3400);
    camera.position.set(0, 14, 35);
    cameraRef.current = camera;

    const initialQuality = settingsRef.current.graphicsQuality;
    const wantInitialAntialias =
      !isSoftwareGl &&
      initialQuality !== 'very_low' &&
      initialQuality !== 'low' &&
      !(initialQuality === 'custom' && settingsRef.current.customGraphics?.antialias === false);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: wantInitialAntialias,
        stencil: false,
        powerPreference: 'high-performance',
      });
    } catch {
      renderer = new THREE.WebGLRenderer({
        antialias: false,
        stencil: false,
        powerPreference: 'default',
      });
    }
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.info.autoReset = false;
    const gpuCaps = detectGpuCapabilities(renderer, isSoftwareGl);
    gpuCapsRef.current = gpuCaps;
    setRecommendedGridSize(detectRecommendedGridSize(gpuCaps));
    const initialProfile = resolveGraphicsProfile(settingsRef.current, gpuCaps);
    activeProfileRef.current = initialProfile;
    prevTrackBuildSigRef.current = getTrackBuildSignature(initialProfile);
    renderer.toneMapping = initialProfile.toneMappingCalibrated
      ? THREE.ACESFilmicToneMapping
      : THREE.LinearToneMapping;
    setCarBuilderVisualProfile({
      carClearcoat: initialProfile.carClearcoat,
      satinCarbon: initialProfile.satinCarbon,
      contactShadow: initialProfile.contactShadow,
      carMaterialTier:
        gpuCaps.isMobile || gpuCaps.isTablet || gpuCaps.isSoftwareGl
          ? 'lambert'
          : 'physical',
    });

    const initialPlan = resolveTargetResolution(
      settingsRef.current,
      width,
      height,
      gpuCaps,
      dynResScaleRef.current
    );
    lastAppliedDprRef.current = initialPlan.appliedDpr;
    lastCssSizeRef.current = {
      w: Math.max(320, Math.round(width || window.innerWidth || 1280)),
      h: Math.max(240, Math.round(height || window.innerHeight || 720)),
    };
    renderer.setPixelRatio(initialPlan.appliedDpr);
    renderer.shadowMap.enabled = initialProfile.enableShadows;
    renderer.shadowMap.type = initialProfile.shadowType;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = initialProfile.enableShadows;
    renderer.setSize(width, height, false);

    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
      setWebglLost(true);
    };
    const handleContextRestored = () => {
      setWebglLost(false);
      if (container && renderer && camera && gpuCapsRef.current && activeProfileRef.current) {
        const w = Math.max(320, container.clientWidth || window.innerWidth || 1280);
        const h = Math.max(240, container.clientHeight || window.innerHeight || 720);
        camera.aspect = Math.max(0.2, w / Math.max(1, h));
        camera.far = activeProfileRef.current.cameraFar;
        camera.updateProjectionMatrix();
        syncRendererResolution(w, h, settingsRef.current, dynResScaleRef.current);
      }
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored, false);

    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x334155, 0.78);
    scene.add(hemiLight);
    hemiLightRef.current = hemiLight;

    const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.3);
    dirLight.position.set(120, 220, 80);
    dirLight.castShadow = initialProfile.enableShadows;
    dirLight.shadow.mapSize.width = initialProfile.shadowMapSize;
    dirLight.shadow.mapSize.height = initialProfile.shadowMapSize;
    dirLight.shadow.radius = initialProfile.shadowRadius;
    dirLight.shadow.camera.near = 10;
    dirLight.shadow.camera.far = 780;
    const d = initialProfile.shadowFrustumHalf;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    dirLight.shadow.bias = -0.00035;
    dirLight.shadow.normalBias = 0.028;
    scene.add(dirLight);
    scene.add(dirLight.target);
    dirLightRef.current = dirLight;

    const fillLight = new THREE.DirectionalLight('#bae6fd', 0.35);
    fillLight.position.set(-110, 85, -90);
    scene.add(fillLight);
    scene.add(fillLight.target);
    fillLightRef.current = fillLight;

    const rimLight = new THREE.DirectionalLight('#fffbeb', 0.25);
    rimLight.position.set(-80, 38, -110);
    scene.add(rimLight);
    scene.add(rimLight.target);
    rimLightRef.current = rimLight;

    const carHeadlight = new THREE.SpotLight('#fff9e8', 0, 145, 0.62, 0.75, 1.2);
    carHeadlight.castShadow = false;
    scene.add(carHeadlight);
    scene.add(carHeadlight.target);
    carHeadlightRef.current = carHeadlight;

    const groundGeo = new THREE.PlaneGeometry(4200, 4200);
    const groundMat = new THREE.MeshStandardMaterial({
      color: '#090e1a',
      roughness: 0.92,
      metalness: 0.05,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.name = 'world_ground';
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -6.0;
    ground.receiveShadow = initialProfile.enableShadows;
    markPerfCategory(ground, 'terrain');
    scene.add(ground);

    camera.far = initialProfile.cameraFar;
    camera.fov = 44;
    camera.updateProjectionMatrix();
    const initialStoryFilm =
      gameModeRef.current === 'story' && settingsRef.current.storyFilmFilter !== false;
    renderer.toneMappingExposure =
      initialProfile.exposure *
      (initialStoryFilm ? STORY_FILM_GRADE.exposure : COLOR_GRADE.exposure);
    const lensDirt = new LensDirtController();
    lensDirt.setAspect(width, height);
    lensDirtRef.current = lensDirt;
    if (authCheckedRef.current && currentUserRef.current) {
      rebuildComposerForProfile(initialProfile, width, height);
    }
    pushRenderMetrics();

    let orientationResizeTimer: number | null = null;
    let resizeRafId = 0;
    const handleResize = () => {
      if (!container || !renderer || !camera) return;
      const w = Math.max(320, container.clientWidth || window.visualViewport?.width || window.innerWidth || 1280);
      const h = Math.max(240, container.clientHeight || window.visualViewport?.height || window.innerHeight || 720);
      camera.aspect = Math.max(0.2, w / Math.max(1, h));
      camera.updateProjectionMatrix();
      syncRendererResolution(w, h, settingsRef.current, dynResScaleRef.current);
      pushRenderMetrics();
    };
    const scheduleCoalescedResize = () => {
      if (resizeRafId) return;
      resizeRafId = window.requestAnimationFrame(() => {
        resizeRafId = 0;
        handleResize();
      });
    };
    const handleOrientationResize = () => {
      handleResize();
      if (orientationResizeTimer !== null) window.clearTimeout(orientationResizeTimer);
      orientationResizeTimer = window.setTimeout(handleResize, 140);
    };
    const containerResizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            scheduleCoalescedResize();
          })
        : null;
    containerResizeObserver?.observe(container);
    window.addEventListener('resize', scheduleCoalescedResize);
    window.addEventListener('orientationchange', handleOrientationResize);
    window.visualViewport?.addEventListener('resize', scheduleCoalescedResize);

    const resetInputObj = (obj: InputState) => {
      obj.forward = false;
      obj.backward = false;
      obj.left = false;
      obj.right = false;
      obj.respawn = false;
    };

    const clearAllInputs = () => {
      resetInputObj(keyboardInputRef.current);
      resetInputObj(pointerInputRef.current);
      resetInputObj(gamepadInputRef.current);
      resetInputObj(inputRef.current);
    };

    const handleVisibility = () => {
      if (document.hidden) {
        clearAllInputs();
        setGameState((prev) => {
          if (prev === 'racing' || prev === 'pit_test') {
            pausedReturnStateRef.current = prev;
            return 'paused';
          }
          return prev;
        });
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('blur', clearAllInputs);

    const isEditableElement = (el: EventTarget | Element | null): boolean => {
      if (!el || !(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      soundManager.userGesture();
      raceNarrator.unlockAudio();
      if (isEditableElement(e.target) || isEditableElement(document.activeElement)) {
        return;
      }
      const key = e.key.toLowerCase();
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code) || e.key === ' ') {
        e.preventDefault();
      }
      if (key === 'w' || code === 'KeyW' || code === 'ArrowUp') keyboardInputRef.current.forward = true;
      if (key === 's' || code === 'KeyS' || code === 'ArrowDown') keyboardInputRef.current.backward = true;
      if (key === 'a' || code === 'KeyA' || code === 'ArrowLeft') keyboardInputRef.current.left = true;
      if (key === 'd' || code === 'KeyD' || code === 'ArrowRight') keyboardInputRef.current.right = true;
      if ((key === 'e' || code === 'KeyE') && !e.repeat) {
        if (gameStateRef.current === 'paddock_hub') {
          if (activeDialogueNpcRef.current) {
            setActiveDialogueNpc(null);
          } else if (nearestNpcRef.current) {
            setActiveDialogueNpc(nearestNpcRef.current);
          }
        }
      }
      if (key === 'r' || code === 'KeyR') keyboardInputRef.current.respawn = true;
      if ((key === 'b' || code === 'KeyB') && !e.repeat) {
        physicsEngineRef.current?.requestPitStop();
      }
      if ((key === 't' || code === 'KeyT') && !e.repeat && gameStateRef.current === 'racing') {
        const physics = physicsEngineRef.current;
        if (physics && physics.cars[0]) {
          const activeWeather =
            physics.weatherOverride || trackDataRef.current?.theme.weather || 'clear';
          const sessionType =
            gameModeRef.current === 'my_career' ? activeCareerSessionRef.current : 'race';
          raceEngineer.requestRadioUpdate({
            playerCar: physics.cars[0],
            allCars: physics.cars,
            raceFlag: physics.raceFlag,
            weather: activeWeather,
            totalLaps: physics.raceLaps,
            sessionType,
            trackLength: physics.track.trackLength,
          });
        }
      }
      if ((key === 'c' || code === 'KeyC') && !e.repeat) {
        setSettings((prev) => {
          const next = CAMERA_MODES[(CAMERA_MODES.indexOf(prev.cameraMode) + 1) % CAMERA_MODES.length];
          return { ...prev, cameraMode: next };
        });
      }
      if (e.key === 'F9' && !e.repeat) {
        e.preventDefault();
        setDebugPerfEnabled((prev) => {
          const next = !prev;
          try {
            window.localStorage.setItem('nitro_debug_perf', next ? '1' : '0');
          } catch {}
          return next;
        });
      }
      if ((key === 'p' || code === 'KeyP' || e.key === 'Escape') && !e.repeat) {
        setGameState((prev) => {
          if (prev === 'racing' || prev === 'pit_test') {
            pausedReturnStateRef.current = prev;
            return 'paused';
          }
          if (prev === 'paused') {
            return pausedReturnStateRef.current;
          }
          return prev;
        });
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (isEditableElement(e.target) || isEditableElement(document.activeElement)) {
        return;
      }
      const key = e.key.toLowerCase();
      const code = e.code;
      if (key === 'w' || code === 'KeyW' || code === 'ArrowUp') keyboardInputRef.current.forward = false;
      if (key === 's' || code === 'KeyS' || code === 'ArrowDown') keyboardInputRef.current.backward = false;
      if (key === 'a' || code === 'KeyA' || code === 'ArrowLeft') keyboardInputRef.current.left = false;
      if (key === 'd' || code === 'KeyD' || code === 'ArrowRight') keyboardInputRef.current.right = false;
      if (key === 'r' || code === 'KeyR') keyboardInputRef.current.respawn = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      if (orientationResizeTimer !== null) window.clearTimeout(orientationResizeTimer);
      if (resizeRafId) window.cancelAnimationFrame(resizeRafId);
      containerResizeObserver?.disconnect();
      pitGridFadeTimersRef.current.forEach((id) => window.clearTimeout(id));
      pitGridFadeTimersRef.current = [];
      window.removeEventListener('resize', scheduleCoalescedResize);
      window.removeEventListener('orientationchange', handleOrientationResize);
      window.visualViewport?.removeEventListener('resize', scheduleCoalescedResize);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('blur', clearAllInputs);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost, false);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored, false);
      if (colorGradePassRef.current) {
        lensDirtRef.current?.detachCompositePass(colorGradePassRef.current);
        colorGradePassRef.current.dispose();
        colorGradePassRef.current = null;
      }
      if (lensDirtPassRef.current) {
        lensDirtRef.current?.unregisterShaderPass(lensDirtPassRef.current);
        lensDirtPassRef.current.dispose();
        lensDirtPassRef.current = null;
      }
      if (lensDirtRef.current) {
        lensDirtRef.current.dispose();
        lensDirtRef.current = null;
      }
      if (rainDropsCtrlRef.current) {
        rainDropsCtrlRef.current.reset();
        rainDropsCtrlRef.current = null;
      }
      if (ssaoPassRef.current) {
        ssaoPassRef.current.dispose();
        ssaoPassRef.current = null;
      }
      if (composerRef.current) {
        composerRef.current.dispose();
        composerRef.current = null;
      }
      if (composerRtRef.current) {
        composerRtRef.current.dispose();
        composerRtRef.current = null;
      }
      if (outdoorEnvTexRef.current) {
        outdoorEnvTexRef.current.dispose();
        outdoorEnvTexRef.current = null;
      }
      if (studioEnvTexRef.current) {
        studioEnvTexRef.current.dispose();
        studioEnvTexRef.current = null;
      }
      trackDataRef.current?.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [applyOutdoorLightingAndEnv, pushRenderMetrics, rebuildComposerForProfile, syncRendererResolution]);

  useEffect(() => {
    if (!authChecked || !currentUser) return;
    const renderer = rendererRef.current;
    const dirLight = dirLightRef.current;
    const camera = cameraRef.current;
    const scene = sceneRef.current;
    const container = containerRef.current;
    const caps = gpuCapsRef.current;
    if (!renderer || !dirLight || !camera || !scene || !caps) return;

    const profile = resolveGraphicsProfile(settings, caps);
    activeProfileRef.current = profile;

    const shadowChanged =
      renderer.shadowMap.enabled !== profile.enableShadows ||
      renderer.shadowMap.type !== profile.shadowType ||
      dirLight.shadow.mapSize.width !== profile.shadowMapSize ||
      dirLight.shadow.camera.right !== profile.shadowFrustumHalf;

    renderer.shadowMap.enabled = profile.enableShadows;
    renderer.shadowMap.type = profile.shadowType;
    renderer.shadowMap.autoUpdate = false;
    dirLight.castShadow = profile.enableShadows;
    dirLight.shadow.radius = profile.shadowRadius;
    dirLight.shadow.camera.left = -profile.shadowFrustumHalf;
    dirLight.shadow.camera.right = profile.shadowFrustumHalf;
    dirLight.shadow.camera.top = profile.shadowFrustumHalf;
    dirLight.shadow.camera.bottom = -profile.shadowFrustumHalf;
    dirLight.shadow.camera.updateProjectionMatrix();

    if (dirLight.shadow.mapSize.width !== profile.shadowMapSize) {
      dirLight.shadow.mapSize.width = profile.shadowMapSize;
      dirLight.shadow.mapSize.height = profile.shadowMapSize;
      if (dirLight.shadow.map) {
        dirLight.shadow.map.dispose();
        dirLight.shadow.map = null;
      }
    }
    if (shadowChanged && profile.enableShadows) {
      renderer.shadowMap.needsUpdate = true;
    }

    if (camera.far !== profile.cameraFar) {
      camera.far = profile.cameraFar;
      camera.updateProjectionMatrix();
    }
    const storyFilmNow = gameMode === 'story' && settings.storyFilmFilter !== false;
    renderer.toneMapping = profile.toneMappingCalibrated
      ? THREE.ACESFilmicToneMapping
      : THREE.LinearToneMapping;
    renderer.toneMappingExposure =
      !profile.toneMappingCalibrated && !storyFilmNow
        ? 1.0
        : profile.exposure * (storyFilmNow ? STORY_FILM_GRADE.exposure : COLOR_GRADE.exposure);
    applyColorGradeMode(colorGradePassRef.current, storyFilmNow, profile.toneMappingCalibrated);

    const carVisualOpts = {
      carClearcoat: profile.carClearcoat,
      satinCarbon: profile.satinCarbon,
      contactShadow: profile.contactShadow,
      carMaterialTier:
        caps.isMobile || caps.isTablet || caps.isSoftwareGl
          ? ('lambert' as const)
          : ('physical' as const),
    };
    setCarBuilderVisualProfile(carVisualOpts);
    applyCarVisualProfileToObject(scene, carVisualOpts);

    const resConfigSig = [
      settings.graphicsQuality,
      settings.resolutionPreset ?? 'auto',
      settings.dynamicResolution !== false,
      settings.dynamicResolutionMode ?? 'balanced',
      JSON.stringify(settings.customGraphics ?? null),
    ].join('|');
    const resConfigChanged = prevResConfigSigRef.current !== resConfigSig;
    prevResConfigSigRef.current = resConfigSig;

    const dynCfg = resolveDynamicResolutionConfig(settings);
    if (!dynCfg.enabled || resConfigChanged) {
      dynResScaleRef.current = 1.0;
      perfStatsRef.current.frames = 0;
      perfStatsRef.current.totalMs = 0;
      perfStatsRef.current.lowFpsStartMs = 0;
      perfStatsRef.current.highFpsStartMs = 0;
      perfStatsRef.current.warmupUntilMs = performance.now() + 1200;
    } else if (dynResScaleRef.current < dynCfg.floor) {
      dynResScaleRef.current = dynCfg.floor;
    }

    const cw = container?.clientWidth || window.innerWidth;
    const ch = container?.clientHeight || window.innerHeight;
    syncRendererResolution(cw, ch, settings, dynResScaleRef.current);
    rebuildComposerForProfile(profile, cw, ch);

    if (particleSystemRef.current) {
      particleSystemRef.current.setProfileConfig({
        densityScale: profile.particleDensity,
        allowFogMist: profile.particleFogMist,
        simpleOnly: profile.particleSimpleOnly,
      });
      particleSystemRef.current.group.visible = !PERF_FLAGS.noParticles;
    }

    const inShowroom =
      gameStateRef.current === 'menu' ||
      gameStateRef.current === 'track_select' ||
      gameStateRef.current === 'legendary_select' ||
      gameStateRef.current === 'career_modes' ||
      gameStateRef.current === 'char_select' ||
      gameStateRef.current === 'my_career_creator' ||
      gameStateRef.current === 'my_career_hub' ||
      gameStateRef.current === 'my_career_intro';

    if (
      (gameStateRef.current === 'menu' ||
        gameStateRef.current === 'track_select' ||
        gameStateRef.current === 'legendary_select' ||
        gameStateRef.current === 'career_modes') &&
      showroomGroupRef.current?.name === 'menu_garage_group'
    ) {
      prevTrackBuildSigRef.current = getTrackBuildSignature(profile);
      applyStudioEnvironment(profile);
      lastMenuGarageSigRef.current = '';
    } else if (!inShowroom && trackDataRef.current) {
      trackDataRef.current.applyLiveGraphicsProfile({
        anisotropy: profile.anisotropy,
        envIntensity: profile.envIntensity,
        enableTreeShadows: profile.enableTreeShadows,
        useNormalMap: profile.useNormalMap,
        lodDistanceScale: profile.lodDistanceScale,
        advertisingLevel: profile.advertisingLevel,
        advertisingDensityRatio: profile.advertisingDensityRatio,
        advertisingMobilePitOnly: profile.advertisingMobilePitOnly,
      });
      const activeWeather =
        physicsEngineRef.current?.weatherOverride || trackDataRef.current.theme.weather;
      applyOutdoorLightingAndEnv(trackDataRef.current, activeWeather, profile);
    } else if (gameStateRef.current === 'story_cinematic' || gameStateRef.current === 'paddock_hub') {
      if (kartIntroWorldRef.current) {
        applyStoryWorldLighting(kartIntroWorldRef.current.skyDome, 'rain', 36, profile);
      } else if (storyCutsceneWorldRef.current) {
        const chap = STORY_CHAPTERS[activeStoryChapterIndex];
        applyStoryWorldLighting(
          storyCutsceneWorldRef.current.skyDome,
          chap?.weather || 'clear',
          34,
          profile
        );
      } else if (paddockHubRef.current) {
        const chap = STORY_CHAPTERS[activeStoryChapterIndex];
        applyStoryWorldLighting(
          paddockHubRef.current.skyDome,
          chap?.weather || 'clear',
          48,
          profile
        );
      }
    } else if (inShowroom) {
      applyStudioEnvironment(profile);
    }

    pushRenderMetrics();
  }, [
    authChecked,
    currentUser,
    settings.graphicsQuality,
    settings.resolutionPreset,
    settings.dynamicResolution,
    settings.dynamicResolutionMode,
    settings.customGraphics,
    showSettings,
    gameMode,
    settings.storyFilmFilter,
    activeStoryChapterIndex,
    applyOutdoorLightingAndEnv,
    applyStoryWorldLighting,
    applyStudioEnvironment,
    pushRenderMetrics,
    rebuildComposerForProfile,
    syncRendererResolution,
  ]);

  const clearPitGridFadeTimers = useCallback(() => {
    pitGridFadeTimersRef.current.forEach((id) => window.clearTimeout(id));
    pitGridFadeTimersRef.current = [];
    pitGridFadingRef.current = false;
    setGridFadeAlpha(0);
  }, []);

  const clearWorldScenes = useCallback((removeTrack = true) => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (kartIntroWorldRef.current) {
      kartIntroWorldRef.current.dispose();
      kartIntroWorldRef.current = null;
    }
    if (storyCutsceneWorldRef.current) {
      storyCutsceneWorldRef.current.dispose();
      storyCutsceneWorldRef.current = null;
    }
    if (paddockHubRef.current) {
      paddockHubRef.current.dispose();
      paddockHubRef.current = null;
    }
    if (preRaceStageRef.current) {
      preRaceStageRef.current.dispose();
      preRaceStageRef.current = null;
    }
    if (pitTestStageRef.current) {
      pitTestStageRef.current.dispose();
      pitTestStageRef.current = null;
    }
    pitStopDirectorRef.current.reset(physicsEngineRef.current);
    setPitTestForecast(null);
    if (podiumCeremonyRef.current) {
      podiumCeremonyRef.current.dispose(null);
      podiumCeremonyRef.current = null;
    }
    if (seasonCinematicRef.current) {
      seasonCinematicRef.current.dispose(null);
      seasonCinematicRef.current = null;
    }
    setSeasonCinematicProgress(null);
    if (removeTrack && trackDataRef.current) {
      scene.remove(trackDataRef.current.roadMesh);
      scene.remove(trackDataRef.current.curbsMesh);
      scene.remove(trackDataRef.current.guardrailsMesh);
      scene.remove(trackDataRef.current.finishLineMesh);
      scene.remove(trackDataRef.current.racingLineMesh);
      scene.remove(trackDataRef.current.sceneryGroup);
      trackDataRef.current.dispose();
      trackDataRef.current = null;
    }
    if (itemSystemRef.current) {
      scene.remove(itemSystemRef.current.group);
      itemSystemRef.current.dispose();
      itemSystemRef.current = null;
    }
    if (particleSystemRef.current) {
      scene.remove(particleSystemRef.current.group);
      particleSystemRef.current.dispose();
      particleSystemRef.current = null;
    }
    if (physicsEngineRef.current) {
      physicsEngineRef.current.carMeshComponents.forEach((c) => {
        scene.remove(c.root);
        disposeObject3DResources(c.root);
      });
      physicsEngineRef.current = null;
    }
    if (showroomGroupRef.current) {
      scene.remove(showroomGroupRef.current);
      disposeObject3DResources(showroomGroupRef.current);
      showroomGroupRef.current = null;
    }
  }, []);

  const createPhysicsOnTrack = useCallback(
    (
      scene: THREE.Scene,
      trackData: TrackData,
      itemSystem: ItemSystem,
      particles: ParticleSystem,
      params: {
        trackId: string;
        charId: string;
        challengeOverride?: LegendaryChallenge | null;
        storyChapterOverride?: StoryChapter | null;
        careerOverride?: {
          playerCharDef: CharacterDef;
          driverProfile: CustomDriverProfile;
          driverAttributes: DriverAttributes;
          categoryTier?: CareerTierId;
          rivals: CharacterDef[];
          rivalStates?: CareerRivalState[];
          laps: number;
          startPosition: number;
          difficulty: PlayerSettings['difficulty'];
          customizationOverride: CarCustomization;
          sessionType?: 'race' | 'practice' | 'qualifying';
        };
        weatherOverride?: WeatherMode;
        startingCompoundOverride?: TireCompound;
      }
    ) => {
      const {
        trackId,
        charId,
        challengeOverride = null,
        storyChapterOverride = null,
        careerOverride,
        weatherOverride,
        startingCompoundOverride,
      } = params;
      const caps = gpuCapsRef.current;
      const theme = trackData.theme;
      const baseThemeWeather = TRACK_THEMES[trackId]?.weather;
      const careerTimeOverride: WeatherMode | undefined =
        careerOverride?.sessionType === 'qualifying' &&
        (baseThemeWeather === 'clear' || baseThemeWeather === 'monaco_sun')
          ? 'sunset'
          : undefined;
      const weatherMode: WeatherMode | undefined =
        storyChapterOverride?.weather ||
        challengeOverride?.weatherOverride ||
        weatherOverride ||
        careerTimeOverride;
      const finalWeather: WeatherMode = weatherMode || theme.weather;

      const resolvedCharId = challengeOverride?.carId || charId;
      const playerCharDef =
        careerOverride?.playerCharDef || resolveCharacterDef(resolvedCharId);
      const storyEraCar = storyChapterOverride
        ? STORY_ERA_CARS.find((c) => c.id === storyChapterOverride.carId) || playerCharDef
        : undefined;
      const tierHint: CareerTierId =
        careerOverride?.categoryTier ||
        storyEraCar?.storyTier ||
        storyChapterOverride?.categoryTier ||
        (playerCharDef.carModelType === 'kart' ? 'kart' : 'f1');
      const baseCustomization: CarCustomization = careerOverride?.customizationOverride
        ? careerOverride.customizationOverride
        : storyChapterOverride
        ? {
            ...customization,
            primaryColor:
              storyChapterOverride.carPrimaryColorOverride || playerCharDef.color,
            secondaryColor:
              storyChapterOverride.carSecondaryColorOverride || playerCharDef.secondaryColor,
            carNumber: storyChapterOverride.carNumberOverride || playerCharDef.carNumber,
            driverName: undefined,
            helmetColor: undefined,
            helmetSecondaryColor: undefined,
            helmetPattern: undefined,
          }
        : challengeOverride
        ? {
            ...customization,
            primaryColor: playerCharDef.color,
            secondaryColor: playerCharDef.secondaryColor,
            wingColor: playerCharDef.secondaryColor,
            carNumber: playerCharDef.carNumber,
            liveryPattern: playerCharDef.liveryPattern || 'classic',
            rimColor: '#e2e8f0',
            sponsorText: undefined,
            driverName: playerCharDef.name,
            helmetColor: undefined,
            helmetSecondaryColor: undefined,
            helmetPattern: undefined,
          }
        : customization;
      const effectiveCustomization: CarCustomization = startingCompoundOverride
        ? { ...baseCustomization, tireWallColor: startingCompoundOverride }
        : baseCustomization;

      const effectiveGridSize = resolveEffectiveGridSize(
        settings.gridSize,
        caps ?? gpuCapsRef.current
      );
      const customRivals = careerOverride
        ? careerOverride.rivals
        : storyChapterOverride
        ? buildStoryChapterRivals(storyChapterOverride, effectiveGridSize)
        : challengeOverride
        ? buildLegendaryChallengeRivals(challengeOverride, effectiveGridSize)
        : gameModeRef.current === 'championship' && championshipRivalIdsRef.current.length > 0
        ? resolveChampionshipRivals(
            championshipRivalIdsRef.current,
            playerCharDef.id,
            effectiveCustomization.driverName?.trim() || playerCharDef.name
          )
        : undefined;

      const physics = new PhysicsEngine(
        trackData,
        itemSystem,
        particles,
        playerCharDef.id,
        careerOverride?.difficulty || storyChapterOverride?.difficulty || settings.difficulty,
        {
          customization: effectiveCustomization,
          challenge: challengeOverride,
          weatherOverride: finalWeather,
          lapsOverride:
            careerOverride?.laps ||
            storyChapterOverride?.laps ||
            challengeOverride?.laps ||
            selectedLaps,
          startPositionOverride:
            careerOverride?.startPosition || storyChapterOverride?.startPosition,
          categoryTier: tierHint,
          customRivals,
          rivalStates: careerOverride?.rivalStates,
          customPlayerCharDef: careerOverride?.playerCharDef,
          customDriverProfile: careerOverride?.driverProfile,
          driverAttributes: careerOverride?.driverAttributes,
          gridSize: effectiveGridSize,
          racingLineMode: settings.racingLineMode,
          brakingAssist: settings.brakingAssist,
          tractionControl: settings.tractionControl ?? true,
          steeringAssistEnabled: settings.steeringAssistEnabled ?? true,
          steeringAssist: settings.steeringAssist,
          steeringSensitivity: settings.steeringSensitivity,
          steeringResponse: settings.steeringResponse ?? 1.0,
          assistIntensity: settings.assistIntensity,
          realismLevel: settings.realismLevel,
          eraProfile: storyChapterOverride
            ? {
                turboLag: storyChapterOverride.turboLag,
                noDriverAids: storyChapterOverride.noDriverAids,
                gearPenalty: storyChapterOverride.gearPenalty,
              }
            : undefined,
        }
      );

      physics.onFlagChange = (flag, reason) => {
        setRaceFlag(flag);
        showNotification(reason);
        if (flag === 'yellow') {
          raceNarrator.speak('yellow_flag', undefined, { priority: 'high' });
        } else if (flag === 'vsc' || flag === 'sc') {
          raceNarrator.speak('vsc_sc', undefined, { priority: 'high' });
        }
      };

      physics.onRaceEvent = (type, text, meta) => {
        showNotification(text);
        const isStory = gameModeRef.current === 'story';
        const storyChap = isStory ? STORY_CHAPTERS[activeStoryChapterIndexRef.current] : null;
        if (type === 'overtake') {
          if (storyChap) {
            raceNarrator.speakStoryMoment(
              storyChap.id,
              meta?.rank === 1 ? 'lideranca' : 'ultrapassagem',
              { yearLabel: storyChap.year }
            );
          } else {
            raceNarrator.speak('overtake', undefined, { priority: 'high', meta });
          }
        } else if (type === 'best_lap') {
          if (!storyChap) {
            raceNarrator.speak('best_lap', undefined, { meta });
          }
        } else if (type === 'final_lap') {
          if (storyChap) {
            raceNarrator.speakStoryMoment(storyChap.id, 'ultima_volta', {
              yearLabel: storyChap.year,
            });
          } else {
            raceNarrator.speak('final_lap', undefined, { priority: 'high', meta });
          }
        } else if (type === 'first_corners') {
          if (!storyChap) {
            raceNarrator.speak('first_corners', undefined, {
              priority: 'high',
              cooldownMs: 12000,
              meta,
            });
          }
        } else if (type === 'leader_fight') {
          if (storyChap) {
            raceNarrator.speakStoryMoment(storyChap.id, 'lideranca', {
              yearLabel: storyChap.year,
              cooldownMs: 14000,
            });
          } else {
            raceNarrator.speak('leader_fight', undefined, {
              priority: 'high',
              cooldownMs: 18000,
              meta,
            });
          }
        } else if (type === 'pit') {
          if (
            !storyChap &&
            (meta?.pitStage === 'entering' ||
              meta?.pitStage === 'servicing' ||
              meta?.pitStage === 'exiting')
          ) {
            raceNarrator.speak('pit_stop', undefined, {
              priority: meta.pitStage === 'entering' ? 'high' : 'normal',
              cooldownMs: 2800,
              meta,
            });
          }
        } else if (type === 'error') {
          if (storyChap) {
            raceNarrator.speakStoryMoment(storyChap.id, 'erro', {
              yearLabel: storyChap.year,
            });
          } else {
            raceNarrator.speak('error', undefined, { meta });
          }
        } else if (type === 'crash') {
          if (storyChap) {
            raceNarrator.speakStoryMoment(storyChap.id, 'erro', {
              yearLabel: storyChap.year,
              cooldownMs: 7500,
            });
          } else {
            raceNarrator.speak('crash', undefined, { priority: 'high', meta });
          }
        } else if (type === 'battle') {
          if (!storyChap) {
            raceNarrator.speak('battle', undefined, { meta });
          }
        } else if (type === 'weather') {
          if (!storyChap) {
            raceNarrator.speak('weather', undefined, { meta });
          }
        }
      };

      physics.carMeshComponents.forEach((comp) => {
        scene.add(comp.root);
      });

      setHudPlayerCar(physics.cars[0]);
      setHudAllCars(physics.cars);
      return physics;
    },
    [settings, customization, selectedLaps, showNotification]
  );

  const loadRaceScene = useCallback(
    (
      trackId: string,
      charId: string,
      challengeOverride: LegendaryChallenge | null = null,
      storyChapterOverride: StoryChapter | null = null,
      careerOverride?: {
        playerCharDef: CharacterDef;
        driverProfile: CustomDriverProfile;
        driverAttributes: DriverAttributes;
        categoryTier?: CareerTierId;
        rivals: CharacterDef[];
        rivalStates?: CareerRivalState[];
        laps: number;
        startPosition: number;
        difficulty: PlayerSettings['difficulty'];
        customizationOverride: CarCustomization;
        sessionType?: 'race' | 'practice' | 'qualifying';
      },
      weatherOverride?: WeatherMode
    ) => {
      const scene = sceneRef.current;
      if (!scene) return;

      raceFinishProcessedRef.current = false;
      clearWorldScenes(true);

      const caps = gpuCapsRef.current;
      const profile =
        activeProfileRef.current || (caps ? resolveGraphicsProfile(settings, caps) : null);
      if (profile) {
        activeProfileRef.current = profile;
        prevTrackBuildSigRef.current = getTrackBuildSignature(profile);
      }

      const baseThemeWeather = TRACK_THEMES[trackId]?.weather;
      const careerTimeOverride: WeatherMode | undefined =
        careerOverride?.sessionType === 'qualifying' &&
        (baseThemeWeather === 'clear' || baseThemeWeather === 'monaco_sun')
          ? 'sunset'
          : undefined;
      const weatherMode: WeatherMode | undefined =
        storyChapterOverride?.weather ||
        challengeOverride?.weatherOverride ||
        weatherOverride ||
        careerTimeOverride;

      const resolvedCharId = challengeOverride?.carId || charId;
      const playerCharDef =
        careerOverride?.playerCharDef || resolveCharacterDef(resolvedCharId);
      const storyEraCar = storyChapterOverride
        ? STORY_ERA_CARS.find((c) => c.id === storyChapterOverride.carId) || playerCharDef
        : undefined;
      const tierHint: CareerTierId =
        careerOverride?.categoryTier ||
        storyEraCar?.storyTier ||
        storyChapterOverride?.categoryTier ||
        (playerCharDef.carModelType === 'kart' ? 'kart' : 'f1');
      const effectiveCustomization: CarCustomization = careerOverride?.customizationOverride
        ? careerOverride.customizationOverride
        : storyChapterOverride
        ? {
            ...customization,
            primaryColor:
              storyChapterOverride.carPrimaryColorOverride || playerCharDef.color,
            secondaryColor:
              storyChapterOverride.carSecondaryColorOverride || playerCharDef.secondaryColor,
            carNumber: storyChapterOverride.carNumberOverride || playerCharDef.carNumber,
            sponsorText: undefined,
            driverName: undefined,
            helmetColor: undefined,
            helmetSecondaryColor: undefined,
            helmetPattern: undefined,
          }
        : challengeOverride
        ? {
            ...customization,
            primaryColor: playerCharDef.color,
            secondaryColor: playerCharDef.secondaryColor,
            wingColor: playerCharDef.secondaryColor,
            carNumber: playerCharDef.carNumber,
            liveryPattern: playerCharDef.liveryPattern || 'classic',
            rimColor: '#e2e8f0',
            sponsorText: undefined,
            driverName: playerCharDef.name,
            helmetColor: undefined,
            helmetSecondaryColor: undefined,
            helmetPattern: undefined,
          }
        : customization;
      const playerTeamLivery = resolveTeamLivery(playerCharDef, effectiveCustomization);

      const loadStartMs = performance.now();
      const buildStartMs = performance.now();
      const trackData = buildTrack(trackId, {
        eraYear: storyChapterOverride?.year,
        weatherOverride: weatherMode,
        eraHeadline: storyChapterOverride
          ? `GP ${storyChapterOverride.year} · ${storyChapterOverride.title.toUpperCase()}`
          : careerOverride
          ? `${careerOverride.playerCharDef.teamName.toUpperCase()}`
          : undefined,
        graphicsDetail: profile ? toTrackGraphicsDetail(profile) : undefined,
        playerLivery: playerTeamLivery,
      });
      const buildTrackMs = performance.now() - buildStartMs;
      trackLoadDiagRef.current.lastTrackId = trackId;
      trackLoadDiagRef.current.lastBuildTrackMs = buildTrackMs;
      trackLoadDiagRef.current.lastTrackLoadMs = performance.now() - loadStartMs;
      trackDataRef.current = trackData;
      setHudTrack(trackData);
      setNewlyUnlockedTrophies([]);

      const theme = trackData.theme;
      const finalWeather: WeatherMode = weatherMode || theme.weather;

      if (profile) {
        applyOutdoorLightingAndEnv(trackData, finalWeather, profile);
      }

      trackData.setRacingLineVisible(settings.racingLineMode !== 'off');
      scene.add(trackData.roadMesh);
      scene.add(trackData.curbsMesh);
      scene.add(trackData.guardrailsMesh);
      scene.add(trackData.finishLineMesh);
      scene.add(trackData.racingLineMesh);
      scene.add(trackData.sceneryGroup);
      applyPerfVisibilityToObject(scene);

      const hasTerrainRelief = Boolean(
        trackData.sceneryGroup.getObjectByName('track_terrain_relief')
      );
      const ground = scene.getObjectByName('world_ground') as THREE.Mesh;
      if (ground) {
        if (hasTerrainRelief || PERF_FLAGS.noTerrain) {
          ground.visible = false;
        } else {
          ground.visible = true;
          const gMat = ground.material as THREE.MeshStandardMaterial;
          if (gMat.map) gMat.map.dispose();
          gMat.map = createGroundTerrainTexture(theme.id, {
            texSize: profile?.propTexSize ?? 512,
            anisotropy: profile?.anisotropy ?? 8,
          });
          gMat.color.set('#ffffff');
          gMat.needsUpdate = true;
        }
      }

      const itemSystem = new ItemSystem();
      itemSystemRef.current = itemSystem;

      const particles = new ParticleSystem();
      if (profile) {
        particles.setProfileConfig({
          densityScale: profile.particleDensity,
          allowFogMist: profile.particleFogMist,
          simpleOnly: profile.particleSimpleOnly,
        });
      }
      particles.setRainIntensity(theme.id === 'donington' ? 1.55 : 1.0);
      particles.initWeather(finalWeather);
      particles.group.visible = !PERF_FLAGS.noParticles;
      particleSystemRef.current = particles;
      scene.add(particles.group);

      const activeRaceDriverName = careerOverride
        ? getDriverFullName(careerOverride.driverProfile)
        : storyChapterOverride || challengeOverride
        ? playerCharDef.name
        : effectiveCustomization.driverName?.trim() || playerCharDef.name;
      soundManager.setEngineProfile(playerCharDef.carModelType, tierHint);
      storyRadioSpokenRef.current = false;
      weatherSpokenRef.current = false;
      gearPenaltyRadioSpokenRef.current = false;
      setRaceFlag('green');

      raceNarrator.setDriverContext({
        fullName: activeRaceDriverName,
        nickname: careerOverride
          ? careerOverride.driverProfile.nickname
          : activeRaceDriverName.split(' ').pop() || activeRaceDriverName,
        number: effectiveCustomization.carNumber || playerCharDef.carNumber,
        nationality: careerOverride?.driverProfile.nationality || 'Brasil',
        tierName: CAREER_TIERS[tierHint]?.shortName || tierHint.toUpperCase(),
        teamName: playerCharDef.teamName,
        trackName: theme.name,
        sessionType: careerOverride?.sessionType ?? 'race',
        isCustomCareer: Boolean(careerOverride),
      });

      lastEngineerUpdateRef.current = 0;
      raceEngineer.reset({
        driverName: activeRaceDriverName,
        teamName: playerCharDef.teamName,
        tierName: CAREER_TIERS[tierHint]?.shortName || tierHint.toUpperCase(),
        sessionType: careerOverride?.sessionType ?? 'race',
        totalLaps:
          careerOverride?.laps ||
          storyChapterOverride?.laps ||
          challengeOverride?.laps ||
          selectedLaps,
      });

      const physicsInitStartMs = performance.now();
      const physics = createPhysicsOnTrack(scene, trackData, itemSystem, particles, {
        trackId,
        charId: resolvedCharId,
        challengeOverride,
        storyChapterOverride,
        careerOverride,
        weatherOverride: weatherMode,
      });
      const physicsInitMs = performance.now() - physicsInitStartMs;
      const totalSceneLoadMs = performance.now() - loadStartMs;
      trackLoadDiagRef.current.lastPhysicsInitMs = physicsInitMs;
      trackLoadDiagRef.current.lastTrackLoadMs = totalSceneLoadMs;
      trackLoadDiagRef.current.byTrack[trackId] = {
        totalMs: Number(totalSceneLoadMs.toFixed(1)),
        buildTrackMs: Number(buildTrackMs.toFixed(1)),
        physicsMs: Number(physicsInitMs.toFixed(1)),
        compileMs: 0,
      };
      physicsEngineRef.current = physics;
      if (profile) {
        const caps = gpuCapsRef.current;
        applyCarVisualProfileToObject(scene, {
          carClearcoat: profile.carClearcoat,
          satinCarbon: profile.satinCarbon,
          contactShadow: profile.contactShadow,
          carMaterialTier:
            caps && (caps.isMobile || caps.isTablet || caps.isSoftwareGl)
              ? 'lambert'
              : 'physical',
        });
      }
    },
    [settings, customization, selectedLaps, clearWorldScenes, createPhysicsOnTrack]
  );

  // Setup 3D Studio Turntable for Character & Car Customization (preserving live yaw/pitch/zoom)
  const setupShowroom = useCallback(
    (charId: string, custom: CarCustomization) => {
      const scene = sceneRef.current;
      if (!scene) return;
      const hadShowroom = showroomGroupRef.current?.name === 'showroom_group';
      const prevTurntableYaw = hadShowroom
        ? showroomGroupRef.current!.getObjectByName('car_turntable_pivot')?.rotation.y ?? carYawRef.current
        : carYawRef.current;

      clearWorldScenes(true);

      scene.background = new THREE.Color('#080c15');
      scene.fog = new THREE.FogExp2('#080c15', 0.02);
      const ground = scene.getObjectByName('world_ground') as THREE.Mesh;
      if (ground) {
        ground.visible = true;
        ground.position.y = -6.0;
        const gMat = ground.material as THREE.MeshStandardMaterial;
        if (gMat.map) {
          gMat.map.dispose();
          gMat.map = null;
        }
        gMat.color.set('#0c1322');
        gMat.needsUpdate = true;
      }

      const charDef = resolveCharacterDef(charId);
      const rootStage = new THREE.Group();
      rootStage.name = 'showroom_group';

      const profile = activeProfileRef.current;
      if (profile) {
        applyStudioEnvironment(profile);
      }

      // Three-Point Studio Lights attached to stage root so shadows & clearcoat glisten cleanly
      const isUltraShowroom = profile?.qualityKey === 'ultra';
      const studioKey = new THREE.DirectionalLight('#fff8eb', isUltraShowroom ? 1.52 : 1.38);
      studioKey.position.set(5, 8, 6);
      studioKey.castShadow = profile?.enableShadows ?? false;
      studioKey.shadow.mapSize.width =
        profile && profile.shadowMapSize >= 4096
          ? 2048
          : profile && profile.shadowMapSize >= 2048
          ? 2048
          : 1024;
      studioKey.shadow.mapSize.height = studioKey.shadow.mapSize.width;
      studioKey.shadow.camera.near = 1;
      studioKey.shadow.camera.far = 25;
      studioKey.shadow.camera.left = -4.5;
      studioKey.shadow.camera.right = 4.5;
      studioKey.shadow.camera.top = 4.5;
      studioKey.shadow.camera.bottom = -4.5;
      studioKey.shadow.bias = -0.0005;
      studioKey.shadow.normalBias = 0.02;
      const studioFill = new THREE.DirectionalLight('#93c5fd', isUltraShowroom ? 0.68 : 0.58);
      studioFill.position.set(-6, 4, 4);
      const studioRim = new THREE.DirectionalLight('#e0f2fe', isUltraShowroom ? 1.55 : 1.38);
      studioRim.position.set(0.6, 4.6, -7.2);
      const studioSideRim = new THREE.DirectionalLight('#f8fafc', isUltraShowroom ? 0.95 : 0.82);
      studioSideRim.position.set(-6.2, 2.3, -4.8);
      const studioFlankRim = new THREE.DirectionalLight('#bae6fd', 0.56);
      studioFlankRim.position.set(5.6, 2.4, -5.0);
      rootStage.add(studioKey, studioFill, studioRim, studioSideRim, studioFlankRim);

      // Sleek matte studio stage & radial trim ring
      const table = new THREE.Mesh(
        new THREE.CylinderGeometry(4.45, 4.85, 0.34, 48),
        new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.48, metalness: 0.24 })
      );
      table.position.y = 0.17;
      table.receiveShadow = true;
      rootStage.add(table);

      const innerDeck = new THREE.Mesh(
        new THREE.CylinderGeometry(4.1, 4.1, 0.02, 48),
        new THREE.MeshStandardMaterial({ color: '#151f33', roughness: 0.54, metalness: 0.2 })
      );
      innerDeck.position.y = 0.345;
      innerDeck.receiveShadow = true;
      rootStage.add(innerDeck);

      const ringGeo = new THREE.TorusGeometry(4.52, 0.065, 12, 48);
      ringGeo.rotateX(Math.PI / 2);
      const ring = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({ color: custom.primaryColor })
      );
      ring.position.y = 0.35;
      rootStage.add(ring);

      const carTurntable = new THREE.Group();
      carTurntable.name = 'car_turntable_pivot';
      carTurntable.rotation.y = prevTurntableYaw;

      const carComp = buildCar3D(charDef, custom, undefined, { isPlayerCar: true, carIndex: 0 });
      carComp.root.position.y = 0.36;
      carTurntable.add(carComp.root);
      rootStage.add(carTurntable);

      rootStage.add(
        buildShowroomStudioStage({
          accentColor: custom.primaryColor,
          anisotropy: profile?.anisotropy ?? 8,
        })
      );

      scene.add(rootStage);
      showroomGroupRef.current = rootStage;

      if (cameraRef.current && !hadShowroom) {
        cameraRef.current.fov = 46;
        cameraRef.current.updateProjectionMatrix();
        cameraRef.current.position.set(0, 2.5, 7.2);
        cameraRef.current.lookAt(-0.4, 0.8, 0);
      }
    },
    [applyStudioEnvironment, clearWorldScenes]
  );

  // Setup 3D Studio for My Career Pilot Creator (360-degree rotatable avatar, preserving zoom/yaw)
  const setupCareerCreatorShowroom = useCallback(
    (driver: CustomDriverProfile, helmetOn: boolean, poseMode: 'standing' | 'f1_seated') => {
      const scene = sceneRef.current;
      if (!scene) return;
      const hadCreator = showroomGroupRef.current?.name === 'career_creator_showroom';
      const prevYaw = hadCreator
        ? showroomGroupRef.current!.getObjectByName('creator_pilot_rig')?.rotation.y ?? creatorYawRef.current
        : creatorYawRef.current;

      clearWorldScenes(true);

      scene.background = new THREE.Color('#070b14');
      scene.fog = new THREE.FogExp2('#070b14', 0.024);
      const ground = scene.getObjectByName('world_ground') as THREE.Mesh;
      if (ground) {
        ground.visible = true;
        ground.position.y = -6.0;
        const gMat = ground.material as THREE.MeshStandardMaterial;
        if (gMat.map) {
          gMat.map.dispose();
          gMat.map = null;
        }
        gMat.color.set('#0b1120');
        gMat.needsUpdate = true;
      }

      const showroom = new THREE.Group();
      showroom.name = 'career_creator_showroom';

      const profile = activeProfileRef.current;
      if (profile) {
        applyStudioEnvironment(profile);
      }

      // Studio 4-point broadcast portrait rig for crisp helmet/visor speculars and skin/suit definition
      const isUltraCreator = profile?.qualityKey === 'ultra';
      const rimScale = profile?.rimLightScale ?? 1.0;
      const keyLight = new THREE.DirectionalLight('#fffbeb', isUltraCreator ? 1.48 : 1.34);
      keyLight.position.set(3.6, 5.4, 4.6);
      keyLight.castShadow = profile?.enableShadows ?? false;
      keyLight.shadow.mapSize.width = profile && profile.shadowMapSize >= 2048 ? 2048 : 1024;
      keyLight.shadow.mapSize.height = keyLight.shadow.mapSize.width;
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 16;
      keyLight.shadow.camera.left = -2.5;
      keyLight.shadow.camera.right = 2.5;
      keyLight.shadow.camera.top = 2.5;
      keyLight.shadow.camera.bottom = -2.5;
      keyLight.shadow.bias = -0.0005;
      const fillLight = new THREE.DirectionalLight('#93c5fd', (isUltraCreator ? 0.68 : 0.58) * (profile?.fillLightScale ?? 1));
      fillLight.position.set(-4.6, 3.0, 3.4);
      const rimLight = new THREE.DirectionalLight('#e0f2fe', (isUltraCreator ? 1.52 : 1.35) * rimScale);
      rimLight.position.set(-2.4, 4.3, -4.8);
      const sideRimLight = new THREE.DirectionalLight(driver.helmet.baseColor || '#38bdf8', (isUltraCreator ? 0.96 : 0.82) * rimScale);
      sideRimLight.position.set(3.2, 3.1, -4.2);
      const hairRimLight = new THREE.DirectionalLight('#f8fafc', 0.55 * rimScale);
      hairRimLight.position.set(0, 6.2, -1.6);
      showroom.add(keyLight, fillLight, rimLight, sideRimLight, hairRimLight);

      const plinth = new THREE.Mesh(
        new THREE.CylinderGeometry(1.45, 1.68, 0.24, 40),
        new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.44, metalness: 0.28 })
      );
      plinth.position.y = 0.12;
      plinth.receiveShadow = true;
      showroom.add(plinth);

      const ringGeo = new THREE.TorusGeometry(1.5, 0.036, 12, 48);
      ringGeo.rotateX(Math.PI / 2);
      const ring = new THREE.Mesh(
        ringGeo,
        new THREE.MeshStandardMaterial({
          color: driver.helmet.baseColor,
          emissive: new THREE.Color(driver.helmet.baseColor),
          emissiveIntensity: 1.35,
          roughness: 0.24,
        })
      );
      ring.position.y = 0.245;
      showroom.add(ring);

      if (profile?.qualityKey !== 'very_low') {
        const outerHaloGeo = new THREE.RingGeometry(1.74, 1.84, 48);
        outerHaloGeo.rotateX(-Math.PI / 2);
        const outerHalo = new THREE.Mesh(
          outerHaloGeo,
          new THREE.MeshStandardMaterial({
            color: driver.suit.primaryColor,
            emissive: new THREE.Color(driver.suit.primaryColor),
            emissiveIntensity: 0.9,
            roughness: 0.3,
          })
        );
        outerHalo.position.y = 0.015;
        showroom.add(outerHalo);
      }

      const createHeadMesh = (d: CustomDriverProfile) =>
        buildRealisticHumanHead({
          skinTone: d.skinTone,
          hairStyle: d.hairStyle,
          hairColor: d.hairColor,
          eyeColor: d.eyeColor,
          faceShape: d.faceShape,
        });

      const mountCreatorRig = (
        innerPilot: THREE.Group,
        activeDriver: CustomDriverProfile,
        activePose: PilotGlbPoseMode,
        yaw: number
      ): THREE.Group => {
        if (activePose === 'f1_seated') {
          const wrapper = new THREE.Group();
          wrapper.name = 'creator_pilot_rig';
          wrapper.position.y = 0.24;
          wrapper.rotation.y = yaw;
          wrapper.userData.isGlbPilot = Boolean(innerPilot.userData?.isGlbPilot);
          const pod = buildCreatorF1CockpitPod(activeDriver);
          innerPilot.name = 'creator_pilot_inner';
          innerPilot.position.set(0, 0.11, -0.08);
          wrapper.add(pod, innerPilot);
          const cockpitWheel = pod.getObjectByName('creator_cockpit_wheel');
          const armL = innerPilot.getObjectByName('armL');
          const armR = innerPilot.getObjectByName('armR');
          solveDriverHandsToWheel({
            solveRoot: wrapper,
            wheel: cockpitWheel,
            armL,
            armR,
            pilotSeatGroup: innerPilot,
            adjustSeat: true,
            seatBounds: { minY: 0.04, maxY: 0.24, minZ: -0.22, maxZ: 0.14 },
            preserveCurrentIfMissing: true,
          });
          if (innerPilot.userData?.hasSkeleton) {
            syncGlbPilotBoneBindings(innerPilot);
          }
          return wrapper;
        }
        innerPilot.position.y = 0.24;
        innerPilot.rotation.y = yaw;
        innerPilot.name = 'creator_pilot_rig';
        return innerPilot;
      };

      const reqId = ++creatorGlbRequestIdRef.current;
      let innerPilotRig: THREE.Group | null = null;

      if (getCachedCareerPilotGlb()) {
        innerPilotRig = createCareerPilotGlbRig({
          heightCm: driver.heightCm,
          anisotropy: profile?.anisotropy ?? 8,
          driver,
          helmetOn,
          poseMode,
          characterRole: 'driver',
          animState: poseMode === 'f1_seated' ? 'sit' : 'idle',
          isHeroPilot: true,
          seed: 1,
          headFactory: createHeadMesh,
        });
      }

      if (!innerPilotRig) {
        logPilotFallback(
          'setupCareerCreatorShowroom',
          getCachedCareerPilotGlb()
            ? 'createCareerPilotGlbRig retornou null após validação do .glb'
            : getCharacterGlbLoadFailureReason('driver')
        );
        innerPilotRig = buildDriverShowcase3D(driver, helmetOn, poseMode);
      }

      showroom.add(mountCreatorRig(innerPilotRig, driver, poseMode, prevYaw));

      if (!getCachedCareerPilotGlb() && !hasCareerPilotGlbRecentlyFailed()) {
        loadCareerPilotGlb()
          .then(() => {
            setGlbPilotLoaded(true);
            if (
              reqId !== creatorGlbRequestIdRef.current ||
              gameStateRef.current !== 'my_career_creator' ||
              showroomGroupRef.current !== showroom
            ) {
              return;
            }
            const currentShowroom = showroomGroupRef.current;
            const currentDriver = draftDriverRef.current;
            const currentProfile = activeProfileRef.current;
            const currentHelmet = creatorHelmetOnRef.current;
            const currentPose = creatorPoseModeRef.current;
            const glbRig = createCareerPilotGlbRig({
              heightCm: currentDriver.heightCm,
              anisotropy: currentProfile?.anisotropy ?? 8,
              driver: currentDriver,
              helmetOn: currentHelmet,
              poseMode: currentPose,
              characterRole: 'driver',
              animState: currentPose === 'f1_seated' ? 'sit' : 'idle',
              isHeroPilot: true,
              seed: 1,
              headFactory: createHeadMesh,
            });
            if (!glbRig) return;

            const oldRig = currentShowroom.getObjectByName('creator_pilot_rig');
            const activeYaw = oldRig ? oldRig.rotation.y : creatorYawRef.current;
            if (oldRig) {
              currentShowroom.remove(oldRig);
              disposeObject3DResources(oldRig);
            }
            currentShowroom.add(mountCreatorRig(glbRig, currentDriver, currentPose, activeYaw));
          })
          .catch(() => {
            // Exact error is logged in loadCareerPilotGlb; keep procedural pilot as fallback.
          });
      }

      showroom.add(
        buildShowroomStudioStage({
          accentColor: driver.helmet.baseColor,
          compact: true,
          anisotropy: profile?.anisotropy ?? 8,
        })
      );

      scene.add(showroom);
      showroomGroupRef.current = showroom;

      if (cameraRef.current && !hadCreator) {
        cameraRef.current.fov = 42;
        cameraRef.current.updateProjectionMatrix();
        cameraRef.current.position.set(0, 1.48, 3.9);
        cameraRef.current.lookAt(-0.4, 1.15, 0);
      }
    },
    [applyStudioEnvironment, clearWorldScenes, settings.graphicsQuality]
  );

  // Setup 3D Paddock Garage Turntable for My Career Hub (Pilot standing next to Team Car)
  const setupCareerHubShowroom = useCallback(
    (save: MyCareerSave, isIntroScene = false) => {
      const scene = sceneRef.current;
      if (!scene) return;
      clearWorldScenes(true);

      scene.background = new THREE.Color('#090d16');
      scene.fog = new THREE.FogExp2('#090d16', 0.022);
      const ground = scene.getObjectByName('world_ground') as THREE.Mesh;
      if (ground) {
        ground.visible = true;
        ground.position.y = -6.0;
        const gMat = ground.material as THREE.MeshStandardMaterial;
        if (gMat.map) {
          gMat.map.dispose();
          gMat.map = null;
        }
        gMat.color.set('#0f172a');
        gMat.needsUpdate = true;
      }

      const team = getTeamById(save.contract.teamId);
      const playerCharDef = buildCareerPlayerCharDef(save);
      const teamCustom: CarCustomization = buildCareerCarCustomization(
        save,
        customization.setupPreset
      );
      const careerLivery = resolveTeamLivery(playerCharDef, teamCustom);

      const showroom = new THREE.Group();
      showroom.name = 'career_hub_showroom';

      const profile = activeProfileRef.current;
      if (profile) {
        applyStudioEnvironment(profile);
      }

      const hubKey = new THREE.DirectionalLight('#fff8eb', 1.45);
      hubKey.position.set(5.5, 8.5, 6.0);
      hubKey.castShadow = profile?.enableShadows ?? false;
      hubKey.shadow.mapSize.width = 1024;
      hubKey.shadow.mapSize.height = 1024;
      hubKey.shadow.camera.near = 1;
      hubKey.shadow.camera.far = 25;
      hubKey.shadow.camera.left = -5;
      hubKey.shadow.camera.right = 5;
      hubKey.shadow.camera.top = 5;
      hubKey.shadow.camera.bottom = -5;
      hubKey.shadow.bias = -0.0005;
      const hubFill = new THREE.DirectionalLight('#93c5fd', 0.65);
      hubFill.position.set(-6, 4.5, 4);
      const hubRim = new THREE.DirectionalLight('#e0f2fe', 1.38);
      hubRim.position.set(0.5, 4.6, -7.2);
      const hubSideRim = new THREE.DirectionalLight('#f8fafc', 0.82);
      hubSideRim.position.set(-6.2, 2.3, -4.8);
      showroom.add(hubKey, hubFill, hubRim, hubSideRim);

      const hubPivot = new THREE.Group();
      hubPivot.name = 'hub_turntable_pivot';

      const table = new THREE.Mesh(
        new THREE.CylinderGeometry(4.6, 5.0, 0.32, 36),
        new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.5, metalness: 0.24 })
      );
      table.position.y = 0.16;
      table.receiveShadow = true;
      hubPivot.add(table);

      const ringGeo = new THREE.TorusGeometry(4.7, 0.08, 12, 36);
      ringGeo.rotateX(Math.PI / 2);
      const ring = new THREE.Mesh(
        ringGeo,
        new THREE.MeshStandardMaterial({
          color: team.primaryColor,
          emissive: team.primaryColor,
          emissiveIntensity: 1.35,
          roughness: 0.25,
          metalness: 0.4,
        })
      );
      ring.position.y = 0.34;
      hubPivot.add(ring);

      const carComp = buildCar3D(playerCharDef, teamCustom, save.driver, {
        isPlayerCar: true,
        carIndex: 0,
      });
      carComp.root.position.set(-0.35, 0.32, 0);
      hubPivot.add(carComp.root);

      const glbHubPilot = getCachedCharacterGlb('driver')
        ? createCareerPilotGlbRig({
            heightCm: save.driver.heightCm,
            anisotropy: profile?.anisotropy ?? 8,
            driver: save.driver,
            helmetOn: isIntroScene,
            poseMode: 'standing',
            characterRole: 'driver',
            animState: isIntroScene ? 'wave' : 'idle',
            isHeroPilot: true,
            teamLivery: careerLivery,
            seed: 1,
            headFactory: (d) =>
              buildRealisticHumanHead({
                skinTone: d.skinTone,
                hairStyle: d.hairStyle,
                hairColor: d.hairColor,
                eyeColor: d.eyeColor,
                faceShape: d.faceShape,
              }),
          })
        : null;
      if (!glbHubPilot) {
        logPilotFallback(
          'setupCareerHubShowroom(pilot)',
          getCachedCharacterGlb('driver')
            ? 'createCareerPilotGlbRig retornou null após validação do .glb'
            : getCharacterGlbLoadFailureReason('driver')
        );
      }
      const standingPilot =
        glbHubPilot || buildDriverShowcase3D(save.driver, isIntroScene, 'standing', careerLivery);
      standingPilot.name = 'career_hub_pilot';
      standingPilot.position.set(1.55, 0.32, 0.75);
      standingPilot.rotation.y = -0.4;
      hubPivot.add(standingPilot);

      if (profile?.qualityKey !== 'very_low') {
        const engineerRig = buildWalkingCharacter3D({
          suitColor: team.secondaryColor,
          secondaryColor: team.primaryColor,
          isSenna: false,
          helmetOff: true,
          hairStyle: 'short',
          hairColor: '#334155',
          skinTone: '#e5b08a',
          carNumber: ' ',
          characterRole: 'engineer',
          animState: 'talk',
          randomInitialYaw: true,
          isHeroPilot: true,
          teamLivery: careerLivery,
          seed: 2,
          hasHeadset: true,
        });
        engineerRig.root.name = 'career_hub_engineer';
        engineerRig.root.position.set(-1.82, 0.32, 0.92);
        engineerRig.root.rotation.y = 0.58;

        // Tablet prop on engineer right arm + headset band
        const tabletMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.17, 0.018),
          new THREE.MeshStandardMaterial({
            color: '#0f172a',
            emissive: '#0ea5e9',
            emissiveIntensity: 1.25,
            roughness: 0.25,
          })
        );
        tabletMesh.position.set(0.04, -0.51, 0.12);
        tabletMesh.rotation.x = -0.65;
        engineerRig.armR.add(tabletMesh);

        if (!engineerRig.root.userData?.isGlbPilot) {
          const headsetBand = new THREE.Mesh(
            new THREE.TorusGeometry(0.092, 0.007, 6, 16, Math.PI * 1.05),
            new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.4, metalness: 0.5 })
          );
          headsetBand.rotation.z = -Math.PI * 0.025;
          headsetBand.position.set(0, 0.048, -0.004);
          engineerRig.headGroup.add(headsetBand);
        }
        hubPivot.add(engineerRig.root);

        if (profile?.enableDetailProps) {
          const principalRig = buildWalkingCharacter3D({
            suitColor: '#0f172a',
            secondaryColor: team.primaryColor,
            isSenna: false,
            helmetOff: true,
            hairStyle: 'swept',
            hairColor: '#94a3b8',
            skinTone: '#d99e75',
            carNumber: ' ',
            characterRole: 'teamPrincipal',
            animState: 'idle',
            randomInitialYaw: true,
            teamLivery: careerLivery,
            seed: 3,
            isBackgroundStatic: !(profile?.animateBackgroundCharacters ?? true),
          });
          principalRig.root.name = 'career_hub_principal';
          principalRig.root.position.set(2.15, 0.32, -0.65);
          principalRig.root.rotation.y = -0.92;
          hubPivot.add(principalRig.root);

          // Team Motorhome / Garage Telemetry Backdrop Screen behind turntable
          const sortedHub = [...save.driverStandings].sort((a, b) => b.points - a.points);
          const hubRank = sortedHub.findIndex((r) => r.isPlayer) + 1 || 1;
          const hubPts = sortedHub.find((r) => r.isPlayer)?.points || 0;
          const aeroLvl = computeCareerAeroUpgradeLevel(save);

          const boardCanvas = document.createElement('canvas');
          boardCanvas.width = 768;
          boardCanvas.height = 256;
          const bCtx = boardCanvas.getContext('2d');
          if (bCtx) {
            bCtx.fillStyle = '#070b14';
            bCtx.fillRect(0, 0, 768, 256);
            bCtx.fillStyle = team.primaryColor;
            bCtx.fillRect(0, 0, 768, 18);
            bCtx.fillRect(0, 238, 768, 18);
            bCtx.fillStyle = '#f8fafc';
            bCtx.font = '900 38px sans-serif';
            bCtx.fillText(team.name.toUpperCase(), 34, 78);
            bCtx.fillStyle = '#38bdf8';
            bCtx.font = '700 22px monospace';
            bCtx.fillText(
              `MOTORHOME · PATROCÍNIO: ${(save.activeSponsor?.name || 'OFICIAL').toUpperCase()}`,
              34,
              116
            );
            bCtx.fillStyle = '#facc15';
            bCtx.font = '900 30px monospace';
            bCtx.fillText(`P${hubRank} · ${hubPts} PTS`, 34, 174);
            bCtx.fillStyle = '#34d399';
            bCtx.font = '700 24px monospace';
            bCtx.fillText(
              `META CONTRATO: P${save.contract.targetPosition}   ·   AERO NÍVEL ${aeroLvl}/4`,
              34,
              214
            );
          }
          const boardTex = new THREE.CanvasTexture(boardCanvas);
          boardTex.colorSpace = THREE.SRGBColorSpace;
          boardTex.anisotropy = profile?.anisotropy ?? 4;

          const backdropWall = new THREE.Mesh(
            new THREE.BoxGeometry(6.8, 2.35, 0.22),
            new THREE.MeshStandardMaterial({ color: '#0b1120', roughness: 0.45, metalness: 0.5 })
          );
          backdropWall.position.set(0, 1.55, -5.8);

          const backdropScreen = new THREE.Mesh(
            new THREE.PlaneGeometry(6.35, 2.05),
            new THREE.MeshStandardMaterial({
              map: boardTex,
              emissive: '#ffffff',
              emissiveMap: boardTex,
              emissiveIntensity: 1.25,
              roughness: 0.35,
            })
          );
          backdropScreen.position.set(0, 1.55, -5.67);
          showroom.add(backdropWall, backdropScreen);
        }
      }

      showroom.add(hubPivot);
      showroom.add(
        buildShowroomStudioStage({
          accentColor: team.primaryColor,
          fullCircle: true,
          anisotropy: profile?.anisotropy ?? 8,
        })
      );

      scene.add(showroom);
      showroomGroupRef.current = showroom;

      if (cameraRef.current) {
        cameraRef.current.fov = 48;
        cameraRef.current.updateProjectionMatrix();
        if (isIntroScene) {
          cameraRef.current.position.set(2.2, 2.2, 6.2);
          cameraRef.current.lookAt(0.2, 0.9, 0);
        } else {
          cameraRef.current.position.set(-2.6, 2.35, 7.3);
          cameraRef.current.lookAt(-1.4, 0.9, 0);
        }
      }
    },
    [applyStudioEnvironment, clearWorldScenes, customization.setupPreset]
  );

  // Setup GT7-Inspired Cinematic Pit-Garage Bay for the Main Menu & Menu Sub-screens
  const setupMenuGarage = useCallback(
    (charId: string, custom: CarCustomization) => {
      const scene = sceneRef.current;
      if (!scene) return;
      clearWorldScenes(true);

      scene.background = new THREE.Color('#070b14');
      scene.fog = new THREE.FogExp2('#070b14', 0.018);
      const ground = scene.getObjectByName('world_ground') as THREE.Mesh;
      if (ground) {
        ground.visible = true;
        ground.position.y = -6.0;
        const gMat = ground.material as THREE.MeshStandardMaterial;
        if (gMat.map) {
          gMat.map.dispose();
          gMat.map = null;
        }
        gMat.color.set('#090e1a');
        gMat.needsUpdate = true;
      }

      const charDef = resolveCharacterDef(charId);
      const garage = new THREE.Group();
      garage.name = 'menu_garage_group';

      const profile = activeProfileRef.current;
      if (profile) {
        applyStudioEnvironment(profile);
      }

      const keyLight = new THREE.DirectionalLight('#fff8eb', 1.44);
      keyLight.position.set(5.5, 8.2, 6.2);
      keyLight.castShadow = profile?.enableShadows ?? false;
      keyLight.shadow.mapSize.width = profile && profile.shadowMapSize >= 2048 ? 2048 : 1024;
      keyLight.shadow.mapSize.height = keyLight.shadow.mapSize.width;
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 24;
      keyLight.shadow.camera.left = -4.5;
      keyLight.shadow.camera.right = 4.5;
      keyLight.shadow.camera.top = 4.5;
      keyLight.shadow.camera.bottom = -4.5;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
      const isUltraMenu = profile?.qualityKey === 'ultra';
      const fillLight = new THREE.DirectionalLight('#93c5fd', 0.62);
      fillLight.position.set(-6.0, 4.2, 4.0);
      const rimLight = new THREE.DirectionalLight('#e0f2fe', isUltraMenu ? 1.62 : 1.46);
      rimLight.position.set(-1.2, 4.5, -7.4);
      const kickerRim = new THREE.DirectionalLight('#f8fafc', isUltraMenu ? 1.02 : 0.9);
      kickerRim.position.set(-6.4, 2.1, -3.8);
      const flankRim = new THREE.DirectionalLight('#bae6fd', 0.62);
      flankRim.position.set(5.8, 2.2, -5.2);
      garage.add(keyLight, fillLight, rimLight, kickerRim, flankRim);

      const deck = new THREE.Mesh(
        new THREE.CylinderGeometry(4.45, 4.85, 0.28, 48),
        new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.52, metalness: 0.22 })
      );
      deck.position.y = 0.14;
      deck.receiveShadow = true;
      garage.add(deck);

      const innerDeck = new THREE.Mesh(
        new THREE.CylinderGeometry(4.1, 4.1, 0.02, 48),
        new THREE.MeshStandardMaterial({ color: '#151f33', roughness: 0.58, metalness: 0.18 })
      );
      innerDeck.position.y = 0.29;
      innerDeck.receiveShadow = true;
      garage.add(innerDeck);

      const ringGeo = new THREE.TorusGeometry(4.5, 0.05, 10, 48);
      ringGeo.rotateX(Math.PI / 2);
      const ring = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({ color: custom.primaryColor })
      );
      ring.position.y = 0.295;
      garage.add(ring);

      const heroPivot = new THREE.Group();
      heroPivot.name = 'menu_garage_car_pivot';
      heroPivot.rotation.y = 0.42;
      const heroCar = buildCar3D(charDef, custom, undefined, { isPlayerCar: true, carIndex: 0 });
      heroCar.root.position.y = 0.3;
      heroPivot.add(heroCar.root);
      garage.add(heroPivot);

      garage.add(
        buildShowroomStudioStage({
          accentColor: custom.primaryColor,
          fullCircle: true,
          anisotropy: profile?.anisotropy ?? 8,
        })
      );

      scene.add(garage);
      showroomGroupRef.current = garage;

      if (cameraRef.current) {
        cameraRef.current.fov = 44;
        cameraRef.current.updateProjectionMatrix();
        cameraRef.current.position.set(4.1, 2.15, 6.1);
        cameraRef.current.lookAt(0.85, 0.72, 0);
      }
    },
    [applyStudioEnvironment, clearWorldScenes]
  );

  const finishOpeningCinematic = useCallback(() => {
    try {
      window.sessionStorage.setItem(OPENING_SESSION_STORAGE_KEY, '1');
    } catch {
      // ignore sessionStorage error
    }
    if (openingCinematicRef.current) {
      try {
        openingCinematicRef.current.dispose();
      } catch {
        // ignore dispose error
      }
      openingCinematicRef.current = null;
    }
    openingShowRearviewRef.current = false;
    openingIsFirstPersonRef.current = false;
    lastMenuGarageSigRef.current = '';
    setShowOpeningCinematic(false);
  }, []);

  useEffect(() => {
    if (!showOpeningCinematic) return;
    const scene = sceneRef.current;
    const renderer = rendererRef.current;
    if (!scene || !renderer) {
      finishOpeningCinematic();
      return;
    }
    try {
      clearWorldScenes(true);
      if (!openingRearCamRef.current) {
        openingRearCamRef.current = new THREE.PerspectiveCamera(46, 2.94, 0.2, 420);
      }
      openingShowRearviewRef.current = false;
      openingIsFirstPersonRef.current = false;
      openingSpeedRatioRef.current = 0.82;
      openingHudLastPhaseKeyRef.current = '';
      openingHudLastPushMsRef.current = 0;
      const prof = activeProfileRef.current;
      const isHighProfile = prof
        ? !prof.isMobile && (prof.qualityKey === 'high' || prof.qualityKey === 'ultra')
        : !isMobileDevice;
      const world = buildOpeningCinematicWorld(scene, renderer, {
        isMobile: isMobileDevice,
        isHighProfile,
      });
      openingCinematicRef.current = world;
    } catch {
      finishOpeningCinematic();
    }

    return () => {
      if (openingCinematicRef.current) {
        try {
          openingCinematicRef.current.dispose();
        } catch {
          // ignore cleanup error
        }
        openingCinematicRef.current = null;
      }
      openingShowRearviewRef.current = false;
      openingIsFirstPersonRef.current = false;
    };
  }, [showOpeningCinematic, isMobileDevice, clearWorldScenes, finishOpeningCinematic]);

  useEffect(() => {
    if (showOpeningCinematic) return;
    const isMenuView =
      gameState === 'menu' ||
      gameState === 'track_select' ||
      gameState === 'legendary_select' ||
      gameState === 'career_modes';
    if (isMenuView) {
      if (!authChecked || !currentUser) return;
      lastCreatorSigRef.current = '';
      lastShowroomSigRef.current = '';
      if (gameState === 'menu' && isLowSpecOrMobileMenu) {
        lastMenuGarageSigRef.current = '';
        if (showroomGroupRef.current) {
          clearWorldScenes(true);
        }
        if (sceneRef.current) {
          sceneRef.current.background = new THREE.Color('#05070c');
        }
        return;
      }
      const menuSig = JSON.stringify({
        selectedCharId,
        primaryColor: customization.primaryColor,
        secondaryColor: customization.secondaryColor,
        wingColor: customization.wingColor,
        liveryPattern: customization.liveryPattern,
        rimColor: customization.rimColor,
        tireWallColor: customization.tireWallColor,
        wingStyle: customization.wingStyle,
        carNumber: customization.carNumber,
        sponsorText: customization.sponsorText,
        helmetColor: customization.helmetColor,
        helmetSecondaryColor: customization.helmetSecondaryColor,
        helmetPattern: customization.helmetPattern,
        quality: settings.graphicsQuality,
        glbPilotLoaded,
      });
      if (showroomGroupRef.current?.name !== 'menu_garage_group' || lastMenuGarageSigRef.current !== menuSig) {
        lastMenuGarageSigRef.current = menuSig;
        setupMenuGarage(selectedCharId, customization);
      }
    } else if (gameState === 'char_select') {
      lastMenuGarageSigRef.current = '';
      lastCreatorSigRef.current = '';
      const visualCarSig = JSON.stringify({
        selectedCharId,
        primaryColor: customization.primaryColor,
        secondaryColor: customization.secondaryColor,
        wingColor: customization.wingColor,
        liveryPattern: customization.liveryPattern,
        rimColor: customization.rimColor,
        tireWallColor: customization.tireWallColor,
        wingStyle: customization.wingStyle,
        helmetColor: customization.helmetColor,
        helmetSecondaryColor: customization.helmetSecondaryColor,
        helmetPattern: customization.helmetPattern,
        glbPilotLoaded,
      });
      const textCarSig = JSON.stringify({
        carNumber: customization.carNumber,
        sponsorText: customization.sponsorText,
      });
      const fullCarSig = `${visualCarSig}::${textCarSig}`;
      if (!lastShowroomSigRef.current || lastShowroomSigRef.current.split('::')[0] !== visualCarSig) {
        lastShowroomSigRef.current = fullCarSig;
        setupShowroom(selectedCharId, customization);
        return;
      }
      if (lastShowroomSigRef.current === fullCarSig) {
        return; // setupPreset changes do not require WebGL car rebuild
      }
      const timer = window.setTimeout(() => {
        lastShowroomSigRef.current = fullCarSig;
        setupShowroom(selectedCharId, customization);
      }, 220);
      return () => window.clearTimeout(timer);
    } else if (gameState === 'my_career_creator') {
      lastMenuGarageSigRef.current = '';
      lastShowroomSigRef.current = '';
      // Only rebuild the 3D pilot rig when visual attributes change, and debounce text-texture updates so typing never stutters
      const visualAppearanceSig = JSON.stringify({
        countryCode: draftDriver.countryCode,
        faceShape: draftDriver.faceShape,
        skinTone: draftDriver.skinTone,
        hairStyle: draftDriver.hairStyle,
        hairColor: draftDriver.hairColor,
        eyeColor: draftDriver.eyeColor,
        heightCm: draftDriver.heightCm,
        bodyType: draftDriver.bodyType,
        helmet: {
          baseColor: draftDriver.helmet.baseColor,
          accentColor1: draftDriver.helmet.accentColor1,
          accentColor2: draftDriver.helmet.accentColor2,
          pattern: draftDriver.helmet.pattern,
          visorTint: draftDriver.helmet.visorTint,
          showFlag: draftDriver.helmet.showFlag,
          showNumber: draftDriver.helmet.showNumber,
        },
        suit: {
          primaryColor: draftDriver.suit.primaryColor,
          secondaryColor: draftDriver.suit.secondaryColor,
          sleeveStyle: draftDriver.suit.sleeveStyle,
          gloveColor: draftDriver.suit.gloveColor,
          bootColor: draftDriver.suit.bootColor,
          showDriverName: draftDriver.suit.showDriverName,
          showFlag: draftDriver.suit.showFlag,
        },
        creatorHelmetOn,
        creatorPoseMode,
        graphicsQuality: settings.graphicsQuality,
        glbPilotLoaded,
      });
      const textTextureSig = JSON.stringify({
        lastName: draftDriver.lastName,
        carNumber: draftDriver.carNumber,
        helmetSponsor: draftDriver.helmet.sponsorText,
        suitSponsor: draftDriver.suit.sponsorText,
      });
      const fullSig = `${visualAppearanceSig}::${textTextureSig}`;
      if (!lastCreatorSigRef.current) {
        lastCreatorSigRef.current = fullSig;
        setupCareerCreatorShowroom(draftDriver, creatorHelmetOn, creatorPoseMode);
        return;
      }
      const prevVisual = lastCreatorSigRef.current.split('::')[0];
      if (prevVisual !== visualAppearanceSig) {
        lastCreatorSigRef.current = fullSig;
        setupCareerCreatorShowroom(draftDriver, creatorHelmetOn, creatorPoseMode);
        return;
      }
      if (lastCreatorSigRef.current === fullSig) {
        return; // firstName / nickname / startingAge / cameraZoom typing needs zero 3D WebGL rebuild!
      }
      const timer = window.setTimeout(() => {
        lastCreatorSigRef.current = fullSig;
        setupCareerCreatorShowroom(draftDriver, creatorHelmetOn, creatorPoseMode);
      }, 140);
      return () => window.clearTimeout(timer);
    } else if (gameState === 'my_career_hub' && myCareerSave) {
      lastMenuGarageSigRef.current = '';
      lastCreatorSigRef.current = '';
      lastShowroomSigRef.current = '';
      setupCareerHubShowroom(myCareerSave, false);
    } else {
      lastMenuGarageSigRef.current = '';
      lastCreatorSigRef.current = '';
      lastShowroomSigRef.current = '';
    }
  }, [
    authChecked,
    currentUser,
    gameState,
    selectedCharId,
    customization,
    settings.graphicsQuality,
    setupMenuGarage,
    setupShowroom,
    draftDriver,
    creatorHelmetOn,
    creatorPoseMode,
    setupCareerCreatorShowroom,
    myCareerSave,
    setupCareerHubShowroom,
    glbPilotLoaded,
    isLowSpecOrMobileMenu,
    showOpeningCinematic,
    clearWorldScenes,
  ]);

  // Trigger original motorsport menu/garage soundtrack and unlock narrator WebAudio on first interaction
  useEffect(() => {
    const unlockAudio = () => {
      soundManager.userGesture();
      raceNarrator.unlockAudio();
    };
    window.addEventListener('pointerdown', unlockAudio, { capture: true, passive: true });
    window.addEventListener('touchend', unlockAudio, { capture: true, passive: true });
    window.addEventListener('click', unlockAudio, { capture: true, passive: true });
    window.addEventListener('keydown', unlockAudio, { capture: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockAudio, { capture: true });
      window.removeEventListener('touchend', unlockAudio, { capture: true });
      window.removeEventListener('click', unlockAudio, { capture: true });
      window.removeEventListener('keydown', unlockAudio, { capture: true });
    };
  }, []);

  useEffect(() => {
    if (showOpeningCinematic) {
      soundManager.syncOpeningElapsed(0);
      soundManager.startMusic('opening_cinematic');
      return;
    }
    if (!authChecked || !currentUser) {
      soundManager.stopMusic();
      return;
    }
    const isMenuOrGarage =
      gameState === 'menu' ||
      gameState === 'char_select' ||
      gameState === 'track_select' ||
      gameState === 'legendary_select' ||
      gameState === 'career_modes' ||
      gameState === 'my_career_hub' ||
      gameState === 'my_career_creator';
    if (isMenuOrGarage) {
      soundManager.startMusic('menu_garage');
    }
  }, [authChecked, currentUser, gameState, showOpeningCinematic]);

  useEffect(() => {
    const activePlay =
      gameState === 'intro' ||
      gameState === 'countdown' ||
      gameState === 'racing' ||
      gameState === 'paddock_hub';
    if (!activePlay) {
      [
        keyboardInputRef.current,
        pointerInputRef.current,
        gamepadInputRef.current,
        inputRef.current,
      ].forEach((obj) => {
        obj.forward = false;
        obj.backward = false;
        obj.left = false;
        obj.right = false;
        obj.respawn = false;
      });
    }
  }, [gameState]);

  const cancelTrackLoadTimers = useCallback(() => {
    if (trackLoadRafRef.current) {
      cancelAnimationFrame(trackLoadRafRef.current);
      trackLoadRafRef.current = 0;
    }
    trackLoadTimersRef.current.forEach((id) => window.clearTimeout(id));
    trackLoadTimersRef.current = [];
  }, []);

  useEffect(() => {
    return () => cancelTrackLoadTimers();
  }, [cancelTrackLoadTimers]);

  const completeTrackLoad = useCallback(
    (expectedToken?: number) => {
      if (typeof expectedToken === 'number' && trackLoadTokenRef.current !== expectedToken) {
        return;
      }
      cancelTrackLoadTimers();
      const cb = trackLoadFinishCbRef.current;
      trackLoadFinishCbRef.current = null;
      setTrackLoadState(null);
      try {
        cb?.();
      } catch (cbErr) {
        console.error('[completeTrackLoad callback failed]', cbErr);
        if (physicsEngineRef.current) {
          setGameState('racing');
        } else {
          setGameState('track_select');
        }
      }
    },
    [cancelTrackLoadTimers]
  );

  const beginTrackLoad = useCallback(
    (params: {
      trackId: string;
      charId: string;
      challengeOverride?: LegendaryChallenge | null;
      storyChapterOverride?: StoryChapter | null;
      careerOverride?: Parameters<typeof loadRaceScene>[4];
      weatherOverride?: WeatherMode;
      onLoaded: () => void;
    }) => {
      const {
        trackId,
        charId,
        challengeOverride = null,
        storyChapterOverride = null,
        careerOverride,
        weatherOverride,
        onLoaded,
      } = params;

      cancelTrackLoadTimers();
      clearPitGridFadeTimers();
      raceNarrator.unlockAudio();
      if (!storyChapterOverride && gameModeRef.current !== 'story') {
        raceNarrator.prewarmRaceAudio();
      }
      lastRaceLoadParamsRef.current = {
        trackId,
        charId,
        challengeOverride,
        storyChapterOverride,
        careerOverride,
        weatherOverride,
      };
      trackLoadTokenRef.current += 1;
      const token = trackLoadTokenRef.current;
      trackLoadFinishCbRef.current = onLoaded;

      const theme = TRACK_THEMES[trackId] || TRACK_THEMES.interlagos;
      const finalWeather: WeatherMode =
        storyChapterOverride?.weather ||
        challengeOverride?.weatherOverride ||
        weatherOverride ||
        theme?.weather ||
        'clear';
      const weatherLabel =
        finalWeather === 'rain'
          ? 'Chuva intensa'
          : finalWeather === 'fog'
          ? 'Neblina'
          : finalWeather === 'night'
          ? 'Noite sob refletores'
          : finalWeather === 'sunset'
          ? 'Entardecer'
          : finalWeather === 'monaco_sun'
          ? trackId === 'monaco'
            ? 'Sol mediterrâneo'
            : 'Sol forte'
          : 'Tempo limpo';

      setRacingTip((prev) => pickRandomRacingTip(prev.id));
      setTrackLoadState({
        trackId,
        trackName: theme?.name || trackId,
        country: theme?.country || 'Internacional',
        lengthKm: theme?.lengthKm ?? 4.309,
        turns: theme?.turns ?? 14,
        weatherLabel,
        progress: 18,
        stageLabel: 'Preparando traçado e telemetria...',
        ready: false,
      });

      trackLoadRafRef.current = requestAnimationFrame(() => {
        if (trackLoadTokenRef.current !== token) return;
        const step1 = window.setTimeout(() => {
          if (trackLoadTokenRef.current !== token) return;
          setTrackLoadState((prev) =>
            prev
              ? {
                  ...prev,
                  progress: 58,
                  stageLabel: 'Construindo pista 3D, relevo e cenários...',
                }
              : null
          );

          const step2 = window.setTimeout(() => {
            if (trackLoadTokenRef.current !== token) return;
            const raceLoadStartMs = performance.now();
            try {
              loadRaceScene(
                trackId,
                charId,
                challengeOverride,
                storyChapterOverride,
                careerOverride,
                weatherOverride
              );
            } catch (loadErr) {
              console.error('[beginTrackLoad failed]', loadErr);
              if (trackLoadTokenRef.current === token) {
                cancelTrackLoadTimers();
                trackLoadFinishCbRef.current = null;
                setTrackLoadState(null);
                clearWorldScenes(true);
                setGameState('track_select');
                showNotification('Erro ao carregar pista. Tente novamente.');
              }
              return;
            }
            let shaderCompileMs = 0;
            if (sceneRef.current && cameraRef.current && rendererRef.current) {
              try {
                const compileStartMs = performance.now();
                rendererRef.current.compile(sceneRef.current, cameraRef.current);
                shaderCompileMs = performance.now() - compileStartMs;
              } catch {
                // Non-fatal shader warmup fallback
              }
            }
            const totalRaceLoadMs = performance.now() - raceLoadStartMs;
            trackLoadDiagRef.current.lastShaderCompileMs = shaderCompileMs;
            trackLoadDiagRef.current.lastTrackLoadMs = totalRaceLoadMs;
            if (trackLoadDiagRef.current.byTrack[trackId]) {
              trackLoadDiagRef.current.byTrack[trackId].compileMs = Number(shaderCompileMs.toFixed(1));
              trackLoadDiagRef.current.byTrack[trackId].totalMs = Number(totalRaceLoadMs.toFixed(1));
            }
            if (trackLoadTokenRef.current !== token) return;
            setTrackLoadState((prev) =>
              prev
                ? {
                    ...prev,
                    progress: 100,
                    stageLabel: 'Circuito pronto · Alinhando no grid',
                    ready: true,
                  }
                : null
            );

            const step3 = window.setTimeout(() => {
              completeTrackLoad(token);
            }, 2200);
            trackLoadTimersRef.current.push(step3);
          }, 32);
          trackLoadTimersRef.current.push(step2);
        }, 24);
        trackLoadTimersRef.current.push(step1);
      });
    },
    [cancelTrackLoadTimers, clearPitGridFadeTimers, clearWorldScenes, completeTrackLoad, loadRaceScene, showNotification]
  );

  const enterPodiumCeremony = useCallback(() => {
    podiumTimeRef.current = 0;
    podiumSpokenMilestoneRef.current = 0;
    setPodiumPhase('climb');
    setPodiumCamMode('director');

    const scene = sceneRef.current;
    const physics = physicsEngineRef.current;
    const track = trackDataRef.current;
    const isRealRace =
      gameModeRef.current !== 'my_career' || activeCareerSessionRef.current === 'race';

    if (podiumCeremonyRef.current) {
      podiumCeremonyRef.current.dispose(null);
      podiumCeremonyRef.current = null;
    }

    if (gameModeRef.current === 'story') {
      const storyChap = STORY_CHAPTERS[activeStoryChapterIndexRef.current];
      if (storyChap) {
        if (storyLastRaceSucceededRef.current) {
          raceNarrator.setImportantAudioHold(450);
          raceNarrator.speakStoryMoment(storyChap.id, 'vitoria', {
            yearLabel: storyChap.year,
          });
        } else {
          raceNarrator.setImportantAudioHold(650);
          raceNarrator.speakStoryMoment(storyChap.id, 'derrota', {
            yearLabel: storyChap.year,
          });
        }
      }
    } else if (isRealRace && scene && physics && track) {
      const forecast = physics.getWeatherForecast();
      podiumCeremonyRef.current = new PodiumCeremony3D(scene, physics, track, forecast, {
        animateBackgroundCharacters: activeProfileRef.current?.animateBackgroundCharacters ?? true,
      });
      const top3 = [...physics.cars].sort((a, b) => a.finishPosition - b.finishPosition).slice(0, 3);
      const p1Name = top3[0]?.name.replace(' (Você)', '') || 'Vencedor';
      const p2Name = top3[1]?.name.replace(' (Você)', '') || 'Segundo';
      const p3Name = top3[2]?.name.replace(' (Você)', '') || 'Terceiro';
      raceNarrator.speak(
        'podium',
        `Cerimônia oficial de pódio em ${track.theme.name}! ${p1Name}, ${p2Name} e ${p3Name} sobem ao pódio diante dos fotógrafos e da torcida!`,
        { priority: 'high', cooldownMs: 800, durationMs: 5200 }
      );
    } else {
      raceNarrator.speak('podium', undefined, { priority: 'high', cooldownMs: 2000 });
    }
    if (gameModeRef.current === 'story' && isRealRace && scene && physics && track && !podiumCeremonyRef.current) {
      const forecast = physics.getWeatherForecast();
      podiumCeremonyRef.current = new PodiumCeremony3D(scene, physics, track, forecast, {
        animateBackgroundCharacters: activeProfileRef.current?.animateBackgroundCharacters ?? true,
      });
    }
    setGameState('podium');
  }, []);

  const seasonCinematicMeta = useMemo(() => {
    if (!finalChampionshipSummary) return null;
    const standings = finalChampionshipSummary.standings;
    const idx = standings.findIndex(
      (entry) =>
        entry.characterId === finalChampionshipSummary.playerCharId ||
        entry.name.includes('(Você)')
    );
    const rank = idx >= 0 ? idx + 1 : standings.length;
    const entry = idx >= 0 ? standings[idx] : null;
    const seasonNum =
      finalChampionshipSummary.careerExtras?.seasonNumber ??
      myCareerSave?.seasonNumber ??
      1;
    const seasonYear = 2026 + Math.max(0, seasonNum - 1);
    return {
      playerRank: rank,
      playerPoints: entry?.points ?? 0,
      playerWins: entry ? entry.positions.filter((p) => p === 1).length : 0,
      playerPodiums: entry ? entry.positions.filter((p) => p <= 3).length : 0,
      seasonNumber: seasonNum,
      seasonYear,
      driverName: finalChampionshipSummary.playerName,
      teamName: finalChampionshipSummary.playerTeamName,
      tierLabel:
        finalChampionshipSummary.careerExtras?.tierName || 'Minha Carreira',
      sponsorName: myCareerSave?.activeSponsor?.name,
    };
  }, [finalChampionshipSummary, myCareerSave]);

  const finishSeasonEndCinematic = useCallback(() => {
    if (seasonCinematicDoneRef.current) return;
    seasonCinematicDoneRef.current = true;
    if (seasonCinematicRef.current) {
      seasonCinematicRef.current.dispose(physicsEngineRef.current);
      seasonCinematicRef.current = null;
    }
    setSeasonCinematicProgress(null);
    soundManager.userGesture();
    soundManager.stopEngineSound();
    soundManager.startMusic('menu_garage');
    raceNarrator.stopAll();
    setActiveCareerPodiumSummary(null);
    setGameState('championship_final');
  }, []);

  const enterSeasonEndCinematic = useCallback(() => {
    seasonCinematicDoneRef.current = false;
    raceNarrator.stopAll();
    soundManager.stopEngineSound();
    soundManager.stopMusic();

    const scene = sceneRef.current;
    const physics = physicsEngineRef.current;
    const track = trackDataRef.current;
    if (!scene || !physics || !track || !seasonCinematicMeta) {
      finishSeasonEndCinematic();
      return;
    }

    if (podiumCeremonyRef.current) {
      podiumCeremonyRef.current.dispose(physics);
      podiumCeremonyRef.current = null;
    }
    if (seasonCinematicRef.current) {
      seasonCinematicRef.current.dispose(physics);
      seasonCinematicRef.current = null;
    }

    try {
      const qualityKey =
        activeProfileRef.current?.qualityKey ||
        normalizeGraphicsQuality(settingsRef.current.graphicsQuality);
      const cine = new SeasonEndCinematic3D(scene, physics, track, {
        playerChampRank: seasonCinematicMeta.playerRank,
        seasonYear: seasonCinematicMeta.seasonYear,
        seasonNumber: seasonCinematicMeta.seasonNumber,
        tierLabel: seasonCinematicMeta.tierLabel,
        driverName: seasonCinematicMeta.driverName,
        teamName: seasonCinematicMeta.teamName,
        sponsorName: seasonCinematicMeta.sponsorName,
        qualityKey,
        isMobile: isMobileDevice,
      });

      if (activeProfileRef.current) {
        applyOutdoorLightingAndEnv(
          track,
          seasonCinematicMeta.playerRank <= 3 ? 'sunset' : 'night',
          activeProfileRef.current
        );
      }

      seasonCinematicRef.current = cine;
      seasonCinematicHudLastPushMsRef.current = 0;
      seasonCinematicLastKeyRef.current = '';
      setSeasonCinematicProgress({
        variant: cine.variant,
        act:
          cine.variant === 'champion'
            ? 'aerial'
            : cine.variant === 'podium_runnerup'
            ? 'runnerup_podium'
            : 'garage_reflection',
        elapsed: 0,
        duration: cine.duration,
        fadeAlpha: 1,
        showTitleCard: false,
        finished: false,
      });
      setActiveCareerPodiumSummary(null);
      setGameState('season_cinematic');
    } catch {
      finishSeasonEndCinematic();
    }
  }, [
    applyOutdoorLightingAndEnv,
    finishSeasonEndCinematic,
    isMobileDevice,
    seasonCinematicMeta,
  ]);

  const startRaceCountdown = useCallback((trackIdForMusic: string) => {
    if (preRaceStageRef.current) {
      if (physicsEngineRef.current) {
        preRaceStageRef.current.finalizeForCountdown(physicsEngineRef.current);
      }
      preRaceStageRef.current.dispose();
      preRaceStageRef.current = null;
    }
    if (pitTestStageRef.current) {
      pitTestStageRef.current.dispose();
      pitTestStageRef.current = null;
    }
    camPrevSpeedRef.current = 0;
    camLongGSmoothedRef.current = 0;
    camLatRollSmoothedRef.current = 0;
    camCurbShakeRef.current = 0;
    speedFxStrengthRef.current = 0;
    pointerInputRef.current.forward = false;
    pointerInputRef.current.backward = false;
    pointerInputRef.current.left = false;
    pointerInputRef.current.right = false;
    pointerInputRef.current.respawn = false;
    inputRef.current.forward = false;
    inputRef.current.backward = false;
    inputRef.current.left = false;
    inputRef.current.right = false;
    inputRef.current.respawn = false;
    inputRef.current.steerAxis = undefined;
    setGameState('countdown');
    setCountdownLightsLit(0);
    setCountdownNum(0);
    countdownLightStepRef.current = 0;
    countdownElapsedRef.current = 0;
    countdownHoldDurationRef.current = 0.5 + Math.random() * 1.5;
    lightsOutBannerTimerRef.current = 0;
    trackDataRef.current?.setStartLights(0, false);
    trackDataRef.current?.setStartMarshalMode('lights');
    soundManager.startMusic(trackIdForMusic);
    raceNarrator.stopAll();
    raceNarrator.setImportantSceneActive(true);
    if (gameModeRef.current === 'story') {
      const storyChap = STORY_CHAPTERS[activeStoryChapterIndexRef.current];
      if (storyChap) {
        raceNarrator.prewarmStoryChapter(storyChap.id);
      }
    } else {
      raceNarrator.prewarmRaceAudio();
    }
  }, []);

  const finishPitTestToGrid = useCallback(() => {
    if (pitGridFadingRef.current) return;
    pitGridFadingRef.current = true;
    pointerInputRef.current.forward = false;
    pointerInputRef.current.backward = false;
    pointerInputRef.current.left = false;
    pointerInputRef.current.right = false;
    pointerInputRef.current.respawn = false;
    inputRef.current.forward = false;
    inputRef.current.backward = false;
    inputRef.current.left = false;
    inputRef.current.right = false;
    inputRef.current.respawn = false;
    inputRef.current.steerAxis = undefined;
    setGridFadeAlpha(1);

    const halfFadeMs = Math.max(160, Math.round(RACE_START_CONFIG.gridFadeDurationMs * 0.5));
    const swapTimer = window.setTimeout(() => {
      try {
        if (pitTestStageRef.current) {
          pitTestStageRef.current.dispose();
          pitTestStageRef.current = null;
        }
        const scene = sceneRef.current;
        const trackData = trackDataRef.current;
        const itemSystem = itemSystemRef.current;
        const particles = particleSystemRef.current;
        const loadParams = lastRaceLoadParamsRef.current;
        if (!scene || !trackData || !itemSystem || !particles || !loadParams) {
          throw new Error('Missing track or scene context for grid transition');
        }
        if (physicsEngineRef.current) {
          physicsEngineRef.current.carMeshComponents.forEach((c) => {
            scene.remove(c.root);
            disposeObject3DResources(c.root);
          });
          physicsEngineRef.current = null;
        }
        const freshPhysics = createPhysicsOnTrack(
          scene,
          trackData,
          itemSystem,
          particles,
          {
            ...loadParams,
            startingCompoundOverride: pitTestCompoundRef.current,
          }
        );
        physicsEngineRef.current = freshPhysics;
        setPitTestForecast(null);
        raceFinishProcessedRef.current = false;
        setRaceFlag('green');
        startRaceCountdown(loadParams.trackId);
      } catch {
        setGridFadeAlpha(0);
        pitGridFadingRef.current = false;
        if (pitTestStageRef.current) {
          pitTestStageRef.current.dispose();
          pitTestStageRef.current = null;
        }
        if (physicsEngineRef.current) {
          startRaceCountdown(selectedTrackId);
        }
        return;
      }

      const unfadeTimer = window.setTimeout(() => {
        setGridFadeAlpha(0);
        pitGridFadingRef.current = false;
      }, 140);
      pitGridFadeTimersRef.current.push(unfadeTimer);
    }, halfFadeMs);
    pitGridFadeTimersRef.current.push(swapTimer);
  }, [createPhysicsOnTrack, selectedTrackId, startRaceCountdown]);

  const startRacePresentation = useCallback(
    (trackIdForMusic: string, storyCommentary?: string) => {
      clearPitGridFadeTimers();
      if (preRaceStageRef.current) {
        preRaceStageRef.current.dispose();
        preRaceStageRef.current = null;
      }
      if (podiumCeremonyRef.current) {
        podiumCeremonyRef.current.dispose(null);
        podiumCeremonyRef.current = null;
      }

      const scene = sceneRef.current;
      const physics = physicsEngineRef.current;
      const track = trackDataRef.current;

      if (physics && scene && track) {
        const forecast = physics.getWeatherForecast();
        const initialStrategy: PreRaceStrategy = {
          tireCompound: forecast.recommendedCompound,
          setupPreset: physics.customization?.setupPreset || 'balanced',
          fuelLoadMode: 'balanced',
        };
        const updatedCust = physics.applyPreRaceStrategy(initialStrategy);
        if (gameModeRef.current === 'quick' || gameModeRef.current === 'championship') {
          setCustomization((prev) => ({ ...prev, ...updatedCust }));
        } else {
          setCustomization((prev) => ({
            ...prev,
            setupPreset: updatedCust.setupPreset,
            tireWallColor: updatedCust.tireWallColor,
          }));
        }
        setPreRaceStrategy(initialStrategy);
        setPreRaceForecast(forecast);
        setPreRaceOpponents(physics.getGridOpponents());

        const detailTier = activeProfileRef.current?.sceneryDetail;
        const maxCrew =
          detailTier === 'very_low' || detailTier === 'low' ? 1 : detailTier === 'medium' ? 2 : 3;
        preRaceStageRef.current = new PreRaceGridStage3D(scene, physics, maxCrew, {
          maxAnimatedCrew: activeProfileRef.current?.maxAnimatedCrew ?? 12,
          animateBackgroundCharacters: activeProfileRef.current?.animateBackgroundCharacters ?? true,
        });
      }

      introTimerRef.current = 18.0;
      preRaceStageElapsedRef.current = 0;
      preRaceTotalElapsedRef.current = 0;
      preRaceNarratedStageRef.current = 0;
      setPreRaceAutoPaused(false);
      setPreRaceProgressPct(0);
      setPreRaceStagePhase('weather_track');
      setCountdownLightsLit(0);
      trackDataRef.current?.setStartLights(0, false);
      trackDataRef.current?.setStartMarshalMode('prep');
      setGameState('intro');
      soundManager.startMusic(trackIdForMusic);
      soundManager.playCrowdCheer();

      if (gameModeRef.current === 'story') {
        const storyChap = STORY_CHAPTERS[activeStoryChapterIndexRef.current];
        if (storyChap) {
          raceNarrator.prewarmStoryChapter(storyChap.id);
          raceNarrator.speakStoryMoment(storyChap.id, 'abertura', {
            yearLabel: storyChap.year,
            interrupt: true,
          });
          return;
        }
      } else {
        raceNarrator.prewarmRaceAudio();
      }

      if (storyCommentary) {
        raceNarrator.speak('historical', storyCommentary, {
          priority: 'high',
          cooldownMs: 1200,
          durationMs: 5600,
        });
      } else if (track && physics) {
        const fc = physics.getWeatherForecast();
        raceNarrator.speak(
          'formation_lap',
          `Bem-vindos ao circuito de ${track.theme.name}, com ${track.theme.turns ?? 14} curvas e ${track.theme.lengthKm?.toFixed(2) ?? '4.30'} quilômetros! Clima de ${fc.weatherLabel.toLowerCase()}, asfalto a ${fc.trackTempC} graus. Mecânicos e pilotos finalizam os preparativos no grid.`,
          {
            priority: 'high',
            cooldownMs: 1200,
            durationMs: 6000,
          }
        );
      } else {
        raceNarrator.speak('grid_intro', undefined, {
          priority: 'high',
          cooldownMs: 2500,
          durationMs: 4800,
        });
      }
    },
    []
  );

  const startPitGaragePresentation = useCallback(
    (trackIdForMusic: string, storyCommentary?: string) => {
      try {
        clearPitGridFadeTimers();
        if (preRaceStageRef.current) {
          preRaceStageRef.current.dispose();
          preRaceStageRef.current = null;
        }
        if (pitTestStageRef.current) {
          pitTestStageRef.current.dispose();
          pitTestStageRef.current = null;
        }
        if (podiumCeremonyRef.current) {
          podiumCeremonyRef.current.dispose(null);
          podiumCeremonyRef.current = null;
        }

        const scene = sceneRef.current;
        const physics = physicsEngineRef.current;
        const track = trackDataRef.current;
        if (
          !scene ||
          !physics ||
          !track ||
          !track.pitBoxFrame ||
          !track.pitCrewRig ||
          Math.abs(track.pitLaneOffset) < 0.1 ||
          !physics.cars[0] ||
          !physics.carMeshComponents[0]
        ) {
          throw new Error('Pit garage presentation prerequisites unavailable');
        }

        const forecast = physics.getWeatherForecast();
        const initialCompound = forecast.recommendedCompound;
        const playerCar = physics.cars[0];
        const playerComp = physics.carMeshComponents[0];
        const initTemp = (TYRE_COMPOUNDS[initialCompound]?.idealTempC ?? 80) - 4;
        playerCar.tireCompound = initialCompound;
        playerCar.nextPitCompound = initialCompound;
        playerCar.tireTemp = initTemp;
        playerCar.wheels = {
          flWear: 100,
          frWear: 100,
          rlWear: 100,
          rrWear: 100,
          flTemp: initTemp,
          frTemp: initTemp,
          rlTemp: initTemp,
          rrTemp: initTemp,
        };
        if (physics.customization) {
          physics.customization.tireWallColor = initialCompound;
        }
        setCarTireCompoundVisual(playerComp, initialCompound);
        pitTestCompoundRef.current = initialCompound;
        setPitTestCompound(initialCompound);
        setPitTestForecast(forecast);
        setCustomization((prev) => ({ ...prev, tireWallColor: initialCompound }));

        // Remove AI opponents during the solo pit-lane & track test session
        for (let i = 1; i < physics.carMeshComponents.length; i++) {
          const comp = physics.carMeshComponents[i];
          scene.remove(comp.root);
          disposeObject3DResources(comp.root);
        }
        physics.cars.length = 1;
        physics.carMeshComponents.length = 1;
        physics.raceLaps = 99;
        physics.onRaceEvent = undefined;

        pitTestStageRef.current = new PitGarageTestStage3D(scene, physics, track, {
          maxAnimatedCrew: activeProfileRef.current?.maxAnimatedCrew ?? 12,
        });

        pitTestTimeLeftRef.current = RACE_START_CONFIG.testDurationSec;
        setPitTestTimeLeft(RACE_START_CONFIG.testDurationSec);
        setPitTestPhase('garage_prep');
        pausedReturnStateRef.current = 'pit_test';
        setCountdownLightsLit(0);
        setCountdownNum(null);
        track.setStartLights(0, false);
        track.setStartMarshalMode('prep');
        setHudPlayerCar({ ...physics.cars[0] });
        setHudAllCars([...physics.cars]);
        setGameState('pit_test');
        soundManager.startMusic(trackIdForMusic);
        soundManager.playPitStopService();
        if (gameModeRef.current === 'story') {
          const storyChap = STORY_CHAPTERS[activeStoryChapterIndexRef.current];
          if (storyChap) {
            raceNarrator.prewarmStoryChapter(storyChap.id);
          }
        } else {
          raceNarrator.prewarmRaceAudio();
        }
        const recSpec = TYRE_COMPOUNDS[initialCompound];
        raceNarrator.speak(
          'grid_intro',
          `${track.theme.name}: carro nos boxes! Escolha o composto de pneus ideal para o clima de ${forecast.weatherLabel.toLowerCase()}. Recomendado: ${recSpec.label} ${recSpec.colorName.toLowerCase()}.`,
          {
            priority: 'high',
            cooldownMs: 1200,
            durationMs: 5600,
          }
        );
      } catch {
        if (pitTestStageRef.current) {
          pitTestStageRef.current.dispose();
          pitTestStageRef.current = null;
        }
        if (gameModeRef.current === 'story') {
          startRaceCountdown(trackIdForMusic);
        } else {
          startRacePresentation(trackIdForMusic, storyCommentary);
        }
      }
    },
    [clearPitGridFadeTimers, startRaceCountdown, startRacePresentation]
  );

  const handleSelectPitTestCompound = useCallback((compound: TireCompound) => {
    soundManager.userGesture();
    soundManager.playPitStopService();
    pitTestCompoundRef.current = compound;
    setPitTestCompound(compound);
    setCustomization((prev) => ({ ...prev, tireWallColor: compound }));
    if (lastRaceLoadParamsRef.current?.careerOverride?.customizationOverride) {
      lastRaceLoadParamsRef.current.careerOverride.customizationOverride.tireWallColor = compound;
    }
    const physics = physicsEngineRef.current;
    if (physics?.cars[0] && physics?.carMeshComponents[0]) {
      const pCar = physics.cars[0];
      const pComp = physics.carMeshComponents[0];
      const idealT = (TYRE_COMPOUNDS[compound]?.idealTempC ?? 80) - 4;
      pCar.tireCompound = compound;
      pCar.nextPitCompound = compound;
      pCar.tireTemp = idealT;
      pCar.wheels = {
        flWear: 100,
        frWear: 100,
        rlWear: 100,
        rrWear: 100,
        flTemp: idealT,
        frTemp: idealT,
        rlTemp: idealT,
        rrTemp: idealT,
      };
      if (physics.customization) {
        physics.customization.tireWallColor = compound;
      }
      setCarTireCompoundVisual(pComp, compound);
      setHudPlayerCar({ ...pCar });
    }
  }, []);

  const handleConfirmPitTestExit = useCallback(() => {
    soundManager.userGesture();
    const stage = pitTestStageRef.current;
    const chosenSpec = TYRE_COMPOUNDS[pitTestCompoundRef.current];
    if (stage && stage.getPhase() === 'garage_prep') {
      stage.releaseToTrack();
      setPitTestPhase('pit_exit');
      soundManager.playPitStopRelease();
      raceNarrator.speak(
        'pit_stop',
        `Pneu ${chosenSpec.label} (${chosenSpec.colorName}) montado! Saída dos boxes liberada a ${RACE_START_CONFIG.pitSpeedLimitKmh} km/h para o tempo de teste.`,
        { priority: 'high', cooldownMs: 1000, durationMs: 4000 }
      );
    }
  }, []);

  const buildStoryOptions = useCallback((): StoryWorldBuildOptions => {
    const caps = gpuCapsRef.current;
    const profile =
      activeProfileRef.current ||
      (caps ? resolveGraphicsProfile(settingsRef.current, caps) : null);
    return {
      sceneryDetail: profile?.sceneryDetail ?? 'high',
      enableShadows: profile?.enableShadows ?? true,
      anisotropy: profile?.anisotropy ?? 8,
      fogDensityScale: profile?.fogDensityScale ?? 1,
      animateBackgroundCharacters: profile?.animateBackgroundCharacters ?? true,
      onSkyReady: (sky, weather, shadowFrustum) => {
        if (profile) {
          applyStoryWorldLighting(sky, weather, shadowFrustum, profile);
        }
      },
    };
  }, [applyStoryWorldLighting]);

  const enterPaddockHub = useCallback(
    (chapterIndex: number) => {
      const scene = sceneRef.current;
      if (!scene) return;
      const clampedIdx = Math.max(0, Math.min(STORY_CHAPTERS.length - 1, chapterIndex));
      const chapter = STORY_CHAPTERS[clampedIdx];

      raceNarrator.stopAll();
      clearWorldScenes(true);
      activeStoryChapterIndexRef.current = clampedIdx;
      setActiveStoryChapterIndex(clampedIdx);
      setSelectedCharId(chapter.carId);
      setSelectedTrackId(chapter.trackId);
      setActiveDialogueNpc(null);
      setNearestNpc(null);
      setCurrentPaddockZone('garagem');
      raceNarrator.prewarmStoryChapter(chapter.id);

      paddockHubRef.current = buildPaddockHubWorld(
        scene,
        chapter,
        customization,
        buildStoryOptions()
      );
      setGameState('paddock_hub');
    },
    [buildStoryOptions, clearWorldScenes, customization]
  );

  const prevGlbLoadedForPaddockRef = useRef<boolean>(glbPilotLoaded);
  useEffect(() => {
    const wasLoaded = prevGlbLoadedForPaddockRef.current;
    prevGlbLoadedForPaddockRef.current = glbPilotLoaded;
    if (!wasLoaded && glbPilotLoaded && gameStateRef.current === 'paddock_hub' && sceneRef.current && paddockHubRef.current) {
      const chapter = STORY_CHAPTERS[activeStoryChapterIndex] || STORY_CHAPTERS[0];
      paddockHubRef.current.dispose();
      paddockHubRef.current = buildPaddockHubWorld(
        sceneRef.current,
        chapter,
        customization,
        buildStoryOptions()
      );
    }
  }, [glbPilotLoaded, activeStoryChapterIndex, customization, buildStoryOptions]);

  const speakStoryCinematicBeat = useCallback(
    (phase: StoryCinematicPhase, chapterIndex: number, beatIdx: number) => {
      storySpeechHoldRef.current = 0;
      raceNarrator.unlockAudio();
      if (phase === 'prologue') {
        const act = STORY_PROLOGUE_ACTS[beatIdx];
        if (!act) return;
        raceNarrator.speak('historical', act.narration, {
          priority: 'critical',
          role: 'narrador',
          speaker: act.speaker,
          cooldownMs: 200,
          durationMs: act.durationSec * 1000,
          resolveCustomAudioUrls: (manifest) =>
            resolveStoryCutsceneAudioCandidates(
              { phase: 'prologue', beatId: act.id, beatIndex: beatIdx },
              manifest
            ),
        });
        return;
      }
      const chap = STORY_CHAPTERS[chapterIndex];
      const beats = phase === 'chapter_conclusion' ? chap?.conclusionScenes : chap?.introScenes;
      const beat = beats?.[beatIdx];
      if (!beat || !chap) return;
      raceNarrator.speak('historical', beat.narration, {
        priority: 'critical',
        role: beat.speakerRole === 'radio' ? 'radio' : 'narrador',
        speaker: beat.speaker,
        cooldownMs: 200,
        durationMs: beat.durationSec * 1000,
        resolveCustomAudioUrls: (manifest) =>
          resolveStoryCutsceneAudioCandidates(
            {
              phase: phase === 'chapter_conclusion' ? 'chapter_conclusion' : 'chapter_intro',
              chapterId: chap.id,
              chapterNumber: chap.chapterNumber,
              beatId: beat.id,
              beatIndex: beatIdx,
            },
            manifest
          ),
      });
    },
    []
  );

  const enterChapterCutscene = useCallback(
    (chapterIndex: number, phase: 'chapter_intro' | 'chapter_conclusion') => {
      const scene = sceneRef.current;
      if (!scene) return;
      const clampedIdx = Math.max(0, Math.min(STORY_CHAPTERS.length - 1, chapterIndex));
      const chapter = STORY_CHAPTERS[clampedIdx];
      const beats = phase === 'chapter_conclusion' ? chapter.conclusionScenes : chapter.introScenes;
      if (!beats || beats.length === 0) {
        enterPaddockHub(clampedIdx);
        return;
      }

      raceNarrator.stopAll();
      clearWorldScenes(true);
      activeStoryChapterIndexRef.current = clampedIdx;
      setActiveStoryChapterIndex(clampedIdx);
      setSelectedCharId(chapter.carId);
      setSelectedTrackId(chapter.trackId);
      raceNarrator.prewarmStoryChapter(chapter.id);
      setStoryCinematicPhase(phase);
      setStoryBeatIndex(0);
      prologueTimerRef.current = beats[0].durationSec;
      storyCutsceneWorldRef.current = buildStoryChapterCutsceneWorld(
        scene,
        chapter,
        phase === 'chapter_conclusion' ? 'conclusion' : 'intro',
        customization,
        buildStoryOptions()
      );
      soundManager.startMusic(chapter.trackId);
      setGameState('story_cinematic');
      speakStoryCinematicBeat(phase, clampedIdx, 0);
    },
    [buildStoryOptions, clearWorldScenes, customization, enterPaddockHub, speakStoryCinematicBeat]
  );

  const enterStoryCinematic = useCallback(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    raceNarrator.stopAll();
    clearWorldScenes(true);
    setStoryCinematicPhase('prologue');
    setPrologueActIndex(0);
    setStoryBeatIndex(0);
    prologueTimerRef.current = STORY_PROLOGUE_ACTS[0].durationSec;
    kartIntroWorldRef.current = buildKartIntroWorld(scene, buildStoryOptions());
    soundManager.startMusic('interlagos');
    setGameState('story_cinematic');
    speakStoryCinematicBeat('prologue', 0, 0);
  }, [buildStoryOptions, clearWorldScenes, speakStoryCinematicBeat]);

  // Main Render & Game Loop
  useEffect(() => {
    let animId = 0;
    let timerId = 0;
    let cancelled = false;

    function afterDraw(cb: (t: number) => void) {
      const renderer = rendererRef.current;
      if (!renderer) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || !gl.fenceSync) {
        timerId = window.setTimeout(() => cb(performance.now()), 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      let polls = 0;
      const poll = () => {
        if (cancelled) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        polls += 1;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED && polls < 16) {
          timerId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          timerId = window.setTimeout(() => cb(performance.now()), 80);
        }
      };
      timerId = window.setTimeout(poll, 5);
    }

    const tick = (now: number) => {
      const isPlayingOpening = showOpeningCinematicRef.current;
      const isBehindAuthScreen =
        (!authCheckedRef.current || !currentUserRef.current) && !isPlayingOpening;
      const targetFpsLimit = settingsRef.current.fpsLimit === 30 ? 30 : 60;
      const minFrameIntervalMs = targetFpsLimit === 30 ? 1000 / 30 - 2.0 : 1000 / 60 - 2.0;
      const shouldThrottleFrame =
        !isBehindAuthScreen &&
        !isSoftwareGlRef.current &&
        lastFrameRenderScheduleMsRef.current > 0 &&
        now - lastFrameRenderScheduleMsRef.current < minFrameIntervalMs;
      if (shouldThrottleFrame) {
        if (!cancelled) {
          animId = requestAnimationFrame(tick);
        }
        return;
      }
      lastFrameRenderScheduleMsRef.current = now;

      const tickStartPerfMs = performance.now();
      let framePhysicsMs = 0;
      let frameParticlesMs = 0;
      let frameAtmosphereMs = 0;
      let frameHudSyncMs = 0;
      let frameRenderMs = 0;
      try {
      if (isBehindAuthScreen) {
        lastTimeRef.current = now;
      } else {
      const rawDelta = (now - lastTimeRef.current) / 1000;
      const delta = Number.isFinite(rawDelta) ? THREE.MathUtils.clamp(rawDelta, 1e-4, 0.1) : 1 / 60;
      lastTimeRef.current = now;

      let gp: Gamepad | null = null;
      if (navigator.getGamepads) {
        const rawPads = navigator.getGamepads();
        for (let gi = 0; gi < rawPads.length; gi++) {
          const pad = rawPads[gi];
          if (pad && pad.connected) {
            gp = pad;
            break;
          }
        }
      }
      if (gp) {
        const rawGpAxis = gp.axes[0] ?? 0;
        const absGp = Math.abs(rawGpAxis);
        const deadzone = 0.12;
        const scaledGpAxis =
          absGp > deadzone
            ? Math.sign(-rawGpAxis) * ((absGp - deadzone) / (1 - deadzone))
            : 0;
        gamepadInputRef.current.forward = !!(gp.buttons[7]?.pressed || gp.buttons[0]?.pressed);
        const gpBrakeVal = gp.buttons[6]?.value ?? (gp.buttons[6]?.pressed ? 1 : 0);
        gamepadInputRef.current.backward = !!(gpBrakeVal > 0.04 || gp.buttons[6]?.pressed || gp.buttons[2]?.pressed);
        gamepadInputRef.current.brakeAxis = gp.buttons[2]?.pressed
          ? 1
          : gpBrakeVal > 0.04
          ? THREE.MathUtils.clamp(gpBrakeVal, 0, 1)
          : undefined;
        gamepadInputRef.current.left = rawGpAxis < -0.3 || !!gp.buttons[14]?.pressed;
        gamepadInputRef.current.right = rawGpAxis > 0.3 || !!gp.buttons[15]?.pressed;
        gamepadInputRef.current.steerAxis =
          Math.abs(scaledGpAxis) > 0.01 ? THREE.MathUtils.clamp(scaledGpAxis, -1, 1) : undefined;
      } else {
        gamepadInputRef.current.forward = false;
        gamepadInputRef.current.backward = false;
        gamepadInputRef.current.left = false;
        gamepadInputRef.current.right = false;
        gamepadInputRef.current.respawn = false;
        gamepadInputRef.current.steerAxis = undefined;
        gamepadInputRef.current.brakeAxis = undefined;
      }

      const kb = keyboardInputRef.current;
      const ptr = pointerInputRef.current;
      const gpIn = gamepadInputRef.current;
      if (
        gameState === 'countdown' ||
        pitGridFadingRef.current ||
        (gameState === 'pit_test' && pitTestPhaseRef.current !== 'free_test')
      ) {
        inputRef.current.forward = false;
        inputRef.current.backward = false;
        inputRef.current.left = false;
        inputRef.current.right = false;
        inputRef.current.respawn = false;
        inputRef.current.steerAxis = undefined;
        inputRef.current.brakeAxis = undefined;
      } else {
        inputRef.current.forward = kb.forward || ptr.forward || gpIn.forward;
        inputRef.current.backward = kb.backward || ptr.backward || gpIn.backward;
        inputRef.current.left = kb.left || ptr.left || gpIn.left;
        inputRef.current.right = kb.right || ptr.right || gpIn.right;
        inputRef.current.respawn = kb.respawn || ptr.respawn || gpIn.respawn;
        const discreteSteerOverride = kb.left || kb.right || ptr.left || ptr.right;
        inputRef.current.steerAxis = discreteSteerOverride ? undefined : gpIn.steerAxis;
        const discreteBrakeOverride = kb.backward || ptr.backward;
        inputRef.current.brakeAxis = discreteBrakeOverride ? undefined : gpIn.brakeAxis;
      }

      const scene = sceneRef.current;
      const camera = cameraRef.current;
      const renderer = rendererRef.current;
      const timeSec = now * 0.001;

      if (scene && camera && renderer) {
        try {
        if (isPlayingOpening && openingCinematicRef.current) {
          try {
            const frame = openingCinematicRef.current.update(
              delta,
              camera,
              openingRearCamRef.current
            );
            soundManager.syncOpeningElapsed(frame.elapsedSec);
            openingShowRearviewRef.current = frame.showRearview;
            openingIsFirstPersonRef.current = frame.isFirstPerson;
            openingSpeedRatioRef.current = frame.speedRatio;
            const phaseKey = `${frame.phase}|${frame.isFirstPerson ? 1 : 0}|${frame.showRearview ? 1 : 0}|${frame.isSennaCloseup ? 1 : 0}|${frame.showLogo ? 1 : 0}`;
            if (
              phaseKey !== openingHudLastPhaseKeyRef.current ||
              now - openingHudLastPushMsRef.current >= 50 ||
              frame.fadeAlpha > 0
            ) {
              openingHudLastPhaseKeyRef.current = phaseKey;
              openingHudLastPushMsRef.current = now;
              setOpeningFrameState(frame);
            }
            if (frame.finished) {
              finishOpeningCinematic();
            }
          } catch {
            finishOpeningCinematic();
          }
        } else if (
          gameState === 'menu' ||
          gameState === 'track_select' ||
          gameState === 'legendary_select' ||
          gameState === 'career_modes'
        ) {
          if (gameState === 'menu' && isLowSpecOrMobileMenuRef.current) {
            // Celular e perfis baixos usam apenas fundo em gradiente sem carro 3D girando
          } else {
            const heroPivot = showroomGroupRef.current?.getObjectByName('menu_garage_car_pivot');
            if (heroPivot) {
              heroPivot.rotation.y += delta * 0.08;
            }
            const camSweep = Math.sin(timeSec * 0.18);
            if (Math.abs(camera.fov - 44) > 0.015) {
              camera.fov = 44;
              camera.updateProjectionMatrix();
            }
            _studioCamTargetPos.set(3.9 + camSweep * 1.15, 2.05 + Math.cos(timeSec * 0.14) * 0.25, 6.15);
            camera.position.lerp(_studioCamTargetPos, 1 - Math.exp(-3.2 * delta));
            _studioLookTarget.set(0.75, 0.72, 0);
            camera.lookAt(_studioLookTarget);
          }
        } else if (gameState === 'story_cinematic') {
          prologueTimerRef.current -= delta;
          if (prologueTimerRef.current <= 0 && raceNarrator.isSpeakingActive() && storySpeechHoldRef.current < 3.5) {
            storySpeechHoldRef.current += delta;
          }
          const readyToAdvanceBeat =
            prologueTimerRef.current <= 0 &&
            (!raceNarrator.isSpeakingActive() || storySpeechHoldRef.current >= 3.5);
          if (storyCinematicPhase === 'prologue' && kartIntroWorldRef.current) {
            kartIntroWorldRef.current.update(timeSec, delta, camera, prologueActIndex);
            if (readyToAdvanceBeat) {
              const nextAct = prologueActIndex + 1;
              if (nextAct < STORY_PROLOGUE_ACTS.length) {
                setPrologueActIndex(nextAct);
                prologueTimerRef.current = STORY_PROLOGUE_ACTS[nextAct].durationSec;
                speakStoryCinematicBeat('prologue', 0, nextAct);
              } else {
                enterChapterCutscene(0, 'chapter_intro');
              }
            }
          } else if (storyCutsceneWorldRef.current) {
            const chap = STORY_CHAPTERS[activeStoryChapterIndex];
            const beats =
              storyCinematicPhase === 'chapter_conclusion'
                ? chap?.conclusionScenes || []
                : chap?.introScenes || [];
            const currentBeat = beats[storyBeatIndex];
            storyCutsceneWorldRef.current.update(timeSec, delta, camera, currentBeat);
            if (readyToAdvanceBeat) {
              const nextBeat = storyBeatIndex + 1;
              if (nextBeat < beats.length) {
                setStoryBeatIndex(nextBeat);
                prologueTimerRef.current = beats[nextBeat].durationSec;
                speakStoryCinematicBeat(storyCinematicPhase, activeStoryChapterIndex, nextBeat);
              } else if (storyCinematicPhase === 'chapter_conclusion') {
                const nextChap = activeStoryChapterIndex + 1;
                if (nextChap < STORY_CHAPTERS.length) {
                  enterChapterCutscene(nextChap, 'chapter_intro');
                } else {
                  if (storyLastRaceSucceededRef.current) {
                    completeFinalStoryUnlock();
                  }
                  raceNarrator.stopAll();
                  clearWorldScenes(false);
                  setGameState('career_modes');
                }
              } else {
                enterPaddockHub(activeStoryChapterIndex);
              }
            }
          }
        } else if (gameState === 'paddock_hub' && paddockHubRef.current) {
          paddockHubRef.current.update(
            delta,
            timeSec,
            inputRef.current,
            camera,
            !!activeDialogueNpcRef.current
          );
          const near = paddockHubRef.current.getNearestNpc();
          if (near?.id !== nearestNpcRef.current?.id) {
            setNearestNpc(near);
          }
          const zone = paddockHubRef.current.getCurrentZone();
          if (zone !== currentPaddockZoneRef.current) {
            setCurrentPaddockZone(zone);
          }
        } else if (gameState === 'char_select' && showroomGroupRef.current) {
          const pivot = showroomGroupRef.current.getObjectByName('car_turntable_pivot');
          if (carAutoRotateRef.current) {
            carYawRef.current += delta * 0.48;
          }
          if (pivot) {
            pivot.rotation.y = THREE.MathUtils.damp(pivot.rotation.y, carYawRef.current, 10, delta);
          }

          const isDesktop =
            window.innerWidth >= 1024 ||
            (window.innerWidth >= 600 && window.innerHeight <= 540);
          const panelOpen = !carPanelCollapsedRef.current;
          const angleMode = carCameraAngleRef.current;
          const baseDist =
            angleMode === 'wheels'
              ? 4.75
              : angleMode === 'front'
              ? 5.7
              : angleMode === 'rear'
              ? 5.8
              : angleMode === 'side'
              ? 6.3
              : 7.15;
          const dist = baseDist / Math.max(0.55, Math.min(1.75, carZoomScaleRef.current));
          const pitch = THREE.MathUtils.clamp(carPitchRef.current, -0.05, 0.58);
          const camY = 0.88 + Math.sin(pitch) * dist * 0.92;
          const camZ = Math.cos(pitch) * dist;

          // Center car inside unobstructed open area when lateral panel or bottom drawer is open
          const targetOffsetX = isDesktop && panelOpen ? -1.15 : 0;
          const targetOffsetY = !isDesktop && panelOpen ? 0.05 : 0.78;
          const camX = targetOffsetX * 0.85;

          _studioCamTargetPos.set(camX, camY, camZ);
          const camLerpAlpha = 1 - Math.exp(-9 * delta);
          camera.position.lerp(_studioCamTargetPos, camLerpAlpha);
          _studioLookTarget.set(
            THREE.MathUtils.damp(_studioLookTarget.x, targetOffsetX, 9, delta),
            THREE.MathUtils.damp(_studioLookTarget.y, targetOffsetY, 9, delta),
            THREE.MathUtils.damp(_studioLookTarget.z, 0, 9, delta)
          );
          camera.lookAt(_studioLookTarget);
        } else if (gameState === 'my_career_creator' && showroomGroupRef.current) {
          const rig = showroomGroupRef.current.getObjectByName('creator_pilot_rig');
          const innerPilot = rig?.getObjectByName('creator_pilot_inner') || rig;
          const isSeatedF1 = creatorPoseModeRef.current === 'f1_seated';
          if (creatorAutoRotateRef.current) {
            creatorYawRef.current += delta * 0.55;
          }
          if (rig && innerPilot) {
            rig.rotation.y = THREE.MathUtils.damp(rig.rotation.y, creatorYawRef.current, 11, delta);
            const cockpitWheel = isSeatedF1 ? rig.getObjectByName('creator_cockpit_wheel') : null;
            const steerFeel = Math.sin(timeSec * 1.15) * 0.07;
            if (isSeatedF1 && cockpitWheel) {
              cockpitWheel.rotation.z = THREE.MathUtils.damp(
                cockpitWheel.rotation.z,
                -steerFeel * 0.9,
                9,
                delta
              );
            }
            if (innerPilot.userData?.isGlbPilot) {
              animateGlbPilotRig(innerPilot, timeSec, {
                dt: delta,
                state: isSeatedF1 ? 'sit' : 'idle',
                controlArms: !isSeatedF1,
              });
              if (isSeatedF1 && cockpitWheel) {
                const armL = innerPilot.getObjectByName('armL');
                const armR = innerPilot.getObjectByName('armR');
                solveDriverHandsToWheel({
                  solveRoot: rig,
                  wheel: cockpitWheel,
                  armL,
                  armR,
                  adjustSeat: false,
                  preserveCurrentIfMissing: true,
                });
                if (innerPilot.userData?.hasSkeleton) {
                  syncGlbPilotBoneBindings(innerPilot);
                }
              }
              const headGroup = innerPilot.getObjectByName('headGroup');
              if (headGroup?.userData?.eyelidL) {
                animateHumanExpression(headGroup, timeSec, 0.3, false);
              }
            } else {
              const headGroup = innerPilot.getObjectByName('headGroup');
              const armL = innerPilot.getObjectByName('armL');
              const armR = innerPilot.getObjectByName('armR');
              const torso = innerPilot.getObjectByName('torso');
              const breathe = Math.sin(timeSec * 2.05);
              const sway = Math.sin(timeSec * 0.92);
              if (headGroup) {
                const targetY = isSeatedF1
                  ? Math.sin(timeSec * 0.72) * 0.1 + steerFeel * 0.35
                  : Math.sin(timeSec * 0.78) * 0.11 + Math.sin(timeSec * 0.32) * 0.04;
                const targetX = (isSeatedF1 ? 0.36 : 0.02) + Math.sin(timeSec * 0.54) * 0.035;
                const targetZ = isSeatedF1 ? -steerFeel * 0.22 : Math.sin(timeSec * 0.65) * 0.028;
                headGroup.rotation.y = THREE.MathUtils.damp(headGroup.rotation.y, targetY, 8, delta);
                headGroup.rotation.x = THREE.MathUtils.damp(headGroup.rotation.x, targetX, 8, delta);
                headGroup.rotation.z = THREE.MathUtils.damp(headGroup.rotation.z, targetZ, 8, delta);
                animateHumanExpression(headGroup, timeSec, 0.3, false);
              }
              if (torso && !isSeatedF1) {
                torso.rotation.z = THREE.MathUtils.damp(torso.rotation.z, -sway * 0.024, 7, delta);
                torso.rotation.x = THREE.MathUtils.damp(torso.rotation.x, breathe * 0.018, 7, delta);
              }
              if (armL && armR) {
                if (isSeatedF1) {
                  solveDriverHandsToWheel({
                    solveRoot: rig,
                    wheel: cockpitWheel,
                    armL,
                    armR,
                    adjustSeat: false,
                    preserveCurrentIfMissing: true,
                  });
                } else {
                  const armSwing = Math.sin(timeSec * 1.25) * 0.045;
                  armL.rotation.x = THREE.MathUtils.damp(armL.rotation.x, -0.04 + armSwing, 8, delta);
                  armR.rotation.x = THREE.MathUtils.damp(armR.rotation.x, -0.02 - armSwing * 0.85, 8, delta);
                  armL.rotation.y = THREE.MathUtils.damp(armL.rotation.y, 0, 8, delta);
                  armR.rotation.y = THREE.MathUtils.damp(armR.rotation.y, 0, 8, delta);
                  armL.rotation.z = THREE.MathUtils.damp(armL.rotation.z, 0.07 + breathe * 0.02, 8, delta);
                  armR.rotation.z = THREE.MathUtils.damp(armR.rotation.z, -0.07 - breathe * 0.02, 8, delta);
                }
              }
            }
          }

          const isDesktop =
            window.innerWidth >= 1024 ||
            (window.innerWidth >= 600 && window.innerHeight <= 540);
          const panelOpen = !creatorPanelCollapsedRef.current;
          const preset = creatorZoomPresetRef.current;
          const baseDist = isSeatedF1
            ? preset === 'face'
              ? 1.18
              : preset === 'torso'
              ? 2.15
              : 3.35
            : preset === 'face'
            ? 1.22
            : preset === 'torso'
            ? 2.35
            : 4.05;
          const baseTargetY = isSeatedF1
            ? preset === 'face'
              ? 1.06
              : preset === 'torso'
              ? 0.80
              : 0.72
            : preset === 'face'
            ? 1.81
            : preset === 'torso'
            ? 1.24
            : 1.13;
          const dist = baseDist / Math.max(0.55, Math.min(1.75, creatorZoomScaleRef.current));
          const pitch = THREE.MathUtils.clamp(creatorPitchRef.current, -0.22, 0.45);

          const targetOffsetX = isDesktop && panelOpen ? (preset === 'face' ? -0.26 : -0.58) : 0;
          const mobileLookShiftY = !isDesktop && panelOpen ? (preset === 'face' ? -0.18 : -0.58) : 0;
          const targetY = baseTargetY + mobileLookShiftY;

          const camY = baseTargetY + 0.1 + Math.sin(pitch) * dist * 0.72;
          const camZ = Math.cos(pitch) * dist;
          const camX = targetOffsetX * 0.85;

          _studioCamTargetPos.set(camX, camY, camZ);
          const creatorLerpAlpha = 1 - Math.exp(-10 * delta);
          camera.position.lerp(_studioCamTargetPos, creatorLerpAlpha);
          _studioLookTarget.set(
            THREE.MathUtils.damp(_studioLookTarget.x, targetOffsetX, 10, delta),
            THREE.MathUtils.damp(_studioLookTarget.y, targetY, 10, delta),
            THREE.MathUtils.damp(_studioLookTarget.z, 0, 10, delta)
          );
          camera.lookAt(_studioLookTarget);
        } else if (gameState === 'my_career_hub' && showroomGroupRef.current) {
          const hubPivot =
            showroomGroupRef.current.getObjectByName('hub_turntable_pivot') ||
            showroomGroupRef.current;
          hubPivot.rotation.y += delta * 0.24;

          const pilotRig = hubPivot.getObjectByName('career_hub_pilot');
          if (pilotRig) {
            const isGlb = Boolean(pilotRig.userData?.isGlbPilot);
            if (isGlb) {
              animateGlbPilotRig(pilotRig, timeSec, { dt: delta, state: 'idle' });
            }
            const h = pilotRig.getObjectByName('headGroup');
            const armL = pilotRig.getObjectByName('armL');
            const armR = pilotRig.getObjectByName('armR');
            if (h) {
              if (!isGlb) {
                h.rotation.y = THREE.MathUtils.damp(h.rotation.y, Math.sin(timeSec * 0.72) * 0.12, 8, delta);
                h.rotation.x = THREE.MathUtils.damp(h.rotation.x, Math.sin(timeSec * 0.5) * 0.035, 8, delta);
                h.rotation.z = THREE.MathUtils.damp(h.rotation.z, Math.sin(timeSec * 0.62) * 0.028, 8, delta);
              }
              animateHumanExpression(h, timeSec, 0.1, false);
            }
            if (!isGlb && armL && armR) {
              const breathe = Math.sin(timeSec * 2.0) * 0.022;
              armL.rotation.z = THREE.MathUtils.damp(armL.rotation.z, 0.07 + breathe, 8, delta);
              armR.rotation.z = THREE.MathUtils.damp(armR.rotation.z, -0.07 - breathe, 8, delta);
            }
          }
          const engRig = hubPivot.getObjectByName('career_hub_engineer');
          if (engRig) {
            const isGlb = Boolean(engRig.userData?.isGlbPilot);
            if (isGlb) {
              animateGlbPilotRig(engRig, timeSec, {
                dt: delta,
                state: 'talk',
                controlArms: false,
              });
            }
            const h = engRig.getObjectByName('headGroup');
            const armR = engRig.getObjectByName('armR');
            if (h) {
              if (!isGlb) {
                h.rotation.x = THREE.MathUtils.damp(h.rotation.x, -0.14 + Math.sin(timeSec * 1.1) * 0.06, 8, delta);
                h.rotation.y = THREE.MathUtils.damp(h.rotation.y, Math.sin(timeSec * 0.85) * 0.14, 8, delta);
              }
              animateHumanExpression(h, timeSec, 1.3, true);
            }
            if (armR) {
              armR.rotation.x = THREE.MathUtils.damp(armR.rotation.x, -0.42 + Math.sin(timeSec * 1.4) * 0.04, 8, delta);
            }
          }
          const prinRig = hubPivot.getObjectByName('career_hub_principal');
          if (prinRig) {
            const isGlb = Boolean(prinRig.userData?.isGlbPilot);
            if (isGlb) {
              animateGlbPilotRig(prinRig, timeSec, { dt: delta, state: 'idle' });
            }
            const h = prinRig.getObjectByName('headGroup');
            const armL = prinRig.getObjectByName('armL');
            if (h) {
              if (!isGlb) {
                h.rotation.y = THREE.MathUtils.damp(h.rotation.y, Math.sin(timeSec * 0.65 + 1.2) * 0.12, 8, delta);
              }
              animateHumanExpression(h, timeSec, 2.4, false);
            }
            if (armL && !isGlb) {
              armL.rotation.z = THREE.MathUtils.damp(armL.rotation.z, 0.08 + Math.sin(timeSec * 1.2) * 0.03, 8, delta);
            }
          }
        } else if (gameState === 'my_career_intro' && showroomGroupRef.current) {
          careerIntroTimerRef.current -= delta;
          const hubPivot =
            showroomGroupRef.current.getObjectByName('hub_turntable_pivot') ||
            showroomGroupRef.current;
          hubPivot.rotation.y += delta * 0.36;
          const pilotRig = hubPivot.getObjectByName('career_hub_pilot');
          if (pilotRig?.userData?.isGlbPilot) {
            animateGlbPilotRig(pilotRig, timeSec, { dt: delta, state: 'wave' });
          }
          const engRig = hubPivot.getObjectByName('career_hub_engineer');
          if (engRig) {
            if (engRig.userData?.isGlbPilot) {
              animateGlbPilotRig(engRig, timeSec, {
                dt: delta,
                state: 'talk',
                controlArms: false,
              });
            }
            const armR = engRig.getObjectByName('armR');
            if (armR) armR.rotation.x = -0.45 + Math.sin(timeSec * 2.0) * 0.05;
          }
          const prinRig = hubPivot.getObjectByName('career_hub_principal');
          if (prinRig?.userData?.isGlbPilot) {
            animateGlbPilotRig(prinRig, timeSec, { dt: delta, state: 'idle' });
          }
          if (careerIntroTimerRef.current <= 0) {
            setGameState('my_career_hub');
          }
        } else if (gameState === 'intro' && physicsEngineRef.current && trackDataRef.current) {
          const physics = physicsEngineRef.current;
          const track = trackDataRef.current;
          physics.updateCarLODs(camera.position, activeProfileRef.current?.lodDistanceScale ?? 1);
          track.skyDome.update(timeSec, camera.position);
          track.updateTrackAtmosphere(timeSec, 0.7, camera);
          if (physics.cars[0]) {
            track.updateRacingLine(
              physics.cars[0].speed,
              physics.cars[0].currentSplineT,
              timeSec,
              settingsRef.current.racingLineMode === 'corners'
            );
          }
          if (activeProfileRef.current) {
            updateSunShadowTransform(
              physics.carMeshComponents[0].root.position,
              track,
              activeProfileRef.current
            );
          }
          if (carHeadlightRef.current && carHeadlightRef.current.intensity > 0.01 && physics.carMeshComponents[0]) {
            const pRoot = physics.carMeshComponents[0].root;
            _headlightPosScratch.set(0, 0, 1).applyQuaternion(pRoot.quaternion).normalize();
            carHeadlightRef.current.position
              .copy(pRoot.position)
              .addScaledVector(_headlightPosScratch, 1.65);
            carHeadlightRef.current.position.y += 0.85;
            _headlightTargetScratch
              .copy(pRoot.position)
              .addScaledVector(_headlightPosScratch, 46);
            _headlightTargetScratch.y -= 0.35;
            carHeadlightRef.current.target.position.copy(_headlightTargetScratch);
            carHeadlightRef.current.target.updateMatrixWorld();
          }

          preRaceStageElapsedRef.current += delta;
          if (!preRaceAutoPausedRef.current) {
            preRaceTotalElapsedRef.current += delta;
            const totalDur = 18.0;
            const t = preRaceTotalElapsedRef.current;
            setPreRaceProgressPct(Math.min(100, (t / totalDur) * 100));

            let targetPhase: PreRaceStagePhase = 'weather_track';
            let stageProg = 0;
            if (t < 6.0) {
              targetPhase = 'weather_track';
              stageProg = t / 6.0;
            } else if (t < 10.6) {
              targetPhase = 'paddock_prep';
              stageProg = (t - 6.0) / 4.6;
              if (preRaceNarratedStageRef.current < 1) {
                preRaceNarratedStageRef.current = 1;
                if (gameModeRef.current !== 'story') {
                  raceNarrator.speak(
                    'formation_lap',
                    'Equipes e mecânicos ajustam asas, pneus e telemetria no grid enquanto os pilotos se concentram.',
                    { priority: 'high', cooldownMs: 1800, durationMs: 4800 }
                  );
                }
              }
            } else if (t < 15.2) {
              targetPhase = 'cockpit_grid';
              stageProg = (t - 10.6) / 4.6;
              if (preRaceNarratedStageRef.current < 2) {
                preRaceNarratedStageRef.current = 2;
                if (gameModeRef.current !== 'story') {
                  raceNarrator.speak(
                    'grid_intro',
                    'Pilotos entram nos cockpits e os carros alinham nas posições oficiais de largada!',
                    { priority: 'high', cooldownMs: 1800, durationMs: 4500 }
                  );
                }
              }
            } else {
              targetPhase = 'strategy_ready';
              stageProg = Math.min(1, (t - 15.2) / 2.8);
            }

            if (targetPhase !== preRaceStagePhaseRef.current) {
              setPreRaceStagePhase(targetPhase);
              preRaceStageElapsedRef.current = 0;
            }

            preRaceStageRef.current?.update(
              timeSec,
              delta,
              targetPhase,
              stageProg,
              camera,
              physics,
              track
            );

            if (t >= totalDur) {
              startRaceCountdown(selectedTrackId);
            }
          } else {
            const manualStage = preRaceStagePhaseRef.current;
            const manualProg =
              manualStage === 'cockpit_grid'
                ? Math.min(1, preRaceStageElapsedRef.current / 3.8)
                : manualStage === 'weather_track'
                ? Math.min(1, preRaceStageElapsedRef.current / 6.0)
                : Math.min(1, preRaceStageElapsedRef.current / 4.8);
            preRaceStageRef.current?.update(
              timeSec,
              delta,
              manualStage,
              manualProg,
              camera,
              physics,
              track
            );
          }

          soundManager.updateEngineSound(0.02, 1, inputRef.current.forward);
        } else if (gameState === 'countdown') {
          countdownElapsedRef.current += delta;
          const elapsed = countdownElapsedRef.current;
          soundManager.updateEngineSound(0.02, 1, false);

          const nextLightStep = countdownLightStepRef.current + 1;
          if (nextLightStep <= 5 && elapsed >= nextLightStep * 1.0) {
            countdownLightStepRef.current = nextLightStep;
            setCountdownLightsLit(nextLightStep);
            setCountdownNum(nextLightStep);
            trackDataRef.current?.setStartLights(nextLightStep, false);
            soundManager.playStartLightBeep(nextLightStep);
          }

          const lightsOutAt = 5.0 + countdownHoldDurationRef.current;
          if (countdownLightStepRef.current >= 5 && countdownLightStepRef.current < 6 && elapsed >= lightsOutAt) {
            countdownLightStepRef.current = 6;
            setCountdownLightsLit(0);
            setCountdownNum('VAI!');
            lightsOutBannerTimerRef.current = 1.15;
            trackDataRef.current?.setStartLights(0, false);
            trackDataRef.current?.setStartMarshalMode('go');
            soundManager.playStartLightsOut();
            soundManager.playCrowdCheer();
            raceNarrator.setImportantSceneActive(false);
            raceNarrator.setImportantAudioHold(750);
            if (gameModeRef.current === 'story') {
              const storyChap = STORY_CHAPTERS[activeStoryChapterIndexRef.current];
              if (storyChap) {
                raceNarrator.speakStoryMoment(storyChap.id, 'largada', {
                  yearLabel: storyChap.year,
                });
              } else {
                raceNarrator.speak('start_lights', undefined, { priority: 'high', cooldownMs: 2500 });
              }
            } else {
              raceNarrator.speak('start_lights', undefined, { priority: 'high', cooldownMs: 2500 });
            }
            setGameState('racing');
          }

          if (trackDataRef.current) {
            trackDataRef.current.skyDome.update(timeSec, camera.position);
            trackDataRef.current.updateTrackAtmosphere(timeSec, 0.45, camera);
            if (physicsEngineRef.current?.cars[0]) {
              trackDataRef.current.updateRacingLine(
                physicsEngineRef.current.cars[0].speed,
                physicsEngineRef.current.cars[0].currentSplineT,
                timeSec,
                settingsRef.current.racingLineMode === 'corners'
              );
            }
            const progress = THREE.MathUtils.clamp(1 - elapsed / 6.0, 0, 1);
            const startPt = trackDataRef.current.samplePoints[0];
            const startTan = trackDataRef.current.sampleTangents[0];
            camera.position.copy(startPt).addScaledVector(startTan, -24 - progress * 20);
            camera.position.y = startPt.y + 4.8 + progress * 3.8;
            _camLookAt.copy(startPt).addScaledVector(startTan, -3);
            _camLookAt.y += 3.8;
            camera.lookAt(_camLookAt);
            if (activeProfileRef.current) {
              updateSunShadowTransform(startPt, trackDataRef.current, activeProfileRef.current);
            }
            if (carHeadlightRef.current && carHeadlightRef.current.intensity > 0.01 && physicsEngineRef.current?.carMeshComponents[0]) {
              const pRoot = physicsEngineRef.current.carMeshComponents[0].root;
              _headlightPosScratch.set(0, 0, 1).applyQuaternion(pRoot.quaternion).normalize();
              carHeadlightRef.current.position
                .copy(pRoot.position)
                .addScaledVector(_headlightPosScratch, 1.65);
              carHeadlightRef.current.position.y += 0.85;
              _headlightTargetScratch
                .copy(pRoot.position)
                .addScaledVector(_headlightPosScratch, 46);
              _headlightTargetScratch.y -= 0.35;
              carHeadlightRef.current.target.position.copy(_headlightTargetScratch);
              carHeadlightRef.current.target.updateMatrixWorld();
            }
          }
        } else if (
          gameState === 'pit_test' &&
          pitTestStageRef.current &&
          pitTestStageRef.current.getPhase() !== 'free_test' &&
          physicsEngineRef.current &&
          trackDataRef.current
        ) {
          const physics = physicsEngineRef.current;
          const track = trackDataRef.current;
          const stage = pitTestStageRef.current;
          const prevPhase = stage.getPhase();
          const res = stage.update(timeSec, delta, camera, physics);

          if (res.phase !== prevPhase) {
            setPitTestPhase(res.phase);
            if (res.phase === 'pit_exit') {
              soundManager.playPitStopRelease();
              raceNarrator.speak(
                'pit_stop',
                `Saída dos boxes liberada! Limitador a ${RACE_START_CONFIG.pitSpeedLimitKmh} km/h no pit lane.`,
                { priority: 'high', cooldownMs: 1200, durationMs: 3600 }
              );
            }
          }
          if (res.exitedJustNow) {
            pitTestTimeLeftRef.current = RACE_START_CONFIG.testDurationSec;
            setPitTestTimeLeft(RACE_START_CONFIG.testDurationSec);
            raceNarrator.speak(
              'formation_lap',
              `Pista liberada! Você tem ${RACE_START_CONFIG.testDurationSec} segundos de tempo de teste antes de ir para o grid.`,
              { priority: 'high', cooldownMs: 1200, durationMs: 4200 }
            );
          }

          particleSystemRef.current?.update(
            delta,
            physics.carMeshComponents[0]?.root.position || camera.position,
            camera
          );
          track.skyDome.update(timeSec, camera.position);
          track.updateTrackAtmosphere(timeSec, 0.2, camera);
          if (physics.cars[0]) {
            track.updateRacingLine(
              physics.cars[0].speed,
              physics.cars[0].currentSplineT,
              timeSec,
              settingsRef.current.racingLineMode === 'corners'
            );
          }
          if (activeProfileRef.current && physics.carMeshComponents[0]) {
            updateSunShadowTransform(
              physics.carMeshComponents[0].root.position,
              track,
              activeProfileRef.current
            );
          }
          if (carHeadlightRef.current && carHeadlightRef.current.intensity > 0.01 && physics.carMeshComponents[0]) {
            const pRoot = physics.carMeshComponents[0].root;
            _headlightPosScratch.set(0, 0, 1).applyQuaternion(pRoot.quaternion).normalize();
            carHeadlightRef.current.position
              .copy(pRoot.position)
              .addScaledVector(_headlightPosScratch, 1.65);
            carHeadlightRef.current.position.y += 0.85;
            _headlightTargetScratch
              .copy(pRoot.position)
              .addScaledVector(_headlightPosScratch, 46);
            _headlightTargetScratch.y -= 0.35;
            carHeadlightRef.current.target.position.copy(_headlightTargetScratch);
            carHeadlightRef.current.target.updateMatrixWorld();
          }
          soundManager.updateEngineSound(
            res.phase === 'pit_exit' ? 0.42 : 0.08,
            physics.cars[0]?.gear || 1,
            res.phase === 'pit_exit'
          );

          if (physics.cars[0] && now - lastHudSyncRef.current >= 75) {
            lastHudSyncRef.current = now;
            setHudPlayerCar({ ...physics.cars[0] });
            if (now - lastHudAllCarsSyncRef.current >= 160) {
              lastHudAllCarsSyncRef.current = now;
              setHudAllCars([...physics.cars]);
            }
          }
        } else if (
          (gameState === 'racing' ||
            (gameState === 'pit_test' &&
              (!pitTestStageRef.current || pitTestStageRef.current.getPhase() === 'free_test'))) &&
          physicsEngineRef.current
        ) {
          const isPitFreeTest = gameState === 'pit_test';
          if (isPitFreeTest && !pitGridFadingRef.current) {
            const nextLeft = Math.max(0, pitTestTimeLeftRef.current - delta);
            const prevSec = Math.ceil(pitTestTimeLeftRef.current);
            const nextSec = Math.ceil(nextLeft);
            pitTestTimeLeftRef.current = nextLeft;
            if (nextSec !== prevSec) {
              setPitTestTimeLeft(nextSec);
            }
            if (nextLeft <= 0) {
              finishPitTestToGrid();
            }
          }
          if (!isPitFreeTest && lightsOutBannerTimerRef.current > 0) {
            lightsOutBannerTimerRef.current -= delta;
            if (lightsOutBannerTimerRef.current <= 0) {
              lightsOutBannerTimerRef.current = 0;
              setCountdownNum(null);
            }
          }
          const physics = physicsEngineRef.current;
          const tPhys0 = performance.now();
          physics.update(delta, inputRef.current);
          camera.getWorldDirection(_camViewDirScratch);
          physics.updateCarLODs(
            camera.position,
            activeProfileRef.current?.lodDistanceScale ?? 1,
            _camViewDirScratch
          );
          framePhysicsMs = performance.now() - tPhys0;

          // Weather commentary early on rain / fog tracks
          const activeWeather =
            physics.weatherOverride || trackDataRef.current?.theme.weather || 'clear';
          if (
            !isPitFreeTest &&
            gameMode !== 'story' &&
            !weatherSpokenRef.current &&
            (activeWeather === 'rain' || activeWeather === 'fog') &&
            (physics.cars[0]?.totalTime || 0) > 6.5
          ) {
            weatherSpokenRef.current = true;
            raceNarrator.speak(
              'weather',
              activeWeather === 'rain'
                ? 'Pista molhada e spray intenso levantado pelos carros! Atenção redobrada nas freadas.'
                : 'Neblina densa reduz a visibilidade nas curvas de alta!'
            );
          }

          const hasGearPenalty = Boolean(
            activeChallenge?.gearPenalty ||
              (gameMode === 'story' && STORY_CHAPTERS[activeStoryChapterIndex]?.gearPenalty)
          );
          if (
            !isPitFreeTest &&
            hasGearPenalty &&
            !gearPenaltyRadioSpokenRef.current &&
            (physics.cars[0]?.totalTime || 0) > 2.8 &&
            (!raceNarrator.isChannelBusy() || (physics.cars[0]?.totalTime || 0) > 5.5)
          ) {
            gearPenaltyRadioSpokenRef.current = true;
            raceNarrator.speak(
              'team_radio',
              'Atenção no câmbio! A caixa travou apenas na 6ª marcha! Mantenha o embalo nas curvas e controle a retomada até a bandeirada.',
              {
                role: 'radio',
                speaker: 'RÁDIO DA EQUIPE · CÂMBIO',
                priority: 'high',
                cooldownMs: 1000,
                durationMs: 5200,
              }
            );
          }

          // Story Mode Mid-Race Team Radio Call on Lap 2 (waits for channel silence to avoid overlap)
          if (
            !isPitFreeTest &&
            gameMode === 'story' &&
            !storyRadioSpokenRef.current &&
            physics.cars[0]?.currentLap >= 2 &&
            !raceNarrator.isChannelBusy()
          ) {
            const storyChap = STORY_CHAPTERS[activeStoryChapterIndex];
            const radioLine = storyChap?.historicalRadioLines?.[0];
            if (radioLine) {
              storyRadioSpokenRef.current = true;
              raceNarrator.speak('team_radio', radioLine, {
                role: 'radio',
                speaker: 'RÁDIO DA EQUIPE · BOX',
                priority: 'high',
                cooldownMs: 1000,
              });
            }
          }

          itemSystemRef.current?.update(delta);
          const playerPos = physics.carMeshComponents[0].root.position;
          const tPart0 = performance.now();
          if (!PERF_FLAGS.noParticles) {
            particleSystemRef.current?.update(delta, playerPos, camera);
          }
          frameParticlesMs = performance.now() - tPart0;

          if (gameMode !== 'story' && now - lastEngineerUpdateRef.current >= 250 && physics.cars[0]) {
            lastEngineerUpdateRef.current = now;
            const sessionType =
              gameModeRef.current === 'my_career' ? activeCareerSessionRef.current : 'race';
            raceEngineer.updateTelemetry({
              playerCar: physics.cars[0],
              allCars: physics.cars,
              raceFlag: physics.raceFlag,
              weather: activeWeather,
              totalLaps: physics.raceLaps,
              sessionType,
              trackLength: physics.track.trackLength,
              nowMs: now,
            });
          }

          const celebrationLevel = physics.crowdCelebrationTimer > 0 ? 1.0 : 0.15;
          if (trackDataRef.current) {
            const tAtmo0 = performance.now();
            trackDataRef.current.skyDome.update(timeSec, camera.position);
            trackDataRef.current.updateTrackAtmosphere(timeSec, celebrationLevel, camera);
            if (physics.cars[0]) {
              trackDataRef.current.updateRacingLine(
                physics.cars[0].speed,
                physics.cars[0].currentSplineT,
                timeSec,
                settingsRef.current.racingLineMode === 'corners'
              );
            }
            frameAtmosphereMs = performance.now() - tAtmo0;
          }

          const playerMesh = physics.carMeshComponents[0].root;
          _camForward.set(0, 0, 1).applyQuaternion(playerMesh.quaternion).normalize();
          _camUp.set(0, 1, 0).applyQuaternion(playerMesh.quaternion).normalize();
          _camRight.set(1, 0, 0).applyQuaternion(playerMesh.quaternion).normalize();
          const playerCar = physics.cars[0];
          const playerSpeed = playerCar.speed;
          const speedRatio = Math.min(1.12, Math.abs(playerSpeed) / Math.max(1, playerCar.maxSpeed));

          // Smoothed longitudinal G-feel (supports 60Hz–240Hz PC monitors accurately)
          const dtSafe = Math.max(0.003, delta);
          const rawLongAccel = (playerSpeed - camPrevSpeedRef.current) / dtSafe;
          camPrevSpeedRef.current = playerSpeed;
          const accelSignal = THREE.MathUtils.clamp(rawLongAccel / 12, -1.35, 1.0);
          const brakeSignal = playerCar.isBraking
            ? -Math.max(0.28, playerCar.brakeIntensity || 0.7)
            : 0;
          const targetLongG = THREE.MathUtils.clamp(
            accelSignal * 0.72 + brakeSignal * 0.62 - (playerCar.suspensionPitch || 0) * 1.35,
            -1.25,
            1.0
          );
          camLongGSmoothedRef.current = THREE.MathUtils.damp(
            camLongGSmoothedRef.current,
            targetLongG,
            7.5,
            delta
          );
          const longG = camLongGSmoothedRef.current;

          // Dynamic FOV + longitudinal G kick + Overtake zoom accent calibrated for lower world speed
          const isOvertakeZoom =
            physics.overtakeZoomTimer > 0 &&
            (settings.cameraMode === 'chase' || settings.cameraMode === 'low_chase');
          const baseFov =
            settings.cameraMode === 'cockpit'
              ? 78
              : settings.cameraMode === 'tcam'
              ? 76
              : settings.cameraMode === 'low_chase'
              ? 70
              : 66;
          const targetFov =
            baseFov +
            Math.min(20, (Math.abs(playerSpeed) / 52) * 18) +
            longG * 2.4 -
            (isOvertakeZoom ? 10 : 0);
          const nextFov = THREE.MathUtils.damp(camera.fov, targetFov, 7.5, delta);
          if (Math.abs(nextFov - camera.fov) > 0.015) {
            camera.fov = nextFov;
            camera.updateProjectionMatrix();
          }

          // Track lateral sampling for zebra curb detection & overtake framing (zero allocation)
          let carLatTrack = 0;
          let isOnCurb = false;
          let isOffRoad = false;
          if (trackDataRef.current) {
            sampleTrackFrameInto(
              trackDataRef.current,
              playerCar.currentSplineT,
              _camTrackPt,
              _camTrackTan,
              _camTrackRight,
              _camTrackNorm
            );
            carLatTrack = _camTargetPos.copy(playerMesh.position).sub(_camTrackPt).dot(_camTrackRight);
            const halfW = trackDataRef.current.roadWidth * 0.5;
            const curbW = trackDataRef.current.curbWidth ?? 1.7;
            const inPitLane = playerCar.pitPhase !== 'none';
            const absLat = Math.abs(carLatTrack);
            isOnCurb = !inPitLane && absLat > halfW - 0.32 && absLat <= halfW + curbW + 0.15;
            isOffRoad = !inPitLane && absLat > halfW + curbW + 0.15;
          }

          const targetCurbAmp = isOnCurb
            ? Math.min(1, speedRatio * 1.15) * (Math.abs(playerSpeed) > 8 ? 1 : 0)
            : isOffRoad
            ? Math.min(1, speedRatio) * 0.45
            : 0;
          camCurbShakeRef.current = THREE.MathUtils.damp(
            camCurbShakeRef.current,
            targetCurbAmp,
            18,
            delta
          );
          const curbShake = camCurbShakeRef.current;

          const slipVib =
            ((playerCar.steeringSlipInfo?.understeer || 0) +
              (playerCar.steeringSlipInfo?.oversteer || 0)) *
            0.018;
          const brakeVib =
            (playerCar.wheelLockup > 0.2 ? playerCar.wheelLockup * 0.022 : 0) +
            (playerCar.absActive ? 0.008 : 0);
          const pitPulse =
            playerCar.pitPhase === 'servicing'
              ? Math.pow(Math.max(0, Math.sin(timeSec * 10.5)), 2) * 0.65 +
                Math.pow(Math.max(0, Math.cos(timeSec * 16.5)), 2) * 0.35
              : 0;
          const pitShakeAmp =
            playerCar.pitPhase === 'servicing'
              ? 0.012 + pitPulse * 0.018
              : playerCar.pitPhase === 'jacking'
              ? 0.006
              : 0;
          const pitVibX = Math.sin(timeSec * 57) * pitShakeAmp;
          const pitVibY = Math.cos(timeSec * 71) * pitShakeAmp * 0.85;
          const pitRoll = playerCar.pitPhase === 'servicing' ? Math.sin(timeSec * 39) * 0.004 : 0;

          // Speed aero/engine micro-vibration + braking lockup/ABS shudder + serrated zebra curb rumble
          const speedVibAmp = Math.pow(speedRatio, 1.35) * 0.012 + slipVib + brakeVib;
          const speedVibX =
            (Math.sin(timeSec * 48) * 0.68 + Math.sin(timeSec * 79) * 0.32) * speedVibAmp;
          const speedVibY =
            (Math.cos(timeSec * 61) * 0.7 + Math.sin(timeSec * 97) * 0.3) * speedVibAmp * 0.85;
          const curbVibX = Math.sin(timeSec * 68) * curbShake * 0.016;
          const curbVibY =
            (Math.sin(timeSec * 84) * 0.68 + Math.sin(timeSec * 138) * 0.32) * curbShake * 0.025;
          const vibX = speedVibX + curbVibX + pitVibX;
          const vibY = speedVibY + curbVibY + pitVibY;

          // Subtle lateral roll in fast corners + curb micro-tilt
          const highSpeedCornerFactor = THREE.MathUtils.smoothstep(speedRatio, 0.35, 0.95);
          const rawCornerRoll =
            -playerCar.suspensionRoll * 0.62 -
            playerCar.steerAngle * (0.022 + highSpeedCornerFactor * 0.052) +
            pitRoll;
          camLatRollSmoothedRef.current = THREE.MathUtils.damp(
            camLatRollSmoothedRef.current,
            rawCornerRoll,
            8.5,
            delta
          );
          const curbTilt = Math.sin(timeSec * 74) * curbShake * 0.005;
          const lateralRoll =
            THREE.MathUtils.clamp(camLatRollSmoothedRef.current, -0.095, 0.095) + curbTilt;

          const playerHeadGroup = physics.carMeshComponents[0]?.headGroup;
          if (playerHeadGroup) {
            playerHeadGroup.visible =
              settings.cameraMode !== 'cockpit' || playerCar.pitPhase !== 'none';
          }

          if (settings.cameraMode === 'cockpit') {
            const cockpitLongOffset = -longG * 0.055;
            _camTargetPos
              .copy(playerMesh.position)
              .addScaledVector(_camForward, 0.21 + cockpitLongOffset)
              .addScaledVector(_camUp, 0.81 + vibY * 0.72)
              .addScaledVector(_camRight, vibX * 0.62);
            camera.position.copy(_camTargetPos);
            _camLookAt
              .copy(_camTargetPos)
              .addScaledVector(_camForward, 20)
              .addScaledVector(_camUp, -1.70 + longG * 0.16)
              .addScaledVector(_camRight, playerCar.steerAngle * 1.45);
            camera.lookAt(_camLookAt);
            camera.rotateZ(lateralRoll * 0.88);
          } else if (settings.cameraMode === 'tcam') {
            const tcamLongOffset = -longG * 0.14;
            _camTargetPos
              .copy(playerMesh.position)
              .addScaledVector(_camForward, -0.3 + tcamLongOffset)
              .addScaledVector(_camUp, 1.38 + vibY * 0.58)
              .addScaledVector(_camRight, vibX * 0.42 + pitVibX * 0.3);
            camera.position.copy(_camTargetPos);
            _camLookAt
              .copy(_camTargetPos)
              .addScaledVector(_camForward, 26)
              .addScaledVector(_camUp, -1.2 + longG * 0.14)
              .addScaledVector(_camRight, playerCar.steerAngle * 0.65);
            camera.lookAt(_camLookAt);
            camera.rotateZ(lateralRoll * 0.68);
          } else if (settings.cameraMode === 'far') {
            _camTargetPos
              .copy(playerMesh.position)
              .addScaledVector(_camForward, -16 - longG * 0.45)
              .addScaledVector(_camRight, pitVibX * 0.6 + curbVibX * 0.4);
            _camTargetPos.y = Math.max(
              _camTargetPos.y + 8.5 + pitVibY * 0.6 + curbVibY * 0.4,
              playerMesh.position.y + 0.55
            );
            camera.position.lerp(_camTargetPos, 1 - Math.exp(-8.5 * delta));
            _camLookAt.copy(playerMesh.position);
            _camLookAt.y += 1.4;
            camera.lookAt(_camLookAt);
            camera.rotateZ(lateralRoll * 0.25 + pitRoll * 0.5);
          } else if (isOvertakeZoom) {
            const sideSign = carLatTrack > 0 ? -1 : 1;
            _camTargetPos
              .copy(playerMesh.position)
              .addScaledVector(_camForward, -3.8 - longG * 0.45)
              .addScaledVector(_camRight, sideSign * 3.4 + vibX * 0.5);
            _camTargetPos.y = Math.max(_camTargetPos.y + 1.65 + vibY * 0.5, playerMesh.position.y + 0.55);
            camera.position.lerp(_camTargetPos, 1 - Math.exp(-12 * delta));
            _camLookAt.copy(playerMesh.position).addScaledVector(_camForward, 2.2);
            _camLookAt.y += 0.75;
            camera.lookAt(_camLookAt);
            camera.rotateZ(lateralRoll * 0.4);
          } else if (settings.cameraMode === 'low_chase') {
            const longOffset = longG > 0 ? -longG * 0.65 : -longG * 0.85;
            const distBack = -5.4 - Math.min(2.2, Math.abs(playerSpeed) * 0.035) + longOffset;
            _camTargetPos
              .copy(playerMesh.position)
              .addScaledVector(_camForward, distBack)
              .addScaledVector(_camRight, vibX);
            _camTargetPos.y = Math.max(_camTargetPos.y + 1.35 + vibY, playerMesh.position.y + 0.55);
            camera.position.lerp(_camTargetPos, 1 - Math.exp(-14 * delta));
            _camLookAt
              .copy(playerMesh.position)
              .addScaledVector(_camForward, 6.5)
              .addScaledVector(_camRight, -playerCar.suspensionRoll * 1.4);
            _camLookAt.y += 0.78 - longG * 0.04;
            camera.lookAt(_camLookAt);
            camera.rotateZ(lateralRoll * 0.62);
          } else {
            const longOffset = longG > 0 ? -longG * 0.85 : -longG * 1.05;
            const distBack = -8.2 - Math.min(3.5, Math.abs(playerSpeed) * 0.056) + longOffset;
            const heightUp = 3.1 + Math.min(1.2, Math.abs(playerSpeed) * 0.02) - longG * 0.06;
            _camTargetPos
              .copy(playerMesh.position)
              .addScaledVector(_camForward, distBack)
              .addScaledVector(_camRight, vibX * 1.35);
            _camTargetPos.y = Math.max(
              _camTargetPos.y + heightUp + vibY * 1.2,
              playerMesh.position.y + 0.55
            );

            camera.position.lerp(_camTargetPos, 1 - Math.exp(-10 * delta));
            _camLookAt
              .copy(playerMesh.position)
              .addScaledVector(_camForward, 4.2)
              .addScaledVector(_camRight, -playerCar.suspensionRoll * 2.2);
            _camLookAt.y += 1.0 - longG * 0.05;
            camera.lookAt(_camLookAt);
            camera.rotateZ(lateralRoll * 0.56);
          }

          pitStopDirectorRef.current.update(
            physics,
            camera,
            timeSec,
            delta,
            _camTargetPos,
            _camLookAt,
            camera.fov
          );

          // Subtle High-Speed Motion Vignette & Peripheral Speed Lines (DOM/Canvas via ref, zero React re-renders)
          const fxEnabled = settingsRef.current.cameraSpeedEffects !== false;
          const camFxWeight = settings.cameraMode === 'far' ? 0.45 : 1.0;
          const rawFxTarget =
            fxEnabled && playerCar.pitPhase === 'none'
              ? THREE.MathUtils.clamp((speedRatio - 0.52) / 0.48, 0, 1) * camFxWeight
              : 0;
          speedFxStrengthRef.current = THREE.MathUtils.damp(
            speedFxStrengthRef.current,
            rawFxTarget,
            6.5,
            delta
          );
          const fx = speedFxStrengthRef.current;

          if (speedVignetteRef.current) {
            speedVignetteRef.current.style.opacity = fx > 0.01 ? (fx * 0.72).toFixed(3) : '0';
          }
          const slCanvas = speedLinesCanvasRef.current;
          const allowSpeedLines =
            fxEnabled && activeProfileRef.current?.qualityKey !== 'very_low';
          if (slCanvas) {
            let slCtx = speedLinesCtxRef.current;
            if (!slCtx || slCtx.canvas !== slCanvas) {
              slCtx = slCanvas.getContext('2d');
              speedLinesCtxRef.current = slCtx;
            }
            if (slCtx) {
              const resScale = activeProfileRef.current?.isMobile ? 0.45 : 0.5;
              const targetW = Math.max(320, Math.round(slCanvas.clientWidth * resScale));
              const targetH = Math.max(180, Math.round(slCanvas.clientHeight * resScale));
              if (slCanvas.width !== targetW || slCanvas.height !== targetH) {
                slCanvas.width = targetW;
                slCanvas.height = targetH;
              }
              if (fx > 0.02 && allowSpeedLines) {
                slCtx.clearRect(0, 0, targetW, targetH);
                const cx = targetW * 0.5;
                const cy = targetH * 0.5;
                const halfDiag = Math.hypot(cx, cy);
                const rayCount = activeProfileRef.current?.isMobile ? 14 : 22;
                const flowSpeed = 4.2 + speedRatio * 5.5;
                slCtx.lineCap = 'round';
                for (let r = 0; r < rayCount; r++) {
                  const baseAngle = (r / rayCount) * Math.PI * 2 + ((r * 7) % 5) * 0.035;
                  const phase = (timeSec * flowSpeed + r * 0.37) % 1;
                  const innerR = halfDiag * (0.58 + phase * 0.24);
                  const outerR = innerR + halfDiag * (0.14 + fx * 0.16);
                  const cosA = Math.cos(baseAngle);
                  const sinA = Math.sin(baseAngle);
                  const alpha = Math.sin(phase * Math.PI) * fx * (r % 4 === 0 ? 0.2 : 0.13);
                  if (alpha <= 0.008) continue;
                  slCtx.strokeStyle =
                    r % 5 === 0
                      ? `rgba(186, 230, 253, ${alpha.toFixed(3)})`
                      : `rgba(241, 245, 249, ${alpha.toFixed(3)})`;
                  slCtx.lineWidth = r % 3 === 0 ? 1.7 : 1.05;
                  slCtx.beginPath();
                  slCtx.moveTo(cx + cosA * innerR, cy + sinA * innerR);
                  slCtx.lineTo(cx + cosA * outerR, cy + sinA * outerR);
                  slCtx.stroke();
                }
                speedLinesDrawnRef.current = true;
              } else if (speedLinesDrawnRef.current) {
                slCtx.clearRect(0, 0, targetW, targetH);
                speedLinesDrawnRef.current = false;
              }
            }
          }

          if (
            !Number.isFinite(camera.position.x) ||
            !Number.isFinite(camera.position.y) ||
            !Number.isFinite(camera.position.z) ||
            !Number.isFinite(camera.fov)
          ) {
            camera.fov = 64;
            camera.updateProjectionMatrix();
            camera.position.set(playerPos.x, playerPos.y + 4, playerPos.z - 10);
            camera.lookAt(playerPos.x, playerPos.y + 1, playerPos.z);
          }

          if (trackDataRef.current && activeProfileRef.current) {
            updateSunShadowTransform(playerPos, trackDataRef.current, activeProfileRef.current);
          } else if (dirLightRef.current) {
            dirLightRef.current.position.set(
              playerPos.x + 80,
              playerPos.y + 140,
              playerPos.z + 60
            );
            dirLightRef.current.target.position.copy(playerPos);
            dirLightRef.current.target.updateMatrixWorld();
          }

          if (carHeadlightRef.current && carHeadlightRef.current.intensity > 0.01) {
            carHeadlightRef.current.position
              .copy(playerPos)
              .addScaledVector(_camForward, 1.65)
              .addScaledVector(_camUp, 0.85);
            _headlightTargetScratch
              .copy(playerPos)
              .addScaledVector(_camForward, 46)
              .addScaledVector(_camUp, -0.35);
            carHeadlightRef.current.target.position.copy(_headlightTargetScratch);
            carHeadlightRef.current.target.updateMatrixWorld();
          }

          const pCarState = physics.cars[0];
          const forceHudFlush =
            physics.isRaceFinished ||
            pCarState.currentLap !== lastHudLapRef.current ||
            pCarState.pitPhase !== lastHudPitPhaseRef.current;

          if (!PERF_FLAGS.noHUD && (forceHudFlush || now - lastHudSyncRef.current >= 75)) {
            const tHud0 = performance.now();
            lastHudSyncRef.current = now;
            lastHudLapRef.current = pCarState.currentLap;
            lastHudPitPhaseRef.current = pCarState.pitPhase;
            setHudPlayerCar({ ...pCarState });
            if (forceHudFlush || now - lastHudAllCarsSyncRef.current >= 160) {
              lastHudAllCarsSyncRef.current = now;
              setHudAllCars([...physics.cars]);
            }
            frameHudSyncMs = performance.now() - tHud0;
          }

          if (gameState === 'racing' && physics.isRaceFinished && !raceFinishProcessedRef.current) {
            raceFinishProcessedRef.current = true;
            trackDataRef.current?.setStartMarshalMode('checkered');
            const finalPos = physics.cars[0].finishPosition;
            const won = finalPos === 1;
            const podium = finalPos <= 3;

            saveRaceRecord(
              selectedTrackId,
              physics.cars[0].bestLapTime,
              physics.cars[0].totalTime,
              won
            );

            if (podium) {
              unlockNextTrack(selectedTrackId);
            }

            const earnedTrophies: string[] = [];
            if (podium) earnedTrophies.push('trophy_first_podium');
            if (won && selectedTrackId === 'interlagos') {
              earnedTrophies.push('trophy_interlagos_win');
            }
            if (won && selectedTrackId === 'monaco') {
              earnedTrophies.push('trophy_monaco_win');
            }
            if (activeChallenge && finalPos <= activeChallenge.targetPosition) {
              earnedTrophies.push(activeChallenge.trophyId);
            }

            if (gameMode === 'story') {
              const storyChap = STORY_CHAPTERS[activeStoryChapterIndex];
              if (storyChap) {
                const succeeded = finalPos <= storyChap.targetPosition;
                storyLastRaceSucceededRef.current = succeeded;
                if (succeeded) {
                  earnedTrophies.push(storyChap.trophyId);
                  const earnedStars: 1 | 2 | 3 =
                    finalPos === 1
                      ? 3
                      : finalPos <= Math.max(2, storyChap.targetPosition - 1)
                      ? 2
                      : 1;
                  setStoryChaptersProgress((prev) => {
                    const existing = prev[storyChap.id];
                    const bestStars = Math.max(existing?.stars || 0, earnedStars) as
                      | 0
                      | 1
                      | 2
                      | 3;
                    const bestPosition = existing?.bestPosition
                      ? Math.min(existing.bestPosition, finalPos)
                      : finalPos;
                    return {
                      ...prev,
                      [storyChap.id]: {
                        completed: true,
                        stars: bestStars,
                        bestPosition,
                      },
                    };
                  });
                  if (storyChap.carId) {
                    setUnlockedCars((prev) =>
                      prev.includes(storyChap.carId) ? prev : [...prev, storyChap.carId]
                    );
                  }
                  const nextUnlock = Math.min(
                    STORY_CHAPTERS.length - 1,
                    Math.max(storyUnlockedIndex, activeStoryChapterIndex + 1)
                  );
                  setStoryUnlockedIndex(nextUnlock);
                  if (activeStoryChapterIndex >= STORY_CHAPTERS.length - 1) {
                    completeFinalStoryUnlock();
                  }
                }
              }
            }

            if (gameMode === 'championship') {
              const finishedStage = championshipStage;
              const pointsTable = [15, 12, 10, 8, 6, 5, 4, 3, 2, 1];
              const mergedMap = new Map<string, ChampionshipStanding>();
              for (const prevEntry of championshipStandingsRef.current) {
                mergedMap.set(prevEntry.characterId, {
                  ...prevEntry,
                  positions: [...prevEntry.positions],
                });
              }
              for (const c of physics.cars) {
                const earned = pointsTable[c.finishPosition - 1] ?? 0;
                const existing = mergedMap.get(c.characterId);
                mergedMap.set(c.characterId, {
                  characterId: c.characterId,
                  name: c.name,
                  teamName: existing?.teamName || resolveCharacterDef(c.characterId).teamName,
                  points: (existing?.points || 0) + earned,
                  positions: [...(existing?.positions || []), c.finishPosition],
                });
              }
              const sorted = Array.from(mergedMap.values()).sort((a, b) => {
                if (b.points !== a.points) return b.points - a.points;
                const aWins = a.positions.filter((p) => p === 1).length;
                const bWins = b.positions.filter((p) => p === 1).length;
                if (bWins !== aWins) return bWins - aWins;
                const aBest = a.positions.length ? Math.min(...a.positions) : 99;
                const bBest = b.positions.length ? Math.min(...b.positions) : 99;
                return aBest - bBest;
              });
              const activeChampCharId = championshipCharIdRef.current || selectedCharId;
              const activeChampLaps = championshipLapsRef.current;
              const activeUser = currentUserRef.current;
              const targetUserId = activeUser?.id || GUEST_USER_ID;

              const wonChampTitle =
                finishedStage >= championshipLength - 1 &&
                sorted[0]?.characterId === activeChampCharId;
              if (wonChampTitle) {
                earnedTrophies.push('trophy_world_champ');
              }

              setChampionshipPodiumStage(finishedStage);
              setPodiumChampionshipStandings(sorted);

              if (finishedStage >= championshipLength - 1) {
                const playerDef = resolveCharacterDef(activeChampCharId);
                setFinalChampionshipSummary({
                  standings: sorted,
                  playerCharId: activeChampCharId,
                  playerName:
                    physics.cars[0]?.name.replace(' (Você)', '') || playerDef.name,
                  playerTeamName: playerDef.teamName,
                  totalStages: championshipLength,
                  trackIds: ALL_TRACK_IDS.slice(0, championshipLength),
                  wonTitle: wonChampTitle,
                  trophyUnlockedNow:
                    wonChampTitle &&
                    !unlockedTrophiesRef.current.includes('trophy_world_champ'),
                });
                setChampionshipStage(0);
                championshipStandingsRef.current = [];
                setChampionshipStandings([]);
                championshipRivalIdsRef.current = [];
                setChampionshipRivalIds([]);
                setChampionshipCharId('');
                clearChampionshipProgressFromLocalStorage(targetUserId);

                if (activeUser && hydratedUserIdRef.current === activeUser.id) {
                  const clearedPayload: AccountProgressPayload = {
                    ...buildCurrentPayloadRef.current(),
                    championshipStage: 0,
                    championshipStandings: [],
                    championshipCharId: '',
                    championshipLaps: activeChampLaps,
                    championshipRivalIds: [],
                    championshipTotalStages: championshipLength,
                    updatedAt: new Date().toISOString(),
                  };
                  saveCachedUserProgress(activeUser.id, clearedPayload);
                  void saveAccountProgress(activeUser.id, clearedPayload)
                    .then((updatedAt) => {
                      if (updatedAt) setLastSyncedAt(updatedAt);
                    })
                    .catch(() => {});
                }
              } else {
                const nextStage = finishedStage + 1;
                setChampionshipStage(nextStage);
                championshipStandingsRef.current = sorted;
                setChampionshipStandings(sorted);
                setChampionshipCharId(activeChampCharId);

                const champSnapshot = {
                  championshipStage: nextStage,
                  championshipStandings: sorted,
                  championshipCharId: activeChampCharId,
                  championshipLaps: activeChampLaps,
                  championshipRivalIds: [...championshipRivalIdsRef.current],
                  championshipTotalStages: championshipLength,
                };
                saveChampionshipProgressToLocalStorage(targetUserId, champSnapshot);

                if (activeUser && hydratedUserIdRef.current === activeUser.id) {
                  const nextPayload: AccountProgressPayload = {
                    ...buildCurrentPayloadRef.current(),
                    ...champSnapshot,
                    updatedAt: new Date().toISOString(),
                  };
                  saveCachedUserProgress(activeUser.id, nextPayload);
                  void saveAccountProgress(activeUser.id, nextPayload)
                    .then((updatedAt) => {
                      if (updatedAt) setLastSyncedAt(updatedAt);
                    })
                    .catch(() => {});
                }
              }
            }

            if (gameMode === 'my_career' && myCareerSave) {
              const save = myCareerSave;
              const tierInfo = CAREER_TIERS[save.tier];
              const trackId = save.calendarTrackIds[save.currentRoundIndex] || selectedTrackId;
              const trackName = TRACK_THEMES[trackId]?.name || selectedTrackId;
              const team = getTeamById(save.contract.teamId);
              const fullName = getDriverFullName(save.driver);
              const session = activeCareerSession;

              if (session === 'practice') {
                const practicePrize = Math.round(getTierBaseRacePrize(save.tier).finish * 0.45);
                const { updated: afterXp } = grantCareerXp(
                  {
                    ...save,
                    practiceCompleted: true,
                    currentSession: 'qualifying',
                    skillPoints: save.skillPoints + 1,
                    reputation: save.reputation + 6,
                    credits: (save.credits || 0) + practicePrize,
                    totalEarningsCredits: (save.totalEarningsCredits || 0) + practicePrize,
                    stats: {
                      ...save.stats,
                      lapsCompleted: (save.stats.lapsCompleted || 0) + 1,
                    },
                  },
                  28
                );
                const { updated: afterEval } = evaluateCareerAchievementsAndObjectives(afterXp);
                persistMyCareer(afterEval);
                const sortedPracticeStandings = [...afterEval.driverStandings].sort(
                  (a, b) => b.points - a.points || b.wins - a.wins || b.podiums - a.podiums
                );
                const practiceChampPos = sortedPracticeStandings.findIndex((r) => r.isPlayer) + 1 || 1;
                const practicePlayerRow = sortedPracticeStandings.find((r) => r.isPlayer);
                setActiveCareerPodiumSummary({
                  session: 'practice',
                  driverName: fullName,
                  teamName: team.name,
                  tierName: tierInfo.shortName,
                  trackName,
                  nationality: save.driver.nationality,
                  pointsEarned: 0,
                  skillPointsGained: 1,
                  championshipPosition: practiceChampPos,
                  totalChampionshipPoints: practicePlayerRow?.points ?? 0,
                  driverLevel: afterEval.level,
                  driverXp: afterEval.xp,
                  driverXpToNextLevel: afterEval.xpToNextLevel,
                  teamMorale: afterEval.teamMorale,
                  aeroLevel: computeCareerAeroUpgradeLevel(afterEval),
                  reputation: afterEval.reputation,
                  racePrizeCredits: practicePrize,
                });
              } else if (session === 'qualifying') {
                // Evaluate flying lap against AI benchmark factoring qualifyingPace & car performance
                const playerLap = physics.cars[0].bestLapTime && physics.cars[0].bestLapTime < 9999
                  ? physics.cars[0].bestLapTime
                  : physics.cars[0].totalTime;
                const paceFactor =
                  1 -
                  ((save.attributes.qualifyingPace - 50) * 0.002 +
                    (team.performanceRating - 72) * 0.0022);
                const effectiveLap = playerLap * Math.max(0.84, Math.min(1.08, paceFactor));
                const qualiEntries = physics.cars.map((car, idx) => {
                  if (idx === 0) {
                    return { car, time: effectiveLap };
                  }
                  const baseT = car.bestLapTime && car.bestLapTime < 9999 ? car.bestLapTime : car.totalTime || playerLap;
                  return { car, time: baseT * (0.97 + (idx - 1) * 0.011) };
                });
                qualiEntries.sort((a, b) => a.time - b.time);
                const poleTime = qualiEntries[0]?.time ?? effectiveLap;
                qualiEntries.forEach((entry, rankIdx) => {
                  entry.car.finishPosition = rankIdx + 1;
                  entry.car.totalTime = entry.time;
                  entry.car.bestLapTime = entry.time;
                  const diff = Math.max(0, entry.time - poleTime);
                  entry.car.gapSeconds = diff;
                  entry.car.gapText = rankIdx === 0 ? 'POLE' : `+${diff.toFixed(2)}s`;
                });
                setHudPlayerCar({ ...physics.cars[0] });
                setHudAllCars([...physics.cars]);

                const gridPos = physics.cars[0].finishPosition;
                const isPole = gridPos === 1;
                const qualifyingOrderIds = qualiEntries.map((e) =>
                  e.car.isPlayer ? 'custom_career_driver' : e.car.characterId
                );
                const poleEntryId = qualifyingOrderIds[0] || '';
                const poleWinnerName = isPole
                  ? fullName
                  : (qualiEntries[0]?.car.name || 'Líder').replace(' (Você)', '').trim();
                const spGain = isPole ? 2 : 1;
                const polePrize = isPole ? Math.round(getTierBaseRacePrize(save.tier).podium * 0.5) : 0;
                const gotFirstPole = isPole && !save.milestones.firstPole;

                if (gotFirstPole) {
                  raceNarrator.speakCareerMilestone('first_pole', fullName, tierInfo.shortName);
                  pendingGalleryCaptureRef.current = {
                    title: 'Primeira Pole Position',
                    subtitle: `${fullName} larga na ponta em ${trackName}`,
                    season: save.seasonNumber,
                    tier: save.tier,
                    trackName,
                    accentColor: '#facc15',
                  };
                }

                const nextStandings = save.driverStandings.map((row) => {
                  const wonQualiPole =
                    (row.isPlayer && poleEntryId === 'custom_career_driver') ||
                    (!row.isPlayer && row.id === poleEntryId);
                  return wonQualiPole ? { ...row, poles: row.poles + 1 } : row;
                });

                const { updated: afterXp } = grantCareerXp(
                  {
                    ...save,
                    qualifyingGridPos: gridPos,
                    qualifyingOrderIds,
                    currentSession: 'race',
                    skillPoints: save.skillPoints + spGain,
                    reputation: save.reputation + (isPole ? 15 : 8),
                    credits: (save.credits || 0) + polePrize,
                    totalEarningsCredits: (save.totalEarningsCredits || 0) + polePrize,
                    driverStandings: nextStandings,
                    stats: {
                      ...save.stats,
                      poles: save.stats.poles + (isPole ? 1 : 0),
                      lapsCompleted: (save.stats.lapsCompleted || 0) + 1,
                    },
                    milestones: {
                      ...save.milestones,
                      firstPole: save.milestones.firstPole || isPole,
                    },
                  },
                  isPole ? 50 : 32
                );
                const { updated: afterEval } = evaluateCareerAchievementsAndObjectives(afterXp);
                persistMyCareer(afterEval);
                const sortedQualiStandings = sortDriverStandings(afterEval.driverStandings);
                const qualiChampPos = sortedQualiStandings.findIndex((r) => r.isPlayer) + 1 || 1;
                const qualiPlayerRow = sortedQualiStandings.find((r) => r.isPlayer);
                const sortedQualiConstructors = sortConstructorStandings(afterEval.constructorStandings);
                const qualiConstructorIdx = sortedQualiConstructors.findIndex((c) => c.isPlayerTeam);
                setActiveCareerPodiumSummary({
                  session: 'qualifying',
                  driverName: fullName,
                  teamName: team.name,
                  tierName: tierInfo.shortName,
                  trackName,
                  nationality: save.driver.nationality,
                  pointsEarned: 0,
                  gridPosAssigned: gridPos,
                  skillPointsGained: spGain,
                  championshipPosition: qualiChampPos,
                  totalChampionshipPoints: qualiPlayerRow?.points ?? 0,
                  constructorRank: qualiConstructorIdx >= 0 ? qualiConstructorIdx + 1 : 1,
                  constructorPoints:
                    qualiConstructorIdx >= 0 ? sortedQualiConstructors[qualiConstructorIdx].points : 0,
                  driverLevel: afterEval.level,
                  driverXp: afterEval.xp,
                  driverXpToNextLevel: afterEval.xpToNextLevel,
                  teamMorale: afterEval.teamMorale,
                  aeroLevel: computeCareerAeroUpgradeLevel(afterEval),
                  reputation: afterEval.reputation,
                  racePrizeCredits: polePrize,
                  poleWinnerName,
                  playerWonPole: isPole,
                });
              } else {
                // RACE SESSION
                const careerPtsTable = OFFICIAL_F1_POINTS_TABLE;
                const playerPts = careerPtsTable[finalPos - 1] ?? 0;
                const trackWeather =
                  physics.weatherOverride ||
                  trackDataRef.current?.theme.weather ||
                  TRACK_THEMES[trackId]?.weather ||
                  'clear';
                const isRainRace = trackWeather === 'rain';
                const overtakesCount = physics.playerOvertakes || 0;
                const isCleanRace = (physics.playerCrashes || 0) === 0;
                const awards = computeRaceAwards(save, physics.cars, overtakesCount, isCleanRace);
                const gotFastest = awards.playerWonFastestLap;
                const wonPotd = awards.playerWonDriverOfTheDay;
                const activeSponsor = save.activeSponsor;
                const sponsorCredits = activeSponsor
                  ? activeSponsor.raceBonusCredits + (podium ? activeSponsor.podiumBonusCredits : 0)
                  : 0;

                const prizeRates = getTierBaseRacePrize(save.tier);
                const potdBonusCredits = wonPotd ? Math.round(prizeRates.finish * 0.45) : 0;
                const racePrizeCredits =
                  (won
                    ? save.contract.raceWinBonusCredits || prizeRates.win
                    : podium
                    ? save.contract.podiumBonusCredits || prizeRates.podium
                    : Math.round(prizeRates.finish * Math.max(0.45, 1 - (finalPos - 4) * 0.1))) +
                  (gotFastest ? Math.round(prizeRates.finish * 0.4) : 0) +
                  potdBonusCredits +
                  sponsorCredits;

                // Update standings for Player + AI using exact ID first, then exact normalized name
                const normName = (n: string) => n.replace(' (Você)', '').trim().toLowerCase();
                const nextStandingsRaw = save.driverStandings.map((row) => {
                  const rowNorm = normName(row.name);
                  const matchedCar = row.isPlayer
                    ? physics.cars[0]
                    : physics.cars.find((c) => !c.isPlayer && c.characterId === row.id) ||
                      physics.cars.find((c) => !c.isPlayer && normName(c.name) === rowNorm);
                  const pos = matchedCar ? matchedCar.finishPosition : physics.cars.length || 8;
                  const pts = careerPtsTable[pos - 1] ?? 0;
                  const rowId = row.isPlayer ? 'custom_career_driver' : row.id;
                  const wonFl =
                    awards.fastestLapWinnerId
                      ? rowId === awards.fastestLapWinnerId
                      : normName(awards.fastestLapWinnerName) === rowNorm;
                  const wonDotd =
                    awards.driverOfTheDayWinnerId
                      ? rowId === awards.driverOfTheDayWinnerId
                      : normName(awards.driverOfTheDayName) === rowNorm;
                  return {
                    ...row,
                    points: row.points + pts,
                    wins: row.wins + (pos === 1 ? 1 : 0),
                    podiums: row.podiums + (pos <= 3 ? 1 : 0),
                    fastestLaps: (row.fastestLaps || 0) + (wonFl ? 1 : 0),
                    driverOfTheDay: (row.driverOfTheDay || 0) + (wonDotd ? 1 : 0),
                  };
                });
                const nextStandings = sortDriverStandings(nextStandingsRaw);
                const nextConstructors = buildConstructorStandings(nextStandings, team.id);
                const playerChampPos = nextStandings.findIndex((r) => r.isPlayer) + 1 || 1;

                // Teammate head-to-head
                const tmCar = physics.cars.find(
                  (c) => !c.isPlayer && (c.characterId === team.teammateId || c.name.startsWith(team.teammateName))
                );
                const beatTeammate = tmCar ? finalPos < tmCar.finishPosition : finalPos <= 3;

                // Evolve rivalries with personality, H2H, quotes & aggression
                let beatRivalName: string | undefined;
                const playerTotalTimeSec = physics.cars[0].totalTime || 0;
                const rivalSnapshots: PostRaceRivalFinishSnapshot[] = [];
                const nextRivals = save.rivalries.map((riv) => {
                  const rivCar = physics.cars.find(
                    (c) => c.characterId === riv.rivalId || c.name.startsWith(riv.name)
                  );
                  const rivPos = rivCar ? rivCar.finishPosition : null;
                  const gapToPlayerSec =
                    rivCar && rivCar.totalTime < 9000 && playerTotalTimeSec < 9000
                      ? rivCar.totalTime - playerTotalTimeSec
                      : undefined;
                  rivalSnapshots.push({
                    rivalId: riv.rivalId,
                    finishPos: rivPos,
                    gapToPlayerSec,
                  });
                  if (!riv.isTeammate && rivPos !== null && finalPos < rivPos && !beatRivalName) {
                    beatRivalName = riv.name;
                  }
                  return evolveRivalAfterRace(riv, finalPos, rivPos, trackName);
                });

                const spGain = (won ? 3 : podium ? 2 : 1) + (wonPotd ? 1 : 0);
                const baseRepGain =
                  (won ? 32 : podium ? 20 : finalPos <= 5 ? 12 : 6) + (wonPotd ? 12 : 0);
                const sponsorRepMult = activeSponsor ? 1 + activeSponsor.reputationBonusPct / 100 : 1;
                const repGain = Math.round(baseRepGain * sponsorRepMult);
                const raceXpGain =
                  (won ? 110 : podium ? 75 : finalPos <= 5 ? 52 : 35) +
                  overtakesCount * 6 +
                  (gotFastest ? 20 : 0) +
                  (wonPotd ? 35 : 0) +
                  (isRainRace && won ? 25 : 0) +
                  (isCleanRace ? 10 : 0);

                const firstRaceNow = !save.milestones.firstRace;
                const firstPodiumNow = podium && !save.milestones.firstPodium;
                const firstWinNow = won && !save.milestones.firstWin;
                const firstF1WinNow = won && save.tier === 'f1' && !save.milestones.firstF1Win;

                const nextRound = save.currentRoundIndex + 1;
                const isSeasonEnd = nextRound >= save.calendarTrackIds.length;
                const wonTitleNow = isSeasonEnd && playerChampPos === 1;
                const wonF1TitleNow = wonTitleNow && save.tier === 'f1';
                const contractMetNow = playerChampPos <= save.contract.targetPosition;
                const seasonEndPenaltyRep = isSeasonEnd && !contractMetNow ? -12 : isSeasonEnd && contractMetNow ? 20 : 0;
                const seasonEndBonusCredits = isSeasonEnd && contractMetNow ? Math.round(prizeRates.win * 0.8) : 0;

                if (isSeasonEnd) {
                  if (playerChampPos <= 3) earnedTrophies.push('trophy_career_top3');
                  if (wonTitleNow) earnedTrophies.push('trophy_career_champion');
                  if (wonF1TitleNow) {
                    earnedTrophies.push('trophy_career_f1_champ');
                    earnedTrophies.push('trophy_world_champ');
                  }
                }

                if (wonF1TitleNow) {
                  raceNarrator.speakCareerMilestone('world_champion', fullName, tierInfo.shortName);
                } else if (firstWinNow || firstF1WinNow) {
                  raceNarrator.speakCareerMilestone('first_win', fullName, tierInfo.shortName);
                } else if (firstPodiumNow) {
                  raceNarrator.speakCareerMilestone('first_podium', fullName, tierInfo.shortName);
                } else if (firstRaceNow) {
                  raceNarrator.speakCareerMilestone('first_race', fullName, tierInfo.shortName);
                } else if (!isSeasonEnd && nextRound === save.calendarTrackIds.length - 1 && playerChampPos <= 2) {
                  raceNarrator.speakCareerMilestone('title_fight', fullName, tierInfo.shortName);
                }

                if (won || firstWinNow || firstPodiumNow || firstRaceNow || wonTitleNow) {
                  pendingGalleryCaptureRef.current = {
                    title: wonF1TitleNow
                      ? 'Campeão Mundial de Fórmula 1'
                      : wonTitleNow
                      ? `Campeão da ${tierInfo.shortName}`
                      : won
                      ? `Vitória em ${trackName}`
                      : podium
                      ? `Pódio em ${trackName}`
                      : `Estreia em ${trackName}`,
                    subtitle: `${fullName} (#${save.driver.carNumber}) · ${team.name} · P${finalPos}`,
                    season: save.seasonNumber,
                    tier: save.tier,
                    trackName,
                    accentColor: won ? '#facc15' : team.primaryColor,
                  };
                }

                const newSeasonResult = {
                  roundIndex: save.currentRoundIndex,
                  trackId,
                  trackName,
                  qualifyingPos: save.qualifyingGridPos,
                  finishPos: finalPos,
                  poleEarned: awards.playerWonPole,
                  fastestLap: gotFastest,
                  driverOfTheDay: wonPotd,
                  poleDriverName: awards.poleWinnerName,
                  fastestLapDriverName: awards.fastestLapWinnerName,
                  driverOfTheDayName: awards.driverOfTheDayName,
                  pointsEarned: playerPts,
                  creditsEarned: racePrizeCredits,
                };

                const allSeasonResults = [...save.seasonResults, newSeasonResult];
                const seasonEarnings = allSeasonResults.reduce((acc, r) => acc + (r.creditsEarned || 0), 0) + seasonEndBonusCredits;
                const seasonBestFinish = Math.min(...allSeasonResults.map((r) => r.finishPos));
                const seasonFastestLapsCount = allSeasonResults.filter((r) => r.fastestLap).length;
                const seasonPotdCount = allSeasonResults.filter((r) => r.driverOfTheDay).length;
                const seasonPolesCount = allSeasonResults.filter((r) => r.poleEarned).length;
                const playerStandingAfter = nextStandings.find((r) => r.isPlayer);

                const sortedConstructorsAfter = [...nextConstructors].sort(
                  (a, b) => b.points - a.points || (b.wins || 0) - (a.wins || 0)
                );
                const constructorChamp = sortedConstructorsAfter[0];
                const playerConstructorIdx = sortedConstructorsAfter.findIndex((c) => c.isPlayerTeam);
                const playerConstructorRank = playerConstructorIdx >= 0 ? playerConstructorIdx + 1 : 1;
                const playerConstructorPoints =
                  playerConstructorIdx >= 0 ? sortedConstructorsAfter[playerConstructorIdx].points : 0;

                const racePrizeNotif = {
                  id: `notif_prize_${Date.now()}`,
                  season: save.seasonNumber,
                  round: save.currentRoundIndex + 1,
                  type: 'premio' as const,
                  title: won ? `Prêmio de Vitória · ${trackName}` : `Premiação GP de ${trackName}`,
                  message: `P${finalPos} rendeu +${formatCredits(racePrizeCredits)} e +${playerPts} pts no campeonato (+${raceXpGain} XP).`,
                  read: false,
                  createdAt: new Date().toISOString(),
                };
                const potdNotif = wonPotd
                  ? [
                      {
                        id: `notif_potd_${save.seasonNumber}_${save.currentRoundIndex}_${Date.now()}`,
                        season: save.seasonNumber,
                        round: save.currentRoundIndex + 1,
                        type: 'premio' as const,
                        title: `Piloto do Dia · ${trackName}`,
                        message: `Você foi eleito o Piloto do Dia (+${awards.potdPositionsGained} pos.) e ganhou +1 PT e +${formatCredits(potdBonusCredits)}!`,
                        read: false,
                        createdAt: new Date().toISOString(),
                      },
                    ]
                  : [];
                const seasonEndNotifs = isSeasonEnd
                  ? [
                      {
                        id: `notif_season_end_${save.seasonNumber}_${Date.now()}`,
                        season: save.seasonNumber,
                        round: save.currentRoundIndex + 1,
                        type: contractMetNow ? ('meta' as const) : ('alerta' as const),
                        title: contractMetNow
                          ? `Meta Contratual Cumprida (P${playerChampPos})`
                          : `Meta Contratual Não Atingida (P${playerChampPos})`,
                        message: contractMetNow
                          ? `A ${team.name} aprovou seu desempenho! Bônus de +${formatCredits(seasonEndBonusCredits)} e propostas liberadas.`
                          : `A diretoria esperava P${save.contract.targetPosition}. Novas propostas refletem pressão no mercado.`,
                        read: false,
                        createdAt: new Date().toISOString(),
                      },
                    ]
                  : [];

                // Mid-season scout invites when not season end
                const { invites: nextScoutInvites, newInvite: createdScoutInvite } = isSeasonEnd
                  ? { invites: [], newInvite: null }
                  : generateScoutInvites(
                      { ...save, reputation: save.reputation + repGain },
                      playerChampPos
                    );
                const scoutNotif = createdScoutInvite
                  ? [
                      {
                        id: `notif_scout_${createdScoutInvite.id}`,
                        season: save.seasonNumber,
                        round: save.currentRoundIndex + 1,
                        type: 'olheiro' as const,
                        title: `Interesse Oficial · ${createdScoutInvite.teamName}`,
                        message: createdScoutInvite.message,
                        read: false,
                        createdAt: new Date().toISOString(),
                      },
                    ]
                  : [];

                const freshNewsItems = generatePaddockNewsBatch(save, finalPos, trackName, playerChampPos, {
                  won,
                  weather: trackWeather,
                  beatRivalName,
                  sponsorCredits,
                  newScoutTeam: createdScoutInvite?.teamName,
                });

                const updatedSaveBase: MyCareerSave = {
                  ...save,
                  reputation: Math.max(0, save.reputation + repGain + seasonEndPenaltyRep),
                  teamMorale: Math.min(100, Math.max(15, save.teamMorale + (finalPos <= save.contract.targetPosition ? 8 : -5))),
                  skillPoints: save.skillPoints + spGain,
                  credits: (save.credits || 0) + racePrizeCredits + seasonEndBonusCredits,
                  totalEarningsCredits: (save.totalEarningsCredits || 0) + racePrizeCredits + seasonEndBonusCredits,
                  consecutiveUnderperformances: isSeasonEnd
                    ? contractMetNow
                      ? 0
                      : (save.consecutiveUnderperformances || 0) + 1
                    : save.consecutiveUnderperformances || 0,
                  scoutInvites: nextScoutInvites,
                  currentRoundIndex: isSeasonEnd ? save.currentRoundIndex : nextRound,
                  currentSession: 'practice',
                  practiceCompleted: false,
                  qualifyingGridPos: 5,
                  qualifyingOrderIds: [],
                  seasonResults: allSeasonResults,
                  driverStandings: nextStandings,
                  constructorStandings: nextConstructors,
                  rivalries: nextRivals,
                  seasonSummaryPending: isSeasonEnd,
                  pendingEvent: isSeasonEnd
                    ? null
                    : generateBetweenRaceEvent(save, finalPos, trackName, {
                        weather: trackWeather,
                        beatRivalName,
                        beatTeammate,
                      }),
                  notifications: [
                    ...scoutNotif,
                    ...seasonEndNotifs,
                    ...potdNotif,
                    racePrizeNotif,
                    ...(save.notifications || []),
                  ].slice(0, 30),
                  newsFeed: [...freshNewsItems, ...save.newsFeed].slice(0, 18),
                  milestones: {
                    ...save.milestones,
                    firstRace: true,
                    firstPodium: save.milestones.firstPodium || podium,
                    firstWin: save.milestones.firstWin || won,
                    firstF1Win: save.milestones.firstF1Win || firstF1WinNow,
                    firstTitle: save.milestones.firstTitle || wonTitleNow,
                  },
                  stats: {
                    ...save.stats,
                    races: save.stats.races + 1,
                    wins: save.stats.wins + (won ? 1 : 0),
                    podiums: save.stats.podiums + (podium ? 1 : 0),
                    fastestLaps: save.stats.fastestLaps + (gotFastest ? 1 : 0),
                    driverOfTheDay: (save.stats.driverOfTheDay || 0) + (wonPotd ? 1 : 0),
                    championships: save.stats.championships + (wonTitleNow ? 1 : 0),
                    bestFinish: Math.min(save.stats.bestFinish, finalPos),
                    bestLapSeconds: Math.min(save.stats.bestLapSeconds, physics.cars[0].bestLapTime || 9999),
                    totalOvertakes: (save.stats.totalOvertakes || 0) + overtakesCount,
                    lapsCompleted: (save.stats.lapsCompleted || 0) + tierInfo.lapsPerRace,
                    rainWins: (save.stats.rainWins || 0) + (isRainRace && won ? 1 : 0),
                    cleanRaces: (save.stats.cleanRaces || 0) + (isCleanRace ? 1 : 0),
                    teammateH2HWins: (save.stats.teammateH2HWins || 0) + (tmCar && beatTeammate ? 1 : 0),
                    teammateH2HLosses: (save.stats.teammateH2HLosses || 0) + (tmCar && !beatTeammate ? 1 : 0),
                    finishSum: (save.stats.finishSum || 0) + finalPos,
                  },
                  seasonHistory: isSeasonEnd
                    ? [
                        {
                          season: save.seasonNumber,
                          tier: save.tier,
                          teamId: team.id,
                          teamName: team.name,
                          teammateName: team.teammateName,
                          finalPos: playerChampPos,
                          points: playerStandingAfter?.points || playerPts,
                          wins: playerStandingAfter?.wins || 0,
                          podiums: playerStandingAfter?.podiums || 0,
                          poles: playerStandingAfter?.poles || 0,
                          fastestLaps: seasonFastestLapsCount,
                          driverOfTheDay: seasonPotdCount,
                          isChampion: wonTitleNow,
                          earningsCredits: seasonEarnings,
                          bestFinish: seasonBestFinish,
                          contractMet: contractMetNow,
                        },
                        ...save.seasonHistory,
                      ]
                    : save.seasonHistory,
                };

                const { updated: xpApplied } = grantCareerXp(updatedSaveBase, raceXpGain);
                const prevHadLegendAch = (save.unlockedAchievements || []).includes('ach_reputation_max');
                const { updated: evaluatedSave } = evaluateCareerAchievementsAndObjectives(xpApplied);
                const legendRepNow =
                  !prevHadLegendAch && (evaluatedSave.unlockedAchievements || []).includes('ach_reputation_max');

                evaluatedSave.pendingCelebration = buildCareerCelebration(evaluatedSave, {
                  firstWinNow,
                  firstF1WinNow,
                  wonTitleNow,
                  wonF1TitleNow,
                  legendRepNow,
                  trackName,
                });

                if (isSeasonEnd) {
                  evaluatedSave.pendingOffers = generateContractOffers(evaluatedSave);
                  const careerTrophyId = wonF1TitleNow
                    ? 'trophy_career_f1_champ'
                    : wonTitleNow
                    ? 'trophy_career_champion'
                    : playerChampPos <= 3
                    ? 'trophy_career_top3'
                    : undefined;
                  const finalStandingsForScreen: ChampionshipStanding[] = nextStandings.map((row) => ({
                    characterId: row.isPlayer ? 'custom_career_driver' : row.id,
                    name: row.name,
                    teamName: row.teamName,
                    points: row.points,
                    positions: row.isPlayer
                      ? allSeasonResults.map((r) => r.finishPos)
                      : Array.from({ length: row.wins }, () => 1).concat(
                          Array.from({ length: Math.max(0, row.podiums - row.wins) }, () => 2)
                        ),
                  }));
                  setFinalChampionshipSummary({
                    standings: finalStandingsForScreen,
                    playerCharId: 'custom_career_driver',
                    playerName: fullName,
                    playerTeamName: team.name,
                    totalStages: save.calendarTrackIds.length,
                    trackIds: save.calendarTrackIds,
                    wonTitle: wonTitleNow,
                    trophyUnlockedNow: Boolean(
                      careerTrophyId && !unlockedTrophiesRef.current.includes(careerTrophyId)
                    ),
                    careerExtras: {
                      tierName: tierInfo.shortName,
                      seasonNumber: save.seasonNumber,
                      constructorChampionName: constructorChamp?.teamName || team.name,
                      constructorChampionPoints: constructorChamp?.points ?? 0,
                      playerConstructorName: team.name,
                      playerConstructorRank,
                      playerConstructorPoints,
                      top3TrophyEarned: playerChampPos <= 3,
                      trophyId: careerTrophyId,
                      totalPoles: seasonPolesCount,
                      totalFastestLaps: seasonFastestLapsCount,
                      totalPotd: seasonPotdCount,
                      ctaLabel: 'Ver Propostas de Equipes',
                    },
                  });
                }

                const freshRivalThreads = generatePostRaceRivalMessages(evaluatedSave, {
                  playerFinishPos: finalPos,
                  trackName,
                  weather: trackWeather,
                  overtakesCount,
                  crashesCount: physics.playerCrashes || 0,
                  rivalSnapshots,
                });
                evaluatedSave.rivalMessages = [
                  ...freshRivalThreads,
                  ...(evaluatedSave.rivalMessages || []),
                ].slice(0, 12);
                evaluatedSave.hasUnreadRivalMessages = freshRivalThreads.length > 0;

                persistMyCareer(evaluatedSave);
                setActiveCareerPodiumSummary({
                  session: 'race',
                  driverName: fullName,
                  teamName: team.name,
                  tierName: tierInfo.shortName,
                  trackName,
                  nationality: save.driver.nationality,
                  pointsEarned: playerPts,
                  skillPointsGained: spGain,
                  championshipPosition: playerChampPos,
                  totalChampionshipPoints: playerStandingAfter?.points ?? playerPts,
                  constructorRank: playerConstructorRank,
                  constructorPoints: playerConstructorPoints,
                  isSeasonEnd,
                  driverLevel: evaluatedSave.level,
                  driverXp: evaluatedSave.xp,
                  driverXpToNextLevel: evaluatedSave.xpToNextLevel,
                  teamMorale: evaluatedSave.teamMorale,
                  aeroLevel: computeCareerAeroUpgradeLevel(evaluatedSave),
                  reputation: evaluatedSave.reputation,
                  racePrizeCredits,
                  overtakes: overtakesCount,
                  poleWinnerName: awards.poleWinnerName,
                  playerWonPole: awards.playerWonPole,
                  fastestLapWinnerName: awards.fastestLapWinnerName,
                  playerWonFastestLap: awards.playerWonFastestLap,
                  driverOfTheDayName: awards.driverOfTheDayName,
                  playerWonDriverOfTheDay: awards.playerWonDriverOfTheDay,
                });
              }
            }

            grantTrophies(earnedTrophies);
            soundManager.stopEngineSound();
            podiumTimeRef.current = 0;

            if (won && (gameMode !== 'my_career' || activeCareerSession === 'race')) {
              // Custom P1-Only Victory Sequence before Podium
              victoryTimeRef.current = 0;
              victoryQuoteSpokenRef.current = false;
              setGameState('victory_cinematic');
            } else {
              enterPodiumCeremony();
            }
          }
        } else if (gameState === 'victory_cinematic' && physicsEngineRef.current) {
          // Exclusive P1 Victory Celebration Sequence (~7.5s) -> Podium
          const physics = physicsEngineRef.current;
          const prevVt = victoryTimeRef.current;
          const isStoryVictory = gameMode === 'story';
          const slowScale = isStoryVictory && prevVt >= 1.2 && prevVt <= 5.2 ? 0.58 : 1.0;
          const vDelta = delta * slowScale;
          victoryTimeRef.current += vDelta;
          const vt = victoryTimeRef.current;
          const pComp = physics.carMeshComponents[0];
          const pMesh = pComp.root;
          physics.updateCarLODs(camera.position, activeProfileRef.current?.lodDistanceScale ?? 1);

          podiumSmokeCooldownRef.current -= vDelta;
          if (podiumSmokeCooldownRef.current <= 0) {
            physics.emitGrandstandCelebrationSmoke();
            podiumSmokeCooldownRef.current = 1.4;
          }
          if (trackDataRef.current) {
            trackDataRef.current.skyDome.update(timeSec, camera.position);
            trackDataRef.current.updateTrackAtmosphere(timeSec, isStoryVictory ? 0.65 : 1.0, camera);
            if (activeProfileRef.current) {
              updateSunShadowTransform(pMesh.position, trackDataRef.current, activeProfileRef.current);
            }
          }
          if (!PERF_FLAGS.noParticles) {
            particleSystemRef.current?.update(vDelta, pMesh.position, camera);
          }

          _camForward.set(0, 0, 1).applyQuaternion(pMesh.quaternion).normalize();
          _camRight.set(1, 0, 0).applyQuaternion(pMesh.quaternion).normalize();
          _camUp.set(0, 1, 0).applyQuaternion(pMesh.quaternion).normalize();

          if (vt < 1.5) {
            physics.setDriverPresentation('celebrating', Math.min(1, vt / 1.5), 0, 0, vDelta);
            camera.fov = 56;
            camera.updateProjectionMatrix();
            camera.position
              .copy(pMesh.position)
              .addScaledVector(_camForward, -7.2 + vt * 1.4)
              .addScaledVector(_camUp, 2.4 - vt * 0.35);
            _camLookAt.copy(pMesh.position).addScaledVector(_camUp, 0.95);
            camera.lookAt(_camLookAt);
          } else if (vt < 4.8) {
            if (!victoryQuoteSpokenRef.current && vt >= 1.68) {
              victoryQuoteSpokenRef.current = true;
              raceNarrator.speakVictoryQuote();
            }
            const gProgress = Math.min(1, (vt - 1.5) / 0.85);
            const speakPulse = raceNarrator.getVictorySpeakPulse();
            physics.setDriverPresentation('victory_gesture', gProgress, 0, speakPulse, vDelta);

            camera.fov = 40;
            camera.updateProjectionMatrix();
            camera.position
              .copy(pMesh.position)
              .addScaledVector(_camForward, 1.95)
              .addScaledVector(_camRight, 0.65)
              .addScaledVector(_camUp, 1.32);
            _camLookAt
              .copy(pMesh.position)
              .addScaledVector(_camForward, -0.05)
              .addScaledVector(_camUp, 1.18);
            camera.lookAt(_camLookAt);
          } else if (vt < 6.3) {
            physics.setDriverPresentation('victory_salute', Math.min(1, (vt - 4.8) / 0.55), 0, 0, vDelta);
            const rivalComp = physics.carMeshComponents[1] || pComp;
            camera.fov = 52;
            camera.updateProjectionMatrix();
            camera.position
              .copy(rivalComp.root.position)
              .addScaledVector(_camForward, 4.8)
              .addScaledVector(_camRight, -2.5)
              .addScaledVector(_camUp, 2.1);
            _camLookAt.copy(pMesh.position).addScaledVector(_camUp, 1.05);
            camera.lookAt(_camLookAt);
          } else if (vt < 7.5) {
            physics.setDriverPresentation('victory_salute', 1, 0, 0, vDelta);
            const sweep = (vt - 6.3) * 1.5;
            camera.fov = 50;
            camera.updateProjectionMatrix();
            camera.position
              .copy(pMesh.position)
              .addScaledVector(_camForward, Math.cos(sweep) * 5.2)
              .addScaledVector(_camRight, Math.sin(sweep) * 5.2)
              .addScaledVector(_camUp, 2.1);
            _camLookAt.copy(pMesh.position).addScaledVector(_camUp, 1.05);
            camera.lookAt(_camLookAt);
          } else {
            enterPodiumCeremony();
          }
        } else if (gameState === 'podium' && physicsEngineRef.current) {
          const physics = physicsEngineRef.current;
          physics.updateCarLODs(camera.position, activeProfileRef.current?.lodDistanceScale ?? 1);
          podiumTimeRef.current += delta;
          podiumSmokeCooldownRef.current -= delta;
          if (podiumSmokeCooldownRef.current <= 0) {
            physics.emitGrandstandCelebrationSmoke();
            podiumSmokeCooldownRef.current = 1.6;
          }

          if (podiumCeremonyRef.current) {
            podiumCeremonyRef.current.update(delta, timeSec, camera, podiumCamModeRef.current);
            const info = podiumCeremonyRef.current.getPhaseInfo();
            if (info.phase !== podiumPhaseRef.current) {
              setPodiumPhase(info.phase);
            }
            if (gameMode !== 'story') {
              if (info.phase === 'award_p3' && podiumSpokenMilestoneRef.current < 1) {
                podiumSpokenMilestoneRef.current = 1;
                raceNarrator.speak(
                  'podium',
                  `Terceiro lugar no pódio: ${info.activeDriverName} recebe o troféu e a medalha de bronze!`,
                  { priority: 'high', cooldownMs: 800, durationMs: 3600 }
                );
              } else if (info.phase === 'award_p2' && podiumSpokenMilestoneRef.current < 2) {
                podiumSpokenMilestoneRef.current = 2;
                raceNarrator.speak(
                  'podium',
                  `Segundo lugar: ${info.activeDriverName} é premiado com a medalha e o troféu de prata!`,
                  { priority: 'high', cooldownMs: 800, durationMs: 3600 }
                );
              } else if (info.phase === 'award_p1' && podiumSpokenMilestoneRef.current < 3) {
                podiumSpokenMilestoneRef.current = 3;
                soundManager.playCrowdCheer();
                raceNarrator.speak(
                  'podium',
                  `O grande campeão ${info.activeDriverName} ergue o troféu de ouro no lugar mais alto do pódio!`,
                  { priority: 'high', cooldownMs: 800, durationMs: 4200 }
                );
              } else if (
                info.phase === 'celebration' &&
                info.elapsed >= 13.8 &&
                podiumSpokenMilestoneRef.current < 4
              ) {
                podiumSpokenMilestoneRef.current = 4;
                raceNarrator.speak(
                  'podium',
                  `Entrevista ao vivo no pódio com ${info.activeDriverName}: emoção máxima diante da torcida e das câmeras!`,
                  { priority: 'high', cooldownMs: 800, durationMs: 4200, speaker: 'ENTREVISTA AO VIVO' }
                );
              }
            } else if (info.phase === 'award_p1' && podiumSpokenMilestoneRef.current < 3) {
              podiumSpokenMilestoneRef.current = 3;
              soundManager.playCrowdCheer();
            }

            if (trackDataRef.current) {
              trackDataRef.current.skyDome.update(timeSec, camera.position);
              trackDataRef.current.updateTrackAtmosphere(timeSec, 1.0, camera);
              if (activeProfileRef.current) {
                updateSunShadowTransform(
                  podiumCeremonyRef.current.group.position,
                  trackDataRef.current,
                  activeProfileRef.current
                );
              }
            }
            if (!PERF_FLAGS.noParticles) {
              particleSystemRef.current?.update(delta, podiumCeremonyRef.current.group.position, camera);
            }
          } else {
            const winnerIdx = physics.cars.findIndex((c) => c.finishPosition === 1);
            const showcaseComp =
              physics.carMeshComponents[winnerIdx >= 0 ? winnerIdx : 0] ||
              physics.carMeshComponents[0];
            physics.setDriverPresentation(
              'celebrating',
              Math.min(1, podiumTimeRef.current * 0.8),
              winnerIdx >= 0 ? winnerIdx : 0
            );
            if (trackDataRef.current) {
              trackDataRef.current.skyDome.update(timeSec, camera.position);
              trackDataRef.current.updateTrackAtmosphere(timeSec, 1.0, camera);
              if (activeProfileRef.current) {
                updateSunShadowTransform(
                  showcaseComp.root.position,
                  trackDataRef.current,
                  activeProfileRef.current
                );
              }
            }
            if (!PERF_FLAGS.noParticles) {
              particleSystemRef.current?.update(delta, showcaseComp.root.position, camera);
            }

            const orbitAngle = podiumTimeRef.current * 0.45;
            camera.fov = 52;
            camera.updateProjectionMatrix();
            camera.position.set(
              showcaseComp.root.position.x + Math.cos(orbitAngle) * 5.6,
              showcaseComp.root.position.y + 2.4,
              showcaseComp.root.position.z + Math.sin(orbitAngle) * 5.6
            );
            _camLookAt.copy(showcaseComp.root.position);
            _camLookAt.y += 1.05;
            camera.lookAt(_camLookAt);
          }
        } else if (gameState === 'season_cinematic' && physicsEngineRef.current) {
          const physics = physicsEngineRef.current;
          const cine = seasonCinematicRef.current;
          if (!cine) {
            finishSeasonEndCinematic();
          } else {
            physics.updateCarLODs(camera.position, activeProfileRef.current?.lodDistanceScale ?? 1);
            const prog = cine.update(delta, timeSec, camera, physics);
            if (trackDataRef.current) {
              trackDataRef.current.skyDome.update(timeSec, camera.position);
              trackDataRef.current.updateTrackAtmosphere(timeSec, 1.0, camera);
              if (activeProfileRef.current) {
                updateSunShadowTransform(
                  cine.group.position,
                  trackDataRef.current,
                  activeProfileRef.current
                );
              }
            }
            const fadeBucket = Math.round(prog.fadeAlpha * 25);
            const phaseKey = `${prog.variant}|${prog.act}|${prog.showTitleCard ? 1 : 0}|${prog.finished ? 1 : 0}|${fadeBucket}`;
            if (
              phaseKey !== seasonCinematicLastKeyRef.current &&
              (fadeBucket === 0 ||
                fadeBucket === 25 ||
                now - seasonCinematicHudLastPushMsRef.current >= 40 ||
                `${prog.variant}|${prog.act}|${prog.showTitleCard ? 1 : 0}` !==
                  seasonCinematicLastKeyRef.current.split('|').slice(0, 3).join('|'))
            ) {
              seasonCinematicLastKeyRef.current = phaseKey;
              seasonCinematicHudLastPushMsRef.current = now;
              setSeasonCinematicProgress(prog);
            }
            if (prog.finished) {
              finishSeasonEndCinematic();
            }
          }
        } else if (gameState === 'replay' && physicsEngineRef.current && trackDataRef.current) {
          const physics = physicsEngineRef.current;
          if (physics.carMeshComponents[0]?.headGroup) {
            physics.carMeshComponents[0].headGroup.visible = true;
          }
          physics.updateCarLODs(camera.position, activeProfileRef.current?.lodDistanceScale ?? 1);
          const frames = physics.replayFrames;
          if (frames.length > 0) {
            const curIdx = Math.floor(replayIndexRef.current) % frames.length;
            const curFrame = frames[curIdx];
            const pSnap = curFrame?.cars?.[0];
            let closestDistSq = Infinity;
            if (pSnap) {
              for (let ci = 1; ci < curFrame.cars.length; ci++) {
                const cSnap = curFrame.cars[ci];
                const dx = pSnap.position[0] - cSnap.position[0];
                const dz = pSnap.position[2] - cSnap.position[2];
                const dSq = dx * dx + dz * dz;
                if (dSq < closestDistSq) closestDistSq = dSq;
              }
            }
            const progressNorm = curIdx / Math.max(1, frames.length - 1);
            const autoKeyMomentSlowMo =
              (closestDistSq < 88 && (pSnap?.speed || 0) > 20) || progressNorm >= 0.94;
            const effectiveSlowMo = replaySlowMo || autoKeyMomentSlowMo;
            const stepRate = replayPlaying ? (effectiveSlowMo ? 14 : 30) : 0;
            replayIndexRef.current =
              (replayIndexRef.current + stepRate * delta) % frames.length;
            const idx = Math.floor(replayIndexRef.current);
            setReplayProgress(Math.round((idx / Math.max(1, frames.length - 1)) * 100));

            const frame = frames[idx];
            physics.applyReplayFrame(frame, delta);
            trackDataRef.current.skyDome.update(timeSec, camera.position);
            trackDataRef.current.updateTrackAtmosphere(timeSec, 0.5, camera);
            const pMesh = physics.carMeshComponents[0].root;
            if (activeProfileRef.current) {
              updateSunShadowTransform(pMesh.position, trackDataRef.current, activeProfileRef.current);
            }
            if (!PERF_FLAGS.noParticles) {
              particleSystemRef.current?.update(delta, pMesh.position, camera);
            }

            _camForward.set(0, 0, 1).applyQuaternion(pMesh.quaternion).normalize();
            if (replayCamMode === 'tv') {
              const carT = physics.cars[0]?.currentSplineT || 0;
              const camAnchorT = (Math.floor(carT * 12) / 12 + 0.045) % 1;
              sampleTrackFrameInto(
                trackDataRef.current,
                camAnchorT,
                _camTrackPt,
                _camTrackTan,
                _camTrackRight,
                _camTrackNorm
              );
              _camTargetPos
                .copy(_camTrackPt)
                .addScaledVector(_camTrackRight, trackDataRef.current.roadWidth * 0.72);
              _camTargetPos.y += 4.4;
              camera.position.lerp(_camTargetPos, 1 - Math.exp(-7.5 * delta));
              const dist = camera.position.distanceTo(pMesh.position);
              camera.fov = THREE.MathUtils.clamp(68 - dist * 0.35, 32, 65);
              camera.updateProjectionMatrix();
              _camLookAt.copy(pMesh.position);
              _camLookAt.y += 0.75;
              camera.lookAt(_camLookAt);
            } else if (replayCamMode === 'tcam') {
              camera.fov = 72;
              camera.updateProjectionMatrix();
              _camTargetPos.copy(pMesh.position).addScaledVector(_camForward, -0.3);
              _camTargetPos.y += 1.38;
              camera.position.copy(_camTargetPos);
              _camLookAt.copy(_camTargetPos).addScaledVector(_camForward, 24);
              _camLookAt.y -= 1.1;
              camera.lookAt(_camLookAt);
            } else if (replayCamMode === 'low_chase') {
              camera.fov = 66;
              camera.updateProjectionMatrix();
              _camTargetPos.copy(pMesh.position).addScaledVector(_camForward, -5.5);
              _camTargetPos.y = Math.max(_camTargetPos.y + 1.3, pMesh.position.y + 0.55);
              camera.position.lerp(_camTargetPos, 1 - Math.exp(-13 * delta));
              _camLookAt.copy(pMesh.position).addScaledVector(_camForward, 6);
              _camLookAt.y += 0.75;
              camera.lookAt(_camLookAt);
            } else {
              camera.fov = 62;
              camera.updateProjectionMatrix();
              _camTargetPos.copy(pMesh.position).addScaledVector(_camForward, -8.5);
              _camTargetPos.y = Math.max(_camTargetPos.y + 3.2, pMesh.position.y + 0.55);
              camera.position.lerp(_camTargetPos, 1 - Math.exp(-11 * delta));
              _camLookAt.copy(pMesh.position).addScaledVector(_camForward, 4);
              _camLookAt.y += 1.0;
              camera.lookAt(_camLookAt);
            }
          }
        }

        // Update dynamic lens dirt effect (rain droplets, sun glare smudges & off-track splatters)
        if (lensDirtRef.current) {
          const isTrackCamScene =
            gameState === 'racing' ||
            gameState === 'pit_test' ||
            gameState === 'countdown' ||
            gameState === 'intro' ||
            gameState === 'replay' ||
            gameState === 'victory_cinematic';
          const phys = physicsEngineRef.current;
          const trk = trackDataRef.current;
          const pCar = phys?.cars?.[0];
          const pComp = phys?.carMeshComponents?.[0];
          const activeWeather: WeatherMode =
            phys?.weatherOverride || trk?.theme.weather || 'clear';

          let isOffRoadDirt = false;
          let isOnCurbDirt = false;
          let speedRatioDirt = 0;
          let sunGlareDirt = 0;

          if (isTrackCamScene && trk) {
            camera.getWorldDirection(_camViewDirScratch);
            _sunDirScratch.copy(trk.skyDome.sunDir).normalize();
            const rawSunAlign = Math.max(0, _camViewDirScratch.dot(_sunDirScratch));
            const weatherGlareScale =
              activeWeather === 'rain'
                ? 0.25
                : activeWeather === 'fog'
                ? 0.2
                : activeWeather === 'night'
                ? 0.15
                : 1.0;
            sunGlareDirt = Math.pow(rawSunAlign, 3.0) * weatherGlareScale;

            if (pCar && pComp && (gameState === 'racing' || gameState === 'pit_test' || gameState === 'replay')) {
              sampleTrackFrameInto(
                trk,
                pCar.currentSplineT,
                _camTrackPt,
                _camTrackTan,
                _camTrackRight,
                _camTrackNorm
              );
              const lat = _camTargetPos
                .copy(pComp.root.position)
                .sub(_camTrackPt)
                .dot(_camTrackRight);
              const halfW = trk.roadWidth * 0.5;
              const curbW = trk.curbWidth ?? 1.7;
              const inPitLane = pCar.pitPhase !== 'none';
              const absLat = Math.abs(lat);
              isOnCurbDirt =
                !inPitLane && absLat > halfW - 0.32 && absLat <= halfW + curbW + 0.15;
              isOffRoadDirt = !inPitLane && absLat > halfW + curbW + 0.15;
              speedRatioDirt = Math.min(
                1.15,
                Math.abs(pCar.speed) / Math.max(1, pCar.maxSpeed)
              );
            }
          }

          _lensDirtInputScratch.isActiveScene = isTrackCamScene;
          _lensDirtInputScratch.weather = activeWeather;
          _lensDirtInputScratch.isOffRoad = isOffRoadDirt;
          _lensDirtInputScratch.isOnCurb = isOnCurbDirt;
          _lensDirtInputScratch.inWaterPuddle = Boolean(pCar?.onWaterPuddle);
          _lensDirtInputScratch.inSlipstream = Boolean(pCar?.slipstreamActive);
          _lensDirtInputScratch.speedRatio = speedRatioDirt;
          _lensDirtInputScratch.cameraMode =
            gameState === 'replay' ? replayCamMode : settingsRef.current.cameraMode;
          _lensDirtInputScratch.trackId = trk?.theme.id || '';
          _lensDirtInputScratch.sunGlare = sunGlareDirt;
          lensDirtRef.current.update(delta, _lensDirtInputScratch);
        }

        // Update 2D screen raindrops overlay (zero allocation, half-res canvas, zero React setState)
        if (rainDropsCanvasRef.current) {
          if (!rainDropsCtrlRef.current) {
            rainDropsCtrlRef.current = new RainDropsOverlayController();
          }
          const phys = physicsEngineRef.current;
          const trk = trackDataRef.current;
          const pCar = phys?.cars?.[0];
          const activeProf = activeProfileRef.current;
          let rainWeather: WeatherMode =
            phys?.weatherOverride || trk?.theme.weather || 'clear';
          let rainInt = particleSystemRef.current?.getRainIntensity() ?? 1.0;

          if (isPlayingOpening) {
            rainWeather = 'rain';
            rainInt = 1.35;
          } else if (gameState === 'story_cinematic') {
            if (storyCinematicPhase === 'prologue') {
              rainWeather = 'rain';
              rainInt = 1.1;
            } else {
              const chap = STORY_CHAPTERS[activeStoryChapterIndex];
              rainWeather = chap?.weather || 'clear';
              rainInt = rainWeather === 'rain' ? 1.15 : 1.0;
            }
          }

          const inp = inputRef.current;
          const steerVal =
            typeof inp.steerAxis === 'number'
              ? inp.steerAxis
              : inp.right
              ? 1
              : inp.left
              ? -1
              : 0;

          _rainDropsInputScratch.weather = rainWeather;
          _rainDropsInputScratch.rainIntensity = rainInt;
          _rainDropsInputScratch.setting = settingsRef.current.rainDropsOnScreen ?? 'high';
          _rainDropsInputScratch.cameraMode = settingsRef.current.cameraMode;
          _rainDropsInputScratch.gameState = gameState;
          _rainDropsInputScratch.isOpeningCinematic = isPlayingOpening;
          _rainDropsInputScratch.openingFirstPerson = openingIsFirstPersonRef.current;
          _rainDropsInputScratch.pitTestPhase = pitTestPhaseRef.current;
          _rainDropsInputScratch.speedRatio = isPlayingOpening
            ? openingSpeedRatioRef.current
            : pCar
            ? Math.min(1.2, Math.abs(pCar.speed) / Math.max(1, pCar.maxSpeed))
            : 0;
          _rainDropsInputScratch.steerInput = steerVal;
          _rainDropsInputScratch.inWaterPuddle = Boolean(pCar?.onWaterPuddle);
          _rainDropsInputScratch.inSlipstream = Boolean(pCar?.slipstreamActive);
          _rainDropsInputScratch.qualityKey = activeProf?.qualityKey ?? 'high';
          _rainDropsInputScratch.isMobile = Boolean(activeProf?.isMobile || isMobileDevice);
          _rainDropsInputScratch.fps = metricsWindowRef.current.fps;
          rainDropsCtrlRef.current.update(delta, rainDropsCanvasRef.current, _rainDropsInputScratch);
        }
        } catch (simErr) {
          console.error('[sim tick recovered]', simErr);
        }

        if (
          !Number.isFinite(camera.position.x) ||
          !Number.isFinite(camera.position.y) ||
          !Number.isFinite(camera.position.z) ||
          !Number.isFinite(camera.quaternion.x) ||
          !Number.isFinite(camera.quaternion.y) ||
          !Number.isFinite(camera.quaternion.z) ||
          !Number.isFinite(camera.quaternion.w) ||
          !Number.isFinite(camera.fov) ||
          camera.fov < 15 ||
          camera.fov > 130
        ) {
          const fallbackTarget =
            physicsEngineRef.current?.carMeshComponents?.[0]?.root?.position ||
            trackDataRef.current?.samplePoints?.[0] ||
            _camLookAt.set(0, 0, 0);
          camera.fov = 64;
          camera.updateProjectionMatrix();
          camera.position.set(fallbackTarget.x, fallbackTarget.y + 4, fallbackTarget.z - 10);
          camera.lookAt(fallbackTarget.x, fallbackTarget.y + 1, fallbackTarget.z);
        }

        const activeProf = activeProfileRef.current;
        if (colorGradePassRef.current) {
          const storyFilmFrame =
            gameModeRef.current === 'story' && settingsRef.current.storyFilmFilter !== false;
          applyColorGradeMode(
            colorGradePassRef.current,
            storyFilmFrame,
            activeProf?.toneMappingCalibrated ?? true
          );
        }
        const tRender0 = performance.now();
        renderer.info.reset();
        const isBehindAuthScreen =
          (!authCheckedRef.current || !currentUserRef.current) && !isPlayingOpening;
        const isContextLost = Boolean(renderer.getContext()?.isContextLost?.());
        if (!isBehindAuthScreen && !isContextLost) {
          scene.overrideMaterial = null;
          updateCharacterLODs(camera.position, activeProf);
          if (renderer.shadowMap.enabled && !isPlayingOpening) {
            shadowFrameCounterRef.current = (shadowFrameCounterRef.current + 1) & 1;
            if (shadowFrameCounterRef.current === 0) {
              renderer.shadowMap.needsUpdate = true;
            }
          }
          if (isPlayingOpening) {
            const prevShadows = renderer.shadowMap.enabled;
            renderer.shadowMap.enabled = false;
            try {
              renderer.render(scene, camera);
              if (openingShowRearviewRef.current && openingRearCamRef.current) {
                const cssW = renderer.domElement.clientWidth || window.innerWidth;
                const cssH = renderer.domElement.clientHeight || window.innerHeight;
                const mirrorRect = computeOpeningMirrorRect(cssW, cssH);
                const rearCam = openingRearCamRef.current;
                rearCam.aspect = mirrorRect.width / Math.max(1, mirrorRect.height);
                rearCam.updateProjectionMatrix();
                renderer.setScissorTest(true);
                renderer.setViewport(
                  mirrorRect.left,
                  mirrorRect.glBottom,
                  mirrorRect.width,
                  mirrorRect.height
                );
                renderer.setScissor(
                  mirrorRect.left,
                  mirrorRect.glBottom,
                  mirrorRect.width,
                  mirrorRect.height
                );
                renderer.clearDepth();
                renderer.render(scene, rearCam);
                renderer.setScissorTest(false);
                renderer.setViewport(0, 0, cssW, cssH);
              }
            } catch {
              finishOpeningCinematic();
            } finally {
              renderer.shadowMap.enabled = prevShadows;
            }
          } else if (composerRef.current && !isSoftwareGlRef.current && !composerDisabledRef.current) {
            try {
              composerRef.current.render();
            } catch (compErr) {
              console.error('[composer render fallback]', compErr);
              scene.overrideMaterial = null;
              renderer.setRenderTarget(null);
              composerDisabledRef.current = true;
              try {
                composerRef.current.dispose();
              } catch {}
              composerRef.current = null;
              if (composerRtRef.current) {
                try {
                  composerRtRef.current.dispose();
                } catch {}
                composerRtRef.current = null;
              }
              renderer.render(scene, camera);
            }
          } else {
            renderer.setRenderTarget(null);
            renderer.render(scene, camera);
            if (lensDirtRef.current && lensDirtRef.current.hasVisibleEffect()) {
              const prevAutoClear = renderer.autoClear;
              renderer.autoClear = false;
              renderer.render(
                lensDirtRef.current.overlay.scene,
                lensDirtRef.current.overlay.camera
              );
              renderer.autoClear = prevAutoClear;
            }
          }
        }
        frameRenderMs = performance.now() - tRender0;
        const frameCpuMs = performance.now() - tickStartPerfMs;

        // Real FPS measurement & SettingsModal live telemetry refresh
        const mw = metricsWindowRef.current;
        mw.frames += 1;
        const mwElapsed = now - mw.lastUpdateMs;
        if (mwElapsed >= 450) {
          mw.fps = (mw.frames * 1000) / Math.max(1, mwElapsed);
          mw.frames = 0;
          mw.lastUpdateMs = now;
          if (showSettingsRef.current) {
            pushRenderMetrics();
          }
        }

        const pda = perfDiagAccumRef.current;
        const pb = physicsEngineRef.current?.perfBreakdown;
        pda.frames += 1;
        pda.cpuTickMs += frameCpuMs;
        pda.physicsMs += pb ? pb.physicsMs : framePhysicsMs;
        pda.aiMs += pb ? pb.aiMs : 0;
        pda.collisionsMs += pb ? pb.collisionsMs : 0;
        pda.terrainMs += pb ? pb.terrainMs : 0;
        pda.particlesMs += frameParticlesMs;
        pda.atmosphereMs += frameAtmosphereMs;
        pda.sceneUpdateMs += Math.max(0, frameCpuMs - framePhysicsMs - frameParticlesMs - frameHudSyncMs - frameRenderMs);
        pda.hudSyncMs += frameHudSyncMs;
        pda.hudReactMs += frameHudSyncMs + hudCommitMsRef.current;
        hudCommitMsRef.current = 0;
        pda.renderMs += frameRenderMs;
        if (now - pda.lastPushMs >= 500) {
          if (debugPerfEnabledRef.current) {
            const nFrames = Math.max(1, pda.frames);
            const avgCpuMs = pda.cpuTickMs / nFrames;
            let lightsCount = 0;
            let shadowCasters = 0;
            scene.traverse((obj) => {
              if ((obj as THREE.Light).isLight) {
                const light = obj as THREE.Light;
                if (light.visible && light.intensity > 0) lightsCount += 1;
                if (light.castShadow) shadowCasters += 1;
              }
            });
            renderer.getDrawingBufferSize(_drawSizeVec);
            const memPerf = (performance as unknown as {
              memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number };
            }).memory;
            const diagSnap: PerfDiagSnapshot = {
              fps: Math.max(0, Math.round(mw.fps)),
              budgetFps: Math.min(240, Math.round(1000 / Math.max(1, avgCpuMs))),
              drawCalls: renderer.info.render.calls,
              triangles: renderer.info.render.triangles,
              textures: renderer.info.memory.textures,
              geometries: renderer.info.memory.geometries,
              programs: renderer.info.programs?.length ?? 0,
              lights: lightsCount,
              shadowCasters,
              heapUsedMb: memPerf ? memPerf.usedJSHeapSize / (1024 * 1024) : null,
              heapLimitMb: memPerf ? memPerf.jsHeapSizeLimit / (1024 * 1024) : null,
              drawingWidth: Math.round(_drawSizeVec.x),
              drawingHeight: Math.round(_drawSizeVec.y),
              appliedDpr: Number(lastAppliedDprRef.current.toFixed(2)),
              dynScale: Number(dynResScaleRef.current.toFixed(2)),
              cpuTickMs: avgCpuMs,
              physicsMs: pda.physicsMs / nFrames,
              aiMs: pda.aiMs / nFrames,
              collisionsMs: pda.collisionsMs / nFrames,
              terrainMs: pda.terrainMs / nFrames,
              particlesMs: pda.particlesMs / nFrames,
              atmosphereMs: pda.atmosphereMs / nFrames,
              sceneUpdateMs: pda.sceneUpdateMs / nFrames,
              hudSyncMs: pda.hudSyncMs / nFrames,
              hudReactMs: pda.hudReactMs / nFrames,
              renderMs: pda.renderMs / nFrames,
              lastTrackId: trackLoadDiagRef.current.lastTrackId,
              lastTrackLoadMs: trackLoadDiagRef.current.lastTrackLoadMs,
              lastBuildTrackMs: trackLoadDiagRef.current.lastBuildTrackMs,
              lastPhysicsInitMs: trackLoadDiagRef.current.lastPhysicsInitMs,
              lastShaderCompileMs: trackLoadDiagRef.current.lastShaderCompileMs,
              gameState,
              qualityLabel: activeProf?.profileLabel || settingsRef.current.graphicsQuality,
              activeFlags: getActivePerfFlagLabels(),
            };
            (window as unknown as { __NITRO_DIAG__?: unknown }).__NITRO_DIAG__ = {
              snapshot: diagSnap,
              rendererInfo: {
                render: { ...renderer.info.render },
                memory: { ...renderer.info.memory },
                programs: renderer.info.programs?.length ?? 0,
              },
              trackLoads: { ...trackLoadDiagRef.current.byTrack },
            };
            setDebugPerfSnapshot(diagSnap);
          }
          pda.frames = 0;
          pda.cpuTickMs = 0;
          pda.physicsMs = 0;
          pda.aiMs = 0;
          pda.collisionsMs = 0;
          pda.terrainMs = 0;
          pda.particlesMs = 0;
          pda.atmosphereMs = 0;
          pda.sceneUpdateMs = 0;
          pda.hudSyncMs = 0;
          pda.hudReactMs = 0;
          pda.renderMs = 0;
          pda.lastPushMs = now;
        }

        // Bounded Adaptive Dynamic Resolution monitoring (< 40 FPS sustained 2s -> -5%, floor 0.6; > 58 FPS -> slow recovery)
        const dynCfg = resolveDynamicResolutionConfig(settingsRef.current);
        const ps = perfStatsRef.current;
        const isGameplayResManaged =
          gameState === 'racing' ||
          gameState === 'countdown' ||
          gameState === 'pit_test' ||
          gameState === 'paddock_hub' ||
          gameState === 'intro' ||
          gameState === 'replay' ||
          gameState === 'victory_cinematic';

        if (ps.lastState !== gameState) {
          ps.lastState = gameState;
          ps.frames = 0;
          ps.totalMs = 0;
          ps.lowFpsStartMs = 0;
          ps.highFpsStartMs = 0;
          ps.warmupUntilMs = now + 1500;
          if (!isGameplayResManaged && dynResScaleRef.current < 1.0) {
            dynResScaleRef.current = 1.0;
            const cw = containerRef.current?.clientWidth || window.innerWidth;
            const ch = containerRef.current?.clientHeight || window.innerHeight;
            syncRendererResolution(cw, ch, settingsRef.current, 1.0);
            if (showSettingsRef.current) {
              pushRenderMetrics();
            }
          }
        }

        if (
          dynCfg.enabled &&
          (settingsRef.current.fpsLimit ?? 60) >= 50 &&
          !isSoftwareGlRef.current &&
          isGameplayResManaged &&
          now >= ps.warmupUntilMs
        ) {
          ps.frames += 1;
          ps.totalMs += Math.min(delta * 1000, 100);
          if (now - ps.lastAdjustMs >= 250) {
            const avgMs = ps.totalMs / Math.max(1, ps.frames);
            const instFps = 1000 / Math.max(1, avgMs);
            ps.frames = 0;
            ps.totalMs = 0;
            ps.lastAdjustMs = now;

            if (instFps < 40) {
              ps.highFpsStartMs = 0;
              if (ps.lowFpsStartMs === 0) ps.lowFpsStartMs = now;
              if (now - ps.lowFpsStartMs >= 2000) {
                const nextScale = Math.max(
                  dynCfg.floor,
                  Number((dynResScaleRef.current - 0.05).toFixed(2))
                );
                ps.lowFpsStartMs = now;
                if (nextScale !== dynResScaleRef.current) {
                  dynResScaleRef.current = nextScale;
                  ps.warmupUntilMs = now + 700;
                  const cw = containerRef.current?.clientWidth || window.innerWidth;
                  const ch = containerRef.current?.clientHeight || window.innerHeight;
                  syncRendererResolution(cw, ch, settingsRef.current, nextScale);
                  if (showSettingsRef.current) {
                    pushRenderMetrics();
                  }
                }
              }
            } else if (instFps > 58 && dynResScaleRef.current < 1.0) {
              ps.lowFpsStartMs = 0;
              if (ps.highFpsStartMs === 0) ps.highFpsStartMs = now;
              if (now - ps.highFpsStartMs >= 2500) {
                const nextScale = Math.min(
                  1.0,
                  Number((dynResScaleRef.current + 0.03).toFixed(2))
                );
                ps.highFpsStartMs = now;
                if (nextScale !== dynResScaleRef.current) {
                  dynResScaleRef.current = nextScale;
                  ps.warmupUntilMs = now + 700;
                  const cw = containerRef.current?.clientWidth || window.innerWidth;
                  const ch = containerRef.current?.clientHeight || window.innerHeight;
                  syncRendererResolution(cw, ch, settingsRef.current, nextScale);
                  if (showSettingsRef.current) {
                    pushRenderMetrics();
                  }
                }
              }
            } else {
              ps.lowFpsStartMs = 0;
              ps.highFpsStartMs = 0;
            }
          }
        }

        // Capture real 3D moment photo for My Career Legacy Gallery when queued
        if (pendingGalleryCaptureRef.current && myCareerSave) {
          const cap = pendingGalleryCaptureRef.current;
          pendingGalleryCaptureRef.current = null;
          try {
            const imageDataUrl = renderer.domElement.toDataURL('image/jpeg', 0.68);
            const snap = {
              id: `gal_${Date.now()}`,
              title: cap.title,
              subtitle: cap.subtitle,
              season: cap.season,
              tier: cap.tier,
              trackName: cap.trackName,
              dateLabel: `Temporada ${cap.season}`,
              imageDataUrl,
              accentColor: cap.accentColor,
            };
            setMyCareerSave((prev) =>
              prev
                ? {
                    ...prev,
                    gallery: [snap, ...prev.gallery].slice(0, 18),
                  }
                : prev
            );
          } catch {}
        }
      }
      }
      } catch (err) {
        console.error('[render tick recovered]', err);
      } finally {
        if (!cancelled) {
          if (isBehindAuthScreen) {
            timerId = window.setTimeout(() => tick(performance.now()), 180);
          } else if (isSoftwareGlRef.current) {
            afterDraw(tick);
          } else {
            animId = requestAnimationFrame(tick);
          }
        }
      }
    };

    animId = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(animId);
      clearTimeout(timerId);
    };
  }, [
    gameState,
    countdownNum,
    gameMode,
    selectedTrackId,
    selectedCharId,
    activeChallenge,
    championshipStage,
    championshipLength,
    settings.cameraMode,
    replayPlaying,
    replaySlowMo,
    replayCamMode,
    prologueActIndex,
    activeStoryChapterIndex,
    storyUnlockedIndex,
    myCareerSave,
    activeCareerSession,
    persistMyCareer,
    enterPaddockHub,
    completeFinalStoryUnlock,
    startRaceCountdown,
    unlockNextTrack,
    saveRaceRecord,
    grantTrophies,
    pushRenderMetrics,
    syncRendererResolution,
    updateSunShadowTransform,
    finishSeasonEndCinematic,
  ]);

  const ensureModernSelectedChar = useCallback(
    (onlyFormula1 = false) => {
      const charDef = resolveCharacterDef(selectedCharId);
      const isModern = CHARACTERS.some((c) => c.id === selectedCharId);
      const isUnlockedStoryCar =
        effectiveStoryCompleted && isStoryEraCarId(selectedCharId);
      const isFormula1Allowed =
        !onlyFormula1 ||
        ((charDef.category || 'formula') === 'formula' &&
          charDef.carModelType !== 'kart' &&
          charDef.storyTier !== 'kart' &&
          charDef.storyTier !== 'f4' &&
          charDef.storyTier !== 'f3');
      if ((!isModern && !isUnlockedStoryCar) || !isFormula1Allowed) {
        const modernDefault = CHARACTERS[0];
        setSelectedCharId(modernDefault.id);
        return modernDefault.id;
      }
      return selectedCharId;
    },
    [selectedCharId, effectiveStoryCompleted]
  );

  const handleStartQuickRace = () => {
    soundManager.userGesture();
    raceNarrator.setDriverContext(null);
    setActiveCareerPodiumSummary(null);
    setActiveChallenge(null);
    ensureModernSelectedChar();
    setGameMode('quick');
    setTrackBackTarget('char_select');
    setGameState('char_select');
  };

  const handleOpenGarage = () => {
    soundManager.userGesture();
    raceNarrator.setDriverContext(null);
    setActiveCareerPodiumSummary(null);
    setActiveChallenge(null);
    ensureModernSelectedChar();
    setGameMode('quick');
    setTrackBackTarget('char_select');
    setGameState('char_select');
  };

  const handleStartChampionship = () => {
    soundManager.userGesture();
    raceNarrator.setDriverContext(null);
    setActiveCareerPodiumSummary(null);
    setActiveChallenge(null);
    ensureModernSelectedChar(true);
    setGameMode('championship');
    setChampionshipStage(0);
    setChampionshipPodiumStage(0);
    championshipStandingsRef.current = [];
    setChampionshipStandings([]);
    setPodiumChampionshipStandings([]);
    setFinalChampionshipSummary(null);
    championshipRivalIdsRef.current = [];
    setChampionshipRivalIds([]);
    setChampionshipCharId('');
    setChampionshipLaps(3);
    setSelectedLaps(3);
    clearChampionshipProgressFromLocalStorage(currentUser?.id || GUEST_USER_ID);
    setSelectedTrackId(ALL_TRACK_IDS[0] || 'interlagos');
    setGameState('char_select');
  };

  const handleContinueChampionship = () => {
    if (!championshipCharId || championshipRivalIdsRef.current.length === 0) {
      handleStartChampionship();
      return;
    }
    soundManager.userGesture();
    raceNarrator.setDriverContext(null);
    setActiveCareerPodiumSummary(null);
    setActiveChallenge(null);
    setPodiumChampionshipStandings([]);
    setFinalChampionshipSummary(null);
    setGameMode('championship');
    const seasonTracks = ALL_TRACK_IDS.slice(0, championshipLength);
    const safeStage = Math.min(seasonTracks.length - 1, Math.max(0, championshipStage));
    const trackId = seasonTracks[safeStage] || ALL_TRACK_IDS[0] || 'interlagos';
    setChampionshipStage(safeStage);
    setChampionshipPodiumStage(safeStage);
    setSelectedCharId(championshipCharId);
    setSelectedLaps(championshipLaps);
    setSelectedTrackId(trackId);
    beginTrackLoad({
      trackId,
      charId: championshipCharId,
      weatherOverride: selectedWeather !== 'auto' ? selectedWeather : undefined,
      onLoaded: () => startRacePresentation(trackId),
    });
  };

  const handleOpenLegendary = () => {
    soundManager.userGesture();
    raceNarrator.setDriverContext(null);
    setActiveCareerPodiumSummary(null);
    setActiveChallenge(null);
    ensureModernSelectedChar();
    setGameMode('legendary');
    setGameState('legendary_select');
  };

  const handleStartLegendaryChallenge = (challenge: LegendaryChallenge) => {
    soundManager.userGesture();
    raceNarrator.setDriverContext(null);
    setActiveCareerPodiumSummary(null);
    setGameMode('legendary');
    setActiveChallenge(challenge);
    setSelectedTrackId(challenge.trackId);
    const challengeCarId = challenge.carId || selectedCharId;
    beginTrackLoad({
      trackId: challenge.trackId,
      charId: challengeCarId,
      challengeOverride: challenge,
      onLoaded: () => startRacePresentation(challenge.trackId),
    });
  };

  const handleConfirmCharacter = () => {
    soundManager.userGesture();
    if (isStoryEraCarId(selectedCharId) && !effectiveStoryCompleted) {
      showNotification('Complete o Modo História para desbloquear');
      return;
    }
    if (gameMode === 'championship') {
      const chosenCharId = ensureModernSelectedChar(true);
      const effectiveGridSize = resolveEffectiveGridSize(
        settings.gridSize,
        gpuCapsRef.current
      );
      const pilotName =
        customization.driverName?.trim() || resolveCharacterDef(chosenCharId).name;
      const drawnIds = drawChampionshipRivalIds(
        chosenCharId,
        pilotName,
        effectiveGridSize - 1
      );
      championshipRivalIdsRef.current = drawnIds;
      setChampionshipRivalIds(drawnIds);
      championshipStandingsRef.current = [];
      setChampionshipStandings([]);
      setPodiumChampionshipStandings([]);
      setChampionshipCharId(chosenCharId);
      setSelectedLaps(championshipLaps);
      setChampionshipStage(0);
      setChampionshipPodiumStage(0);
      const seasonTracks = ALL_TRACK_IDS.slice(0, championshipLength);
      const trackId = seasonTracks[0] || 'interlagos';
      setSelectedTrackId(trackId);
      beginTrackLoad({
        trackId,
        charId: chosenCharId,
        weatherOverride: selectedWeather !== 'auto' ? selectedWeather : undefined,
        onLoaded: () => startRacePresentation(trackId),
      });
    } else {
      setTrackBackTarget('char_select');
      setGameState('track_select');
    }
  };

  const handleConfirmTrack = () => {
    soundManager.userGesture();
    setActiveChallenge(null);
    beginTrackLoad({
      trackId: selectedTrackId,
      charId: selectedCharId,
      weatherOverride: selectedWeather !== 'auto' ? selectedWeather : undefined,
      onLoaded: () =>
        gameModeRef.current === 'quick'
          ? startPitGaragePresentation(selectedTrackId)
          : startRacePresentation(selectedTrackId),
    });
  };

  const handleStartStoryMode = (forcePrologue = false, chapterIdxOverride?: number) => {
    soundManager.userGesture();
    raceNarrator.setDriverContext(null);
    setActiveCareerPodiumSummary(null);
    setActiveChallenge(null);
    setGameMode('story');
    const requestedIdx =
      typeof chapterIdxOverride === 'number'
        ? Math.max(0, Math.min(storyUnlockedIndex, chapterIdxOverride))
        : storyUnlockedIndex;
    const targetIdx = forcePrologue ? 0 : requestedIdx;
    setActiveStoryChapterIndex(targetIdx);
    if (forcePrologue || (targetIdx === 0 && storyUnlockedIndex === 0)) {
      enterStoryCinematic();
    } else {
      enterChapterCutscene(targetIdx, 'chapter_intro');
    }
  };

  // === MINHA CARREIRA HANDLERS ===
  const handleOpenNewMyCareerCreator = () => {
    soundManager.userGesture();
    setDraftDriver({
      ...DEFAULT_CUSTOM_DRIVER,
      helmet: { ...DEFAULT_CUSTOM_DRIVER.helmet },
      suit: { ...DEFAULT_CUSTOM_DRIVER.suit },
    });
    setIsEditingExistingDriver(false);
    setCreatorHelmetOn(false);
    setCreatorPoseMode('standing');
    setCreatorCameraZoom('full');
    setCreatorZoomScale(1.0);
    setCreatorAutoRotate(false);
    setCreatorPanelCollapsed(false);
    creatorYawRef.current = 0.22;
    creatorPitchRef.current = 0.06;
    setGameState('my_career_creator');
  };

  const handleOpenEditCareerPilot = () => {
    if (!myCareerSave) return;
    soundManager.userGesture();
    setDraftDriver(JSON.parse(JSON.stringify(myCareerSave.driver)));
    setIsEditingExistingDriver(true);
    setCreatorHelmetOn(true);
    setCreatorPoseMode('standing');
    setCreatorCameraZoom('full');
    setCreatorZoomScale(1.0);
    setCreatorAutoRotate(false);
    setCreatorPanelCollapsed(false);
    creatorYawRef.current = 0.22;
    creatorPitchRef.current = 0.06;
    setGameState('my_career_creator');
  };

  const handleConfirmMyCareerCreator = () => {
    soundManager.userGesture();
    if (isEditingExistingDriver && myCareerSave) {
      const updatedSave: MyCareerSave = {
        ...myCareerSave,
        driver: draftDriver,
        driverStandings: myCareerSave.driverStandings.map((r) =>
          r.isPlayer ? { ...r, name: getDriverFullName(draftDriver) } : r
        ),
      };
      persistMyCareer(updatedSave);
      setGameState('my_career_hub');
      return;
    }

    const freshSave = createInitialCareerSave(draftDriver);
    persistMyCareer(freshSave);
    setGameMode('my_career');
    careerIntroTimerRef.current = 5.2;
    setupCareerHubShowroom(freshSave, true);
    soundManager.startMusic('interlagos');
    raceNarrator.setDriverContext({
      fullName: getDriverFullName(freshSave.driver),
      nickname: freshSave.driver.nickname,
      number: freshSave.driver.carNumber,
      nationality: freshSave.driver.nationality,
      tierName: CAREER_TIERS[freshSave.tier].shortName,
      teamName: freshSave.contract.teamName,
      isCustomCareer: true,
    });
    raceNarrator.speak(
      'historical',
      `${getDriverFullName(freshSave.driver)} dá a largada na carreira começando pelo Kart em busca do sonho da Fórmula 1!`,
      { priority: 'high', cooldownMs: 500, speaker: 'INÍCIO DA CARREIRA 3D' }
    );
    setGameState('my_career_intro');
  };

  const launchCareerSession = useCallback(
    (session: 'practice' | 'qualifying' | 'race', saveToUse?: MyCareerSave) => {
      const save = saveToUse || myCareerSave;
      if (!save) return;
      soundManager.userGesture();

      const tierInfo = CAREER_TIERS[save.tier];
      const team = getTeamById(save.contract.teamId);
      const trackId = save.calendarTrackIds[save.currentRoundIndex] || 'interlagos';
      const playerCharDef = buildCareerPlayerCharDef(save);
      const rivals = buildCareerRivalsCharDefs(save);

      setGameMode('my_career');
      setActiveChallenge(null);
      setActiveCareerSession(session);
      setActiveCareerPodiumSummary(null);
      setSelectedTrackId(trackId);
      setSelectedCharId(playerCharDef.id);

      raceNarrator.setDriverContext({
        fullName: getDriverFullName(save.driver),
        nickname: save.driver.nickname,
        number: save.driver.carNumber,
        nationality: save.driver.nationality,
        tierName: tierInfo.shortName,
        teamName: team.name,
        isCustomCareer: true,
      });

      const customizationOverride: CarCustomization = buildCareerCarCustomization(
        save,
        customization.setupPreset
      );

      beginTrackLoad({
        trackId,
        charId: playerCharDef.id,
        careerOverride: {
          playerCharDef,
          driverProfile: save.driver,
          driverAttributes: save.attributes,
          categoryTier: save.tier,
          rivals,
          rivalStates: save.rivalries,
          laps: session === 'race' ? tierInfo.lapsPerRace : 1,
          startPosition: session === 'race' ? save.qualifyingGridPos : 1,
          difficulty: tierInfo.difficulty,
          customizationOverride,
          sessionType: session,
        },
        onLoaded: () => {
          if (session === 'race') {
            startPitGaragePresentation(
              trackId,
              `${getDriverFullName(save.driver)}, carro número ${save.driver.carNumber}, larga da ${save.qualifyingGridPos}ª posição na ${tierInfo.name}!`
            );
          } else {
            startRaceCountdown(trackId);
          }
        },
      });
    },
    [
      myCareerSave,
      customization.setupPreset,
      beginTrackLoad,
      startPitGaragePresentation,
      startRaceCountdown,
    ]
  );

  const handleLaunchStoryChapterRace = (chapterIdxOverride?: number) => {
    soundManager.userGesture();
    const targetIdx =
      typeof chapterIdxOverride === 'number' ? chapterIdxOverride : activeStoryChapterIndex;
    const chapter = STORY_CHAPTERS[targetIdx];
    if (!chapter) return;
    raceNarrator.stopAll();
    raceNarrator.setDriverContext(null);
    setActiveChallenge(null);
    activeStoryChapterIndexRef.current = targetIdx;
    setActiveStoryChapterIndex(targetIdx);
    setSelectedCharId(chapter.carId);
    setSelectedTrackId(chapter.trackId);
    raceNarrator.prewarmStoryChapter(chapter.id);
    beginTrackLoad({
      trackId: chapter.trackId,
      charId: chapter.carId,
      storyChapterOverride: chapter,
      onLoaded: () =>
        startPitGaragePresentation(chapter.trackId, chapter.historicalCommentary?.[0]),
    });
  };

  const handleNextTrackFromPodium = () => {
    soundManager.userGesture();
    if (gameMode === 'my_career' && myCareerSave) {
      if (activeCareerSession === 'practice') {
        launchCareerSession('qualifying', myCareerSave);
      } else if (activeCareerSession === 'qualifying') {
        launchCareerSession('race', myCareerSave);
      } else if (myCareerSave.seasonSummaryPending && finalChampionshipSummary) {
        enterSeasonEndCinematic();
      } else {
        soundManager.stopEngineSound();
        soundManager.stopMusic();
        setActiveCareerPodiumSummary(null);
        setGameState('my_career_hub');
        if (myCareerSave.hasUnreadRivalMessages && !myCareerSave.pendingCelebration) {
          setShowRivalSocialOverlay(true);
        }
      }
      return;
    }

    if (gameMode === 'story') {
      if (storyLastRaceSucceededRef.current) {
        enterChapterCutscene(activeStoryChapterIndex, 'chapter_conclusion');
      } else {
        enterPaddockHub(activeStoryChapterIndex);
      }
    } else if (gameMode === 'legendary') {
      setActiveChallenge(null);
      setGameState('legendary_select');
    } else if (gameMode === 'championship') {
      const seasonTracks = ALL_TRACK_IDS.slice(0, championshipLength);
      const nextStage = championshipPodiumStage + 1;
      if (nextStage < seasonTracks.length) {
        setChampionshipStage(nextStage);
        setChampionshipPodiumStage(nextStage);
        setPodiumChampionshipStandings([]);
        const nextTrackId = seasonTracks[nextStage];
        const champCar = championshipCharId || ensureModernSelectedChar(true);
        setSelectedCharId(champCar);
        setSelectedLaps(championshipLaps);
        setSelectedTrackId(nextTrackId);
        beginTrackLoad({
          trackId: nextTrackId,
          charId: champCar,
          weatherOverride: selectedWeather !== 'auto' ? selectedWeather : undefined,
          onLoaded: () => startRacePresentation(nextTrackId),
        });
      } else {
        soundManager.stopEngineSound();
        soundManager.startMusic('menu_garage');
        raceNarrator.stopAll();
        setGameState('championship_final');
      }
    } else {
      setGameState('track_select');
    }
  };

  const handleRestartRace = () => {
    soundManager.userGesture();
    raceNarrator.stopAll();
    if (gameMode === 'my_career' && myCareerSave) {
      launchCareerSession(activeCareerSession, myCareerSave);
      return;
    }
    const storyChap = gameMode === 'story' ? STORY_CHAPTERS[activeStoryChapterIndex] : null;
    const restartCharId =
      gameMode === 'legendary' && activeChallenge?.carId
        ? activeChallenge.carId
        : selectedCharId;
    const restartWeather =
      gameMode === 'story' || gameMode === 'legendary'
        ? undefined
        : lastRaceLoadParamsRef.current?.weatherOverride ??
          (selectedWeather !== 'auto' ? selectedWeather : undefined);
    beginTrackLoad({
      trackId: selectedTrackId,
      charId: restartCharId,
      challengeOverride: activeChallenge,
      storyChapterOverride: storyChap,
      weatherOverride: restartWeather,
      onLoaded: () => startRaceCountdown(selectedTrackId),
    });
  };

  const handleWatchReplay = () => {
    soundManager.userGesture();
    if (podiumCeremonyRef.current && physicsEngineRef.current) {
      podiumCeremonyRef.current.restoreCarsForReplay(physicsEngineRef.current);
    }
    replayIndexRef.current = 0;
    setReplayPlaying(true);
    setReplayProgress(0);
    setGameState('replay');
  };

  const handleBackToMenu = () => {
    cancelTrackLoadTimers();
    clearPitGridFadeTimers();
    trackLoadTokenRef.current += 1;
    trackLoadFinishCbRef.current = null;
    setTrackLoadState(null);
    soundManager.userGesture();
    soundManager.stopEngineSound();
    soundManager.startMusic('menu_garage');
    raceNarrator.stopAll();
    raceNarrator.setDriverContext(null);
    setActiveCareerPodiumSummary(null);
    setShowRivalSocialOverlay(false);
    setActiveChallenge(null);
    setPodiumChampionshipStandings([]);
    setFinalChampionshipSummary(null);
    clearWorldScenes(true);
    const menuCharId = ensureModernSelectedChar();
    if (!isLowSpecOrMobileMenu) {
      setupMenuGarage(menuCharId, customization);
    } else if (sceneRef.current) {
      sceneRef.current.background = new THREE.Color('#05070c');
    }
    setGameState('menu');
  };

  const activeCareerCharDef =
    gameMode === 'my_career' && myCareerSave ? buildCareerPlayerCharDef(myCareerSave) : null;
  const selectedCharacter =
    activeCareerCharDef ||
    (gameMode === 'legendary' && activeChallenge?.carId
      ? resolveCharacterDef(activeChallenge.carId)
      : resolveCharacterDef(selectedCharId));
  const activeStoryChapter =
    gameMode === 'story' ? STORY_CHAPTERS[activeStoryChapterIndex] || null : null;

  const resetClientSessionState = useCallback(() => {
    if (syncTimeoutRef.current) {
      clearTimeout(syncTimeoutRef.current);
      syncTimeoutRef.current = null;
    }
    soundManager.stopEngineSound();
    soundManager.stopMusic();
    raceNarrator.stopAll();
    raceNarrator.setDriverContext(null);
    setActiveCareerPodiumSummary(null);
    setShowRivalSocialOverlay(false);
    setActiveChallenge(null);
    clearWorldScenes(false);
    setShowAccountModal(false);
    setShowSettings(false);
    setShowHowToPlay(false);
    setShowTrophies(false);
    hydratedUserIdRef.current = null;
    setCurrentUser(null);
    setLastSyncedAt(null);
    setMyCareerSave(null);
    setStoryUnlockedIndex(0);
    setStoryCompleted(false);
    setStoryChaptersProgress({});
    writeStoryCompletedToStorage(false);
    setStoryUnlockBannerText(null);
    unlockedTrophiesRef.current = [];
    setUnlockedTrophies([]);
    setRecords({});
    setUnlockedTracks(ALL_TRACK_IDS);
    setUnlockedCars(BASE_CAR_IDS);
    setSelectedCharId('nitro_f1_26');
    championshipStandingsRef.current = [];
    setChampionshipStandings([]);
    setPodiumChampionshipStandings([]);
    setFinalChampionshipSummary(null);
    championshipRivalIdsRef.current = [];
    setChampionshipRivalIds([]);
    setChampionshipStage(0);
    setChampionshipPodiumStage(0);
    setChampionshipLength(6);
    setChampionshipCharId('');
    setChampionshipLaps(3);
    setSettings(DEFAULT_SETTINGS);
    setCustomization(DEFAULT_CUSTOMIZATION);
    setGameState('menu');
  }, [clearWorldScenes]);

  const handleResetProgress = useCallback(() => {
    writeStoryCompletedToStorage(false);
    setStoryCompleted(false);
    setStoryChaptersProgress({});
    setUnlockAllOverride(false);
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('unlockAll')) {
        url.searchParams.delete('unlockAll');
        window.history.replaceState({}, '', url.toString());
      }
    } catch {
      // Ignore history errors in restricted contexts
    }
    setStoryUnlockBannerText(null);
    setStoryUnlockedIndex(0);
    setActiveStoryChapterIndex(0);
    unlockedTrophiesRef.current = [];
    setUnlockedTrophies([]);
    setUnlockedCars(BASE_CAR_IDS);
    setRecords({});
    championshipStandingsRef.current = [];
    setChampionshipStandings([]);
    setPodiumChampionshipStandings([]);
    setFinalChampionshipSummary(null);
    championshipRivalIdsRef.current = [];
    setChampionshipRivalIds([]);
    setChampionshipStage(0);
    setChampionshipPodiumStage(0);
    setChampionshipLength(6);
    setChampionshipCharId('');
    setChampionshipLaps(3);
    clearChampionshipProgressFromLocalStorage(currentUserRef.current?.id || GUEST_USER_ID);
    setMyCareerSave(null);
    if (isStoryEraCarId(selectedCharId)) {
      const fallbackCar = CHARACTERS[0];
      setSelectedCharId(fallbackCar.id);
      if (gameState === 'char_select') {
        setupShowroom(fallbackCar.id, customization);
      } else if (gameState === 'menu') {
        setupMenuGarage(fallbackCar.id, customization);
      }
    }
    showNotification('Progresso resetado com sucesso');
  }, [
    selectedCharId,
    gameState,
    customization,
    setupShowroom,
    setupMenuGarage,
    showNotification,
  ]);

  const handleLogout = useCallback(async () => {
    soundManager.userGesture();
    if (currentUser && hydratedUserIdRef.current === currentUser.id) {
      try {
        await saveAccountProgress(currentUser.id, buildCurrentPayload());
      } catch {
        // Ignore network errors during logout flush
      }
    }
    await logoutAccount();
    resetClientSessionState();
  }, [currentUser, buildCurrentPayload, resetClientSessionState]);

  const handleAuthenticatedUser = useCallback(
    async (user: UserAccount) => {
      await hydrateAccount(user);
      setAuthChecked(true);
    },
    [hydrateAccount]
  );

  return (
    <div className="relative w-screen h-screen w-[100dvw] h-[100dvh] overflow-hidden bg-slate-950 font-sans select-none">
      <MobileLandscapeGuard />
      <div
        ref={containerRef}
        onPointerDown={(e) => {
          if (gameState === 'my_career_creator' || gameState === 'char_select') {
            showroomDragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
            if (gameState === 'char_select' && carAutoRotate) {
              setCarAutoRotate(false);
            }
            if (gameState === 'my_career_creator' && creatorAutoRotate) {
              setCreatorAutoRotate(false);
            }
          }
        }}
        onPointerMove={(e) => {
          if (!showroomDragRef.current.active) return;
          const dx = e.clientX - showroomDragRef.current.lastX;
          const dy = e.clientY - showroomDragRef.current.lastY;
          showroomDragRef.current.lastX = e.clientX;
          showroomDragRef.current.lastY = e.clientY;
          if (gameState === 'my_career_creator') {
            creatorYawRef.current += dx * 0.014;
            creatorPitchRef.current = THREE.MathUtils.clamp(
              creatorPitchRef.current + dy * 0.006,
              -0.22,
              0.45
            );
          } else if (gameState === 'char_select') {
            carYawRef.current += dx * 0.013;
            carPitchRef.current = THREE.MathUtils.clamp(
              carPitchRef.current + dy * 0.006,
              -0.05,
              0.58
            );
          }
        }}
        onPointerUp={() => {
          showroomDragRef.current.active = false;
        }}
        onPointerLeave={() => {
          showroomDragRef.current.active = false;
        }}
        onWheel={(e) => {
          if (gameState === 'my_career_creator') {
            setCreatorZoomScale((prev) =>
              Number(THREE.MathUtils.clamp(prev - e.deltaY * 0.001, 0.65, 1.65).toFixed(2))
            );
          } else if (gameState === 'char_select') {
            setCarZoomScale((prev) =>
              Number(THREE.MathUtils.clamp(prev - e.deltaY * 0.001, 0.65, 1.65).toFixed(2))
            );
          }
        }}
        className={`absolute inset-0 w-full h-full z-0 ${
          gameState === 'my_career_creator' || gameState === 'char_select'
            ? 'cursor-grab active:cursor-grabbing touch-none'
            : ''
        }`}
      />

      {authChecked && settings.graphicsQuality !== 'very_low' && (
        <div
          key={
            gameState === 'paused' ||
            gameState === 'racing' ||
            gameState === 'countdown' ||
            gameState === 'pit_test'
              ? `${gameMode}_on_track`
              : gameState
          }
          aria-hidden="true"
          className="screen-curtain-dissolve opacity-0 pointer-events-none absolute inset-0 z-[25] bg-[#04070f]"
        />
      )}

      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-[55] bg-[#04070f] transition-opacity duration-300 ${
          gridFadeAlpha > 0 ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {webglLost && (
        <div className="absolute inset-0 z-[60] flex flex-col items-center justify-center bg-[#04070f]/95 text-center p-6 pointer-events-auto">
          <div className="font-mono text-xs tracking-[0.26em] text-amber-400 uppercase mb-2">
            Motor WebGL
          </div>
          <div className="font-display text-xl sm:text-2xl font-black text-white uppercase">
            Contexto 3D restaurando...
          </div>
          <p className="text-xs text-slate-400 mt-2 max-w-sm">
            Aguarde um instante enquanto os buffers de vídeo são realocados com segurança.
          </p>
        </div>
      )}

      {showOpeningCinematic && (
        <OpeningCinematicOverlay
          frameState={openingFrameState}
          isMobile={isMobileDevice}
          isMuted={settings.muted}
          onToggleMute={() => {
            soundManager.userGesture();
            updateSettings({ muted: !settings.muted });
          }}
          onSkip={finishOpeningCinematic}
        />
      )}

      {!authChecked && !showOpeningCinematic && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#04070f]/95 text-center p-6">
          <GameLogo size="large" animated className="mb-4" />
          <div className="font-display text-xl sm:text-2xl font-black text-white uppercase">
            Verificando Licença de Piloto...
          </div>
        </div>
      )}

      {authChecked && !currentUser && !showOpeningCinematic && (
        <AuthScreen onAuthenticated={handleAuthenticatedUser} />
      )}

      {authChecked && currentUser && !showOpeningCinematic && gameState === 'menu' && (
        <MainMenu
          currentUser={currentUser}
          onOpenAccount={() => setShowAccountModal(true)}
          onLogout={handleLogout}
          onCareerModes={() => {
            soundManager.userGesture();
            setGameState('career_modes');
          }}
          onMyCareer={() => {
            soundManager.userGesture();
            if (myCareerSave) {
              setGameMode('my_career');
              setGameState('my_career_hub');
            } else {
              handleOpenNewMyCareerCreator();
            }
          }}
          onStoryMode={() => handleStartStoryMode(false)}
          storyChapterIndex={storyUnlockedIndex}
          myCareerLabel={
            myCareerSave
              ? `${CAREER_TIERS[myCareerSave.tier].shortName.toUpperCase()} · ${myCareerSave.driver.firstName.toUpperCase()}`
              : 'NOVO PILOTO'
          }
          selectedCarName={(() => {
            const menuCar = resolveCharacterDef(selectedCharId);
            return `${menuCar.teamName} · ${menuCar.name}`;
          })()}
          playerLevelLabel={
            myCareerSave
              ? `Nível ${Math.max(
                  1,
                  (myCareerSave.seasonNumber - 1) * 2 + unlockedTrophies.length + 1
                )} · ${CAREER_TIERS[myCareerSave.tier].shortName}`
              : `Nível ${Math.max(1, unlockedTrophies.length + storyUnlockedIndex + 1)}`
          }
          isLowSpecOrMobile={isLowSpecOrMobileMenu}
          appVersion="1.0.0"
          onQuickRace={handleStartQuickRace}
          onGarage={handleOpenGarage}
          onSelectTracks={() => {
            soundManager.userGesture();
            raceNarrator.setDriverContext(null);
            setGameMode('quick');
            setTrackBackTarget('menu');
            setGameState('track_select');
          }}
          onChampionship={handleStartChampionship}
          onContinueChampionship={handleContinueChampionship}
          championshipResumeInfo={
            championshipCharId &&
            championshipRivalIds.length > 0 &&
            championshipStage < championshipLength
              ? {
                  stageNumber: Math.min(championshipLength, championshipStage + 1),
                  totalStages: championshipLength,
                }
              : null
          }
          onLegendary={handleOpenLegendary}
          onTrophies={() => setShowTrophies(true)}
          onHowToPlay={() => setShowHowToPlay(true)}
          onOptions={() => setShowSettings(true)}
          onCredits={() => setShowCredits(true)}
          musicVolume={settings.musicVolume}
          isMuted={settings.muted}
          onToggleMute={() => {
            soundManager.userGesture();
            updateSettings({ muted: !settings.muted });
          }}
          onChangeMusicVolume={(vol) => {
            soundManager.userGesture();
            updateSettings({ musicVolume: vol, muted: vol > 0 ? false : settings.muted });
          }}
          unlockedCount={unlockedTracks.length}
          totalTracks={ALL_TRACK_IDS.length}
          trophyCount={unlockedTrophies.length}
          totalTrophies={TROPHIES.length}
          difficulty={settings.difficulty}
          onSelectDifficulty={(d) => updateSettings({ difficulty: d })}
        />
      )}

      {gameState === 'career_modes' && (
        <CareerModesModal
          storyUnlockedIndex={storyUnlockedIndex}
          storyChaptersProgress={storyChaptersProgress}
          myCareerSave={myCareerSave}
          unlockedTrophies={unlockedTrophies}
          onContinueSennaStory={(chapterIdx) => handleStartStoryMode(false, chapterIdx)}
          onRestartSennaStory={() => handleStartStoryMode(true)}
          onContinueMyCareer={() => {
            soundManager.userGesture();
            setGameMode('my_career');
            setGameState('my_career_hub');
          }}
          onNewMyCareer={handleOpenNewMyCareerCreator}
          onBack={() => setGameState('menu')}
        />
      )}

      {gameState === 'my_career_creator' && (
        <MyCareerCreator
          driver={draftDriver}
          helmetOn={creatorHelmetOn}
          poseMode={creatorPoseMode}
          cameraZoom={creatorCameraZoom}
          zoomScale={creatorZoomScale}
          autoRotate={creatorAutoRotate}
          panelCollapsed={creatorPanelCollapsed}
          isEditingExisting={isEditingExistingDriver}
          onChangeDriver={setDraftDriver}
          onToggleHelmet={setCreatorHelmetOn}
          onChangePoseMode={setCreatorPoseMode}
          onChangeZoom={(preset) => {
            setCreatorCameraZoom(preset);
            setCreatorZoomScale(1.0);
          }}
          onChangeZoomScale={setCreatorZoomScale}
          onToggleAutoRotate={() => setCreatorAutoRotate((v) => !v)}
          onTogglePanelCollapsed={() => setCreatorPanelCollapsed((v) => !v)}
          onRotateYaw={(deltaRad) => {
            setCreatorAutoRotate(false);
            creatorYawRef.current += deltaRad;
          }}
          onResetCamera={() => {
            setCreatorAutoRotate(false);
            creatorYawRef.current = 0.22;
            creatorPitchRef.current = 0.06;
            setCreatorCameraZoom('full');
            setCreatorZoomScale(1.0);
          }}
          onConfirm={handleConfirmMyCareerCreator}
          onCancel={() => setGameState(isEditingExistingDriver ? 'my_career_hub' : 'career_modes')}
        />
      )}

      {gameState === 'my_career_intro' && myCareerSave && (
        <div className="screen-fade-enter absolute inset-0 z-40 flex flex-col justify-between p-5 sm:p-10 pointer-events-none select-none bg-gradient-to-t from-[#04070f]/92 via-transparent to-[#04070f]/82">
          <div className="flex justify-between items-start gap-3">
            <div className="bg-[#080c15]/95 border border-white/15 px-5 py-3.5 rounded-2xl shadow-2xl">
              <div className="font-mono text-[11px] font-bold tracking-[0.2em] text-cyan-400 uppercase">
                {myCareerSave.seasonNumber === 1
                  ? `Início da Carreira · ${myCareerSave.driver.nationality}`
                  : `Temporada ${myCareerSave.seasonNumber} · ${CAREER_TIERS[myCareerSave.tier].shortName}`}
              </div>
              <div className="font-display text-2xl sm:text-3xl font-black text-white uppercase mt-0.5">
                {getDriverFullName(myCareerSave.driver)}{' '}
                <span className="font-mono text-amber-400">#{myCareerSave.driver.carNumber}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setGameState('my_career_hub')}
              className="pointer-events-auto min-h-[44px] px-5 py-2.5 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display font-black text-xs uppercase rounded-xl flex items-center gap-2 shadow-xl transition-colors"
            >
              <SkipForward className="w-4 h-4" /> Entrar no Paddock
            </button>
          </div>

          <div className="max-w-2xl bg-[#080c15]/95 border border-white/15 rounded-2xl p-5 shadow-2xl">
            <div className="font-display text-xs font-black text-amber-400 uppercase tracking-widest mb-1.5">
              {myCareerSave.seasonNumber === 1
                ? 'Assinatura de Contrato & Estreia na Base'
                : myCareerSave.tier === 'f1'
                ? `Contrato Assinado · Apresentação na Fórmula 1 · ${myCareerSave.contract.teamName}`
                : `Assinatura & Apresentação Oficial · ${myCareerSave.contract.teamName}`}
            </div>
            <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
              {myCareerSave.seasonNumber === 1
                ? `Aos ${myCareerSave.currentAge} anos, ${getDriverFullName(myCareerSave.driver)} assina com a equipe ${myCareerSave.contract.teamName}. Mostre ritmo em cada treino, classificação e corrida para escalar da base até a elite da Fórmula 1.`
                : `Novo vínculo assinado com a ${myCareerSave.contract.teamName} na ${CAREER_TIERS[myCareerSave.tier].name}. Como ${myCareerSave.contract.role} ao lado de ${getTeamById(myCareerSave.contract.teamId).teammateName}, o carro #${myCareerSave.driver.carNumber} entra na garagem com meta P${myCareerSave.contract.targetPosition} ou melhor.`}
            </p>
          </div>
        </div>
      )}

      {authChecked && currentUser && gameState === 'my_career_hub' && myCareerSave && (
        <MyCareerHub
          save={myCareerSave}
          setupPreset={customization.setupPreset}
          leaderboardRows={careerLeaderboardRows}
          leaderboardLoading={leaderboardLoading}
          isGuestUser={Boolean(currentUser.isGuest)}
          onRefreshLeaderboard={() => {
            void refreshLeaderboard();
          }}
          onSelectSetup={(preset) => updateCustomization({ setupPreset: preset })}
          onLaunchSession={(session) => launchCareerSession(session)}
          onSimulatePractice={() => {
            const updated: MyCareerSave = {
              ...myCareerSave,
              practiceCompleted: true,
              currentSession: 'qualifying',
            };
            persistMyCareer(updated);
          }}
          onRequestPreRaceInterview={() => {
            const tId = myCareerSave.calendarTrackIds[myCareerSave.currentRoundIndex] || 'interlagos';
            const theme = TRACK_THEMES[tId] || TRACK_THEMES.interlagos;
            persistMyCareer({
              ...myCareerSave,
              preRaceInterviewDoneRound: myCareerSave.currentRoundIndex,
              pendingEvent: generatePreRaceInterview(myCareerSave, theme.name, theme.weather || 'clear'),
            });
          }}
          onRequestEngineerBriefing={() => {
            const tId = myCareerSave.calendarTrackIds[myCareerSave.currentRoundIndex] || 'interlagos';
            const theme = TRACK_THEMES[tId] || TRACK_THEMES.interlagos;
            persistMyCareer({
              ...myCareerSave,
              pendingEvent: generateEngineerPreRaceBriefing(
                myCareerSave,
                theme.name,
                theme.weather || 'clear'
              ),
            });
          }}
          onAnswerEvent={(choice: CareerEventChoice) => {
            const fullName = getDriverFullName(myCareerSave.driver);
            const updatedRivals = choice.rivalTensionDelta
              ? myCareerSave.rivalries.map((r, i) =>
                  i === 0
                    ? {
                        ...r,
                        tension: Math.min(100, Math.max(5, r.tension + (choice.rivalTensionDelta || 0))),
                      }
                    : r
                )
              : myCareerSave.rivalries;
            const { updated: afterXp } = grantCareerXp(
              {
                ...myCareerSave,
                reputation: myCareerSave.reputation + choice.reputationDelta,
                teamMorale: Math.min(100, Math.max(10, myCareerSave.teamMorale + choice.teamMoraleDelta)),
                skillPoints: myCareerSave.skillPoints + (choice.xpBonus || 0),
                credits: (myCareerSave.credits || 0) + (choice.creditsDelta || 0),
                totalEarningsCredits:
                  (myCareerSave.totalEarningsCredits || 0) + Math.max(0, choice.creditsDelta || 0),
                rivalries: updatedRivals,
                pendingEvent: null,
                newsFeed: [
                  {
                    id: `news_evt_${Date.now()}`,
                    season: myCareerSave.seasonNumber,
                    round: myCareerSave.currentRoundIndex + 1,
                    category: 'imprensa',
                    headline: choice.newsReaction,
                    body: `${fullName} respondeu à imprensa e movimentou os bastidores da ${myCareerSave.contract.teamName}.`,
                  },
                  ...myCareerSave.newsFeed.slice(0, 16),
                ],
              },
              20
            );
            persistMyCareer(afterXp);
          }}
          onUpgradeAttribute={(key: keyof DriverAttributes) => {
            if (myCareerSave.skillPoints <= 0) return;
            const tierOrder = CAREER_TIERS[myCareerSave.tier].order;
            const cap = Math.min(99, 62 + tierOrder * 7 + Math.min(10, (myCareerSave.seasonNumber - 1) * 2));
            if (myCareerSave.attributes[key] >= cap) return;
            persistMyCareer({
              ...myCareerSave,
              skillPoints: myCareerSave.skillPoints - 1,
              attributes: {
                ...myCareerSave.attributes,
                [key]: myCareerSave.attributes[key] + 1,
              },
            });
          }}
          onUpgradeCarPart={(partKey) => {
            const currentUpgrades = myCareerSave.carUpgrades || {
              aero: 0,
              powerUnit: 0,
              chassis: 0,
              braking: 0,
            };
            const currentLvl = currentUpgrades[partKey] ?? 0;
            if (currentLvl >= 4) return;
            const cost = getCarUpgradeCost(myCareerSave.tier, partKey, currentLvl);
            if ((myCareerSave.credits || 0) < cost) return;
            const partDef = CAREER_CAR_UPGRADES.find((u) => u.key === partKey);
            const nextLevel = currentLvl + 1;
            const nextSave: MyCareerSave = {
              ...myCareerSave,
              credits: (myCareerSave.credits || 0) - cost,
              teamMorale: Math.min(100, myCareerSave.teamMorale + 4),
              carUpgrades: {
                ...currentUpgrades,
                [partKey]: nextLevel,
              },
              notifications: [
                {
                  id: `notif_upgrade_${partKey}_${Date.now()}`,
                  season: myCareerSave.seasonNumber,
                  round: myCareerSave.currentRoundIndex + 1,
                  type: 'premio' as const,
                  title: `Upgrade Instalado · ${partDef?.shortLabel || partKey} Nv.${nextLevel}`,
                  message: `Pacote ${partDef?.label || partKey} atualizado para o nível ${nextLevel}/4 por ${formatCredits(cost)}.`,
                  read: false,
                  createdAt: new Date().toISOString(),
                },
                ...(myCareerSave.notifications || []),
              ].slice(0, 30),
            };
            persistMyCareer(nextSave);
            setupCareerHubShowroom(nextSave, false);
          }}
          onBuySimulatorTraining={() => {
            const cost = SIMULATOR_TRAINING_COST_BY_TIER[myCareerSave.tier];
            if ((myCareerSave.credits || 0) < cost) return;
            const { updated: afterXp } = grantCareerXp(
              {
                ...myCareerSave,
                credits: (myCareerSave.credits || 0) - cost,
                skillPoints: myCareerSave.skillPoints + 1,
                teamMorale: Math.min(100, myCareerSave.teamMorale + 8),
                notifications: [
                  {
                    id: `notif_sim_${Date.now()}`,
                    season: myCareerSave.seasonNumber,
                    round: myCareerSave.currentRoundIndex + 1,
                    type: 'premio' as const,
                    title: 'Treino Extra no Simulador',
                    message: `Investimento de ${formatCredits(cost)} gerou +1 PT de Evolução e +8% Moral da Equipe.`,
                    read: false,
                    createdAt: new Date().toISOString(),
                  },
                  ...(myCareerSave.notifications || []),
                ].slice(0, 30),
              },
              35
            );
            persistMyCareer(afterXp);
          }}
          onSelectSponsor={(sponsor: CareerSponsorDeal) => {
            const fullName = getDriverFullName(myCareerSave.driver);
            persistMyCareer({
              ...myCareerSave,
              activeSponsor: sponsor,
              notifications: [
                {
                  id: `notif_sp_${sponsor.id}_${Date.now()}`,
                  season: myCareerSave.seasonNumber,
                  round: myCareerSave.currentRoundIndex + 1,
                  type: 'patrocinador' as const,
                  title: `Novo Patrocinador: ${sponsor.name}`,
                  message: `Bônus ativo de +${formatCredits(sponsor.raceBonusCredits)} por corrida e +${sponsor.reputationBonusPct}% de reputação.`,
                  read: false,
                  createdAt: new Date().toISOString(),
                },
                ...(myCareerSave.notifications || []),
              ].slice(0, 30),
              newsFeed: [
                {
                  id: `news_sp_${Date.now()}`,
                  season: myCareerSave.seasonNumber,
                  round: myCareerSave.currentRoundIndex + 1,
                  category: 'patrocinador' as const,
                  headline: `${sponsor.name} fecha patrocínio oficial com ${fullName}`,
                  body: `A marca estampará os boxes de ${fullName} (${myCareerSave.driver.nationality}) nesta fase da ${CAREER_TIERS[myCareerSave.tier].shortName}.`,
                },
                ...myCareerSave.newsFeed.slice(0, 16),
              ],
            });
          }}
          onMarkNotificationsRead={() => {
            persistMyCareer({
              ...myCareerSave,
              notifications: (myCareerSave.notifications || []).map((n) => ({ ...n, read: true })),
            });
          }}
          onRenewCurrentContract={(offer: ContractOffer) => {
            const bonus = Math.round((offer.signingBonusCredits || 0) * 0.5);
            const fullName = getDriverFullName(myCareerSave.driver);
            persistMyCareer({
              ...myCareerSave,
              credits: (myCareerSave.credits || 0) + bonus,
              totalEarningsCredits: (myCareerSave.totalEarningsCredits || 0) + bonus,
              teamMorale: Math.min(100, myCareerSave.teamMorale + 10),
              contract: {
                ...myCareerSave.contract,
                role: offer.role,
                seasonsRemaining: offer.seasons,
                targetPosition: offer.targetPosition,
                raceWinBonusCredits: offer.raceWinBonusCredits,
                podiumBonusCredits: offer.podiumBonusCredits,
                clausesText: offer.clausesText,
              },
              notifications: [
                {
                  id: `notif_renew_${Date.now()}`,
                  season: myCareerSave.seasonNumber,
                  round: myCareerSave.currentRoundIndex + 1,
                  type: 'contrato' as const,
                  title: `Contrato Renovado · ${offer.teamName}`,
                  message: `Vínculo estendido por ${offer.seasons} temporada(s) como ${offer.role} (+${formatCredits(bonus)}).`,
                  read: false,
                  createdAt: new Date().toISOString(),
                },
                ...(myCareerSave.notifications || []),
              ].slice(0, 30),
              newsFeed: [
                {
                  id: `news_renew_${Date.now()}`,
                  season: myCareerSave.seasonNumber,
                  round: myCareerSave.currentRoundIndex + 1,
                  category: 'contrato' as const,
                  headline: `${fullName} renova contrato antecipadamente com a ${offer.teamName}`,
                  body: `As partes fecharam acordo de ${offer.seasons} temporada(s) com meta P${offer.targetPosition} ou melhor.`,
                },
                ...myCareerSave.newsFeed.slice(0, 16),
              ],
            });
          }}
          onAcceptContractOffer={(offer: ContractOffer) => {
            const firstF1SeasonNow = offer.tier === 'f1' && !myCareerSave.milestones.firstF1Season;
            const nextSave = startNewSeasonWithOffer(myCareerSave, offer);
            if (firstF1SeasonNow) {
              nextSave.pendingCelebration = buildCareerCelebration(nextSave, { firstF1SeasonNow: true });
              raceNarrator.speakCareerMilestone(
                'first_f1_season',
                getDriverFullName(nextSave.driver),
                CAREER_TIERS.f1.shortName
              );
            } else {
              raceNarrator.speak(
                'historical',
                `${getDriverFullName(nextSave.driver)} apresenta o novo carro da ${nextSave.contract.teamName} para a temporada ${nextSave.seasonNumber}!`,
                { priority: 'high', cooldownMs: 500, speaker: 'NOVA TEMPORADA' }
              );
            }
            persistMyCareer(nextSave);
            careerIntroTimerRef.current = 5.2;
            setupCareerHubShowroom(nextSave, true);
            setGameState('my_career_intro');
          }}
          onOpenSeasonFinalScreen={() => {
            soundManager.userGesture();
            soundManager.stopEngineSound();
            soundManager.startMusic('menu_garage');
            setFinalChampionshipSummary(
              buildCareerSeasonFinalSummary(myCareerSave, unlockedTrophies)
            );
            setGameState('championship_final');
          }}
          onOpenRivalSocial={() => setShowRivalSocialOverlay(true)}
          onOpenCustomizePilot={handleOpenEditCareerPilot}
          onBackMenu={handleBackToMenu}
        />
      )}

      {authChecked &&
        currentUser &&
        gameState === 'my_career_hub' &&
        myCareerSave?.pendingCelebration && (
          <CareerCelebrationModal
            celebration={myCareerSave.pendingCelebration}
            save={myCareerSave}
            onClose={() => {
              persistMyCareer({
                ...myCareerSave,
                pendingCelebration: null,
              });
              if (myCareerSave.hasUnreadRivalMessages) {
                setShowRivalSocialOverlay(true);
              }
            }}
          />
        )}

      {authChecked &&
        currentUser &&
        showRivalSocialOverlay &&
        myCareerSave &&
        (gameState === 'my_career_hub' || gameState === 'podium') && (
          <RivalSocialOverlay
            save={myCareerSave}
            onSelectDialogue={(threadId, choiceId) => {
              const updated = applyRivalDialogueResponse(myCareerSave, threadId, choiceId);
              persistMyCareer(updated);
            }}
            onClose={() => {
              setShowRivalSocialOverlay(false);
              if (myCareerSave.hasUnreadRivalMessages) {
                persistMyCareer({
                  ...myCareerSave,
                  hasUnreadRivalMessages: false,
                });
              }
            }}
          />
        )}

      {gameState === 'story_cinematic' && (
        <StoryOverlay
          mode="cinematic"
          cinematicPhase={storyCinematicPhase}
          prologueAct={STORY_PROLOGUE_ACTS[prologueActIndex]}
          prologueActIndex={prologueActIndex}
          totalPrologueActs={STORY_PROLOGUE_ACTS.length}
          chapter={STORY_CHAPTERS[activeStoryChapterIndex]}
          totalChapters={STORY_CHAPTERS.length}
          chapterBeat={
            storyCinematicPhase === 'chapter_conclusion'
              ? STORY_CHAPTERS[activeStoryChapterIndex]?.conclusionScenes[storyBeatIndex]
              : STORY_CHAPTERS[activeStoryChapterIndex]?.introScenes[storyBeatIndex]
          }
          chapterBeatIndex={storyBeatIndex}
          totalChapterBeats={
            storyCinematicPhase === 'chapter_conclusion'
              ? STORY_CHAPTERS[activeStoryChapterIndex]?.conclusionScenes.length || 1
              : STORY_CHAPTERS[activeStoryChapterIndex]?.introScenes.length || 1
          }
          narratorMuted={settings.muted || settings.narratorMuted}
          onToggleNarratorMute={() =>
            updateSettings({ narratorMuted: !settings.narratorMuted })
          }
          filmFilterEnabled={settings.storyFilmFilter ?? true}
          onToggleFilmFilter={() =>
            updateSettings({ storyFilmFilter: !(settings.storyFilmFilter ?? true) })
          }
          onPrevCinematicBeat={() => {
            if (storyCinematicPhase === 'prologue') {
              const prev = Math.max(0, prologueActIndex - 1);
              setPrologueActIndex(prev);
              prologueTimerRef.current = STORY_PROLOGUE_ACTS[prev].durationSec;
              speakStoryCinematicBeat('prologue', 0, prev);
            } else {
              const prev = Math.max(0, storyBeatIndex - 1);
              const chap = STORY_CHAPTERS[activeStoryChapterIndex];
              const beats =
                storyCinematicPhase === 'chapter_conclusion'
                  ? chap?.conclusionScenes || []
                  : chap?.introScenes || [];
              setStoryBeatIndex(prev);
              if (beats[prev]) {
                prologueTimerRef.current = beats[prev].durationSec;
              }
              speakStoryCinematicBeat(storyCinematicPhase, activeStoryChapterIndex, prev);
            }
          }}
          onNextCinematicBeat={() => {
            if (storyCinematicPhase === 'prologue') {
              const next = prologueActIndex + 1;
              if (next < STORY_PROLOGUE_ACTS.length) {
                setPrologueActIndex(next);
                prologueTimerRef.current = STORY_PROLOGUE_ACTS[next].durationSec;
                speakStoryCinematicBeat('prologue', 0, next);
              } else {
                enterChapterCutscene(0, 'chapter_intro');
              }
            } else {
              const chap = STORY_CHAPTERS[activeStoryChapterIndex];
              const beats =
                storyCinematicPhase === 'chapter_conclusion'
                  ? chap?.conclusionScenes || []
                  : chap?.introScenes || [];
              const next = storyBeatIndex + 1;
              if (next < beats.length) {
                setStoryBeatIndex(next);
                prologueTimerRef.current = beats[next].durationSec;
                speakStoryCinematicBeat(storyCinematicPhase, activeStoryChapterIndex, next);
              } else if (storyCinematicPhase === 'chapter_conclusion') {
                const nextChap = activeStoryChapterIndex + 1;
                if (nextChap < STORY_CHAPTERS.length) {
                  enterChapterCutscene(nextChap, 'chapter_intro');
                } else {
                  if (storyLastRaceSucceededRef.current) {
                    completeFinalStoryUnlock();
                  }
                  raceNarrator.stopAll();
                  clearWorldScenes(false);
                  setGameState('career_modes');
                }
              } else {
                enterPaddockHub(activeStoryChapterIndex);
              }
            }
          }}
          onSkipCinematic={() => {
            if (storyCinematicPhase === 'prologue') {
              enterChapterCutscene(0, 'chapter_intro');
            } else if (storyCinematicPhase === 'chapter_conclusion') {
              const nextChap = activeStoryChapterIndex + 1;
              if (nextChap < STORY_CHAPTERS.length) {
                enterChapterCutscene(nextChap, 'chapter_intro');
              } else {
                if (storyLastRaceSucceededRef.current) {
                  completeFinalStoryUnlock();
                }
                raceNarrator.stopAll();
                clearWorldScenes(false);
                setGameState('career_modes');
              }
            } else {
              enterPaddockHub(activeStoryChapterIndex);
            }
          }}
        />
      )}

      {gameState === 'paddock_hub' && activeStoryChapter && (
        <StoryOverlay
          mode="paddock"
          chapter={activeStoryChapter}
          totalChapters={STORY_CHAPTERS.length}
          currentZone={currentPaddockZone}
          nearestNpc={nearestNpc}
          activeDialogueNpc={activeDialogueNpc}
          customization={customization}
          unlockedTrophies={unlockedTrophies}
          unlockedChapterIndex={storyUnlockedIndex}
          storyChaptersProgress={storyChaptersProgress}
          narratorCaption={narratorCaption}
          narratorMuted={settings.muted || settings.narratorMuted}
          onToggleNarratorMute={() =>
            updateSettings({ narratorMuted: !settings.narratorMuted })
          }
          onTeleportZone={(z) => paddockHubRef.current?.teleportToZone(z)}
          onTalkNpc={(npc) => setActiveDialogueNpc(npc)}
          onCloseDialogue={() => setActiveDialogueNpc(null)}
          onSelectSetup={(preset) => updateCustomization({ setupPreset: preset })}
          onSelectChapterIndex={(idx) => enterPaddockHub(idx)}
          onReplayChapterCutscene={(idx, phase) =>
            enterChapterCutscene(
              idx,
              phase === 'conclusion' ? 'chapter_conclusion' : 'chapter_intro'
            )
          }
          onStartChapterRace={(idx) => handleLaunchStoryChapterRace(idx)}
          onLaunchRace={() => handleLaunchStoryChapterRace()}
          onBackMenu={handleBackToMenu}
          onMobileWalkInput={
            isMobileDevice
              ? (dir) => {
                  pointerInputRef.current.forward = dir.forward;
                  pointerInputRef.current.backward = dir.backward;
                  pointerInputRef.current.left = dir.left;
                  pointerInputRef.current.right = dir.right;
                }
              : undefined
          }
        />
      )}

      {gameState === 'char_select' && (
        <CharacterSelect
          selectedCharId={selectedCharId}
          customization={customization}
          cameraAngle={carCameraAngle}
          zoomScale={carZoomScale}
          autoRotate={carAutoRotate}
          panelCollapsed={carPanelCollapsed}
          isQuickRace={gameMode === 'quick'}
          isChampionship={gameMode === 'championship'}
          championshipLength={championshipLength}
          onChangeChampionshipLength={setChampionshipLength}
          championshipLaps={championshipLaps}
          onChangeChampionshipLaps={(laps) => {
            setChampionshipLaps(laps);
            setSelectedLaps(laps);
          }}
          championshipWeather={selectedWeather}
          onChangeChampionshipWeather={updateSelectedWeather}
          storyCompleted={effectiveStoryCompleted}
          unlockedCarIds={unlockedCars}
          onSelectChar={(id) => setSelectedCharId(id)}
          onUpdateCustomization={updateCustomization}
          onChangeCameraAngle={(angle) => {
            setCarCameraAngle(angle);
            setCarAutoRotate(false);
            setCarZoomScale(1.0);
            if (angle === 'front') {
              carYawRef.current = 0;
              carPitchRef.current = 0.14;
            } else if (angle === 'side') {
              carYawRef.current = Math.PI / 2;
              carPitchRef.current = 0.14;
            } else if (angle === 'rear') {
              carYawRef.current = Math.PI;
              carPitchRef.current = 0.16;
            } else if (angle === 'wheels') {
              carYawRef.current = 1.05;
              carPitchRef.current = 0.08;
            } else {
              carYawRef.current = 0.58;
              carPitchRef.current = 0.18;
            }
          }}
          onChangeZoomScale={setCarZoomScale}
          onRotateYaw={(deltaRad) => {
            setCarAutoRotate(false);
            carYawRef.current += deltaRad;
          }}
          onToggleAutoRotate={() => setCarAutoRotate((v) => !v)}
          onResetCamera={() => {
            setCarCameraAngle('overview');
            setCarAutoRotate(true);
            setCarZoomScale(1.0);
            carYawRef.current = 0.58;
            carPitchRef.current = 0.18;
          }}
          onTogglePanelCollapsed={() => setCarPanelCollapsed((v) => !v)}
          onConfirm={handleConfirmCharacter}
          onBack={handleBackToMenu}
        />
      )}

      {gameState === 'track_select' && (
        <TrackSelect
          unlockedTrackIds={unlockedTracks}
          records={records}
          selectedTrackId={selectedTrackId}
          onSelectTrack={(id) => setSelectedTrackId(id)}
          onConfirm={handleConfirmTrack}
          onBack={() =>
            trackBackTarget === 'char_select' && gameMode === 'quick'
              ? setGameState('char_select')
              : setGameState('menu')
          }
          isChampionship={gameMode === 'championship'}
          gridSize={settings.gridSize ?? 'auto'}
          recommendedGridSize={recommendedGridSize}
          onSelectGridSize={(g) => updateSettings({ gridSize: g })}
          laps={selectedLaps}
          onSelectLaps={setSelectedLaps}
          difficulty={settings.difficulty}
          onSelectDifficulty={(d) => updateSettings({ difficulty: d })}
          selectedWeather={selectedWeather}
          onSelectWeather={updateSelectedWeather}
        />
      )}

      {gameState === 'legendary_select' && (
        <LegendarySelect
          unlockedTrophies={unlockedTrophies}
          onStartChallenge={handleStartLegendaryChallenge}
          onBack={handleBackToMenu}
        />
      )}

      {/* Pre-Start Cinematic Presentation Overlay (Narrator + Weather + Circuit Map + Starting Grid) */}
      {gameState === 'intro' && preRaceForecast && (
        <PreRaceOverlay
          track={hudTrack}
          forecast={preRaceForecast}
          opponents={preRaceOpponents}
          strategy={preRaceStrategy}
          stagePhase={preRaceStagePhase}
          autoProgressPct={preRaceProgressPct}
          autoPaused={preRaceAutoPaused}
          totalLaps={
            gameMode === 'my_career' && myCareerSave
              ? activeCareerSession === 'race'
                ? CAREER_TIERS[myCareerSave.tier].lapsPerRace
                : 1
              : activeStoryChapter?.laps || activeChallenge?.laps || selectedLaps
          }
          driverName={
            gameMode === 'my_career' && myCareerSave
              ? getDriverFullName(myCareerSave.driver)
              : gameMode === 'story' || gameMode === 'legendary'
              ? selectedCharacter.name
              : customization.driverName?.trim() || selectedCharacter.name
          }
          teamName={selectedCharacter.teamName}
          driverQuote={selectedCharacter.quote}
          narratorCaption={narratorCaption}
          narratorMuted={settings.muted || settings.narratorMuted}
          onToggleNarratorMute={() =>
            updateSettings({ narratorMuted: !settings.narratorMuted })
          }
          onSelectStage={(stage) => {
            setPreRaceAutoPaused(true);
            setPreRaceStagePhase(stage);
            preRaceStageElapsedRef.current = 0;
            if (stage === 'cockpit_grid' && gameModeRef.current !== 'story') {
              raceNarrator.speak(
                'grid_intro',
                'Piloto entra no cockpit e os carros alinham no grid oficial.',
                { priority: 'high', cooldownMs: 1200, durationMs: 3600 }
              );
            }
          }}
          onChangeStrategy={(nextStrategy) => {
            setPreRaceAutoPaused(true);
            setPreRaceStrategy(nextStrategy);
            if (physicsEngineRef.current) {
              const updatedCust = physicsEngineRef.current.applyPreRaceStrategy(nextStrategy);
              if (gameModeRef.current === 'quick' || gameModeRef.current === 'championship') {
                setCustomization((prev) => ({ ...prev, ...updatedCust }));
              } else {
                setCustomization((prev) => ({
                  ...prev,
                  setupPreset: updatedCust.setupPreset,
                  tireWallColor: updatedCust.tireWallColor,
                }));
              }
              setPreRaceOpponents(physicsEngineRef.current.getGridOpponents());
            }
          }}
          onStartCountdown={() => startRaceCountdown(selectedTrackId)}
        />
      )}

      {(gameState === 'countdown' || (gameState === 'racing' && countdownNum === 'VAI!')) &&
        countdownNum !== null && (
          <div className="screen-fade-enter absolute inset-x-0 top-6 mobile-land:top-3 z-40 flex flex-col items-center gap-3 mobile-land:gap-1.5 pointer-events-none">
            <div className="bg-[#080c15]/95 border border-white/15 px-5 py-3 mobile-land:px-3.5 mobile-land:py-2 rounded-2xl shadow-2xl flex items-center gap-3 mobile-land:gap-2">
              {[1, 2, 3, 4, 5].map((lightIdx) => {
                const isGo = countdownNum === 'VAI!';
                const lit = !isGo && lightIdx <= countdownLightsLit;
                return (
                  <span
                    key={lightIdx}
                    className={`w-6 h-6 sm:w-8 sm:h-8 mobile-land:w-5 mobile-land:h-5 rounded-full border-2 transition-all duration-100 ${
                      lit
                        ? 'bg-red-500 border-red-200 shadow-[0_0_18px_rgba(239,68,68,0.95)]'
                        : 'bg-red-950/50 border-slate-800'
                    }`}
                  />
                );
              })}
            </div>
            {countdownNum === 'VAI!' && (
              <div className="font-display text-5xl sm:text-7xl mobile-land:text-4xl font-black tracking-wider text-white drop-shadow-[0_12px_35px_rgba(239,68,68,0.65)] uppercase">
                Luzes Apagadas!
              </div>
            )}
          </div>
        )}

      {gameMode === 'story' &&
        (settings.storyFilmFilter ?? true) &&
        (gameState === 'story_cinematic' ||
          gameState === 'paddock_hub' ||
          gameState === 'pit_test' ||
          gameState === 'intro' ||
          gameState === 'countdown' ||
          gameState === 'racing' ||
          gameState === 'paused' ||
          gameState === 'victory_cinematic' ||
          gameState === 'podium') && (
          <>
            <div
              aria-hidden="true"
              className="story-film-warmth pointer-events-none absolute inset-0 z-[9]"
            />
            <div
              aria-hidden="true"
              className="story-film-vignette pointer-events-none absolute inset-0 z-[9]"
            />
            {!isMobileDevice &&
              !isSoftwareGlRef.current &&
              settings.graphicsQuality !== 'very_low' &&
              settings.graphicsQuality !== 'low' && (
                <div
                  aria-hidden="true"
                  className="story-film-grain pointer-events-none absolute inset-0 z-[9]"
                />
              )}
          </>
        )}

      {gameState === 'pit_test' && pitTestPhase === 'garage_prep' && (
        <div className="pointer-events-none absolute inset-x-0 top-3 sm:top-4 mobile-land:top-2 z-30 flex justify-center px-3">
          <div className="pointer-events-auto bg-[#080c15]/95 border border-white/15 rounded-2xl px-4 py-2 sm:px-5 sm:py-2.5 shadow-2xl flex items-center gap-3 sm:gap-5 flex-wrap justify-center">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-400 animate-pulse" />
              <span className="font-mono text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-200">
                Boxes · Escolha de Pneus
              </span>
            </div>

            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900/90 border border-white/10 font-mono text-[11px] font-bold text-slate-200">
              <span
                className="w-2.5 h-2.5 rounded-full border border-white/25"
                style={{ backgroundColor: TYRE_COMPOUNDS[pitTestCompound].color }}
              />
              <span>{TYRE_COMPOUNDS[pitTestCompound].label}</span>
            </div>

            <div className="font-mono text-base sm:text-xl font-black tabular-nums px-2.5 py-0.5 rounded-lg bg-slate-900/90 border border-white/10 text-amber-300">
              {`${String(Math.floor(pitTestTimeLeft / 60)).padStart(2, '0')}:${String(
                pitTestTimeLeft % 60
              ).padStart(2, '0')}`}
            </div>
          </div>
        </div>
      )}

      {gameState === 'pit_test' && pitTestPhase === 'garage_prep' && pitTestForecast && (
        <PitGarageTyreMenu
          track={hudTrack}
          forecast={pitTestForecast}
          selectedCompound={pitTestCompound}
          testDurationSec={RACE_START_CONFIG.testDurationSec}
          onSelectCompound={handleSelectPitTestCompound}
          onConfirmStartTest={handleConfirmPitTestExit}
          onSkipToGrid={finishPitTestToGrid}
        />
      )}

      {(gameState === 'racing' || (gameState === 'pit_test' && pitTestPhase === 'free_test')) &&
        (settings.cameraSpeedEffects ?? true) && (
        <>
          <div
            ref={speedVignetteRef}
            aria-hidden="true"
            className="speed-motion-vignette pointer-events-none absolute inset-0 z-10"
          />
          <canvas
            ref={speedLinesCanvasRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 w-full h-full"
          />
        </>
      )}

      <canvas
        ref={rainDropsCanvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[12] w-full h-full"
      />

      {!PERF_FLAGS.noHUD &&
        (gameState === 'racing' ||
          gameState === 'paused' ||
          (gameState === 'pit_test' && pitTestPhase !== 'garage_prep')) && (
          <React.Profiler
            id="HUD"
            onRender={(_id, _phase, actualDuration) => {
              hudCommitMsRef.current += actualDuration;
            }}
          >
            <HUD
              playerCar={hudPlayerCar}
              allCars={hudAllCars}
              track={hudTrack}
              notification={hudNotification}
              narratorCaption={narratorCaption}
              narratorMuted={settings.muted || settings.narratorMuted}
              onToggleNarratorMute={handleHudToggleNarratorMute}
              raceFlag={raceFlag}
              activeChallenge={activeChallenge}
              activeStoryChapter={activeStoryChapter}
              totalLaps={
                gameState === 'pit_test'
                  ? 1
                  : gameMode === 'my_career' && myCareerSave
                  ? activeCareerSession === 'race'
                    ? CAREER_TIERS[myCareerSave.tier].lapsPerRace
                    : 1
                  : activeStoryChapter?.laps || activeChallenge?.laps || selectedLaps
              }
              pitTestBar={
                gameState === 'pit_test' && pitTestPhase !== 'garage_prep'
                  ? {
                      phase: pitTestPhase,
                      timeLeft: pitTestTimeLeft,
                      compoundLabel: TYRE_COMPOUNDS[pitTestCompound].label,
                      compoundColor: TYRE_COMPOUNDS[pitTestCompound].color,
                      speedLimitKmh: RACE_START_CONFIG.pitSpeedLimitKmh,
                      onSkipToGrid: finishPitTestToGrid,
                    }
                  : null
              }
              onPause={handleHudPause}
              onToggleCamera={handleHudToggleCamera}
              onRespawn={handleHudRespawn}
              onSelectPitCompound={handleHudSelectPitCompound}
              onRequestPitStop={handleHudRequestPitStop}
              onRequestEngineerRadio={handleHudRequestEngineerRadio}
              cameraMode={settings.cameraMode}
            />
          </React.Profiler>
        )}

      {/* P1 Victory Cinematic Overlay */}
      {gameState === 'victory_cinematic' && (
        <div className="story-beat-enter absolute inset-0 z-40 flex flex-col justify-between pointer-events-none select-none">
          {gameMode === 'story' && (
            <div className="w-full h-7 sm:h-10 mobile-land:h-3 bg-[#04060c]/95 border-b border-white/10 shrink-0 flex items-center justify-between px-4 sm:px-8 text-[10px] font-mono uppercase tracking-[0.2em] text-amber-300/80">
              <span>{activeStoryChapter ? `${activeStoryChapter.year} · ${activeStoryChapter.title}` : 'Vitória Histórica'}</span>
              <span className="text-cyan-300 font-bold">CÂMERA LENTA · CONSAGRAÇÃO</span>
            </div>
          )}
          <div className="flex-1 flex flex-col justify-between p-5 sm:p-10 mobile-land:p-3">
            <div className="flex justify-between items-start gap-4">
              <div className="bg-[#080c15]/95 border border-amber-400/40 px-5 py-3.5 mobile-land:px-3.5 mobile-land:py-2 rounded-2xl shadow-2xl">
                <div className="font-mono text-[11px] mobile-land:text-[9px] font-bold tracking-[0.22em] text-emerald-400 uppercase">
                  Vitória em P1 · Consagração
                </div>
                <div className="font-display text-2xl sm:text-3xl mobile-land:text-lg font-black text-white uppercase mt-0.5">
                  {gameMode === 'my_career' && myCareerSave
                    ? getDriverFullName(myCareerSave.driver)
                    : gameMode === 'story' || gameMode === 'legendary'
                    ? selectedCharacter.name
                    : customization.driverName?.trim() || selectedCharacter.name}
                </div>
              </div>

              <button
                type="button"
                onClick={() => enterPodiumCeremony()}
                className="pointer-events-auto min-h-[44px] mobile-land:min-h-[38px] px-5 py-2.5 mobile-land:px-3.5 mobile-land:py-2 bg-[#080c15]/95 hover:bg-slate-800 border border-amber-400/50 text-amber-300 font-display font-black text-xs uppercase rounded-xl flex items-center gap-2 shadow-xl transition-colors"
              >
                <SkipForward className="w-4 h-4" /> Ir para o Pódio
              </button>
            </div>

            {narratorCaption && (
              <div className="self-center max-w-2xl w-full bg-[#080c15]/95 border border-amber-400/60 px-6 py-4 mobile-land:px-4 mobile-land:py-2 rounded-2xl text-center shadow-2xl">
                <div className="font-mono text-[11px] mobile-land:text-[9px] font-bold uppercase tracking-widest text-emerald-400 flex items-center justify-center gap-1.5 mb-1">
                  <Radio className="w-4 h-4 text-amber-400" /> {narratorCaption.speaker}
                </div>
                <div className="font-display text-2xl sm:text-3xl mobile-land:text-base font-black text-amber-300 tracking-wide uppercase">
                  &ldquo;{narratorCaption.text}&rdquo;
                </div>
              </div>
            )}
          </div>
          {gameMode === 'story' && (
            <div className="w-full h-7 sm:h-10 mobile-land:h-3 bg-[#04060c]/95 border-t border-white/10 shrink-0" />
          )}
        </div>
      )}

      {(gameState === 'racing' || (gameState === 'pit_test' && pitTestPhase === 'free_test')) &&
        isMobileDevice &&
        (settings.touchControls || settings.showPedalsAlways !== false) && (
          <VirtualControls
            onInputUpdate={(updater) => {
              pointerInputRef.current = updater(pointerInputRef.current);
            }}
            showSteeringArrows={true}
            pedalSize={settings.pedalSize ?? 1}
            pedalOpacity={settings.pedalOpacity ?? 0.72}
            pedalBottomOffset={settings.pedalBottomOffset ?? 22}
          />
        )}

      {gameState === 'paused' && (
        <div className="absolute inset-0 z-50 flex items-center justify-center p-4 mobile-land:p-2 bg-[#04070f]/92 pointer-events-auto">
          <div className="gt-enter bg-[#0b101b] border border-white/15 rounded-2xl p-6 sm:p-8 mobile-land:p-4 max-w-sm mobile-land:max-w-md w-full max-h-[94dvh] overflow-y-auto text-center shadow-2xl flex flex-col gap-3.5 mobile-land:gap-2">
            <div className="border-b border-white/10 pb-3 mobile-land:pb-1.5">
              <div className="font-mono text-[11px] mobile-land:text-[9px] uppercase tracking-[0.2em] text-amber-400">
                Telemetria de Corrida
              </div>
              <h2 className="font-display text-2xl sm:text-3xl mobile-land:text-lg font-black text-white uppercase tracking-wide mt-0.5">
                Box / Pausa
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setGameState(pausedReturnStateRef.current)}
              className="min-h-[48px] mobile-land:min-h-[38px] py-3 mobile-land:py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-black text-base mobile-land:text-sm uppercase rounded-xl transition-colors shadow-lg"
            >
              Voltar à Pista
            </button>
            <div className="flex flex-col mobile-land:grid mobile-land:grid-cols-2 gap-3.5 mobile-land:gap-2">
              <button
                type="button"
                onClick={handleRestartRace}
                className="min-h-[44px] mobile-land:min-h-[38px] py-3 mobile-land:py-2 bg-[#080c15] hover:bg-slate-800 border border-white/10 text-slate-100 font-bold text-sm mobile-land:text-xs uppercase rounded-xl transition-colors"
              >
                Reiniciar Largada
              </button>
              <button
                type="button"
                onClick={() => setShowSettings(true)}
                className="min-h-[44px] mobile-land:min-h-[38px] py-3 mobile-land:py-2 bg-[#080c15] hover:bg-slate-800 border border-white/10 text-slate-100 font-bold text-sm mobile-land:text-xs uppercase rounded-xl transition-colors"
              >
                Opções
              </button>
            </div>
            <button
              type="button"
              onClick={handleBackToMenu}
              className="min-h-[44px] mobile-land:min-h-[38px] py-3 mobile-land:py-2 bg-red-950/70 hover:bg-red-900/80 text-red-200 font-bold text-sm mobile-land:text-xs uppercase border border-red-500/30 rounded-xl transition-colors"
            >
              Sair para o Menu
            </button>
          </div>
        </div>
      )}

      {gameState === 'podium' && (
        <PodiumScreen
          cars={hudAllCars}
          isChampionship={gameMode === 'championship'}
          activeChallenge={activeChallenge}
          activeStoryChapter={activeStoryChapter}
          activeCareerSession={gameMode === 'my_career' ? activeCareerPodiumSummary : null}
          isFinalStoryChapter={activeStoryChapterIndex >= STORY_CHAPTERS.length - 1}
          newlyUnlockedTrophies={newlyUnlockedTrophies}
          championshipStandings={
            gameMode === 'championship' && podiumChampionshipStandings.length > 0
              ? podiumChampionshipStandings
              : championshipStandings
          }
          championshipTrackIds={
            gameMode === 'championship' ? ALL_TRACK_IDS.slice(0, championshipLength) : []
          }
          playerCharacterId={
            gameMode === 'championship' ? championshipCharId || selectedCharId : selectedCharId
          }
          currentTrackIndex={
            gameMode === 'championship' ? championshipPodiumStage : championshipStage
          }
          totalTracks={gameMode === 'championship' ? championshipLength : ALL_TRACK_IDS.length}
          hasReplay={(physicsEngineRef.current?.replayFrames.length || 0) > 10}
          unreadRivalMessagesCount={
            (myCareerSave?.rivalMessages || []).filter((m) => !m.answered).length
          }
          ceremonyPhase={podiumPhase}
          ceremonyCameraMode={podiumCamMode}
          narratorCaption={narratorCaption}
          narratorMuted={settings.muted || settings.narratorMuted}
          onToggleNarratorMute={() =>
            updateSettings({ narratorMuted: !settings.narratorMuted })
          }
          onChangeCameraMode={setPodiumCamMode}
          onTriggerPhotoBurst={() => podiumCeremonyRef.current?.triggerPhotoBurst()}
          onWatchReplay={handleWatchReplay}
          onOpenRivalMessages={() => setShowRivalSocialOverlay(true)}
          onNextTrack={handleNextTrackFromPodium}
          onRestart={handleRestartRace}
          onMenu={handleBackToMenu}
        />
      )}

      {gameState === 'season_cinematic' &&
        finalChampionshipSummary &&
        seasonCinematicMeta && (
          <SeasonEndCinematicOverlay
            progress={seasonCinematicProgress}
            driverName={seasonCinematicMeta.driverName}
            teamName={seasonCinematicMeta.teamName}
            tierLabel={seasonCinematicMeta.tierLabel}
            playerRank={seasonCinematicMeta.playerRank}
            playerPoints={seasonCinematicMeta.playerPoints}
            playerWins={seasonCinematicMeta.playerWins}
            playerPodiums={seasonCinematicMeta.playerPodiums}
            seasonYear={seasonCinematicMeta.seasonYear}
            isMobile={isMobileDevice}
            isMuted={settings.muted}
            onToggleMute={() => updateSettings({ muted: !settings.muted })}
            onSkip={finishSeasonEndCinematic}
          />
        )}

      {gameState === 'championship_final' && finalChampionshipSummary && (
        <ChampionshipFinalScreen
          summary={finalChampionshipSummary}
          onBackToMenu={() => {
            if (gameMode === 'my_career' && finalChampionshipSummary.careerExtras && myCareerSave) {
              soundManager.userGesture();
              soundManager.stopEngineSound();
              soundManager.stopMusic();
              setFinalChampionshipSummary(null);
              setupCareerHubShowroom(myCareerSave, false);
              setGameState('my_career_hub');
              return;
            }
            handleBackToMenu();
          }}
        />
      )}

      {/* Cinematic Replay Controls Overlay */}
      {gameState === 'replay' && (
        <div className="screen-fade-enter absolute inset-0 z-40 flex flex-col justify-between p-4 sm:p-6 mobile-land:p-2.5 pointer-events-none select-none">
          <div className="flex justify-between items-center gap-3">
            <div className="bg-[#080c15]/95 border border-white/15 px-4 py-2.5 mobile-land:px-3 mobile-land:py-1.5 rounded-xl flex items-center gap-2.5 shadow-xl tabular-nums">
              <Film className="w-4 h-4 text-cyan-400" />
              <span className="font-mono text-xs mobile-land:text-[10px] font-bold uppercase tracking-widest text-white">
                TV Replay · {replayCamMode.toUpperCase()} · {replayProgress}%
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                if (podiumCeremonyRef.current && physicsEngineRef.current) {
                  podiumCeremonyRef.current.applyParcFermeCars(physicsEngineRef.current);
                }
                setGameState('podium');
              }}
              className="pointer-events-auto min-h-[44px] mobile-land:min-h-[36px] px-4 py-2.5 mobile-land:px-3 mobile-land:py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-black text-xs uppercase rounded-xl flex items-center gap-1.5 shadow-xl transition-colors"
            >
              <ArrowLeft className="w-4 h-4" /> Voltar ao Pódio
            </button>
          </div>

          <div className="bg-[#080c15]/95 border border-white/15 rounded-2xl p-3.5 mobile-land:p-2 max-w-xl w-full mx-auto pointer-events-auto flex flex-col gap-3 mobile-land:gap-1.5 shadow-2xl">
            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-cyan-400 to-amber-400 transition-all duration-75"
                style={{ width: `${replayProgress}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setReplayPlaying((p) => !p)}
                  className="min-h-[44px] mobile-land:min-h-[34px] px-3.5 py-2 mobile-land:px-2.5 mobile-land:py-1 bg-slate-900 hover:bg-slate-800 border border-white/10 text-white text-xs font-bold rounded-xl flex items-center gap-1.5"
                >
                  {replayPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {replayPlaying ? 'Pausar' : 'Play'}
                </button>

                <button
                  type="button"
                  onClick={() => setReplaySlowMo((s) => !s)}
                  className={`min-h-[44px] mobile-land:min-h-[34px] px-3.5 py-2 mobile-land:px-2.5 mobile-land:py-1 text-xs font-bold rounded-xl border transition-colors ${
                    replaySlowMo
                      ? 'bg-amber-400 text-slate-950 border-amber-300'
                      : 'bg-slate-900 text-slate-300 border-white/10 hover:text-white'
                  }`}
                >
                  0.5x Câmera Lenta
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                {(['tv', 'low_chase', 'tcam', 'chase'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setReplayCamMode(m)}
                    className={`min-h-[44px] mobile-land:min-h-[34px] px-3 py-1.5 mobile-land:px-2 mobile-land:py-1 text-[11px] font-bold uppercase rounded-xl border transition-colors ${
                      replayCamMode === m
                        ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                        : 'bg-slate-900 text-slate-400 border-white/10 hover:text-white'
                    }`}
                  >
                    {m === 'tv' ? 'TV Pista' : m === 'low_chase' ? 'Baixa' : m === 'tcam' ? 'T-Cam' : 'Chase'}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {storyUnlockBannerText && gameState !== 'podium' && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] max-w-md w-[calc(100%-2rem)] bg-[#080c15]/95 border border-emerald-400/70 rounded-2xl px-4 py-3 shadow-2xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Trophy className="w-5 h-5 text-amber-400 shrink-0" />
            <span className="text-xs sm:text-sm font-bold text-emerald-200">
              {storyUnlockBannerText}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setStoryUnlockBannerText(null)}
            className="text-xs font-bold text-slate-300 hover:text-white px-2 py-1 rounded-lg bg-slate-800/80 shrink-0"
          >
            OK
          </button>
        </div>
      )}

      {showSettings && (
        <SettingsModal
          settings={settings}
          renderMetrics={renderMetrics}
          recommendedGridSize={recommendedGridSize}
          onUpdateSettings={updateSettings}
          onResetProgress={handleResetProgress}
          onWatchOpening={() => {
            clearWorldScenes(true);
            lastMenuGarageSigRef.current = '';
            setOpeningFrameState(INITIAL_OPENING_FRAME_STATE);
            setShowOpeningCinematic(true);
          }}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showHowToPlay && <HowToPlayModal onClose={() => setShowHowToPlay(false)} />}

      {showCredits && <CreditsModal onClose={() => setShowCredits(false)} />}

      {showTrophies && (
        <TrophiesModal
          unlockedTrophies={unlockedTrophies}
          onClose={() => setShowTrophies(false)}
        />
      )}

      {showAccountModal && currentUser && (
        <AccountModal
          user={currentUser}
          storyUnlockedIndex={storyUnlockedIndex}
          myCareerSave={myCareerSave}
          trophyCount={unlockedTrophies.length}
          totalTrophies={TROPHIES.length}
          lastSyncedAt={lastSyncedAt}
          onUserUpdated={(updatedUser) => setCurrentUser(updatedUser)}
          onLogout={handleLogout}
          onAccountDeleted={resetClientSessionState}
          onClose={() => setShowAccountModal(false)}
        />
      )}

      {trackLoadState && (
        <RaceLoadingTips
          tip={racingTip}
          trackInfo={trackLoadState}
          onNextTip={() => setRacingTip((prev) => pickRandomRacingTip(prev.id))}
          onContinue={() => completeTrackLoad(trackLoadTokenRef.current)}
        />
      )}

      <DebugPerfOverlay
        visible={debugPerfEnabled}
        snapshot={debugPerfSnapshot}
        onClose={() => {
          setDebugPerfEnabled(false);
          try {
            window.localStorage.setItem('nitro_debug_perf', '0');
          } catch {}
        }}
      />
    </div>
  );
}
