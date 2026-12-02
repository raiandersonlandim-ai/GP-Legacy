export type GameState =
  | 'menu'
  | 'career_modes'
  | 'my_career_creator'
  | 'my_career_intro'
  | 'my_career_hub'
  | 'story_cinematic'
  | 'paddock_hub'
  | 'char_select'
  | 'track_select'
  | 'legendary_select'
  | 'trophies'
  | 'intro'
  | 'pit_test'
  | 'countdown'
  | 'racing'
  | 'paused'
  | 'victory_cinematic'
  | 'podium'
  | 'season_cinematic'
  | 'championship_final'
  | 'replay'
  | 'how_to_play'
  | 'settings';

export type GameMode = 'quick' | 'championship' | 'legendary' | 'story' | 'my_career';

export type AIDifficulty = 'easy' | 'medium' | 'hard';

export type GraphicsQuality = 'auto' | 'very_low' | 'low' | 'medium' | 'high' | 'ultra' | 'custom';

export type ResolutionPreset = 'auto' | '720p' | '1080p' | '1440p' | '4k';

export type DynamicResolutionMode = 'off' | 'balanced' | 'performance';

export type GraphicsDetailTier = 'very_low' | 'low' | 'medium' | 'high' | 'ultra' | 'extreme';

export type AdvertisingLevel = 'off' | 'low' | 'high';

export interface CustomGraphicsSettings {
  shadowQuality: 'off' | 'low' | 'medium' | 'high' | 'ultra' | 'extreme';
  reflections: 'off' | 'low' | 'medium' | 'high' | 'ultra' | 'extreme';
  particles: 'off' | 'low' | 'medium' | 'high' | 'ultra' | 'extreme';
  drawDistance: 'near' | 'medium' | 'far' | 'ultra' | 'extreme';
  sceneryDetail?: GraphicsDetailTier;
  textureQuality?: GraphicsDetailTier;
  followCarShadows?: boolean;
  bloom?: boolean;
  ssao?: boolean;
  antialias: boolean;
  toneMappingCalibrated?: boolean;
  carClearcoat?: boolean;
  satinCarbon?: boolean;
  contactShadow?: boolean;
}

export interface RenderResolutionMetrics {
  cssWidth: number;
  cssHeight: number;
  drawingWidth: number;
  drawingHeight: number;
  targetWidth: number;
  targetHeight: number;
  effectiveDpr: number;
  nativeDpr: number;
  dynamicScale: number;
  fps: number;
  maxTextureSize: number;
  maxRenderbufferSize: number;
  maxViewportWidth: number;
  maxViewportHeight: number;
  maxAnisotropy: number;
  maxSamples: number;
  isWebGL2: boolean;
  isSoftwareGl: boolean;
  isMobile?: boolean;
  is4kRequested: boolean;
  is4kAchieved: boolean;
  limitReason?: string;
  activeProfileLabel: string;
  gpuRendererName: string;
}

export type CameraMode = 'chase' | 'low_chase' | 'cockpit' | 'tcam' | 'far';

export type TireCompound = 'soft' | 'medium' | 'hard' | 'inter' | 'wet';

export type RacingLineMode = 'off' | 'corners' | 'visual' | 'braking_assist';

export type RealismLevel = 'arcade' | 'balanced' | 'simulator';

export type RaceFlagStatus = 'green' | 'yellow' | 'vsc' | 'sc';

export type VehicleCategory =
  | 'formula'
  | 'gt3'
  | 'gt4'
  | 'prototype'
  | 'endurance'
  | 'supercar'
  | 'touring';

export type CarModelType =
  | 'kart'
  | 'toleman'
  | 'lotus'
  | 'mp4'
  | 'williams'
  | 'modern'
  | 'gt3'
  | 'gt4'
  | 'prototype'
  | 'endurance'
  | 'supercar'
  | 'touring';

export interface ManufacturerDef {
  id: string;
  name: string;
  country: string;
  founded: string;
  tagline: string;
  accentColor: string;
  primaryCategory: VehicleCategory;
}

