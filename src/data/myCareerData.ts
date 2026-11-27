import {
  AIDifficulty,
  CarState,
  CareerCarUpgrades,
  CareerCelebrationPayload,
  CareerConstructorRow,
  CareerContract,
  CareerInteractiveEvent,
  CareerNewsItem,
  CareerNotificationItem,
  CareerRivalState,
  CareerScoutInvite,
  CareerSeasonObjective,
  CareerSponsorDeal,
  CareerStandingsRow,
  CareerTeamDef,
  CareerTierId,
  CarCustomization,
  CharacterDef,
  ContractOffer,
  CustomDriverProfile,
  DriverAttributes,
  LiveryPattern,
  MyCareerSave,
  RivalDialogueOption,
  RivalMessageChannel,
  RivalMessageThread,
  RivalPersonality,
} from '../types/game';

export const OFFICIAL_F1_POINTS_TABLE: readonly number[] = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];

export interface CountryOption {
  name: string;
  code: string;
  flagColors: [string, string, string];
}

export const CAREER_COUNTRIES: CountryOption[] = [
  { name: 'Brasil', code: 'BRA', flagColors: ['#16a34a', '#facc15', '#1e3a8a'] },
  { name: 'Reino Unido', code: 'GBR', flagColors: ['#1e3a8a', '#ffffff', '#dc2626'] },
  { name: 'Itália', code: 'ITA', flagColors: ['#16a34a', '#ffffff', '#dc2626'] },
  { name: 'Alemanha', code: 'GER', flagColors: ['#0f172a', '#dc2626', '#facc15'] },
  { name: 'França', code: 'FRA', flagColors: ['#1d4ed8', '#ffffff', '#dc2626'] },
  { name: 'Estados Unidos', code: 'USA', flagColors: ['#1d4ed8', '#ffffff', '#dc2626'] },
  { name: 'Japão', code: 'JPN', flagColors: ['#ffffff', '#dc2626', '#ffffff'] },
  { name: 'Espanha', code: 'ESP', flagColors: ['#dc2626', '#facc15', '#dc2626'] },
  { name: 'Holanda', code: 'NED', flagColors: ['#dc2626', '#ffffff', '#1d4ed8'] },
  { name: 'Austrália', code: 'AUS', flagColors: ['#1e3a8a', '#ffffff', '#dc2626'] },
  { name: 'Canadá', code: 'CAN', flagColors: ['#dc2626', '#ffffff', '#dc2626'] },
  { name: 'México', code: 'MEX', flagColors: ['#16a34a', '#ffffff', '#dc2626'] },
  { name: 'Finlândia', code: 'FIN', flagColors: ['#ffffff', '#1d4ed8', '#ffffff'] },
  { name: 'Argentina', code: 'ARG', flagColors: ['#38bdf8', '#ffffff', '#38bdf8'] },
  { name: 'Colômbia', code: 'COL', flagColors: ['#facc15', '#1d4ed8', '#dc2626'] },
  { name: 'Portugal', code: 'POR', flagColors: ['#16a34a', '#dc2626', '#facc15'] },
];

export const DEFAULT_CUSTOM_DRIVER: CustomDriverProfile = {
  firstName: 'Lucas',
  lastName: 'Almeida',
  nickname: 'Relâmpago',
  nationality: 'Brasil',
  countryCode: 'BRA',
  flagColors: ['#16a34a', '#facc15', '#1e3a8a'],
  startingAge: 16,
  carNumber: '21',
  faceShape: 'oval',
  hairStyle: 'short',
  hairColor: '#1c1917',
  eyeColor: '#451a03',
  skinTone: '#dfa378',
  heightCm: 176,
  bodyType: 'athletic',
  helmet: {
    baseColor: '#facc15',
    accentColor1: '#16a34a',
    accentColor2: '#1d4ed8',
    pattern: 'bands',
    showFlag: true,
    showNumber: true,
    sponsorText: 'BRASIL GP',
    visorTint: 'smoke',
  },
  suit: {
    primaryColor: '#0f172a',
    secondaryColor: '#facc15',
    sleeveStyle: 'striped',
    showDriverName: true,
    showFlag: true,
    sponsorText: 'APEX RACING',
    gloveColor: '#f8fafc',
    bootColor: '#0f172a',
  },
};

export const DEFAULT_CAREER_ATTRIBUTES: DriverAttributes = {
  qualifyingPace: 46,
  consistency: 48,
  tireManagement: 44,
  wetSkill: 45,
  corneringPrecision: 47,
  brakingControl: 46,
  fuelManagement: 45,
  overtaking: 47,
};

export interface CareerTierInfo {
  id: CareerTierId;
  order: number;
  name: string;
  shortName: string;
  subtitle: string;
  difficulty: AIDifficulty;
  lapsPerRace: number;
  topSpeedBase: number;
  calendarTrackIds: string[];
  minAgeLabel: string;
  nextTier?: CareerTierId;
  promotionPointsRank: number;
}

export const CAREER_TIERS: Record<CareerTierId, CareerTierInfo> = {
  kart: {
    id: 'kart',
    order: 1,
    name: 'Campeonato Nacional de Kart',
    shortName: 'Kart',
    subtitle: 'Categoria de Base · Chassi 125cc',
    difficulty: 'easy',
    lapsPerRace: 2,
    topSpeedBase: 148,
    calendarTrackIds: ['interlagos', 'donington', 'monaco'],
    minAgeLabel: 'Início no Kartódromo',
    nextTier: 'f4',
    promotionPointsRank: 3,
  },
  f4: {
    id: 'f4',
    order: 2,
    name: 'Fórmula 4 Regional',
    shortName: 'Fórmula 4',
    subtitle: 'Primeiros Monopostos · Asas Simples',
    difficulty: 'easy',
    lapsPerRace: 3,
    topSpeedBase: 245,
    calendarTrackIds: ['interlagos', 'monza', 'donington', 'suzuka'],
    minAgeLabel: 'Monopostos de Entrada',
    nextTier: 'f3',
    promotionPointsRank: 3,
  },
  f3: {
    id: 'f3',
    order: 3,
    name: 'Fórmula 3 Internacional',
    shortName: 'Fórmula 3',
    subtitle: 'Disputa Acirrada Roda a Roda',
    difficulty: 'medium',
    lapsPerRace: 3,
    topSpeedBase: 278,
    calendarTrackIds: ['donington', 'silverstone', 'monaco', 'spa', 'monza'],
    minAgeLabel: 'Vitrine para a Europa',
    nextTier: 'f2',
    promotionPointsRank: 3,
  },
  f2: {
    id: 'f2',
    order: 4,
    name: 'Fórmula 2 Mundial',
    shortName: 'Fórmula 2',
    subtitle: 'Antecâmara da Fórmula 1 · Estratégia de Box',
    difficulty: 'medium',
    lapsPerRace: 3,
    topSpeedBase: 306,
    calendarTrackIds: ['interlagos', 'silverstone', 'monaco', 'spa', 'monza', 'yas_marina'],
    minAgeLabel: 'Último Degrau Antes da F1',
    nextTier: 'f1',
    promotionPointsRank: 2,
  },
  f1: {
    id: 'f1',
    order: 5,
    name: 'Campeonato Mundial de Fórmula 1',
    shortName: 'Fórmula 1',
    subtitle: 'A Elite do Automobilismo Mundial',
    difficulty: 'hard',
    lapsPerRace: 4,
    topSpeedBase: 332,
    calendarTrackIds: [
      'interlagos',
      'imola',
      'monaco',
      'montreal',
      'red_bull_ring',
      'silverstone',
      'hungaroring',
      'spa',
      'zandvoort',
      'monza',
      'marina_bay',
      'suzuka',
      'cota',
      'yas_marina',
    ],
    minAgeLabel: 'Categoria Principal',
    promotionPointsRank: 1,
  },
};

export const CAREER_TEAMS: CareerTeamDef[] = [
  // KART
  {
    id: 'kart_paulista',
    name: 'Kart Paulista Júnior',
    tier: 'kart',
    carModelType: 'kart',
    manufacturer: 'TechKart Brasil',
    engineSupplier: 'Rotax 125cc Júnior',
    primaryColor: '#16a34a',
    secondaryColor: '#facc15',
    wingColor: '#facc15',
    performanceRating: 52,
    reputationRequired: 0,
    teammateId: 'tm_kart_1',
    teammateName: 'Gabriel Costa',
    teammateSkill: 50,
    baseSalaryLabel: 'Apoio Familiar',
    description: 'Equipe modesta de kartódromo para revelar novos talentos brasileiros.',
  },
  {
    id: 'kart_euro',
    name: 'CRG Kart Factory',
    tier: 'kart',
    carModelType: 'kart',
    manufacturer: 'CRG Racing Chassis',
    engineSupplier: 'TM Kart KZ-R2',
    primaryColor: '#dc2626',
    secondaryColor: '#f8fafc',
    wingColor: '#111827',
    performanceRating: 58,
    reputationRequired: 45,
    teammateId: 'tm_kart_2',
    teammateName: 'Matteo Rossi',
    teammateSkill: 56,
    baseSalaryLabel: 'Contrato Júnior',
    description: 'Estrutura oficial de fábrica com motores acertados para pista molhada.',
  },

  // F4
  {
    id: 'f4_brasil',
    name: 'Veloce F4 Squadra',
    tier: 'f4',
    carModelType: 'modern',
    manufacturer: 'Tatuus F4-T421',
    engineSupplier: 'Abarth 1.4L Turbo',
    primaryColor: '#0284c7',
    secondaryColor: '#f8fafc',
    wingColor: '#0f172a',
    performanceRating: 60,
    reputationRequired: 60,
    teammateId: 'tm_f4_1',
    teammateName: 'Rafael Moura',
    teammateSkill: 59,
    baseSalaryLabel: 'R$ 15 mil / temp',
    description: 'Equipe de entrada na Fórmula 4 focada em consistência e aprendizado.',
  },
  {
    id: 'f4_prema',
    name: 'Apex Junior Motorsport',
    tier: 'f4',
    carModelType: 'modern',
    manufacturer: 'Tatuus F4-T421 Evo',
    engineSupplier: 'Autotecnica V4',
    primaryColor: '#dc2626',
    secondaryColor: '#16a34a',
    wingColor: '#ffffff',
    performanceRating: 67,
    reputationRequired: 120,
    teammateId: 'tm_f4_2',
    teammateName: 'Oliver Bear',
    teammateSkill: 65,
    baseSalaryLabel: 'R$ 30 mil / temp',
    description: 'Time vencedor da F4 com ótimo equilíbrio aerodinâmico em curvas lentas.',
  },

  // F3
  {
    id: 'f3_trident',
    name: 'Trident Euro F3',
    tier: 'f3',
    carModelType: 'modern',
    manufacturer: 'Dallara F3-2025',
    engineSupplier: 'Mecachrome 3.4L V6',
    primaryColor: '#1d4ed8',
    secondaryColor: '#facc15',
    wingColor: '#f8fafc',
    performanceRating: 71,
    reputationRequired: 160,
    teammateId: 'tm_f3_1',
    teammateName: 'Liam Navarro',
    teammateSkill: 70,
    baseSalaryLabel: '€ 45 mil / temp',
    description: 'Equipe sólida no pelotão intermediário da Fórmula 3 Internacional.',
  },
  {
    id: 'f3_carlin',
    name: 'Britannia Racing F3',
    tier: 'f3',
    carModelType: 'modern',
    manufacturer: 'Dallara F3-2025 Aero',
    engineSupplier: 'Mecachrome 3.4L V6 Works',
    primaryColor: '#eab308',
    secondaryColor: '#0f172a',
    wingColor: '#0f172a',
    performanceRating: 78,
    reputationRequired: 230,
    teammateId: 'tm_f3_2',
    teammateName: 'Theo Lindqvist',
    teammateSkill: 75,
    baseSalaryLabel: '€ 75 mil / temp',
    description: 'Equipe tradicional da Inglaterra que revela futuros pilotos da Fórmula 1.',
  },

  // F2
  {
    id: 'f2_dams',
    name: 'DAMS GP Racing',
    tier: 'f2',
    carModelType: 'modern',
    manufacturer: 'Dallara F2-2024',
    engineSupplier: 'Mecachrome 3.4L Turbo V6',
    primaryColor: '#0ea5e9',
    secondaryColor: '#0f172a',
    wingColor: '#f8fafc',
    performanceRating: 80,
    reputationRequired: 280,
    teammateId: 'tm_f2_1',
    teammateName: 'Pierre Delacroix',
    teammateSkill: 79,
    baseSalaryLabel: '€ 140 mil / temp',
    description: 'Chassi competitivo para pontuar com regularidade e chamar atenção da F1.',
  },
  {
    id: 'f2_invicta',
    name: 'Invicta Virtuosi F2',
    tier: 'f2',
    carModelType: 'modern',
    manufacturer: 'Dallara F2-2024 Pro',
    engineSupplier: 'Mecachrome 3.4L Turbo Works',
    primaryColor: '#facc15',
    secondaryColor: '#111827',
    wingColor: '#111827',
    performanceRating: 86,
    reputationRequired: 360,
    teammateId: 'tm_f2_2',
    teammateName: 'Kimi Sato',
    teammateSkill: 84,
    baseSalaryLabel: '€ 220 mil / temp',
    description: 'Candidata ao título da F2 com pit stops rápidos e ótimo acerto de freada.',
  },

  // F1 (Pequena -> Média -> Ponta -> Campeã!)
  {
    id: 'f1_haas_sauber',
    name: 'Sauber / Haas GP',
    tier: 'f1',
    carModelType: 'modern',
    manufacturer: 'Apex Chassis Works',
    engineSupplier: 'Ferrari 067/V6 Híbrido',
    primaryColor: '#334155',
    secondaryColor: '#10b981',
    wingColor: '#0f172a',
    performanceRating: 74,
    reputationRequired: 420,
    teammateId: 'tm_f1_small',
    teammateName: 'Nico Hulken',
    teammateSkill: 76,
    baseSalaryLabel: '€ 650 mil / ano',
    description: 'Equipe desafiante da F1 moderna: pacote enxuto, ideal para surpreender o grid.',
  },
  {
    id: 'f1_williams',
    name: 'Williams Racing F1',
    tier: 'f1',
    carModelType: 'modern',
    manufacturer: 'Grove Aero FW-26',
    engineSupplier: 'Mercedes-AMG HPP V6',
    primaryColor: '#1d4ed8',
    secondaryColor: '#f8fafc',
    wingColor: '#38bdf8',
    performanceRating: 84,
    reputationRequired: 560,
    teammateId: 'tm_f1_mid',
    teammateName: 'Alex Alboni',
    teammateSkill: 83,
    baseSalaryLabel: '€ 1,8M / ano',
    description: 'Equipe tradicional do pelotão intermediário com alta velocidade de reta.',
  },
  {
    id: 'f1_mclaren',
    name: 'McLaren Papaya F1',
    tier: 'f1',
    carModelType: 'modern',
    manufacturer: 'Woking Carbon MCL-26',
    engineSupplier: 'Mercedes-AMG High Performance',
    primaryColor: '#f97316',
    secondaryColor: '#0f172a',
    wingColor: '#38bdf8',
    performanceRating: 94,
    reputationRequired: 720,
    teammateId: 'tm_f1_top1',
    teammateName: 'Lando Bennett',
    teammateSkill: 92,
    baseSalaryLabel: '€ 6,5M / ano',
    description: 'Equipe de ponta lutando por pole positions, vitórias e título de construtores.',
  },
  {
    id: 'f1_ferrari',
    name: 'Scuderia Rosso F1',
    tier: 'f1',
    carModelType: 'modern',
    manufacturer: 'Maranello Scuderia SF-26',
    engineSupplier: 'Rosso V6 Turbo Híbrido',
    primaryColor: '#dc2626',
    secondaryColor: '#facc15',
    wingColor: '#111827',
    performanceRating: 98,
    reputationRequired: 850,
    teammateId: 'tm_f1_champ',
    teammateName: 'Charles Moretti',
    teammateSkill: 95,
    baseSalaryLabel: '€ 11,0M / ano',
    description: 'A equipe campeã mais cobiçada do grid: motor de ponta e pressão máxima por títulos.',
  },
];