export type PaddockZoneId = 'garagem' | 'boxes' | 'paddock' | 'briefing' | 'podio';

export type PitPhase =
  | 'none'
  | 'requested'
  | 'entering'
  | 'jacking'
  | 'servicing'
  | 'exiting';

export interface CarStats {
  topSpeed: number; // km/h base (ex: 280 - 336 F1)
  acceleration: number; // 0 a 100
  handling: number; // 0 a 100
  weight: number; // 0 a 100
}

export type LiveryPattern = 'classic' | 'racing_stripes' | 'arrow' | 'split';
export type WingStyle = 'standard' | 'high_downforce' | 'low_drag';
export type QuickHelmetPattern = 'solid' | 'stripes' | 'chevron' | 'split';

export interface QuickRacePilotPreset {
  id: string;
  name: string;
  shortCode: string;
  carNumber: string;
  helmetColor: string;
  helmetSecondaryColor: string;
  helmetPattern: QuickHelmetPattern;
  tagline: string;
}

export interface CarCustomization {
  primaryColor: string;
  secondaryColor: string;
  wingColor: string;
  carNumber: string;
  setupPreset: 'balanced' | 'top_speed' | 'downforce';
  liveryPattern?: LiveryPattern;
  rimColor?: string;
  tireWallColor?: TireCompound;
  wingStyle?: WingStyle;
  sponsorText?: string;
  careerUpgradeLevel?: number;
  driverName?: string;
  helmetColor?: string;
  helmetSecondaryColor?: string;
  helmetPattern?: QuickHelmetPattern;
}

export interface CharacterDef {
  id: string;
  name: string;
  shortCode?: string;
  teamName: string;
  quote: string;
  color: string;
  secondaryColor: string;
  suitColor?: string;
  helmetColor: string;
  helmetStripes?: boolean;
  liveryPattern?: LiveryPattern;
  sponsorText?: string;
  carNumber: string;
  glowColor: string;
  stats: CarStats;
  carModelType: CarModelType;
  category?: VehicleCategory;
  storyTier?: 'kart' | 'f4' | 'f3' | 'f1';
  eraChassisVariant?:
    | 'kart'
    | 'ff1600'
    | 'f3'
    | 'toleman'
    | 'lotus'
    | 'mp4_4'
    | 'mp4_5'
    | 'mp4_6'
    | 'mp4_8'
    | 'williams';
  manufacturerId?: string;
  unlocked: boolean;
}

export interface TrackTheme {
  id: string;
  name: string;
  country: string;
  region?: string;
  difficulty: 'Fácil' | 'Médio' | 'Difícil';
  description: string;
  lengthKm?: number;
  turns?: number;
  lapRecord?: string;
  skyColor: string;
  horizonColor: string;
  groundColor: string;
  roadColor: string;
  curbColor1: string;
  curbColor2: string;
  weather: 'clear' | 'rain' | 'monaco_sun' | 'sunset' | 'night' | 'fog';
  roadWidth: number;
  bankingFactor: number;
  gripMultiplier: number;
}

export type WeatherMode = TrackTheme['weather'];
export type WeatherPreference = 'auto' | WeatherMode;

export interface LegendaryChallenge {
  id: string;
  title: string;
  year: string;
  trackId: string;
  carId?: string;
  rivalIds?: string[];
  description: string;
  objectiveText: string;
  difficulty: AIDifficulty;
  laps: number;
  startPosition: number; // 1-8
  targetPosition: number; // 1 = win, 3 = podium
  weatherOverride?: 'rain' | 'clear' | 'fog';
  gearPenalty?: boolean; // e.g., Interlagos 1991 6th gear challenge (slower low-end accel)
  trophyId: string;
}

export interface DialogueLine {
  speaker: string;
  role: string;
  text: string;
  choiceSetup?: {
    label: string;
    preset: CarCustomization['setupPreset'];
  };
}

export interface PaddockNpcDef {
  id: string;
  name: string;
  role: string;
  zone: PaddockZoneId;
  shirtColor: string;
  helmetColor?: string;
  position: [number, number, number];
  rotationY: number;
  lines: DialogueLine[];
}

export type StoryEraId =
  | 'kart_inicio'
  | 'kart_mundial'
  | 'formula_ford'
  | 'formula_3'
  | 'f1_toleman'
  | 'f1_lotus'
  | 'f1_mclaren'
  | 'f1_mundiais'
  | 'f1_ultimas';

export type StoryCutsceneCameraCue =
  | 'hero_close'
  | 'low_tracking'
  | 'paddock_talk'
  | 'rival_faceoff'
  | 'grid_sweep'
  | 'victory_lap'
  | 'podium_salute'
  | 'face_closeup';

export interface StoryCutsceneBeat {
  id: string;
  cameraCue: StoryCutsceneCameraCue;
  speaker: string;
  speakerRole: 'narrador' | 'radio' | 'piloto' | 'engenheiro' | 'rival';
  headline: string;
  dialogue: string;
  narration: string;
  durationSec: number;
  slowMo?: boolean;
}

export interface StoryChapter {
  id: string;
  chapterNumber: number;
  eraId: StoryEraId;
  eraLabel: string;
  year: string;
  title: string;
  subtitle: string;
  carId: string;
  categoryTier: 'kart' | 'f4' | 'f3' | 'f1';
  carDisplayLabel: string;
  carNumberOverride?: string;
  carPrimaryColorOverride?: string;
  carSecondaryColorOverride?: string;
  trackId: string;
  weather: 'clear' | 'rain' | 'monaco_sun' | 'sunset' | 'fog';
  eraRegulations: string;
  historicalContext: string;
  seasonSummary: {
    teamAndChassis: string;
    wins: string;
    poles: string;
    result: string;
  };
  challengesList: string[];
  objectiveText: string;
  historicalReferenceResult: string;
  storyTexts?: {
    abertura: string;
    objetivo: string;
    resultado: string;
    encerramento: string;
  };
  historicalCommentary?: string[];
  historicalRadioLines?: string[];
  introScenes: StoryCutsceneBeat[];
  conclusionScenes: StoryCutsceneBeat[];
  isFictionalScenario?: boolean;
  difficulty: AIDifficulty;
  laps: number;
  startPosition: number;
  targetPosition: number;
  gearPenalty?: boolean;
  turboLag?: boolean;
  noDriverAids?: boolean;
  rivalIds: string[];
  trophyId: string;
  npcs: PaddockNpcDef[];
}

export interface TrophyDef {
  id: string;
  name: string;
  description: string;
  tier: 'bronze' | 'silver' | 'gold' | 'legendary';
}

export interface WheelTelemetry {
  flWear: number; // 0-100 (100 = brand new)
  frWear: number;
  rlWear: number;
  rrWear: number;
  flTemp: number; // °C (50-130)
  frTemp: number;
  rlTemp: number;
  rrTemp: number;
}

export interface SteeringSlipTelemetry {
  understeer: number; // 0-1 front slip saturation
  oversteer: number; // 0-1 rear slip angle severity
  speedSteerRatio: number; // 0-1 remaining max steering lock at current speed
}