const TIER_RIVALS: Record<CareerTierId, { id: string; name: string; teamName: string; color: string; secondary: string; helmet: string; num: string; perf: number }[]> = {
  kart: [
    { id: 'rk_1', name: 'Pedro Bastos', teamName: 'Sul Kart Racing', color: '#2563eb', secondary: '#ffffff', helmet: '#ffffff', num: '7', perf: 54 },
    { id: 'rk_2', name: 'Enzo Ferraz', teamName: 'Speedway SP', color: '#ef4444', secondary: '#facc15', helmet: '#ef4444', num: '14', perf: 55 },
    { id: 'rk_3', name: 'Arthur Melo', teamName: 'Interlagos Kart', color: '#eab308', secondary: '#0f172a', helmet: '#0f172a', num: '33', perf: 52 },
    { id: 'rk_4', name: 'Bruno Dias', teamName: 'Velo Kart', color: '#0f766e', secondary: '#e2e8f0', helmet: '#38bdf8', num: '9', perf: 51 },
    { id: 'rk_5', name: 'Igor Azevedo', teamName: 'Minas Kart Club', color: '#7c3aed', secondary: '#f8fafc', helmet: '#facc15', num: '88', perf: 50 },
    { id: 'rk_6', name: 'Caio Nogueira', teamName: 'Litoral GP', color: '#ea580c', secondary: '#ffffff', helmet: '#16a34a', num: '44', perf: 49 },
  ],
  f4: [
    { id: 'rf4_1', name: 'Hugo Martins', teamName: 'Veloce F4', color: '#1d4ed8', secondary: '#ffffff', helmet: '#38bdf8', num: '18', perf: 65 },
    { id: 'rf4_2', name: 'Luca Bianchi', teamName: 'Monza Junior', color: '#dc2626', secondary: '#16a34a', helmet: '#ffffff', num: '12', perf: 66 },
    { id: 'rf4_3', name: 'Sander Vermeulen', teamName: 'Dutch F4', color: '#f97316', secondary: '#0f172a', helmet: '#f97316', num: '31', perf: 63 },
    { id: 'rf4_4', name: 'Tomás Rivera', teamName: 'Iberica F4', color: '#ca8a04', secondary: '#dc2626', helmet: '#facc15', num: '22', perf: 62 },
    { id: 'rf4_5', name: 'Noah Campbell', teamName: 'Silverstone Acad.', color: '#0f172a', secondary: '#38bdf8', helmet: '#38bdf8', num: '55', perf: 61 },
    { id: 'rf4_6', name: 'Ren Takahashi', teamName: 'Fuji F4', color: '#ffffff', secondary: '#dc2626', helmet: '#dc2626', num: '15', perf: 60 },
  ],
  f3: [
    { id: 'rf3_1', name: 'Callum Vance', teamName: 'Britannia F3', color: '#0f172a', secondary: '#facc15', helmet: '#facc15', num: '3', perf: 77 },
    { id: 'rf3_2', name: 'Lorenzo Conti', teamName: 'Prema Euro', color: '#dc2626', secondary: '#ffffff', helmet: '#16a34a', num: '8', perf: 76 },
    { id: 'rf3_3', name: 'Mikael Korhonen', teamName: 'Nordic F3', color: '#0284c7', secondary: '#ffffff', helmet: '#e2e8f0', num: '77', perf: 74 },
    { id: 'rf3_4', name: 'Sebastián Ortiz', teamName: 'Campos F3', color: '#eab308', secondary: '#111827', helmet: '#dc2626', num: '16', perf: 73 },
    { id: 'rf3_5', name: 'Jules Mercier', teamName: 'ART France', color: '#1e293b', secondary: '#ef4444', helmet: '#38bdf8', num: '25', perf: 72 },
    { id: 'rf3_6', name: 'Kenji Mori', teamName: 'Suzuka F3', color: '#991b1b', secondary: '#f8fafc', helmet: '#ffffff', num: '29', perf: 70 },
  ],
  f2: [
    { id: 'rf2_1', name: 'Viktor Lindholm', teamName: 'Invicta F2', color: '#ca8a04', secondary: '#0f172a', helmet: '#facc15', num: '4', perf: 86 },
    { id: 'rf2_2', name: 'Gabriel Borto', teamName: 'Virtuosi Brasil', color: '#16a34a', secondary: '#facc15', helmet: '#facc15', num: '10', perf: 85 },
    { id: 'rf2_3', name: 'Andrea Antonelli', teamName: 'Prema F2', color: '#dc2626', secondary: '#ffffff', helmet: '#38bdf8', num: '12', perf: 84 },
    { id: 'rf2_4', name: 'Isack Chevalier', teamName: 'DAMS F2', color: '#1d4ed8', secondary: '#f8fafc', helmet: '#ef4444', num: '6', perf: 82 },
    { id: 'rf2_5', name: 'Zane Maloney', teamName: 'Rodin F2', color: '#0f172a', secondary: '#22c55e', helmet: '#ffffff', num: '20', perf: 81 },
    { id: 'rf2_6', name: 'Ayumu Hayashi', teamName: 'MP Honda F2', color: '#f97316', secondary: '#0f172a', helmet: '#dc2626', num: '17', perf: 79 },
  ],
  f1: [
    { id: 'rf1_1', name: 'Max Vermeer', teamName: 'Red Bull GP', color: '#1e1b4b', secondary: '#facc15', helmet: '#facc15', num: '1', perf: 98 },
    { id: 'rf1_2', name: 'Charles Moretti', teamName: 'Scuderia Rosso', color: '#dc2626', secondary: '#facc15', helmet: '#dc2626', num: '16', perf: 96 },
    { id: 'rf1_3', name: 'Lando Bennett', teamName: 'McLaren Papaya', color: '#f97316', secondary: '#0f172a', helmet: '#eab308', num: '4', perf: 94 },
    { id: 'rf1_4', name: 'Lewis Sterling', teamName: 'Silver Arrows F1', color: '#0f172a', secondary: '#14b8a6', helmet: '#7c3aed', num: '44', perf: 93 },
    { id: 'rf1_5', name: 'Fernando Alonsa', teamName: 'Aston British GP', color: '#065f46', secondary: '#bef264', helmet: '#38bdf8', num: '14', perf: 88 },
    { id: 'rf1_6', name: 'Alex Alboni', teamName: 'Williams Heritage', color: '#1d4ed8', secondary: '#ffffff', helmet: '#f8fafc', num: '23', perf: 84 },
    { id: 'rf1_7', name: 'Carlos Sainz Jr', teamName: 'Sauber / Haas GP', color: '#334155', secondary: '#10b981', helmet: '#ef4444', num: '55', perf: 86 },
  ],
};

function getFilteredTierRivals(team: CareerTeamDef, tier: CareerTierId) {
  const teammateLower = team.teammateName.trim().toLowerCase();
  return TIER_RIVALS[tier]
    .filter((r) => r.name.trim().toLowerCase() !== teammateLower)
    .slice(0, 6);
}

export function sortDriverStandings(rows: CareerStandingsRow[]): CareerStandingsRow[] {
  return [...rows].sort(
    (a, b) =>
      b.points - a.points ||
      b.wins - a.wins ||
      b.podiums - a.podiums ||
      b.poles - a.poles ||
      (b.fastestLaps || 0) - (a.fastestLaps || 0)
  );
}

export function sortConstructorStandings(rows: CareerConstructorRow[]): CareerConstructorRow[] {
  return [...rows].sort(
    (a, b) =>
      b.points - a.points ||
      (b.wins ?? 0) - (a.wins ?? 0) ||
      (b.podiums ?? 0) - (a.podiums ?? 0)
  );
}

export function getTeamById(teamId: string): CareerTeamDef {
  return CAREER_TEAMS.find((t) => t.id === teamId) || CAREER_TEAMS[0];
}

export function getTeamsForTier(tier: CareerTierId): CareerTeamDef[] {
  return CAREER_TEAMS.filter((t) => t.tier === tier);
}

export function getDriverFullName(driver: CustomDriverProfile): string {
  return `${driver.firstName} ${driver.lastName}`.trim() || 'Piloto Personalizado';
}

export function computeOverallRating(attrs: DriverAttributes): number {
  const vals = Object.values(attrs);
  return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
}

export const DEFAULT_CAR_UPGRADES: CareerCarUpgrades = {
  aero: 0,
  powerUnit: 0,
  chassis: 0,
  braking: 0,
};

export interface CareerCarUpgradeDef {
  key: keyof CareerCarUpgrades;
  label: string;
  shortLabel: string;
  desc: string;
  impactLabel: string;
  baseCostMultiplier: number;
}

export const CAREER_CAR_UPGRADES: CareerCarUpgradeDef[] = [
  {
    key: 'aero',
    label: 'Pacote Aerodinâmico',
    shortLabel: 'Aero',
    desc: 'Asa dianteira, assoalho e difusor para maior pressão em curvas rápidas.',
    impactLabel: '+Aderência & Visual 3D',
    baseCostMultiplier: 1.0,
  },
  {
    key: 'powerUnit',
    label: 'Unidade de Potência',
    shortLabel: 'Motor',
    desc: 'Mapeamento eletrônico, admissão e entrega de torque em retas longas.',
    impactLabel: '+Vel. Final & Retomada',
    baseCostMultiplier: 1.15,
  },
  {
    key: 'chassis',
    label: 'Chassi & Suspensão',
    shortLabel: 'Chassi',
    desc: 'Redução de peso estrutural e resposta precisa nas mudanças de direção.',
    impactLabel: '+Agilidade & Equilíbrio',
    baseCostMultiplier: 0.95,
  },
  {
    key: 'braking',
    label: 'Freios & Gestão Térmica',
    shortLabel: 'Freios',
    desc: 'Dutos de carbono e estabilidade nas freadas fortes antes das chicanes.',
    impactLabel: '+Freada & Tração',
    baseCostMultiplier: 0.9,
  },
];

export function getCarUpgradeCost(
  tier: CareerTierId,
  partKey: keyof CareerCarUpgrades,
  currentLevel: number
): number {
  const tierBase: Record<CareerTierId, number> = {
    kart: 2600,
    f4: 6800,
    f3: 15500,
    f2: 34000,
    f1: 95000,
  };
  const def = CAREER_CAR_UPGRADES.find((u) => u.key === partKey);
  const mult = def?.baseCostMultiplier ?? 1;
  const levelScale = 1 + currentLevel * 0.65;
  return Math.round((tierBase[tier] * mult * levelScale) / 100) * 100;
}

export function getCarUpgradeSummary(save: MyCareerSave): {
  upgrades: CareerCarUpgrades;
  totalInstalled: number;
  maxTotal: number;
  effectivePerformance: number;
} {
  const upgrades: CareerCarUpgrades = {
    aero: Math.max(0, Math.min(4, save.carUpgrades?.aero ?? 0)),
    powerUnit: Math.max(0, Math.min(4, save.carUpgrades?.powerUnit ?? 0)),
    chassis: Math.max(0, Math.min(4, save.carUpgrades?.chassis ?? 0)),
    braking: Math.max(0, Math.min(4, save.carUpgrades?.braking ?? 0)),
  };
  const totalInstalled =
    upgrades.aero + upgrades.powerUnit + upgrades.chassis + upgrades.braking;
  const team = getTeamById(save.contract.teamId);
  const effectivePerformance = Math.min(
    99,
    Math.round(team.performanceRating + totalInstalled * 0.75)
  );
  return {
    upgrades,
    totalInstalled,
    maxTotal: 16,
    effectivePerformance,
  };
}

export function computeCareerAeroUpgradeLevel(save: MyCareerSave): number {
  const explicitAero = save.carUpgrades?.aero ?? 0;
  const totalUpgrades =
    (save.carUpgrades?.aero ?? 0) +
    (save.carUpgrades?.powerUnit ?? 0) +
    (save.carUpgrades?.chassis ?? 0) +
    (save.carUpgrades?.braking ?? 0);
  if (totalUpgrades > 0) {
    return Math.max(
      0,
      Math.min(4, Math.max(explicitAero, Math.round(totalUpgrades / 3.5)))
    );
  }
  const team = getTeamById(save.contract.teamId);
  const ovr = computeOverallRating(save.attributes);
  const tierBonus =
    save.tier === 'f1' ? 2 : save.tier === 'f2' ? 1 : 0;
  const score =
    tierBonus +
    ((save.level ?? 1) >= 4 ? 1 : 0) +
    (ovr >= 72 ? 1 : 0) +
    (team.performanceRating >= 88 ? 1 : 0) +
    (save.attributes.wetSkill >= 68 && save.attributes.corneringPrecision >= 68 ? 1 : 0);
  return Math.max(0, Math.min(4, score));
}

export function buildCareerCarCustomization(
  save: MyCareerSave,
  setupPreset: CarCustomization['setupPreset'] = 'balanced'
): CarCustomization {
  const team = getTeamById(save.contract.teamId);
  const tierPatterns: Record<CareerTierId, LiveryPattern> = {
    kart: 'racing_stripes',
    f4: 'arrow',
    f3: 'split',
    f2: 'racing_stripes',
    f1: team.performanceRating >= 92 ? 'arrow' : 'split',
  };
  const wingStyle: CarCustomization['wingStyle'] =
    setupPreset === 'downforce'
      ? 'high_downforce'
      : setupPreset === 'top_speed'
      ? 'low_drag'
      : 'standard';

  return {
    primaryColor: team.primaryColor,
    secondaryColor: team.secondaryColor,
    wingColor: team.wingColor,
    carNumber: save.driver.carNumber,
    setupPreset,
    liveryPattern: tierPatterns[save.tier] || 'arrow',
    tireWallColor: save.tier === 'kart' ? 'medium' : 'soft',
    wingStyle,
    sponsorText: save.activeSponsor?.name || save.driver.suit.sponsorText || team.name.split(' ')[0],
    careerUpgradeLevel: computeCareerAeroUpgradeLevel(save),
  };
}

export function buildCareerPlayerCharDef(save: MyCareerSave): CharacterDef {
  const team = getTeamById(save.contract.teamId);
  const tierInfo = CAREER_TIERS[save.tier];
  const ovr = computeOverallRating(save.attributes);
  const { upgrades } = getCarUpgradeSummary(save);

  // Team car performance + purchased car upgrades genuinely separate small teams vs top champion teams!
  const teamPerfDelta = (team.performanceRating - 75) * 0.45;
  const skillDelta = (ovr - 50) * 0.25;
  const topSpeed = Math.round(
    tierInfo.topSpeedBase + teamPerfDelta + skillDelta * 0.45 + upgrades.powerUnit * 1.6 + upgrades.aero * 0.5
  );
  const acceleration = Math.max(
    55,
    Math.min(
      99,
      Math.round(team.performanceRating * 0.78 + save.attributes.overtaking * 0.2 + upgrades.powerUnit * 1.4 + upgrades.chassis * 0.8)
    )
  );
  const handling = Math.max(
    60,
    Math.min(
      100,
      Math.round(team.performanceRating * 0.72 + save.attributes.corneringPrecision * 0.26 + upgrades.aero * 1.3 + upgrades.chassis * 1.0 + upgrades.braking * 0.9)
    )
  );

  return {
    id: 'custom_career_driver',
    name: getDriverFullName(save.driver),
    teamName: `${team.name} #${save.driver.carNumber}`,
    quote: `Piloto ${save.driver.nationality} · ${tierInfo.shortName}`,
    color: team.primaryColor,
    secondaryColor: team.secondaryColor,
    suitColor: save.driver.suit.primaryColor,
    helmetColor: save.driver.helmet.baseColor,
    helmetStripes: false,
    liveryPattern: save.tier === 'f1' ? 'arrow' : 'split',
    sponsorText: save.activeSponsor?.name || save.driver.suit.sponsorText || team.name.split(' ')[0],
    carNumber: save.driver.carNumber,
    glowColor: team.secondaryColor,
    carModelType: team.carModelType,
    manufacturerId: team.id,
    stats: {
      topSpeed,
      acceleration,
      handling,
      weight: save.tier === 'kart' ? 42 : 72,
    },
    unlocked: true,
  };
}