export interface CarState {
  id: string;
  name: string;
  shortCode?: string;
  characterId: string;
  isPlayer: boolean;
  color: string;
  position: { x: number; y: number; z: number };
  quaternion: { x: number; y: number; z: number; w: number };
  speed: number;
  maxSpeed: number;
  rpm: number; // 0 - 13500
  steerAngle: number;
  driftFactor: number;
  isDrifting: boolean;
  isBraking: boolean;
  brakeIntensity: number; // 0..1 progressive braking force
  wheelLockup: number; // 0..1 front brake lockup severity
  brakeTemp?: number; // °C carbon/steel rotor temperature (100..1050)
  absActive?: boolean; // true when ABS/assist modulates threshold braking
  brakeFade?: number; // 0..1 thermal fade severity
  brakingAssistActive?: boolean;
  spinTimer: number;
  currentLap: number;
  currentSplineT: number;
  lastSplineT: number;
  lapTimes: number[];
  currentLapTime: number;
  bestLapTime: number;
  splitDelta?: number | null;
  gapSeconds?: number;
  gapText?: string;
  totalTime: number;
  finished: boolean;
  finishPosition: number;
  gear: number;
  // Advanced vehicle telemetry, damage, suspension & pit state
  tireCompound: TireCompound;
  nextPitCompound: TireCompound;
  tireWear: number; // average 0-100
  tireTemp: number; // average °C
  wheels: WheelTelemetry;
  frontWingHealth: number; // 0-100
  rearWingHealth: number; // 0-100
  suspensionHealth: number; // 0-100
  chassisHealth: number; // 0-100
  pitPhase: PitPhase;
  pitTimer: number;
  pitStopsCount: number;
  engineRunning?: boolean;
  steeringUnlocked?: boolean;
  fuelLevel: number; // 0-100
  suspensionPitch: number;
  suspensionRoll: number;
  steeringSlipInfo?: SteeringSlipTelemetry;
  slipstreamActive?: boolean;
  onWaterPuddle?: boolean;
}

export interface WaterBarrelCollider {
  x: number;
  y: number;
  z: number;
  radius: number;
  hit: boolean;
  hitVelocity?: { x: number; y: number; z: number };
  hitSpin?: number;
  mesh: {
    position: { x: number; y: number; z: number };
    rotation: { x: number; y: number; z: number };
    visible: boolean;
  };
}

export interface WaterPuddleZone {
  t: number;
  lateral: number;
  radius: number;
}

export interface BuildingCollider {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  rotY: number;
  height: number;
  radius: number;
  label?: string;
  y?: number;
  isCircle?: boolean;
}

export interface ReplayCarSnapshot {
  position: [number, number, number];
  quaternion: [number, number, number, number];
  steerAngle: number;
  speed: number;
  isBraking: boolean;
  frontWingHealth: number;
  rearWingHealth?: number;
  suspensionHealth?: number;
  chassisHealth?: number;
  suspensionPitch?: number;
  suspensionRoll?: number;
  tireWear: number;
}

export interface ReplayFrame {
  time: number;
  cars: ReplayCarSnapshot[];
}

export type GridSizePreference = 'auto' | 8 | 12 | 16 | 20;
export type RainDropsSetting = 'off' | 'low' | 'high';

export interface PlayerSettings {
  soundVolume: number;
  musicVolume: number;
  sfxVolume: number;
  engineVolume: number;
  crowdVolume: number;
  radioVolume: number;
  narratorVolume: number;
  muted: boolean;
  narratorMuted: boolean;
  narratorVoiceUri?: string;
  raceEngineerEnabled?: boolean;
  graphicsQuality: GraphicsQuality;
  fpsLimit?: 30 | 60;
  resolutionPreset?: ResolutionPreset;
  dynamicResolution?: boolean;
  dynamicResolutionMode?: DynamicResolutionMode;
  customGraphics?: CustomGraphicsSettings;
  advertisingLevel?: AdvertisingLevel;
  gridSize?: GridSizePreference;
  touchControls: boolean;
  showPedalsAlways: boolean;
  pedalSize: number; // 0.75..1.35
  pedalOpacity: number; // 0.25..0.9
  pedalBottomOffset: number; // px from bottom (12..96)
  cameraMode: CameraMode;
  cameraSpeedEffects?: boolean;
  rainDropsOnScreen?: RainDropsSetting;
  storyFilmFilter?: boolean;
  difficulty: AIDifficulty;
  racingLineMode: RacingLineMode;
  brakingAssist: boolean;
  tractionControl: boolean;
  steeringAssistEnabled?: boolean;
  steeringAssist: number; // 0..1
  steeringSensitivity: number; // 0.5..1.5
  steeringResponse?: number; // 0.6..1.4
  assistIntensity: number; // 0..1
  realismLevel: RealismLevel;
}