export function buildCareerRivalsCharDefs(save: MyCareerSave): CharacterDef[] {
  const team = getTeamById(save.contract.teamId);
  const tierInfo = CAREER_TIERS[save.tier];
  const pool = getFilteredTierRivals(team, save.tier);
  const rivalPatterns: LiveryPattern[] = ['racing_stripes', 'arrow', 'split', 'classic'];

  // Include teammate with same team livery + 6 rival cars
  const teammateDef: CharacterDef = {
    id: team.teammateId,
    name: `${team.teammateName} (Companheiro)`,
    teamName: team.name,
    quote: 'Disputando décimos dentro da própria equipe.',
    color: team.primaryColor,
    secondaryColor: team.secondaryColor,
    suitColor: team.primaryColor,
    helmetColor: '#f8fafc',
    liveryPattern: save.tier === 'f1' ? 'arrow' : 'split',
    sponsorText: team.name.split(' ')[0],
    carNumber: String((Number(save.driver.carNumber) % 90) + 2),
    glowColor: team.secondaryColor,
    carModelType: team.carModelType,
    manufacturerId: team.id,
    stats: {
      topSpeed: Math.round(tierInfo.topSpeedBase + (team.performanceRating - 75) * 0.45),
      acceleration: Math.min(97, team.performanceRating),
      handling: Math.min(97, Math.round(team.teammateSkill * 0.96)),
      weight: save.tier === 'kart' ? 42 : 72,
    },
    unlocked: true,
  };

  const rivalDefs: CharacterDef[] = pool.map((r, idx) => ({
    id: r.id,
    name: r.name,
    teamName: r.teamName,
    quote: 'Ritmo competitivo em todas as sessões.',
    color: r.color,
    secondaryColor: r.secondary,
    suitColor: r.color,
    helmetColor: r.helmet,
    liveryPattern: rivalPatterns[idx % rivalPatterns.length],
    sponsorText: r.teamName.split(' ')[0].toUpperCase(),
    carNumber: r.num,
    glowColor: r.secondary,
    carModelType: tierInfo.id === 'kart' ? 'kart' : 'modern',
    manufacturerId: r.id,
    stats: {
      topSpeed: Math.round(tierInfo.topSpeedBase + (r.perf - 75) * 0.44),
      acceleration: Math.min(98, r.perf),
      handling: Math.min(98, r.perf),
      weight: save.tier === 'kart' ? 42 : 72,
    },
    unlocked: true,
  }));

  return [teammateDef, ...rivalDefs];
}

function buildInitialStandings(
  driver: CustomDriverProfile,
  team: CareerTeamDef,
  tier: CareerTierId
): CareerStandingsRow[] {
  const playerRow: CareerStandingsRow = {
    id: 'custom_career_driver',
    name: getDriverFullName(driver),
    teamId: team.id,
    teamName: team.name,
    color: team.primaryColor,
    points: 0,
    wins: 0,
    podiums: 0,
    poles: 0,
    fastestLaps: 0,
    driverOfTheDay: 0,
    isPlayer: true,
  };
  const teammateRow: CareerStandingsRow = {
    id: team.teammateId,
    name: team.teammateName,
    teamId: team.id,
    teamName: team.name,
    color: team.primaryColor,
    points: 0,
    wins: 0,
    podiums: 0,
    poles: 0,
    fastestLaps: 0,
    driverOfTheDay: 0,
  };
  const rivalsRows: CareerStandingsRow[] = getFilteredTierRivals(team, tier).map((r) => ({
    id: r.id,
    name: r.name,
    teamId: `team_${r.id}`,
    teamName: r.teamName,
    color: r.color,
    points: 0,
    wins: 0,
    podiums: 0,
    poles: 0,
    fastestLaps: 0,
    driverOfTheDay: 0,
  }));
  return [playerRow, teammateRow, ...rivalsRows];
}

const PERSONALITY_POOL: RivalPersonality[] = [
  'agressivo',
  'calculista',
  'arrogante',
  'leal',
  'estrategista',
];

export const RIVAL_PERSONALITY_INFO: Record<
  RivalPersonality,
  { label: string; bioHint: string; baseAggression: number }
> = {
  agressivo: {
    label: 'Agressivo',
    bioHint: 'Freia no limite e não cede espaço em disputas roda a roda.',
    baseAggression: 82,
  },
  calculista: {
    label: 'Calculista',
    bioHint: 'Analisa telemetria, evita erros bobos e ataca na janela certa.',
    baseAggression: 62,
  },
  arrogante: {
    label: 'Arrogante',
    bioHint: 'Confiante em excesso na imprensa e difícil de aceitar derrotas.',
    baseAggression: 76,
  },
  leal: {
    label: 'Leal',
    bioHint: 'Competidor duro porém limpo; reconhece o mérito quando superado.',
    baseAggression: 58,
  },
  estrategista: {
    label: 'Estrategista',
    bioHint: 'Poupa pneus no início para crescer nas voltas decisivas.',
    baseAggression: 66,
  },
};

function getPersonalityForRival(id: string, index: number, isTeammate = false): RivalPersonality {
  if (isTeammate) {
    return id.includes('f1') || id.includes('f2') ? 'estrategista' : 'leal';
  }
  const hash = id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), index * 7);
  return PERSONALITY_POOL[hash % PERSONALITY_POOL.length];
}

export function enrichRivalWithPersonality(riv: CareerRivalState, index = 0): CareerRivalState {
  const personality =
    riv.personality || getPersonalityForRival(riv.rivalId, index, Boolean(riv.isTeammate));
  const meta = RIVAL_PERSONALITY_INFO[personality];
  return {
    ...riv,
    personality,
    personalityLabel: riv.personalityLabel || meta.label,
    bio: riv.bio || meta.bioHint,
    h2hWins: riv.h2hWins ?? 0,
    h2hLosses: riv.h2hLosses ?? 0,
    streak: riv.streak ?? 0,
    aiAggression: riv.aiAggression ?? meta.baseAggression,
  };
}

function buildInitialRivals(team: CareerTeamDef, tier: CareerTierId): CareerRivalState[] {
  const tm = enrichRivalWithPersonality(
    {
      rivalId: team.teammateId,
      name: team.teammateName,
      teamName: team.name,
      helmetColor: '#f8fafc',
      carColor: team.primaryColor,
      carNumber: String((Number('12') % 90) + 3),
      tension: 25,
      respect: 60,
      relationLabel: 'Respeito Mútuo',
      lastQuote:
        'Vamos trabalhar juntos para levar a equipe ao pódio, mas na pista cada milésimo conta.',
      isTeammate: true,
      aiAggression: 64,
      aiSkillBias: 0,
    },
    0
  );
  const others: CareerRivalState[] = getFilteredTierRivals(team, tier).slice(0, 3).map((r, idx) =>
    enrichRivalWithPersonality(
      {
        rivalId: r.id,
        name: r.name,
        teamName: r.teamName,
        helmetColor: r.helmet,
        carColor: r.color,
        carNumber: r.num,
        tension: 18 + idx * 5,
        respect: 50,
        relationLabel: 'Neutro',
        lastQuote: 'Quero ver se você acompanha meu ritmo quando a pista esquentar.',
        aiAggression: 58 + idx * 9,
        aiSkillBias: idx === 0 ? 2 : 0,
      },
      idx + 1
    )
  );
  return [tm, ...others];
}

export interface CareerAchievementDef {
  id: string;
  title: string;
  description: string;
  rewardCredits: number;
  rewardReputation: number;
}

export const CAREER_ACHIEVEMENTS: CareerAchievementDef[] = [
  {
    id: 'ach_first_race',
    title: 'Estreia Oficial',
    description: 'Complete sua primeira corrida oficial na Carreira.',
    rewardCredits: 4000,
    rewardReputation: 10,
  },
  {
    id: 'ach_first_pole',
    title: 'Senhor da Volta Rápida',
    description: 'Conquiste sua primeira Pole Position na classificação.',
    rewardCredits: 8000,
    rewardReputation: 15,
  },
  {
    id: 'ach_first_podium',
    title: 'Champanhe no Pódio',
    description: 'Suba ao pódio (Top 3) pela primeira vez.',
    rewardCredits: 10000,
    rewardReputation: 20,
  },
  {
    id: 'ach_first_win',
    title: 'Primeiro Degrau Mais Alto',
    description: 'Vença sua primeira corrida oficial na carreira.',
    rewardCredits: 18000,
    rewardReputation: 30,
  },
  {
    id: 'ach_hat_trick',
    title: 'Rei do Fim de Semana',
    description: 'Some pelo menos 3 vitórias em etapas oficiais.',
    rewardCredits: 35000,
    rewardReputation: 35,
  },
  {
    id: 'ach_first_title',
    title: 'Campeão da Categoria',
    description: 'Conquiste seu primeiro título de temporada.',
    rewardCredits: 60000,
    rewardReputation: 60,
  },
  {
    id: 'ach_reach_f1',
    title: 'Entre os 20 da Elite',
    description: 'Assine seu primeiro contrato oficial na Fórmula 1.',
    rewardCredits: 120000,
    rewardReputation: 80,
  },
  {
    id: 'ach_f1_win',
    title: 'Vencedor na Fórmula 1',
    description: 'Vença um Grande Prêmio na categoria principal da F1.',
    rewardCredits: 250000,
    rewardReputation: 100,
  },
  {
    id: 'ach_millionaire',
    title: 'Piloto Milionário',
    description: 'Acumule mais de CR 1.000.000 em premiações na carreira.',
    rewardCredits: 50000,
    rewardReputation: 25,
  },
  {
    id: 'ach_reputation_max',
    title: 'Ícone do Paddock',
    description: 'Alcance 750 pontos de reputação internacional.',
    rewardCredits: 80000,
    rewardReputation: 40,
  },
];

export const SIMULATOR_TRAINING_COST_BY_TIER: Record<CareerTierId, number> = {
  kart: 6000,
  f4: 14000,
  f3: 28000,
  f2: 55000,
  f1: 120000,
};

export function formatCredits(amount: number): string {
  const safe = Math.max(0, Math.round(amount || 0));
  if (safe >= 1_000_000) {
    return `CR ${(safe / 1_000_000).toFixed(2).replace('.', ',')}M`;
  }
  return `CR ${safe.toLocaleString('pt-BR')}`;
}

export function getTierBaseRacePrize(tier: CareerTierId): { win: number; podium: number; finish: number } {
  switch (tier) {
    case 'kart':
      return { win: 6500, podium: 3800, finish: 1800 };
    case 'f4':
      return { win: 14000, podium: 8500, finish: 3800 };
    case 'f3':
      return { win: 28000, podium: 16500, finish: 7200 };
    case 'f2':
      return { win: 55000, podium: 32000, finish: 14000 };
    case 'f1':
      return { win: 140000, podium: 80000, finish: 32000 };
  }
}

export function generateSeasonObjectives(
  tier: CareerTierId,
  seasonNumber: number,
  team: CareerTeamDef,
  targetPosition: number
): CareerSeasonObjective[] {
  const tierInfo = CAREER_TIERS[tier];
  const rounds = tierInfo.calendarTrackIds.length;
  const scale = tierInfo.order;
  const podiumTarget = Math.max(1, Math.min(rounds, targetPosition <= 2 ? Math.ceil(rounds * 0.5) : Math.max(1, Math.floor(rounds * 0.3))));
  const pointsTarget = Math.max(18, Math.round(rounds * (targetPosition <= 2 ? 16 : 10)));

  return [
    {
      id: `obj_top5_s${seasonNumber}`,
      title: 'Regularidade para a Equipe',
      description: `Termine pelo menos ${Math.max(2, Math.ceil(rounds * 0.6))} corridas no Top 5 pela ${team.name}.`,
      metric: 'top5_finishes',
      targetValue: Math.max(2, Math.ceil(rounds * 0.6)),
      currentValue: 0,
      rewardCredits: 8000 * scale,
      rewardReputation: 18,
      rewardSkillPoints: 1,
      completed: false,
    },
    {
      id: `obj_podiums_s${seasonNumber}`,
      title: 'Presença no Pódio',
      description: `Conquiste ${podiumTarget} pódio(s) nesta temporada da ${tierInfo.shortName}.`,
      metric: 'podiums',
      targetValue: podiumTarget,
      currentValue: 0,
      rewardCredits: 14000 * scale,
      rewardReputation: 25,
      rewardSkillPoints: 2,
      completed: false,
    },
    {
      id: `obj_points_s${seasonNumber}`,
      title: 'Meta de Pontuação no Mundial',
      description: `Acumule ${pointsTarget} pontos no campeonato de pilotos.`,
      metric: 'points',
      targetValue: pointsTarget,
      currentValue: 0,
      rewardCredits: 22000 * scale,
      rewardReputation: 32,
      rewardSkillPoints: 2,
      completed: false,
    },
  ];
}

export function evaluateCareerAchievementsAndObjectives(save: MyCareerSave): {
  updated: MyCareerSave;
  newNotifications: CareerNotificationItem[];
} {
  const unlocked = new Set(save.unlockedAchievements || []);
  const newNotifications: CareerNotificationItem[] = [];
  let bonusCredits = 0;
  let bonusRep = 0;
  let bonusSp = 0;

  const checkAch = (id: string, condition: boolean) => {
    if (!condition || unlocked.has(id)) return;
    const def = CAREER_ACHIEVEMENTS.find((a) => a.id === id);
    if (!def) return;
    unlocked.add(id);
    bonusCredits += def.rewardCredits;
    bonusRep += def.rewardReputation;
    newNotifications.push({
      id: `notif_ach_${id}_${Date.now()}`,
      season: save.seasonNumber,
      round: save.currentRoundIndex + 1,
      type: 'conquista',
      title: `Conquista: ${def.title}`,
      message: `${def.description} (+${formatCredits(def.rewardCredits)} · +${def.rewardReputation} Rep)`,
      read: false,
      createdAt: new Date().toISOString(),
    });
  };

  checkAch('ach_first_race', save.stats.races >= 1 || save.milestones.firstRace);
  checkAch('ach_first_pole', save.stats.poles >= 1 || save.milestones.firstPole);
  checkAch('ach_first_podium', save.stats.podiums >= 1 || save.milestones.firstPodium);
  checkAch('ach_first_win', save.stats.wins >= 1 || save.milestones.firstWin);
  checkAch('ach_hat_trick', save.stats.wins >= 3);
  checkAch('ach_first_title', save.stats.championships >= 1 || save.milestones.firstTitle);
  checkAch('ach_reach_f1', save.tier === 'f1' || save.milestones.firstF1Season);
  checkAch('ach_f1_win', save.milestones.firstF1Win);
  checkAch('ach_millionaire', (save.totalEarningsCredits || save.credits || 0) >= 1_000_000);
  checkAch('ach_reputation_max', save.reputation >= 750);

  const playerStanding = save.driverStandings.find((r) => r.isPlayer);
  const top5Count = save.seasonResults.filter((r) => r.finishPos <= 5).length;
  const seasonWins = playerStanding?.wins || 0;
  const seasonPodiums = playerStanding?.podiums || 0;
  const seasonPoles = playerStanding?.poles || 0;
  const seasonPoints = playerStanding?.points || 0;

  const updatedObjectives = (save.seasonObjectives || []).map((obj) => {
    let val = obj.currentValue;
    if (obj.metric === 'top5_finishes') val = top5Count;
    else if (obj.metric === 'wins') val = seasonWins;
    else if (obj.metric === 'podiums') val = seasonPodiums;
    else if (obj.metric === 'poles') val = seasonPoles;
    else if (obj.metric === 'points') val = seasonPoints;

    const nowDone = obj.completed || val >= obj.targetValue;
    if (nowDone && !obj.completed) {
      bonusCredits += obj.rewardCredits;
      bonusRep += obj.rewardReputation;
      bonusSp += obj.rewardSkillPoints;
      newNotifications.push({
        id: `notif_obj_${obj.id}_${Date.now()}`,
        season: save.seasonNumber,
        round: save.currentRoundIndex + 1,
        type: 'meta',
        title: `Objetivo Cumprido: ${obj.title}`,
        message: `Bônus liberado: +${formatCredits(obj.rewardCredits)} · +${obj.rewardReputation} Rep · +${obj.rewardSkillPoints} PT`,
        read: false,
        createdAt: new Date().toISOString(),
      });
    }
    return {
      ...obj,
      currentValue: val,
      completed: nowDone,
    };
  });

  const existingNotifs = save.notifications || [];
  const nextCredits = (save.credits || 0) + bonusCredits;
  const nextTotalEarned = (save.totalEarningsCredits || 0) + bonusCredits;

  return {
    updated: {
      ...save,
      credits: nextCredits,
      totalEarningsCredits: nextTotalEarned,
      reputation: save.reputation + bonusRep,
      skillPoints: save.skillPoints + bonusSp,
      unlockedAchievements: Array.from(unlocked),
      seasonObjectives: updatedObjectives,
      notifications: [...newNotifications, ...existingNotifs].slice(0, 30),
    },
    newNotifications,
  };
}

export function normalizeCareerSave(raw: MyCareerSave): MyCareerSave {
  const team = getTeamById(raw.contract?.teamId || 'kart_paulista');
  const prize = getTierBaseRacePrize(raw.tier || 'kart');
  const objectives =
    raw.seasonObjectives && raw.seasonObjectives.length > 0
      ? raw.seasonObjectives
      : generateSeasonObjectives(
          raw.tier || 'kart',
          raw.seasonNumber || 1,
          team,
          raw.contract?.targetPosition || 4
        );
  const currentLevel = typeof raw.level === 'number' && raw.level >= 1 ? raw.level : 1 + Math.floor((raw.stats?.races || 0) / 2);

  const normalized: MyCareerSave = {
    ...raw,
    xp: typeof raw.xp === 'number' ? raw.xp : 0,
    level: currentLevel,
    xpToNextLevel: typeof raw.xpToNextLevel === 'number' ? raw.xpToNextLevel : getXpForNextLevel(currentLevel),
    credits: typeof raw.credits === 'number' ? raw.credits : raw.stats.races * 2500 + raw.stats.wins * 5000 + 5000,
    totalEarningsCredits:
      typeof raw.totalEarningsCredits === 'number'
        ? raw.totalEarningsCredits
        : raw.stats.races * 2500 + raw.stats.wins * 5000 + 5000,
    consecutiveUnderperformances: raw.consecutiveUnderperformances || 0,
    activeSponsor: raw.activeSponsor ?? CAREER_SPONSORS[0],
    scoutInvites: Array.isArray(raw.scoutInvites) ? raw.scoutInvites : [],
    preRaceInterviewDoneRound:
      typeof raw.preRaceInterviewDoneRound === 'number' ? raw.preRaceInterviewDoneRound : -1,
    pendingCelebration: raw.pendingCelebration ?? null,
    carUpgrades: {
      aero: Math.max(0, Math.min(4, raw.carUpgrades?.aero ?? 0)),
      powerUnit: Math.max(0, Math.min(4, raw.carUpgrades?.powerUnit ?? 0)),
      chassis: Math.max(0, Math.min(4, raw.carUpgrades?.chassis ?? 0)),
      braking: Math.max(0, Math.min(4, raw.carUpgrades?.braking ?? 0)),
    },
    contract: {
      ...raw.contract,
      manufacturer: raw.contract.manufacturer || team.manufacturer,
      engineSupplier: raw.contract.engineSupplier || team.engineSupplier,
      raceWinBonusCredits: raw.contract.raceWinBonusCredits ?? prize.win,
      podiumBonusCredits: raw.contract.podiumBonusCredits ?? prize.podium,
    },
    rivalries: (raw.rivalries || []).map((r, i) => enrichRivalWithPersonality(r, i)),
    rivalMessages: Array.isArray(raw.rivalMessages) ? raw.rivalMessages : [],
    hasUnreadRivalMessages: Boolean(raw.hasUnreadRivalMessages),
    seasonObjectives: objectives,
    unlockedAchievements: Array.isArray(raw.unlockedAchievements) ? raw.unlockedAchievements : [],
    notifications: Array.isArray(raw.notifications) ? raw.notifications : [],
    stats: {
      ...raw.stats,
      driverOfTheDay: raw.stats?.driverOfTheDay ?? 0,
      totalOvertakes: raw.stats?.totalOvertakes ?? 0,
      lapsCompleted: raw.stats?.lapsCompleted ?? (raw.stats?.races || 0) * 3,
      rainWins: raw.stats?.rainWins ?? 0,
      cleanRaces: raw.stats?.cleanRaces ?? raw.stats?.races ?? 0,
      teammateH2HWins: raw.stats?.teammateH2HWins ?? 0,
      teammateH2HLosses: raw.stats?.teammateH2HLosses ?? 0,
      finishSum: raw.stats?.finishSum ?? (raw.stats?.races || 0) * Math.min(8, raw.stats?.bestFinish || 4),
    },
  };

  return evaluateCareerAchievementsAndObjectives(normalized).updated;
}

export function createInitialCareerSave(driver: CustomDriverProfile): MyCareerSave {
  const startTeam = getTeamById('kart_paulista');
  const tierInfo = CAREER_TIERS.kart;
  const fullName = getDriverFullName(driver);
  const standings = buildInitialStandings(driver, startTeam, 'kart');
  const prize = getTierBaseRacePrize('kart');

  return {
    createdAt: new Date().toISOString(),
    driver,
    currentAge: driver.startingAge,
    seasonNumber: 1,
    tier: 'kart',
    reputation: 25,
    teamMorale: 75,
    skillPoints: 2,
    xp: 0,
    level: 1,
    xpToNextLevel: getXpForNextLevel(1),
    credits: 8000,
    totalEarningsCredits: 8000,
    consecutiveUnderperformances: 0,
    activeSponsor: CAREER_SPONSORS[0],
    scoutInvites: [],
    preRaceInterviewDoneRound: -1,
    pendingCelebration: null,
    attributes: { ...DEFAULT_CAREER_ATTRIBUTES },
    carUpgrades: { ...DEFAULT_CAR_UPGRADES },
    contract: {
      teamId: startTeam.id,
      teamName: startTeam.name,
      tier: 'kart',
      manufacturer: startTeam.manufacturer,
      engineSupplier: startTeam.engineSupplier,
      role: 'Estreante',
      seasonsRemaining: 1,
      targetPosition: 4,
      salaryLabel: startTeam.baseSalaryLabel,
      signingBonusCredits: 8000,
      raceWinBonusCredits: prize.win,
      podiumBonusCredits: prize.podium,
      clausesText: 'Terminar o campeonato em P4 ou melhor para garantir renovação com bônus.',
    },
    pendingOffers: [],
    calendarTrackIds: [...tierInfo.calendarTrackIds],
    currentRoundIndex: 0,
    currentSession: 'practice',
    qualifyingGridPos: 5,
    practiceCompleted: false,
    seasonResults: [],
    driverStandings: standings,
    constructorStandings: buildConstructorStandings(standings, startTeam.id),
    rivalries: buildInitialRivals(startTeam, 'kart'),
    rivalMessages: [],
    hasUnreadRivalMessages: false,
    seasonObjectives: generateSeasonObjectives('kart', 1, startTeam, 4),
    unlockedAchievements: [],
    notifications: [
      {
        id: `notif_welcome_${Date.now()}`,
        season: 1,
        round: 1,
        type: 'contrato',
        title: `Contrato assinado: ${startTeam.name}`,
        message: `Você recebeu CR 8.000 de verba inicial para iniciar sua jornada do Kart até a F1!`,
        read: false,
        createdAt: new Date().toISOString(),
      },
    ],
    newsFeed: [
      {
        id: 'news_init',
        season: 1,
        round: 1,
        category: 'marco',
        headline: `${fullName} (#${driver.carNumber}) assina para estrear no Kart Nacional!`,
        body: `Representando ${driver.nationality}, o jovem piloto inicia sua trajetória na base sonhando em chegar à Fórmula 1.`,
      },
    ],
    pendingEvent: {
      id: 'evt_welcome',
      type: 'car_launch',
      title: 'Apresentação Oficial & Primeira Entrevista',
      speaker: 'Chefe de Equipe · Kart Paulista',
      role: 'Apresentação da Temporada',
      prompt: `Bem-vindo à equipe, ${driver.firstName}! A imprensa local quer saber qual é a sua postura para esta temporada de estreia.`,
      choices: [
        {
          label: '"Vim aprender passo a passo e evoluir com a equipe."',
          reputationDelta: 8,
          teamMoraleDelta: 10,
          xpBonus: 1,
          creditsDelta: 1500,
          newsReaction: `${fullName} conquista os mecânicos com discurso maduro antes da estreia.`,
        },
        {
          label: '"Vou lutar pela vitória desde a primeira bandeira verde!"',
          reputationDelta: 14,
          teamMoraleDelta: 4,
          rivalTensionDelta: 12,
          xpBonus: 1,
          creditsDelta: 2500,
          newsReaction: `Declaração ousada de ${fullName} agita o paddock e provoca os rivais do grid.`,
        },
      ],
    },
    seasonSummaryPending: false,
    milestones: {
      firstRace: false,
      firstPole: false,
      firstPodium: false,
      firstWin: false,
      firstF1Season: false,
      firstF1Win: false,
      firstTitle: false,
    },
    stats: {
      races: 0,
      wins: 0,
      podiums: 0,
      poles: 0,
      fastestLaps: 0,
      driverOfTheDay: 0,
      championships: 0,
      bestFinish: 99,
      bestLapSeconds: 9999,
      teamsDefended: [startTeam.name],
      teammates: [startTeam.teammateName],
      totalOvertakes: 0,
      lapsCompleted: 0,
      rainWins: 0,
      cleanRaces: 0,
      teammateH2HWins: 0,
      teammateH2HLosses: 0,
      finishSum: 0,
    },
    seasonHistory: [],
    gallery: [],
  };
}

export function buildConstructorStandings(
  driverStandings: CareerStandingsRow[],
  playerTeamId: string
): CareerConstructorRow[] {
  const map = new Map<string, CareerConstructorRow>();
  driverStandings.forEach((row) => {
    const existing = map.get(row.teamId);
    if (existing) {
      existing.points += row.points;
      existing.wins = (existing.wins ?? 0) + row.wins;
      existing.podiums = (existing.podiums ?? 0) + row.podiums;
    } else {
      map.set(row.teamId, {
        teamId: row.teamId,
        teamName: row.teamName,
        color: row.color,
        points: row.points,
        wins: row.wins,
        podiums: row.podiums,
        isPlayerTeam: row.teamId === playerTeamId,
      });
    }
  });
  return sortConstructorStandings(Array.from(map.values()));
}

export interface CareerRaceAwardsResult {
  poleWinnerName: string;
  playerWonPole: boolean;
  fastestLapWinnerId: string;
  fastestLapWinnerName: string;
  fastestLapTimeSec: number;
  playerWonFastestLap: boolean;
  driverOfTheDayWinnerId: string;
  driverOfTheDayName: string;
  playerWonDriverOfTheDay: boolean;
  potdPositionsGained: number;
}

export function computeRaceAwards(
  save: MyCareerSave,
  cars: CarState[],
  overtakesCount: number,
  isCleanRace: boolean
): CareerRaceAwardsResult {
  const cleanName = (n: string) => n.replace(' (Você)', '').trim();
  const sortedByFinish = [...cars].sort((a, b) => a.finishPosition - b.finishPosition);
  const playerCar = cars.find((c) => c.isPlayer) || cars[0];
  const gridOrder = save.qualifyingOrderIds || [];

  // 1. Pole Position winner (recorded from qualifying or player's P1 grid)
  const poleId = gridOrder[0];
  const poleCar = poleId
    ? cars.find((c) => c.characterId === poleId || (c.isPlayer && poleId === 'custom_career_driver'))
    : save.qualifyingGridPos === 1
    ? playerCar
    : sortedByFinish[0];
  const playerWonPole = save.qualifyingGridPos === 1;
  const poleWinnerName = playerWonPole
    ? getDriverFullName(save.driver)
    : cleanName(poleCar?.name || sortedByFinish[0]?.name || 'Líder do Grid');

  // 2. Volta Mais Rápida (lowest valid bestLapTime)
  let fastestCar = playerCar;
  let bestLap = Number.POSITIVE_INFINITY;
  cars.forEach((c) => {
    const lap = c.bestLapTime && c.bestLapTime < 9000 ? c.bestLapTime : Number.POSITIVE_INFINITY;
    if (lap < bestLap) {
      bestLap = lap;
      fastestCar = c;
    }
  });
  const playerWonFastestLap = Boolean(fastestCar?.isPlayer) && Number.isFinite(bestLap);
  const fastestLapWinnerId = playerWonFastestLap
    ? 'custom_career_driver'
    : fastestCar?.characterId || '';
  const fastestLapWinnerName = cleanName(
    fastestCar?.name || playerCar?.name || getDriverFullName(save.driver)
  );

  // 3. Piloto do Dia (posições ganhas + ritmo + corrida limpa + ultrapassagens)
  let bestPotdScore = -999;
  let potdCar = sortedByFinish[0] || playerCar;
  let potdGained = 0;

  cars.forEach((c, idx) => {
    const cId = c.isPlayer ? 'custom_career_driver' : c.characterId;
    const recordedIdx = gridOrder.indexOf(cId);
    const gridPos =
      c.isPlayer
        ? save.qualifyingGridPos
        : recordedIdx >= 0
        ? recordedIdx + 1
        : Math.max(1, idx + 1);
    const gained = Math.max(-4, gridPos - c.finishPosition);
    const isFastest = c.id === fastestCar?.id;
    const score =
      gained * 2.6 +
      (c.finishPosition === 1 ? 3.2 : c.finishPosition <= 3 ? 1.6 : 0) +
      (isFastest ? 2.4 : 0) +
      (c.isPlayer
        ? Math.min(4.5, overtakesCount * 0.75) + (isCleanRace ? 1.5 : -2.0)
        : 0);

    if (score > bestPotdScore) {
      bestPotdScore = score;
      potdCar = c;
      potdGained = Math.max(0, gained);
    }
  });

  const playerWonDriverOfTheDay = Boolean(potdCar?.isPlayer);
  const driverOfTheDayWinnerId = playerWonDriverOfTheDay
    ? 'custom_career_driver'
    : potdCar?.characterId || '';
  const driverOfTheDayName = playerWonDriverOfTheDay
    ? getDriverFullName(save.driver)
    : cleanName(potdCar?.name || sortedByFinish[0]?.name || 'Piloto');

  return {
    poleWinnerName,
    playerWonPole,
    fastestLapWinnerId,
    fastestLapWinnerName,
    fastestLapTimeSec: Number.isFinite(bestLap) ? bestLap : 0,
    playerWonFastestLap,
    driverOfTheDayWinnerId,
    driverOfTheDayName,
    playerWonDriverOfTheDay,
    potdPositionsGained: potdGained,
  };
}