export interface TrackRecord {
  trackId: string;
  bestLap: number;
  bestTotal: number;
  wins: number;
}

export interface ChampionshipStanding {
  characterId: string;
  name: string;
  teamName?: string;
  points: number;
  positions: number[];
}

// ==========================================
// MINHA CARREIRA — CRIE SEU PRÓPRIO PILOTO
// ==========================================

export type CareerTierId = 'kart' | 'f4' | 'f3' | 'f2' | 'f1';

export type FaceShape = 'oval' | 'angular' | 'broad';
export type HairStyle = 'short' | 'parted' | 'curly' | 'swept' | 'buzz' | 'long';
export type BodyType = 'lean' | 'athletic' | 'muscular';
export type HelmetPattern = 'solid' | 'bands' | 'chevron' | 'split' | 'star' | 'flames';
export type VisorTint = 'smoke' | 'gold' | 'blue' | 'emerald' | 'clear';
export type SleeveStyle = 'solid' | 'striped' | 'cuffed';

export interface HelmetCustomization {
  baseColor: string;
  accentColor1: string;
  accentColor2: string;
  pattern: HelmetPattern;
  showFlag: boolean;
  showNumber: boolean;
  sponsorText: string;
  visorTint: VisorTint;
}

export interface SuitCustomization {
  primaryColor: string;
  secondaryColor: string;
  sleeveStyle: SleeveStyle;
  showDriverName: boolean;
  showFlag: boolean;
  sponsorText: string;
  gloveColor: string;
  bootColor: string;
}

export interface CustomDriverProfile {
  firstName: string;
  lastName: string;
  nickname: string;
  nationality: string;
  countryCode: string;
  flagColors: [string, string, string];
  startingAge: number;
  carNumber: string;
  faceShape: FaceShape;
  hairStyle: HairStyle;
  hairColor: string;
  eyeColor: string;
  skinTone: string;
  heightCm: number;
  bodyType: BodyType;
  helmet: HelmetCustomization;
  suit: SuitCustomization;
}

export interface DriverAttributes {
  qualifyingPace: number;
  consistency: number;
  tireManagement: number;
  wetSkill: number;
  corneringPrecision: number;
  brakingControl: number;
  fuelManagement: number;
  overtaking: number;
}

export interface CareerTeamDef {
  id: string;
  name: string;
  manufacturer?: string;
  engineSupplier?: string;
  tier: CareerTierId;
  carModelType: CarModelType;
  primaryColor: string;
  secondaryColor: string;
  wingColor: string;
  performanceRating: number; // 45..99
  reputationRequired: number;
  teammateId: string;
  teammateName: string;
  teammateSkill: number;
  baseSalaryLabel: string;
  description: string;
}

export interface CareerContract {
  teamId: string;
  teamName: string;
  manufacturer?: string;
  engineSupplier?: string;
  tier: CareerTierId;
  role: 'Estreante' | '2º Piloto' | 'Piloto Titular' | 'Líder da Equipe';
  seasonsRemaining: number;
  targetPosition: number;
  salaryLabel: string;
  signingBonusCredits?: number;
  raceWinBonusCredits?: number;
  podiumBonusCredits?: number;
  clausesText?: string;
}

export interface ContractOffer {
  id: string;
  teamId: string;
  teamName: string;
  manufacturer?: string;
  engineSupplier?: string;
  tier: CareerTierId;
  role: CareerContract['role'];
  seasons: number;
  targetPosition: number;
  salaryLabel: string;
  carPerformance: number;
  reason: string;
  isRivalPoach?: boolean;
  signingBonusCredits?: number;
  raceWinBonusCredits?: number;
  podiumBonusCredits?: number;
  clausesText?: string;
}

export type RivalPersonality = 'agressivo' | 'calculista' | 'arrogante' | 'leal' | 'estrategista';