export function buildCareerSeasonFinalSummary(save: MyCareerSave, unlockedTrophies: string[] = []) {
  const tierInfo = CAREER_TIERS[save.tier];
  const team = getTeamById(save.contract.teamId);
  const sortedDrivers = sortDriverStandings(save.driverStandings);
  const sortedConstructors = sortConstructorStandings(
    save.constructorStandings?.length
      ? save.constructorStandings
      : buildConstructorStandings(sortedDrivers, team.id)
  );
  const playerIdx = sortedDrivers.findIndex((r) => r.isPlayer);
  const playerChampPos = playerIdx >= 0 ? playerIdx + 1 : sortedDrivers.length || 1;
  const wonTitle = playerChampPos === 1;
  const wonF1Title = wonTitle && save.tier === 'f1';
  const careerTrophyId = wonF1Title
    ? 'trophy_career_f1_champ'
    : wonTitle
    ? 'trophy_career_champion'
    : playerChampPos <= 3
    ? 'trophy_career_top3'
    : undefined;

  const constructorChamp = sortedConstructors[0];
  const playerConstructorIdx = sortedConstructors.findIndex((c) => c.isPlayerTeam || c.teamId === team.id);
  const playerConstructorRank = playerConstructorIdx >= 0 ? playerConstructorIdx + 1 : 1;
  const playerConstructorPoints =
    playerConstructorIdx >= 0 ? sortedConstructors[playerConstructorIdx].points : 0;

  return {
    standings: sortedDrivers.map((row) => ({
      characterId: row.isPlayer ? 'custom_career_driver' : row.id,
      name: row.name,
      teamName: row.teamName,
      points: row.points,
      positions: row.isPlayer
        ? save.seasonResults.map((r) => r.finishPos)
        : Array.from({ length: row.wins }, () => 1).concat(
            Array.from({ length: Math.max(0, row.podiums - row.wins) }, () => 2)
          ),
    })),
    playerCharId: 'custom_career_driver',
    playerName: getDriverFullName(save.driver),
    playerTeamName: team.name,
    totalStages: save.calendarTrackIds.length,
    trackIds: save.calendarTrackIds,
    wonTitle,
    trophyUnlockedNow: Boolean(careerTrophyId && unlockedTrophies.includes(careerTrophyId)),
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
      totalPoles: save.seasonResults.filter((r) => r.poleEarned).length,
      totalFastestLaps: save.seasonResults.filter((r) => r.fastestLap).length,
      totalPotd: save.seasonResults.filter((r) => r.driverOfTheDay).length,
      ctaLabel: 'Voltar para Propostas',
    },
  };
}

export function generateContractOffers(save: MyCareerSave): ContractOffer[] {
  const tierInfo = CAREER_TIERS[save.tier];
  const currentTeam = getTeamById(save.contract.teamId);
  const playerRank =
    sortDriverStandings(save.driverStandings).findIndex((r) => r.isPlayer) + 1 || 4;

  const metTarget = playerRank <= save.contract.targetPosition;
  const failedBadly = playerRank > save.contract.targetPosition + 1;
  const currentPrize = getTierBaseRacePrize(currentTeam.tier);
  const offers: ContractOffer[] = [];

  // 1. Renewal offer with current team (upgraded if met target; probationary if missed!)
  const hasExistingYears = save.contract.seasonsRemaining > 1;
  const renewRole: CareerContract['role'] =
    playerRank === 1
      ? 'Líder da Equipe'
      : playerRank <= 2
      ? 'Piloto Titular'
      : metTarget
      ? '2º Piloto'
      : 'Estreante';

  offers.push({
    id: `offer_renew_${currentTeam.id}`,
    teamId: currentTeam.id,
    teamName: currentTeam.name,
    tier: currentTeam.tier,
    manufacturer: currentTeam.manufacturer,
    engineSupplier: currentTeam.engineSupplier,
    role: renewRole,
    seasons: hasExistingYears ? save.contract.seasonsRemaining - 1 : metTarget ? 2 : 1,
    targetPosition: failedBadly
      ? Math.max(2, save.contract.targetPosition - 1)
      : Math.max(1, Math.min(4, playerRank)),
    salaryLabel: currentTeam.baseSalaryLabel,
    carPerformance: currentTeam.performanceRating,
    signingBonusCredits: metTarget ? Math.round(currentPrize.win * 1.4) : Math.round(currentPrize.finish * 0.8),
    raceWinBonusCredits: currentPrize.win,
    podiumBonusCredits: currentPrize.podium,
    clausesText: failedBadly
      ? 'Cláusula de recuperação: última chance nesta equipe; exige resultados imediatos.'
      : 'Renovação estável com bônus integral por vitórias e pódios.',
    reason: failedBadly
      ? `Vaga sob pressão após P${playerRank} (meta era P${save.contract.targetPosition}).`
      : hasExistingYears
      ? `Continuidade de contrato vigente (${save.contract.seasonsRemaining - 1} ano restante).`
      : `Renovação merecida após terminar o campeonato em P${playerRank}.`,
  });

  // 2. Rival teams in the SAME tier
  const sameTierTeams = getTeamsForTier(save.tier).filter(
    (t) =>
      t.id !== currentTeam.id &&
      (save.reputation >= t.reputationRequired - (metTarget ? 45 : 15) || failedBadly && t.performanceRating <= currentTeam.performanceRating)
  );
  sameTierTeams.forEach((t) => {
    const tPrize = getTierBaseRacePrize(t.tier);
    const isStepBack = t.performanceRating < currentTeam.performanceRating;
    offers.push({
      id: `offer_${t.id}`,
      teamId: t.id,
      teamName: t.name,
      tier: t.tier,
      manufacturer: t.manufacturer,
      engineSupplier: t.engineSupplier,
      role: save.reputation >= t.reputationRequired + 50 && metTarget ? 'Piloto Titular' : '2º Piloto',
      seasons: metTarget ? 2 : 1,
      targetPosition: t.performanceRating >= 90 ? 2 : isStepBack ? 5 : 4,
      salaryLabel: t.baseSalaryLabel,
      carPerformance: t.performanceRating,
      signingBonusCredits: Math.round(tPrize.win * (isStepBack ? 0.9 : 1.5)),
      raceWinBonusCredits: tPrize.win,
      podiumBonusCredits: tPrize.podium,
      clausesText: isStepBack
        ? 'Projeto de reconstrução: menos pressão inicial e foco em pontos regulares.'
        : 'Equipe competitiva exigindo ritmo consistente contra o companheiro.',
      reason: isStepBack
        ? `Alternativa sólida na ${tierInfo.shortName} para recuperar confiança.`
        : `A ${t.name} observou seu ritmo na pista e oferece uma vaga oficial.`,
      isRivalPoach: t.performanceRating > currentTeam.performanceRating,
    });
  });

  // 3. Promotion offer to NEXT tier if ranked well OR high reputation
  if (tierInfo.nextTier && (playerRank <= tierInfo.promotionPointsRank || save.reputation >= 100 * tierInfo.order)) {
    const nextTierTeams = getTeamsForTier(tierInfo.nextTier);
    nextTierTeams.forEach((nt, idx) => {
      if (idx === 0 || save.reputation >= nt.reputationRequired) {
        const ntPrize = getTierBaseRacePrize(nt.tier);
        offers.push({
          id: `offer_promo_${nt.id}`,
          teamId: nt.id,
          teamName: nt.name,
          tier: nt.tier,
          manufacturer: nt.manufacturer,
          engineSupplier: nt.engineSupplier,
          role: idx === 0 ? 'Estreante' : '2º Piloto',
          seasons: nt.tier === 'f1' ? 2 : 1,
          targetPosition: nt.tier === 'f1' && nt.performanceRating < 80 ? 5 : 3,
          salaryLabel: nt.baseSalaryLabel,
          carPerformance: nt.performanceRating,
          signingBonusCredits: Math.round(ntPrize.win * 1.6),
          raceWinBonusCredits: ntPrize.win,
          podiumBonusCredits: ntPrize.podium,
          clausesText: `Salto de categoria para a ${CAREER_TIERS[nt.tier].shortName} com luvas de assinatura.`,
          reason: `Promoção para a ${CAREER_TIERS[nt.tier].shortName}! Seu desempenho abriu portas na categoria superior.`,
          isRivalPoach: true,
        });
      }
    });
  }

  return offers;
}

export function startNewSeasonWithOffer(save: MyCareerSave, offer: ContractOffer): MyCareerSave {
  const newTeam = getTeamById(offer.teamId);
  const newTierInfo = CAREER_TIERS[newTeam.tier];
  const standings = buildInitialStandings(save.driver, newTeam, newTeam.tier);
  const rivals = buildInitialRivals(newTeam, newTeam.tier);
  const fullName = getDriverFullName(save.driver);
  const signingBonus = offer.signingBonusCredits || getTierBaseRacePrize(newTeam.tier).win;

  const teamsDefended = save.stats.teamsDefended.includes(newTeam.name)
    ? save.stats.teamsDefended
    : [...save.stats.teamsDefended, newTeam.name];
  const teammates = save.stats.teammates.includes(newTeam.teammateName)
    ? save.stats.teammates
    : [...save.stats.teammates, newTeam.teammateName];

  const isFirstF1 = newTeam.tier === 'f1' && !save.milestones.firstF1Season;
  const nextSeasonNum = save.seasonNumber + 1;

  const launchEvent: CareerInteractiveEvent = {
    id: `evt_launch_s${nextSeasonNum}`,
    type: 'car_launch',
    title: `Assinatura & Apresentação · ${newTeam.name}`,
    speaker: `Chefe de Equipe · ${newTeam.name}`,
    role: `${newTierInfo.shortName} · Temporada ${nextSeasonNum} (${offer.role})`,
    prompt: isFirstF1
      ? `Contrato assinado! Bem-vindo à Fórmula 1, ${save.driver.firstName}. Toda a fábrica trabalhou no novo chassi da ${newTeam.name} — qual sua mensagem na apresentação oficial à equipe?`
      : `Contrato assinado por ${offer.seasons} temporada(s)! O carro da ${newTeam.name} (${newTeam.performanceRating}/100) acaba de ser revelado ao lado de ${newTeam.teammateName}. Qual o discurso para a temporada?`,
    choices: [
      {
        label: '"Assinei para construir vitórias juntos. Vamos trabalhar forte desde o primeiro treino."',
        reputationDelta: 12,
        teamMoraleDelta: 14,
        xpBonus: 1,
        creditsDelta: Math.round(signingBonus * 0.15),
        newsReaction: `${fullName} emociona mecânicos na apresentação oficial da ${newTeam.name}.`,
      },
      {
        label: '"Vim para liderar esse projeto no topo e bater o ritmo da categoria!"',
        reputationDelta: 18,
        teamMoraleDelta: 6,
        rivalTensionDelta: 16,
        xpBonus: 1,
        creditsDelta: Math.round(signingBonus * 0.2),
        newsReaction: `Clima competitivo na ${newTeam.name}: ${fullName} assume postura agressiva na estreia.`,
      },
    ],
  };

  const seasonNotif: CareerNotificationItem = {
    id: `notif_contract_s${nextSeasonNum}_${Date.now()}`,
    season: nextSeasonNum,
    round: 1,
    type: 'contrato',
    title: isFirstF1
      ? `Bem-vindo à F1 · ${newTeam.name}`
      : `Novo Contrato: ${newTeam.name} (${offer.seasons} temp.)`,
    message: `Luvas de +${formatCredits(signingBonus)} creditadas. Meta da equipe: P${offer.targetPosition} ou melhor.`,
    read: false,
    createdAt: new Date().toISOString(),
  };

  const isSameTeamRenewal = newTeam.id === save.contract.teamId;
  const nextUpgrades: CareerCarUpgrades = isSameTeamRenewal
    ? {
        aero: Math.max(0, Math.min(4, save.carUpgrades?.aero ?? 0)),
        powerUnit: Math.max(0, Math.min(4, save.carUpgrades?.powerUnit ?? 0)),
        chassis: Math.max(0, Math.min(4, save.carUpgrades?.chassis ?? 0)),
        braking: Math.max(0, Math.min(4, save.carUpgrades?.braking ?? 0)),
      }
    : { ...DEFAULT_CAR_UPGRADES };

  const nextSave: MyCareerSave = {
    ...save,
    currentAge: save.currentAge + 1,
    seasonNumber: nextSeasonNum,
    tier: newTeam.tier,
    credits: (save.credits || 0) + signingBonus,
    totalEarningsCredits: (save.totalEarningsCredits || 0) + signingBonus,
    carUpgrades: nextUpgrades,
    contract: {
      teamId: newTeam.id,
      teamName: newTeam.name,
      tier: newTeam.tier,
      manufacturer: newTeam.manufacturer,
      engineSupplier: newTeam.engineSupplier,
      role: offer.role,
      seasonsRemaining: offer.seasons,
      targetPosition: offer.targetPosition,
      salaryLabel: offer.salaryLabel,
      signingBonusCredits: signingBonus,
      raceWinBonusCredits: offer.raceWinBonusCredits,
      podiumBonusCredits: offer.podiumBonusCredits,
      clausesText: offer.clausesText,
    },
    pendingOffers: [],
    scoutInvites: [],
    preRaceInterviewDoneRound: -1,
    calendarTrackIds: [...newTierInfo.calendarTrackIds],
    currentRoundIndex: 0,
    currentSession: 'practice',
    qualifyingGridPos: 5,
    qualifyingOrderIds: [],
    practiceCompleted: false,
    seasonResults: [],
    driverStandings: standings,
    constructorStandings: buildConstructorStandings(standings, newTeam.id),
    rivalries: rivals,
    rivalMessages: [],
    hasUnreadRivalMessages: false,
    seasonObjectives: generateSeasonObjectives(newTeam.tier, nextSeasonNum, newTeam, offer.targetPosition),
    pendingEvent: launchEvent,
    seasonSummaryPending: false,
    milestones: {
      ...save.milestones,
      firstF1Season: save.milestones.firstF1Season || newTeam.tier === 'f1',
    },
    notifications: [seasonNotif, ...(save.notifications || [])].slice(0, 30),
    newsFeed: [
      {
        id: `news_season_${nextSeasonNum}`,
        season: nextSeasonNum,
        round: 1,
        category: 'contrato',
        headline: isFirstF1
          ? `OFICIAL NA F1! ${fullName} assina contrato com a ${newTeam.name}!`
          : `${fullName} é confirmado como ${offer.role} da ${newTeam.name} na ${newTierInfo.shortName}`,
        body: `Ao lado do companheiro ${newTeam.teammateName}, ${fullName} inicia uma nova temporada com meta mínima P${offer.targetPosition}.`,
      },
      ...save.newsFeed.slice(0, 14),
    ],
    stats: {
      ...save.stats,
      teamsDefended,
      teammates,
    },
    gallery: isFirstF1
      ? [
          {
            id: `gal_f1_debut_${Date.now()}`,
            title: 'Estreia na Fórmula 1',
            subtitle: `Contrato assinado com a ${newTeam.name}`,
            season: nextSeasonNum,
            tier: 'f1',
            trackName: 'Paddock F1',
            dateLabel: `Temporada ${nextSeasonNum}`,
            accentColor: newTeam.primaryColor,
          },
          ...save.gallery,
        ]
      : save.gallery,
  };

  return evaluateCareerAchievementsAndObjectives(nextSave).updated;
}

export function generateBetweenRaceEvent(
  save: MyCareerSave,
  lastFinishPos: number,
  trackName: string,
  opts?: { weather?: string; beatRivalName?: string; beatTeammate?: boolean }
): CareerInteractiveEvent {
  const fullName = getDriverFullName(save.driver);
  const team = getTeamById(save.contract.teamId);
  const topRival = [...save.rivalries].sort((a, b) => b.tension - a.tension)[0];
  const rivalRef = opts?.beatRivalName || topRival?.name || 'os rivais';
  const isRain = opts?.weather === 'rain';

  const isWin = lastFinishPos === 1;
  const isPodium = lastFinishPos <= 3;
  const isToughLoss = lastFinishPos > save.contract.targetPosition + 1;

  const outcomeReactionEvent: CareerInteractiveEvent = isWin
    ? {
        id: `evt_win_debrief_${Date.now()}`,
        type: 'team_meeting',
        title: `Comemoração nos Boxes · Vitória em ${trackName}`,
        speaker: `Chefe de Equipe · ${team.name}`,
        role: 'Bastidores da Vitória',
        prompt: `${save.driver.firstName}, que pilotagem absurda${isRain ? ' debaixo de chuva' : ''}! A garagem inteira explodiu quando você cruzou a linha na frente de ${rivalRef}. Como resume esse triunfo?`,
        choices: [
          {
            label: '"Cada décimo veio da preparação nos boxes. Esse troféu é da equipe inteira!"',
            reputationDelta: 14,
            teamMoraleDelta: 14,
            rivalTensionDelta: -2,
            xpBonus: 1,
            newsReaction: `Festa na garagem da ${team.name}: ${fullName} divide méritos da vitória em ${trackName}.`,
          },
          {
            label: '"Mostramos do que somos capazes. O campeonato vai sentir nossa pressão."',
            reputationDelta: 20,
            teamMoraleDelta: 7,
            rivalTensionDelta: 14,
            xpBonus: 1,
            newsReaction: `Confiança em alta: ${fullName} avisa rivais após vitória marcante em ${trackName}.`,
          },
        ],
      }
    : isToughLoss
    ? {
        id: `evt_loss_debrief_${Date.now()}`,
        type: 'engineer',
        title: `Reunião de Recuperação · ${trackName}`,
        speaker: `Chefe de Equipe · ${team.name}`,
        role: 'Pós-Corrida Crítico',
        prompt: `Fechamos em P${lastFinishPos} em ${trackName}, abaixo da meta P${save.contract.targetPosition}. O ritmo escapou nos stints decisivos — como vamos virar essa página já na próxima etapa?`,
        choices: [
          {
            label: '"Assumo os erros na pista. Vamos revisar a telemetria curva por curva."',
            reputationDelta: 6,
            teamMoraleDelta: 11,
            xpBonus: 2,
            newsReaction: `${fullName} assume postura madura nos boxes após revés em ${trackName}.`,
          },
          {
            label: '"Precisamos de mais velocidade no acerto. Vou arriscar tudo na próxima largada."',
            reputationDelta: 11,
            teamMoraleDelta: 2,
            rivalTensionDelta: 10,
            xpBonus: 1,
            newsReaction: `${fullName} cobra salto de rendimento da ${team.name} depois de ${trackName}.`,
          },
        ],
      }
    : {
        id: `evt_podium_press_${Date.now()}`,
        type: 'press_conference',
        title: `Zona Mista · GP de ${trackName}`,
        speaker: 'Repórter de Automobilismo',
        role: 'Imprensa Internacional',
        prompt: isPodium
          ? `Grande pódio em ${trackName}, ${save.driver.firstName}! Esse resultado diante de ${rivalRef} embala a equipe na tabela?`
          : `Corrida sólida em ${trackName} (P${lastFinishPos}). ${opts?.beatTeammate ? `Você terminou à frente de ${team.teammateName}.` : `O que faltou para buscar mais posições?`}`,
        choices: [
          {
            label: '"Ritmo consistente e carro equilibrado. Vamos passo a passo pelo campeonato."',
            reputationDelta: 10,
            teamMoraleDelta: 10,
            rivalTensionDelta: -3,
            xpBonus: 1,
            newsReaction: `Imprensa destaca regularidade de ${fullName} após o GP de ${trackName}.`,
          },
          {
            label: `"Faltou pouco pelo degrau mais alto. Na próxima, ${rivalRef} vai ter trabalho."`,
            reputationDelta: 15,
            teamMoraleDelta: 4,
            rivalTensionDelta: 12,
            xpBonus: 1,
            newsReaction: `${fullName} projeta duelo direto contra ${rivalRef} após ${trackName}.`,
          },
        ],
      };

  const pool: CareerInteractiveEvent[] = [
    outcomeReactionEvent,
    {
      id: `evt_eng_${Date.now()}`,
      type: 'engineer',
      title: 'Briefing Técnico de Telemetria',
      speaker: `Engenheiro-Chefe · ${team.name}`,
      role: 'Análise de Dados',
      prompt:
        'Analisamos o desgaste dos pneus e sua curva de frenagem na última etapa. Qual área quer priorizar nos testes para a próxima pista?',
      choices: [
        {
          label: 'Treinar frenagem tardia e precisão nas curvas (+Pontos de Evolução)',
          reputationDelta: 5,
          teamMoraleDelta: 8,
          xpBonus: 2,
          newsReaction: `${fullName} passa horas extras no simulador da ${team.name}.`,
        },
        {
          label: 'Evento com patrocinador principal para fortalecer caixa da equipe',
          reputationDelta: 18,
          teamMoraleDelta: 6,
          xpBonus: 1,
          creditsDelta: Math.round(getTierBaseRacePrize(save.tier).finish * 0.6),
          newsReaction: `Patrocinadores elogiam carisma e retorno de mídia de ${fullName}.`,
        },
      ],
    },
    {
      id: `evt_sponsor_${Date.now()}`,
      type: 'sponsor',
      title: 'Reunião com Patrocinadores & Equipe',
      speaker: 'Diretor Comercial',
      role: save.activeSponsor?.name || save.driver.suit.sponsorText || 'Patrocinador Oficial',
      prompt:
        'Grandes marcas estão observando sua ascensão na categoria. Como quer conduzir sua imagem nesta semana?',
      choices: [
        {
          label: 'Focar 100% em sessões fechadas com os mecânicos na garagem',
          reputationDelta: 6,
          teamMoraleDelta: 14,
          xpBonus: 2,
          newsReaction: `${fullName} dispensa holofotes e trabalha no acerto fino do carro.`,
        },
        {
          label: 'Participar da gravação oficial e campanha publicitária',
          reputationDelta: 22,
          teamMoraleDelta: 4,
          xpBonus: 1,
          creditsDelta: Math.round(getTierBaseRacePrize(save.tier).finish * 0.8),
          newsReaction: `Reputação de ${fullName} dispara após campanha nacional de grande alcance.`,
        },
      ],
    },
  ];

  // Bias toward contextual win/loss debrief 60% of the time so reactions feel immediate
  if (Math.random() < 0.6) return outcomeReactionEvent;
  return pool[Math.floor(Math.random() * pool.length)];
}

export const ATTRIBUTE_LABELS: { key: keyof DriverAttributes; label: string; desc: string }[] = [
  { key: 'qualifyingPace', label: 'Volta Rápida', desc: 'Ritmo puro em classificação e pole positions.' },
  { key: 'consistency', label: 'Consistência', desc: 'Estabilidade volta após volta sob pressão.' },
  { key: 'tireManagement', label: 'Controle de Pneus', desc: 'Menor desgaste térmico e maior vida útil.' },
  { key: 'wetSkill', label: 'Habilidade na Chuva', desc: 'Tração e confiança extras em pistas molhadas.' },
  { key: 'corneringPrecision', label: 'Precisão em Curvas', desc: 'Aderência lateral e controle em tangências.' },
  { key: 'brakingControl', label: 'Controle de Frenagem', desc: 'Menos travamento de rodas em freadas fortes.' },
  { key: 'fuelManagement', label: 'Gestão de Combustível', desc: 'Menor consumo de combustível e melhor ritmo de corrida.' },
  { key: 'overtaking', label: 'Ultrapassagens', desc: 'Retomada e confiança em duelos roda a roda.' },
];

// ==========================================
// SISTEMAS EVOLUÍDOS DA CARREIRA
// ==========================================

export function getXpForNextLevel(level: number): number {
  const safe = Math.max(1, level);
  return Math.round(100 + (safe - 1) * 60 + Math.pow(safe - 1, 1.25) * 20);
}

export function getCareerLevelTitle(level: number): string {
  if (level >= 25) return 'Lenda Viva';
  if (level >= 18) return 'Ícone Mundial';
  if (level >= 13) return 'Ás do Grid';
  if (level >= 9) return 'Especialista';
  if (level >= 6) return 'Profissional';
  if (level >= 3) return 'Competidor';
  return 'Novato';
}

export function grantCareerXp(
  save: MyCareerSave,
  xpGained: number
): { updated: MyCareerSave; levelsGained: number } {
  let level = save.level || 1;
  let xp = (save.xp || 0) + Math.max(0, Math.round(xpGained));
  let xpToNext = save.xpToNextLevel || getXpForNextLevel(level);
  let levelsGained = 0;

  while (xp >= xpToNext) {
    xp -= xpToNext;
    level += 1;
    levelsGained += 1;
    xpToNext = getXpForNextLevel(level);
  }

  const levelNotifs: CareerNotificationItem[] =
    levelsGained > 0
      ? [
          {
            id: `notif_lvl_${level}_${Date.now()}`,
            season: save.seasonNumber,
            round: save.currentRoundIndex + 1,
            type: 'premio',
            title: `Nível ${level} Alcançado · ${getCareerLevelTitle(level)}`,
            message: `Evolução de carreira! Você ganhou +${levelsGained} PT de Habilidade e +${levelsGained * 8} de Reputação.`,
            read: false,
            createdAt: new Date().toISOString(),
          },
        ]
      : [];

  return {
    updated: {
      ...save,
      xp,
      level,
      xpToNextLevel: xpToNext,
      skillPoints: save.skillPoints + levelsGained,
      reputation: save.reputation + levelsGained * 8,
      notifications: [...levelNotifs, ...(save.notifications || [])].slice(0, 30),
    },
    levelsGained,
  };
}

export interface ReputationRankInfo {
  label: string;
  nextLabel: string | null;
  nextThreshold: number | null;
  progressPct: number;
  accentColor: string;
}

export function getReputationRank(reputation: number): ReputationRankInfo {
  const rep = Math.max(0, reputation);
  const tiers = [
    { min: 0, label: 'Promessa Local', color: '#94a3b8' },
    { min: 80, label: 'Talento Nacional', color: '#38bdf8' },
    { min: 180, label: 'Destaque Internacional', color: '#34d399' },
    { min: 320, label: 'Astro em Ascensão', color: '#facc15' },
    { min: 520, label: 'Estrela do Paddock', color: '#f97316' },
    { min: 750, label: 'Lenda do Automobilismo', color: '#f43f5e' },
  ];

  let idx = 0;
  for (let i = 0; i < tiers.length; i++) {
    if (rep >= tiers[i].min) idx = i;
  }
  const current = tiers[idx];
  const next = tiers[idx + 1] || null;
  const progressPct = next
    ? Math.min(100, Math.max(4, Math.round(((rep - current.min) / (next.min - current.min)) * 100)))
    : 100;

  return {
    label: current.label,
    nextLabel: next ? next.label : null,
    nextThreshold: next ? next.min : null,
    progressPct,
    accentColor: current.color,
  };
}

export const CAREER_SPONSORS: CareerSponsorDeal[] = [
  {
    id: 'sp_brasil_lub',
    name: 'Brasil Lubrificantes',
    tagline: 'Apoio regional às categorias de base.',
    tierMin: 'kart',
    reputationRequired: 0,
    raceBonusCredits: 900,
    podiumBonusCredits: 1600,
    reputationBonusPct: 5,
    accentColor: '#16a34a',
  },
  {
    id: 'sp_apex_chrono',
    name: 'Apex Cronômetros',
    tagline: 'Precisão milimétrica nos monopostos.',
    tierMin: 'f4',
    reputationRequired: 75,
    raceBonusCredits: 2200,
    podiumBonusCredits: 4200,
    reputationBonusPct: 10,
    accentColor: '#38bdf8',
  },
  {
    id: 'sp_eurodrive',
    name: 'EuroDrive Telecom',
    tagline: 'Conectando jovens estrelas na Europa.',
    tierMin: 'f3',
    reputationRequired: 170,
    raceBonusCredits: 4800,
    podiumBonusCredits: 9000,
    reputationBonusPct: 14,
    accentColor: '#6366f1',
  },
  {
    id: 'sp_vortex_energy',
    name: 'Vortex Energy Drink',
    tagline: 'Patrocínio oficial para pilotos agressivos.',
    tierMin: 'f2',
    reputationRequired: 290,
    raceBonusCredits: 9500,
    podiumBonusCredits: 18500,
    reputationBonusPct: 18,
    accentColor: '#f97316',
  },
  {
    id: 'sp_helios_air',
    name: 'Helios Aviation',
    tagline: 'Logística global para o circo da Fórmula 1.',
    tierMin: 'f1',
    reputationRequired: 440,
    raceBonusCredits: 22000,
    podiumBonusCredits: 42000,
    reputationBonusPct: 22,
    accentColor: '#eab308',
  },
  {
    id: 'sp_quantum_global',
    name: 'Quantum Global Bank',
    tagline: 'Parceiro máster exclusivo de campeões mundiais.',
    tierMin: 'f1',
    reputationRequired: 680,
    raceBonusCredits: 45000,
    podiumBonusCredits: 85000,
    reputationBonusPct: 30,
    accentColor: '#f43f5e',
  },
];

export function getUnlockedSponsors(save: MyCareerSave): CareerSponsorDeal[] {
  const playerTierOrder = CAREER_TIERS[save.tier].order;
  return CAREER_SPONSORS.filter(
    (s) => save.reputation >= s.reputationRequired && playerTierOrder >= CAREER_TIERS[s.tierMin].order
  );
}

export function evolveRivalAfterRace(
  riv: CareerRivalState,
  playerPos: number,
  rivalPos: number | null,
  trackName: string
): CareerRivalState {
  const enriched = enrichRivalWithPersonality(riv);
  const personality = enriched.personality || 'calculista';
  const closeBattle = rivalPos !== null ? Math.abs(rivalPos - playerPos) <= 2 : false;
  const beatRival = rivalPos !== null ? playerPos < rivalPos : false;
  const lostToRival = rivalPos !== null ? playerPos > rivalPos : false;

  const tensionDelta =
    (closeBattle ? 10 : -2) +
    (personality === 'agressivo' && closeBattle ? 5 : 0) +
    (personality === 'arrogante' && beatRival ? 6 : 0) -
    (personality === 'leal' && !closeBattle ? 2 : 0);

  const respectDelta = beatRival
    ? personality === 'leal'
      ? 7
      : personality === 'arrogante'
      ? 2
      : 5
    : lostToRival
    ? 1
    : 2;

  const tension = Math.min(100, Math.max(10, enriched.tension + tensionDelta));
  const respect = Math.min(100, Math.max(10, enriched.respect + respectDelta));
  const aiAggression = Math.min(
    96,
    Math.max(44, (enriched.aiAggression ?? 62) + (closeBattle ? (personality === 'agressivo' ? 6 : 3) : -1))
  );
  const aiSkillBias = Math.min(
    5,
    Math.max(-3, (enriched.aiSkillBias ?? 0) + (beatRival && tension >= 70 ? 1 : 0))
  );

  const relationLabel: CareerRivalState['relationLabel'] =
    tension >= 80
      ? 'Duelo pelo Título'
      : tension >= 60
      ? 'Rivalidade Intensa'
      : tension >= 40
      ? 'Disputa Direta'
      : respect >= 65
      ? 'Respeito Mútuo'
      : 'Neutro';

  let lastQuote = enriched.lastQuote;
  if (rivalPos !== null) {
    if (beatRival) {
      if (personality === 'agressivo') {
        lastQuote = `Você levou a melhor em ${trackName}, mas na próxima curva eu não tiro o pé.`;
      } else if (personality === 'arrogante') {
        lastQuote = `Hoje você teve sorte com o tráfego em ${trackName}. Quero ver repetir com pista limpa.`;
      } else if (personality === 'calculista') {
        lastQuote = `Seu ritmo no segundo setor em ${trackName} foi forte. Já estamos analisando os dados para o troco.`;
      } else if (personality === 'estrategista') {
        lastQuote = `Você acertou o momento de atacar em ${trackName}. Na próxima etapa nossa estratégia será outra.`;
      } else {
        lastQuote = `Disputa limpa e intensa em ${trackName}. Parabéns pela corrida — nos vemos na próxima!`;
      }
    } else if (lostToRival) {
      if (personality === 'arrogante') {
        lastQuote = `Como previsto, ${trackName} mostrou quem realmente manda nessa categoria.`;
      } else if (personality === 'agressivo') {
        lastQuote = `Fechei a porta em ${trackName} e garanti a posição na raça. Tenta acompanhar!`;
      } else if (personality === 'estrategista') {
        lastQuote = `Guardei pneu nas primeiras voltas em ${trackName} e deu resultado na hora certa.`;
      } else {
        lastQuote = `Bom duelo em ${trackName}! Você pressionou até o fim, mas consegui segurar.`;
      }
    }
  }

  const prevStreak = enriched.streak || 0;
  const nextStreak = beatRival
    ? prevStreak >= 0
      ? prevStreak + 1
      : 1
    : lostToRival
    ? prevStreak <= 0
      ? prevStreak - 1
      : -1
    : prevStreak;

  return {
    ...enriched,
    tension,
    respect,
    aiAggression,
    aiSkillBias,
    relationLabel,
    lastQuote,
    lastBattleTrack: trackName,
    h2hWins: (enriched.h2hWins || 0) + (beatRival ? 1 : 0),
    h2hLosses: (enriched.h2hLosses || 0) + (lostToRival ? 1 : 0),
    streak: nextStreak,
  };
}