export interface CareerRivalState {
  rivalId: string;
  name: string;
  teamName: string;
  helmetColor: string;
  carColor: string;
  carNumber: string;
  tension: number; // 0..100
  respect: number; // 0..100
  relationLabel: 'Neutro' | 'Respeito Mútuo' | 'Disputa Direta' | 'Rivalidade Intensa' | 'Duelo pelo Título';
  lastQuote: string;
  isTeammate?: boolean;
  aiAggression?: number; // 0..100
  aiSkillBias?: number; // -5..+5
  personality?: RivalPersonality;
  personalityLabel?: string;
  bio?: string;
  h2hWins?: number;
  h2hLosses?: number;
  lastBattleTrack?: string;
  streak?: number; // positive = player streak vs rival, negative = rival streak
}

export type RivalMessageChannel = 'dm' | 'social';

export type RivalDialogueTone = 'respectful' | 'provocative' | 'analytical';

export interface RivalDialogueOption {
  id: string;
  tone: RivalDialogueTone;
  toneLabel: string;
  playerText: string;
  rivalCounterReply: string;
  tensionDelta: number;
  respectDelta: number;
  reputationDelta?: number;
  newsHeadline: string;
}

export interface RivalMessageThread {
  id: string;
  rivalId: string;
  rivalName: string;
  handle: string;
  teamName: string;
  carNumber: string;
  carColor: string;
  helmetColor: string;
  isTeammate?: boolean;
  personalityLabel: string;
  channel: RivalMessageChannel;
  trackName: string;
  season: number;
  round: number;
  timestampLabel: string;
  raceContext: string;
  initialMessage: string;
  socialLikes?: number;
  socialReposts?: number;
  choices: RivalDialogueOption[];
  selectedChoiceId?: string;
  appliedTensionDelta?: number;
  appliedRespectDelta?: number;
  answered: boolean;
}

export interface CareerSponsorDeal {
  id: string;
  name: string;
  tagline: string;
  tierMin: CareerTierId;
  reputationRequired: number;
  raceBonusCredits: number;
  podiumBonusCredits: number;
  reputationBonusPct: number;
  accentColor: string;
}

export interface CareerScoutInvite {
  id: string;
  teamId: string;
  teamName: string;
  tier: CareerTierId;
  role: CareerContract['role'];
  carPerformance: number;
  message: string;
  minReputation: number;
  createdRound: number;
  expiresRound: number;
  signingBonusCredits: number;
}

export interface CareerCelebrationPayload {
  id: string;
  kind: 'first_win' | 'first_f1' | 'f1_win' | 'season_title' | 'f1_title' | 'legend_rep';
  title: string;
  subtitle: string;
  description: string;
  headline: string;
  rewardSummary: string;
  accentColor: string;
}

export interface CareerSeasonRaceResult {
  roundIndex: number;
  trackId: string;
  trackName: string;
  qualifyingPos: number;
  finishPos: number;
  poleEarned?: boolean;
  fastestLap: boolean;
  driverOfTheDay?: boolean;
  poleDriverName?: string;
  fastestLapDriverName?: string;
  driverOfTheDayName?: string;
  pointsEarned: number;
  creditsEarned?: number;
}

export interface CareerStandingsRow {
  id: string;
  name: string;
  teamId: string;
  teamName: string;
  color: string;
  points: number;
  wins: number;
  podiums: number;
  poles: number;
  fastestLaps?: number;
  driverOfTheDay?: number;
  isPlayer?: boolean;
}

export interface CareerConstructorRow {
  teamId: string;
  teamName: string;
  color: string;
  points: number;
  wins?: number;
  podiums?: number;
  isPlayerTeam?: boolean;
}

export type CareerWeekendSession = 'practice' | 'qualifying' | 'race' | 'completed';

export interface CareerNewsItem {
  id: string;
  season: number;
  round: number;
  category: 'imprensa' | 'equipe' | 'contrato' | 'rivalidade' | 'marco' | 'patrocinador' | 'mercado';
  headline: string;
  body: string;
}