export function generateScoutInvites(save: MyCareerSave, playerChampPos: number): {
  invites: CareerScoutInvite[];
  newInvite: CareerScoutInvite | null;
} {
  const existing = (save.scoutInvites || []).filter(
    (inv) => inv.expiresRound >= save.currentRoundIndex
  );
  const currentTeam = getTeamById(save.contract.teamId);
  const tierInfo = CAREER_TIERS[save.tier];
  const candidateTeams = [
    ...getTeamsForTier(save.tier).filter((t) => t.performanceRating > currentTeam.performanceRating),
    ...(tierInfo.nextTier ? getTeamsForTier(tierInfo.nextTier) : []),
  ];

  const eligible = candidateTeams.filter(
    (t) =>
      save.reputation >= t.reputationRequired - 15 &&
      !existing.some((inv) => inv.teamId === t.id) &&
      (playerChampPos <= 3 || save.stats.podiums >= 1)
  );

  if (eligible.length === 0) {
    return { invites: existing, newInvite: null };
  }

  const target = eligible[0];
  const targetPrize = getTierBaseRacePrize(target.tier);
  const isPromotion = target.tier !== save.tier;
  const newInvite: CareerScoutInvite = {
    id: `scout_${target.id}_s${save.seasonNumber}_r${save.currentRoundIndex}`,
    teamId: target.id,
    teamName: target.name,
    tier: target.tier,
    role: save.reputation >= target.reputationRequired + 45 ? 'Piloto Titular' : isPromotion ? 'Estreante' : '2º Piloto',
    carPerformance: target.performanceRating,
    minReputation: target.reputationRequired,
    createdRound: save.currentRoundIndex,
    expiresRound: Math.min(save.calendarTrackIds.length, save.currentRoundIndex + 3),
    signingBonusCredits: Math.round(targetPrize.win * (isPromotion ? 1.65 : 1.35)),
    message: isPromotion
      ? `Olheiros da ${target.name} (${CAREER_TIERS[target.tier].shortName}) estão impressionados com sua campanha e preparam vaga oficial.`
      : `A ${target.name} monitorou suas últimas voltas e demonstrou interesse real em contratá-lo para liderar a próxima fase.`,
  };

  return {
    invites: [newInvite, ...existing].slice(0, 3),
    newInvite,
  };
}

export function buildOfferFromScoutInvite(invite: CareerScoutInvite): ContractOffer {
  const team = getTeamById(invite.teamId);
  const prize = getTierBaseRacePrize(team.tier);
  return {
    id: `offer_scout_${invite.id}`,
    teamId: team.id,
    teamName: team.name,
    tier: team.tier,
    manufacturer: team.manufacturer,
    engineSupplier: team.engineSupplier,
    role: invite.role,
    seasons: team.tier === 'f1' ? 2 : 1,
    targetPosition: team.performanceRating >= 90 ? 2 : team.tier === 'f1' && team.performanceRating < 80 ? 5 : 3,
    salaryLabel: team.baseSalaryLabel,
    carPerformance: team.performanceRating,
    reason: `Convite direto de olheiros · ${invite.message}`,
    isRivalPoach: true,
    signingBonusCredits: invite.signingBonusCredits,
    raceWinBonusCredits: prize.win,
    podiumBonusCredits: prize.podium,
    clausesText: `Pré-acordo de olheiro: exige manter boa reputação e fechar temporada no top ${team.performanceRating >= 85 ? '3' : '5'}.`,
  };
}

export type NegotiationDemandType = 'promote_role' | 'longer_contract' | 'higher_bonus' | 'ease_target';

export function negotiateContractStep(
  offer: ContractOffer,
  patience: number,
  demand: NegotiationDemandType,
  reputation: number
): {
  updatedOffer: ContractOffer;
  nextPatience: number;
  accepted: boolean;
  responseMessage: string;
} {
  const team = getTeamById(offer.teamId);
  const repAdvantage = Math.max(-10, Math.min(28, Math.round((reputation - team.reputationRequired) * 0.14)));
  const costMap: Record<NegotiationDemandType, number> = {
    promote_role: 28,
    longer_contract: 22,
    higher_bonus: 26,
    ease_target: 32,
  };
  const cost = Math.max(12, costMap[demand] - Math.max(0, Math.round(repAdvantage * 0.4)));
  const nextPatience = Math.max(0, patience - cost);

  if (patience < 15) {
    return {
      updatedOffer: offer,
      nextPatience: 0,
      accepted: false,
      responseMessage: `A diretoria da ${offer.teamName} encerrou as concessões. Os termos atuais são finais.`,
    };
  }

  const nextOffer = { ...offer };
  let msg = '';

  if (demand === 'promote_role') {
    if (offer.role === 'Estreante') nextOffer.role = '2º Piloto';
    else if (offer.role === '2º Piloto') nextOffer.role = 'Piloto Titular';
    else if (offer.role === 'Piloto Titular') nextOffer.role = 'Líder da Equipe';
    nextOffer.targetPosition = Math.max(1, nextOffer.targetPosition - (nextOffer.role === 'Líder da Equipe' ? 1 : 0));
    msg = `${offer.teamName} concordou em elevar seu status para ${nextOffer.role}.`;
  } else if (demand === 'longer_contract') {
    nextOffer.seasons = Math.min(3, offer.seasons + 1);
    nextOffer.signingBonusCredits = Math.round((offer.signingBonusCredits || 4000) * 1.12);
    msg = `Contrato estendido para ${nextOffer.seasons} temporada(s) com ajuste nas luvas.`;
  } else if (demand === 'higher_bonus') {
    nextOffer.raceWinBonusCredits = Math.round((offer.raceWinBonusCredits || 5000) * 1.25);
    nextOffer.podiumBonusCredits = Math.round((offer.podiumBonusCredits || 3000) * 1.2);
    msg = `Bônus por vitória subiu para ${formatCredits(nextOffer.raceWinBonusCredits)} por GP!`;
  } else {
    nextOffer.targetPosition = Math.min(6, offer.targetPosition + 1);
    nextOffer.signingBonusCredits = Math.round((offer.signingBonusCredits || 4000) * 0.9);
    msg = `A equipe aceitou aliviar a meta contratual para P${nextOffer.targetPosition} reduzindo levemente as luvas.`;
  }

  return {
    updatedOffer: nextOffer,
    nextPatience,
    accepted: true,
    responseMessage: msg,
  };
}

export function generatePreRaceInterview(
  save: MyCareerSave,
  trackName: string,
  weather: string
): CareerInteractiveEvent {
  const fullName = getDriverFullName(save.driver);
  const team = getTeamById(save.contract.teamId);
  const topRival = [...save.rivalries].sort((a, b) => b.tension - a.tension)[0];
  const weatherLabel =
    weather === 'rain' ? 'debaixo de chuva intensa' : weather === 'fog' ? 'com baixa visibilidade' : 'em pista seca';

  return {
    id: `evt_prerace_${save.seasonNumber}_${save.currentRoundIndex}_${Date.now()}`,
    type: 'pre_race_interview',
    title: `Coletiva Pré-Corrida · GP de ${trackName}`,
    speaker: 'Repórter de Grid',
    role: `Esquenta Oficial · ${CAREER_TIERS[save.tier].shortName}`,
    prompt: `${save.driver.firstName}, vamos correr ${weatherLabel} em ${trackName}. ${
      topRival
        ? `${topRival.name} disse que está com o carro acertado para superá-lo.`
        : `A ${team.name} confia em você para cumprir a meta da temporada.`
    } Qual sua estratégia para hoje?`,
    choices: [
      {
        label: `"Confio no acerto da ${team.name}. Vamos fazer uma corrida inteligente e limpa."`,
        reputationDelta: 8,
        teamMoraleDelta: 10,
        rivalTensionDelta: -3,
        xpBonus: 1,
        newsReaction: `${fullName} transmite tranquilidade no grid antes do GP de ${trackName}.`,
      },
      {
        label: `"Se ${topRival?.name || 'os líderes'} quiserem a posição, terão que frear depois de mim!"`,
        reputationDelta: 14,
        teamMoraleDelta: 4,
        rivalTensionDelta: 12,
        xpBonus: 1,
        newsReaction: `Clima elétrico antes da largada em ${trackName}: ${fullName} promete ataque total!`,
      },
    ],
  };
}

export function generateEngineerPreRaceBriefing(
  save: MyCareerSave,
  trackName: string,
  weather: string
): CareerInteractiveEvent {
  const fullName = getDriverFullName(save.driver);
  const team = getTeamById(save.contract.teamId);
  const weatherAdvice =
    weather === 'rain'
      ? 'Pista encharcada com aquaplanagem nas zebras — cuidado extra na saída das curvas.'
      : weather === 'fog'
      ? 'Neblina baixa limita os pontos de referência de freada no fim da reta.'
      : 'Asfalto com boa aderência e desgaste térmico moderado nas curvas de alta.';

  return {
    id: `evt_eng_brief_${save.seasonNumber}_${save.currentRoundIndex}_${Date.now()}`,
    type: 'engineer',
    title: `Briefing Pré-Corrida com Engenheiro · ${trackName}`,
    speaker: `Engenheiro de Corrida · ${team.name}`,
    role: `Garagem #${save.driver.carNumber} · Meta P${save.contract.targetPosition}`,
    prompt: `${save.driver.firstName}, telemetria pronta para ${trackName}. ${weatherAdvice} Qual plano tático vamos priorizar no carro?`,
    choices: [
      {
        label: 'Ritmo constante, conservação de pneus e janela limpa de pit stop (+1 PT · +Moral)',
        reputationDelta: 5,
        teamMoraleDelta: 12,
        xpBonus: 1,
        newsReaction: `${fullName} alinha estratégia conservadora nos boxes da ${team.name}.`,
      },
      {
        label: 'Modo agressivo na largada e pressão total nas primeiras voltas (+Rep · +Tensão)',
        reputationDelta: 12,
        teamMoraleDelta: 6,
        rivalTensionDelta: 8,
        xpBonus: 1,
        newsReaction: `${team.name} prepara saída agressiva para ${fullName} no GP de ${trackName}.`,
      },
    ],
  };
}

export function generatePaddockNewsBatch(
  save: MyCareerSave,
  finalPos: number,
  trackName: string,
  playerChampPos: number,
  opts: {
    won: boolean;
    weather: string;
    beatRivalName?: string;
    sponsorCredits?: number;
    newScoutTeam?: string;
  }
): CareerNewsItem[] {
  const fullName = getDriverFullName(save.driver);
  const team = getTeamById(save.contract.teamId);
  const tierInfo = CAREER_TIERS[save.tier];
  const roundNum = save.currentRoundIndex + 1;
  const items: CareerNewsItem[] = [
    {
      id: `news_gp_${Date.now()}`,
      season: save.seasonNumber,
      round: roundNum,
      category: opts.won ? 'marco' : 'imprensa',
      headline: opts.won
        ? `${fullName} conquista grande vitória em ${trackName}${opts.weather === 'rain' ? ' sob chuva!' : '!'}`
        : `${fullName} fecha etapa de ${trackName} em P${finalPos} pela ${team.name}`,
      body: `Com o resultado, ${fullName} ocupa P${playerChampPos} na tabela da ${tierInfo.shortName}${
        opts.sponsorCredits && opts.sponsorCredits > 0 && save.activeSponsor
          ? ` e ativa bônus da ${save.activeSponsor.name} (+${formatCredits(opts.sponsorCredits)}).`
          : '.'
      }`,
    },
  ];

  if (opts.beatRivalName) {
    items.push({
      id: `news_riv_${Date.now() + 1}`,
      season: save.seasonNumber,
      round: roundNum,
      category: 'rivalidade',
      headline: `Duelo quente em ${trackName}: ${fullName} supera ${opts.beatRivalName}`,
      body: `A disputa direta por posições aqueceu o paddock da ${tierInfo.shortName} e promete capítulos intensos nas próximas etapas.`,
    });
  } else if (opts.newScoutTeam) {
    items.push({
      id: `news_mkt_${Date.now() + 2}`,
      season: save.seasonNumber,
      round: roundNum,
      category: 'mercado',
      headline: `Mercado agitado: ${opts.newScoutTeam} observa ${fullName}`,
      body: `Representantes da ${opts.newScoutTeam} acompanharam os tempos de setor de ${fullName} (${save.driver.nationality}) no paddock de ${trackName}.`,
    });
  }

  return items;
}

export function buildCareerCelebration(
  save: MyCareerSave,
  flags: {
    firstWinNow?: boolean;
    firstF1WinNow?: boolean;
    wonTitleNow?: boolean;
    wonF1TitleNow?: boolean;
    firstF1SeasonNow?: boolean;
    legendRepNow?: boolean;
    trackName?: string;
  }
): CareerCelebrationPayload | null {
  const fullName = getDriverFullName(save.driver);
  const team = getTeamById(save.contract.teamId);
  const tierInfo = CAREER_TIERS[save.tier];

  if (flags.wonF1TitleNow) {
    return {
      id: `cel_f1_title_${save.seasonNumber}`,
      kind: 'f1_title',
      title: 'Campeão Mundial de Fórmula 1!',
      subtitle: `${fullName} (#${save.driver.carNumber}) · ${team.name}`,
      description: `História escrita no topo do automobilismo mundial! Você superou todo o grid da Fórmula 1 na Temporada ${save.seasonNumber}.`,
      headline: `O MUNDO SE CURVA A ${fullName.toUpperCase()}: CAMPEÃO DA F1!`,
      rewardSummary: '+100 Reputação · Legado Eterno no Paddock',
      accentColor: '#facc15',
    };
  }
  if (flags.wonTitleNow) {
    return {
      id: `cel_title_${save.seasonNumber}`,
      kind: 'season_title',
      title: `Campeão da ${tierInfo.shortName}!`,
      subtitle: `${fullName} · ${team.name}`,
      description: `Temporada irretocável culmina no troféu máximo da ${tierInfo.name}. Grandes equipes já disputam seu passe para o próximo ano!`,
      headline: `${fullName.toUpperCase()} ERGUE O TROFÉU DE CAMPEÃO NA ${tierInfo.shortName.toUpperCase()}!`,
      rewardSummary: '+60 Reputação · Convites de Categoria Superior Desbloqueados',
      accentColor: '#34d399',
    };
  }
  if (flags.firstF1WinNow) {
    return {
      id: `cel_f1_win_${save.seasonNumber}`,
      kind: 'f1_win',
      title: 'Primeira Vitória na Fórmula 1!',
      subtitle: `GP de ${flags.trackName || 'Grande Prêmio'} · ${team.name}`,
      description: `O hino ecoa pelo pódio da elite! Sua primeira vitória na Fórmula 1 marca sua entrada definitiva entre os maiores nomes da era moderna.`,
      headline: `${fullName.toUpperCase()} VENCE PELA PRIMEIRA VEZ NA FÓRMULA 1!`,
      rewardSummary: '+CR 250.000 Conquista · +100 Reputação',
      accentColor: '#f97316',
    };
  }
  if (flags.firstF1SeasonNow) {
    return {
      id: `cel_f1_debut_${save.seasonNumber}`,
      kind: 'first_f1',
      title: 'Bem-vindo à Fórmula 1!',
      subtitle: `Novo Titular da ${team.name}`,
      description: `Do kartódromo até os holofotes da categoria máxima do automobilismo. O mundo inteiro acompanha sua estreia na Fórmula 1.`,
      headline: `SONHO REALIZADO: ${fullName.toUpperCase()} CHEGA À FÓRMULA 1!`,
      rewardSummary: '+CR 120.000 Conquista · +80 Reputação',
      accentColor: '#38bdf8',
    };
  }
  if (flags.firstWinNow) {
    return {
      id: `cel_first_win_${save.seasonNumber}`,
      kind: 'first_win',
      title: 'Primeira Vitória Oficial!',
      subtitle: `GP de ${flags.trackName || 'Pista'} · ${tierInfo.shortName}`,
      description: `Você cruzou a linha de chegada em P1 pela primeira vez na carreira! Olheiros e patrocinadores já anotaram seu nome.`,
      headline: `NASCE UMA ESTRELA: ${fullName.toUpperCase()} VENCE PELA PRIMEIRA VEZ!`,
      rewardSummary: '+CR 18.000 Conquista · +30 Reputação',
      accentColor: '#facc15',
    };
  }
  if (flags.legendRepNow) {
    return {
      id: `cel_legend_rep`,
      kind: 'legend_rep',
      title: 'Lenda do Automobilismo',
      subtitle: `Reputação Internacional ${save.reputation} pts`,
      description: `Seu nome se tornou sinônimo de velocidade e excelência nos paddocks do mundo inteiro.`,
      headline: `${fullName.toUpperCase()} ATINGE STATUS DE LENDA NO PADDOCK!`,
      rewardSummary: '+CR 80.000 Conquista · Patrocinadores Máster Liberados',
      accentColor: '#f43f5e',
    };
  }
  return null;
}