export interface CareerEventChoice {
  label: string;
  reputationDelta: number;
  teamMoraleDelta: number;
  rivalTensionDelta?: number;
  xpBonus?: number;
  creditsDelta?: number;
  newsReaction: string;
}

export interface CareerInteractiveEvent {
  id: string;
  type: 'interview' | 'engineer' | 'sponsor' | 'car_launch' | 'team_meeting' | 'press_conference' | 'pre_race_interview';
  title: string;
  speaker: string;
  role: string;
  prompt: string;
  choices: CareerEventChoice[];
}

export interface CareerMomentSnapshot {
  id: string;
  title: string;
  subtitle: string;
  season: number;
  tier: CareerTierId;
  trackName: string;
  dateLabel: string;
  imageDataUrl?: string;
  accentColor: string;
}

export interface CareerHistoryRecord {
  season: number;
  tier: CareerTierId;
  teamId?: string;
  teamName: string;
  teammateName: string;
  finalPos: number;
  points: number;
  wins: number;
  podiums: number;
  poles: number;
  fastestLaps?: number;
  driverOfTheDay?: number;
  isChampion: boolean;
  earningsCredits?: number;
  bestFinish?: number;
  contractMet?: boolean;
}

export interface CareerSeasonObjective {
  id: string;
  title: string;
  description: string;
  metric: 'wins' | 'podiums' | 'poles' | 'points' | 'top5_finishes' | 'champ_rank';
  targetValue: number;
  currentValue: number;
  rewardCredits: number;
  rewardReputation: number;
  rewardSkillPoints: number;
  completed: boolean;
}

export interface CareerNotificationItem {
  id: string;
  season: number;
  round: number;
  type: 'contrato' | 'conquista' | 'meta' | 'premio' | 'alerta' | 'patrocinador' | 'olheiro';
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface CareerMilestonesFlags {
  firstRace: boolean;
  firstPole: boolean;
  firstPodium: boolean;
  firstWin: boolean;
  firstF1Season: boolean;
  firstF1Win: boolean;
  firstTitle: boolean;
}

export interface CareerCarUpgrades {
  aero: number; // 0..4
  powerUnit: number; // 0..4
  chassis: number; // 0..4
  braking: number; // 0..4
}

export interface MyCareerSave {
  createdAt: string;
  driver: CustomDriverProfile;
  currentAge: number;
  seasonNumber: number;
  tier: CareerTierId;
  reputation: number;
  teamMorale: number;
  skillPoints: number;
  xp?: number;
  level?: number;
  xpToNextLevel?: number;
  credits?: number;
  totalEarningsCredits?: number;
  consecutiveUnderperformances?: number;
  attributes: DriverAttributes;
  carUpgrades?: CareerCarUpgrades;
  contract: CareerContract;
  pendingOffers: ContractOffer[];
  activeSponsor?: CareerSponsorDeal | null;
  scoutInvites?: CareerScoutInvite[];
  preRaceInterviewDoneRound?: number;
  pendingCelebration?: CareerCelebrationPayload | null;
  calendarTrackIds: string[];
  currentRoundIndex: number;
  currentSession: CareerWeekendSession;
  qualifyingGridPos: number;
  qualifyingOrderIds?: string[];
  practiceCompleted: boolean;
  seasonResults: CareerSeasonRaceResult[];
  driverStandings: CareerStandingsRow[];
  constructorStandings: CareerConstructorRow[];
  rivalries: CareerRivalState[];
  rivalMessages?: RivalMessageThread[];
  hasUnreadRivalMessages?: boolean;
  newsFeed: CareerNewsItem[];
  pendingEvent: CareerInteractiveEvent | null;
  seasonSummaryPending: boolean;
  seasonObjectives?: CareerSeasonObjective[];
  unlockedAchievements?: string[];
  notifications?: CareerNotificationItem[];
  milestones: CareerMilestonesFlags;
  stats: {
    races: number;
    wins: number;
    podiums: number;
    poles: number;
    fastestLaps: number;
    driverOfTheDay?: number;
    championships: number;
    bestFinish: number;
    bestLapSeconds: number;
    teamsDefended: string[];
    teammates: string[];
    totalOvertakes?: number;
    lapsCompleted?: number;
    rainWins?: number;
    cleanRaces?: number;
    teammateH2HWins?: number;
    teammateH2HLosses?: number;
    finishSum?: number;
  };
  seasonHistory: CareerHistoryRecord[];
  gallery: CareerMomentSnapshot[];
}

// ==========================================
// CONTAS DE JOGADOR & SINCRONIZAÇÃO
// ==========================================

export interface UserAccount {
  id: string;
  username: string;
  email: string;
  isGuest?: boolean;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string;
}

export interface StoryChapterProgress {
  completed: boolean;
  stars: 0 | 1 | 2 | 3;
  bestPosition?: number;
}

export interface AccountProgressPayload {
  version: number;
  selectedCharId?: string;
  settings: PlayerSettings;
  customization: CarCustomization;
  records: Record<string, TrackRecord>;
  unlockedTracks: string[];
  unlockedCars?: string[];
  unlockedTrophies: string[];
  storyUnlockedIndex: number;
  storyCompleted?: boolean;
  storyChaptersProgress?: Record<string, StoryChapterProgress>;
  myCareerSave: MyCareerSave | null;
  championshipStage?: number;
  championshipStandings?: ChampionshipStanding[];
  championshipCharId?: string;
  championshipLaps?: number;
  championshipRivalIds?: string[];
  championshipTotalStages?: 3 | 6 | 16;
  updatedAt?: string;
}

// ==========================================
// APRESENTAÇÃO PRÉ-CORRIDA & PÓDIO 3D
// ==========================================

export type FuelLoadMode = 'light_attack' | 'balanced' | 'full_save';

export interface PreRaceStrategy {
  tireCompound: TireCompound;
  setupPreset: CarCustomization['setupPreset'];
  fuelLoadMode: FuelLoadMode;
}

export interface RaceWeatherForecast {
  weather: TrackTheme['weather'];
  weatherLabel: string;
  ambientTempC: number;
  trackTempC: number;
  rainProbabilityPct: number;
  humidityPct: number;
  windKmh: number;
  trackConditionLabel: string;
  gripPct: number;
  recommendedCompound: TireCompound;
}

export interface GridOpponentInfo {
  id: string;
  gridPos: number;
  name: string;
  shortCode?: string;
  teamName: string;
  carNumber: string;
  color: string;
  secondaryColor: string;
  tireCompound: TireCompound;
  isPlayer: boolean;
  topSpeed: number;
  acceleration: number;
  handling: number;
}

export type PodiumCeremonyPhase =
  | 'climb'
  | 'award_p3'
  | 'award_p2'
  | 'award_p1'
  | 'celebration';

// ==========================================
// RANKING REGIONAL & MUNDIAL (PARTE C)
// ==========================================

export type LeaderboardRegionId =
  | 'america_sul'
  | 'europa'
  | 'america_norte'
  | 'asia_oceania';

export type LeaderboardScope = 'world' | 'regional';

export interface LeaderboardEntry {
  id: string;
  uid?: string;
  isSimulated: boolean;
  driverName: string;
  countryCode: string;
  nationality: string;
  region: LeaderboardRegionId;
  teamName: string;
  tier: CareerTierId;
  carNumber: string;
  rating: number;
  seasonNumber: number;
  championships: number;
  wins: number;
  podiums: number;
  poles: number;
  fastestLaps: number;
  potdAwards: number;
  baseDelta?: number;
  updatedAt: string;
}

export interface RankedLeaderboardRow extends LeaderboardEntry {
  isPlayer: boolean;
  worldRank: number;
  regionalRank: number;
  worldDelta: number;
  regionalDelta: number;
}