// ==========================================
// MENSAGENS PRIVADAS & REDE SOCIAL DE RIVAIS
// ==========================================

export interface PostRaceRivalFinishSnapshot {
  rivalId: string;
  finishPos: number | null;
  gapToPlayerSec?: number; // positive means player ahead by X sec, negative means rival ahead
}

function buildDriverHandle(name: string, carNumber: string): string {
  const clean = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '');
  return `@${clean || 'piloto'}${carNumber}`;
}

export function recalcRivalRelationLabel(
  tension: number,
  respect: number
): CareerRivalState['relationLabel'] {
  if (tension >= 80) return 'Duelo pelo Título';
  if (tension >= 60) return 'Rivalidade Intensa';
  if (tension >= 40) return 'Disputa Direta';
  if (respect >= 65) return 'Respeito Mútuo';
  return 'Neutro';
}

export function generatePostRaceRivalMessages(
  save: MyCareerSave,
  opts: {
    playerFinishPos: number;
    trackName: string;
    weather: string;
    overtakesCount: number;
    crashesCount: number;
    rivalSnapshots: PostRaceRivalFinishSnapshot[];
  }
): RivalMessageThread[] {
  const fullName = getDriverFullName(save.driver);
  const firstName = save.driver.firstName || fullName;
  const roundNum = Math.max(1, save.seasonResults.length);
  const isRain = opts.weather === 'rain';
  const snapMap = new Map<string, PostRaceRivalFinishSnapshot>();
  opts.rivalSnapshots.forEach((s) => snapMap.set(s.rivalId, s));

  // Prioritize closest on-track battle rival, highest-tension opponent, and teammate
  const rankedRivals = [...save.rivalries]
    .map((riv) => {
      const snap = snapMap.get(riv.rivalId);
      const rivPos = snap?.finishPos ?? null;
      const posDiff = rivPos !== null ? Math.abs(rivPos - opts.playerFinishPos) : 6;
      const priorityScore =
        (rivPos !== null && posDiff <= 2 ? 40 : 0) +
        riv.tension * 0.45 +
        (riv.isTeammate ? 14 : 18) -
        posDiff * 4;
      return { riv, snap, rivPos, posDiff, priorityScore };
    })
    .sort((a, b) => b.priorityScore - a.priorityScore);

  const selected = rankedRivals.slice(0, 3);
  const threads: RivalMessageThread[] = [];

  selected.forEach((entry, idx) => {
    const riv = enrichRivalWithPersonality(entry.riv);
    const personality = riv.personality || 'calculista';
    const rivPos = entry.rivPos;
    const beatRival = rivPos !== null ? opts.playerFinishPos < rivPos : opts.playerFinishPos <= 3;
    const lostToRival = rivPos !== null ? opts.playerFinishPos > rivPos : false;
    const closeBattle = rivPos !== null && Math.abs(rivPos - opts.playerFinishPos) <= 2;
    const hadIncident = opts.crashesCount > 0 && closeBattle;
    const channel: RivalMessageChannel = idx === 1 ? 'social' : idx === 2 ? 'social' : 'dm';
    const handle = buildDriverHandle(riv.name, riv.carNumber);

    const gapLabel =
      entry.snap?.gapToPlayerSec !== undefined && Number.isFinite(entry.snap.gapToPlayerSec)
        ? ` · Dif. ${Math.abs(entry.snap.gapToPlayerSec).toFixed(2)}s`
        : '';
    const raceContext =
      rivPos !== null
        ? `GP de ${opts.trackName} · Você P${opts.playerFinishPos} vs ${riv.name.split(' ')[0]} P${rivPos}${gapLabel}`
        : `GP de ${opts.trackName} · Você P${opts.playerFinishPos}${isRain ? ' · Chuva' : ''}`;

    let initialMessage = '';
    if (riv.isTeammate) {
      if (beatRival) {
        initialMessage = closeBattle
          ? `${firstName}, disputa apertada entre os nossos dois carros em ${opts.trackName}. Quase nos tocamos no último setor — vamos alinhar isso antes da próxima etapa.`
          : `Você tirou mais ritmo do carro hoje em ${opts.trackName}, ${firstName}. Vou analisar sua telemetria de freada para diminuir essa margem.`;
      } else {
        initialMessage = closeBattle
          ? `Segurei a posição interna por pouco hoje em ${opts.trackName}. É bom ter você pressionando do outro lado da garagem.`
          : `Hoje o acerto caiu melhor para o meu carro em ${opts.trackName}. Vamos dividir os dados nos boxes para a equipe pontuar ainda mais.`;
      }
    } else if (channel === 'social') {
      if (hadIncident) {
        initialMessage = `Disputa dura em ${opts.trackName} hoje. Fechar a porta daquele jeito na freada passou do limite @${firstName.toLowerCase()}. Na próxima corrida eu não alivio.`;
      } else if (beatRival) {
        if (personality === 'arrogante') {
          initialMessage = `Parabéns pela sorte no tráfego em ${opts.trackName}, ${firstName}. Em pista limpa a história do campeonato vai ser bem diferente.`;
        } else if (personality === 'agressivo') {
          initialMessage = `Você levou essa em ${opts.trackName}, mas a temporada é longa. Na próxima curva de alta quero ver segurar o traçado por fora.`;
        } else if (personality === 'leal') {
          initialMessage = `Grande batalha em ${opts.trackName}${isRain ? ' debaixo de chuva' : ''}! Pilotagem firme e limpa até a bandeirada. Respeito total.`;
        } else {
          initialMessage = `Ritmo forte da sua equipe em ${opts.trackName}. Já estamos ajustando o pacote para responder na próxima etapa.`;
        }
      } else if (lostToRival) {
        if (personality === 'arrogante') {
          initialMessage = `Mais um troféu para a conta em ${opts.trackName}. Quem quiser andar na frente vai ter que encontrar mais velocidade.`;
        } else if (personality === 'estrategista') {
          initialMessage = `Paciência nos primeiros stints em ${opts.trackName} deu resultado. A diferença veio toda na gestão de pneus.`;
        } else {
          initialMessage = `Boa pressão nas voltas finais em ${opts.trackName}, ${firstName}. Consegui proteger o traçado, mas a briga está aberta.`;
        }
      } else {
        initialMessage = `Fim de semana intenso em ${opts.trackName}. O pelotão da ${CAREER_TIERS[save.tier].shortName} está cada vez mais apertado.`;
      }
    } else {
      // Private DM
      if (hadIncident) {
        initialMessage = `${firstName}, estou mandando no privado porque o toque em ${opts.trackName} quase custou a corrida dos dois. Qual é a sua ideia naquela freada?`;
      } else if (beatRival && closeBattle) {
        if (personality === 'agressivo') {
          initialMessage = `Não pense que esqueci aquela ultrapassagem em ${opts.trackName}. Você forçou por dentro no limite — na próxima eu vou devolver na mesma moeda.`;
        } else if (personality === 'calculista') {
          initialMessage = `${firstName}, sua saída de curva em ${opts.trackName} ganhou quase dois décimos na reta. Bom duelo hoje, mas já sei onde recuperar isso.`;
        } else if (personality === 'arrogante') {
          initialMessage = `Não se empolgue com P${opts.playerFinishPos} em ${opts.trackName}. Meu carro perdeu rendimento no meio da prova — quando estiver 100%, não vai ter disputa.`;
        } else {
          initialMessage = `Bela manobra em ${opts.trackName}, ${firstName}. Foi no limite do regulamento, mas você merece o resultado de hoje.`;
        }
      } else if (opts.overtakesCount >= 3 && beatRival) {
        initialMessage = `Você veio escalando o pelotão rápido demais em ${opts.trackName}. Se continuar com esse ritmo de ataque, a disputa pelo campeonato vai pegar fogo.`;
      } else if (lostToRival) {
        initialMessage = `Faltou pouco para você me alcançar em ${opts.trackName}. Quer conversar sobre o duelo de hoje ou prefere deixar a pista falar na próxima?`;
      } else {
        initialMessage = `Paddock comentou bastante a corrida de hoje em ${opts.trackName}. O clima entre nós está esquentando para a próxima etapa.`;
      }
    }

    const choices: RivalDialogueOption[] = [
      {
        id: `opt_respect_${idx}`,
        tone: 'respectful',
        toneLabel: 'Respeitoso',
        playerText: riv.isTeammate
          ? `"Boa disputa limpa! Vamos comparar os setores nos boxes e colocar a ${save.contract.teamName} no topo."`
          : beatRival
          ? `"Belo duelo em ${opts.trackName}! Você pilotou no limite e valorizou ainda mais essa disputa."`
          : `"Mérito seu hoje em ${opts.trackName}. Disputa limpa — nos vemos na pista na próxima etapa."`,
        rivalCounterReply:
          personality === 'arrogante'
            ? `Hmph... pelo menos você reconhece o nível da disputa. Nos vemos no grid.`
            : riv.isTeammate
            ? `Fechado. Engenharia já separou os gráficos — juntos a gente busca o P1 da equipe.`
            : `Assim que se corre na ${CAREER_TIERS[save.tier].shortName}. Respeito mantido dentro e fora da pista.`,
        tensionDelta: -10,
        respectDelta: 9,
        reputationDelta: 4,
        newsHeadline: `${fullName} e ${riv.name} trocam elogios de respeito após duelo em ${opts.trackName}.`,
      },
      {
        id: `opt_provoke_${idx}`,
        tone: 'provocative',
        toneLabel: 'Provocar',
        playerText: riv.isTeammate
          ? `"Se quiser andar na frente na garagem, vai precisar frear bem mais tarde na próxima curva."`
          : beatRival
          ? `"Quem ficou para trás em ${opts.trackName} sempre arruma desculpa. Da próxima vez, tente acompanhar meu ritmo."`
          : `"Aproveite enquanto pode — em condições normais eu passo por cima na primeira janela de ataque."`,
        rivalCounterReply:
          personality === 'agressivo'
            ? `Anotado. Não peça espaço quando estivermos lado a lado na curva 1 da próxima corrida.`
            : personality === 'arrogante'
            ? `Audácia não ganha campeonato. Vou adorar calar esse discurso no cronômetro.`
            : `Se você quer guerra psicológica no paddock, acabou de conseguir. Nos vemos na próxima largada.`,
        tensionDelta: 15,
        respectDelta: -5,
        reputationDelta: 7,
        newsHeadline: `Clima ferve nas redes: ${fullName} provoca ${riv.name} após o GP de ${opts.trackName}!`,
      },
      {
        id: `opt_analytic_${idx}`,
        tone: 'analytical',
        toneLabel: 'Telemetria',
        playerText: `"Meu foco está nos dados de desgaste e tração. Deixo os comentários para o cronômetro da próxima etapa."`,
        rivalCounterReply:
          personality === 'calculista' || personality === 'estrategista'
            ? `Resposta de quem entende o jogo. Vamos ver quem interpreta melhor a pista na próxima classificação.`
            : `Frio nos microfones, rápido no asfalto. Vamos testar esse acerto sob pressão na próxima rodada.`,
        tensionDelta: 4,
        respectDelta: 5,
        reputationDelta: 5,
        newsHeadline: `${fullName} responde ${riv.name} com frieza técnica e foca na próxima etapa.`,
      },
    ];

    threads.push({
      id: `rmsg_${save.seasonNumber}_${roundNum}_${riv.rivalId}_${Date.now() + idx}`,
      rivalId: riv.rivalId,
      rivalName: riv.name,
      handle,
      teamName: riv.teamName,
      carNumber: riv.carNumber,
      carColor: riv.carColor,
      helmetColor: riv.helmetColor,
      isTeammate: riv.isTeammate,
      personalityLabel: riv.personalityLabel || 'Competitivo',
      channel,
      trackName: opts.trackName,
      season: save.seasonNumber,
      round: roundNum,
      timestampLabel: idx === 0 ? 'Agora · Pós-Corrida' : idx === 1 ? 'Há 3 min · PaddockFeed' : 'Há 8 min',
      raceContext,
      initialMessage,
      socialLikes: channel === 'social' ? 140 + Math.round(riv.tension * 3.4) + (opts.playerFinishPos <= 3 ? 210 : 40) : undefined,
      socialReposts: channel === 'social' ? 18 + Math.round(riv.tension * 0.7) : undefined,
      choices,
      answered: false,
    });
  });

  return threads;
}

export function applyRivalDialogueResponse(
  save: MyCareerSave,
  threadId: string,
  choiceId: string
): MyCareerSave {
  const existingThreads = save.rivalMessages || [];
  const targetThread = existingThreads.find((t) => t.id === threadId);
  if (!targetThread || targetThread.answered) return save;

  const choice = targetThread.choices.find((c) => c.id === choiceId);
  if (!choice) return save;

  let actualTensionDelta = choice.tensionDelta;
  let actualRespectDelta = choice.respectDelta;

  const updatedRivals = save.rivalries.map((riv) => {
    if (riv.rivalId !== targetThread.rivalId) return riv;
    const prevTension = riv.tension;
    const prevRespect = riv.respect;
    const nextTension = Math.min(100, Math.max(5, prevTension + choice.tensionDelta));
    const nextRespect = Math.min(100, Math.max(5, prevRespect + choice.respectDelta));
    actualTensionDelta = nextTension - prevTension;
    actualRespectDelta = nextRespect - prevRespect;

    const nextAggression = Math.min(
      98,
      Math.max(40, (riv.aiAggression ?? 62) + Math.round(choice.tensionDelta * 0.35))
    );

    return {
      ...riv,
      tension: nextTension,
      respect: nextRespect,
      aiAggression: nextAggression,
      relationLabel: recalcRivalRelationLabel(nextTension, nextRespect),
      lastQuote: choice.rivalCounterReply,
    };
  });

  const updatedThreads = existingThreads.map((t) =>
    t.id === threadId
      ? {
          ...t,
          answered: true,
          selectedChoiceId: choice.id,
          appliedTensionDelta: actualTensionDelta,
          appliedRespectDelta: actualRespectDelta,
        }
      : t
  );

  const anyStillUnread = updatedThreads.some((t) => !t.answered);
  const newsItem: CareerNewsItem = {
    id: `news_rmsg_${Date.now()}`,
    season: save.seasonNumber,
    round: targetThread.round,
    category: 'rivalidade',
    headline: choice.newsHeadline,
    body: `${targetThread.rivalName} (${targetThread.handle}): "${choice.rivalCounterReply}"`,
  };

  return {
    ...save,
    reputation: Math.max(0, save.reputation + (choice.reputationDelta || 0)),
    rivalries: updatedRivals,
    rivalMessages: updatedThreads,
    hasUnreadRivalMessages: anyStillUnread ? save.hasUnreadRivalMessages : false,
    newsFeed: [newsItem, ...save.newsFeed].slice(0, 18),
  };
}


