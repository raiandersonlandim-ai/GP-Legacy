import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  CarCustomization,
  CharacterDef,
  CustomDriverProfile,
  LegendaryChallenge,
  ManufacturerDef,
  QuickRacePilotPreset,
  TireCompound,
  TrophyDef,
  VisorTint,
} from '../types/game';
import {
  CharacterAnimState,
  CharacterModelRole,
  animateGlbPilotRig,
  createCockpitGlbDriverParts,
  createCrewGlbPersonRig,
  createWalkableGlbCharacterRig,
  getCachedCharacterGlb,
  getCharacterGlbLoadFailureReason,
  logPilotFallback,
  shouldUseGlbForCharacter,
  syncGlbPilotBoneBindings,
} from './pilotGlbLoader';
import { TYRE_COMPOUNDS } from './tyreCompounds';
import {
  CharacterLodEntry,
  applyCharacterLodTier,
  countObjectsTriangles,
  registerCharacterLod,
} from './characterLod';
import {
  TEAM_LIVERIES,
  TeamLiveryDef,
  drawLiveryEmblem,
  getCachedIntegratedBodyTexture,
  getCachedTeamCrewUniformTexture,
  getCachedTeamSuitTexture,
  getTeamTextureReuseKey,
  resolveTeamLivery,
  stampTeamEngineCoverOnMonocoque,
  stampTeamFrontWingArtwork,
  stampTeamHistoricNoseconeArtwork,
  stampTeamNoseconeArtwork,
  stampTeamRearWingArtwork,
  stampTeamSharkFinArtwork,
  stampTeamSidepodArtwork,
} from './teamLiveries';

export { TEAM_LIVERIES, resolveTeamLivery };
export type { TeamLiveryDef };

export const MANUFACTURERS: ManufacturerDef[] = [
  {
    id: 'apex_motorsport',
    name: 'Apex Motorsport',
    country: 'Reino Unido',
    founded: '1998',
    tagline: 'Engenharia híbrida F1 e Hypercar Endurance',
    accentColor: '#38bdf8',
    primaryCategory: 'formula',
  },
  {
    id: 'brasil_gp_works',
    name: 'Brasil GP F1',
    country: 'Brasil',
    founded: '2016',
    tagline: 'Monopostos modernos de alta carga aerodinâmica',
    accentColor: '#22c55e',
    primaryCategory: 'formula',
  },
  {
    id: 'scuderia_rosso',
    name: 'Scuderia Rosso',
    country: 'Itália',
    founded: '1950',
    tagline: 'Tradição e velocidade máxima na Fórmula 1 moderna',
    accentColor: '#dc2626',
    primaryCategory: 'formula',
  },
  {
    id: 'silver_arrows',
    name: 'Silver Arrows GP',
    country: 'Alemanha',
    founded: '1954',
    tagline: 'Precisão híbrida e estabilidade em alta velocidade',
    accentColor: '#14b8a6',
    primaryCategory: 'formula',
  },
  {
    id: 'papaya_works',
    name: 'Papaya Works F1',
    country: 'Reino Unido',
    founded: '1966',
    tagline: 'Aerodinâmica agressiva e tração lateral',
    accentColor: '#f97316',
    primaryCategory: 'formula',
  },
  {
    id: 'cobalt_bull',
    name: 'Cobalt Bull Racing',
    country: 'Áustria',
    founded: '2005',
    tagline: 'Efeito solo extremo e velocidade de reta',
    accentColor: '#1e3a8a',
    primaryCategory: 'formula',
  },
  {
    id: 'emerald_works',
    name: 'Emerald Works GP',
    country: 'Reino Unido',
    founded: '2021',
    tagline: 'Chassi refinado para circuitos técnicos',
    accentColor: '#10b981',
    primaryCategory: 'formula',
  },
  {
    id: 'azur_alpine',
    name: 'Azur Motorsport F1',
    country: 'França',
    founded: '1977',
    tagline: 'Unidade híbrida compacta e equilíbrio ágil',
    accentColor: '#2563eb',
    primaryCategory: 'formula',
  },
  {
    id: 'grove_heritage',
    name: 'Grove Heritage GP',
    country: 'Reino Unido',
    founded: '1977',
    tagline: 'Eficiência de arrasto reduzido em retas longas',
    accentColor: '#38bdf8',
    primaryCategory: 'formula',
  },
  {
    id: 'valkyrie_gp',
    name: 'Valkyrie Haas GP',
    country: 'Estados Unidos',
    founded: '2016',
    tagline: 'Arrancada forte e frenagens agressivas',
    accentColor: '#ef4444',
    primaryCategory: 'formula',
  },
  {
    id: 'obsidian_sauber',
    name: 'Obsidian Sauber GP',
    country: 'Suíça',
    founded: '1993',
    tagline: 'Chassi leve e constância nas curvas médias',
    accentColor: '#22c55e',
    primaryCategory: 'formula',
  },
  {
    id: 'veloce_scuderia',
    name: 'Veloce Scuderia',
    country: 'Itália',
    founded: '1962',
    tagline: 'Purismo italiano GT3 de competição',
    accentColor: '#ef4444',
    primaryCategory: 'gt3',
  },
  {
    id: 'solstice_gt',
    name: 'Solstice GT',
    country: 'Alemanha',
    founded: '1976',
    tagline: 'Chassi balanceado GT4 de pista',
    accentColor: '#f59e0b',
    primaryCategory: 'gt4',
  },
  {
    id: 'boreal_prototypes',
    name: 'Boreal Prototypes',
    country: 'França',
    founded: '2012',
    tagline: 'Protótipos de alta carga aerodinâmica Le Mans',
    accentColor: '#22c55e',
    primaryCategory: 'prototype',
  },
  {
    id: 'aurelia_corsa',
    name: 'Aurelia Corsa',
    country: 'Itália / Mônaco',
    founded: '2004',
    tagline: 'Superesportivos V12 com aerodinâmica ativa',
    accentColor: '#fb7185',
    primaryCategory: 'supercar',
  },
  {
    id: 'kurogane_works',
    name: 'Kurogane Works',
    country: 'Japão',
    founded: '1989',
    tagline: 'Turismo de tração precisa e chassi rígido',
    accentColor: '#a855f7',
    primaryCategory: 'touring',
  },
  {
    id: 'senna_heritage',
    name: 'Senna Heritage',
    country: 'Brasil / Reino Unido',
    founded: '1984',
    tagline: 'Monopostos históricos do Modo História Ayrton Senna',
    accentColor: '#facc15',
    primaryCategory: 'formula',
  },
];

/**
 * Historic Ayrton Senna machines used exclusively in Story Mode and Historic Challenges.
 */
export const SENNA_KART_DEF: CharacterDef = {
  id: 'senna_kart',
  name: 'Ayrton Senna (Kart Brasil)',
  teamName: 'Kartódromo de Interlagos #47',
  quote: 'Tudo começou no kartódromo de Interlagos, aprendendo a ler a pista na chuva.',
  color: '#facc15',
  secondaryColor: '#16a34a',
  suitColor: '#16a34a',
  helmetColor: '#facc15',
  helmetStripes: true,
  carNumber: '47',
  glowColor: '#facc15',
  carModelType: 'kart',
  category: 'formula',
  storyTier: 'kart',
  eraChassisVariant: 'kart',
  manufacturerId: 'senna_heritage',
  stats: {
    topSpeed: 145,
    acceleration: 88,
    handling: 100,
    weight: 42,
  },
  unlocked: true,
};

export const STORY_ERA_CARS: CharacterDef[] = [
  SENNA_KART_DEF,
  {
    id: 'senna_kart_mundial',
    name: 'Ayrton Senna (Kart Mundial)',
    teamName: 'DAP / Kart 100cc Internacional #12',
    quote: 'Nos mundiais da Itália e Portugal, aprendemos a competir no mais alto nível técnico.',
    color: '#16a34a',
    secondaryColor: '#facc15',
    suitColor: '#0284c7',
    helmetColor: '#facc15',
    helmetStripes: true,
    carNumber: '12',
    glowColor: '#22c55e',
    carModelType: 'kart',
    category: 'formula',
    storyTier: 'kart',
    eraChassisVariant: 'kart',
    manufacturerId: 'senna_heritage',
    stats: {
      topSpeed: 154,
      acceleration: 91,
      handling: 100,
      weight: 42,
    },
    unlocked: true,
  },
  {
    id: 'senna_ff1600',
    name: 'Ayrton Senna (Fórmula Ford)',
    teamName: 'Van Diemen RF81/82 #1',
    quote: 'Na Fórmula Ford inglesa, cada erro na freada custa o campeonato inteiro.',
    color: '#facc15',
    secondaryColor: '#1d4ed8',
    suitColor: '#1d4ed8',
    helmetColor: '#facc15',
    helmetStripes: true,
    carNumber: '1',
    glowColor: '#facc15',
    carModelType: 'toleman',
    category: 'formula',
    storyTier: 'f4',
    eraChassisVariant: 'ff1600',
    manufacturerId: 'senna_heritage',
    stats: {
      topSpeed: 235,
      acceleration: 82,
      handling: 94,
      weight: 56,
    },
    unlocked: true,
  },
  {
    id: 'senna_f3',
    name: 'Ayrton Senna (Fórmula 3)',
    teamName: 'West Surrey Ralt RT3 Toyota #1',
    quote: 'Doze vitórias na F3 Britânica provaram que estávamos prontos para a Fórmula 1.',
    color: '#f8fafc',
    secondaryColor: '#dc2626',
    suitColor: '#dc2626',
    helmetColor: '#facc15',
    helmetStripes: true,
    carNumber: '1',
    glowColor: '#ef4444',
    carModelType: 'toleman',
    category: 'formula',
    storyTier: 'f3',
    eraChassisVariant: 'f3',
    manufacturerId: 'senna_heritage',
    stats: {
      topSpeed: 265,
      acceleration: 87,
      handling: 97,
      weight: 60,
    },
    unlocked: true,
  },
  {
    id: 'senna_toleman',
    name: 'Ayrton Senna (Mônaco 84)',
    teamName: 'Toleman TG184 #19 (1984)',
    quote: 'Na chuva de Mônaco, o impossível virou história.',
    color: '#f8fafc',
    secondaryColor: '#1d4ed8',
    suitColor: '#e2e8f0',
    helmetColor: '#facc15',
    helmetStripes: true,
    carNumber: '19',
    glowColor: '#60a5fa',
    carModelType: 'toleman',
    category: 'formula',
    storyTier: 'f1',
    eraChassisVariant: 'toleman',
    manufacturerId: 'senna_heritage',
    stats: {
      topSpeed: 308,
      acceleration: 92,
      handling: 100,
      weight: 65,
    },
    unlocked: true,
  },
  {
    id: 'senna_lotus',
    name: 'Ayrton Senna (Lotus)',
    teamName: 'Lotus 97T Preto & Ouro #12 (1985–87)',
    quote: 'A chuva nivela os carros e revela o verdadeiro piloto.',
    color: '#0b0f17',
    secondaryColor: '#eab308',
    suitColor: '#111827',
    helmetColor: '#facc15',
    helmetStripes: true,
    carNumber: '12',
    glowColor: '#eab308',
    carModelType: 'lotus',
    category: 'formula',
    storyTier: 'f1',
    eraChassisVariant: 'lotus',
    manufacturerId: 'senna_heritage',
    stats: {
      topSpeed: 318,
      acceleration: 94,
      handling: 92,
      weight: 68,
    },
    unlocked: true,
  },
  {
    id: 'senna_mp4',
    name: 'Ayrton Senna (MP4/4 1988)',
    teamName: 'McLaren MP4/4 Honda Turbo #12 (1988)',
    quote: 'Se você não vai mais para um espaço que existe, você não é mais um piloto de corridas.',
    color: '#dc2626',
    secondaryColor: '#f8fafc',
    suitColor: '#dc2626',
    helmetColor: '#facc15',
    helmetStripes: true,
    carNumber: '12',
    glowColor: '#facc15',
    carModelType: 'mp4',
    category: 'formula',
    storyTier: 'f1',
    eraChassisVariant: 'mp4_4',
    manufacturerId: 'senna_heritage',
    stats: {
      topSpeed: 325,
      acceleration: 96,
      handling: 95,
      weight: 70,
    },
    unlocked: true,
  },
  {
    id: 'senna_mp4_5',
    name: 'Ayrton Senna (MP4/5 1989)',
    teamName: 'McLaren MP4/5 Honda V10 #1 (1989)',
    quote: 'Com o novo V10 aspirado, cada curva em Suzuka é uma batalha de coragem.',
    color: '#dc2626',
    secondaryColor: '#f8fafc',
    suitColor: '#dc2626',
    helmetColor: '#facc15',
    helmetStripes: true,
    carNumber: '1',
    glowColor: '#ef4444',
    carModelType: 'mp4',
    category: 'formula',
    storyTier: 'f1',
    eraChassisVariant: 'mp4_5',
    manufacturerId: 'senna_heritage',
    stats: {
      topSpeed: 326,
      acceleration: 95,
      handling: 96,
      weight: 70,
    },
    unlocked: true,
  },
  {
    id: 'senna_mp4_5b',
    name: 'Ayrton Senna (MP4/5B 1990)',
    teamName: 'McLaren MP4/5B Honda V10 #27 (1990)',
    quote: 'O número 27 estampado no bico simbolizou a reconquista pura na pista.',
    color: '#dc2626',
    secondaryColor: '#f8fafc',
    suitColor: '#dc2626',
    helmetColor: '#facc15',
    helmetStripes: true,
    carNumber: '27',
    glowColor: '#facc15',
    carModelType: 'mp4',
    category: 'formula',
    storyTier: 'f1',
    eraChassisVariant: 'mp4_5',
    manufacturerId: 'senna_heritage',
    stats: {
      topSpeed: 329,
      acceleration: 96,
      handling: 95,
      weight: 70,
    },
    unlocked: true,
  },
  {
    id: 'senna_mp4_6',
    name: 'Ayrton Senna (MP4/6 1991)',
    teamName: 'McLaren MP4/6 Honda V12 #1 (1991)',
    quote: 'Guiar em Interlagos só com a sexta marcha foi a vitória da fé e do coração.',
    color: '#dc2626',
    secondaryColor: '#f8fafc',
    suitColor: '#dc2626',
    helmetColor: '#facc15',
    helmetStripes: true,
    carNumber: '1',
    glowColor: '#22c55e',
    carModelType: 'mp4',
    category: 'formula',
    storyTier: 'f1',
    eraChassisVariant: 'mp4_6',
    manufacturerId: 'senna_heritage',
    stats: {
      topSpeed: 330,
      acceleration: 95,
      handling: 96,
      weight: 70,
    },
    unlocked: true,
  },
  {
    id: 'senna_mp4_8',
    name: 'Ayrton Senna (MP4/8 1993)',
    teamName: 'McLaren MP4/8 Ford V8 #8 (1993)',
    quote: 'Na chuva de Donington, sensibilidade e coragem superam qualquer computador.',
    color: '#dc2626',
    secondaryColor: '#f8fafc',
    suitColor: '#dc2626',
    helmetColor: '#facc15',
    helmetStripes: true,
    carNumber: '8',
    glowColor: '#f87171',
    carModelType: 'mp4',
    category: 'formula',
    storyTier: 'f1',
    eraChassisVariant: 'mp4_8',
    manufacturerId: 'senna_heritage',
    stats: {
      topSpeed: 324,
      acceleration: 94,
      handling: 98,
      weight: 69,
    },
    unlocked: true,
  },
  {
    id: 'senna_williams',
    name: 'Ayrton Senna (FW16 1994)',
    teamName: 'Williams FW16 Renault V10 #2 (1994)',
    quote: 'Buscando sempre o limite absoluto em cada curva de alta.',
    color: '#1d4ed8',
    secondaryColor: '#f8fafc',
    suitColor: '#1d4ed8',
    helmetColor: '#facc15',
    helmetStripes: true,
    carNumber: '2',
    glowColor: '#38bdf8',
    carModelType: 'williams',
    category: 'formula',
    storyTier: 'f1',
    eraChassisVariant: 'williams',
    manufacturerId: 'senna_heritage',
    stats: {
      topSpeed: 336,
      acceleration: 90,
      handling: 90,
      weight: 76,
    },
    unlocked: true,
  },
];

/**
 * Modern garage lineup exclusively for Quick Race, Championship and Official Garage.
 */
export const CHARACTERS: CharacterDef[] = [
  {
    id: 'nitro_f1_26',
    name: 'Apex F1-26 Hybrid',
    shortCode: 'APX',
    teamName: 'Apex Motorsport Works #7',
    quote: 'Telemetria híbrida e efeito solo de última geração.',
    color: '#0284c7',
    secondaryColor: '#0f172a',
    suitColor: '#0284c7',
    helmetColor: '#38bdf8',
    helmetStripes: false,
    liveryPattern: 'arrow',
    sponsorText: 'APEX',
    carNumber: '7',
    glowColor: '#38bdf8',
    carModelType: 'modern',
    category: 'formula',
    manufacturerId: 'apex_motorsport',
    stats: {
      topSpeed: 338,
      acceleration: 95,
      handling: 94,
      weight: 75,
    },
    unlocked: true,
  },
  {
    id: 'brasil_f1_26',
    name: 'Brasil GP F1-26',
    shortCode: 'BRA',
    teamName: 'Brasil GP Works #1',
    quote: 'Assoalho Venturi ajustado para curvas de alta e frenagens em Interlagos.',
    color: '#16a34a',
    secondaryColor: '#facc15',
    suitColor: '#16a34a',
    helmetColor: '#facc15',
    helmetStripes: false,
    liveryPattern: 'racing_stripes',
    sponsorText: 'BRASIL GP',
    carNumber: '1',
    glowColor: '#22c55e',
    carModelType: 'modern',
    category: 'formula',
    manufacturerId: 'brasil_gp_works',
    stats: {
      topSpeed: 336,
      acceleration: 94,
      handling: 96,
      weight: 74,
    },
    unlocked: true,
  },
  {
    id: 'rosso_f1_26',
    name: 'Scuderia Rosso SF-26',
    shortCode: 'ROS',
    teamName: 'Scuderia Rosso #16',
    quote: 'Motor V6 híbrido de alta rotação e aerodinâmica refinada de Monza.',
    color: '#dc2626',
    secondaryColor: '#facc15',
    suitColor: '#dc2626',
    helmetColor: '#f8fafc',
    helmetStripes: false,
    liveryPattern: 'split',
    sponsorText: 'ROSSO',
    carNumber: '16',
    glowColor: '#ef4444',
    carModelType: 'modern',
    category: 'formula',
    manufacturerId: 'scuderia_rosso',
    stats: {
      topSpeed: 340,
      acceleration: 96,
      handling: 92,
      weight: 75,
    },
    unlocked: true,
  },
  {
    id: 'silver_f1_26',
    name: 'Silver Arrow W-26',
    shortCode: 'SIL',
    teamName: 'Silver Arrows GP #63',
    quote: 'Estabilidade impecável nas frenagens e equilíbrio em curvas médias.',
    color: '#0f172a',
    secondaryColor: '#14b8a6',
    suitColor: '#0f172a',
    helmetColor: '#2dd4bf',
    helmetStripes: false,
    liveryPattern: 'arrow',
    sponsorText: 'SILVER',
    carNumber: '63',
    glowColor: '#14b8a6',
    carModelType: 'modern',
    category: 'formula',
    manufacturerId: 'silver_arrows',
    stats: {
      topSpeed: 337,
      acceleration: 94,
      handling: 95,
      weight: 74,
    },
    unlocked: true,
  },
  {
    id: 'papaya_f1_26',
    name: 'Papaya Aero MCL-26',
    shortCode: 'PAP',
    teamName: 'Papaya Works F1 #4',
    quote: 'Aderência lateral agressiva e resposta direta no volante.',
    color: '#f97316',
    secondaryColor: '#0f172a',
    suitColor: '#f97316',
    helmetColor: '#facc15',
    helmetStripes: false,
    liveryPattern: 'split',
    sponsorText: 'PAPAYA',
    carNumber: '4',
    glowColor: '#f97316',
    carModelType: 'modern',
    category: 'formula',
    manufacturerId: 'papaya_works',
    stats: {
      topSpeed: 336,
      acceleration: 95,
      handling: 95,
      weight: 74,
    },
    unlocked: true,
  },
  {
    id: 'cobalt_f1_26',
    name: 'Cobalt Bull RB-26',
    shortCode: 'COB',
    teamName: 'Cobalt Bull Racing #33',
    quote: 'Eficiência máxima do difusor traseiro e ataque agressivo nas curvas rápidas.',
    color: '#1e3a8a',
    secondaryColor: '#ef4444',
    suitColor: '#1e3a8a',
    helmetColor: '#facc15',
    helmetStripes: false,
    liveryPattern: 'arrow',
    sponsorText: 'COBALT',
    carNumber: '33',
    glowColor: '#3b82f6',
    carModelType: 'modern',
    category: 'formula',
    manufacturerId: 'cobalt_bull',
    stats: {
      topSpeed: 339,
      acceleration: 95,
      handling: 95,
      weight: 74,
    },
    unlocked: true,
  },
  {
    id: 'emerald_f1_26',
    name: 'Emerald AMR-26',
    shortCode: 'EME',
    teamName: 'Emerald Works GP #18',
    quote: 'Tração progressiva em saídas de curva lenta e ótima estabilidade em piso misto.',
    color: '#065f46',
    secondaryColor: '#84cc16',
    suitColor: '#065f46',
    helmetColor: '#84cc16',
    helmetStripes: false,
    liveryPattern: 'racing_stripes',
    sponsorText: 'EMERALD',
    carNumber: '18',
    glowColor: '#10b981',
    carModelType: 'modern',
    category: 'formula',
    manufacturerId: 'emerald_works',
    stats: {
      topSpeed: 336,
      acceleration: 93,
      handling: 95,
      weight: 75,
    },
    unlocked: true,
  },
  {
    id: 'alpine_f1_26',
    name: 'Azur Alpine A-26',
    shortCode: 'AZU',
    teamName: 'Azur Motorsport F1 #10',
    quote: 'Conjunto leve com mudanças rápidas de direção em chicanes.',
    color: '#2563eb',
    secondaryColor: '#ec4899',
    suitColor: '#1d4ed8',
    helmetColor: '#f472b6',
    helmetStripes: false,
    liveryPattern: 'split',
    sponsorText: 'AZUR',
    carNumber: '10',
    glowColor: '#60a5fa',
    carModelType: 'modern',
    category: 'formula',
    manufacturerId: 'azur_alpine',
    stats: {
      topSpeed: 335,
      acceleration: 94,
      handling: 93,
      weight: 74,
    },
    unlocked: true,
  },
  {
    id: 'nordic_f1_26',
    name: 'Grove Heritage FW-26',
    shortCode: 'GRO',
    teamName: 'Grove Heritage GP #23',
    quote: 'Baixo arrasto aerodinâmico para velocidade de ponta nos setores longos.',
    color: '#1d4ed8',
    secondaryColor: '#38bdf8',
    suitColor: '#1d4ed8',
    helmetColor: '#38bdf8',
    helmetStripes: false,
    liveryPattern: 'classic',
    sponsorText: 'GROVE',
    carNumber: '23',
    glowColor: '#38bdf8',
    carModelType: 'modern',
    category: 'formula',
    manufacturerId: 'grove_heritage',
    stats: {
      topSpeed: 338,
      acceleration: 93,
      handling: 94,
      weight: 74,
    },
    unlocked: true,
  },
  {
    id: 'valkyrie_f1_26',
    name: 'Valkyrie Carbon VF-26',
    shortCode: 'VAL',
    teamName: 'Valkyrie Haas GP #20',
    quote: 'Aceleração vigorosa em retomadas e freada tardia na entrada das curvas.',
    color: '#f8fafc',
    secondaryColor: '#dc2626',
    suitColor: '#1e293b',
    helmetColor: '#ef4444',
    helmetStripes: false,
    liveryPattern: 'racing_stripes',
    sponsorText: 'VALKYRIE',
    carNumber: '20',
    glowColor: '#f87171',
    carModelType: 'modern',
    category: 'formula',
    manufacturerId: 'valkyrie_gp',
    stats: {
      topSpeed: 336,
      acceleration: 94,
      handling: 92,
      weight: 75,
    },
    unlocked: true,
  },
  {
    id: 'obsidian_f1_26',
    name: 'Obsidian Neon C-26',
    shortCode: 'OBS',
    teamName: 'Obsidian Sauber GP #27',
    quote: 'Assoalho equilibrado para preservar pneus e manter ritmo constante.',
    color: '#111827',
    secondaryColor: '#22c55e',
    suitColor: '#111827',
    helmetColor: '#22c55e',
    helmetStripes: false,
    liveryPattern: 'arrow',
    sponsorText: 'OBSIDIAN',
    carNumber: '27',
    glowColor: '#22c55e',
    carModelType: 'modern',
    category: 'formula',
    manufacturerId: 'obsidian_sauber',
    stats: {
      topSpeed: 335,
      acceleration: 93,
      handling: 94,
      weight: 74,
    },
    unlocked: true,
  },
  {
    id: 'veloce_gt3',
    name: 'Veloce 296 GT3 EVO',
    teamName: 'Veloce Scuderia Corse #51',
    quote: 'Equilíbrio mecânico cirúrgico em curvas de alta e frenagens fortes.',
    color: '#dc2626',
    secondaryColor: '#facc15',
    suitColor: '#b91c1c',
    helmetColor: '#f8fafc',
    helmetStripes: false,
    carNumber: '51',
    glowColor: '#ef4444',
    carModelType: 'gt3',
    category: 'gt3',
    manufacturerId: 'veloce_scuderia',
    stats: {
      topSpeed: 294,
      acceleration: 88,
      handling: 90,
      weight: 86,
    },
    unlocked: true,
  },
  {
    id: 'solstice_gt4',
    name: 'Solstice V8 GT4',
    teamName: 'Solstice Clubsport #22',
    quote: 'Tração progressiva e tocada clássica de turismo esportivo.',
    color: '#d97706',
    secondaryColor: '#1e293b',
    suitColor: '#1e293b',
    helmetColor: '#f59e0b',
    helmetStripes: false,
    carNumber: '22',
    glowColor: '#f59e0b',
    carModelType: 'gt4',
    category: 'gt4',
    manufacturerId: 'solstice_gt',
    stats: {
      topSpeed: 268,
      acceleration: 82,
      handling: 88,
      weight: 88,
    },
    unlocked: true,
  },
  {
    id: 'boreal_lmp',
    name: 'Boreal R90 Hypercar',
    teamName: 'Boreal Prototypes Le Mans #8',
    quote: 'Protótipo fechado de altíssimo downforce para voltas perfeitas.',
    color: '#0f172a',
    secondaryColor: '#22c55e',
    suitColor: '#0f172a',
    helmetColor: '#22c55e',
    helmetStripes: false,
    carNumber: '8',
    glowColor: '#22c55e',
    carModelType: 'prototype',
    category: 'prototype',
    manufacturerId: 'boreal_prototypes',
    stats: {
      topSpeed: 334,
      acceleration: 94,
      handling: 95,
      weight: 79,
    },
    unlocked: true,
  },
  {
    id: 'apex_endurance',
    name: 'Apex V-Hybrid LMH',
    teamName: 'Apex Endurance Factory #10',
    quote: 'Resistência, torque híbrido e estabilidade implacável em stints longos.',
    color: '#1e3a8a',
    secondaryColor: '#38bdf8',
    suitColor: '#1e3a8a',
    helmetColor: '#f8fafc',
    helmetStripes: false,
    carNumber: '10',
    glowColor: '#38bdf8',
    carModelType: 'endurance',
    category: 'endurance',
    manufacturerId: 'apex_motorsport',
    stats: {
      topSpeed: 326,
      acceleration: 91,
      handling: 93,
      weight: 82,
    },
    unlocked: true,
  },
  {
    id: 'aurelia_super',
    name: 'Aurelia V12 Corsa',
    teamName: 'Aurelia Atelier Monaco #99',
    quote: 'V12 atmosférico com aerodinâmica ativa e aceleração brutal.',
    color: '#be123c',
    secondaryColor: '#fef08a',
    suitColor: '#881337',
    helmetColor: '#f8fafc',
    helmetStripes: false,
    carNumber: '99',
    glowColor: '#fb7185',
    carModelType: 'supercar',
    category: 'supercar',
    manufacturerId: 'aurelia_corsa',
    stats: {
      topSpeed: 344,
      acceleration: 92,
      handling: 84,
      weight: 90,
    },
    unlocked: true,
  },
  {
    id: 'kurogane_touring',
    name: 'Kurogane GT-R Spec',
    teamName: 'Kurogane Touring Works #23',
    quote: 'Precisão japonesa e controle total lado a lado no pelotão.',
    color: '#4c1d95',
    secondaryColor: '#e2e8f0',
    suitColor: '#3b0764',
    helmetColor: '#e2e8f0',
    helmetStripes: false,
    carNumber: '23',
    glowColor: '#a855f7',
    carModelType: 'touring',
    category: 'touring',
    manufacturerId: 'kurogane_works',
    stats: {
      topSpeed: 262,
      acceleration: 84,
      handling: 91,
      weight: 92,
    },
    unlocked: true,
  },
];

export function getDriverShortCode(name: string, explicitShortCode?: string): string {
  if (explicitShortCode && explicitShortCode.trim().length > 0) {
    return explicitShortCode.trim().slice(0, 3).toUpperCase();
  }
  const clean = name
    .replace(/\s*\(Você\)\s*/gi, '')
    .replace(/#\d+/g, '')
    .trim();
  if (!clean) return 'PIL';
  const parts = clean.split(/\s+/).filter(Boolean);
  const surname = (parts[parts.length - 1] || clean)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase();
  if (surname.length >= 3) return surname.slice(0, 3);
  const full = clean
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase();
  return (full || 'PIL').slice(0, 3).padEnd(3, 'X');
}

export const QUICK_RACE_PILOTS: QuickRacePilotPreset[] = [
  {
    id: 'pilot_gabriel',
    name: 'Gabriel Bortoleto',
    shortCode: 'BOR',
    carNumber: '1',
    helmetColor: '#facc15',
    helmetSecondaryColor: '#16a34a',
    helmetPattern: 'stripes',
    tagline: 'Estrela brasileira da nova geração F1',
  },
  {
    id: 'pilot_max',
    name: 'Max Verstappen',
    shortCode: 'VER',
    carNumber: '33',
    helmetColor: '#f8fafc',
    helmetSecondaryColor: '#1e3a8a',
    helmetPattern: 'chevron',
    tagline: 'Ritmo agressivo e freadas tardias no limite',
  },
  {
    id: 'pilot_leclerc',
    name: 'Charles Leclerc',
    shortCode: 'LEC',
    carNumber: '16',
    helmetColor: '#dc2626',
    helmetSecondaryColor: '#f8fafc',
    helmetPattern: 'split',
    tagline: 'Especialista em voltas rápidas de classificação',
  },
  {
    id: 'pilot_norris',
    name: 'Lando Norris',
    shortCode: 'NOR',
    carNumber: '4',
    helmetColor: '#84cc16',
    helmetSecondaryColor: '#0f172a',
    helmetPattern: 'chevron',
    tagline: 'Precisão em curvas de média e alta velocidade',
  },
  {
    id: 'pilot_russell',
    name: 'George Russell',
    shortCode: 'RUS',
    carNumber: '63',
    helmetColor: '#38bdf8',
    helmetSecondaryColor: '#0f172a',
    helmetPattern: 'stripes',
    tagline: 'Constância cirúrgica e gestão de pneus',
  },
  {
    id: 'pilot_gasly',
    name: 'Pierre Gasly',
    shortCode: 'GAS',
    carNumber: '10',
    helmetColor: '#2563eb',
    helmetSecondaryColor: '#ec4899',
    helmetPattern: 'split',
    tagline: 'Ultrapassagens limpas em freadas fortes',
  },
  {
    id: 'pilot_albon',
    name: 'Alex Albon',
    shortCode: 'ALB',
    carNumber: '23',
    helmetColor: '#0284c7',
    helmetSecondaryColor: '#facc15',
    helmetPattern: 'chevron',
    tagline: 'Defesa inteligente e ritmo constante',
  },
  {
    id: 'pilot_hulkenberg',
    name: 'Nico Hülkenberg',
    shortCode: 'HUL',
    carNumber: '27',
    helmetColor: '#22c55e',
    helmetSecondaryColor: '#111827',
    helmetPattern: 'solid',
    tagline: 'Experiência e consistência em todo stint',
  },
  {
    id: 'pilot_bearman',
    name: 'Oliver Bearman',
    shortCode: 'BEA',
    carNumber: '20',
    helmetColor: '#ef4444',
    helmetSecondaryColor: '#f8fafc',
    helmetPattern: 'stripes',
    tagline: 'Ataque ousado nas primeiras voltas',
  },
  {
    id: 'pilot_drugovich',
    name: 'Felipe Drugovich',
    shortCode: 'DRU',
    carNumber: '18',
    helmetColor: '#84cc16',
    helmetSecondaryColor: '#065f46',
    helmetPattern: 'stripes',
    tagline: 'Campeão da F2 com tocada suave e ritmo consistente',
  },
  {
    id: 'pilot_alex_rivera',
    name: 'Alex Rivera',
    shortCode: 'RIV',
    carNumber: '7',
    helmetColor: '#38bdf8',
    helmetSecondaryColor: '#f8fafc',
    helmetPattern: 'chevron',
    tagline: 'Piloto oficial Apex Motorsport Works',
  },
];

const MODERN_TEAM_DEFAULT_PILOTS: Record<string, string> = {
  nitro_f1_26: 'pilot_alex_rivera',
  brasil_f1_26: 'pilot_gabriel',
  rosso_f1_26: 'pilot_leclerc',
  silver_f1_26: 'pilot_russell',
  papaya_f1_26: 'pilot_norris',
  cobalt_f1_26: 'pilot_max',
  emerald_f1_26: 'pilot_drugovich',
  alpine_f1_26: 'pilot_gasly',
  nordic_f1_26: 'pilot_albon',
  valkyrie_f1_26: 'pilot_bearman',
  obsidian_f1_26: 'pilot_hulkenberg',
};

export function buildModernF1TeamRivals(
  excludeCarId: string,
  excludePilotName?: string
): CharacterDef[] {
  const normalizedPlayer = (excludePilotName || '').trim().toLowerCase();
  const usedNames = new Set<string>(normalizedPlayer ? [normalizedPlayer] : []);
  const fallbackPool = QUICK_RACE_PILOTS.filter((p) => !usedNames.has(p.name.toLowerCase()));
  let fallbackIdx = 0;

  return CHARACTERS.filter((c) => c.carModelType === 'modern' && c.id !== excludeCarId).map((car) => {
    const preferredId = MODERN_TEAM_DEFAULT_PILOTS[car.id];
    let pilot = QUICK_RACE_PILOTS.find((p) => p.id === preferredId);
    if (!pilot || usedNames.has(pilot.name.toLowerCase())) {
      pilot = undefined;
      while (fallbackIdx < fallbackPool.length) {
        const candidate = fallbackPool[fallbackIdx++];
        if (!usedNames.has(candidate.name.toLowerCase())) {
          pilot = candidate;
          break;
        }
      }
    }
    const driverName = pilot?.name || `${car.teamName.split(' #')[0]} Piloto`;
    usedNames.add(driverName.toLowerCase());
    return {
      ...car,
      id: `grid_team_${car.id}`,
      name: driverName,
      shortCode: pilot?.shortCode || car.shortCode || getDriverShortCode(driverName),
      helmetColor: pilot?.helmetColor || car.helmetColor,
      carNumber: pilot?.carNumber || car.carNumber,
    };
  });
}

const CHAMP_BACK_GRID_RIVAL_IDS = new Set([
  'rival_vinicius_natan',
  'rival_raianderson',
  'rival_felipe',
]);

function buildDeduplicatedModernRivalPool(
  playerCharId: string,
  playerPilotName?: string
): CharacterDef[] {
  const playerChar = resolveCharacterDef(playerCharId);
  const rawPool = [
    ...buildModernF1TeamRivals(playerChar.id, playerPilotName),
    ...AI_RIVALS.filter((r) => r.carModelType === 'modern'),
  ];
  const usedIds = new Set<string>([playerChar.id]);
  const usedNames = new Set<string>([
    playerChar.name.toLowerCase(),
    (playerPilotName || '').trim().toLowerCase(),
  ]);
  const uniquePool: CharacterDef[] = [];
  for (const r of rawPool) {
    const normName = r.name.toLowerCase();
    if (usedIds.has(r.id) || (normName && usedNames.has(normName))) continue;
    usedIds.add(r.id);
    usedNames.add(normName);
    uniquePool.push(r);
  }
  return uniquePool;
}

export function drawChampionshipRivalIds(
  playerCharId: string,
  playerPilotName: string,
  neededRivals = 19
): string[] {
  const uniquePool = buildDeduplicatedModernRivalPool(playerCharId, playerPilotName);
  const frontRivals = uniquePool.filter((r) => !CHAMP_BACK_GRID_RIVAL_IDS.has(r.id));
  const backRivals = uniquePool.filter((r) => CHAMP_BACK_GRID_RIVAL_IDS.has(r.id));

  for (let idx = frontRivals.length - 1; idx > 0; idx--) {
    const swapIdx = Math.floor(Math.random() * (idx + 1));
    const tmp = frontRivals[idx];
    frontRivals[idx] = frontRivals[swapIdx];
    frontRivals[swapIdx] = tmp;
  }

  const orderedPool =
    backRivals.length > 0
      ? [
          ...frontRivals.slice(0, Math.max(0, neededRivals - backRivals.length)),
          ...backRivals,
        ].slice(0, neededRivals)
      : frontRivals.slice(0, neededRivals);

  return orderedPool.map((r) => r.id);
}

export function resolveChampionshipRivals(
  rivalIds: string[],
  playerCharId: string,
  playerPilotName?: string
): CharacterDef[] {
  const pool = buildDeduplicatedModernRivalPool(playerCharId, playerPilotName);
  const byId = new Map(pool.map((r) => [r.id, r]));
  const resolved: CharacterDef[] = [];
  const usedIds = new Set<string>();
  for (const id of rivalIds) {
    const found = byId.get(id);
    if (found && !usedIds.has(found.id)) {
      usedIds.add(found.id);
      resolved.push(found);
    }
  }
  return resolved;
}

export const AI_RIVALS: CharacterDef[] = [
  {
    id: 'rival_hamilton',
    name: 'Lewis Hamilton',
    shortCode: 'HAM',
    teamName: 'Silver Arrow #44',
    quote: 'Consistência e ultrapassagens por fora.',
    color: '#1e293b',
    secondaryColor: '#14b8a6',
    suitColor: '#1e293b',
    helmetColor: '#a855f7',
    liveryPattern: 'arrow',
    sponsorText: 'SILVER',
    carNumber: '44',
    glowColor: '#2dd4bf',
    carModelType: 'modern',
    stats: { topSpeed: 331, acceleration: 93, handling: 94, weight: 72 },
    unlocked: true,
  },
  {
    id: 'rival_raikkonen',
    name: 'Kimi Räikkönen',
    shortCode: 'RAI',
    teamName: 'Iceman Racing #77',
    quote: 'Foco total e voltas rápidas no fim do stint.',
    color: '#0f172a',
    secondaryColor: '#38bdf8',
    suitColor: '#0f172a',
    helmetColor: '#ffffff',
    liveryPattern: 'split',
    sponsorText: 'ICEMAN',
    carNumber: '77',
    glowColor: '#38bdf8',
    carModelType: 'modern',
    stats: { topSpeed: 327, acceleration: 90, handling: 91, weight: 73 },
    unlocked: true,
  },
  {
    id: 'rival_alonso',
    name: 'Fernando Alonso',
    shortCode: 'ALO',
    teamName: 'Blue-Gold GP #14',
    quote: 'Defesa inteligente e leitura estratégica de corrida.',
    color: '#0284c7',
    secondaryColor: '#facc15',
    suitColor: '#0284c7',
    helmetColor: '#38bdf8',
    liveryPattern: 'racing_stripes',
    sponsorText: 'ASTURIAS',
    carNumber: '14',
    glowColor: '#facc15',
    carModelType: 'modern',
    stats: { topSpeed: 324, acceleration: 91, handling: 94, weight: 73 },
    unlocked: true,
  },
  {
    id: 'rival_barrichello',
    name: 'Rubens Barrichello',
    shortCode: 'BAR',
    teamName: 'Brasil F1 #9',
    quote: 'Freadas tardias e tocada suave na chuva.',
    color: '#dc2626',
    secondaryColor: '#f8fafc',
    suitColor: '#dc2626',
    helmetColor: '#f8fafc',
    liveryPattern: 'classic',
    sponsorText: 'BRASIL',
    carNumber: '9',
    glowColor: '#ef4444',
    carModelType: 'modern',
    stats: { topSpeed: 324, acceleration: 90, handling: 91, weight: 73 },
    unlocked: true,
  },
  {
    id: 'rival_massa',
    name: 'Felipe Massa',
    shortCode: 'MAS',
    teamName: 'Interlagos Spec #19',
    quote: 'Arrancada explosiva na largada.',
    color: '#b91c1c',
    secondaryColor: '#22c55e',
    suitColor: '#b91c1c',
    helmetColor: '#facc15',
    liveryPattern: 'arrow',
    sponsorText: 'PAULISTA',
    carNumber: '19',
    glowColor: '#22c55e',
    carModelType: 'modern',
    stats: { topSpeed: 325, acceleration: 93, handling: 89, weight: 73 },
    unlocked: true,
  },
  {
    id: 'rival_prost',
    name: 'Alain Prost',
    shortCode: 'PRO',
    teamName: 'MP4 Rival #11',
    quote: 'Precisão cirúrgica volta após volta.',
    color: '#ef4444',
    secondaryColor: '#f1f5f9',
    helmetColor: '#ffffff',
    carNumber: '11',
    glowColor: '#ef4444',
    carModelType: 'mp4',
    stats: { topSpeed: 322, acceleration: 92, handling: 94, weight: 72 },
    unlocked: true,
  },
  {
    id: 'rival_mansell',
    name: 'Nigel Mansell',
    shortCode: 'MAN',
    teamName: 'Williams Red 5 #5',
    quote: 'Ataque total até a última curva.',
    color: '#1e40af',
    secondaryColor: '#facc15',
    helmetColor: '#dc2626',
    carNumber: '5',
    glowColor: '#facc15',
    carModelType: 'williams',
    stats: { topSpeed: 328, acceleration: 90, handling: 88, weight: 78 },
    unlocked: true,
  },
  {
    id: 'rival_piquet',
    name: 'Nelson Piquet',
    shortCode: 'PIQ',
    teamName: 'Brabham / Lotus #6',
    quote: 'Inteligência de corrida e velocidade pura.',
    color: '#ca8a04',
    secondaryColor: '#0f172a',
    helmetColor: '#f8fafc',
    carNumber: '6',
    glowColor: '#eab308',
    carModelType: 'lotus',
    stats: { topSpeed: 320, acceleration: 89, handling: 91, weight: 74 },
    unlocked: true,
  },
  {
    id: 'rival_berger',
    name: 'Gerhard Berger',
    shortCode: 'BER',
    teamName: 'Scuderia #28',
    quote: 'Aceleração máxima nas retas.',
    color: '#b91c1c',
    secondaryColor: '#111827',
    helmetColor: '#2563eb',
    carNumber: '28',
    glowColor: '#dc2626',
    carModelType: 'mp4',
    stats: { topSpeed: 326, acceleration: 91, handling: 86, weight: 75 },
    unlocked: true,
  },
  {
    id: 'rival_hill',
    name: 'Damon Hill',
    shortCode: 'HIL',
    teamName: 'Blue Racing #0',
    quote: 'Consistência impecável na pista.',
    color: '#0284c7',
    secondaryColor: '#ffffff',
    helmetColor: '#0f172a',
    carNumber: '0',
    glowColor: '#38bdf8',
    carModelType: 'williams',
    stats: { topSpeed: 316, acceleration: 88, handling: 92, weight: 73 },
    unlocked: true,
  },
  {
    id: 'rival_patrese',
    name: 'Riccardo Patrese',
    shortCode: 'PAT',
    teamName: 'Team Italia #24',
    quote: 'Experiência em cada freada.',
    color: '#0f766e',
    secondaryColor: '#e2e8f0',
    helmetColor: '#38bdf8',
    carNumber: '24',
    glowColor: '#14b8a6',
    carModelType: 'toleman',
    stats: { topSpeed: 314, acceleration: 87, handling: 89, weight: 74 },
    unlocked: true,
  },
  {
    id: 'rival_alesi',
    name: 'Jean Alesi',
    shortCode: 'ALE',
    teamName: 'Rossa #27',
    quote: 'Guiada agressiva de ponta a ponta.',
    color: '#991b1b',
    secondaryColor: '#facc15',
    helmetColor: '#e2e8f0',
    carNumber: '27',
    glowColor: '#f87171',
    carModelType: 'williams',
    stats: { topSpeed: 318, acceleration: 90, handling: 87, weight: 72 },
    unlocked: true,
  },
  {
    id: 'rival_lauda',
    name: 'Niki Lauda',
    shortCode: 'LAU',
    teamName: 'MP4/2 #8 (1984)',
    quote: 'Regularidade e frieza de campeão mundial.',
    color: '#dc2626',
    secondaryColor: '#f8fafc',
    helmetColor: '#ef4444',
    carNumber: '8',
    glowColor: '#f87171',
    carModelType: 'toleman',
    stats: { topSpeed: 316, acceleration: 90, handling: 92, weight: 71 },
    unlocked: true,
  },
  {
    id: 'rival_schumacher',
    name: 'Michael Schumacher',
    shortCode: 'SCH',
    teamName: 'Benetton B194 #5 (1994)',
    quote: 'Ritmo implacável em cada setor da pista.',
    color: '#0284c7',
    secondaryColor: '#22c55e',
    helmetColor: '#facc15',
    carNumber: '5',
    glowColor: '#38bdf8',
    carModelType: 'williams',
    stats: { topSpeed: 332, acceleration: 92, handling: 93, weight: 73 },
    unlocked: true,
  },
  {
    id: 'rival_hakkinen',
    name: 'Mika Häkkinen',
    shortCode: 'HAK',
    teamName: 'Silver Arrow #8',
    quote: 'Velocidade pura nas curvas rápidas.',
    color: '#94a3b8',
    secondaryColor: '#0f172a',
    helmetColor: '#2563eb',
    carNumber: '1',
    glowColor: '#e2e8f0',
    carModelType: 'mp4',
    stats: { topSpeed: 329, acceleration: 93, handling: 92, weight: 72 },
    unlocked: true,
  },
  {
    id: 'rival_fittipaldi',
    name: 'Emerson Fittipaldi',
    shortCode: 'FIT',
    teamName: 'Lotus Black #7',
    quote: 'Frieza de bicampeão mundial em qualquer disputa.',
    color: '#111827',
    secondaryColor: '#eab308',
    helmetColor: '#f97316',
    carNumber: '7',
    glowColor: '#facc15',
    carModelType: 'lotus',
    stats: { topSpeed: 320, acceleration: 89, handling: 93, weight: 71 },
    unlocked: true,
  },
  {
    id: 'rival_villeneuve',
    name: 'Gilles Villeneuve',
    shortCode: 'VIL',
    teamName: 'Maranello Classic #17',
    quote: 'Coragem absoluta lado a lado em cada curva.',
    color: '#dc2626',
    secondaryColor: '#1e293b',
    helmetColor: '#ef4444',
    carNumber: '17',
    glowColor: '#f87171',
    carModelType: 'toleman',
    stats: { topSpeed: 323, acceleration: 91, handling: 88, weight: 72 },
    unlocked: true,
  },
  {
    id: 'rival_keke',
    name: 'Keke Rosberg',
    shortCode: 'ROS',
    teamName: 'Nordic Williams #3',
    quote: 'Ataque no limite em circuitos de rua.',
    color: '#f8fafc',
    secondaryColor: '#1d4ed8',
    helmetColor: '#facc15',
    carNumber: '3',
    glowColor: '#38bdf8',
    carModelType: 'williams',
    stats: { topSpeed: 319, acceleration: 88, handling: 89, weight: 73 },
    unlocked: true,
  },
  {
    id: 'rival_brundle',
    name: 'Martin Brundle',
    shortCode: 'BRU',
    teamName: 'Britannia Midfield #20',
    quote: 'Batalhas intensas no pelotão intermediário.',
    color: '#065f46',
    secondaryColor: '#f8fafc',
    helmetColor: '#ffffff',
    carNumber: '20',
    glowColor: '#10b981',
    carModelType: 'toleman',
    stats: { topSpeed: 312, acceleration: 86, handling: 88, weight: 74 },
    unlocked: true,
  },
  {
    id: 'rival_moreno',
    name: 'Roberto Moreno',
    shortCode: 'MOR',
    teamName: 'Verde Ouro GP #31',
    quote: 'Determinação máxima do início ao fim.',
    color: '#15803d',
    secondaryColor: '#facc15',
    helmetColor: '#facc15',
    carNumber: '31',
    glowColor: '#22c55e',
    carModelType: 'lotus',
    stats: { topSpeed: 310, acceleration: 85, handling: 87, weight: 74 },
    unlocked: true,
  },
  {
    id: 'rival_vinicius_natan',
    name: 'Vinícius Mota',
    shortCode: 'MOT',
    teamName: 'Veloce Norte GP #18',
    quote: 'Consistência e ritmo equilibrado ao longo da prova.',
    color: '#dc2626',
    secondaryColor: '#facc15',
    suitColor: '#b91c1c',
    helmetColor: '#facc15',
    liveryPattern: 'racing_stripes',
    sponsorText: 'VELOCE',
    carNumber: '18',
    glowColor: '#ef4444',
    carModelType: 'modern',
    stats: { topSpeed: 322, acceleration: 90, handling: 90, weight: 73 },
    unlocked: true,
  },
  {
    id: 'rival_raianderson',
    name: 'Rai Landim',
    shortCode: 'LAN',
    teamName: 'Atlântico F1 #25',
    quote: 'Freada precisa e traçado firme em cada curva.',
    color: '#0ea5e9',
    secondaryColor: '#f8fafc',
    suitColor: '#0284c7',
    helmetColor: '#38bdf8',
    liveryPattern: 'arrow',
    sponsorText: 'ATLÂNTICO',
    carNumber: '25',
    glowColor: '#38bdf8',
    carModelType: 'modern',
    stats: { topSpeed: 322, acceleration: 90, handling: 90, weight: 73 },
    unlocked: true,
  },
  {
    id: 'rival_felipe',
    name: 'Felipe Ribeiro',
    shortCode: 'RIB',
    teamName: 'Pampa Apex F1 #21',
    quote: 'Ataque limpo nas freadas para ganhar posições no pelotão.',
    color: '#16a34a',
    secondaryColor: '#0f172a',
    suitColor: '#15803d',
    helmetColor: '#22c55e',
    liveryPattern: 'split',
    sponsorText: 'PAMPA',
    carNumber: '21',
    glowColor: '#22c55e',
    carModelType: 'modern',
    stats: { topSpeed: 322, acceleration: 90, handling: 90, weight: 73 },
    unlocked: true,
  },
];

export const LEGENDARY_CHALLENGES: LegendaryChallenge[] = [
  {
    id: 'interlagos_91',
    title: 'Interlagos 1991: Só a 6ª Marcha',
    year: '1991',
    trackId: 'interlagos',
    carId: 'senna_mp4_6',
    rivalIds: [
      'rival_patrese',
      'rival_berger',
      'rival_prost',
      'rival_mansell',
      'rival_piquet',
      'rival_alesi',
      'rival_hill',
    ],
    description:
      'O câmbio falhou e você só tem a 6ª marcha! A retomada em baixas rotações é mais pesada, mas a torcida em São Paulo empurra Senna até a bandeirada.',
    objectiveText: 'Vença em Interlagos (1º lugar) com câmbio travado em 6ª marcha',
    difficulty: 'hard',
    laps: 3,
    startPosition: 4,
    targetPosition: 1,
    gearPenalty: true,
    trophyId: 'trophy_interlagos_91',
  },
  {
    id: 'donington_93',
    title: 'Donington 1993: A Volta dos Deuses',
    year: '1993',
    trackId: 'donington',
    carId: 'senna_mp4_8',
    rivalIds: [
      'rival_prost',
      'rival_hill',
      'rival_schumacher',
      'rival_berger',
      'rival_alesi',
      'rival_mansell',
      'rival_patrese',
    ],
    description:
      'Debaixo de chuva torrencial e largando da 5ª posição, ultrapasse os rivais por fora e por dentro na pista molhada.',
    objectiveText: 'Largando em P5 na chuva, termine em 1º lugar',
    difficulty: 'hard',
    laps: 3,
    startPosition: 5,
    targetPosition: 1,
    weatherOverride: 'rain',
    trophyId: 'trophy_donington_93',
  },
  {
    id: 'monaco_88',
    title: 'Rei de Mônaco: Nas Ruas do Principado',
    year: '1988',
    trackId: 'monaco',
    carId: 'senna_mp4',
    rivalIds: [
      'rival_prost',
      'rival_berger',
      'rival_mansell',
      'rival_piquet',
      'rival_patrese',
      'rival_alesi',
      'rival_hill',
    ],
    description:
      'Entre os muros apertados de Monte Carlo e o túnel do porto, não há margem para erros. Mostre por que Senna venceu 6 vezes aqui.',
    objectiveText: 'Vença o Grande Prêmio de Mônaco (1º lugar)',
    difficulty: 'medium',
    laps: 3,
    startPosition: 2,
    targetPosition: 1,
    trophyId: 'trophy_monaco_king',
  },
  {
    id: 'suzuka_duel',
    title: 'Suzuka: Duelo pelo Título Mundial',
    year: '1990',
    trackId: 'suzuka',
    carId: 'senna_mp4_5b',
    rivalIds: [
      'rival_prost',
      'rival_mansell',
      'rival_berger',
      'rival_piquet',
      'rival_patrese',
      'rival_alesi',
      'rival_hill',
    ],
    description:
      'Largada de arrepiar no Japão! Enfrente os rivais mais rápidos no nível difícil e garanta pelo menos o pódio em Suzuka.',
    objectiveText: 'Termine no pódio (Top 3) largando de P6 em Suzuka',
    difficulty: 'hard',
    laps: 3,
    startPosition: 6,
    targetPosition: 3,
    trophyId: 'trophy_suzuka_title',
  },
];

export const TROPHIES: TrophyDef[] = [
  {
    id: 'trophy_first_podium',
    name: 'Primeiro Pódio F1',
    description: 'Suba ao pódio (Top 3) em qualquer Grande Prêmio.',
    tier: 'bronze',
  },
  {
    id: 'trophy_interlagos_win',
    name: 'Herói de Interlagos',
    description: 'Vença uma corrida no circuito de Interlagos.',
    tier: 'silver',
  },
  {
    id: 'trophy_monaco_win',
    name: 'Mestre de Monte Carlo',
    description: 'Vença uma corrida pelas ruas de Mônaco.',
    tier: 'silver',
  },
  {
    id: 'trophy_world_champ',
    name: 'Campeão Mundial',
    description: 'Complete e vença o Campeonato Mundial F1 (3, 6 ou 16 etapas).',
    tier: 'gold',
  },
  {
    id: 'trophy_interlagos_91',
    name: 'Milagre de 1991 (Lendário)',
    description: 'Vença o desafio lendário de Interlagos 1991 em 6ª marcha.',
    tier: 'legendary',
  },
  {
    id: 'trophy_donington_93',
    name: 'Mestre da Chuva (Lendário)',
    description: 'Vença Donington 1993 na chuva largando de P5.',
    tier: 'legendary',
  },
  {
    id: 'trophy_monaco_king',
    name: 'Rei de Mônaco (Lendário)',
    description: 'Conquiste o desafio lendário de Monte Carlo.',
    tier: 'legendary',
  },
  {
    id: 'trophy_suzuka_title',
    name: 'Campeão em Suzuka (Lendário)',
    description: 'Garanta o pódio no desafio de Suzuka largando de P6.',
    tier: 'legendary',
  },
  {
    id: 'trophy_story_1973',
    name: 'História: Início no Kart (1973)',
    description: 'Estreou no kart na chuva em Interlagos e venceu na primeira corrida oficial.',
    tier: 'bronze',
  },
  {
    id: 'trophy_story_1979_kart',
    name: 'História: Campeonatos de Kart (1977–80)',
    description: 'Brilhou nos títulos Sul-Americanos e disputou o Campeonato Mundial de Kart.',
    tier: 'bronze',
  },
  {
    id: 'trophy_story_1982_ff',
    name: 'História: Fórmula Ford (1981–82)',
    description: 'Dominou a Fórmula Ford 1600 e FF2000 na Inglaterra com autoridade.',
    tier: 'bronze',
  },
  {
    id: 'trophy_story_1983',
    name: 'História: Campeão da F3 Britânica (1983)',
    description: 'Venceu 12 corridas na Fórmula 3 Britânica garantindo a vaga na Fórmula 1.',
    tier: 'silver',
  },
  {
    id: 'trophy_story_1984',
    name: 'História: Mônaco 1984 (Toleman)',
    description: 'Brilhou na tempestade de Monte Carlo com a Toleman TG184.',
    tier: 'silver',
  },
  {
    id: 'trophy_story_1985',
    name: 'História: Lotus 97T (1985–87)',
    description: 'Conquistou a primeira vitória na F1 com a Lotus preta e dourada.',
    tier: 'silver',
  },
  {
    id: 'trophy_story_1988',
    name: 'História: McLaren MP4/4 (1º Título 1988)',
    description: 'Venceu em Suzuka com a MP4/4 e conquistou o primeiro título mundial.',
    tier: 'gold',
  },
  {
    id: 'trophy_story_1989',
    name: 'História: Duelo com Prost (1989)',
    description: 'Encarou a rivalidade máxima da F1 roda a roda em Suzuka.',
    tier: 'gold',
  },
  {
    id: 'trophy_story_1990',
    name: 'História: Bicampeão Mundial (1990)',
    description: 'Conquistou o bicampeonato mundial com a McLaren Honda V10.',
    tier: 'gold',
  },
  {
    id: 'trophy_story_1991',
    name: 'História: Interlagos 1991 (Tricampeão)',
    description: 'Superou a falha do câmbio para vencer em casa e conquistar o tri.',
    tier: 'legendary',
  },
  {
    id: 'trophy_story_1993',
    name: 'História: Donington 1993 (MP4/8)',
    description: 'Assinou a volta perfeita debaixo de dilúvio na Inglaterra.',
    tier: 'legendary',
  },
  {
    id: 'trophy_story_1994',
    name: 'O Legado Eterno (1994 · Williams FW16)',
    description: 'Completou todos os 12 capítulos cronológicos da história de Ayrton Senna.',
    tier: 'legendary',
  },
  {
    id: 'trophy_career_top3',
    name: 'Pódio de Temporada (Top 3 · Minha Carreira)',
    description: 'Encerre qualquer temporada do Modo Minha Carreira entre os 3 primeiros colocados.',
    tier: 'silver',
  },
  {
    id: 'trophy_career_champion',
    name: 'Campeão de Categoria (Minha Carreira)',
    description: 'Conquiste o título de Campeão de Pilotos em uma temporada da Minha Carreira.',
    tier: 'gold',
  },
  {
    id: 'trophy_career_f1_champ',
    name: 'Campeão Mundial F1 (Minha Carreira)',
    description: 'Alcance o topo do mundo vencendo o Campeonato Mundial de F1 com seu piloto.',
    tier: 'legendary',
  },
];

export function resolveCharacterDef(charId: string): CharacterDef {
  return (
    CHARACTERS.find((c) => c.id === charId) ||
    STORY_ERA_CARS.find((c) => c.id === charId) ||
    AI_RIVALS.find((c) => c.id === charId) ||
    CHARACTERS[0]
  );
}

export type DriverAnimMode =
  | 'race'
  | 'entering'
  | 'celebrating'
  | 'victory_gesture'
  | 'victory_salute';

export interface CustomVictoryClipHook {
  onFrame: (components: CarMeshComponents, elapsedSec: number, progress: number) => void;
}

let customVictoryHook: CustomVictoryClipHook | null = null;

/**
 * Allows plugging a custom external Three.js AnimationClip / pose controller into P1 Victory sequence.
 */
export function registerCustomVictoryHook(hook: CustomVictoryClipHook | null) {
  customVictoryHook = hook;
}

export type CarMaterialTier = 'physical' | 'standard' | 'lambert';
export type TieredSurfaceMat =
  | THREE.MeshPhysicalMaterial
  | THREE.MeshStandardMaterial
  | THREE.MeshLambertMaterial;

function makeTieredMaterial(
  tier: CarMaterialTier,
  params: THREE.MeshPhysicalMaterialParameters
): TieredSurfaceMat {
  if (tier === 'lambert') {
    return new THREE.MeshLambertMaterial({
      color: params.color,
      map: params.map,
      emissive: params.emissive,
      emissiveIntensity: params.emissiveIntensity,
      transparent: params.transparent,
      opacity: params.opacity,
      depthWrite: params.depthWrite,
      side: params.side,
    });
  }
  if (tier === 'standard') {
    return new THREE.MeshStandardMaterial({
      color: params.color,
      map: params.map,
      normalMap: params.normalMap,
      normalScale: params.normalScale,
      roughnessMap: params.roughnessMap,
      bumpMap: params.bumpMap,
      bumpScale: params.bumpScale,
      roughness: params.roughness,
      metalness: params.metalness,
      emissive: params.emissive,
      emissiveIntensity: params.emissiveIntensity,
      envMapIntensity: params.envMapIntensity,
      transparent: params.transparent,
      opacity: params.opacity,
      depthWrite: params.depthWrite,
      side: params.side,
    });
  }
  return new THREE.MeshPhysicalMaterial(params);
}

export interface CarVisualProfileOptions {
  carClearcoat: boolean;
  satinCarbon: boolean;
  contactShadow: boolean;
  carMaterialTier?: CarMaterialTier;
}

let activeCarVisualProfile: CarVisualProfileOptions = {
  carClearcoat: true,
  satinCarbon: true,
  contactShadow: true,
  carMaterialTier: 'physical',
};

export function setCarBuilderVisualProfile(opts: CarVisualProfileOptions) {
  activeCarVisualProfile = {
    carMaterialTier: activeCarVisualProfile.carMaterialTier ?? 'physical',
    ...opts,
  };
}

export function applyCarVisualProfileToObject(
  root: THREE.Object3D,
  opts: CarVisualProfileOptions = activeCarVisualProfile
) {
  setCarBuilderVisualProfile(opts);
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.userData?.isContactShadow) {
      mesh.visible = opts.contactShadow;
    }
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (!m) continue;
      const role = m.userData?.carMaterialRole;
      if (role === 'paint' && m instanceof THREE.MeshPhysicalMaterial) {
        const prevCc = m.clearcoat > 0;
        const baseClearcoat =
          typeof m.userData.baseClearcoat === 'number' ? m.userData.baseClearcoat : 0.94;
        const baseClearcoatRough =
          typeof m.userData.baseClearcoatRoughness === 'number'
            ? m.userData.baseClearcoatRoughness
            : 0.05;
        m.userData.clearcoatEnabled = opts.carClearcoat;
        m.clearcoat = opts.carClearcoat ? baseClearcoat : 0;
        m.clearcoatRoughness = opts.carClearcoat ? baseClearcoatRough : 0.24;
        m.ior = opts.carClearcoat ? 1.54 : 1.48;
        if (prevCc !== (m.clearcoat > 0)) {
          m.needsUpdate = true;
        }
      } else if (role === 'carbon') {
        if (m instanceof THREE.MeshPhysicalMaterial) {
          const prevCc = m.clearcoat > 0;
          const prevSheen = m.sheen > 0;
          if (opts.satinCarbon) {
            m.roughness = 0.84;
            m.metalness = 0.14;
            m.clearcoat = 0.26;
            m.clearcoatRoughness = 0.44;
            m.sheen = 0.28;
            m.sheenRoughness = 0.52;
            m.sheenColor.setHex(0x64748b);
            m.envMapIntensity = 0.62;
          } else {
            m.roughness = 0.72;
            m.metalness = 0.10;
            m.clearcoat = 0;
            m.clearcoatRoughness = 0.50;
            m.sheen = 0;
            m.envMapIntensity = 0.44;
          }
          if (prevCc !== (m.clearcoat > 0) || prevSheen !== (m.sheen > 0)) {
            m.needsUpdate = true;
          }
        } else if (m instanceof THREE.MeshStandardMaterial) {
          m.roughness = opts.satinCarbon ? 0.84 : 0.72;
          m.metalness = opts.satinCarbon ? 0.14 : 0.10;
          m.envMapIntensity = opts.satinCarbon ? 0.62 : 0.44;
        }
      }
    }
  });
}

export interface CarMeshComponents {
  root: THREE.Group;
  chassisGroup: THREE.Group;
  detailLodGroup: THREE.Group;
  wheelFrontLeft: THREE.Group;
  wheelFrontRight: THREE.Group;
  wheelRearLeft: THREE.Group;
  wheelRearRight: THREE.Group;
  wheelMeshes: THREE.Mesh[];
  tireCompoundRings: THREE.Mesh[];
  brakeLights: THREE.Mesh[];
  headLights: THREE.Mesh[];
  brakeDiscMat: THREE.MeshStandardMaterial | null;
  wheelRadius: number;
  steeringWheel: THREE.Group;
  shiftLeds: THREE.Mesh[];
  frontWingGroup: THREE.Group;
  frontWingBaseY: number;
  frontWingLeftPlate: THREE.Mesh;
  frontWingRightPlate: THREE.Mesh;
  frontWingFlap: THREE.Mesh;
  rearWingGroup: THREE.Group;
  rearWingBaseY: number;
  rearWingLeftPlate: THREE.Mesh | null;
  rearWingRightPlate: THREE.Mesh | null;
  scuffOverlayMeshes: THREE.Mesh[];
  bodyMaterials: TieredSurfaceMat[];
  pilotGroup: THREE.Group;
  headGroup: THREE.Group;
  visorPivot: THREE.Group;
  armLGroup: THREE.Group;
  armRGroup: THREE.Group;
  handRGroup: THREE.Group;
  victoryFistPivot: THREE.Group;
  curledFingersGroup: THREE.Group;
  browL: THREE.Mesh;
  browR: THREE.Mesh;
  mouthNeutral: THREE.Mesh;
  mouthSmile: THREE.Mesh;
  mouthSpeak: THREE.Mesh;
  brazilFlagProp: THREE.Group;
  shadowCasters: THREE.Mesh[];
}

// --- Shared High-Res Procedural Textures ---

interface SurfaceDetailMaps {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

function buildNormalMapFromHeight(
  height: Float32Array,
  size: number,
  strength: number
): THREE.CanvasTexture {
  const nCanvas = document.createElement('canvas');
  nCanvas.width = size;
  nCanvas.height = size;
  const nCtx = nCanvas.getContext('2d')!;
  const img = nCtx.createImageData(size, size);
  const data = img.data;

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const hL = height[y * size + xm];
      const hR = height[y * size + xp];
      const hU = height[ym * size + x];
      const hD = height[yp * size + x];

      const dx = (hL - hR) * strength;
      const dy = (hU - hD) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const idx = (y * size + x) * 4;
      data[idx] = Math.round((dx * invLen * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((dy * invLen * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  nCtx.putImageData(img, 0, 0);

  const normalMap = new THREE.CanvasTexture(nCanvas);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.colorSpace = THREE.NoColorSpace;
  normalMap.anisotropy = 8;
  return normalMap;
}

function createPaintDetailMaps(): SurfaceDetailMaps {
  const size = 512;
  const mapCanvas = document.createElement('canvas');
  mapCanvas.width = size;
  mapCanvas.height = size;
  const mCtx = mapCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const height = new Float32Array(size * size);
  height.fill(0.5);

  const carveRect = (
    x: number,
    y: number,
    w: number,
    h: number,
    deltaH: number
  ) => {
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(size - 1, Math.ceil(x + w));
    const y1 = Math.min(size - 1, Math.ceil(y + h));
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        height[py * size + px] = THREE.MathUtils.clamp(
          height[py * size + px] + deltaH,
          0,
          1
        );
      }
    }
  };

  const carveCircle = (cx: number, cy: number, r: number, deltaH: number) => {
    const x0 = Math.max(0, Math.floor(cx - r));
    const y0 = Math.max(0, Math.floor(cy - r));
    const x1 = Math.min(size - 1, Math.ceil(cx + r));
    const y1 = Math.min(size - 1, Math.ceil(cy + r));
    const r2 = r * r;
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const d2 = (px - cx) * (px - cx) + (py - cy) * (py - cy);
        if (d2 <= r2) {
          const falloff = 1 - Math.sqrt(d2) / Math.max(0.001, r);
          height[py * size + px] = THREE.MathUtils.clamp(
            height[py * size + px] + deltaH * falloff,
            0,
            1
          );
        }
      }
    }
  };

  // Neutral white base so material.color preserves exact team livery tint
  mCtx.fillStyle = '#ffffff';
  mCtx.fillRect(0, 0, size, size);

  // Glossy clearcoated paint base roughness (~0.22 effective with material.roughness = 0.92)
  rCtx.fillStyle = 'rgb(62, 62, 62)';
  rCtx.fillRect(0, 0, size, size);

  // Subtle racing grime & rubber/brake dust streaks along lower flank / bottom edges (u near 0, 1, and low sides)
  const grimeBands: [number, number][] = [
    [0, 68],
    [size - 68, size],
  ];
  grimeBands.forEach(([xStart, xEnd]) => {
    const gGrad = mCtx.createLinearGradient(xStart, 0, xEnd, 0);
    const isLeftBand = xStart === 0;
    gGrad.addColorStop(isLeftBand ? 0 : 1, 'rgba(30, 32, 38, 0.24)');
    gGrad.addColorStop(0.5, 'rgba(38, 41, 48, 0.10)');
    gGrad.addColorStop(isLeftBand ? 1 : 0, 'rgba(255, 255, 255, 0)');
    mCtx.fillStyle = gGrad;
    mCtx.fillRect(xStart, 0, xEnd - xStart, size);

    const rGrad = rCtx.createLinearGradient(xStart, 0, xEnd, 0);
    rGrad.addColorStop(isLeftBand ? 0 : 1, 'rgba(178, 178, 178, 0.85)');
    rGrad.addColorStop(isLeftBand ? 1 : 0, 'rgba(62, 62, 62, 0)');
    rCtx.fillStyle = rGrad;
    rCtx.fillRect(xStart, 0, xEnd - xStart, size);
  });

  // Fine stochastic track-dust & micro-marbling
  for (let i = 0; i < 1600; i++) {
    const px = ((i * 73) % size);
    const py = ((i * 197 + 31) % size);
    const edgeBias = Math.min(px, size - px) / (size * 0.5);
    if (edgeBias < 0.42 || (i % 5 === 0)) {
      const a = edgeBias < 0.3 ? 0.085 : 0.025;
      mCtx.fillStyle = `rgba(22, 24, 30, ${a})`;
      mCtx.fillRect(px, py, 2 + (i % 3), 3 + (i % 6));
      const rv = edgeBias < 0.3 ? 156 : 92;
      rCtx.fillStyle = `rgba(${rv}, ${rv}, ${rv}, 0.55)`;
      rCtx.fillRect(px, py, 2 + (i % 3), 3 + (i % 5));
    }
    height[py * size + px] = THREE.MathUtils.clamp(
      height[py * size + px] + (((i % 7) - 3) * 0.008),
      0,
      1
    );
  }

  // Bodywork panel lines (longitudinal cowl seams + transverse bulkhead seams)
  const drawPanelLine = (x1: number, y1: number, x2: number, y2: number, w = 2) => {
    mCtx.strokeStyle = 'rgba(15, 23, 42, 0.36)';
    mCtx.lineWidth = w;
    mCtx.beginPath();
    mCtx.moveTo(x1, y1);
    mCtx.lineTo(x2, y2);
    mCtx.stroke();

    mCtx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    mCtx.lineWidth = 1;
    mCtx.beginPath();
    mCtx.moveTo(x1 + 1.2, y1 + 1.2);
    mCtx.lineTo(x2 + 1.2, y2 + 1.2);
    mCtx.stroke();

    rCtx.strokeStyle = 'rgb(196, 196, 196)';
    rCtx.lineWidth = w + 1;
    rCtx.beginPath();
    rCtx.moveTo(x1, y1);
    rCtx.lineTo(x2, y2);
    rCtx.stroke();

    if (Math.abs(x2 - x1) >= Math.abs(y2 - y1)) {
      carveRect(Math.min(x1, x2), y1 - w * 0.6, Math.abs(x2 - x1), w * 1.4, -0.28);
    } else {
      carveRect(x1 - w * 0.6, Math.min(y1, y2), w * 1.4, Math.abs(y2 - y1), -0.28);
    }
  };

  for (const py of [82, 168, 266, 368, 444]) {
    drawPanelLine(0, py, size, py, 2);
  }
  for (const px of [96, 168, 344, 416]) {
    drawPanelLine(px, 0, px, size, 2);
  }

  // Recessed cooling louvers / air intake vents on flank zones (u ~0.25 and u ~0.75)
  for (const vx of [112, 368]) {
    for (let lv = 0; lv < 5; lv++) {
      const ly = 210 + lv * 14;
      mCtx.fillStyle = 'rgba(10, 14, 24, 0.58)';
      mCtx.fillRect(vx, ly, 32, 5);
      mCtx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      mCtx.fillRect(vx, ly + 5, 32, 1.5);
      rCtx.fillStyle = 'rgb(218, 218, 218)';
      rCtx.fillRect(vx - 1, ly - 1, 34, 7);
      carveRect(vx, ly, 32, 5, -0.36);
    }
  }

  // Countersunk Dzus fasteners / bolts along major panel edges
  const drawFastener = (fx: number, fy: number) => {
    mCtx.fillStyle = 'rgba(15, 23, 42, 0.42)';
    mCtx.beginPath();
    mCtx.arc(fx, fy, 3.1, 0, Math.PI * 2);
    mCtx.fill();
    mCtx.fillStyle = 'rgba(226, 232, 240, 0.72)';
    mCtx.beginPath();
    mCtx.arc(fx, fy, 2.0, 0, Math.PI * 2);
    mCtx.fill();
    mCtx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
    mCtx.lineWidth = 1;
    mCtx.beginPath();
    mCtx.moveTo(fx - 1.4, fy);
    mCtx.lineTo(fx + 1.4, fy);
    mCtx.stroke();

    rCtx.fillStyle = 'rgb(96, 96, 96)';
    rCtx.beginPath();
    rCtx.arc(fx, fy, 2.6, 0, Math.PI * 2);
    rCtx.fill();

    carveCircle(fx, fy, 3.2, 0.22);
    carveCircle(fx, fy, 1.1, -0.18);
  };

  for (const px of [104, 160, 352, 408]) {
    for (let fy = 36; fy < size; fy += 56) {
      drawFastener(px, fy);
    }
  }
  for (const py of [90, 176, 274, 376]) {
    for (let fx = 196; fx <= 316; fx += 40) {
      drawFastener(fx, py);
    }
  }

  const map = new THREE.CanvasTexture(mapCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.anisotropy = 8;

  const normalMap = buildNormalMapFromHeight(height, size, 2.6);

  return { map, normalMap, roughnessMap };
}

function createCarbonTexture(): SurfaceDetailMaps {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  const height = new Float32Array(size * size);
  height.fill(0.5);

  ctx.fillStyle = '#0a0f1a';
  ctx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(122, 122, 122)';
  rCtx.fillRect(0, 0, size, size);

  // 2x2 diagonal twill satin carbon weave pattern with refined sheen-roughness modulation
  for (let y = 0; y < size; y += 8) {
    for (let x = 0; x < size; x += 8) {
      const shift = ((x + y) / 8) % 2 === 0;
      ctx.fillStyle = shift ? '#1e293b' : '#101725';
      ctx.fillRect(x, y, 7, 3);
      ctx.fillStyle = shift ? '#0d1421' : '#26354d';
      ctx.fillRect(x, y + 4, 7, 3);

      rCtx.fillStyle = shift ? 'rgb(88, 88, 88)' : 'rgb(134, 134, 134)';
      rCtx.fillRect(x, y, 7, 3);
      rCtx.fillStyle = shift ? 'rgb(136, 136, 136)' : 'rgb(94, 94, 94)';
      rCtx.fillRect(x, y + 4, 7, 3);

      for (let dy = 0; dy < 8; dy++) {
        for (let dx = 0; dx < 8; dx++) {
          const isWarp = dy < 4 ? shift : !shift;
          const ridge = Math.sin((dx / 8) * Math.PI) * 0.16;
          height[(y + dy) * size + (x + dx)] = 0.46 + (isWarp ? ridge : -ridge * 0.65);
        }
      }
    }
  }

  // Carbon panel join seams & cooling NACA vents
  ctx.strokeStyle = 'rgba(2, 6, 14, 0.72)';
  ctx.lineWidth = 2;
  rCtx.strokeStyle = 'rgb(196, 196, 196)';
  rCtx.lineWidth = 3;
  for (const pos of [64, 192]) {
    ctx.beginPath();
    ctx.moveTo(0, pos);
    ctx.lineTo(size, pos);
    ctx.stroke();
    rCtx.beginPath();
    rCtx.moveTo(0, pos);
    rCtx.lineTo(size, pos);
    rCtx.stroke();
    for (let x = 0; x < size; x++) {
      height[pos * size + x] = 0.16;
      height[((pos + 1) % size) * size + x] = 0.18;
    }
  }

  // Subtle metallic fasteners & edge dust on carbon floor/aero parts
  for (const fx of [36, 128, 220]) {
    for (const fy of [58, 186]) {
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.arc(fx, fy, 2.4, 0, Math.PI * 2);
      ctx.fill();
      rCtx.fillStyle = 'rgb(74, 74, 74)';
      rCtx.beginPath();
      rCtx.arc(fx, fy, 2.4, 0, Math.PI * 2);
      rCtx.fill();
      for (let dy = -3; dy <= 3; dy++) {
        for (let dx = -3; dx <= 3; dx++) {
          if (dx * dx + dy * dy <= 9) {
            const yy = (fy + dy + size) % size;
            const xx = (fx + dx + size) % size;
            height[yy * size + xx] = 0.72;
          }
        }
      }
    }
  }

  for (let i = 0; i < 420; i++) {
    const px = (i * 53) % size;
    const py = (i * 97) % size;
    ctx.fillStyle = 'rgba(30, 32, 36, 0.16)';
    ctx.fillRect(px, py, 2, 2);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(7, 7);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(7, 7);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.anisotropy = 8;

  const normalMap = buildNormalMapFromHeight(height, size, 2.5);
  normalMap.repeat.set(7, 7);

  return { map, normalMap, roughnessMap };
}

function createBrakeRotorTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size * 0.5;
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, size, size);

  // Brushed metallic concentric disc rings
  const grad = ctx.createRadialGradient(c, c, size * 0.16, c, c, size * 0.49);
  grad.addColorStop(0, '#1e293b');
  grad.addColorStop(0.28, '#475569');
  grad.addColorStop(0.65, '#94a3b8');
  grad.addColorStop(0.96, '#cbd5e1');
  grad.addColorStop(1, '#334155');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(c, c, size * 0.49, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(15,23,42,0.35)';
  ctx.lineWidth = 2;
  for (let r = 46; r < 122; r += 9) {
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Cross-drilled ventilation holes
  ctx.fillStyle = '#0f172a';
  for (let a = 0; a < 18; a++) {
    const baseAng = (a / 18) * Math.PI * 2;
    for (let ring = 0; ring < 3; ring++) {
      const rr = 58 + ring * 21;
      const ang = baseAng + ring * 0.09;
      ctx.beginPath();
      ctx.arc(c + Math.cos(ang) * rr, c + Math.sin(ang) * rr, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createSennaHelmetTexture(baseColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#fde047');
  grad.addColorStop(0.5, baseColor || '#facc15');
  grad.addColorStop(1, '#eab308');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Classic green band
  ctx.fillStyle = '#16a34a';
  ctx.fillRect(0, 112, 512, 24);

  // Crisp white separator line
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 136, 512, 6);

  // Classic deep navy blue band
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(0, 142, 512, 24);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createRacingSuitTexture(
  suitColor: string,
  numberStr: string,
  accentColor = '#f8fafc',
  teamLivery?: TeamLiveryDef
): THREE.CanvasTexture {
  if (teamLivery) {
    return getCachedTeamSuitTexture({
      livery: teamLivery,
      suitColor,
      accentColor,
      numberStr,
    });
  }
  const fallbackLivery: TeamLiveryDef = {
    ...TEAM_LIVERIES.apex_motorsport,
    id: `suit_${suitColor}_${accentColor}`,
    colors: { primary: suitColor, secondary: accentColor, accent: accentColor },
  };
  return getCachedTeamSuitTexture({
    livery: fallbackLivery,
    suitColor,
    accentColor,
    numberStr,
  });
}

export function createCountryFlagTexture(colors: [string, string, string]): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = colors[0];
  ctx.fillRect(0, 0, 256, 54);
  ctx.fillStyle = colors[1];
  ctx.fillRect(0, 54, 256, 52);
  ctx.fillStyle = colors[2];
  ctx.fillRect(0, 106, 256, 54);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCustomHelmetTexture(driver: CustomDriverProfile): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const { helmet, flagColors, carNumber } = driver;

  ctx.fillStyle = helmet.baseColor;
  ctx.fillRect(0, 0, 512, 256);

  if (helmet.pattern === 'bands') {
    ctx.fillStyle = helmet.accentColor1;
    ctx.fillRect(0, 108, 512, 26);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 134, 512, 6);
    ctx.fillStyle = helmet.accentColor2;
    ctx.fillRect(0, 140, 512, 26);
  } else if (helmet.pattern === 'chevron') {
    ctx.fillStyle = helmet.accentColor1;
    ctx.beginPath();
    ctx.moveTo(0, 128);
    ctx.lineTo(256, 60);
    ctx.lineTo(512, 128);
    ctx.lineTo(512, 172);
    ctx.lineTo(256, 104);
    ctx.lineTo(0, 172);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = helmet.accentColor2;
    ctx.fillRect(0, 195, 512, 22);
  } else if (helmet.pattern === 'split') {
    ctx.fillStyle = helmet.accentColor1;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = helmet.accentColor2;
    ctx.fillRect(246, 0, 20, 256);
  } else if (helmet.pattern === 'star') {
    ctx.fillStyle = helmet.accentColor1;
    ctx.fillRect(0, 152, 512, 42);
    ctx.fillStyle = helmet.accentColor2;
    for (let sx = 64; sx < 512; sx += 128) {
      ctx.beginPath();
      ctx.arc(sx, 84, 24, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (helmet.pattern === 'flames') {
    ctx.fillStyle = helmet.accentColor1;
    for (let fx = 0; fx < 512; fx += 64) {
      ctx.beginPath();
      ctx.moveTo(fx, 256);
      ctx.quadraticCurveTo(fx + 24, 96, fx + 48, 172);
      ctx.lineTo(fx + 64, 256);
      ctx.fill();
    }
    ctx.fillStyle = helmet.accentColor2;
    ctx.fillRect(0, 220, 512, 36);
  }

  if (helmet.showFlag) {
    ctx.fillStyle = flagColors[0];
    ctx.fillRect(28, 32, 72, 14);
    ctx.fillStyle = flagColors[1];
    ctx.fillRect(28, 46, 72, 14);
    ctx.fillStyle = flagColors[2];
    ctx.fillRect(28, 60, 72, 14);
  }

  if (helmet.showNumber) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(390, 32, 86, 44);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 32px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`#${carNumber || '21'}`, 433, 55);
  }

  if (helmet.sponsorText.trim()) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(166, 22, 180, 30);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(helmet.sponsorText.slice(0, 14).toUpperCase(), 256, 37);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createCustomSuitTexture(
  driver: CustomDriverProfile,
  teamLivery?: TeamLiveryDef
): THREE.CanvasTexture {
  const livery: TeamLiveryDef = teamLivery || {
    ...TEAM_LIVERIES.apex_motorsport,
    id: `custom_${driver.suit.primaryColor}_${driver.suit.secondaryColor}`,
    colors: {
      primary: driver.suit.primaryColor,
      secondary: driver.suit.secondaryColor,
      accent: driver.helmet.accentColor1 || driver.suit.secondaryColor,
    },
    sponsors: {
      primary: (driver.suit.sponsorText || 'APEX F1').slice(0, 14).toUpperCase(),
      secondary: ['TURBO', 'RACING', 'PRO'],
      tyre: 'P ZERO',
    },
  };
  return getCachedTeamSuitTexture({
    livery,
    suitColor: driver.suit.primaryColor,
    accentColor: driver.suit.secondaryColor,
    numberStr: driver.carNumber,
    customDriver: driver,
  });
}

function getVisorMaterialColor(tint: VisorTint): { color: string; opacity: number } {
  switch (tint) {
    case 'gold':
      return { color: '#eab308', opacity: 0.9 };
    case 'blue':
      return { color: '#2563eb', opacity: 0.85 };
    case 'emerald':
      return { color: '#10b981', opacity: 0.85 };
    case 'clear':
      return { color: '#cbd5e1', opacity: 0.42 };
    default:
      return { color: '#020617', opacity: 0.88 };
  }
}

function createIntegratedPaintMaterial<T extends TieredSurfaceMat>(
  baseMat: T,
  baseHex: string,
  painter: (ctx: CanvasRenderingContext2D, size: number) => void,
  cacheKey?: string,
  texSize = 1024
): T {
  let tex: THREE.CanvasTexture;
  if (cacheKey) {
    tex = getCachedIntegratedBodyTexture(
      cacheKey,
      texSize,
      baseHex,
      sharedPaintDetails.map.image as CanvasImageSource,
      painter,
      false
    );
  } else {
    const size = Math.max(512, Math.min(1024, texSize));
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);

    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(sharedPaintDetails.map.image as CanvasImageSource, 0, 0, size, size);
    ctx.globalCompositeOperation = 'source-over';

    painter(ctx, size);

    tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.anisotropy = 8;
  }

  const mat = baseMat.clone() as T;
  mat.color.set('#ffffff');
  mat.map = tex;
  mat.transparent = false;
  mat.opacity = 1;
  mat.depthWrite = true;
  mat.side = THREE.DoubleSide;
  mat.needsUpdate = true;
  return mat;
}

function createIntegratedCarbonMaterial<T extends TieredSurfaceMat>(
  baseCarbonMat: T,
  painter: (ctx: CanvasRenderingContext2D, size: number) => void,
  cacheKey?: string,
  texSize = 1024
): T {
  let tex: THREE.CanvasTexture;
  if (cacheKey) {
    tex = getCachedIntegratedBodyTexture(
      cacheKey,
      texSize,
      '#0b101b',
      sharedCarbonDetails.map.image as CanvasImageSource,
      painter,
      true
    );
  } else {
    const size = Math.max(512, Math.min(1024, texSize));
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    const tile = sharedCarbonDetails.map.image as CanvasImageSource;
    const cell = size / 3;
    for (let ty = 0; ty < 3; ty++) {
      for (let tx = 0; tx < 3; tx++) {
        ctx.drawImage(tile, tx * cell, ty * cell, cell, cell);
      }
    }

    painter(ctx, size);

    tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.anisotropy = 8;
  }

  const mat = baseCarbonMat.clone() as T;
  mat.color.set('#ffffff');
  mat.map = tex;
  mat.transparent = false;
  mat.opacity = 1;
  mat.depthWrite = true;
  mat.side = THREE.DoubleSide;
  mat.needsUpdate = true;
  return mat;
}

function stampNumberRoundelOnBody(
  ctx: CanvasRenderingContext2D,
  size: number,
  uCenter: number,
  vCenter: number,
  uvW: number,
  uvH: number,
  num: string
) {
  ctx.save();
  ctx.translate(uCenter * size, (1 - vCenter) * size);
  ctx.rotate(Math.PI);
  ctx.scale((uvW * size) / 256, (uvH * size) / 256);

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, 108, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 10;
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.font = '900 118px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText((num || '12').slice(0, 2), 0, 7);
  ctx.restore();
}

function stampSponsorBannerOnBody(
  ctx: CanvasRenderingContext2D,
  size: number,
  uCenter: number,
  vCenter: number,
  rotRad: number,
  uvW: number,
  uvH: number,
  text: string,
  textColor: string,
  withBorder = true
) {
  const label = (text || 'NITRO F1').trim().slice(0, 14).toUpperCase() || 'NITRO F1';
  ctx.save();
  ctx.translate(uCenter * size, (1 - vCenter) * size);
  ctx.rotate(rotRad);
  ctx.scale((uvW * size) / 512, (uvH * size) / 128);

  if (withBorder) {
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 4;
    ctx.strokeRect(-248, -56, 496, 112);
  }

  ctx.fillStyle = textColor;
  ctx.font = '900 italic 58px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, 3);
  ctx.restore();
}

function createTireTreadTexture(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d')!;

  ctx.fillStyle = '#14161b';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#787878';
  bCtx.fillRect(0, 0, size, size);

  // Micro rubber grain & heat marbeling
  for (let i = 0; i < 8500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const g = 16 + Math.floor(Math.random() * 14);
    ctx.fillStyle = `rgb(${g},${g},${g + 2})`;
    ctx.fillRect(x, y, 2, 2);
    const bv = 104 + Math.floor(Math.random() * 48);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, 2, 2);
  }

  // Circumferential grooves along U (LatheGeometry phi=U, profile=V -> horizontal V bands wrap 360 around tire)
  ctx.fillStyle = '#090a0d';
  bCtx.fillStyle = '#202020';
  for (const gy of [196, 232, 280, 316]) {
    ctx.fillRect(0, gy, size, 6);
    bCtx.fillRect(0, gy, size, 8);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  return { map, bumpMap };
}

function createModernWheelCoverSpectrumTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Satin matte carbon disc face
  ctx.fillStyle = '#0b101b';
  ctx.beginPath();
  ctx.arc(cx, cy, 124, 0, Math.PI * 2);
  ctx.fill();

  // Subtle turbine vents
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 38, cy + Math.sin(a) * 38);
    ctx.lineTo(cx + Math.cos(a + 0.18) * 106, cy + Math.sin(a + 0.18) * 106);
    ctx.stroke();
  }

  // Signature multi-color metallic inner trim ring (2026 F1 aero cover style)
  const stops = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#06b6d4', '#3b82f6', '#a855f7', '#ef4444'];
  const segments = 64;
  for (let i = 0; i < segments; i++) {
    const t = i / segments;
    const a0 = t * Math.PI * 2;
    const a1 = ((i + 1.2) / segments) * Math.PI * 2;
    const cIdx = Math.floor(t * (stops.length - 1));
    ctx.strokeStyle = stops[cIdx];
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(cx, cy, 86, a0, a1);
    ctx.stroke();
  }

  // Dark inner collar around hub
  ctx.fillStyle = '#070a12';
  ctx.beginPath();
  ctx.arc(cx, cy, 56, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 108, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// Kept lightweight helper exports internal to carBuilder via teamLiveries.ts

function createSteeringWheelDisplayTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 120);

  ctx.fillStyle = '#22c55e';
  ctx.fillRect(18, 18, 42, 12);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(68, 18, 42, 12);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(118, 18, 42, 12);

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 34px monospace';
  ctx.fillText('12.8K', 20, 84);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 42px monospace';
  ctx.fillText('F1', 172, 86);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBrazilianFlagTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 170;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#16a34a';
  ctx.fillRect(0, 0, 256, 170);

  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.moveTo(128, 18);
  ctx.lineTo(234, 85);
  ctx.lineTo(128, 152);
  ctx.lineTo(22, 85);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#1e3a8a';
  ctx.beginPath();
  ctx.arc(128, 85, 38, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(122, 118, 48, -Math.PI * 0.68, -Math.PI * 0.25);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

type ContactShadowVariant = 'openwheel' | 'closed' | 'kart';

function getContactShadowFootprint(variant: ContactShadowVariant): { width: number; length: number } {
  if (variant === 'kart') return { width: 1.85, length: 2.85 };
  if (variant === 'closed') return { width: 2.48, length: 5.15 };
  return { width: 2.65, length: 5.55 };
}

function createCompositeContactShadowTexture(variant: ContactShadowVariant): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const { width: planeW, length: planeL } = getContactShadowFootprint(variant);
  // PlaneGeometry(w, l).rotateX(-PI/2) maps +X -> canvas right, -Z (rear) -> canvas top (0), +Z (front) -> canvas bottom (size)
  const tx = (x: number) => (0.5 + x / planeW) * size;
  const tz = (z: number) => (0.5 + z / planeL) * size;
  const sw = (w: number) => (w / planeW) * size;
  const sl = (l: number) => (l / planeL) * size;

  const drawPoly = (pts: [number, number][], fill: string, blurPx: number) => {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.88)';
    ctx.shadowBlur = blurPx;
    ctx.fillStyle = fill;
    ctx.beginPath();
    pts.forEach(([x, z], idx) => {
      if (idx === 0) ctx.moveTo(tx(x), tz(z));
      else ctx.lineTo(tx(x), tz(z));
    });
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  const drawRoundRect = (
    cx: number,
    cz: number,
    wMeters: number,
    lMeters: number,
    rPx: number,
    fill: string,
    blurPx: number
  ) => {
    const rw = sw(wMeters);
    const rh = sl(lMeters);
    const x0 = tx(cx) - rw * 0.5;
    const y0 = tz(cz) - rh * 0.5;
    const r = Math.min(rPx, rw * 0.45, rh * 0.45);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.9)';
    ctx.shadowBlur = blurPx;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(x0 + r, y0);
    ctx.lineTo(x0 + rw - r, y0);
    ctx.quadraticCurveTo(x0 + rw, y0, x0 + rw, y0 + r);
    ctx.lineTo(x0 + rw, y0 + rh - r);
    ctx.quadraticCurveTo(x0 + rw, y0 + rh, x0 + rw - r, y0 + rh);
    ctx.lineTo(x0 + r, y0 + rh);
    ctx.quadraticCurveTo(x0, y0 + rh, x0, y0 + rh - r);
    ctx.lineTo(x0, y0 + r);
    ctx.quadraticCurveTo(x0, y0, x0 + r, y0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  if (variant === 'kart') {
    const kartBody: [number, number][] = [
      [-0.36, -0.72],
      [0.36, -0.72],
      [0.54, -0.34],
      [0.54, 0.38],
      [0.24, 0.55],
      [0.2, 0.96],
      [0, 1.04],
      [-0.2, 0.96],
      [-0.24, 0.55],
      [-0.54, 0.38],
      [-0.54, -0.34],
    ];
    // Tight silhouette-clipped contact shadow (no wide halo smudge)
    drawPoly(kartBody, 'rgba(0,0,0,0.46)', 5);
    drawPoly(kartBody, 'rgba(0,0,0,0.92)', 1.5);

    // 4 Kart tire contact patches
    const tires: [number, number, number, number][] = [
      [-0.62, 0.75, 0.21, 0.38],
      [0.62, 0.75, 0.21, 0.38],
      [-0.62, -0.66, 0.27, 0.42],
      [0.62, -0.66, 0.27, 0.42],
    ];
    tires.forEach(([x, z, w, l]) => {
      drawRoundRect(x, z, w + 0.03, l + 0.04, 10, 'rgba(0,0,0,0.62)', 4);
      drawRoundRect(x, z, w, l, 8, 'rgba(0,0,0,0.98)', 1.2);
    });
  } else if (variant === 'closed') {
    const closedBody: [number, number][] = [
      [-0.86, -2.24],
      [0.86, -2.24],
      [0.98, -1.42],
      [0.98, 0.72],
      [0.94, 1.56],
      [0.82, 2.08],
      [0.58, 2.26],
      [-0.58, 2.26],
      [-0.82, 2.08],
      [-0.94, 1.56],
      [-0.98, 0.72],
      [-0.98, -1.42],
    ];
    const frontSplitter: [number, number][] = [
      [-0.96, 2.05],
      [0.96, 2.05],
      [0.94, 2.38],
      [0, 2.48],
      [-0.94, 2.38],
    ];
    const rearWingAndDiffuser: [number, number][] = [
      [-0.94, -2.36],
      [0.94, -2.36],
      [0.94, -1.92],
      [-0.94, -1.92],
    ];

    // Tight silhouette-clipped contact shadow for closed GT/LMP cars
    drawPoly(closedBody, 'rgba(0,0,0,0.42)', 6);
    drawPoly(frontSplitter, 'rgba(0,0,0,0.68)', 3.2);
    drawPoly(rearWingAndDiffuser, 'rgba(0,0,0,0.64)', 3.5);
    drawPoly(closedBody, 'rgba(0,0,0,0.92)', 2.2);
    drawPoly(closedBody, 'rgba(0,0,0,0.96)', 0.8);

    const tires: [number, number, number, number][] = [
      [-0.86, 1.48, 0.32, 0.62],
      [0.86, 1.48, 0.32, 0.62],
      [-0.86, -1.32, 0.36, 0.66],
      [0.86, -1.32, 0.36, 0.66],
    ];
    tires.forEach(([x, z, w, l]) => {
      drawRoundRect(x, z, w + 0.03, l + 0.04, 10, 'rgba(0,0,0,0.74)', 3.5);
      drawRoundRect(x, z, w, l, 8, 'rgba(0,0,0,0.98)', 1.2);
    });
  } else {
    // Open-wheel Formula 1 tight silhouette cutout: Venturi floor + nosecone + front wing + rear wing + 4 exposed tires
    const undertray: [number, number][] = [
      [-0.64, -2.06],
      [0.64, -2.06],
      [0.74, -1.42],
      [0.87, -0.68],
      [0.88, 0.42],
      [0.74, 0.96],
      [0.3, 1.46],
      [0.18, 2.22],
      [0.1, 2.68],
      [-0.1, 2.68],
      [-0.18, 2.22],
      [-0.3, 1.46],
      [-0.74, 0.96],
      [-0.88, 0.42],
      [-0.87, -0.68],
      [-0.74, -1.42],
    ];
    const frontWing: [number, number][] = [
      [-1.08, 2.22],
      [-0.45, 2.34],
      [0, 2.42],
      [0.45, 2.34],
      [1.08, 2.22],
      [1.08, 2.54],
      [0.45, 2.68],
      [0, 2.74],
      [-0.45, 2.68],
      [-1.08, 2.54],
    ];
    const rearWing: [number, number][] = [
      [-0.78, -2.32],
      [0.78, -2.32],
      [0.78, -1.86],
      [-0.78, -1.86],
    ];

    // Clipped silhouette penumbra (3.5-5px max) + crisp floor/wing cutout
    drawPoly(undertray, 'rgba(0,0,0,0.44)', 5.5);
    drawPoly(frontWing, 'rgba(0,0,0,0.44)', 4.5);
    drawPoly(rearWing, 'rgba(0,0,0,0.42)', 4.5);

    drawPoly(frontWing, 'rgba(0,0,0,0.74)', 2.4);
    drawPoly(frontWing, 'rgba(0,0,0,0.62)', 1.0);
    drawPoly(rearWing, 'rgba(0,0,0,0.68)', 2.8);

    drawPoly(undertray, 'rgba(0,0,0,0.91)', 2.2);
    drawPoly(undertray, 'rgba(0,0,0,0.96)', 0.9);

    // 4 Exposed F1 Tire contact patches (sharp core + tight rim)
    const tires: [number, number, number, number][] = [
      [-0.98, 1.55, 0.36, 0.64],
      [0.98, 1.55, 0.36, 0.64],
      [-0.98, -1.35, 0.48, 0.72],
      [0.98, -1.35, 0.48, 0.72],
    ];
    tires.forEach(([x, z, w, l]) => {
      drawRoundRect(x, z, w + 0.035, l + 0.05, 11, 'rgba(0,0,0,0.66)', 3.6);
      drawRoundRect(x, z, w, l, 8, 'rgba(0,0,0,0.98)', 1.2);
    });
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  return tex;
}

const sharedPaintDetails = createPaintDetailMaps();
const sharedCarbonDetails = createCarbonTexture();
const sharedSennaHelmetTex = createSennaHelmetTexture('#facc15');
const sharedTireTextures = createTireTreadTexture();
const sharedModernWheelCoverTex = createModernWheelCoverSpectrumTexture();
const sharedSteerDisplayTex = createSteeringWheelDisplayTexture();
const sharedBrazilFlagTex = createBrazilianFlagTexture();
const sharedContactShadowOpenWheel = createCompositeContactShadowTexture('openwheel');
const sharedContactShadowClosed = createCompositeContactShadowTexture('closed');
const sharedContactShadowKart = createCompositeContactShadowTexture('kart');
const sharedBrakeRotorTex = createBrakeRotorTexture();
sharedBrakeRotorTex.userData = { isSharedTexture: true };

const sharedModernWheelCoverMat = new THREE.MeshStandardMaterial({
  map: sharedModernWheelCoverTex,
  roughness: 0.32,
  metalness: 0.28,
});
sharedModernWheelCoverMat.userData = { isSharedGlbResource: true };

const sharedBrakeDiscMat = new THREE.MeshStandardMaterial({
  map: sharedBrakeRotorTex,
  color: '#cbd5e1',
  metalness: 0.72,
  roughness: 0.34,
  envMapIntensity: 0.65,
});
sharedBrakeDiscMat.userData = { isSharedGlbResource: true };

const sharedCaliperMatRed = new THREE.MeshStandardMaterial({
  color: '#ef4444',
  roughness: 0.34,
  metalness: 0.32,
  envMapIntensity: 0.65,
});
sharedCaliperMatRed.userData = { isSharedGlbResource: true };

const sharedCaliperMatGold = new THREE.MeshStandardMaterial({
  color: '#eab308',
  roughness: 0.34,
  metalness: 0.32,
  envMapIntensity: 0.65,
});
sharedCaliperMatGold.userData = { isSharedGlbResource: true };

function mergeStaticMeshesInGroup(
  group: THREE.Group,
  excludeObjs: Set<THREE.Object3D>
): void {
  interface MergeBucket {
    material: THREE.Material;
    castShadow: boolean;
    receiveShadow: boolean;
    meshes: THREE.Mesh[];
  }

  const buckets: MergeBucket[] = [];
  const children = group.children.slice();
  for (let i = 0; i < children.length; i++) {
    const child = children[i];
    if (excludeObjs.has(child) || !child.visible || child.children.length > 0) continue;
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) continue;
    const mat = mesh.material;
    if (!mat || Array.isArray(mat) || mat.transparent || (mat as { wireframe?: boolean }).wireframe) continue;
    mesh.updateMatrix();
    if (mesh.matrix.determinant() <= 1e-6) continue;

    let bucket: MergeBucket | undefined;
    for (let b = 0; b < buckets.length; b++) {
      const cand = buckets[b];
      if (
        cand.material === mat &&
        cand.castShadow === mesh.castShadow &&
        cand.receiveShadow === mesh.receiveShadow
      ) {
        bucket = cand;
        break;
      }
    }
    if (!bucket) {
      bucket = {
        material: mat,
        castShadow: mesh.castShadow,
        receiveShadow: mesh.receiveShadow,
        meshes: [],
      };
      buckets.push(bucket);
    }
    bucket.meshes.push(mesh);
  }

  const removedOldGeos = new Set<THREE.BufferGeometry>();
  for (let b = 0; b < buckets.length; b++) {
    const bucket = buckets[b];
    if (bucket.meshes.length < 2) continue;

    const matRec = bucket.material as unknown as Record<string, unknown>;
    const needsUv = Boolean(
      matRec.map ||
        matRec.normalMap ||
        matRec.roughnessMap ||
        matRec.bumpMap ||
        matRec.emissiveMap ||
        matRec.alphaMap ||
        matRec.aoMap ||
        matRec.clearcoatNormalMap
    );

    const eligible = needsUv
      ? bucket.meshes.filter((m) => Boolean(m.geometry.attributes.uv))
      : bucket.meshes;
    if (eligible.length < 2) continue;

    const includeUv = eligible.every((m) => Boolean(m.geometry.attributes.uv));
    const preparedGeos: THREE.BufferGeometry[] = [];
    for (let i = 0; i < eligible.length; i++) {
      const mesh = eligible[i];
      const orig = mesh.geometry;
      const g = orig.index ? orig.toNonIndexed() : orig.clone();
      if (!g.attributes.normal) {
        g.computeVertexNormals();
      }
      for (const attrName of Object.keys(g.attributes)) {
        if (attrName === 'position' || attrName === 'normal') continue;
        if (attrName === 'uv' && includeUv) continue;
        g.deleteAttribute(attrName);
      }
      g.applyMatrix4(mesh.matrix);
      preparedGeos.push(g);
    }

    const mergedGeo = mergeGeometries(preparedGeos, false);
    for (let i = 0; i < preparedGeos.length; i++) {
      preparedGeos[i].dispose();
    }
    if (!mergedGeo) continue;

    mergedGeo.computeBoundingBox();
    mergedGeo.computeBoundingSphere();
    const mergedMesh = new THREE.Mesh(mergedGeo, bucket.material);
    mergedMesh.castShadow = bucket.castShadow;
    mergedMesh.receiveShadow = bucket.receiveShadow;
    group.add(mergedMesh);

    for (let i = 0; i < eligible.length; i++) {
      const oldMesh = eligible[i];
      group.remove(oldMesh);
      if (oldMesh.geometry && !oldMesh.geometry.userData?.isSharedGlbResource) {
        removedOldGeos.add(oldMesh.geometry);
      }
    }
  }

  if (removedOldGeos.size > 0) {
    const retainedGeos = new Set<THREE.BufferGeometry>();
    group.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh && m.geometry) retainedGeos.add(m.geometry);
    });
    removedOldGeos.forEach((geo) => {
      if (!retainedGeos.has(geo)) geo.dispose();
    });
  }
}

function createSkinDetailTextures(): {
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const height = new Float32Array(size * size);
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  let seed = 4129;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const microPore =
        Math.sin(x * 0.56 + y * 0.24) * 0.045 +
        Math.cos(y * 0.62 - x * 0.28) * 0.045 +
        Math.sin((x + y) * 0.14) * 0.035;
      const fineGrain = (rand() - 0.5) * 0.14;
      const crease = Math.sin(x * 0.09 + Math.sin(y * 0.07) * 1.4) * 0.035;
      height[idx] = THREE.MathUtils.clamp(0.5 + (microPore + fineGrain + crease) * 0.42, 0, 1);

      // Soft velvet-satin skin roughness variation
      const rVal = Math.round(THREE.MathUtils.clamp(144 + (microPore + fineGrain) * 48, 120, 186));
      const p = idx * 4;
      rImg.data[p] = rVal;
      rImg.data[p + 1] = rVal;
      rImg.data[p + 2] = rVal;
      rImg.data[p + 3] = 255;
    }
  }
  rCtx.putImageData(rImg, 0, 0);

  const normalMap = buildNormalMapFromHeight(height, size, 1.05);
  normalMap.repeat.set(3, 3);
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(3, 3);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.anisotropy = 4;
  return { normalMap, roughnessMap };
}

function createHairDetailTextures(): {
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const height = new Float32Array(size * size);
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  let seed = 8831;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const strandBias = new Float32Array(size);
  const clumpBias = new Float32Array(size);
  for (let x = 0; x < size; x++) {
    strandBias[x] = (rand() - 0.5) * 0.65;
    clumpBias[x] = Math.sin(x * 0.14 + Math.cos(x * 0.05) * 1.6) * 0.28;
  }

  for (let y = 0; y < size; y++) {
    const vWave = Math.sin(y * 0.055) * 2.8;
    const fineCrimp = Math.sin(y * 0.19) * 0.8;
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const strand = Math.sin(x * 1.15 + vWave + fineCrimp) * 0.24;
      const microStrand = Math.sin(x * 2.45 + vWave * 1.4) * 0.12;
      const h = THREE.MathUtils.clamp(
        0.5 + strandBias[x] * 0.42 + clumpBias[x] * 0.32 + strand + microStrand + (rand() - 0.5) * 0.08,
        0,
        1
      );
      height[idx] = h;
      // Anisotropic sheen-friendly roughness contrast between fiber crests and grooves
      const rVal = Math.round(THREE.MathUtils.clamp(158 + (0.5 - h) * 86, 108, 224));
      const p = idx * 4;
      rImg.data[p] = rVal;
      rImg.data[p + 1] = rVal;
      rImg.data[p + 2] = rVal;
      rImg.data[p + 3] = 255;
    }
  }
  rCtx.putImageData(rImg, 0, 0);

  const normalMap = buildNormalMapFromHeight(height, size, 2.95);
  normalMap.repeat.set(4, 3);
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(4, 3);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.anisotropy = 4;
  return { normalMap, roughnessMap };
}

function createFabricSuitDetailTextures(): {
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 256;
  const height = new Float32Array(size * size);
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      // Nomex twill weave + quilted stitching lines
      const twill = Math.sin((x + y) * 0.78) * 0.22 + Math.cos((x - y) * 0.78) * 0.14;
      const quilt = x % 42 < 3 ? -0.35 : 0;
      const h = THREE.MathUtils.clamp(0.5 + twill * 0.4 + quilt * 0.5, 0, 1);
      height[idx] = h;
      const rVal = Math.round(THREE.MathUtils.clamp(142 + (quilt < 0 ? 35 : twill * 24), 115, 200));
      const p = idx * 4;
      rImg.data[p] = rVal;
      rImg.data[p + 1] = rVal;
      rImg.data[p + 2] = rVal;
      rImg.data[p + 3] = 255;
    }
  }
  rCtx.putImageData(rImg, 0, 0);

  const normalMap = buildNormalMapFromHeight(height, size, 1.8);
  normalMap.repeat.set(3, 3);
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(3, 3);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.anisotropy = 4;
  return { normalMap, roughnessMap };
}

export const sharedSkinDetails = createSkinDetailTextures();
export const sharedHairDetails = createHairDetailTextures();
export const sharedSuitFabricDetails = createFabricSuitDetailTextures();
const sharedIrisTextureCache = new Map<string, THREE.CanvasTexture>();

function getIrisTexture(eyeColor: string): THREE.CanvasTexture {
  const key = (eyeColor || '#3b2010').toLowerCase();
  const cached = sharedIrisTextureCache.get(key);
  if (cached) return cached;

  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const half = size * 0.5;
  const baseCol = new THREE.Color(key);
  const darkRim = baseCol.clone().multiplyScalar(0.32);
  const brightMid = baseCol.clone().lerp(new THREE.Color('#fde68a'), 0.22);

  // Outer warm sclera border
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, size, size);

  // Soft limbal shadow
  const limbal = ctx.createRadialGradient(half, half, half * 0.42, half, half, half * 0.92);
  limbal.addColorStop(0, `#${baseCol.getHexString()}`);
  limbal.addColorStop(0.76, `#${darkRim.getHexString()}`);
  limbal.addColorStop(0.92, '#1e293b');
  limbal.addColorStop(1, '#e2e8f0');
  ctx.fillStyle = limbal;
  ctx.beginPath();
  ctx.arc(half, half, half * 0.92, 0, Math.PI * 2);
  ctx.fill();

  // Radial iris fibers for realistic close-up iris depth
  for (let i = 0; i < 64; i++) {
    const ang = (i / 64) * Math.PI * 2;
    const isLight = i % 2 === 0;
    ctx.strokeStyle = isLight
      ? `rgba(${Math.round(brightMid.r * 255)}, ${Math.round(brightMid.g * 255)}, ${Math.round(brightMid.b * 255)}, 0.42)`
      : `rgba(${Math.round(darkRim.r * 255)}, ${Math.round(darkRim.g * 255)}, ${Math.round(darkRim.b * 255)}, 0.48)`;
    ctx.lineWidth = i % 3 === 0 ? 1.8 : 1.0;
    ctx.beginPath();
    ctx.moveTo(half + Math.cos(ang) * (half * 0.28), half + Math.sin(ang) * (half * 0.28));
    ctx.lineTo(half + Math.cos(ang + 0.03) * (half * 0.78), half + Math.sin(ang + 0.03) * (half * 0.78));
    ctx.stroke();
  }

  // Central pupil with soft limbal transition
  const pupilGrad = ctx.createRadialGradient(half, half, 0, half, half, half * 0.35);
  pupilGrad.addColorStop(0, '#020617');
  pupilGrad.addColorStop(0.84, '#020617');
  pupilGrad.addColorStop(1, 'rgba(2, 6, 23, 0)');
  ctx.fillStyle = pupilGrad;
  ctx.beginPath();
  ctx.arc(half, half, half * 0.35, 0, Math.PI * 2);
  ctx.fill();

  // Subtle baked corneal reflection arc for crisp close-up life
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.beginPath();
  ctx.arc(half * 0.78, half * 0.74, half * 0.11, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.userData = { ...(tex.userData || {}), isSharedTexture: true, isSharedGlbResource: true };
  sharedIrisTextureCache.set(key, tex);
  return tex;
}

function createSculptedHeadGeometry(
  faceShape: CustomDriverProfile['faceShape'] = 'oval'
): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.15, 28, 22);
  const pos = geo.attributes.position;
  const smoothstep = (edge0: number, edge1: number, x: number) => {
    const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  };

  const wScale = faceShape === 'angular' ? 0.89 : faceShape === 'broad' ? 1.01 : 0.92;
  const hScale = faceShape === 'angular' ? 1.07 : faceShape === 'broad' ? 1.0 : 1.05;
  const dScale = 1.03;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const nx = x / 0.15;
    const ny = y / 0.15;
    const nz = z / 0.15;

    x *= wScale;
    y *= hScale;
    z *= dScale;

    // Slight cranial fullness at parietal dome & flattened forehead slope
    if (ny > 0.05 && nz < 0.25) {
      const crownExpand = 0.005 * smoothstep(0.05, 0.65, ny);
      x += Math.sign(nx) * crownExpand;
      z -= crownExpand * 0.6;
    }
    if (ny > 0.38 && nz > 0.32) {
      const foreheadFlat = smoothstep(0.38, 0.85, ny) * smoothstep(0.32, 0.82, nz);
      z -= foreheadFlat * 0.0095;
    }

    // Brow ridge (superciliary arch) & glabella
    if (nz > 0.55) {
      const browY = Math.exp(-Math.pow((ny - 0.30) / 0.13, 2));
      const browX = Math.exp(-Math.pow(Math.abs(nx) / 0.48, 2));
      z += browY * browX * smoothstep(0.55, 0.85, nz) * 0.009;
    }

    // Recessed orbital eye sockets
    if (nz > 0.52) {
      const dLeft = Math.hypot((nx + 0.29) / 0.20, (ny - 0.15) / 0.16);
      const dRight = Math.hypot((nx - 0.29) / 0.20, (ny - 0.15) / 0.16);
      const orbitDepth = Math.max(Math.exp(-dLeft * dLeft * 1.4), Math.exp(-dRight * dRight * 1.4));
      z -= orbitDepth * smoothstep(0.52, 0.82, nz) * 0.012;
    }

    // Cheekbones (zygomatic fullness) + gentle temple hollows
    if (nz > 0.22) {
      const cheekY = Math.exp(-Math.pow((ny + 0.04) / 0.18, 2));
      const cheekX = Math.exp(-Math.pow((Math.abs(nx) - 0.44) / 0.20, 2));
      const cheekMask = cheekY * cheekX * smoothstep(0.22, 0.72, nz);
      x += Math.sign(nx) * cheekMask * 0.0085;
      z += cheekMask * 0.0065;

      const templeY = Math.exp(-Math.pow((ny - 0.16) / 0.22, 2));
      const templeX = smoothstep(0.68, 0.94, Math.abs(nx));
      const templeZ = smoothstep(0.15, 0.5, nz) * (1 - smoothstep(0.55, 0.85, nz));
      x -= Math.sign(nx) * templeY * templeX * templeZ * 0.006;
    }

    // Tapered jawline, angular jaw corner option & defined chin
    if (ny < -0.08) {
      const jawT = smoothstep(-0.08, -0.92, ny);
      const taperMax = faceShape === 'angular' ? 0.25 : faceShape === 'broad' ? 0.21 : 0.35;
      x *= 1 - jawT * taperMax;

      if (faceShape === 'angular') {
        const gonialAngle =
          Math.exp(-Math.pow((ny + 0.44) / 0.18, 2)) *
          Math.exp(-Math.pow((Math.abs(nx) - 0.56) / 0.22, 2)) *
          smoothstep(-0.2, 0.35, nz);
        x += Math.sign(nx) * gonialAngle * 0.0085;
      }

      if (nz > 0.18 && Math.abs(nx) < 0.45) {
        const chinT =
          smoothstep(-0.46, -0.86, ny) *
          (1 - smoothstep(0.12, 0.45, Math.abs(nx))) *
          smoothstep(0.18, 0.75, nz);
        z += chinT * (faceShape === 'angular' ? 0.016 : 0.012);
        y -= chinT * 0.009;
      }

      // Submental under-chin tuck toward neck
      if (ny < -0.64 && nz < 0.38) {
        const tuck = smoothstep(-0.64, -0.96, ny) * (1 - smoothstep(0.05, 0.38, nz));
        y += tuck * 0.016;
      }
    }

    // Subtle oral muzzle curvature so lips sit organically on face contour
    if (nz > 0.62 && Math.abs(nx) < 0.36 && ny > -0.58 && ny < -0.14) {
      const muzzleY = Math.exp(-Math.pow((ny + 0.35) / 0.16, 2));
      const muzzleX = Math.exp(-Math.pow(Math.abs(nx) / 0.24, 2));
      z += muzzleY * muzzleX * 0.0065;
    }

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

function createSculptedNoseGroup(
  skinMat: THREE.Material,
  shadowSkinMat: THREE.Material
): THREE.Group {
  const nose = new THREE.Group();
  const bridgeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.028, 0.002),
    new THREE.Vector3(0, 0.006, 0.013),
    new THREE.Vector3(0, -0.014, 0.022),
  ]);
  const bridgeGeo = new THREE.TubeGeometry(bridgeCurve, 8, 0.0092, 8, false);
  const bPos = bridgeGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    const py = bPos.getY(i);
    const widthScale = py > 0.01 ? 0.76 : 1.0;
    bPos.setX(i, bPos.getX(i) * widthScale);
  }
  bridgeGeo.computeVertexNormals();
  const bridgeMesh = new THREE.Mesh(bridgeGeo, skinMat);

  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.0128, 10, 8), skinMat);
  tip.scale.set(1.06, 0.88, 1.05);
  tip.position.set(0, -0.016, 0.022);

  [-0.0105, 0.0105].forEach((nx) => {
    const ala = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 8, 6), skinMat);
    ala.scale.set(0.82, 0.76, 1.05);
    ala.position.set(nx, -0.02, 0.013);
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 6, 5), shadowSkinMat);
    nostril.scale.set(1.0, 0.48, 1.2);
    nostril.position.set(nx * 0.65, -0.024, 0.016);
    nose.add(ala, nostril);
  });

  nose.add(bridgeMesh, tip);
  return nose;
}

function createDetailedEyeUnit(
  side: -1 | 1,
  eyeColor: string,
  skinMat: THREE.Material,
  browMat: THREE.Material,
  lidShadowMat: THREE.Material
): { group: THREE.Group; browMesh: THREE.Mesh; eyelidBlink: THREE.Group } {
  const group = new THREE.Group();

  const scleraMat = new THREE.MeshStandardMaterial({
    color: '#f8fafc',
    roughness: 0.16,
    metalness: 0.0,
    envMapIntensity: 0.9,
  });
  const irisMat = new THREE.MeshStandardMaterial({
    map: getIrisTexture(eyeColor),
    roughness: 0.22,
    metalness: 0.04,
    envMapIntensity: 0.6,
  });
  const corneaMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.05,
    metalness: 0.08,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    envMapIntensity: 1.1,
  });
  const catchlightMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: new THREE.Color('#ffffff'),
    emissiveIntensity: 0.35,
    roughness: 0.05,
    metalness: 0.0,
  });
  const lashMat = new THREE.MeshStandardMaterial({
    color: '#1c1512',
    roughness: 0.74,
    metalness: 0.02,
  });

  // Almond-contoured eyeball sclera (front pole at z = 0.0175 * 0.78 = 0.01365)
  const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.0175, 14, 10), scleraMat);
  sclera.scale.set(1.12, 0.84, 0.78);
  group.add(sclera);

  // Conformed spherical-patch iris/pupil resting cleanly proud of sclera (zero clipping/z-fighting)
  const irisGeo = new THREE.CircleGeometry(0.0094, 16);
  const irisPos = irisGeo.attributes.position;
  const rx = 0.0181 * 1.12;
  const ry = 0.0181 * 0.84;
  const rz = 0.0181 * 0.78;
  for (let i = 0; i < irisPos.count; i++) {
    const ix = irisPos.getX(i);
    const iy = irisPos.getY(i);
    const nx = ix / rx;
    const ny = iy / ry;
    const iz = rz * Math.sqrt(Math.max(0.02, 1 - nx * nx - ny * ny));
    irisPos.setZ(i, iz);
  }
  irisGeo.computeVertexNormals();
  const iris = new THREE.Mesh(irisGeo, irisMat);

  const cornea = new THREE.Mesh(
    new THREE.SphereGeometry(0.0112, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.44),
    corneaMat
  );
  cornea.rotation.x = Math.PI / 2;
  cornea.position.set(0, 0, 0.0082);

  const catchlight = new THREE.Mesh(new THREE.CircleGeometry(0.0016, 8), catchlightMat);
  catchlight.position.set(0.0028, 0.0025, 0.0148);
  group.add(iris, cornea, catchlight);

  // Animated upper eyelid blink shutter (rotates smoothly downward on blink)
  const eyelidBlink = new THREE.Group();
  const blinkDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.0184, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
    skinMat
  );
  blinkDome.scale.set(1.12, 0.85, 0.81);
  eyelidBlink.add(blinkDome);
  eyelidBlink.rotation.x = -Math.PI * 0.5; // Tucked cleanly inside upper socket by default
  group.add(eyelidBlink);

  // Curved organic upper eyelid + crease + subtle lash arch + lower lid contour
  const upperLidCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.0175 * side, -0.0018, 0.0045),
    new THREE.Vector3(-0.007 * side, 0.0082, 0.0138),
    new THREE.Vector3(0.008 * side, 0.0074, 0.0138),
    new THREE.Vector3(0.0175 * side, -0.0026, 0.0045),
  ]);
  const upperLid = new THREE.Mesh(
    new THREE.TubeGeometry(upperLidCurve, 10, 0.0038, 6, false),
    skinMat
  );
  const upperCrease = new THREE.Mesh(
    new THREE.TubeGeometry(upperLidCurve, 10, 0.0018, 6, false),
    lidShadowMat
  );
  upperCrease.position.set(0, 0.004, -0.0005);

  const lashLine = new THREE.Mesh(
    new THREE.TubeGeometry(upperLidCurve, 10, 0.0015, 6, false),
    lashMat
  );
  lashLine.position.set(0, -0.002, 0.0013);

  const lowerLidCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.0155 * side, -0.0038, 0.0045),
    new THREE.Vector3(0, -0.0082, 0.0132),
    new THREE.Vector3(0.0155 * side, -0.0042, 0.0045),
  ]);
  const lowerLid = new THREE.Mesh(
    new THREE.TubeGeometry(lowerLidCurve, 8, 0.0028, 6, false),
    skinMat
  );
  group.add(upperLid, upperCrease, lashLine, lowerLid);

  // Sculpted tapered eyebrow arch hugging supraorbital ridge (returned cleanly as browL/browR)
  const browCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.022 * side, -0.0015, 0.002),
    new THREE.Vector3(-0.006 * side, 0.0045, 0.0085),
    new THREE.Vector3(0.012 * side, 0.0036, 0.0072),
    new THREE.Vector3(0.024 * side, -0.0025, 0.0005),
  ]);
  const browGeo = new THREE.TubeGeometry(browCurve, 12, 0.0042, 6, false);
  const brPos = browGeo.attributes.position;
  for (let i = 0; i < brPos.count; i++) {
    const px = brPos.getX(i);
    const outerT = THREE.MathUtils.clamp((px * side + 0.022) / 0.046, 0, 1);
    const endFade = Math.sin(THREE.MathUtils.clamp(outerT, 0.04, 0.96) * Math.PI);
    const taper = (0.48 + 0.62 * endFade) * THREE.MathUtils.lerp(1.12, 0.54, outerT);
    const cy = brPos.getY(i);
    const cz = brPos.getZ(i);
    brPos.setY(i, cy * taper);
    brPos.setZ(i, cz * 0.72);
  }
  browGeo.computeVertexNormals();
  const browMesh = new THREE.Mesh(browGeo, browMat);
  browMesh.position.set(0, 0.024, 0.011);

  return { group, browMesh, eyelidBlink };
}

function createSculptedMouthGroup(lipBaseColor: string, creaseColor: string): THREE.Group {
  const mouth = new THREE.Group();
  const upperLipMat = new THREE.MeshStandardMaterial({
    color: lipBaseColor,
    roughness: 0.48,
    metalness: 0.01,
    envMapIntensity: 0.42,
  });
  const lowerLipMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(lipBaseColor).lerp(new THREE.Color('#d98a7a'), 0.2),
    roughness: 0.42,
    metalness: 0.01,
    envMapIntensity: 0.46,
  });
  const seamMat = new THREE.MeshStandardMaterial({
    color: creaseColor,
    roughness: 0.75,
  });

  // Tapered Cupid's bow upper lip embedded smoothly on oral contour
  const upperCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.024, -0.001, -0.0075),
    new THREE.Vector3(-0.0085, 0.0032, 0.0012),
    new THREE.Vector3(0, 0.0014, 0.0024),
    new THREE.Vector3(0.0085, 0.0032, 0.0012),
    new THREE.Vector3(0.024, -0.001, -0.0075),
  ]);
  const upperLipGeo = new THREE.TubeGeometry(upperCurve, 16, 0.0038, 8, false);
  const upPos = upperLipGeo.attributes.position;
  for (let i = 0; i < upPos.count; i++) {
    const cornerT = Math.min(1, Math.abs(upPos.getX(i)) / 0.024);
    const pinch = 1 - cornerT * cornerT * 0.52;
    upPos.setY(i, upPos.getY(i) * pinch);
  }
  upperLipGeo.computeVertexNormals();
  const upperLip = new THREE.Mesh(upperLipGeo, upperLipMat);
  upperLip.scale.set(1, 0.84, 0.76);

  // Fuller curved lower lip with soft corner taper
  const lowerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.021, -0.0018, -0.0065),
    new THREE.Vector3(-0.008, -0.0068, 0.0014),
    new THREE.Vector3(0, -0.0078, 0.0022),
    new THREE.Vector3(0.008, -0.0068, 0.0014),
    new THREE.Vector3(0.021, -0.0018, -0.0065),
  ]);
  const lowerLipGeo = new THREE.TubeGeometry(lowerCurve, 14, 0.0044, 8, false);
  const loPos = lowerLipGeo.attributes.position;
  for (let i = 0; i < loPos.count; i++) {
    const cornerT = Math.min(1, Math.abs(loPos.getX(i)) / 0.021);
    const pinch = 1 - cornerT * cornerT * 0.48;
    loPos.setY(i, loPos.getY(i) * pinch);
  }
  lowerLipGeo.computeVertexNormals();
  const lowerLip = new THREE.Mesh(lowerLipGeo, lowerLipMat);
  lowerLip.scale.set(1, 0.88, 0.78);

  const mouthSeam = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.023, -0.0016, -0.007),
        new THREE.Vector3(0, -0.0022, 0.001),
        new THREE.Vector3(0.023, -0.0016, -0.007),
      ]),
      12,
      0.0013,
      6,
      false
    ),
    seamMat
  );

  mouth.add(upperLip, lowerLip, mouthSeam);
  return mouth;
}

function buildDetailedHairMesh(
  hairStyle: CustomDriverProfile['hairStyle'],
  hairColor: string,
  hairMatInput?: THREE.Material,
  faceShape: CustomDriverProfile['faceShape'] = 'oval'
): THREE.Group {
  const hairGroup = new THREE.Group();
  hairGroup.name = 'headHairGroup';
  const hairMat =
    hairMatInput ||
    new THREE.MeshStandardMaterial({
      color: hairColor || '#261b14',
      roughness: 0.74,
      metalness: 0.04,
      normalMap: sharedHairDetails.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: sharedHairDetails.roughnessMap,
      envMapIntensity: 0.48,
    });

  const wScale = faceShape === 'angular' ? 0.89 : faceShape === 'broad' ? 1.01 : 0.92;
  const hScale = faceShape === 'angular' ? 1.07 : faceShape === 'broad' ? 1.0 : 1.05;
  const dScale = 1.03;
  const widthRatio = wScale / 0.92;
  const smoothstep = (edge0: number, edge1: number, x: number) => {
    const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  };

  // Anatomical scalp cap strictly clipped along forehead hairline, above ears, and nape
  const buildHairCap = (thickness: number, napeDrop = 0.36) => {
    const baseR = 0.15;
    const capGeo = new THREE.SphereGeometry(baseR, 34, 24, 0, Math.PI * 2, 0, Math.PI * 0.64);
    const p = capGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i);
      const vy = p.getY(i);
      const vz = p.getZ(i);
      const len = Math.hypot(vx, vy, vz) || baseR;
      const nx = vx / len;
      let ny = vy / len;
      const nz = vz / len;

      // Anatomical hairline floor: high above forehead & brows in front, clear of ears at sides
      const frontBlend = smoothstep(-0.08, 0.34, nz);
      const templeRecess = Math.exp(-Math.pow((Math.abs(nx) - 0.52) / 0.22, 2)) * 0.055;
      const foreheadNy = 0.58 + templeRecess;
      const sideAboveEarMask = smoothstep(0.54, 0.84, Math.abs(nx)) * (1 - smoothstep(0.14, 0.42, nz));
      const backNy = -napeDrop;
      const sideBackNy = THREE.MathUtils.lerp(backNy, 0.24, sideAboveEarMask);
      const minNy = THREE.MathUtils.lerp(sideBackNy, foreheadNy, frontBlend);

      let edgeProximity = 1.0;
      if (ny < minNy) {
        ny = minNy;
        edgeProximity = 0.15;
      } else {
        edgeProximity = smoothstep(minNy, minNy + 0.16, ny);
      }

      // Re-normalize on unit sphere after lifting front/ear vertices onto hairline contour
      const horizScale = Math.sqrt(Math.max(0.0, 1 - ny * ny));
      const horizLen = Math.hypot(nx, nz) || 1;
      const ux = (nx / horizLen) * horizScale;
      const uz = (nz / horizLen) * horizScale;

      // Match sculpted skull dimensions + subtle crown fullness, flush taper at hairline edge
      const radOut = thickness * (0.18 + 0.82 * edgeProximity);
      let x = ux * (baseR * wScale + radOut);
      let y = ny * (baseR * hScale + radOut);
      let z = uz * (baseR * dScale + radOut);

      // Follow head geometry's forehead flattening & parietal crown expansion so nothing juts over brow
      if (ny > 0.05 && uz < 0.25) {
        const crownExpand = 0.005 * smoothstep(0.05, 0.65, ny);
        x += Math.sign(ux) * crownExpand;
        z -= crownExpand * 0.6;
      }
      if (ny > 0.38 && uz > 0.32) {
        const foreheadFlat = smoothstep(0.38, 0.85, ny) * smoothstep(0.32, 0.82, uz);
        z -= foreheadFlat * 0.0095;
      }

      p.setXYZ(i, x, y, z);
    }
    capGeo.computeVertexNormals();
    const m = new THREE.Mesh(capGeo, hairMat);
    m.castShadow = true;
    return m;
  };

  // Sculpted sideburns (costeletas strictly in front of ears) and tapered nape collar hair (strictly rear -Z)
  const addSideburnsAndNape = (length: number) => {
    const sbX = 0.128 * widthRatio;
    [-sbX, sbX].forEach((sx) => {
      const sideCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.058, 0.036),
        new THREE.Vector3(0.001 * Math.sign(sx), 0.022, 0.033),
        new THREE.Vector3(-0.004 * Math.sign(sx), 0.022 - length * 0.62, 0.029),
      ]);
      const sb = new THREE.Mesh(new THREE.TubeGeometry(sideCurve, 8, 0.01, 7, false), hairMat);
      sb.scale.set(0.55, 1, 0.85);
      sb.position.set(sx, 0, 0);
      hairGroup.add(sb);
    });
    const nape = new THREE.Mesh(
      new THREE.CylinderGeometry(
        0.132 * widthRatio,
        0.114 * widthRatio,
        0.072,
        16,
        1,
        false,
        Math.PI * 0.7,
        Math.PI * 0.6
      ),
      hairMat
    );
    nape.position.set(0, -0.028, -0.03);
    hairGroup.add(nape);
  };

  if (hairStyle === 'buzz') {
    hairGroup.add(buildHairCap(0.0045, 0.28));
    addSideburnsAndNape(0.024);
    return hairGroup;
  }

  if (hairStyle === 'curly') {
    hairGroup.add(buildHairCap(0.0075, 0.36));
    addSideburnsAndNape(0.048);
    const curlCoords: [number, number, number, number][] = [
      [-0.072, 0.136, 0.074, 0.038],
      [-0.02, 0.146, 0.082, 0.042],
      [0.036, 0.144, 0.08, 0.04],
      [0.078, 0.13, 0.066, 0.036],
      [-0.122 * widthRatio, 0.104, 0.028, 0.036],
      [0.122 * widthRatio, 0.102, 0.026, 0.036],
      [-0.112 * widthRatio, 0.132, -0.03, 0.044],
      [-0.045, 0.16, -0.01, 0.048],
      [0.038, 0.158, -0.015, 0.048],
      [0.11 * widthRatio, 0.128, -0.032, 0.043],
      [-0.095 * widthRatio, 0.094, -0.102, 0.044],
      [-0.025, 0.115, -0.118, 0.046],
      [0.045, 0.112, -0.115, 0.045],
      [0.098 * widthRatio, 0.088, -0.098, 0.042],
      [-0.085 * widthRatio, 0.028, -0.128, 0.04],
      [0.0, 0.034, -0.136, 0.042],
      [0.085 * widthRatio, 0.028, -0.128, 0.04],
    ];
    curlCoords.forEach(([cx, cy, cz, cr], idx) => {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(cr, 10, 8), hairMat);
      puff.position.set(cx, cy, cz);
      puff.scale.set(1.0 + (idx % 2) * 0.12, 0.88, 1.05);
      puff.castShadow = true;
      hairGroup.add(puff);
    });
    return hairGroup;
  }

  if (hairStyle === 'swept') {
    hairGroup.add(buildHairCap(0.008, 0.38));
    addSideburnsAndNape(0.046);
    // Layered swept-back strands starting at forehead hairline across crown
    [-0.078, -0.04, 0.0, 0.04, 0.078].forEach((sx, idx) => {
      const crestH = idx === 2 ? 0.164 : Math.abs(idx - 2) === 1 ? 0.154 : 0.138;
      const sweepCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * 0.84 * widthRatio, 0.114, 0.092),
        new THREE.Vector3(sx * 0.96 * widthRatio, crestH, 0.032),
        new THREE.Vector3(sx * 1.04 * widthRatio, crestH - 0.024, -0.055),
        new THREE.Vector3(sx * 0.95 * widthRatio, 0.046, -0.128),
      ]);
      const lock = new THREE.Mesh(new THREE.TubeGeometry(sweepCurve, 14, 0.023, 8, false), hairMat);
      lock.scale.set(1.16, 1.0, 1.0);
      lock.castShadow = true;
      hairGroup.add(lock);
    });
    return hairGroup;
  }

  if (hairStyle === 'long') {
    hairGroup.add(buildHairCap(0.0085, 0.44));
    addSideburnsAndNape(0.055);
    // Flowing layered locks down the back & framing outside cheeks/ears
    [-0.095, -0.055, -0.018, 0.018, 0.055, 0.095].forEach((lx, idx) => {
      const flare = Math.sin(idx * 1.3) * 0.012;
      const tressCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(lx * 0.85 * widthRatio, 0.13, -0.01),
        new THREE.Vector3(lx * 1.08 * widthRatio, 0.06, -0.115),
        new THREE.Vector3((lx * 1.15 + flare) * widthRatio, -0.06, -0.132),
        new THREE.Vector3((lx * 1.1 + flare * 1.4) * widthRatio, -0.17, -0.112),
      ]);
      const tress = new THREE.Mesh(new THREE.TubeGeometry(tressCurve, 14, 0.032, 8, false), hairMat);
      tress.scale.set(1.15, 1.0, 0.82);
      tress.castShadow = true;
      hairGroup.add(tress);
    });
    // Side framing curtains tucked behind ears and draping past the jawline
    [-1, 1].forEach((side) => {
      const sideCurtain = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.098 * widthRatio, 0.126, 0.018),
        new THREE.Vector3(side * 0.138 * widthRatio, 0.058, -0.048),
        new THREE.Vector3(side * 0.144 * widthRatio, -0.015, -0.068),
        new THREE.Vector3(side * 0.136 * widthRatio, -0.115, -0.072),
      ]);
      hairGroup.add(new THREE.Mesh(new THREE.TubeGeometry(sideCurtain, 12, 0.024, 8, false), hairMat));
    });
    return hairGroup;
  }

  // 'short' (default): layered natural cropped locks starting strictly at upper forehead hairline
  hairGroup.add(buildHairCap(0.0075, 0.36));
  addSideburnsAndNape(0.038);
  [-0.07, -0.026, 0.018, 0.064].forEach((lx, idx) => {
    const frontCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3((lx - 0.008) * widthRatio, 0.148, -0.01),
      new THREE.Vector3((lx + 0.006) * widthRatio, 0.136 + (idx % 2) * 0.008, 0.052),
      new THREE.Vector3((lx + 0.016) * widthRatio, 0.114, 0.09),
    ]);
    const lock = new THREE.Mesh(new THREE.TubeGeometry(frontCurve, 10, 0.02, 8, false), hairMat);
    lock.scale.set(1.12, 1.0, 1.0);
    lock.castShadow = true;
    hairGroup.add(lock);
  });
  return hairGroup;
}

export interface SculptedCharacterGeoPack {
  torsoStandHigh: THREE.BufferGeometry;
  torsoStandMed: THREE.BufferGeometry;
  torsoStandLow: THREE.BufferGeometry;
  torsoCockpitHigh: THREE.BufferGeometry;
  torsoCockpitMed: THREE.BufferGeometry;
  torsoCockpitLow: THREE.BufferGeometry;
  upperArmHigh: THREE.BufferGeometry;
  upperArmCockpitHigh: THREE.BufferGeometry;
  upperArmMed: THREE.BufferGeometry;
  upperArmLow: THREE.BufferGeometry;
  forearmHigh: THREE.BufferGeometry;
  forearmCockpitHigh: THREE.BufferGeometry;
  forearmMed: THREE.BufferGeometry;
  forearmLow: THREE.BufferGeometry;
  thighHigh: THREE.BufferGeometry;
  thighMed: THREE.BufferGeometry;
  thighLow: THREE.BufferGeometry;
  calfHigh: THREE.BufferGeometry;
  calfMed: THREE.BufferGeometry;
  calfLow: THREE.BufferGeometry;
  jointCapHigh: THREE.BufferGeometry;
  jointCapMed: THREE.BufferGeometry;
  palmHigh: THREE.BufferGeometry;
  palmMed: THREE.BufferGeometry;
  palmLow: THREE.BufferGeometry;
  fingerHigh: THREE.BufferGeometry;
  thumbHigh: THREE.BufferGeometry;
  thumbMed: THREE.BufferGeometry;
}

let cachedSculptedCharGeoPack: SculptedCharacterGeoPack | null = null;

function createSculptedTorsoLathe(
  radialSegs: number,
  height: number,
  withFolds: boolean,
  compactLow = false
): THREE.BufferGeometry {
  const halfH = height * 0.5;
  const pts: THREE.Vector2[] = compactLow
    ? [
        new THREE.Vector2(0.01, -halfH - 0.01),
        new THREE.Vector2(0.16, -halfH),
        new THREE.Vector2(0.156, -halfH * 0.3),
        new THREE.Vector2(0.204, halfH * 0.58),
        new THREE.Vector2(0.088, halfH),
        new THREE.Vector2(0.01, halfH + 0.01),
      ]
    : [
        new THREE.Vector2(0.01, -halfH - 0.01),
        new THREE.Vector2(0.158, -halfH),
        new THREE.Vector2(0.172, -halfH * 0.72),
        new THREE.Vector2(0.154, -halfH * 0.36), // tapered athletic waist
        new THREE.Vector2(0.176, 0.0),
        new THREE.Vector2(0.206, halfH * 0.38), // pectorals / lats
        new THREE.Vector2(0.214, halfH * 0.68), // athletic upper chest & deltoid line
        new THREE.Vector2(0.162, halfH * 0.90), // natural trapezius / clavicle slope
        new THREE.Vector2(0.088, halfH),
        new THREE.Vector2(0.01, halfH + 0.01),
      ];
  const geo = new THREE.LatheGeometry(pts, radialSegs);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    const t = THREE.MathUtils.clamp((y + halfH) / height, 0, 1);
    const ang = Math.atan2(x, z);
    // Anatomical thorax cross-section (wider laterally, natural pectoral contour & spine groove)
    z *= 0.67;
    if (z > 0 && t > 0.52 && t < 0.88) {
      z += Math.sin(Math.abs(ang) * 2) * 0.009 * Math.sin(((t - 0.52) / 0.36) * Math.PI);
    }
    if (z < 0 && t > 0.25 && t < 0.85) {
      // Subtle spinal hollow along mid-upper back
      const spineMask = Math.exp(-Math.pow(x / 0.055, 2));
      z += spineMask * 0.006 * Math.sin(((t - 0.25) / 0.60) * Math.PI);
    }
    if (withFolds) {
      // Racing suit fabric folds (lateral tension creases at waist, ribs & diagonal shoulder drape)
      const waistMask = Math.exp(-Math.pow((t - 0.34) / 0.22, 2));
      const ribRipple = Math.sin(y * 44 + Math.cos(ang * 2) * 0.9) * 0.0038 * waistMask;
      const drapeFold = Math.sin(ang * 4 + y * 18) * 0.0024 * Math.sin(t * Math.PI);
      const scaleOut = 1 + ribRipple * 4.5 + drapeFold * 3.5;
      x *= scaleOut;
      z *= scaleOut;
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function createSculptedLimbLathe(
  radialSegs: number,
  length: number,
  rTop: number,
  rMid: number,
  rBottom: number,
  centerAtZero = true,
  withSleeveFolds = false,
  compactLow = false
): THREE.BufferGeometry {
  const half = length * 0.5;
  const pts: THREE.Vector2[] = compactLow
    ? [
        new THREE.Vector2(0.004, -half - 0.008),
        new THREE.Vector2(rBottom * 0.92, -half),
        new THREE.Vector2(rMid, 0),
        new THREE.Vector2(rTop * 0.92, half),
        new THREE.Vector2(0.004, half + 0.008),
      ]
    : [
        new THREE.Vector2(0.004, -half - 0.008),
        new THREE.Vector2(rBottom * 0.88, -half),
        new THREE.Vector2(rBottom, -half * 0.65),
        new THREE.Vector2(rMid, -half * 0.05),
        new THREE.Vector2(Math.max(rTop, rMid * 0.98), half * 0.48),
        new THREE.Vector2(rTop * 0.92, half),
        new THREE.Vector2(0.004, half + 0.008),
      ];
  const geo = new THREE.LatheGeometry(pts, radialSegs);
  if (withSleeveFolds) {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const t = THREE.MathUtils.clamp((y + half) / length, 0, 1);
      const ang = Math.atan2(x, z);
      const foldMask = Math.sin(t * Math.PI);
      const crease =
        (Math.sin(y * 58 + Math.cos(ang * 2) * 0.8) * 0.028 +
          Math.sin(ang * 3 + y * 24) * 0.016) *
        foldMask;
      pos.setXYZ(i, x * (1 + crease), y, z * (1 + crease));
    }
  }
  if (!centerAtZero) {
    geo.translate(0, -half, 0);
  }
  geo.computeVertexNormals();
  return geo;
}

export function getSculptedCharacterGeoPack(): SculptedCharacterGeoPack {
  if (cachedSculptedCharGeoPack) return cachedSculptedCharGeoPack;
  cachedSculptedCharGeoPack = {
    torsoStandHigh: createSculptedTorsoLathe(28, 0.48, true, false),
    torsoStandMed: createSculptedTorsoLathe(14, 0.48, false, false),
    torsoStandLow: createSculptedTorsoLathe(8, 0.48, false, true),
    torsoCockpitHigh: createSculptedTorsoLathe(28, 0.42, true, false),
    torsoCockpitMed: createSculptedTorsoLathe(14, 0.42, false, false),
    torsoCockpitLow: createSculptedTorsoLathe(8, 0.42, false, true),
    upperArmHigh: createSculptedLimbLathe(24, 0.24, 0.056, 0.054, 0.044, true, false, false),
    upperArmCockpitHigh: createSculptedLimbLathe(24, 0.24, 0.056, 0.054, 0.044, true, true, false),
    upperArmMed: createSculptedLimbLathe(12, 0.24, 0.056, 0.054, 0.044, true, false, false),
    upperArmLow: createSculptedLimbLathe(6, 0.24, 0.055, 0.052, 0.044, true, false, true),
    forearmHigh: createSculptedLimbLathe(24, 0.23, 0.047, 0.044, 0.034, true, false, false),
    forearmCockpitHigh: createSculptedLimbLathe(24, 0.23, 0.047, 0.044, 0.034, true, true, false),
    forearmMed: createSculptedLimbLathe(12, 0.23, 0.047, 0.044, 0.034, true, false, false),
    forearmLow: createSculptedLimbLathe(6, 0.23, 0.046, 0.042, 0.034, true, false, true),
    thighHigh: createSculptedLimbLathe(24, 0.36, 0.088, 0.082, 0.062, true, false, false),
    thighMed: createSculptedLimbLathe(12, 0.36, 0.088, 0.082, 0.062, true, false, false),
    thighLow: createSculptedLimbLathe(6, 0.36, 0.086, 0.078, 0.060, true, false, true),
    calfHigh: createSculptedLimbLathe(24, 0.36, 0.060, 0.066, 0.044, true, false, false),
    calfMed: createSculptedLimbLathe(12, 0.36, 0.060, 0.066, 0.044, true, false, false),
    calfLow: createSculptedLimbLathe(6, 0.36, 0.058, 0.062, 0.044, true, false, true),
    jointCapHigh: new THREE.SphereGeometry(1, 24, 12),
    jointCapMed: new THREE.SphereGeometry(1, 12, 8),
    palmHigh: new THREE.SphereGeometry(0.036, 24, 12),
    palmMed: new THREE.SphereGeometry(0.037, 12, 8),
    palmLow: new THREE.BoxGeometry(0.052, 0.066, 0.030),
    fingerHigh: new THREE.CapsuleGeometry(0.0074, 0.028, 4, 12),
    thumbHigh: new THREE.CapsuleGeometry(0.0086, 0.024, 4, 12),
    thumbMed: new THREE.CapsuleGeometry(0.0092, 0.024, 3, 8),
  };
  (Object.values(cachedSculptedCharGeoPack) as THREE.BufferGeometry[]).forEach((geo) => {
    geo.userData = { ...(geo.userData || {}), isSharedGlbResource: true, isSharedGeometry: true };
  });
  return cachedSculptedCharGeoPack;
}

/**
 * Builds an articulated 5-finger hand/glove assembly with High (palm + 4 fingers + thumb),
 * Medium (palm + thumb), and Low (single block) sub-groups for clean LOD switching.
 */
export function buildSculptedHandLodParts(opts: {
  side: -1 | 1;
  material: THREE.Material;
  fingerCurlX?: number;
  pointDown?: boolean;
}): {
  group: THREE.Group;
  highObjs: THREE.Object3D[];
  medObjs: THREE.Object3D[];
  lowObjs: THREE.Object3D[];
} {
  const pack = getSculptedCharacterGeoPack();
  const group = new THREE.Group();
  const dir = opts.pointDown ? -1 : 1;
  const curl = opts.fingerCurlX ?? (opts.pointDown ? 0.32 : 0.92);

  // High LOD: sculpted palm + 4 fingers + opposable thumb
  const highGroup = new THREE.Group();
  const palmH = new THREE.Mesh(pack.palmHigh, opts.material);
  palmH.scale.set(0.96, 1.08, 0.50);
  highGroup.add(palmH);

  const fingerSpecs = [
    { x: -0.021, scaleY: 0.92 },
    { x: -0.007, scaleY: 1.04 },
    { x: 0.0075, scaleY: 0.97 },
    { x: 0.021, scaleY: 0.80 },
  ];
  fingerSpecs.forEach((fs) => {
    const f = new THREE.Mesh(pack.fingerHigh, opts.material);
    f.scale.set(1, fs.scaleY, 0.96);
    f.position.set(fs.x, dir * 0.040, 0.008);
    f.rotation.x = dir > 0 ? curl : -curl;
    highGroup.add(f);
  });
  const thumbH = new THREE.Mesh(pack.thumbHigh, opts.material);
  thumbH.position.set(-opts.side * 0.032, dir * 0.006, 0.018);
  thumbH.rotation.set(dir > 0 ? 0.45 : -0.45, 0, opts.side * (dir > 0 ? 0.65 : -0.65));
  highGroup.add(thumbH);

  // Medium LOD: smoothed palm + thumb
  const medGroup = new THREE.Group();
  const palmM = new THREE.Mesh(pack.palmMed, opts.material);
  palmM.scale.set(0.95, 1.12, 0.54);
  const thumbM = new THREE.Mesh(pack.thumbMed, opts.material);
  thumbM.position.set(-opts.side * 0.030, dir * 0.006, 0.017);
  thumbM.rotation.set(dir > 0 ? 0.45 : -0.45, 0, opts.side * (dir > 0 ? 0.62 : -0.62));
  medGroup.add(palmM, thumbM);

  // Low LOD: single compact low-poly hand/glove mesh
  const lowMesh = new THREE.Mesh(pack.palmLow, opts.material);

  group.add(highGroup, medGroup, lowMesh);
  return {
    group,
    highObjs: [highGroup],
    medObjs: [medGroup],
    lowObjs: [lowMesh],
  };
}

export function buildCockpitHansAndHarnessLod(opts: {
  bodyScaleX: number;
  torsoReclineX: number;
  isModern: boolean;
  collarColor: string;
  harnessColor?: string;
}): {
  highGroup: THREE.Group;
  medGroup: THREE.Group;
} {
  const highGroup = new THREE.Group();
  const medGroup = new THREE.Group();

  const carbonMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    map: sharedCarbonDetails.map,
    normalMap: sharedCarbonDetails.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.36,
    metalness: 0.28,
  });
  const collarMat = new THREE.MeshStandardMaterial({
    color: opts.collarColor,
    normalMap: sharedSuitFabricDetails.normalMap,
    normalScale: new THREE.Vector2(0.3, 0.3),
    roughness: 0.46,
  });
  const beltMat = new THREE.MeshStandardMaterial({
    color: opts.harnessColor || '#dc2626',
    normalMap: sharedSuitFabricDetails.normalMap,
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughness: 0.62,
    metalness: 0.06,
  });
  const buckleMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    metalness: 0.88,
    roughness: 0.2,
  });

  // High LOD: Sculpted racing collar + Carbon HANS collar yoke + shoulder blades + rear tether straps
  const collarH = new THREE.Mesh(
    new THREE.CylinderGeometry(0.135, 0.168, 0.056, 26),
    collarMat
  );
  collarH.position.set(0, -0.028, opts.isModern ? -0.006 : 0.008);
  collarH.rotation.x = opts.torsoReclineX * 0.55;
  highGroup.add(collarH);

  const hansCollarH = new THREE.Mesh(
    new THREE.TorusGeometry(0.146, 0.022, 10, 28, Math.PI * 1.24),
    carbonMat
  );
  hansCollarH.rotation.set(Math.PI * 0.5 + opts.torsoReclineX * 0.5, 0, Math.PI * 0.88);
  hansCollarH.position.set(0, -0.005, opts.isModern ? -0.025 : -0.008);
  highGroup.add(hansCollarH);

  [-1, 1].forEach((side) => {
    const bladeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.115 * opts.bodyScaleX, -0.02, -0.03),
      new THREE.Vector3(side * 0.112 * opts.bodyScaleX, -0.07, 0.06),
      new THREE.Vector3(side * 0.105 * opts.bodyScaleX, -0.15, 0.10),
    ]);
    const blade = new THREE.Mesh(new THREE.TubeGeometry(bladeCurve, 12, 0.020, 10, false), carbonMat);
    blade.scale.set(1.3, 1.0, 0.5);
    highGroup.add(blade);

    const tetherCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.115, 0.01, -0.06),
      new THREE.Vector3(side * 0.128, 0.045, -0.045),
      new THREE.Vector3(side * 0.142, 0.065, -0.030),
    ]);
    const tether = new THREE.Mesh(
      new THREE.TubeGeometry(tetherCurve, 10, 0.0055, 8, false),
      beltMat
    );
    highGroup.add(tether);
  });

  // High LOD: Contoured 5-point racing harness (2 chest straps + 2 lap belts + sub-strap + 24-seg rotary buckle)
  [-1, 1].forEach((side) => {
    const shoulderStrapCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.108 * opts.bodyScaleX, -0.02, -0.02),
      new THREE.Vector3(side * 0.105 * opts.bodyScaleX, -0.09, 0.095),
      new THREE.Vector3(side * 0.072 * opts.bodyScaleX, -0.20, 0.105),
      new THREE.Vector3(side * 0.028, -0.275, 0.075),
    ]);
    const strap = new THREE.Mesh(
      new THREE.TubeGeometry(shoulderStrapCurve, 16, 0.017, 10, false),
      beltMat
    );
    strap.scale.set(1.25, 1.0, 0.45);
    highGroup.add(strap);

    const lapCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.15 * opts.bodyScaleX, -0.30, -0.02),
      new THREE.Vector3(side * 0.095 * opts.bodyScaleX, -0.295, 0.068),
      new THREE.Vector3(side * 0.026, -0.285, 0.082),
    ]);
    const lap = new THREE.Mesh(new THREE.TubeGeometry(lapCurve, 10, 0.014, 8, false), beltMat);
    lap.scale.set(1.0, 1.15, 0.55);
    highGroup.add(lap);
  });

  const subStrap = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.08, 0.016), beltMat);
  subStrap.position.set(0, -0.33, 0.084);
  const camlock = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.035, 0.016, 24), buckleMat);
  camlock.rotation.x = Math.PI * 0.42;
  camlock.position.set(0, -0.285, 0.092);
  const camlockCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.015, 0.020, 24),
    beltMat
  );
  camlockCore.rotation.x = Math.PI * 0.42;
  camlockCore.position.set(0, -0.285, 0.094);
  highGroup.add(subStrap, camlock, camlockCore);

  // Medium LOD: simplified 14-seg collar + flat chest straps + box buckle
  const collarM = new THREE.Mesh(
    new THREE.CylinderGeometry(0.135, 0.168, 0.056, 14),
    collarMat
  );
  collarM.position.set(0, -0.028, opts.isModern ? -0.006 : 0.008);
  collarM.rotation.x = opts.torsoReclineX * 0.55;
  const hansM = new THREE.Mesh(
    new THREE.TorusGeometry(0.146, 0.022, 6, 14, Math.PI * 1.15),
    carbonMat
  );
  hansM.rotation.set(Math.PI * 0.5 + opts.torsoReclineX * 0.5, 0, Math.PI * 0.92);
  hansM.position.set(0, -0.005, opts.isModern ? -0.025 : -0.008);
  medGroup.add(collarM, hansM);

  [-0.085 * opts.bodyScaleX, 0.085 * opts.bodyScaleX].forEach((bx) => {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.24, 0.016), beltMat);
    s.position.set(bx, -0.15, 0.092);
    s.rotation.x = opts.torsoReclineX * 0.65;
    medGroup.add(s);
  });
  const buckleM = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.056, 0.018), buckleMat);
  buckleM.position.set(0, -0.28, 0.09);
  medGroup.add(buckleM);

  return { highGroup, medGroup };
}

export function buildDetailedHelmetAssembly(opts: {
  shellMaterial: THREE.Material;
  chinColor: string;
  visorColor: string;
  visorOpacity: number;
  visorBrowColor: string;
  scale?: number;
  includeInteriorPads?: boolean;
  lodTier?: 'high' | 'medium' | 'low';
  materialTier?: CarMaterialTier;
}): {
  helmetGroup: THREE.Group;
  visorPivot: THREE.Group;
} {
  const helmetGroup = new THREE.Group();
  const s = opts.scale ?? 1.0;
  const tier = opts.lodTier ?? 'high';
  const matTier: CarMaterialTier = opts.materialTier ?? 'standard';

  const radialSegs = tier === 'high' ? 32 : tier === 'medium' ? 14 : 8;
  const heightSegs = tier === 'high' ? 26 : tier === 'medium' ? 10 : 6;

  // Sculpted aero dome with subtle rear ducktail & cheekbone flare
  const shellGeo = new THREE.SphereGeometry(
    0.205 * s,
    radialSegs,
    heightSegs,
    0,
    Math.PI * 2,
    0,
    Math.PI * (tier === 'low' ? 1.0 : 0.84)
  );
  if (tier !== 'low') {
    const sp = shellGeo.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      let x = sp.getX(i);
      let y = sp.getY(i);
      const z = sp.getZ(i);
      // Note: shell gets rotated by +PI/2 around Y so local -X faces +Z forward!
      const fwdRatio = THREE.MathUtils.clamp(-x / (0.205 * s), -1, 1);
      if (fwdRatio < -0.25 && y > -0.05 * s && y < 0.08 * s) {
        x -= (1 - Math.abs(y) / (0.12 * s)) * 0.016 * s;
      }
      if (y > 0.06 * s) {
        y *= 1.04;
      }
      sp.setXYZ(i, x, y, z);
    }
    shellGeo.computeVertexNormals();
  }
  const shell = new THREE.Mesh(shellGeo, opts.shellMaterial);
  shell.rotation.y = Math.PI / 2;
  shell.castShadow = tier !== 'low';
  helmetGroup.add(shell);

  const visorPivot = new THREE.Group();
  visorPivot.position.set(0, 0.024 * s, 0.01 * s);

  const visorMat = makeTieredMaterial(matTier, {
    color: new THREE.Color(opts.visorColor),
    roughness: 0.07,
    metalness: 0.16,
    transparent: true,
    opacity: opts.visorOpacity,
    clearcoat: tier === 'high' ? 0.94 : 0.4,
    clearcoatRoughness: 0.05,
    envMapIntensity: 0.95,
  });

  if (tier === 'low') {
    const visorLow = new THREE.Mesh(
      new THREE.CylinderGeometry(
        0.212 * s,
        0.212 * s,
        0.088 * s,
        8,
        1,
        false,
        -Math.PI * 0.34,
        Math.PI * 0.68
      ),
      visorMat
    );
    visorPivot.add(visorLow);
    helmetGroup.add(visorPivot);
    return { helmetGroup, visorPivot };
  }

  const rubberMat = makeTieredMaterial(matTier === 'lambert' ? 'lambert' : 'standard', {
    color: '#0f172a',
    roughness: 0.78,
    metalness: 0.06,
  });
  const chinMat = makeTieredMaterial(matTier, {
    color: opts.chinColor,
    roughness: 0.26,
    metalness: 0.14,
    clearcoat: tier === 'high' ? 0.72 : 0.35,
    clearcoatRoughness: 0.1,
    envMapIntensity: 0.68,
  });

  const chinSegs = tier === 'high' ? 26 : 12;
  const chinGuard = new THREE.Mesh(
    new THREE.CylinderGeometry(
      0.188 * s,
      0.198 * s,
      0.098 * s,
      chinSegs,
      1,
      false,
      -Math.PI * 0.46,
      Math.PI * 0.92
    ),
    chinMat
  );
  chinGuard.position.set(0, -0.072 * s, 0.028 * s);
  chinGuard.castShadow = tier === 'high';
  helmetGroup.add(chinGuard);

  const visorCurve = new THREE.Mesh(
    new THREE.CylinderGeometry(
      0.212 * s,
      0.212 * s,
      0.088 * s,
      chinSegs,
      1,
      false,
      -Math.PI * 0.34,
      Math.PI * 0.68
    ),
    visorMat
  );
  const visorBrow = new THREE.Mesh(
    new THREE.CylinderGeometry(
      0.214 * s,
      0.214 * s,
      0.024 * s,
      chinSegs,
      1,
      false,
      -Math.PI * 0.34,
      Math.PI * 0.68
    ),
    new THREE.MeshStandardMaterial({
      color: opts.visorBrowColor,
      roughness: 0.26,
      metalness: 0.1,
    })
  );
  visorBrow.position.y = 0.048 * s;
  visorPivot.add(visorCurve, visorBrow);

  if (tier === 'high') {
    const carbonTrimMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      map: sharedCarbonDetails.map,
      normalMap: sharedCarbonDetails.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.42,
      metalness: 0.25,
    });
    const hardwareMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      metalness: 0.86,
      roughness: 0.22,
    });

    const neckTrim = new THREE.Mesh(
      new THREE.TorusGeometry(0.184 * s, 0.014 * s, 8, 28),
      rubberMat
    );
    neckTrim.rotation.x = Math.PI / 2;
    neckTrim.position.set(0, -0.118 * s, 0.008 * s);

    const chinVentFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.088 * s, 0.036 * s, 0.032 * s),
      carbonTrimMat
    );
    chinVentFrame.position.set(0, -0.08 * s, 0.208 * s);
    const chinVentMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.068 * s, 0.02 * s, 0.016 * s),
      rubberMat
    );
    chinVentMesh.position.set(0, -0.08 * s, 0.219 * s);

    const upperSeal = new THREE.Mesh(
      new THREE.CylinderGeometry(
        0.208 * s,
        0.208 * s,
        0.014 * s,
        24,
        1,
        true,
        -Math.PI * 0.36,
        Math.PI * 0.72
      ),
      rubberMat
    );
    upperSeal.position.set(0, 0.072 * s, 0.004 * s);
    const lowerSeal = new THREE.Mesh(
      new THREE.CylinderGeometry(
        0.204 * s,
        0.204 * s,
        0.013 * s,
        24,
        1,
        true,
        -Math.PI * 0.36,
        Math.PI * 0.72
      ),
      rubberMat
    );
    lowerSeal.position.set(0, -0.025 * s, 0.014 * s);

    [-0.056 * s, 0.056 * s].forEach((vx) => {
      const scoop = new THREE.Mesh(
        new THREE.BoxGeometry(0.034 * s, 0.018 * s, 0.078 * s),
        carbonTrimMat
      );
      scoop.position.set(vx, 0.184 * s, 0.035 * s);
      scoop.rotation.x = 0.28;
      helmetGroup.add(scoop);
    });
    const rearSpoiler = new THREE.Mesh(
      new THREE.BoxGeometry(0.16 * s, 0.02 * s, 0.052 * s),
      carbonTrimMat
    );
    rearSpoiler.position.set(0, 0.055 * s, -0.202 * s);
    rearSpoiler.rotation.x = -0.35;

    [-1, 1].forEach((side) => {
      const pivotDisc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022 * s, 0.024 * s, 0.014 * s, 24),
        hardwareMat
      );
      pivotDisc.rotation.z = Math.PI / 2;
      pivotDisc.position.set(side * 0.202 * s, 0.024 * s, 0.02 * s);
      const hansPost = new THREE.Mesh(
        new THREE.CylinderGeometry(0.011 * s, 0.013 * s, 0.018 * s, 16),
        hardwareMat
      );
      hansPost.rotation.z = Math.PI / 2;
      hansPost.position.set(side * 0.175 * s, -0.095 * s, -0.065 * s);
      helmetGroup.add(pivotDisc, hansPost);
    });

    if (opts.includeInteriorPads) {
      [-0.12 * s, 0.12 * s].forEach((cx) => {
        const pad = new THREE.Mesh(new THREE.SphereGeometry(0.055 * s, 12, 10), rubberMat);
        pad.scale.set(0.55, 1.0, 1.15);
        pad.position.set(cx, -0.055 * s, 0.02 * s);
        helmetGroup.add(pad);
      });
    }

    helmetGroup.add(
      neckTrim,
      chinVentFrame,
      chinVentMesh,
      upperSeal,
      lowerSeal,
      rearSpoiler
    );

    const visorLockTab = new THREE.Mesh(
      new THREE.BoxGeometry(0.024 * s, 0.014 * s, 0.014 * s),
      hardwareMat
    );
    visorLockTab.position.set(0, -0.044 * s, 0.213 * s);
    visorPivot.add(visorLockTab);
  }

  helmetGroup.add(visorPivot);
  return { helmetGroup, visorPivot };
}

[
  sharedPaintDetails.map,
  sharedPaintDetails.normalMap,
  sharedPaintDetails.roughnessMap,
  sharedCarbonDetails.map,
  sharedCarbonDetails.normalMap,
  sharedCarbonDetails.roughnessMap,
  sharedSennaHelmetTex,
  sharedTireTextures.map,
  sharedTireTextures.bumpMap,
  sharedModernWheelCoverTex,
  sharedSteerDisplayTex,
  sharedBrazilFlagTex,
  sharedContactShadowOpenWheel,
  sharedContactShadowClosed,
  sharedContactShadowKart,
  sharedBrakeRotorTex,
  sharedSkinDetails.normalMap,
  sharedSkinDetails.roughnessMap,
  sharedHairDetails.normalMap,
  sharedHairDetails.roughnessMap,
  sharedSuitFabricDetails.normalMap,
  sharedSuitFabricDetails.roughnessMap,
].forEach((tex) => {
  tex.userData = { ...(tex.userData || {}), isSharedTexture: true, isSharedGlbResource: true };
});

export function getTireCompoundColor(compound: TireCompound): string {
  return (TYRE_COMPOUNDS[compound] || TYRE_COMPOUNDS.soft).color;
}

export function setCarTireCompoundVisual(
  components: CarMeshComponents,
  compound: TireCompound
) {
  const hex = getTireCompoundColor(compound);
  components.tireCompoundRings.forEach((ring) => {
    ring.visible = true;
    const mat = ring.material as THREE.MeshStandardMaterial;
    mat.color.set(hex);
    if (mat.emissive) {
      mat.emissive.set(hex);
      mat.emissiveIntensity = 0.16;
    }
  });
}

export const PIT_WHEEL_CORNER_OFFSETS: readonly [number, number, number, number] = [
  0.0,
  0.035,
  0.055,
  0.075,
];

export function getPitCornerProgress(serviceProgress: number, cornerIdx: number): number {
  const offset = PIT_WHEEL_CORNER_OFFSETS[cornerIdx] ?? 0;
  return THREE.MathUtils.clamp((serviceProgress - offset) / 0.82, 0, 1);
}

export function setCarWheelCompoundVisual(
  components: CarMeshComponents,
  wheelIndex: number,
  compound: TireCompound
) {
  const hex = getTireCompoundColor(compound);
  if (components.tireCompoundRings.length <= 4) {
    const ring = components.tireCompoundRings[wheelIndex];
    if (ring) {
      ring.visible = true;
      const mat = ring.material as THREE.MeshStandardMaterial;
      mat.color.set(hex);
      if (mat.emissive) {
        mat.emissive.set(hex);
        mat.emissiveIntensity = 0.18;
      }
    }
  } else {
    const startIdx = wheelIndex * 2;
    for (let i = startIdx; i <= startIdx + 1; i++) {
      const ring = components.tireCompoundRings[i];
      if (!ring) continue;
      ring.visible = true;
      const mat = ring.material as THREE.MeshStandardMaterial;
      mat.color.set(hex);
      if (mat.emissive) {
        mat.emissive.set(hex);
        mat.emissiveIntensity = 0.18;
      }
    }
  }
  const tireMesh = components.wheelMeshes[wheelIndex];
  if (tireMesh) {
    const tMat = tireMesh.material as THREE.MeshStandardMaterial;
    tMat.color.setRGB(1, 1, 1);
    tMat.roughness = 0.84;
    if (tMat.userData) {
      tMat.userData._lastWearQ = -1;
    }
  }
}

// --- Sculpted Aerodynamic Procedural Geometry Helpers ---

interface LoftStation {
  z: number;
  xCenter?: number;
  yBottom: number;
  yTop: number;
  halfWidthBottom: number;
  halfWidthMid: number;
  halfWidthTop: number;
  midRatio?: number; // 0..1 height ratio where halfWidthMid sits
  cockpitHalfWidth?: number; // If > 0, carves an open U-shaped cockpit recess on top
  cockpitFloorY?: number; // Recessed cockpit floor Y inside the tub
  uvV?: number; // Optional explicit V coordinate to preserve decal alignment when adding cockpit stations
}

/**
 * Generates a smooth, 3D lofted shell across Z stations with rounded automotive cross-sections
 * (curved tumblehome shoulders, recessed undercuts, tapered nose/tail, and optional open U-shaped cockpit tub).
 */
function createLoftedBodyGeo(stations: LoftStation[], ringSamples = 14): THREE.BufferGeometry {
  const hasCockpit = stations.some((s) => (s.cockpitHalfWidth ?? 0) > 0);
  const baseSamples = hasCockpit ? Math.max(48, ringSamples) : Math.max(8, ringSamples);
  const segs = hasCockpit
    ? Math.ceil(baseSamples / 16) * 16
    : baseSamples % 2 === 0
    ? baseSamples
    : baseSamples + 1;
  const cols = segs + 1;
  const rows = stations.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const evalOuter = (st: LoftStation, theta: number) => {
    const h = Math.max(0.005, st.yTop - st.yBottom);
    const midRatio = st.midRatio ?? 0.52;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    // yNorm in [0..1] from bottom to top
    const yNorm = 0.5 - 0.5 * cosT;
    let hw: number;
    if (yNorm <= midRatio) {
      const t = midRatio > 0 ? yNorm / midRatio : 0;
      const s = t * t * (3 - 2 * t);
      hw = THREE.MathUtils.lerp(st.halfWidthBottom, st.halfWidthMid, s);
    } else {
      const t = midRatio < 1 ? (yNorm - midRatio) / (1 - midRatio) : 1;
      const s = t * t * (3 - 2 * t);
      hw = THREE.MathUtils.lerp(st.halfWidthMid, st.halfWidthTop, s);
    }
    const sidePower = yNorm < 0.14 ? 0.55 : 0.72;
    const xSign = sinT >= 0 ? 1 : -1;
    const xOffset = xSign * Math.pow(Math.abs(sinT), sidePower) * hw;
    const y = st.yBottom + yNorm * h;
    return { xOffset, y };
  };

  // Join open cockpit coaming cleanly at theta = PI +/- 0.375*PI (c = 5/16*segs and 11/16*segs)
  const thetaRim = Math.PI * 0.375;

  for (let r = 0; r < rows; r++) {
    const st = stations[r];
    const xc = st.xCenter ?? 0;
    const vCoord = st.uvV ?? r / Math.max(1, rows - 1);
    const rawChw = st.cockpitHalfWidth ?? 0;
    const hasOpen = rawChw > 0;
    let rimX = 0;
    let rimY = st.yTop;
    let chw = 0;
    let floorY = st.yBottom + 0.04;
    if (hasOpen) {
      const rimPt = evalOuter(st, Math.PI - thetaRim);
      rimX = Math.abs(rimPt.xOffset);
      rimY = rimPt.y;
      chw = Math.min(rawChw, Math.max(0.02, rimX - 0.025));
      floorY = Math.max(
        st.yBottom + 0.03,
        Math.min(st.cockpitFloorY ?? st.yBottom + 0.06, st.yTop - 0.04)
      );
    }

    for (let c = 0; c <= segs; c++) {
      // Parametric cross-section angle around perimeter:
      // 0 = bottom center, PI/2 = right flank, PI = top center (or cockpit floor center), 3PI/2 = left flank
      const theta = (c / segs) * Math.PI * 2;
      const distFromTop = Math.abs(theta - Math.PI);
      let xOffset: number;
      let y: number;
      if (hasOpen && distFromTop < thetaRim) {
        const sign = theta <= Math.PI ? 1 : -1;
        // s = 1 at outer shoulder rim (rimX, rimY), s = 0 at cockpit floor center (0, floorY)
        const s = distFromTop / thetaRim;
        const innerFloorHalf = chw * 0.86;
        if (s >= 0.78) {
          // Rolled outer coaming shoulder -> crest at yTop -> inner cockpit lip at chw
          const u = (s - 0.78) / 0.22; // 0 = inner lip, 1 = outer rim
          xOffset = sign * THREE.MathUtils.lerp(chw, rimX, u);
          y = THREE.MathUtils.lerp(st.yTop - 0.008, rimY, u) + Math.sin(u * Math.PI) * 0.016;
        } else if (s >= 0.34) {
          // Inner cockpit wall descending from inner lip down to floor corner fillet
          const u = (s - 0.34) / 0.44; // 0 = floor corner, 1 = inner lip
          xOffset = sign * THREE.MathUtils.lerp(innerFloorHalf, chw, u);
          y = THREE.MathUtils.lerp(floorY + 0.024, st.yTop - 0.008, u);
        } else {
          // Recessed cockpit floor pan
          const u = s / 0.34; // 0 = center, 1 = floor corner
          xOffset = sign * innerFloorHalf * u;
          y = floorY + 0.024 * (u * u);
        }
      } else {
        const pt = evalOuter(st, theta);
        xOffset = pt.xOffset;
        y = pt.y;
      }

      positions.push(xc + xOffset, y, st.z);
      uvs.push(c / segs, vCoord);
    }
  }

  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < segs; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, b, d);
      indices.push(b, e, d);
    }
  }

  // Front & rear end-caps so shells remain watertight from low/cockpit angles
  const firstCenterIdx = positions.length / 3;
  const st0 = stations[0];
  positions.push(st0.xCenter ?? 0, (st0.yBottom + st0.yTop) * 0.5, st0.z);
  uvs.push(0.5, 0);
  for (let c = 0; c < segs; c++) {
    indices.push(firstCenterIdx, c + 1, c);
  }

  const lastCenterIdx = positions.length / 3;
  const stN = stations[rows - 1];
  const lastRowStart = (rows - 1) * cols;
  positions.push(stN.xCenter ?? 0, (stN.yBottom + stN.yTop) * 0.5, stN.z);
  uvs.push(0.5, 1);
  for (let c = 0; c < segs; c++) {
    indices.push(lastCenterIdx, lastRowStart + c, lastRowStart + c + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createEraProfileExtrude(
  points: [number, number][],
  width: number,
  bevel = 0.045,
  bevelSegments = 4
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  points.forEach(([z, y], idx) => {
    if (idx === 0) shape.moveTo(z, y);
    else shape.lineTo(z, y);
  });
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments,
    curveSegments: 16,
    steps: 1,
  });
  geo.translate(0, 0, -width * 0.5);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smooth lofted sidepod with genuine Coke-bottle taper, undercut floor channel,
 * and rounded aerodynamic shoulder — eliminates flat extruded side slabs.
 */
function createSculptedSidepodGeo(
  length: number,
  width: number,
  height: number,
  taperRatio = 0.58
): THREE.BufferGeometry {
  const hw = width * 0.5;
  const stations: LoftStation[] = [
    {
      z: -length * 0.5,
      yBottom: 0.02,
      yTop: height * Math.max(0.26, taperRatio * 0.45),
      halfWidthBottom: hw * 0.25,
      halfWidthMid: hw * Math.max(0.32, taperRatio * 0.52),
      halfWidthTop: hw * 0.14,
      midRatio: 0.45,
    },
    {
      z: -length * 0.2,
      yBottom: 0.01,
      yTop: height * 0.78,
      halfWidthBottom: hw * 0.55,
      halfWidthMid: hw * 0.84,
      halfWidthTop: hw * 0.48,
      midRatio: 0.5,
    },
    {
      z: length * 0.14,
      yBottom: 0.03,
      yTop: height * 0.98,
      halfWidthBottom: hw * 0.76,
      halfWidthMid: hw * 1.0,
      halfWidthTop: hw * 0.68,
      midRatio: 0.56,
    },
    {
      z: length * 0.42,
      yBottom: 0.06,
      yTop: height * 0.94,
      halfWidthBottom: hw * 0.66,
      halfWidthMid: hw * 0.96,
      halfWidthTop: hw * 0.62,
      midRatio: 0.6,
    },
    {
      z: length * 0.5,
      yBottom: 0.08,
      yTop: height * 0.82,
      halfWidthBottom: hw * 0.52,
      halfWidthMid: hw * 0.78,
      halfWidthTop: hw * 0.48,
      midRatio: 0.58,
    },
  ];
  return createLoftedBodyGeo(stations, 12);
}

/**
 * Smooth cambered airfoil wing with subtle spanwise sweep/dihedral and rounded tips.
 */
function createAirfoilWingGeo(
  span: number,
  chord: number,
  thickness: number,
  sweepZ = 0,
  archY = 0
): THREE.BufferGeometry {
  const spanSegs = 10;
  const profilePts = 10; // around camber loop
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let s = 0; s <= spanSegs; s++) {
    const uSpan = s / spanSegs; // 0..1 across -span/2..+span/2
    const xNorm = uSpan * 2 - 1; // -1..1
    const absX = Math.abs(xNorm);
    const x = xNorm * span * 0.5;
    const localChord = chord * (1 - Math.pow(absX, 3) * 0.12);
    const localThick = thickness * (1 - Math.pow(absX, 4) * 0.25);
    const zShift = -sweepZ * absX;
    const yShift = archY * (1 - xNorm * xNorm);

    for (let p = 0; p <= profilePts; p++) {
      const ang = (p / profilePts) * Math.PI * 2;
      const cz = Math.cos(ang); // +1 leading edge, -1 trailing edge
      const sz = Math.sin(ang);
      const zLocal = cz * localChord * 0.5;
      // NACA-like cambered top & concave underside
      const yLocal =
        sz >= 0
          ? sz * localThick * 1.1 + (1 - cz * cz) * localThick * 0.35
          : sz * localThick * 0.35 + (1 - cz * cz) * localThick * 0.15;

      positions.push(x, yLocal + yShift, zLocal + zShift);
      uvs.push(uSpan, p / profilePts);
    }
  }

  const cols = profilePts + 1;
  for (let s = 0; s < spanSegs; s++) {
    for (let p = 0; p < profilePts; p++) {
      const a = s * cols + p;
      const b = a + 1;
      const d = (s + 1) * cols + p;
      const e = d + 1;
      indices.push(a, d, b);
      indices.push(b, d, e);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted rounded lathe nosecone with elliptical squash and smooth tip cap
 */
function createSculptedNoseCone(
  length: number,
  radiusBase: number,
  radiusTip: number,
  squashY = 0.62
): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [new THREE.Vector2(0.001, 0)];
  const segs = 14;
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const r = THREE.MathUtils.lerp(radiusBase, radiusTip, Math.pow(u, 0.82));
    pts.push(new THREE.Vector2(Math.max(0.01, r), u * length));
  }
  pts.push(new THREE.Vector2(0.001, length + 0.015));
  const geo = new THREE.LatheGeometry(pts, 20);
  geo.rotateX(Math.PI / 2);
  geo.scale(1, squashY, 1);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Rounded crowned F1 / GT tire geometry with sculpted sidewall bulge and rim lip recess
 */
function createCrownedTireGeo(radius: number, width: number): THREE.LatheGeometry {
  const hw = width * 0.5;
  const rRim = radius * 0.58;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(rRim, -hw * 0.92),
    new THREE.Vector2(radius * 0.72, -hw * 0.99),
    new THREE.Vector2(radius * 0.89, -hw),
    new THREE.Vector2(radius * 0.985, -hw * 0.82),
    new THREE.Vector2(radius, -hw * 0.38),
    new THREE.Vector2(radius, hw * 0.38),
    new THREE.Vector2(radius * 0.985, hw * 0.82),
    new THREE.Vector2(radius * 0.89, hw),
    new THREE.Vector2(radius * 0.72, hw * 0.99),
    new THREE.Vector2(rRim, hw * 0.92),
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.rotateZ(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Stepped hollow-barrel racing alloy wheel rim (outer polished lip, recessed barrel, hub seat)
 */
function createSteppedRimBarrelGeo(radius: number, width: number, isLeft: boolean): THREE.LatheGeometry {
  const hw = width * 0.5;
  const dir = isLeft ? -1 : 1; // outer face direction
  const rOuter = radius * 0.595;
  const rLip = radius * 0.565;
  const rBarrel = radius * 0.505;
  const rHub = radius * 0.16;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(rOuter, dir * hw * 0.98),
    new THREE.Vector2(rLip, dir * hw * 1.01),
    new THREE.Vector2(rBarrel, dir * hw * 0.88),
    new THREE.Vector2(rBarrel, -dir * hw * 0.78),
    new THREE.Vector2(rOuter, -dir * hw * 0.84),
    new THREE.Vector2(rBarrel * 0.94, -dir * hw * 0.84),
    new THREE.Vector2(rBarrel * 0.88, dir * hw * 0.12),
    new THREE.Vector2(rHub, dir * hw * 0.25),
    new THREE.Vector2(0.01, dir * hw * 0.25),
  ];
  const geo = new THREE.LatheGeometry(pts, 24);
  geo.rotateZ(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a tapered aerodynamic suspension wishbone/pushrod strut connecting p1 to p2
 */
function createTubularStrut(
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  radius: number,
  mat: THREE.Material
): THREE.Mesh {
  const dir = p2.clone().sub(p1);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(radius * 0.82, radius * 1.05, len, 8);
  geo.scale(1.35, 1, 0.72); // aero carbon wishbone cross-section
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(p1).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return mesh;
}

/**
 * Builds a high-fidelity procedural Formula 1 race car (or 1970s Go-Kart) (+Z = forward, +Y = up).
 * Eliminates blocky boxes in favor of smooth beveled aerodynamics, sculpted sidepods, airfoils,
 * tubular suspension wishbones, crowned F1 tires, and a fully articulated driver face + hand rig.
 */
export function buildCar3D(
  character: CharacterDef,
  customization?: CarCustomization,
  customDriver?: CustomDriverProfile,
  buildOptions?: { isPlayerCar?: boolean; carIndex?: number }
): CarMeshComponents {
  const root = new THREE.Group();
  root.name = `f1_car_${character.id}`;

  const chassisGroup = new THREE.Group();
  const detailLodGroup = new THREE.Group();
  chassisGroup.add(detailLodGroup);
  root.add(chassisGroup);

  const primaryHex = customization?.primaryColor || character.color;
  const secondaryHex = customization?.secondaryColor || character.secondaryColor;
  const wingHex = customization?.wingColor || secondaryHex;
  const numberStr = customization?.carNumber || character.carNumber || '12';
  const liveryPattern = customization?.liveryPattern || character.liveryPattern || 'classic';
  const careerUpgradeLevel = Math.max(
    0,
    Math.min(4, Math.round(customization?.careerUpgradeLevel ?? 0))
  );
  const isHistoricEraCar =
    character.carModelType === 'kart' ||
    character.carModelType === 'toleman' ||
    character.carModelType === 'lotus' ||
    character.carModelType === 'mp4' ||
    character.carModelType === 'williams';
  const isFF1600Car = character.id === 'senna_ff1600' || character.eraChassisVariant === 'ff1600';
  const isF3Car = character.id === 'senna_f3' || character.eraChassisVariant === 'f3';
  const isMp4_5Car =
    character.id === 'senna_mp4_5' ||
    character.id === 'senna_mp4_5b' ||
    character.eraChassisVariant === 'mp4_5';
  const isMp4_6Car = character.id === 'senna_mp4_6' || character.eraChassisVariant === 'mp4_6';
  const isMp4_8Car = character.id === 'senna_mp4_8' || character.eraChassisVariant === 'mp4_8';
  const rimHex =
    customization?.rimColor ||
    (character.carModelType === 'lotus'
      ? '#eab308'
      : character.carModelType === 'williams'
      ? '#d4a024'
      : character.carModelType === 'mp4'
      ? '#334155'
      : '#cbd5e1');
  const tireWallCompound: TireCompound = customization?.tireWallColor || 'soft';
  const tireWallHex =
    !isHistoricEraCar || customization?.tireWallColor
      ? getTireCompoundColor(tireWallCompound)
      : '#d6d3d1';
  const wingStyle = customization?.wingStyle || 'standard';
  const teamLivery = resolveTeamLivery(character, customization);
  const teamReuseKey = getTeamTextureReuseKey(teamLivery);
  const sponsorLabel =
    customization?.sponsorText?.trim() ||
    character.sponsorText?.trim() ||
    teamLivery.sponsors.primary;

  const isMobileLambert = activeCarVisualProfile.carMaterialTier === 'lambert';
  const carTier: CarMaterialTier = isMobileLambert
    ? 'lambert'
    : buildOptions?.isPlayerCar === true
    ? 'physical'
    : 'standard';
  const auxTier: CarMaterialTier = isMobileLambert ? 'lambert' : 'standard';

  const bodyBaseCc = careerUpgradeLevel >= 4 ? 1.0 : 0.96;
  const bodyBaseCcRough = careerUpgradeLevel >= 4 ? 0.042 : 0.052;
  const bodyMat = makeTieredMaterial(carTier, {
    color: new THREE.Color(primaryHex),
    map: sharedPaintDetails.map,
    normalMap: sharedPaintDetails.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: sharedPaintDetails.roughnessMap,
    roughness: 0.92,
    metalness: careerUpgradeLevel >= 4 ? 0.16 : 0.12,
    clearcoat: activeCarVisualProfile.carClearcoat ? bodyBaseCc : 0,
    clearcoatRoughness: activeCarVisualProfile.carClearcoat ? bodyBaseCcRough : 0.24,
    clearcoatNormalMap: sharedPaintDetails.normalMap,
    clearcoatNormalScale: new THREE.Vector2(0.16, 0.16),
    ior: activeCarVisualProfile.carClearcoat ? 1.54 : 1.48,
    specularIntensity: 1.0,
    envMapIntensity: careerUpgradeLevel >= 4 ? 0.90 : 0.84,
    transparent: false,
    opacity: 1,
    depthWrite: true,
    side: THREE.DoubleSide,
  });
  bodyMat.userData = {
    carMaterialRole: 'paint',
    baseClearcoat: bodyBaseCc,
    baseClearcoatRoughness: bodyBaseCcRough,
    clearcoatEnabled: activeCarVisualProfile.carClearcoat,
  };

  const secMat = makeTieredMaterial(carTier, {
    color: new THREE.Color(secondaryHex),
    map: sharedPaintDetails.map,
    normalMap: sharedPaintDetails.normalMap,
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughnessMap: sharedPaintDetails.roughnessMap,
    roughness: 0.94,
    metalness: 0.10,
    clearcoat: activeCarVisualProfile.carClearcoat ? 0.92 : 0,
    clearcoatRoughness: activeCarVisualProfile.carClearcoat ? 0.065 : 0.24,
    clearcoatNormalMap: sharedPaintDetails.normalMap,
    clearcoatNormalScale: new THREE.Vector2(0.15, 0.15),
    ior: activeCarVisualProfile.carClearcoat ? 1.53 : 1.48,
    specularIntensity: 1.0,
    envMapIntensity: 0.78,
    transparent: false,
    opacity: 1,
    depthWrite: true,
    side: THREE.DoubleSide,
  });
  secMat.userData = {
    carMaterialRole: 'paint',
    baseClearcoat: 0.92,
    baseClearcoatRoughness: 0.065,
    clearcoatEnabled: activeCarVisualProfile.carClearcoat,
  };

  const wingMat = makeTieredMaterial(carTier, {
    color: new THREE.Color(wingHex),
    map: sharedPaintDetails.map,
    normalMap: sharedPaintDetails.normalMap,
    normalScale: new THREE.Vector2(0.38, 0.38),
    roughnessMap: sharedPaintDetails.roughnessMap,
    roughness: 0.96,
    metalness: 0.12,
    clearcoat: activeCarVisualProfile.carClearcoat ? 0.88 : 0,
    clearcoatRoughness: activeCarVisualProfile.carClearcoat ? 0.075 : 0.24,
    ior: activeCarVisualProfile.carClearcoat ? 1.52 : 1.48,
    envMapIntensity: 0.74,
    transparent: false,
    opacity: 1,
    depthWrite: true,
    side: THREE.DoubleSide,
  });
  wingMat.userData = {
    carMaterialRole: 'paint',
    baseClearcoat: 0.88,
    baseClearcoatRoughness: 0.075,
    clearcoatEnabled: activeCarVisualProfile.carClearcoat,
  };

  const bodyMaterials: TieredSurfaceMat[] = [bodyMat, secMat, wingMat];

  const carbonMat = makeTieredMaterial(carTier, {
    map: sharedCarbonDetails.map,
    normalMap: sharedCarbonDetails.normalMap,
    normalScale: new THREE.Vector2(0.60, 0.60),
    roughnessMap: sharedCarbonDetails.roughnessMap,
    roughness: activeCarVisualProfile.satinCarbon ? 0.84 : 0.72,
    metalness: activeCarVisualProfile.satinCarbon ? 0.14 : 0.10,
    clearcoat: activeCarVisualProfile.satinCarbon ? 0.26 : 0,
    clearcoatRoughness: activeCarVisualProfile.satinCarbon ? 0.44 : 0.50,
    sheen: activeCarVisualProfile.satinCarbon ? 0.28 : 0,
    sheenRoughness: 0.52,
    sheenColor: new THREE.Color('#64748b'),
    envMapIntensity: activeCarVisualProfile.satinCarbon ? 0.62 : 0.44,
    transparent: false,
    opacity: 1,
    depthWrite: true,
    side: THREE.DoubleSide,
  });
  carbonMat.userData = {
    carMaterialRole: 'carbon',
  };

  const darkTrimMat = makeTieredMaterial(auxTier, {
    color: '#0f172a',
    roughness: 0.68,
    metalness: 0.14,
    envMapIntensity: 0.45,
    transparent: false,
    opacity: 1,
    depthWrite: true,
    side: THREE.DoubleSide,
  });

  const chromeMat = makeTieredMaterial(auxTier, {
    color: '#cbd5e1',
    roughness: 0.24,
    metalness: 0.80,
    envMapIntensity: 0.72,
    transparent: false,
    opacity: 1,
    depthWrite: true,
    side: THREE.DoubleSide,
  });

  const titaniumMat = makeTieredMaterial(auxTier, {
    color: '#94a3b8',
    roughness: 0.30,
    metalness: 0.76,
    envMapIntensity: 0.68,
    transparent: false,
    opacity: 1,
    depthWrite: true,
    side: THREE.DoubleSide,
  });

  const goldMat = makeTieredMaterial(carTier, {
    color: '#d99b16',
    roughness: 0.26,
    metalness: 0.76,
    clearcoat: 0.42,
    clearcoatRoughness: 0.16,
    envMapIntensity: 0.72,
    transparent: false,
    opacity: 1,
    depthWrite: true,
    side: THREE.DoubleSide,
  });

  const tireMatFront = makeTieredMaterial(auxTier, {
    map: sharedTireTextures.map,
    bumpMap: sharedTireTextures.bumpMap,
    bumpScale: 0.036,
    color: new THREE.Color('#ffffff'),
    roughness: 0.86,
    metalness: 0.04,
  });
  const tireMatRear = tireMatFront.clone();

  const rimMat = makeTieredMaterial(auxTier, {
    color: new THREE.Color(rimHex),
    roughness: 0.26,
    metalness: 0.74,
    envMapIntensity: 0.72,
  });

  const brakeMat = makeTieredMaterial(auxTier, {
    color: new THREE.Color('#450a0a'),
    emissive: new THREE.Color('#991b1b'),
    emissiveIntensity: 0.16,
    roughness: 0.22,
    metalness: 0.10,
  });
  const headlightMat = makeTieredMaterial(auxTier, {
    color: new THREE.Color('#fef9c3'),
    emissive: new THREE.Color('#fff7cc'),
    emissiveIntensity: 2.35,
    roughness: 0.16,
    metalness: 0.05,
  });

  const isKart = character.carModelType === 'kart';
  const isMp4Livery = character.carModelType === 'mp4';
  const isWilliams = character.carModelType === 'williams';
  const isModern = character.carModelType === 'modern';
  const isToleman = character.carModelType === 'toleman';
  const isLotus = character.carModelType === 'lotus';
  const isClosedGT =
    character.carModelType === 'gt3' ||
    character.carModelType === 'gt4' ||
    character.carModelType === 'supercar' ||
    character.carModelType === 'touring';
  const isProto =
    character.carModelType === 'prototype' ||
    character.carModelType === 'endurance';
  const isClosedCockpit = isClosedGT || isProto;

  // 0. Composite Ground Contact Shadow Plane (clipped silhouette cutout for body + 4 tires + wings)
  const shadowVariant: ContactShadowVariant = isKart
    ? 'kart'
    : isClosedCockpit
    ? 'closed'
    : 'openwheel';
  const shadowFootprint = getContactShadowFootprint(shadowVariant);
  const shadowGeo = new THREE.PlaneGeometry(shadowFootprint.width, shadowFootprint.length);
  shadowGeo.rotateX(-Math.PI / 2);
  const contactShadowTex =
    shadowVariant === 'kart'
      ? sharedContactShadowKart
      : shadowVariant === 'closed'
      ? sharedContactShadowClosed
      : sharedContactShadowOpenWheel;
  const contactShadow = new THREE.Mesh(
    shadowGeo,
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.94,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    })
  );
  contactShadow.position.set(0, 0.022, 0);
  contactShadow.renderOrder = 4;
  contactShadow.visible = activeCarVisualProfile.contactShadow;
  contactShadow.userData.isContactShadow = true;
  contactShadow.userData.skipAO = true;
  root.add(contactShadow);

  const scuffOverlayMeshes: THREE.Mesh[] = [];
  const scuffMat = new THREE.MeshStandardMaterial({
    color: '#1c1917',
    roughness: 0.96,
    metalness: 0.05,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });

  const headLights: THREE.Mesh[] = [];
  const brakeLights: THREE.Mesh[] = [];

  const frontWingGroup = new THREE.Group();
  let frontWingLeftPlate: THREE.Mesh = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.56), bodyMat);
  let frontWingRightPlate: THREE.Mesh = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.56), bodyMat);
  let frontWingFlap: THREE.Mesh = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.05, 0.22), bodyMat);
  const rearWingGroup = new THREE.Group();
  let rearWingLeftPlate: THREE.Mesh | null = null;
  let rearWingRightPlate: THREE.Mesh | null = null;

  if (isKart) {
    // === 1970s SCULPTED BRAZILIAN RACING GO-KART ===
    [-0.36, 0.36].forEach((rx) => {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.78, 12), chromeMat);
      rail.rotation.x = Math.PI / 2;
      rail.position.set(rx, 0.14, 0.06);
      chassisGroup.add(rail);
    });
    [-0.62, 0.18, 0.55, 0.88].forEach((cz) => {
      const cross = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.78, 12), chromeMat);
      cross.rotation.z = Math.PI / 2;
      cross.position.set(0, 0.14, cz);
      chassisGroup.add(cross);
    });

    // Tubular front nerf bumper loop
    const frontBumper = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.022, 8, 16, Math.PI),
      chromeMat
    );
    frontBumper.rotation.x = Math.PI / 2;
    frontBumper.position.set(0, 0.15, 0.86);
    chassisGroup.add(frontBumper);

    const floorPan = new THREE.Mesh(
      createLoftedBodyGeo(
        [
          { z: -0.62, yBottom: 0.11, yTop: 0.145, halfWidthBottom: 0.28, halfWidthMid: 0.29, halfWidthTop: 0.27 },
          { z: 0.2, yBottom: 0.11, yTop: 0.145, halfWidthBottom: 0.29, halfWidthMid: 0.3, halfWidthTop: 0.28 },
          { z: 0.84, yBottom: 0.12, yTop: 0.15, halfWidthBottom: 0.21, halfWidthMid: 0.22, halfWidthTop: 0.19 },
        ],
        10
      ),
      carbonMat
    );
    chassisGroup.add(floorPan);

    // Sculpted wraparound Nassau front fairing + steering column + pedals (number + 80s sponsor baked into cached texture)
    const nassauMat = createIntegratedPaintMaterial(
      bodyMat,
      primaryHex,
      (ctx, sz) => {
        stampNumberRoundelOnBody(ctx, sz, 0.5, 0.36, 0.21, 0.33, numberStr);
        drawLiveryEmblem(
          ctx,
          teamLivery.emblem,
          0.5 * sz,
          (1 - 0.68) * sz,
          sz * 0.04,
          secondaryHex,
          teamLivery.colors.accent
        );
        stampSponsorBannerOnBody(
          ctx,
          sz,
          0.5,
          0.84,
          Math.PI,
          0.34,
          0.11,
          teamLivery.sponsors.primary,
          secondaryHex,
          false
        );
      },
      `${teamReuseKey}|kart|${numberStr}`,
      512
    );
    bodyMaterials.push(nassauMat);
    const nassau = new THREE.Mesh(
      createLoftedBodyGeo(
        [
          { z: 0.42, yBottom: 0.22, yTop: 0.49, halfWidthBottom: 0.17, halfWidthMid: 0.2, halfWidthTop: 0.14 },
          { z: 0.68, yBottom: 0.19, yTop: 0.45, halfWidthBottom: 0.18, halfWidthMid: 0.21, halfWidthTop: 0.14 },
          { z: 0.94, yBottom: 0.17, yTop: 0.29, halfWidthBottom: 0.14, halfWidthMid: 0.17, halfWidthTop: 0.11 },
          { z: 1.02, yBottom: 0.18, yTop: 0.24, halfWidthBottom: 0.08, halfWidthMid: 0.1, halfWidthTop: 0.06 },
        ],
        12
      ),
      nassauMat
    );
    nassau.castShadow = true;
    chassisGroup.add(nassau);

    const steerColumn = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.44, 10), chromeMat);
    steerColumn.position.set(0, 0.42, 0.52);
    steerColumn.rotation.x = 0.72;
    const fuelTank = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.09, 0.24, 14), darkTrimMat);
    fuelTank.position.set(-0.08, 0.24, 0.38);
    fuelTank.rotation.x = Math.PI / 2;
    chassisGroup.add(steerColumn, fuelTank);

    [-0.46, 0.46].forEach((sx) => {
      const pod = new THREE.Mesh(createSculptedSidepodGeo(0.78, 0.19, 0.16, 0.65), secMat);
      pod.position.set(sx, 0.12, 0.02);
      chassisGroup.add(pod);
    });

    // Detailed 2-stroke finned kart engine, airbox, expansion chamber exhaust & rear brake disc
    const crankcase = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.22), titaniumMat);
    crankcase.position.set(0.32, 0.21, -0.34);
    chassisGroup.add(crankcase);
    for (let f = 0; f < 4; f++) {
      const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.014, 14), chromeMat);
      fin.position.set(0.32, 0.29 + f * 0.032, -0.34);
      chassisGroup.add(fin);
    }
    const airbox = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.22, 12), darkTrimMat);
    airbox.rotation.x = Math.PI / 2;
    airbox.position.set(0.32, 0.36, -0.18);
    const engineExhaust = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.062, 0.56, 12),
      titaniumMat
    );
    engineExhaust.rotation.x = Math.PI / 2;
    engineExhaust.position.set(0.32, 0.34, -0.66);
    chassisGroup.add(airbox, engineExhaust);

    const rearAxle = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1.32, 12), chromeMat);
    rearAxle.rotation.z = Math.PI / 2;
    rearAxle.position.set(0, 0.2, -0.66);
    const rearDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.022, 18),
      new THREE.MeshStandardMaterial({
        map: sharedBrakeRotorTex,
        metalness: 0.72,
        roughness: 0.34,
        envMapIntensity: 0.65,
      })
    );
    rearDisc.rotation.z = Math.PI / 2;
    rearDisc.position.set(-0.22, 0.2, -0.66);
    chassisGroup.add(rearAxle, rearDisc);

    // Contoured racing bucket seat
    const seatShell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.21, 0.4, 18, 1, false, Math.PI * 0.62, Math.PI * 0.76),
      darkTrimMat
    );
    seatShell.position.set(0, 0.34, -0.18);
    seatShell.rotation.x = -0.24;
    chassisGroup.add(seatShell);

    const kartScuff = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.09, 0.56), scuffMat);
    kartScuff.position.set(0, 0.25, 0.72);
    chassisGroup.add(kartScuff);
    scuffOverlayMeshes.push(kartScuff);

    frontWingGroup.visible = false;
    chassisGroup.add(frontWingGroup);
  } else if (isClosedGT) {
    // === CLOSED-WHEEL GT3 / GT4 / SUPERCAR / TOURING CAR ===
    const isSupercar = character.carModelType === 'supercar';
    const isTouring = character.carModelType === 'touring';
    const isGT4 = character.carModelType === 'gt4';

    const gtFloor = new THREE.Mesh(
      createLoftedBodyGeo(
        [
          { z: -2.24, yBottom: 0.115, yTop: 0.175, halfWidthBottom: 0.94, halfWidthMid: 0.97, halfWidthTop: 0.95 },
          { z: 0.0, yBottom: 0.115, yTop: 0.175, halfWidthBottom: 0.96, halfWidthMid: 0.99, halfWidthTop: 0.96 },
          { z: 2.18, yBottom: 0.115, yTop: 0.165, halfWidthBottom: 0.9, halfWidthMid: 0.94, halfWidthTop: 0.88 },
        ],
        10
      ),
      carbonMat
    );
    gtFloor.castShadow = true;
    gtFloor.receiveShadow = true;
    chassisGroup.add(gtFloor);

    // Lofted curved GT lower bodywork with flared fenders & sculpted mid-waist
    const hoodTop = isSupercar ? 0.56 : isTouring ? 0.68 : 0.62;
    const beltY = isSupercar ? 0.78 : isTouring ? 0.92 : 0.85;
    const gtBodyGeo = createLoftedBodyGeo(
      [
        { z: -2.18, yBottom: 0.18, yTop: beltY - 0.04, halfWidthBottom: 0.86, halfWidthMid: 0.93, halfWidthTop: 0.82, uvV: 0 },
        { z: -1.42, yBottom: 0.17, yTop: beltY + 0.04, halfWidthBottom: 0.92, halfWidthMid: 0.99, halfWidthTop: 0.86, uvV: 1 / 6 },
        { z: -0.35, yBottom: 0.17, yTop: beltY + 0.01, halfWidthBottom: 0.89, halfWidthMid: 0.93, halfWidthTop: 0.8, uvV: 2 / 6 },
        { z: -0.26, yBottom: 0.17, yTop: beltY + 0.01, halfWidthBottom: 0.89, halfWidthMid: 0.93, halfWidthTop: 0.8, cockpitHalfWidth: 0.44, cockpitFloorY: 0.24, uvV: 0.35 },
        { z: 0.22, yBottom: 0.17, yTop: beltY - 0.02, halfWidthBottom: 0.9, halfWidthMid: 0.94, halfWidthTop: 0.81, cockpitHalfWidth: 0.44, cockpitFloorY: 0.24, uvV: 0.42 },
        { z: 0.58, yBottom: 0.17, yTop: beltY - 0.05, halfWidthBottom: 0.9, halfWidthMid: 0.95, halfWidthTop: 0.82, cockpitHalfWidth: 0.4, cockpitFloorY: 0.26, uvV: 0.48 },
        { z: 0.72, yBottom: 0.17, yTop: beltY - 0.06, halfWidthBottom: 0.9, halfWidthMid: 0.95, halfWidthTop: 0.83, uvV: 3 / 6 },
        { z: 1.54, yBottom: 0.17, yTop: hoodTop + 0.04, halfWidthBottom: 0.91, halfWidthMid: 0.96, halfWidthTop: 0.8, uvV: 4 / 6 },
        { z: 2.06, yBottom: 0.18, yTop: hoodTop - 0.14, halfWidthBottom: 0.83, halfWidthMid: 0.87, halfWidthTop: 0.68, uvV: 5 / 6 },
        { z: 2.22, yBottom: 0.18, yTop: 0.34, halfWidthBottom: 0.68, halfWidthMid: 0.72, halfWidthTop: 0.54, uvV: 1 },
      ],
      16
    );
    const gtBodyMat = createIntegratedPaintMaterial(bodyMat, primaryHex, (ctx, sz) => {
      stampNumberRoundelOnBody(ctx, sz, 0.5, 0.65, 0.115, 0.135, numberStr);
      if (sponsorLabel) {
        const spBg = new THREE.Color(primaryHex);
        const spLum = 0.299 * spBg.r + 0.587 * spBg.g + 0.114 * spBg.b;
        const spTextCol = spLum > 0.58 ? '#0f172a' : '#f8fafc';
        stampSponsorBannerOnBody(ctx, sz, 0.25, 0.395, Math.PI / 2, 0.155, 0.055, sponsorLabel, spTextCol, true);
        stampSponsorBannerOnBody(ctx, sz, 0.75, 0.395, -Math.PI / 2, 0.155, 0.055, sponsorLabel, spTextCol, true);
      }
    });
    bodyMaterials.push(gtBodyMat);
    const gtBody = new THREE.Mesh(gtBodyGeo, gtBodyMat);
    gtBody.castShadow = true;
    gtBody.receiveShadow = true;
    chassisGroup.add(gtBody);

    // Sculpted roof & smoked polycarbonate cabin greenhouse (clear visibility for cockpit cam + driver)
    const roofPeak = isSupercar ? 1.12 : isTouring ? 1.28 : 1.19;
    const canopyMat = makeTieredMaterial(carTier, {
      color: '#0f172a',
      metalness: 0.10,
      roughness: 0.10,
      clearcoat: 0.68,
      clearcoatRoughness: 0.08,
      envMapIntensity: 0.65,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    const canopyGeo = createLoftedBodyGeo(
      [
        { z: -1.45, yBottom: beltY - 0.02, yTop: beltY + 0.08, halfWidthBottom: 0.72, halfWidthMid: 0.66, halfWidthTop: 0.48 },
        { z: -0.78, yBottom: beltY - 0.02, yTop: roofPeak, halfWidthBottom: 0.72, halfWidthMid: 0.65, halfWidthTop: 0.5 },
        { z: 0.22, yBottom: beltY - 0.02, yTop: roofPeak - 0.01, halfWidthBottom: 0.73, halfWidthMid: 0.66, halfWidthTop: 0.51 },
        { z: 0.96, yBottom: hoodTop + 0.02, yTop: hoodTop + 0.14, halfWidthBottom: 0.72, halfWidthMid: 0.66, halfWidthTop: 0.52 },
      ],
      14
    );
    const canopyMesh = new THREE.Mesh(canopyGeo, canopyMat);
    chassisGroup.add(canopyMesh);

    // Painted roof panel + A/C pillars + interior roll-cage bar + roof scoop
    const roofPanel = new THREE.Mesh(
      createLoftedBodyGeo(
        [
          { z: -0.82, yBottom: roofPeak - 0.03, yTop: roofPeak + 0.025, halfWidthBottom: 0.52, halfWidthMid: 0.5, halfWidthTop: 0.42 },
          { z: 0.22, yBottom: roofPeak - 0.035, yTop: roofPeak + 0.02, halfWidthBottom: 0.53, halfWidthMid: 0.51, halfWidthTop: 0.43 },
        ],
        10
      ),
      bodyMat
    );
    const roofStripe = new THREE.Mesh(
      new THREE.BoxGeometry(isTouring ? 0.38 : 0.28, 0.03, 0.88),
      isSupercar ? carbonMat : secMat
    );
    roofStripe.position.set(0, roofPeak + 0.02, -0.26);
    chassisGroup.add(roofPanel, roofStripe);

    if (!isTouring) {
      const roofScoop = new THREE.Mesh(createSculptedSidepodGeo(0.56, 0.24, 0.09, 0.55), carbonMat);
      roofScoop.position.set(0, roofPeak + 0.015, -0.42);
      chassisGroup.add(roofScoop);
    }

    // A-pillar frames & interior roll-cage hoop (in detailLodGroup)
    [-0.58, 0.58].forEach((px) => {
      detailLodGroup.add(
        createTubularStrut(
          new THREE.Vector3(px * 1.18, hoodTop + 0.06, 0.92),
          new THREE.Vector3(px * 0.86, roofPeak - 0.01, 0.24),
          0.022,
          carbonMat
        ),
        createTubularStrut(
          new THREE.Vector3(px * 0.86, roofPeak - 0.02, -0.45),
          new THREE.Vector3(px * 1.1, beltY, -1.25),
          0.02,
          darkTrimMat
        )
      );
    });

    // Sculpted wheel arch flares, carbon side skirts, fender louvers & aero GT mirrors
    [-0.95, 0.95].forEach((sx) => {
      const skirt = new THREE.Mesh(
        createAirfoilWingGeo(0.14, 2.38, 0.045),
        carbonMat
      );
      skirt.rotation.y = Math.PI / 2;
      skirt.position.set(sx * 0.98, 0.16, 0.02);

      const archF = new THREE.Mesh(
        new THREE.TorusGeometry(0.41, 0.048, 8, 16, Math.PI),
        secMat
      );
      archF.rotation.y = Math.PI / 2;
      archF.position.set(sx * 0.92, 0.36, 1.48);

      const archR = new THREE.Mesh(
        new THREE.TorusGeometry(0.43, 0.052, 8, 16, Math.PI),
        secMat
      );
      archR.rotation.y = Math.PI / 2;
      archR.position.set(sx * 0.93, 0.38, -1.32);

      // Side air intake blades behind doors
      const sideBlade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 0.56), darkTrimMat);
      sideBlade.position.set(sx * 0.96, 0.52, -0.52);
      sideBlade.rotation.y = sx < 0 ? 0.08 : -0.08;
      chassisGroup.add(skirt, archF, archR, sideBlade);

      // Aero GT door mirrors
      const mStalk = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.024, 0.05), carbonMat);
      mStalk.position.set(sx * 0.82, beltY - 0.04, 0.58);
      const mCap = new THREE.Mesh(createSculptedNoseCone(0.15, 0.055, 0.025, 0.68), bodyMat);
      mCap.rotation.y = Math.PI;
      mCap.position.set(sx * 0.9, beltY - 0.02, 0.64);
      detailLodGroup.add(mStalk, mCap);
    });

    // Front recessed grille + rear diffuser channels
    const frontGrille = new THREE.Mesh(
      new THREE.BoxGeometry(isTouring ? 1.16 : 1.04, 0.16, 0.08),
      darkTrimMat
    );
    frontGrille.position.set(0, 0.29, 2.18);
    chassisGroup.add(frontGrille);
    for (let df = -3; df <= 3; df++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.13, 0.32), carbonMat);
      fin.position.set(df * 0.22, 0.19, -2.14);
      detailLodGroup.add(fin);
    }

    // Livery Stripes (Hood number & door sponsor graphics are baked directly onto gtBody texture)
    if (liveryPattern === 'racing_stripes' || liveryPattern === 'classic') {
      [-0.14, 0.14].forEach((lx) => {
        const hoodLine = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.02, 1.05), secMat);
        hoodLine.position.set(lx, hoodTop + 0.015, 1.48);
        hoodLine.rotation.x = 0.16;
        chassisGroup.add(hoodLine);
      });
    } else if (liveryPattern === 'arrow' || liveryPattern === 'split') {
      [-0.95, 0.95].forEach((sx) => {
        const doorStripe = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 1.48), secMat);
        doorStripe.position.set(sx, 0.54, 0.05);
        chassisGroup.add(doorStripe);
      });
    }

    // Front Splitter + Diveplane Canards mapped to frontWingGroup
    frontWingGroup.position.set(0, 0.14, 2.24);
    chassisGroup.add(frontWingGroup);
    const splitterMesh = new THREE.Mesh(
      createAirfoilWingGeo(1.96, isTouring ? 0.36 : 0.48, 0.04, 0.06),
      carbonMat
    );
    frontWingGroup.add(splitterMesh);
    frontWingFlap = new THREE.Mesh(
      createAirfoilWingGeo(1.86, 0.22, 0.035, 0.04),
      wingMat
    );
    frontWingFlap.position.set(0, 0.05, -0.08);
    frontWingLeftPlate = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.16, 0.42), secMat);
    frontWingLeftPlate.position.set(-0.96, 0.08, -0.02);
    frontWingRightPlate = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.16, 0.42), secMat);
    frontWingRightPlate.position.set(0.96, 0.08, -0.02);
    frontWingGroup.add(frontWingFlap, frontWingLeftPlate, frontWingRightPlate);

    if (!isGT4 && !isTouring) {
      [-0.86, 0.86].forEach((cx) => {
        const canard = new THREE.Mesh(createAirfoilWingGeo(0.26, 0.14, 0.02), carbonMat);
        canard.position.set(cx, 0.17, -0.14);
        canard.rotation.z = cx < 0 ? 0.25 : -0.25;
        frontWingGroup.add(canard);
      });
    }

    // GT Swan-Neck Wing or Active Supercar Aero Wing
    rearWingGroup.position.set(0, 0.85, -2.0);
    chassisGroup.add(rearWingGroup);
    if (isSupercar) {
      const activeWing = new THREE.Mesh(
        createAirfoilWingGeo(1.76, 0.34, 0.045, 0.06, 0.03),
        carbonMat
      );
      activeWing.position.set(0, 0.07, -0.02);
      activeWing.rotation.x = -0.2;
      [-0.36, 0.36].forEach((px) => {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.18, 0.14), chromeMat);
        strut.position.set(px, -0.01, 0.04);
        rearWingGroup.add(strut);
      });
      rearWingGroup.add(activeWing);
    } else {
      const rwSpan = isGT4 ? 1.74 : 1.9;
      const rwHeight = (isGT4 ? 1.1 : isTouring ? 1.15 : 1.24) - 0.85;
      [-0.42, 0.42].forEach((px) => {
        const pylon = new THREE.Mesh(
          createEraProfileExtrude(
            [
              [-0.14, -0.2],
              [0.12, -0.2],
              [0.06, 0.22],
              [-0.12, 0.22],
            ],
            0.032,
            0.006,
            2
          ),
          carbonMat
        );
        pylon.position.set(px, rwHeight - 0.16, 0);
        rearWingGroup.add(pylon);
      });
      const gtWing = new THREE.Mesh(
        createAirfoilWingGeo(rwSpan, 0.36, 0.048, 0.04, 0.025),
        wingMat
      );
      gtWing.position.set(0, rwHeight, -0.08);
      gtWing.rotation.x = wingStyle === 'high_downforce' ? -0.3 : -0.18;
      gtWing.castShadow = true;
      const endPlateGeo = createEraProfileExtrude(
        [
          [-0.24, -0.18],
          [0.24, -0.16],
          [0.18, 0.18],
          [-0.24, 0.2],
        ],
        0.034,
        0.008,
        2
      );
      const eL = new THREE.Mesh(endPlateGeo, secMat);
      const eR = new THREE.Mesh(endPlateGeo, secMat);
      eL.position.set(-rwSpan * 0.5, rwHeight - 0.03, -0.08);
      eR.position.set(rwSpan * 0.5, rwHeight - 0.03, -0.08);
      rearWingLeftPlate = eL;
      rearWingRightPlate = eR;
      rearWingGroup.add(gtWing, eL, eR);
    }

    // Scuff Overlays
    const hoodScuff = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 1.0), scuffMat);
    hoodScuff.position.set(0, 0.62, 1.45);
    chassisGroup.add(hoodScuff);
    scuffOverlayMeshes.push(hoodScuff);

    // Recessed Polycarbonate GT Headlights with LED Blades + Full-Width Tailbar + Exhausts
    [-0.64, 0.64].forEach((hx) => {
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.1), darkTrimMat);
      bezel.position.set(hx, hoodTop - 0.12, 2.08);
      bezel.rotation.y = hx < 0 ? 0.22 : -0.22;
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.055, 0.06), headlightMat);
      hl.position.set(hx, hoodTop - 0.12, 2.11);
      hl.rotation.y = hx < 0 ? 0.22 : -0.22;
      chassisGroup.add(bezel, hl);
      headLights.push(hl);
    });
    const tailBezel = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.11, 0.05), darkTrimMat);
    tailBezel.position.set(0, beltY - 0.18, -2.16);
    const rearBar = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.06, 0.05), brakeMat);
    rearBar.position.set(0, beltY - 0.18, -2.18);
    chassisGroup.add(tailBezel, rearBar);
    brakeLights.push(rearBar);

    const pipeOffsets = isSupercar ? [-0.42, -0.26, 0.26, 0.42] : [-0.38, 0.38];
    pipeOffsets.forEach((ex) => {
      const pipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.048, 0.054, 0.22, 12).rotateX(Math.PI / 2),
        titaniumMat
      );
      pipe.position.set(ex, 0.25, -2.18);
      chassisGroup.add(pipe);
    });
  } else if (isProto) {
    // === LE MANS LMP / HYPERCAR ENDURANCE PROTOTYPE ===
    const isEnduranceLMH = character.carModelType === 'endurance';
    const protoFloor = new THREE.Mesh(
      createLoftedBodyGeo(
        [
          { z: -2.28, yBottom: 0.11, yTop: 0.16, halfWidthBottom: 0.96, halfWidthMid: 0.98, halfWidthTop: 0.95 },
          { z: 0.0, yBottom: 0.11, yTop: 0.16, halfWidthBottom: 0.97, halfWidthMid: 0.99, halfWidthTop: 0.96 },
          { z: 2.24, yBottom: 0.11, yTop: 0.155, halfWidthBottom: 0.91, halfWidthMid: 0.95, halfWidthTop: 0.9 },
        ],
        10
      ),
      carbonMat
    );
    protoFloor.castShadow = true;
    protoFloor.receiveShadow = true;
    chassisGroup.add(protoFloor);

    // Sculpted central teardrop LMP / Hypercar fuselage
    const spineGeo = createLoftedBodyGeo(
      [
        { z: -2.2, yBottom: 0.16, yTop: 0.66, halfWidthBottom: 0.44, halfWidthMid: 0.4, halfWidthTop: 0.22, uvV: 0 },
        { z: -1.45, yBottom: 0.16, yTop: 0.88, halfWidthBottom: 0.48, halfWidthMid: 0.46, halfWidthTop: 0.28, uvV: 0.2 },
        { z: -0.58, yBottom: 0.16, yTop: 1.06, halfWidthBottom: 0.5, halfWidthMid: 0.48, halfWidthTop: 0.34, uvV: 0.4 },
        { z: -0.28, yBottom: 0.16, yTop: 0.86, halfWidthBottom: 0.49, halfWidthMid: 0.47, halfWidthTop: 0.35, uvV: 0.46 },
        { z: -0.20, yBottom: 0.16, yTop: 0.78, halfWidthBottom: 0.49, halfWidthMid: 0.47, halfWidthTop: 0.36, cockpitHalfWidth: 0.27, cockpitFloorY: 0.24, uvV: 0.48 },
        { z: 0.20, yBottom: 0.16, yTop: 0.76, halfWidthBottom: 0.48, halfWidthMid: 0.46, halfWidthTop: 0.36, cockpitHalfWidth: 0.27, cockpitFloorY: 0.24, uvV: 0.56 },
        { z: 0.58, yBottom: 0.16, yTop: 0.75, halfWidthBottom: 0.47, halfWidthMid: 0.45, halfWidthTop: 0.34, cockpitHalfWidth: 0.24, cockpitFloorY: 0.26, uvV: 0.64 },
        { z: 0.66, yBottom: 0.16, yTop: 0.76, halfWidthBottom: 0.47, halfWidthMid: 0.45, halfWidthTop: 0.31, uvV: 0.66 },
        { z: 1.25, yBottom: 0.16, yTop: 0.62, halfWidthBottom: 0.44, halfWidthMid: 0.42, halfWidthTop: 0.24, uvV: 0.8 },
        { z: 2.18, yBottom: 0.16, yTop: 0.42, halfWidthBottom: 0.4, halfWidthMid: 0.36, halfWidthTop: 0.18, uvV: 1 },
      ],
      16
    );
    const spineMat = createIntegratedPaintMaterial(bodyMat, primaryHex, (ctx, sz) => {
      stampNumberRoundelOnBody(ctx, sz, 0.5, 0.9, 0.2, 0.095, numberStr);
    });
    bodyMaterials.push(spineMat);
    const spineMesh = new THREE.Mesh(spineGeo, spineMat);
    spineMesh.castShadow = true;
    chassisGroup.add(spineMesh);

    // Roof snorkel + Dorsal Le Mans Shark Fin
    const roofSnorkel = new THREE.Mesh(createSculptedSidepodGeo(0.55, 0.2, 0.13, 0.65), carbonMat);
    roofSnorkel.position.set(0, 1.01, -0.56);
    const protoFin = new THREE.Mesh(
      createEraProfileExtrude(
        [
          [-2.08, 0.68],
          [-1.96, 1.18],
          [-0.68, 1.18],
          [-0.68, 0.78],
        ],
        0.036,
        0.008,
        2
      ),
      secMat
    );
    chassisGroup.add(roofSnorkel, protoFin);

    // Sculpted front/rear wheel-pod fenders + undercut sidepods (with integrated sponsor livery) + louver vents
    let podMidMatL: TieredSurfaceMat | null = null;
    let podMidMatR: TieredSurfaceMat | null = null;
    if (sponsorLabel) {
      const spBg = new THREE.Color(secondaryHex);
      const spLum = 0.299 * spBg.r + 0.587 * spBg.g + 0.114 * spBg.b;
      const spTextCol = spLum > 0.58 ? '#0f172a' : '#f8fafc';
      podMidMatL = createIntegratedPaintMaterial(secMat, secondaryHex, (ctx, sz) => {
        stampSponsorBannerOnBody(ctx, sz, 0.75, 0.54, -Math.PI / 2, 0.36, 0.135, sponsorLabel, spTextCol, true);
      });
      podMidMatR = createIntegratedPaintMaterial(secMat, secondaryHex, (ctx, sz) => {
        stampSponsorBannerOnBody(ctx, sz, 0.25, 0.54, Math.PI / 2, 0.36, 0.135, sponsorLabel, spTextCol, true);
      });
      bodyMaterials.push(podMidMatL, podMidMatR);
    }

    [-0.72, 0.72].forEach((px) => {
      const podFront = new THREE.Mesh(
        createSculptedSidepodGeo(1.72, 0.5, 0.46, 0.58),
        isEnduranceLMH ? secMat : bodyMat
      );
      podFront.position.set(px, 0.16, 1.22);
      podFront.castShadow = true;
      const podMid = new THREE.Mesh(
        createSculptedSidepodGeo(2.2, 0.42, 0.35, 0.62),
        px < 0 ? (podMidMatL ?? secMat) : (podMidMatR ?? secMat)
      );
      podMid.position.set(px * 0.92, 0.16, -0.32);
      podMid.castShadow = true;
      const podRear = new THREE.Mesh(createSculptedSidepodGeo(1.38, 0.5, 0.48, 0.54), bodyMat);
      podRear.position.set(px, 0.16, -1.34);
      chassisGroup.add(podFront, podMid, podRear);

      // Front fender top aero louver vents
      for (let lv = 0; lv < 3; lv++) {
        const louver = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.018, 0.055), darkTrimMat);
        louver.position.set(px, 0.61, 1.48 - lv * 0.12);
        detailLodGroup.add(louver);
      }
    });

    // Smoked LMP teardrop canopy + center windshield wiper strut
    const lmpCanopy = new THREE.Mesh(
      new THREE.SphereGeometry(0.5, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.58),
      makeTieredMaterial(carTier, {
        color: '#090d16',
        metalness: 0.10,
        roughness: 0.10,
        clearcoat: 0.68,
        clearcoatRoughness: 0.08,
        envMapIntensity: 0.65,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
      })
    );
    lmpCanopy.scale.set(1.02, 0.86, 2.02);
    lmpCanopy.position.set(0, 0.72, 0.05);
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.016, 0.38), darkTrimMat);
    wiper.position.set(0, 0.96, 0.78);
    wiper.rotation.x = 0.42;
    chassisGroup.add(lmpCanopy, wiper);

    // Front Splitter & Aero Bridge
    frontWingGroup.position.set(0, 0.14, 2.28);
    chassisGroup.add(frontWingGroup);
    const lmpSplitter = new THREE.Mesh(
      createAirfoilWingGeo(1.94, 0.48, 0.04, 0.06),
      carbonMat
    );
    frontWingGroup.add(lmpSplitter);
    frontWingFlap = new THREE.Mesh(createAirfoilWingGeo(1.76, 0.22, 0.03, 0.04), wingMat);
    frontWingFlap.position.set(0, 0.05, -0.1);
    frontWingLeftPlate = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.2, 0.44), secMat);
    frontWingLeftPlate.position.set(-0.95, 0.1, 0);
    frontWingRightPlate = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.2, 0.44), secMat);
    frontWingRightPlate.position.set(0.95, 0.1, 0);
    frontWingGroup.add(frontWingFlap, frontWingLeftPlate, frontWingRightPlate);

    // Wide LMP Dual-Element Rear Wing + Sculpted Endplates + Rear Diffuser Strakes
    for (let df = -3; df <= 3; df++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.14, 0.34), carbonMat);
      fin.position.set(df * 0.22, 0.18, -2.2);
      detailLodGroup.add(fin);
    }
    rearWingGroup.position.set(0, 0.96, -2.08);
    chassisGroup.add(rearWingGroup);
    [-0.44, 0.44].forEach((px) => {
      const pylon = new THREE.Mesh(
        createEraProfileExtrude(
          [
            [-0.14, -0.2],
            [0.12, -0.2],
            [0.06, 0.24],
            [-0.12, 0.24],
          ],
          0.034,
          0.006,
          2
        ),
        carbonMat
      );
      pylon.position.set(px, 0, 0.02);
      rearWingGroup.add(pylon);
    });
    const lmpWing = new THREE.Mesh(
      createAirfoilWingGeo(1.94, 0.4, 0.048, 0.04, 0.02),
      wingMat
    );
    lmpWing.position.set(0, 0.22, -0.06);
    lmpWing.rotation.x = -0.24;
    lmpWing.castShadow = true;
    const lmpEndGeo = createEraProfileExtrude(
      [
        [-0.26, -0.22],
        [0.26, -0.2],
        [0.2, 0.22],
        [-0.26, 0.24],
      ],
      0.038,
      0.008,
      2
    );
    const lmpEndL = new THREE.Mesh(lmpEndGeo, secMat);
    const lmpEndR = new THREE.Mesh(lmpEndGeo, secMat);
    lmpEndL.position.set(-0.96, 0.1, -0.04);
    lmpEndR.position.set(0.96, 0.1, -0.04);
    rearWingLeftPlate = lmpEndL;
    rearWingRightPlate = lmpEndR;
    rearWingGroup.add(lmpWing, lmpEndL, lmpEndR);

    const protoScuff = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 1.1), scuffMat);
    protoScuff.position.set(0, 0.48, 1.55);
    chassisGroup.add(protoScuff);
    scuffOverlayMeshes.push(protoScuff);

    // Dual Endurance LED strips & Rear Tail Strip + Exhausts
    [-0.68, 0.68].forEach((hx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.12), headlightMat);
      hl.position.set(hx, 0.46, 2.04);
      chassisGroup.add(hl);
      headLights.push(hl);
    });
    const lmpBrake = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.065, 0.06), brakeMat);
    lmpBrake.position.set(0, 0.52, -2.22);
    chassisGroup.add(lmpBrake);
    brakeLights.push(lmpBrake);

    [-0.22, 0.22].forEach((ex) => {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.22, 12).rotateX(Math.PI / 2), chromeMat);
      pipe.position.set(ex, 0.3, -2.22);
      chassisGroup.add(pipe);
    });
  } else if (isModern) {
    // === 2026 GROUND-EFFECT F1 (MCL40-INSPIRED SILHOUETTE, EXPOSED CARBON UNDERTRAY, SWAN-NECK WING & CONTINUOUS HALO) ===

    // 1. Sculpted Carbon Venturi Floor + Floor-Edge Wings + Front Bargeboards + Rear Diffuser
    const modernFloor = new THREE.Mesh(
      createLoftedBodyGeo(
        [
          { z: -2.06, yBottom: 0.11, yTop: 0.15, halfWidthBottom: 0.64, halfWidthMid: 0.66, halfWidthTop: 0.62 },
          { z: -1.42, yBottom: 0.11, yTop: 0.15, halfWidthBottom: 0.72, halfWidthMid: 0.75, halfWidthTop: 0.71 },
          { z: -0.68, yBottom: 0.11, yTop: 0.152, halfWidthBottom: 0.84, halfWidthMid: 0.87, halfWidthTop: 0.84 },
          { z: 0.42, yBottom: 0.11, yTop: 0.152, halfWidthBottom: 0.85, halfWidthMid: 0.88, halfWidthTop: 0.85 },
          { z: 0.96, yBottom: 0.115, yTop: 0.15, halfWidthBottom: 0.72, halfWidthMid: 0.75, halfWidthTop: 0.70 },
          { z: 1.44, yBottom: 0.12, yTop: 0.15, halfWidthBottom: 0.27, halfWidthMid: 0.3, halfWidthTop: 0.25 },
        ],
        12
      ),
      carbonMat
    );
    modernFloor.castShadow = true;
    modernFloor.receiveShadow = true;
    chassisGroup.add(modernFloor);

    // Upturned carbon floor-edge wings & team-color floor edge trim accent
    [-0.86, 0.86].forEach((fx) => {
      const edgeWing = new THREE.Mesh(
        createEraProfileExtrude(
          [
            [-0.78, 0.14],
            [0.58, 0.14],
            [0.52, 0.235],
            [-0.74, 0.22],
          ],
          0.028,
          0.006,
          2
        ),
        carbonMat
      );
      edgeWing.position.x = fx;
      edgeWing.rotation.z = fx < 0 ? 0.18 : -0.18;
      detailLodGroup.add(edgeWing);

      const floorStripe = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.018, 1.32), bodyMat);
      floorStripe.position.set(fx * 1.005, 0.155, -0.1);
      detailLodGroup.add(floorStripe);

      const bargeStrake = new THREE.Mesh(
        createEraProfileExtrude(
          [
            [0.44, 0.145],
            [1.04, 0.145],
            [0.92, 0.39],
            [0.48, 0.34],
          ],
          0.024,
          0.006,
          2
        ),
        carbonMat
      );
      bargeStrake.position.x = fx * 0.86;
      bargeStrake.rotation.y = fx < 0 ? 0.16 : -0.16;
      detailLodGroup.add(bargeStrake);
    });

    // Venturi rear diffuser strakes & tunnel exit
    [-0.46, -0.22, 0, 0.22, 0.46].forEach((dx) => {
      const strake = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.145, 0.44), carbonMat);
      strake.position.set(dx, 0.175, -2.02);
      detailLodGroup.add(strake);
    });

    // 2. Continuous Sleek Lofted Monocoque -> Airbox -> Long Sloping Spoon Nosecone (Zero Nose Seam)
    const modernMonocoque = createLoftedBodyGeo(
      [
        { z: -1.88, yBottom: 0.18, yTop: 0.44, halfWidthBottom: 0.15, halfWidthMid: 0.16, halfWidthTop: 0.08, uvV: 0 },
        { z: -1.32, yBottom: 0.17, yTop: 0.72, halfWidthBottom: 0.21, halfWidthMid: 0.23, halfWidthTop: 0.12, uvV: 0.125 },
        { z: -0.62, yBottom: 0.17, yTop: 0.88, halfWidthBottom: 0.25, halfWidthMid: 0.28, halfWidthTop: 0.15, uvV: 0.25 },
        { z: -0.24, yBottom: 0.17, yTop: 0.92, halfWidthBottom: 0.27, halfWidthMid: 0.30, halfWidthTop: 0.17, uvV: 0.375 },
        { z: -0.18, yBottom: 0.17, yTop: 0.74, halfWidthBottom: 0.27, halfWidthMid: 0.30, halfWidthTop: 0.24, uvV: 0.395 },
        { z: -0.13, yBottom: 0.16, yTop: 0.67, halfWidthBottom: 0.27, halfWidthMid: 0.30, halfWidthTop: 0.28, cockpitHalfWidth: 0.215, cockpitFloorY: 0.22, uvV: 0.415 },
        { z: 0.24, yBottom: 0.16, yTop: 0.64, halfWidthBottom: 0.27, halfWidthMid: 0.30, halfWidthTop: 0.28, cockpitHalfWidth: 0.215, cockpitFloorY: 0.22, uvV: 0.5 },
        { z: 0.52, yBottom: 0.16, yTop: 0.61, halfWidthBottom: 0.25, halfWidthMid: 0.28, halfWidthTop: 0.26, cockpitHalfWidth: 0.195, cockpitFloorY: 0.24, uvV: 0.56 },
        { z: 0.58, yBottom: 0.16, yTop: 0.60, halfWidthBottom: 0.24, halfWidthMid: 0.27, halfWidthTop: 0.22, uvV: 0.575 },
        { z: 0.82, yBottom: 0.16, yTop: 0.57, halfWidthBottom: 0.22, halfWidthMid: 0.25, halfWidthTop: 0.18, uvV: 0.625 },
        { z: 1.54, yBottom: 0.17, yTop: 0.44, halfWidthBottom: 0.17, halfWidthMid: 0.20, halfWidthTop: 0.14, uvV: 0.75 },
        { z: 2.22, yBottom: 0.17, yTop: 0.305, halfWidthBottom: 0.13, halfWidthMid: 0.145, halfWidthTop: 0.10, uvV: 0.875 },
        { z: 2.68, yBottom: 0.165, yTop: 0.235, halfWidthBottom: 0.085, halfWidthMid: 0.095, halfWidthTop: 0.06, uvV: 1 },
      ],
      16
    );
    const monoMat = createIntegratedPaintMaterial(
      bodyMat,
      primaryHex,
      (ctx, sz) => {
        stampTeamNoseconeArtwork(ctx, sz, 0.81, 0.25, 0.125, numberStr, primaryHex, teamLivery);
        stampTeamEngineCoverOnMonocoque(ctx, sz, teamLivery);
      },
      `${teamReuseKey}|mono|${numberStr}`,
      1024
    );
    bodyMaterials.push(monoMat);
    const monoMesh = new THREE.Mesh(modernMonocoque, monoMat);
    monoMesh.castShadow = true;
    monoMesh.receiveShadow = true;
    chassisGroup.add(monoMesh);

    // 3. Exposed Carbon Diagonal Engine-Cover Shroud + Deep-Undercut Two-Tone Sidepods
    const engineCarbonShroud = new THREE.Mesh(
      createLoftedBodyGeo(
        [
          { z: -1.86, yBottom: 0.17, yTop: 0.36, halfWidthBottom: 0.17, halfWidthMid: 0.18, halfWidthTop: 0.11 },
          { z: -1.24, yBottom: 0.16, yTop: 0.56, halfWidthBottom: 0.24, halfWidthMid: 0.27, halfWidthTop: 0.16 },
          { z: -0.58, yBottom: 0.16, yTop: 0.68, halfWidthBottom: 0.28, halfWidthMid: 0.31, halfWidthTop: 0.20 },
          { z: -0.19, yBottom: 0.16, yTop: 0.48, halfWidthBottom: 0.28, halfWidthMid: 0.30, halfWidthTop: 0.22 },
        ],
        14
      ),
      carbonMat
    );
    engineCarbonShroud.castShadow = true;
    chassisGroup.add(engineCarbonShroud);

    // Cached per team (reused across cars of the same team!)
    const podUndercutMatL = createIntegratedCarbonMaterial(
      carbonMat,
      (ctx, sz) => {
        stampTeamSidepodArtwork(ctx, sz, 'left', teamLivery, false);
      },
      `${teamReuseKey}|modPodL`,
      1024
    );
    const podUndercutMatR = createIntegratedCarbonMaterial(
      carbonMat,
      (ctx, sz) => {
        stampTeamSidepodArtwork(ctx, sz, 'right', teamLivery, false);
      },
      `${teamReuseKey}|modPodR`,
      1024
    );

    // Sidepods: Carbon deeply undercut lower/inner shell (with integrated team branding) + Vibrant upper downwash wing + Overbite Radiator Intake
    [-1, 1].forEach((side) => {
      const px = side * 0.54;
      const podUndercut = new THREE.Mesh(
        createLoftedBodyGeo(
          [
            { z: -1.66, yBottom: 0.15, yTop: 0.30, halfWidthBottom: 0.05, halfWidthMid: 0.11, halfWidthTop: 0.09 },
            { z: -1.04, yBottom: 0.15, yTop: 0.41, halfWidthBottom: 0.10, halfWidthMid: 0.22, halfWidthTop: 0.21 },
            { z: -0.32, yBottom: 0.155, yTop: 0.49, halfWidthBottom: 0.13, halfWidthMid: 0.28, halfWidthTop: 0.27 },
            { z: 0.32, yBottom: 0.18, yTop: 0.51, halfWidthBottom: 0.13, halfWidthMid: 0.29, halfWidthTop: 0.28 },
            { z: 0.58, yBottom: 0.24, yTop: 0.48, halfWidthBottom: 0.12, halfWidthMid: 0.24, halfWidthTop: 0.24 },
          ],
          12
        ),
        side < 0 ? podUndercutMatL : podUndercutMatR
      );
      podUndercut.position.set(px, 0, 0);
      podUndercut.castShadow = true;
      chassisGroup.add(podUndercut);

      // Painted upper sidepod shoulder sweeping into Coke-bottle rear flank
      const podTopWing = new THREE.Mesh(
        createLoftedBodyGeo(
          [
            { z: -1.62, yBottom: 0.25, yTop: 0.32, halfWidthBottom: 0.08, halfWidthMid: 0.10, halfWidthTop: 0.07 },
            { z: -0.96, yBottom: 0.35, yTop: 0.43, halfWidthBottom: 0.17, halfWidthMid: 0.21, halfWidthTop: 0.17 },
            { z: -0.22, yBottom: 0.43, yTop: 0.525, halfWidthBottom: 0.22, halfWidthMid: 0.27, halfWidthTop: 0.23 },
            { z: 0.42, yBottom: 0.44, yTop: 0.535, halfWidthBottom: 0.24, halfWidthMid: 0.285, halfWidthTop: 0.245 },
            { z: 0.64, yBottom: 0.46, yTop: 0.52, halfWidthBottom: 0.21, halfWidthMid: 0.25, halfWidthTop: 0.21 },
          ],
          12
        ),
        bodyMat
      );
      podTopWing.position.set(px, 0, 0);
      podTopWing.castShadow = true;
      chassisGroup.add(podTopWing);

      // Sidepod recessed dark radiator cavity & vertical turning vane
      const radCoreMat = new THREE.MeshStandardMaterial({ color: '#05080f', roughness: 0.92 });
      const radMouth = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.17, 0.08), radCoreMat);
      radMouth.position.set(px, 0.37, 0.54);
      const sideVane = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.34, 0.24), carbonMat);
      sideVane.position.set(side * 0.78, 0.32, 0.48);
      sideVane.rotation.y = side * -0.14;
      chassisGroup.add(radMouth);
      detailLodGroup.add(sideVane);

      // Sloped sidepod cooling gill louvers
      for (let lv = 0; lv < 6; lv++) {
        const louver = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.014, 0.042), darkTrimMat);
        louver.position.set(side * 0.48, 0.51 - lv * 0.015, 0.04 - lv * 0.14);
        louver.rotation.x = 0.12;
        detailLodGroup.add(louver);
      }
    });

    // 4. Overhead Carbon Airbox Scoop, Dorsal Shark Fin & F1 T-Cam Pod
    const airboxCowl = new THREE.Mesh(
      createLoftedBodyGeo(
        [
          { z: -0.58, yBottom: 0.74, yTop: 0.94, halfWidthBottom: 0.14, halfWidthMid: 0.15, halfWidthTop: 0.09 },
          { z: -0.16, yBottom: 0.76, yTop: 0.96, halfWidthBottom: 0.145, halfWidthMid: 0.16, halfWidthTop: 0.105 },
        ],
        12
      ),
      bodyMat
    );
    const airboxThroat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.105, 0.08, 14),
      new THREE.MeshStandardMaterial({ color: '#05080f', roughness: 0.9 })
    );
    airboxThroat.rotation.x = Math.PI / 2;
    airboxThroat.position.set(0, 0.875, -0.15);

    const sharkFinMat = createIntegratedCarbonMaterial(
      carbonMat,
      (ctx, sz) => {
        stampTeamSharkFinArtwork(ctx, sz, teamLivery);
      },
      `${teamReuseKey}|modSharkFin`,
      1024
    );

    const sharkFin = new THREE.Mesh(
      createEraProfileExtrude(
        [
          [-1.82, 0.44],
          [-1.70, 0.91],
          [-0.60, 0.97],
          [-0.60, 0.62],
        ],
        0.024,
        0.006,
        2
      ),
      sharkFinMat
    );
    const sharkFinSpine = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.032, 1.12), bodyMat);
    sharkFinSpine.position.set(0, 0.94, -1.18);
    sharkFinSpine.rotation.x = 0.05;

    const tcamStem = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.11, 8), carbonMat);
    tcamStem.position.set(0, 0.99, -0.24);
    const tcamWinglet = new THREE.Mesh(
      createAirfoilWingGeo(0.32, 0.075, 0.024),
      character.carNumber === '1' || character.carNumber === '4' || character.carNumber === '7'
        ? goldMat
        : secMat
    );
    tcamWinglet.position.set(0, 1.05, -0.24);
    chassisGroup.add(airboxCowl, airboxThroat, sharkFin, sharkFinSpine, tcamStem, tcamWinglet);

    // 5. Seamless Continuous TubeGeometry Titanium/Carbon Halo & Front Wake Deflectors
    const haloCurveL = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.265, 0.66, -0.12),
      new THREE.Vector3(-0.295, 0.82, 0.08),
      new THREE.Vector3(-0.275, 0.855, 0.30),
      new THREE.Vector3(-0.14, 0.85, 0.47),
      new THREE.Vector3(0, 0.845, 0.54),
    ]);
    const haloCurveR = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.265, 0.66, -0.12),
      new THREE.Vector3(0.295, 0.82, 0.08),
      new THREE.Vector3(0.275, 0.855, 0.30),
      new THREE.Vector3(0.14, 0.85, 0.47),
      new THREE.Vector3(0, 0.845, 0.54),
    ]);
    const haloArmL = new THREE.Mesh(new THREE.TubeGeometry(haloCurveL, 20, 0.023, 10, false), carbonMat);
    const haloArmR = new THREE.Mesh(new THREE.TubeGeometry(haloCurveR, 20, 0.023, 10, false), carbonMat);
    const haloPylonCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.845, 0.54),
      new THREE.Vector3(0, 0.72, 0.64),
      new THREE.Vector3(0, 0.57, 0.73),
    ]);
    const haloPylon = new THREE.Mesh(new THREE.TubeGeometry(haloPylonCurve, 10, 0.016, 8, false), carbonMat);
    const haloApexCollar = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 10), carbonMat);
    haloApexCollar.position.set(0, 0.845, 0.54);
    chassisGroup.add(haloArmL, haloArmR, haloPylon, haloApexCollar);

    // Front Wheel Wake Deflector Brows & Sidepod Shoulder Aero Mirrors
    [-1, 1].forEach((side) => {
      const wheelBrow = new THREE.Mesh(
        new THREE.CylinderGeometry(0.405, 0.405, 0.11, 14, 1, false, -0.25, 1.15),
        carbonMat
      );
      wheelBrow.rotation.z = Math.PI / 2;
      wheelBrow.position.set(side * 0.76, 0.41, 1.56);
      detailLodGroup.add(wheelBrow);

      const mStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.014, 0.15, 8), carbonMat);
      mStalk.rotation.z = side < 0 ? 0.68 : -0.68;
      mStalk.position.set(side * 0.39, 0.61, 0.52);
      const mPod = new THREE.Mesh(createSculptedNoseCone(0.13, 0.048, 0.018, 0.7), bodyMat);
      mPod.rotation.y = Math.PI;
      mPod.position.set(side * 0.46, 0.65, 0.56);
      const mGlass = new THREE.Mesh(
        new THREE.CircleGeometry(0.033, 12),
        new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.76, roughness: 0.18 })
      );
      mGlass.position.set(side * 0.46, 0.65, 0.49);
      mGlass.rotation.y = Math.PI;
      detailLodGroup.add(mStalk, mPod, mGlass);
    });

    // 6. Livery Pattern Accents + Scuffs (Nose & Sidepod decals baked seamlessly onto bodywork textures)
    const noseScuff = new THREE.Mesh(createSculptedNoseCone(1.15, 0.21, 0.10, 0.56), scuffMat);
    noseScuff.position.set(0, 0.33, 1.58);
    noseScuff.rotation.x = 0.14;
    const podScuffL = new THREE.Mesh(createSculptedSidepodGeo(1.25, 0.44, 0.25, 0.58), scuffMat);
    const podScuffR = new THREE.Mesh(createSculptedSidepodGeo(1.25, 0.44, 0.25, 0.58), scuffMat);
    podScuffL.position.set(-0.56, 0.30, -0.22);
    podScuffR.position.set(0.56, 0.30, -0.22);
    chassisGroup.add(noseScuff, podScuffL, podScuffR);
    scuffOverlayMeshes.push(noseScuff, podScuffL, podScuffR);

    if (liveryPattern === 'racing_stripes') {
      [-0.075, 0.075].forEach((sx) => {
        const noseStripe = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.016, 1.35), secMat);
        noseStripe.position.set(sx, 0.42, 1.62);
        noseStripe.rotation.x = 0.16;
        const hoodStripe = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.018, 0.96), secMat);
        hoodStripe.position.set(sx, 0.84, -1.06);
        hoodStripe.rotation.x = -0.16;
        chassisGroup.add(noseStripe, hoodStripe);
      });
    } else if (liveryPattern === 'arrow') {
      [-0.12, 0.12].forEach((ax) => {
        const chevron = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.018, 0.95), secMat);
        chevron.position.set(ax, 0.46, 1.24);
        chevron.rotation.y = ax < 0 ? 0.22 : -0.22;
        chevron.rotation.x = 0.14;
        chassisGroup.add(chevron);
      });
    } else if (liveryPattern === 'split') {
      const splitCover = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.025, 1.15), secMat);
      splitCover.position.set(0, 0.78, -0.96);
      splitCover.rotation.x = -0.16;
      chassisGroup.add(splitCover);
    }

    // 7. Swept Multi-Element 2026 Front Wing + Tall Curved MCL40 Endplates & Diveplanes
    frontWingGroup.position.set(0, 0.165, 2.48);
    chassisGroup.add(frontWingGroup);

    const fwBaseWidth = 2.16;
    const fwWidth =
      wingStyle === 'high_downforce'
        ? fwBaseWidth + 0.12
        : wingStyle === 'low_drag'
        ? fwBaseWidth - 0.12
        : fwBaseWidth;

    const frontWingMain = new THREE.Mesh(
      createAirfoilWingGeo(
        fwWidth,
        wingStyle === 'high_downforce' ? 0.52 : wingStyle === 'low_drag' ? 0.38 : 0.46,
        0.038,
        0.13,
        -0.022
      ),
      carbonMat
    );
    frontWingMain.castShadow = true;
    frontWingGroup.add(frontWingMain);

    const modFrontWingFlapMat = createIntegratedPaintMaterial(
      bodyMat,
      primaryHex,
      (ctx, sz) => {
        stampTeamFrontWingArtwork(ctx, sz, primaryHex, teamLivery, false);
      },
      `${teamReuseKey}|modFwFlap|${primaryHex}`,
      512
    );
    bodyMaterials.push(modFrontWingFlapMat);

    frontWingFlap = new THREE.Mesh(
      createAirfoilWingGeo(
        fwWidth - 0.10,
        wingStyle === 'high_downforce' ? 0.28 : 0.23,
        0.032,
        0.11,
        0.012
      ),
      modFrontWingFlapMat
    );
    frontWingFlap.position.set(0, 0.052, -0.14);
    frontWingFlap.rotation.x =
      wingStyle === 'high_downforce' ? 0.32 : wingStyle === 'low_drag' ? 0.12 : 0.22;
    frontWingFlap.userData.baseRotX = frontWingFlap.rotation.x;
    frontWingGroup.add(frontWingFlap);

    const upperCascade = new THREE.Mesh(
      createAirfoilWingGeo(fwWidth * 0.84, 0.14, 0.022, 0.09, 0.015),
      wingMat
    );
    upperCascade.position.set(0, 0.098, -0.22);
    upperCascade.rotation.x = 0.34;
    frontWingGroup.add(upperCascade);

    const epH = wingStyle === 'high_downforce' ? 0.38 : wingStyle === 'low_drag' ? 0.26 : 0.33;
    const modFEndGeo = createEraProfileExtrude(
      [
        [-0.30, -0.02],
        [0.24, -0.02],
        [0.10, epH * 0.68],
        [-0.18, epH],
        [-0.30, epH * 0.88],
      ],
      0.026,
      0.008,
      2
    );
    frontWingLeftPlate = new THREE.Mesh(modFEndGeo, carbonMat);
    frontWingRightPlate = new THREE.Mesh(modFEndGeo, carbonMat);
    frontWingLeftPlate.position.set(-fwWidth * 0.5, 0.02, -0.02);
    frontWingRightPlate.position.set(fwWidth * 0.5, 0.02, -0.02);
    frontWingLeftPlate.rotation.z = 0.08;
    frontWingRightPlate.rotation.z = -0.08;

    // Bright team-color endplate stripe + outer diveplane strake
    [-1, 1].forEach((side) => {
      const targetPlate = side < 0 ? frontWingLeftPlate : frontWingRightPlate;
      const accentPlate = new THREE.Mesh(new THREE.BoxGeometry(0.030, epH * 0.42, 0.22), bodyMat);
      accentPlate.position.set(0, epH * 0.34, -0.06);
      const diveplane = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.016, 0.18), bodyMat);
      diveplane.position.set(side * 0.026, epH * 0.48, -0.08);
      diveplane.rotation.x = 0.18;
      targetPlate.add(accentPlate, diveplane);
    });
    frontWingGroup.add(frontWingLeftPlate, frontWingRightPlate);

    // 8. Swan-Neck DRS Spoon Rear Wing + Dual Beam Wing
    rearWingGroup.position.set(0, 0.78, -1.96);
    chassisGroup.add(rearWingGroup);
    const rwRefY = 0.78;
    const rwRefZ = -1.96;

    const swanGeo = createEraProfileExtrude(
      [
        [-0.08, -0.30],
        [0.08, -0.22],
        [0.14, 0.26],
        [0.02, 0.31],
        [-0.08, 0.24],
      ],
      0.024,
      0.006,
      2
    );
    [-0.13, 0.13].forEach((px) => {
      const pylon = new THREE.Mesh(swanGeo, carbonMat);
      pylon.position.set(px, 0.68 - rwRefY, -1.90 - rwRefZ);
      rearWingGroup.add(pylon);
    });

    const rwWidth = wingStyle === 'high_downforce' ? 1.56 : wingStyle === 'low_drag' ? 1.32 : 1.44;
    const rearBeamWing = new THREE.Mesh(
      createAirfoilWingGeo(rwWidth * 0.72, 0.21, 0.026, 0.04, 0.02),
      carbonMat
    );
    rearBeamWing.position.set(0, 0.45, -1.92);
    rearBeamWing.rotation.x = -0.15;
    detailLodGroup.add(rearBeamWing);

    const rearWingLower = new THREE.Mesh(
      createAirfoilWingGeo(rwWidth, wingStyle === 'low_drag' ? 0.26 : 0.33, 0.04, 0.03, -0.032),
      carbonMat
    );
    rearWingLower.position.set(0, 0.87 - rwRefY, 0);
    rearWingLower.rotation.x = wingStyle === 'low_drag' ? -0.08 : -0.14;
    rearWingLower.castShadow = true;

    const rearWingUpperMat = createIntegratedPaintMaterial(
      bodyMat,
      primaryHex,
      (ctx, sz) => {
        stampTeamRearWingArtwork(ctx, sz, primaryHex, teamLivery);
      },
      `${teamReuseKey}|modRwUpper`,
      512
    );
    bodyMaterials.push(rearWingUpperMat);

    const rearWingUpper = new THREE.Mesh(
      createAirfoilWingGeo(rwWidth, wingStyle === 'high_downforce' ? 0.31 : 0.25, 0.034, 0.03, -0.02),
      rearWingUpperMat
    );
    rearWingUpper.position.set(
      0,
      1.01 + (wingStyle === 'high_downforce' ? 0.03 : wingStyle === 'low_drag' ? -0.03 : 0) - rwRefY,
      -2.06 - rwRefZ
    );
    rearWingUpper.rotation.x =
      wingStyle === 'high_downforce' ? -0.38 : wingStyle === 'low_drag' ? -0.14 : -0.28;
    rearWingUpper.castShadow = true;

    // Streamlined DRS actuator pod bridging mainplane to upper DRS flap cleanly
    const rearActuatorPod = new THREE.Mesh(createSculptedNoseCone(0.24, 0.034, 0.018, 0.75), carbonMat);
    rearActuatorPod.position.set(0, 0.94 - rwRefY, -2.02 - rwRefZ);
    rearWingGroup.add(rearWingLower, rearWingUpper, rearActuatorPod);

    const rwTopY = wingStyle === 'high_downforce' ? 0.42 : wingStyle === 'low_drag' ? 0.25 : 0.34;
    const modREndGeo = createEraProfileExtrude(
      [
        [-0.28, -0.32],
        [0.18, -0.26],
        [0.24, rwTopY],
        [-0.28, rwTopY],
      ],
      0.028,
      0.008,
      2
    );
    rearWingLeftPlate = new THREE.Mesh(modREndGeo, carbonMat);
    rearWingRightPlate = new THREE.Mesh(modREndGeo, carbonMat);
    rearWingLeftPlate.position.set(-rwWidth * 0.51, 0.74 - rwRefY, -1.98 - rwRefZ);
    rearWingRightPlate.position.set(rwWidth * 0.51, 0.74 - rwRefY, -1.98 - rwRefZ);
    rearWingLeftPlate.castShadow = true;
    rearWingRightPlate.castShadow = true;
    // Outer upper team-color panel on rear wing endplates
    [-1, 1].forEach((side) => {
      const rp = side < 0 ? rearWingLeftPlate : rearWingRightPlate;
      if (rp) {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.22, 0.36), bodyMat);
        panel.position.set(0, 0.18, -0.02);
        rp.add(panel);
      }
    });
    rearWingGroup.add(rearWingLeftPlate, rearWingRightPlate);

    // Progressive Career Aero Package Visual Upgrades (Stages 1..4) — visual only, zero collision/physics change
    if (careerUpgradeLevel >= 1) {
      // Stage 1: Nose pitot sensor probe + Front wing upper footplate aero canards
      const pitotMast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.005, 0.008, 0.095, 6),
        carbonMat
      );
      pitotMast.position.set(0, 0.365, 1.98);
      pitotMast.rotation.x = 0.22;
      const pitotTip = new THREE.Mesh(
        new THREE.CylinderGeometry(0.004, 0.004, 0.09, 6),
        chromeMat
      );
      pitotTip.rotation.x = Math.PI / 2;
      pitotTip.position.set(0, 0.415, 2.02);
      detailLodGroup.add(pitotMast, pitotTip);

      [-1, 1].forEach((side) => {
        const targetPlate = side < 0 ? frontWingLeftPlate : frontWingRightPlate;
        const innerCanard = new THREE.Mesh(
          createAirfoilWingGeo(0.24, 0.075, 0.016, 0.04, 0.008),
          secMat
        );
        innerCanard.position.set(side * -0.14, 0.08, 0.04);
        innerCanard.rotation.z = side * 0.16;
        targetPlate.add(innerCanard);
      });
    }

    if (careerUpgradeLevel >= 2) {
      // Stage 2: Sculpted Venturi floor edge triple vortex generators & outboard diffuser strakelets
      [-1, 1].forEach((side) => {
        for (let vg = 0; vg < 3; vg++) {
          const vortexFin = new THREE.Mesh(
            new THREE.BoxGeometry(0.016, 0.055, 0.14),
            vg === 1 ? secMat : carbonMat
          );
          vortexFin.position.set(side * 0.87, 0.175, 0.26 - vg * 0.34);
          vortexFin.rotation.y = side * -0.22;
          detailLodGroup.add(vortexFin);
        }
      });
    }

    if (careerUpgradeLevel >= 3) {
      // Stage 3: Twin halo vortex winglets, mirror-stay aero vanes & center diffuser keel fin
      [-1, 1].forEach((side) => {
        const haloVane = new THREE.Mesh(
          createAirfoilWingGeo(0.11, 0.045, 0.014, 0.02, 0.004),
          secMat
        );
        haloVane.position.set(side * 0.22, 0.885, 0.24);
        haloVane.rotation.z = side * -0.14;
        const mirrorAero = new THREE.Mesh(
          new THREE.BoxGeometry(0.12, 0.014, 0.065),
          carbonMat
        );
        mirrorAero.position.set(side * 0.45, 0.69, 0.54);
        detailLodGroup.add(haloVane, mirrorAero);
      });

      const keelFin = new THREE.Mesh(
        new THREE.BoxGeometry(0.022, 0.16, 0.46),
        secMat
      );
      keelFin.position.set(0, 0.195, -2.02);
      detailLodGroup.add(keelFin);
    }

    if (careerUpgradeLevel >= 4) {
      // Stage 4: Championship titanium/gold floor trim accents, T-cam tip winglets & rear endplate louvers
      const beamTrim = new THREE.Mesh(
        createAirfoilWingGeo(rwWidth * 0.74, 0.055, 0.012),
        goldMat
      );
      beamTrim.position.set(0, 0.47, -1.96);
      beamTrim.rotation.x = -0.14;
      detailLodGroup.add(beamTrim);

      [-1, 1].forEach((side) => {
        const rp = side < 0 ? rearWingLeftPlate : rearWingRightPlate;
        if (rp) {
          for (let lv = 0; lv < 2; lv++) {
            const louvreStrip = new THREE.Mesh(
              new THREE.BoxGeometry(0.036, 0.018, 0.14),
              goldMat
            );
            louvreStrip.position.set(0, 0.27 - lv * 0.05, -0.11 + lv * 0.06);
            louvreStrip.rotation.x = -0.25;
            rp.add(louvreStrip);
          }
        }
        const tcamTip = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.045, 0.09), goldMat);
        tcamTip.position.set(side * 0.165, 1.06, -0.24);
        detailLodGroup.add(tcamTip);
      });
    }
  } else {
    // === HISTORIC AYRTON SENNA STORY MODE MONOPOSTOS (1981-1994 ERA-ACCURATE SILHOUETTES) ===
    // 1. Carbon / Aluminum Undertray Floor + Rear Diffuser (Bargeboards only for 1993-1994 era)
    const floorWidth = isFF1600Car
      ? 1.16
      : isF3Car
      ? 1.36
      : isLotus
      ? 1.72
      : isMp4Livery
      ? 1.66
      : 1.64;
    const floorMesh = new THREE.Mesh(
      createLoftedBodyGeo(
        [
          { z: -2.02, yBottom: 0.115, yTop: 0.16, halfWidthBottom: floorWidth * 0.46, halfWidthMid: floorWidth * 0.49, halfWidthTop: floorWidth * 0.46 },
          { z: -0.45, yBottom: 0.115, yTop: 0.16, halfWidthBottom: floorWidth * 0.49, halfWidthMid: floorWidth * 0.51, halfWidthTop: floorWidth * 0.49 },
          { z: 0.95, yBottom: 0.115, yTop: 0.16, halfWidthBottom: floorWidth * 0.46, halfWidthMid: floorWidth * 0.48, halfWidthTop: floorWidth * 0.44 },
          { z: 1.58, yBottom: 0.12, yTop: 0.155, halfWidthBottom: isFF1600Car ? 0.18 : 0.25, halfWidthMid: isFF1600Car ? 0.2 : 0.28, halfWidthTop: isFF1600Car ? 0.16 : 0.23 },
        ],
        10
      ),
      isFF1600Car || isF3Car ? titaniumMat : carbonMat
    );
    floorMesh.castShadow = true;
    floorMesh.receiveShadow = true;
    chassisGroup.add(floorMesh);

    if (isWilliams || isMp4_8Car) {
      [-0.75, 0.75].forEach((bx) => {
        const barge = new THREE.Mesh(
          createEraProfileExtrude(
            [
              [0.38, 0.16],
              [1.06, 0.16],
              [0.92, 0.39],
              [0.42, 0.35],
            ],
            0.024,
            0.008,
            2
          ),
          carbonMat
        );
        barge.position.x = bx;
        barge.rotation.y = bx < 0 ? 0.18 : -0.18;
        detailLodGroup.add(barge);
      });
    }

    if (!isFF1600Car) {
      [-0.42, -0.15, 0.15, 0.42].forEach((dx) => {
        const strake = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.13, 0.42), carbonMat);
        strake.position.set(dx, 0.18, -2.0);
        detailLodGroup.add(strake);
      });
    }

    // Cached integrated sidepod & engine-cover materials for historic 80s/90s F1 cars (reused per team)
    const histPodBaseMat = isMp4Livery ? secMat : bodyMat;
    const histPodBaseHex = isMp4Livery ? secondaryHex : primaryHex;
    const histPodMatL = createIntegratedPaintMaterial(
      histPodBaseMat,
      histPodBaseHex,
      (ctx, sz) => {
        stampTeamSidepodArtwork(ctx, sz, 'left', teamLivery, true);
      },
      `${teamReuseKey}|histPodL|${histPodBaseHex}`,
      1024
    );
    const histPodMatR = createIntegratedPaintMaterial(
      histPodBaseMat,
      histPodBaseHex,
      (ctx, sz) => {
        stampTeamSidepodArtwork(ctx, sz, 'right', teamLivery, true);
      },
      `${teamReuseKey}|histPodR|${histPodBaseHex}`,
      1024
    );
    const histEngineCoverMat = createIntegratedPaintMaterial(
      bodyMat,
      primaryHex,
      (ctx, sz) => {
        stampTeamEngineCoverOnMonocoque(ctx, sz, teamLivery);
      },
      `${teamReuseKey}|histEngine|${primaryHex}`,
      1024
    );
    bodyMaterials.push(histPodMatL, histPodMatR, histEngineCoverMat);

    // 2. Central Monocoque + Smooth Lofted Era Nosecones & Undercut Sidepods
    if (isMp4Livery) {
      // === 1988-1993 McLAREN MP4 SERIES (MP4/4 1988 · MP4/5 1989 · MP4/5B 1990 · MP4/6 1991 · MP4/8 1993) ===
      const hasV10V12Airbox = isMp4_5Car || isMp4_6Car;
      const tubTopCockpitRear = isMp4_8Car ? 0.84 : hasV10V12Airbox ? 0.82 : 0.69;
      const tubNoseZ = isMp4_8Car ? 1.48 : 1.44;
      const mp4Tub = createLoftedBodyGeo(
        [
          { z: -1.84, yBottom: 0.16, yTop: isMp4_8Car ? 0.45 : 0.42, halfWidthBottom: 0.2, halfWidthMid: 0.22, halfWidthTop: 0.12 },
          { z: -1.22, yBottom: 0.16, yTop: isMp4_8Car ? 0.64 : hasV10V12Airbox ? 0.62 : 0.54, halfWidthBottom: 0.27, halfWidthMid: 0.29, halfWidthTop: 0.16 },
          { z: -0.45, yBottom: 0.16, yTop: tubTopCockpitRear, halfWidthBottom: 0.3, halfWidthMid: 0.33, halfWidthTop: isMp4_8Car || hasV10V12Airbox ? 0.19 : 0.22 },
          { z: -0.18, yBottom: 0.16, yTop: isMp4_8Car ? 0.72 : 0.67, halfWidthBottom: 0.3, halfWidthMid: 0.33, halfWidthTop: 0.25 },
          { z: -0.12, yBottom: 0.16, yTop: isMp4_8Car ? 0.66 : 0.63, halfWidthBottom: 0.3, halfWidthMid: 0.33, halfWidthTop: 0.28, cockpitHalfWidth: 0.215, cockpitFloorY: 0.23 },
          { z: 0.2, yBottom: 0.16, yTop: isMp4_8Car ? 0.64 : 0.61, halfWidthBottom: 0.3, halfWidthMid: 0.33, halfWidthTop: 0.28, cockpitHalfWidth: 0.215, cockpitFloorY: 0.23 },
          { z: 0.50, yBottom: 0.16, yTop: isMp4_8Car ? 0.60 : 0.58, halfWidthBottom: 0.28, halfWidthMid: 0.31, halfWidthTop: 0.27, cockpitHalfWidth: 0.195, cockpitFloorY: 0.25 },
          { z: 0.56, yBottom: 0.16, yTop: isMp4_8Car ? 0.60 : 0.58, halfWidthBottom: 0.28, halfWidthMid: 0.31, halfWidthTop: 0.23 },
          { z: 0.78, yBottom: 0.16, yTop: isMp4_8Car ? 0.59 : 0.56, halfWidthBottom: 0.27, halfWidthMid: 0.3, halfWidthTop: 0.22 },
          { z: tubNoseZ, yBottom: isMp4_8Car ? 0.23 : 0.17, yTop: isMp4_8Car ? 0.51 : 0.46, halfWidthBottom: 0.21, halfWidthMid: 0.25, halfWidthTop: 0.17 },
        ],
        14
      );
      const mp4TubMesh = new THREE.Mesh(mp4Tub, secMat);
      mp4TubMesh.castShadow = true;
      mp4TubMesh.receiveShadow = true;
      chassisGroup.add(mp4TubMesh);

      const mp4NoseMat = createIntegratedPaintMaterial(
        secMat,
        secondaryHex,
        (ctx, sz) => {
          stampTeamHistoricNoseconeArtwork(ctx, sz, secondaryHex, numberStr, teamLivery);
        },
        `${teamReuseKey}|mp4Nose|${numberStr}|${secondaryHex}`,
        1024
      );
      bodyMaterials.push(mp4NoseMat);
      const mp4Nose = new THREE.Mesh(
        createSculptedNoseCone(isMp4_8Car ? 1.24 : 1.26, isMp4_8Car ? 0.24 : 0.26, isMp4_8Car ? 0.095 : 0.105, 0.56),
        mp4NoseMat
      );
      mp4Nose.position.set(0, isMp4_8Car ? 0.41 : 0.32, isMp4_8Car ? 1.42 : 1.38);
      mp4Nose.rotation.x = isMp4_8Car ? 0.08 : 0.095;
      mp4Nose.castShadow = true;
      chassisGroup.add(mp4Nose);

      if (isMp4_8Car) {
        [-0.12, 0.12].forEach((px) => {
          const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.22, 0.22), carbonMat);
          pylon.position.set(px, 0.25, 2.38);
          chassisGroup.add(pylon);
        });
      }

      // Iconic Marlboro red chevron forward cowl (ahead of cockpit) + side cockpit cheeks + rear engine shroud
      const redCowl = new THREE.Mesh(
        createLoftedBodyGeo(
          [
            { z: 0.54, yBottom: 0.51, yTop: 0.615, halfWidthBottom: 0.29, halfWidthMid: 0.29, halfWidthTop: 0.22 },
            { z: 0.85, yBottom: 0.48, yTop: 0.57, halfWidthBottom: 0.28, halfWidthMid: 0.27, halfWidthTop: 0.2 },
            { z: 1.48, yBottom: isMp4_8Car ? 0.43 : 0.4, yTop: isMp4_8Car ? 0.52 : 0.475, halfWidthBottom: 0.23, halfWidthMid: 0.21, halfWidthTop: 0.15 },
          ],
          12
        ),
        bodyMat
      );
      [-0.27, 0.27].forEach((cx) => {
        const cheek = new THREE.Mesh(createSculptedSidepodGeo(0.46, 0.075, 0.11, 0.65), bodyMat);
        cheek.position.set(cx, 0.53, 0.34);
        chassisGroup.add(cheek);
      });
      const mp4EngineHood = new THREE.Mesh(
        createLoftedBodyGeo(
          [
            { z: -1.8, yBottom: 0.22, yTop: isMp4_8Car ? 0.47 : 0.45, halfWidthBottom: 0.18, halfWidthMid: 0.19, halfWidthTop: 0.1, uvV: 0 },
            { z: -1.15, yBottom: 0.22, yTop: hasV10V12Airbox || isMp4_8Car ? 0.66 : 0.58, halfWidthBottom: 0.24, halfWidthMid: 0.24, halfWidthTop: 0.14, uvV: 0.2 },
            { z: -0.42, yBottom: 0.24, yTop: hasV10V12Airbox || isMp4_8Car ? 0.84 : 0.71, halfWidthBottom: 0.25, halfWidthMid: 0.24, halfWidthTop: 0.16, uvV: 0.42 },
          ],
          12
        ),
        histEngineCoverMat
      );
      mp4EngineHood.castShadow = true;

      if (hasV10V12Airbox || isMp4_8Car) {
        const airboxMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(isMp4_6Car ? 0.145 : 0.125, isMp4_6Car ? 0.165 : 0.145, 0.52, 16),
          bodyMat
        );
        airboxMesh.rotation.x = Math.PI / 2;
        airboxMesh.position.set(0, 0.83, -0.34);
        const airboxMouth = new THREE.Mesh(
          new THREE.CylinderGeometry(isMp4_6Car ? 0.105 : 0.088, isMp4_6Car ? 0.105 : 0.088, 0.06, 14),
          darkTrimMat
        );
        airboxMouth.rotation.x = Math.PI / 2;
        airboxMouth.position.set(0, 0.83, -0.08);
        chassisGroup.add(airboxMesh, airboxMouth);
      } else {
        // 1988 MP4/4 low-line turbo snorkel behind cockpit
        const mp4Snorkel = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.135, 0.44, 14), bodyMat);
        mp4Snorkel.rotation.x = Math.PI / 2;
        mp4Snorkel.position.set(0, 0.72, -0.34);
        chassisGroup.add(mp4Snorkel);
      }
      chassisGroup.add(redCowl, mp4EngineHood);

      const podScaleW = isMp4_8Car ? 0.35 : 0.38;
      [-0.53, 0.53].forEach((px) => {
        const pod = new THREE.Mesh(
          createSculptedSidepodGeo(1.78, podScaleW, isMp4_8Car ? 0.28 : 0.29, 0.52),
          px < 0 ? (histPodMatL ?? secMat) : (histPodMatR ?? secMat)
        );
        pod.position.set(px, 0.16, -0.25);
        pod.castShadow = true;
        const podRearRed = new THREE.Mesh(createSculptedSidepodGeo(0.95, 0.28, 0.25, 0.44), bodyMat);
        podRearRed.position.set(px * 0.85, 0.16, -0.82);
        podRearRed.rotation.y = px < 0 ? 0.18 : -0.18;
        chassisGroup.add(pod, podRearRed);
      });
    } else if (isWilliams) {
      // === 1994 WILLIAMS FW16: Raised sculpted anhedral nose, twin pylons & undercut sidepods ===
      const fw16Tub = createLoftedBodyGeo(
        [
          { z: -1.8, yBottom: 0.16, yTop: 0.46, halfWidthBottom: 0.2, halfWidthMid: 0.21, halfWidthTop: 0.11, uvV: 0 },
          { z: -1.18, yBottom: 0.16, yTop: 0.66, halfWidthBottom: 0.25, halfWidthMid: 0.27, halfWidthTop: 0.15, uvV: 0.2 },
          { z: -0.45, yBottom: 0.16, yTop: 0.86, halfWidthBottom: 0.28, halfWidthMid: 0.31, halfWidthTop: 0.19, uvV: 0.36 },
          { z: -0.18, yBottom: 0.16, yTop: 0.72, halfWidthBottom: 0.29, halfWidthMid: 0.31, halfWidthTop: 0.24, uvV: 0.42 },
          { z: -0.12, yBottom: 0.16, yTop: 0.67, halfWidthBottom: 0.29, halfWidthMid: 0.31, halfWidthTop: 0.28, cockpitHalfWidth: 0.215, cockpitFloorY: 0.23, uvV: 0.46 },
          { z: 0.18, yBottom: 0.16, yTop: 0.66, halfWidthBottom: 0.29, halfWidthMid: 0.31, halfWidthTop: 0.28, cockpitHalfWidth: 0.215, cockpitFloorY: 0.23, uvV: 0.56 },
          { z: 0.51, yBottom: 0.17, yTop: 0.62, halfWidthBottom: 0.27, halfWidthMid: 0.30, halfWidthTop: 0.26, cockpitHalfWidth: 0.195, cockpitFloorY: 0.25, uvV: 0.68 },
          { z: 0.57, yBottom: 0.18, yTop: 0.61, halfWidthBottom: 0.27, halfWidthMid: 0.30, halfWidthTop: 0.22, uvV: 0.72 },
          { z: 0.75, yBottom: 0.19, yTop: 0.6, halfWidthBottom: 0.26, halfWidthMid: 0.29, halfWidthTop: 0.21, uvV: 0.8 },
          { z: 1.46, yBottom: 0.24, yTop: 0.53, halfWidthBottom: 0.21, halfWidthMid: 0.25, halfWidthTop: 0.18, uvV: 1.0 },
        ],
        14
      );
      const fw16Body = new THREE.Mesh(fw16Tub, histEngineCoverMat);
      fw16Body.castShadow = true;
      chassisGroup.add(fw16Body);

      const fwNose = new THREE.Mesh(createSculptedNoseCone(1.22, 0.25, 0.115, 0.58), bodyMat);
      fwNose.position.set(0, 0.43, 1.4);
      fwNose.rotation.x = 0.08;
      fwNose.castShadow = true;
      const fwStripeMat = createIntegratedPaintMaterial(
        secMat,
        secondaryHex,
        (ctx, sz) => {
          stampTeamHistoricNoseconeArtwork(ctx, sz, secondaryHex, numberStr, teamLivery);
        },
        `${teamReuseKey}|fwNose|${numberStr}|${secondaryHex}`,
        1024
      );
      bodyMaterials.push(fwStripeMat);
      const fwStripe = new THREE.Mesh(createSculptedNoseCone(1.26, 0.18, 0.085, 0.42), fwStripeMat);
      fwStripe.position.set(0, 0.48, 1.38);
      fwStripe.rotation.x = 0.08;
      chassisGroup.add(fwNose, fwStripe);

      [-0.28, 0.28].forEach((hx) => {
        const bolster = new THREE.Mesh(createSculptedSidepodGeo(0.62, 0.08, 0.17, 0.65), secMat);
        bolster.position.set(hx, 0.58, 0.14);
        chassisGroup.add(bolster);
      });

      [-0.14, 0.14].forEach((px) => {
        const pylon = new THREE.Mesh(
          createEraProfileExtrude(
            [
              [-0.14, -0.13],
              [0.14, -0.13],
              [0.09, 0.13],
              [-0.12, 0.13],
            ],
            0.032,
            0.006,
            2
          ),
          carbonMat
        );
        pylon.position.set(px, 0.27, 2.38);
        chassisGroup.add(pylon);
      });

      [-0.54, 0.54].forEach((px) => {
        const pod = new THREE.Mesh(
          createSculptedSidepodGeo(1.78, 0.38, 0.31, 0.55),
          px < 0 ? (histPodMatL ?? bodyMat) : (histPodMatR ?? bodyMat)
        );
        pod.position.set(px, 0.17, -0.35);
        pod.castShadow = true;
        const whiteTrim = new THREE.Mesh(createSculptedSidepodGeo(1.3, 0.39, 0.11, 0.78), secMat);
        whiteTrim.position.set(px, 0.37, -0.38);
        chassisGroup.add(pod, whiteTrim);
      });

      const airbox = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.175, 0.58, 16), secMat);
      airbox.rotation.x = Math.PI / 2;
      airbox.position.set(0, 0.86, -0.38);
      const airboxIntake = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 14), darkTrimMat);
      airboxIntake.rotation.x = Math.PI / 2;
      airboxIntake.position.set(0, 0.86, -0.09);
      chassisGroup.add(airbox, airboxIntake);
    } else if (isToleman) {
      // === 1981-84 EARLY-ERA OPEN WHEELERS: Van Diemen FF1600, West Surrey Ralt RT3 F3, and Toleman TG184 ===
      const widthScale = isFF1600Car ? 0.72 : isF3Car ? 0.84 : 1.0;
      const cockpitScale = isFF1600Car ? 0.86 : isF3Car ? 0.92 : 1.0;
      const tgTub = createLoftedBodyGeo(
        [
          { z: -1.72, yBottom: 0.16, yTop: isFF1600Car ? 0.46 : 0.42, halfWidthBottom: 0.24 * widthScale, halfWidthMid: 0.26 * widthScale, halfWidthTop: 0.14 * widthScale, uvV: 0 },
          { z: -1.15, yBottom: 0.16, yTop: 0.52, halfWidthBottom: 0.29 * widthScale, halfWidthMid: 0.32 * widthScale, halfWidthTop: 0.18 * widthScale, uvV: 0.2 },
          { z: -0.28, yBottom: 0.16, yTop: 0.61, halfWidthBottom: 0.32 * cockpitScale, halfWidthMid: 0.35 * cockpitScale, halfWidthTop: 0.24 * cockpitScale, uvV: 0.36 },
          { z: -0.18, yBottom: 0.16, yTop: 0.59, halfWidthBottom: 0.31 * cockpitScale, halfWidthMid: 0.34 * cockpitScale, halfWidthTop: 0.25 * cockpitScale, uvV: 0.42 },
          { z: -0.12, yBottom: 0.16, yTop: 0.58, halfWidthBottom: 0.31 * cockpitScale, halfWidthMid: 0.34 * cockpitScale, halfWidthTop: 0.28 * cockpitScale, cockpitHalfWidth: 0.215 * cockpitScale, cockpitFloorY: 0.23, uvV: 0.46 },
          { z: 0.20, yBottom: 0.16, yTop: 0.56, halfWidthBottom: 0.31 * cockpitScale, halfWidthMid: 0.34 * cockpitScale, halfWidthTop: 0.28 * cockpitScale, cockpitHalfWidth: 0.215 * cockpitScale, cockpitFloorY: 0.23, uvV: 0.56 },
          { z: 0.50, yBottom: 0.16, yTop: 0.54, halfWidthBottom: 0.29 * cockpitScale, halfWidthMid: 0.32 * cockpitScale, halfWidthTop: 0.26 * cockpitScale, cockpitHalfWidth: 0.195 * cockpitScale, cockpitFloorY: 0.25, uvV: 0.68 },
          { z: 0.56, yBottom: 0.16, yTop: 0.52, halfWidthBottom: 0.29 * widthScale, halfWidthMid: 0.32 * widthScale, halfWidthTop: 0.22 * widthScale, uvV: 0.74 },
          { z: 1.45, yBottom: 0.17, yTop: 0.43, halfWidthBottom: 0.24 * widthScale, halfWidthMid: 0.27 * widthScale, halfWidthTop: 0.19 * widthScale, uvV: 1.0 },
        ],
        14
      );
      const tgTubMesh = new THREE.Mesh(tgTub, histEngineCoverMat);
      tgTubMesh.castShadow = true;
      chassisGroup.add(tgTubMesh);

      const tgNoseMat = createIntegratedPaintMaterial(
        bodyMat,
        primaryHex,
        (ctx, sz) => {
          stampTeamHistoricNoseconeArtwork(ctx, sz, primaryHex, numberStr, teamLivery);
        },
        `${teamReuseKey}|tgNose|${numberStr}|${primaryHex}`,
        1024
      );
      bodyMaterials.push(tgNoseMat);
      const tgNose = new THREE.Mesh(
        createSculptedNoseCone(
          isFF1600Car ? 1.08 : 1.18,
          isFF1600Car ? 0.21 : isF3Car ? 0.26 : 0.32,
          isFF1600Car ? 0.10 : isF3Car ? 0.125 : 0.16,
          0.48
        ),
        tgNoseMat
      );
      tgNose.position.set(0, 0.31, 1.4);
      tgNose.rotation.x = 0.08;
      tgNose.castShadow = true;
      chassisGroup.add(tgNose);

      const rollHoop = new THREE.Mesh(
        new THREE.TorusGeometry(isFF1600Car ? 0.19 : 0.22, 0.03, 10, 20, Math.PI),
        chromeMat
      );
      rollHoop.position.set(0, 0.72, -0.26);
      chassisGroup.add(rollHoop);
      [-0.14, 0.14].forEach((rx) => {
        detailLodGroup.add(
          createTubularStrut(
            new THREE.Vector3(rx * widthScale, 0.87, -0.28),
            new THREE.Vector3(rx * 1.05 * widthScale, 0.55, -0.78),
            0.017,
            chromeMat
          )
        );
      });

      if (isF3Car) {
        // Signature Ralt RT3 F3 side-mounted restricted intake scoop
        const f3Scoop = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.075, 0.44, 12), bodyMat);
        f3Scoop.rotation.x = Math.PI / 2;
        f3Scoop.position.set(-0.32, 0.58, -0.35);
        const f3Mouth = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.05, 10), darkTrimMat);
        f3Mouth.rotation.x = Math.PI / 2;
        f3Mouth.position.set(-0.32, 0.58, -0.12);
        chassisGroup.add(f3Scoop, f3Mouth);
      }

      if (!isFF1600Car) {
        const podX = isF3Car ? 0.45 : 0.59;
        const podW = isF3Car ? 0.28 : 0.44;
        [-podX, podX].forEach((px) => {
          const pod = new THREE.Mesh(
            createSculptedSidepodGeo(isF3Car ? 1.48 : 1.86, podW, isF3Car ? 0.26 : 0.33, 0.68),
            px < 0 ? (histPodMatL ?? bodyMat) : (histPodMatR ?? bodyMat)
          );
          pod.position.set(px, 0.16, -0.35);
          pod.castShadow = true;
          const stripeSide = new THREE.Mesh(createSculptedSidepodGeo(isF3Car ? 1.35 : 1.65, podW + 0.02, 0.09, 0.78), secMat);
          stripeSide.position.set(px, 0.36, -0.35);
          chassisGroup.add(pod, stripeSide);
        });
      } else {
        // FF1600 slim side radiator panels instead of F1 turbo sidepods
        [-0.36, 0.36].forEach((px) => {
          const flank = new THREE.Mesh(createSculptedSidepodGeo(1.18, 0.14, 0.21, 0.62), secMat);
          flank.position.set(px, 0.17, -0.25);
          chassisGroup.add(flank);
        });
      }
    } else if (isLotus) {
      // === 1985 LOTUS 97T: Low wide black/gold wedge + sculpted curved sidepods + louvers ===
      const lotusTub = createLoftedBodyGeo(
        [
          { z: -1.8, yBottom: 0.16, yTop: 0.42, halfWidthBottom: 0.21, halfWidthMid: 0.23, halfWidthTop: 0.12, uvV: 0 },
          { z: -1.2, yBottom: 0.16, yTop: 0.52, halfWidthBottom: 0.28, halfWidthMid: 0.31, halfWidthTop: 0.17, uvV: 0.2 },
          { z: -0.38, yBottom: 0.16, yTop: 0.66, halfWidthBottom: 0.3, halfWidthMid: 0.33, halfWidthTop: 0.22, uvV: 0.36 },
          { z: -0.18, yBottom: 0.16, yTop: 0.62, halfWidthBottom: 0.3, halfWidthMid: 0.33, halfWidthTop: 0.25, uvV: 0.42 },
          { z: -0.12, yBottom: 0.16, yTop: 0.60, halfWidthBottom: 0.3, halfWidthMid: 0.33, halfWidthTop: 0.28, cockpitHalfWidth: 0.215, cockpitFloorY: 0.23, uvV: 0.46 },
          { z: 0.22, yBottom: 0.16, yTop: 0.58, halfWidthBottom: 0.29, halfWidthMid: 0.32, halfWidthTop: 0.28, cockpitHalfWidth: 0.215, cockpitFloorY: 0.23, uvV: 0.56 },
          { z: 0.50, yBottom: 0.16, yTop: 0.55, halfWidthBottom: 0.28, halfWidthMid: 0.31, halfWidthTop: 0.26, cockpitHalfWidth: 0.195, cockpitFloorY: 0.25, uvV: 0.68 },
          { z: 0.56, yBottom: 0.16, yTop: 0.54, halfWidthBottom: 0.28, halfWidthMid: 0.31, halfWidthTop: 0.22, uvV: 0.74 },
          { z: 1.42, yBottom: 0.16, yTop: 0.43, halfWidthBottom: 0.24, halfWidthMid: 0.27, halfWidthTop: 0.19, uvV: 1.0 },
        ],
        14
      );
      const lotusTubMesh = new THREE.Mesh(lotusTub, histEngineCoverMat);
      lotusTubMesh.castShadow = true;
      chassisGroup.add(lotusTubMesh);

      const lotusNoseMat = createIntegratedPaintMaterial(
        bodyMat,
        primaryHex,
        (ctx, sz) => {
          stampTeamHistoricNoseconeArtwork(ctx, sz, primaryHex, numberStr, teamLivery);
        },
        `${teamReuseKey}|lotusNose|${numberStr}|${primaryHex}`,
        1024
      );
      bodyMaterials.push(lotusNoseMat);
      const lotusNose = new THREE.Mesh(createSculptedNoseCone(1.18, 0.28, 0.115, 0.52), lotusNoseMat);
      lotusNose.position.set(0, 0.31, 1.38);
      lotusNose.rotation.x = 0.09;
      chassisGroup.add(lotusNose);

      [-0.31, 0.31].forEach((gx) => {
        const trim = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.03, 2.75), goldMat);
        trim.position.set(gx, 0.47, 0.35);
        chassisGroup.add(trim);
      });

      [-0.6, 0.6].forEach((px) => {
        const pod = new THREE.Mesh(
          createSculptedSidepodGeo(1.82, 0.48, 0.27, 0.62),
          px < 0 ? (histPodMatL ?? bodyMat) : (histPodMatR ?? bodyMat)
        );
        pod.position.set(px, 0.16, -0.32);
        pod.castShadow = true;
        const goldBand = new THREE.Mesh(createSculptedSidepodGeo(1.75, 0.5, 0.045, 0.78), goldMat);
        goldBand.position.set(px, 0.39, -0.32);
        chassisGroup.add(pod, goldBand);

        for (let lv = 0; lv < 5; lv++) {
          const vent = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.026, 0.055), goldMat);
          vent.position.set(px, 0.44, -0.4 - lv * 0.15);
          detailLodGroup.add(vent);
        }
      });

      [-0.22, 0.22].forEach((dx) => {
        const duct = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.58, 12), bodyMat);
        duct.rotation.x = Math.PI / 2;
        duct.position.set(dx, 0.72, -0.45);
        chassisGroup.add(duct);
      });
    } else {
      const modernTub = createLoftedBodyGeo(
        [
          { z: -1.8, yBottom: 0.16, yTop: 0.46, halfWidthBottom: 0.19, halfWidthMid: 0.21, halfWidthTop: 0.1 },
          { z: -1.18, yBottom: 0.16, yTop: 0.66, halfWidthBottom: 0.25, halfWidthMid: 0.28, halfWidthTop: 0.15 },
          { z: -0.4, yBottom: 0.16, yTop: 0.84, halfWidthBottom: 0.29, halfWidthMid: 0.32, halfWidthTop: 0.18 },
          { z: -0.18, yBottom: 0.16, yTop: 0.72, halfWidthBottom: 0.29, halfWidthMid: 0.32, halfWidthTop: 0.24 },
          { z: -0.12, yBottom: 0.16, yTop: 0.67, halfWidthBottom: 0.29, halfWidthMid: 0.32, halfWidthTop: 0.28, cockpitHalfWidth: 0.215, cockpitFloorY: 0.23 },
          { z: 0.20, yBottom: 0.16, yTop: 0.65, halfWidthBottom: 0.29, halfWidthMid: 0.32, halfWidthTop: 0.28, cockpitHalfWidth: 0.215, cockpitFloorY: 0.23 },
          { z: 0.50, yBottom: 0.16, yTop: 0.60, halfWidthBottom: 0.27, halfWidthMid: 0.30, halfWidthTop: 0.26, cockpitHalfWidth: 0.195, cockpitFloorY: 0.25 },
          { z: 0.56, yBottom: 0.16, yTop: 0.59, halfWidthBottom: 0.27, halfWidthMid: 0.30, halfWidthTop: 0.22 },
          { z: 1.4, yBottom: 0.17, yTop: 0.48, halfWidthBottom: 0.22, halfWidthMid: 0.26, halfWidthTop: 0.18 },
        ],
        14
      );
      const tubMesh = new THREE.Mesh(modernTub, bodyMat);
      tubMesh.castShadow = true;
      chassisGroup.add(tubMesh);

      const needleNoseMat = createIntegratedPaintMaterial(
        bodyMat,
        primaryHex,
        (ctx, sz) => {
          stampTeamHistoricNoseconeArtwork(ctx, sz, primaryHex, numberStr, teamLivery);
        },
        `${teamReuseKey}|needleNose|${numberStr}|${primaryHex}`,
        1024
      );
      bodyMaterials.push(needleNoseMat);
      const needleNose = new THREE.Mesh(createSculptedNoseCone(1.28, 0.26, 0.09, 0.58), needleNoseMat);
      needleNose.position.set(0, 0.34, 1.38);
      needleNose.rotation.x = 0.09;
      needleNose.castShadow = true;
      chassisGroup.add(needleNose);

      [-0.55, 0.55].forEach((px) => {
        const pod = new THREE.Mesh(
          createSculptedSidepodGeo(1.78, 0.41, 0.32, 0.52),
          px < 0 ? (histPodMatL ?? bodyMat) : (histPodMatR ?? bodyMat)
        );
        pod.position.set(px, 0.16, -0.35);
        pod.castShadow = true;
        const rearTrim = new THREE.Mesh(createSculptedSidepodGeo(0.9, 0.42, 0.15, 0.72), secMat);
        rearTrim.position.set(px, 0.26, -0.78);
        chassisGroup.add(pod, rearTrim);
      });

      const airbox = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.56, 16), secMat);
      airbox.rotation.x = Math.PI / 2;
      airbox.position.set(0, 0.8, -0.38);
      const airboxIntake = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 12), darkTrimMat);
      airboxIntake.rotation.x = Math.PI / 2;
      airboxIntake.position.set(0, 0.8, -0.09);
      chassisGroup.add(airbox, airboxIntake);
    }

    // Scuff / wear decals on nose & sidepods (hidden until body damage)
    const noseScuff = new THREE.Mesh(createSculptedNoseCone(0.86, 0.27, 0.145, 0.55), scuffMat);
    noseScuff.position.set(0, 0.345, 1.54);
    noseScuff.rotation.x = 0.09;
    noseScuff.scale.set(1.04, 1.04, 1.03);
    const podScuffL = new THREE.Mesh(createSculptedSidepodGeo(1.22, 0.45, 0.24, 0.58), scuffMat);
    const podScuffR = new THREE.Mesh(createSculptedSidepodGeo(1.22, 0.45, 0.24, 0.58), scuffMat);
    podScuffL.position.set(-0.565, 0.21, -0.24);
    podScuffR.position.set(0.565, 0.21, -0.24);
    chassisGroup.add(noseScuff, podScuffL, podScuffR);
    scuffOverlayMeshes.push(noseScuff, podScuffL, podScuffR);

    // Custom Livery Pattern Accents (racing_stripes, arrow, split)
    if (liveryPattern === 'racing_stripes') {
      [-0.085, 0.085].forEach((sx) => {
        const noseStripe = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.018, 1.35), secMat);
        noseStripe.position.set(sx, isWilliams ? 0.54 : 0.44, 1.48);
        noseStripe.rotation.x = 0.09;
        const hoodStripe = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.02, 1.05), secMat);
        hoodStripe.position.set(sx, 0.72, -1.05);
        hoodStripe.rotation.x = -0.18;
        chassisGroup.add(noseStripe, hoodStripe);
      });
    } else if (liveryPattern === 'arrow') {
      [-0.14, 0.14].forEach((ax) => {
        const chevron = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, 1.05), secMat);
        chevron.position.set(ax, isWilliams ? 0.52 : 0.43, 1.25);
        chevron.rotation.y = ax < 0 ? 0.24 : -0.24;
        chevron.rotation.x = 0.08;
        const sideSlash = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 1.35), secMat);
        sideSlash.position.set(ax < 0 ? -0.77 : 0.77, 0.32, -0.35);
        sideSlash.rotation.x = -0.12;
        chassisGroup.add(chevron, sideSlash);
      });
    } else if (liveryPattern === 'split') {
      const splitPodL = new THREE.Mesh(createSculptedSidepodGeo(1.7, 0.41, 0.14, 0.7), secMat);
      splitPodL.position.set(-0.55, 0.31, -0.35);
      const splitPodR = new THREE.Mesh(createSculptedSidepodGeo(1.7, 0.41, 0.14, 0.7), secMat);
      splitPodR.position.set(0.55, 0.31, -0.35);
      const splitTop = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.03, 1.2), secMat);
      splitTop.position.set(0, 0.68, -0.95);
      splitTop.rotation.x = -0.18;
      chassisGroup.add(splitPodL, splitPodR, splitTop);
    }

    // 4. Era-Specific Front Wing Assembly (Minimalist FF whiskers vs F3/Toleman/Lotus/McLaren/Williams wings)
    frontWingGroup.position.set(0, isWilliams || isMp4_8Car ? 0.16 : 0.18, 2.45);
    chassisGroup.add(frontWingGroup);

    const fwBaseWidth = isFF1600Car
      ? 1.05
      : isF3Car
      ? 1.58
      : isToleman
      ? 1.82
      : isLotus
      ? 1.88
      : isMp4Livery
      ? 2.0
      : 2.12;
    const fwWidth =
      wingStyle === 'high_downforce'
        ? fwBaseWidth + 0.14
        : wingStyle === 'low_drag'
        ? fwBaseWidth - 0.14
        : fwBaseWidth;
    const histFwBaseMat = isMp4Livery ? secMat : wingMat;
    const histFwBaseHex = isMp4Livery ? secondaryHex : wingHex;
    const histFrontWingMainMat = createIntegratedPaintMaterial(
      histFwBaseMat,
      histFwBaseHex,
      (ctx, sz) => {
        stampTeamFrontWingArtwork(ctx, sz, histFwBaseHex, teamLivery, true);
      },
      `${teamReuseKey}|histFwMain|${histFwBaseHex}`,
      512
    );
    const histFrontWingFlapMat = createIntegratedPaintMaterial(
      wingMat,
      wingHex,
      (ctx, sz) => {
        stampTeamFrontWingArtwork(ctx, sz, wingHex, teamLivery, true);
      },
      `${teamReuseKey}|histFwFlap|${wingHex}`,
      512
    );
    bodyMaterials.push(histFrontWingMainMat, histFrontWingFlapMat);

    const frontWingMain = new THREE.Mesh(
      createAirfoilWingGeo(
        fwWidth,
        isFF1600Car
          ? 0.16
          : wingStyle === 'high_downforce'
          ? 0.54
          : wingStyle === 'low_drag'
          ? 0.38
          : isMp4Livery
          ? 0.42
          : 0.48,
        isFF1600Car ? 0.025 : 0.044,
        isFF1600Car ? 0.01 : 0.04,
        0.015
      ),
      isFF1600Car ? titaniumMat : histFrontWingMainMat
    );
    frontWingMain.castShadow = true;
    frontWingGroup.add(frontWingMain);

    frontWingFlap = new THREE.Mesh(
      createAirfoilWingGeo(
        fwWidth - 0.12,
        wingStyle === 'high_downforce' ? 0.26 : 0.22,
        0.034,
        0.03
      ),
      histFrontWingFlapMat
    );
    frontWingFlap.position.set(0, 0.055, -0.15);
    frontWingFlap.rotation.x =
      wingStyle === 'high_downforce' ? 0.32 : wingStyle === 'low_drag' ? 0.12 : 0.22;
    frontWingFlap.userData.baseRotX = frontWingFlap.rotation.x;
    if (isFF1600Car) frontWingFlap.visible = false;
    frontWingGroup.add(frontWingFlap);

    if (wingStyle === 'high_downforce' && !isFF1600Car && !isF3Car) {
      const upperCascade = new THREE.Mesh(
        createAirfoilWingGeo(fwWidth * 0.78, 0.13, 0.022, 0.05),
        bodyMat
      );
      upperCascade.position.set(0, 0.105, -0.23);
      upperCascade.rotation.x = 0.34;
      frontWingGroup.add(upperCascade);
    }

    const endPlateHeight = isFF1600Car
      ? 0.11
      : isF3Car
      ? 0.18
      : wingStyle === 'high_downforce'
      ? 0.34
      : wingStyle === 'low_drag'
      ? 0.18
      : isWilliams || isMp4_8Car
      ? 0.28
      : 0.22;
    const fEndGeo = createEraProfileExtrude(
      [
        [-0.3, -0.02],
        [0.34, -0.02],
        [0.22, endPlateHeight],
        [-0.3, endPlateHeight + 0.02],
      ],
      0.032,
      0.008,
      2
    );
    frontWingLeftPlate = new THREE.Mesh(fEndGeo, isLotus ? goldMat : wingMat);
    frontWingRightPlate = new THREE.Mesh(fEndGeo, isLotus ? goldMat : wingMat);
    frontWingLeftPlate.position.set(-fwWidth * 0.5, 0.02, 0);
    frontWingRightPlate.position.set(fwWidth * 0.5, 0.02, 0);
    if (isFF1600Car) {
      frontWingLeftPlate.visible = false;
      frontWingRightPlate.visible = false;
    } else if (isToleman) {
      frontWingLeftPlate.rotation.z = 0.12;
      frontWingRightPlate.rotation.z = -0.12;
    }
    frontWingGroup.add(frontWingLeftPlate, frontWingRightPlate);

    // Sculpted Radiator Intakes & Aerodynamic Wing Mirrors
    if (!isFF1600Car) {
      const intakeX = isF3Car ? 0.44 : 0.55;
      [-intakeX, intakeX].forEach((ix) => {
        const intakeBezel = new THREE.Mesh(
          createLoftedBodyGeo(
            [
              { z: -0.06, yBottom: -0.1, yTop: 0.1, halfWidthBottom: 0.15, halfWidthMid: 0.17, halfWidthTop: 0.13 },
              { z: 0.06, yBottom: -0.09, yTop: 0.09, halfWidthBottom: 0.13, halfWidthMid: 0.16, halfWidthTop: 0.12 },
            ],
            10
          ),
          darkTrimMat
        );
        intakeBezel.position.set(ix, 0.31, 0.58);
        chassisGroup.add(intakeBezel);
      });
    }

    const mirrorChromeMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      metalness: 0.72,
      roughness: 0.22,
      envMapIntensity: 0.75,
    });
    [-0.43, 0.43].forEach((mx) => {
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.015, 0.16, 8), carbonMat);
      stalk.rotation.z = mx < 0 ? 0.65 : -0.65;
      stalk.position.set(mx * 0.84, 0.58, 0.62);
      const housing = new THREE.Mesh(createSculptedNoseCone(0.14, 0.055, 0.02, 0.72), bodyMat);
      housing.rotation.y = Math.PI;
      housing.position.set(mx, 0.62, 0.66);
      const glass = new THREE.Mesh(new THREE.CircleGeometry(0.038, 12), mirrorChromeMat);
      glass.position.set(mx, 0.62, 0.585);
      glass.rotation.y = Math.PI;
      detailLodGroup.add(stalk, housing, glass);
    });

    // No modern FIA T-Cam on 1973-1990 historic cars; only period oval TV camera pod on 1991-1994
    if (isMp4_6Car || isMp4_8Car || isWilliams) {
      const vintageCamPod = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.042, 0.12, 6, 10),
        darkTrimMat
      );
      vintageCamPod.rotation.x = Math.PI / 2;
      vintageCamPod.position.set(0, 0.99, -0.34);
      const lensRing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.028, 0.028, 0.03, 12),
        goldMat
      );
      lensRing.rotation.x = Math.PI / 2;
      lensRing.position.set(0, 0.99, -0.25);
      chassisGroup.add(vintageCamPod, lensRing);
    }

    // 7. Era-Specific Cambered Rear Wing (no DRS actuator on historic cars)
    rearWingGroup.position.set(0, 0.78, -1.96);
    chassisGroup.add(rearWingGroup);
    const rwRefY = 0.78;
    const rwRefZ = -1.96;

    const rPylonGeo = createEraProfileExtrude(
      [
        [-0.12, -0.28],
        [0.12, -0.28],
        [0.08, 0.28],
        [-0.12, 0.28],
      ],
      0.032,
      0.008,
      2
    );
    const rPylonL = new THREE.Mesh(rPylonGeo, isFF1600Car || isF3Car ? titaniumMat : carbonMat);
    const rPylonR = new THREE.Mesh(rPylonGeo, isFF1600Car || isF3Car ? titaniumMat : carbonMat);
    rPylonL.position.set(isFF1600Car ? -0.14 : -0.24, 0.64 - rwRefY, -1.92 - rwRefZ);
    rPylonR.position.set(isFF1600Car ? 0.14 : 0.24, 0.64 - rwRefY, -1.92 - rwRefZ);
    rearWingGroup.add(rPylonL, rPylonR);

    const rwWidth = isFF1600Car
      ? 1.08
      : isF3Car
      ? 1.28
      : wingStyle === 'high_downforce'
      ? 1.62
      : wingStyle === 'low_drag'
      ? 1.3
      : isToleman || isLotus
      ? 1.54
      : 1.44;
    if (!isFF1600Car && !isF3Car) {
      const rearBeamWing = new THREE.Mesh(
        createAirfoilWingGeo(rwWidth * 0.68, 0.2, 0.028),
        carbonMat
      );
      rearBeamWing.position.set(0, 0.48, -1.92);
      rearBeamWing.rotation.x = -0.14;
      detailLodGroup.add(rearBeamWing);
    }

    const rearWingLower = new THREE.Mesh(
      createAirfoilWingGeo(rwWidth, isFF1600Car ? 0.22 : wingStyle === 'low_drag' ? 0.26 : 0.34, 0.044, 0.02, 0.015),
      isFF1600Car ? titaniumMat : wingMat
    );
    rearWingLower.position.set(0, (isMp4Livery ? 0.82 : isFF1600Car ? 0.72 : 0.88) - rwRefY, 0);
    rearWingLower.rotation.x = wingStyle === 'low_drag' ? -0.08 : -0.15;
    rearWingLower.castShadow = true;

    const histRearWingUpperMat = createIntegratedPaintMaterial(
      wingMat,
      wingHex,
      (ctx, sz) => {
        stampTeamRearWingArtwork(ctx, sz, wingHex, teamLivery);
      },
      `${teamReuseKey}|histRwUpper|${wingHex}`,
      512
    );
    bodyMaterials.push(histRearWingUpperMat);

    const rearWingUpper = new THREE.Mesh(
      createAirfoilWingGeo(rwWidth, wingStyle === 'high_downforce' ? 0.32 : 0.25, 0.038, 0.02, 0.015),
      histRearWingUpperMat
    );
    rearWingUpper.position.set(
      0,
      (isMp4Livery ? 0.95 : 1.01) + (wingStyle === 'high_downforce' ? 0.04 : wingStyle === 'low_drag' ? -0.04 : 0) - rwRefY,
      -2.04 - rwRefZ
    );
    rearWingUpper.rotation.x =
      wingStyle === 'high_downforce' ? -0.38 : wingStyle === 'low_drag' ? -0.14 : -0.28;
    rearWingUpper.castShadow = true;
    if (isFF1600Car) rearWingUpper.visible = false;
    rearWingGroup.add(rearWingLower, rearWingUpper);

    if (wingStyle === 'high_downforce' && !isFF1600Car) {
      const upperAeroFlap = new THREE.Mesh(
        createAirfoilWingGeo(rwWidth - 0.08, 0.18, 0.03),
        secMat
      );
      upperAeroFlap.position.set(0, (isMp4Livery ? 1.08 : 1.13) - rwRefY, -2.1 - rwRefZ);
      upperAeroFlap.rotation.x = -0.42;
      rearWingGroup.add(upperAeroFlap);
    }

    if (character.id === 'senna_toleman') {
      // Famous 1984 Toleman TG184 twin rear wing assembly
      const extraWing = new THREE.Mesh(createAirfoilWingGeo(1.42, 0.26, 0.038), secMat);
      extraWing.position.set(0, 0.72 - rwRefY, -1.68 - rwRefZ);
      extraWing.rotation.x = -0.16;
      const extraEndGeo = new THREE.BoxGeometry(0.036, 0.34, 0.36);
      const extraEndL = new THREE.Mesh(extraEndGeo, bodyMat);
      const extraEndR = extraEndL.clone();
      extraEndL.position.set(-0.71, 0.68 - rwRefY, -1.68 - rwRefZ);
      extraEndR.position.set(0.71, 0.68 - rwRefY, -1.68 - rwRefZ);
      rearWingGroup.add(extraWing, extraEndL, extraEndR);
    }

    const rwTopY = isFF1600Car ? 0.16 : wingStyle === 'high_downforce' ? 0.42 : wingStyle === 'low_drag' ? 0.24 : 0.34;
    const rEndGeo = createEraProfileExtrude(
      [
        [-0.28, -0.32],
        [0.28, -0.32],
        [0.18, rwTopY],
        [-0.28, rwTopY],
      ],
      0.034,
      0.008,
      2
    );
    const rEndL = new THREE.Mesh(rEndGeo, isLotus ? goldMat : wingMat);
    const rEndR = new THREE.Mesh(rEndGeo, isLotus ? goldMat : wingMat);
    rEndL.position.set(-rwWidth * 0.51, 0.74 - rwRefY, -1.98 - rwRefZ);
    rEndR.position.set(rwWidth * 0.51, 0.74 - rwRefY, -1.98 - rwRefZ);
    rEndL.castShadow = true;
    rEndR.castShadow = true;
    rearWingLeftPlate = rEndL;
    rearWingRightPlate = rEndR;
    rearWingGroup.add(rEndL, rEndR);
  }

  // 8. Category-Specific Cockpit, Headrest, Racing Harness & Steering Wheel
  const beltMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.7 });

  if (!isKart && !isClosedCockpit) {
    // Sculpted Formula cockpit seat/floor pan & reclined seat-back inside open monocoque recess
    const cockpitFloor = new THREE.Mesh(
      createLoftedBodyGeo(
        [
          { z: -0.11, yBottom: 0.21, yTop: 0.265, halfWidthBottom: 0.16, halfWidthMid: 0.18, halfWidthTop: 0.16 },
          { z: 0.20, yBottom: 0.21, yTop: 0.26, halfWidthBottom: 0.17, halfWidthMid: 0.19, halfWidthTop: 0.17 },
          { z: 0.48, yBottom: 0.23, yTop: 0.275, halfWidthBottom: 0.15, halfWidthMid: 0.17, halfWidthTop: 0.15 },
        ],
        10
      ),
      carbonMat
    );
    const seatBackCushion = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.34, 0.055),
      darkTrimMat
    );
    seatBackCushion.position.set(0, 0.42, -0.095);
    seatBackCushion.rotation.x = -0.36;
    chassisGroup.add(cockpitFloor, seatBackCushion);

    // Vintage low leather headrest roll vs modern U-shaped HANS collar
    const headrest = new THREE.Mesh(
      new THREE.CylinderGeometry(
        isModern ? 0.225 : 0.195,
        isModern ? 0.24 : 0.21,
        isModern ? 0.15 : 0.08,
        16,
        1,
        false,
        Math.PI * 0.55,
        Math.PI * 0.9
      ),
      darkTrimMat
    );
    headrest.position.set(0, isModern ? 0.66 : 0.635, -0.05);
    chassisGroup.add(headrest);

    [-0.1, 0.1].forEach((bx) => {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.02, 0.22), beltMat);
      strap.position.set(bx, 0.56, 0.02);
      strap.rotation.x = 0.85;
      detailLodGroup.add(strap);
    });

    const windscreen = new THREE.Mesh(
      new THREE.CylinderGeometry(
        0.255,
        0.275,
        isModern ? 0.065 : 0.042,
        16,
        1,
        true,
        -Math.PI * 0.34,
        Math.PI * 0.68
      ),
      makeTieredMaterial(carTier, {
        color: isModern ? '#0f172a' : '#e2e8f0',
        transparent: true,
        opacity: isModern ? 0.42 : 0.28,
        roughness: 0.08,
        clearcoat: 0.85,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    windscreen.position.set(0, isModern ? 0.64 : 0.625, 0.54);
    windscreen.rotation.x = -0.45;
    chassisGroup.add(windscreen);
  } else if (isClosedCockpit) {
    // Interior bucket seat bolster, carbon dash cowl & 4-point harness inside GT/LMP cabin
    const gtSeatBack = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.36, 0.08), darkTrimMat);
    gtSeatBack.position.set(0, 0.64, -0.02);
    gtSeatBack.rotation.x = -0.18;
    const gtDashCowl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.24, 0.16, 12, 1, false, -Math.PI * 0.38, Math.PI * 0.76),
      carbonMat
    );
    gtDashCowl.rotation.x = Math.PI / 2;
    gtDashCowl.position.set(0, 0.74, 0.53);
    chassisGroup.add(gtSeatBack, gtDashCowl);

    [-0.09, 0.09].forEach((bx) => {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.02, 0.26), beltMat);
      strap.position.set(bx, 0.66, 0.1);
      strap.rotation.x = 0.48;
      detailLodGroup.add(strap);
    });
  }

  // Animated Steering Wheel (Classic 3-spoke suede Momo for Kart/Historic 70s-90s/Touring, Butterfly Carbon w/ LCD for Modern F1/GT/LMP)
  const steeringWheel = new THREE.Group();
  steeringWheel.name = 'steeringWheel';
  steeringWheel.position.set(
    0,
    isKart ? 0.58 : isClosedCockpit ? 0.71 : 0.66,
    isKart ? 0.38 : isClosedCockpit ? 0.46 : 0.52
  );
  steeringWheel.rotation.x = isKart ? -0.52 : -0.35;

  const isRoundWheel = isKart || isHistoricEraCar || character.carModelType === 'touring';
  if (isRoundWheel) {
    const wheelRim = new THREE.Mesh(
      new THREE.TorusGeometry(isKart ? 0.125 : 0.132, 0.016, 10, 22),
      darkTrimMat
    );
    const centerCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.038, 0.025, 14),
      carbonMat
    );
    centerCap.rotation.x = Math.PI / 2;
    const topStripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.018, 0.038, 0.036),
      goldMat
    );
    topStripe.position.set(0, isKart ? 0.125 : 0.132, 0);
    [0, -Math.PI * 0.5, Math.PI * 0.5].forEach((ang, idx) => {
      const sp = new THREE.Mesh(
        new THREE.BoxGeometry(0.022, idx === 0 ? 0.11 : 0.115, 0.012),
        titaniumMat
      );
      sp.position.set(
        Math.sin(ang) * 0.06,
        idx === 0 ? -0.06 : 0,
        -0.004
      );
      sp.rotation.z = ang;
      steeringWheel.add(sp);
    });
    steeringWheel.add(wheelRim, centerCap, topStripe);

    if (!isKart && isHistoricEraCar) {
      // Analog period tachometer dial pod behind classic 3-spoke wheel
      const analogGauge = new THREE.Mesh(
        new THREE.CylinderGeometry(0.044, 0.044, 0.018, 16),
        darkTrimMat
      );
      analogGauge.rotation.x = Math.PI / 2;
      analogGauge.position.set(0, 0.06, 0.035);
      const analogFace = new THREE.Mesh(
        new THREE.CircleGeometry(0.037, 16),
        new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.4 })
      );
      analogFace.rotation.y = Math.PI;
      analogFace.position.set(0, 0.06, 0.025);
      steeringWheel.add(analogGauge, analogFace);
    }
  } else {
    // Formula / GT3 / LMP Carbon Butterfly Steering Wheel
    const faceplate = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.095, 0.022), carbonMat);
    const upperBridge = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.022, 0.02), carbonMat);
    upperBridge.position.set(0, 0.052, 0);
    const lowerBridge = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.02, 0.02), carbonMat);
    lowerBridge.position.set(0, -0.052, 0);

    const gripGeo = new THREE.CapsuleGeometry(0.017, 0.075, 4, 8);
    const gripL = new THREE.Mesh(gripGeo, darkTrimMat);
    gripL.position.set(-0.098, -0.004, 0.004);
    gripL.rotation.z = 0.12;
    const gripR = new THREE.Mesh(gripGeo, darkTrimMat);
    gripR.position.set(0.098, -0.004, 0.004);
    gripR.rotation.z = -0.12;

    const wheelHub = new THREE.Mesh(
      new THREE.BoxGeometry(0.115, 0.065, 0.016),
      new THREE.MeshStandardMaterial({ map: sharedSteerDisplayTex, roughness: 0.22 })
    );
    wheelHub.position.z = -0.014;

    const dialGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.012, 10);
    dialGeo.rotateX(Math.PI / 2);
    const dialL = new THREE.Mesh(dialGeo, goldMat);
    dialL.position.set(-0.068, -0.018, -0.014);
    const dialR = new THREE.Mesh(dialGeo, bodyMat);
    dialR.position.set(0.068, -0.018, -0.014);

    // Titanium shift paddles behind wheel
    [-0.065, 0.065].forEach((px) => {
      const paddle = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.048, 0.006), titaniumMat);
      paddle.position.set(px, 0.005, 0.02);
      steeringWheel.add(paddle);
    });

    steeringWheel.add(faceplate, upperBridge, lowerBridge, gripL, gripR, wheelHub, dialL, dialR);
  }

  const shiftLeds: THREE.Mesh[] = [];
  const ledColors = ['#22c55e', '#22c55e', '#facc15', '#facc15', '#ef4444'];
  for (let l = 0; l < 5; l++) {
    const led = new THREE.Mesh(
      new THREE.BoxGeometry(0.015, 0.011, 0.012),
      new THREE.MeshStandardMaterial({
        color: ledColors[l],
        emissive: ledColors[l],
        emissiveIntensity: 1.4,
        roughness: 0.25,
      })
    );
    led.position.set((l - 2) * 0.02, isRoundWheel ? 0.018 : 0.044, -0.022);
    const disableEraLed = isKart || isHistoricEraCar;
    led.userData.disabledEra = disableEraLed;
    if (disableEraLed) led.visible = false;
    steeringWheel.add(led);
    shiftLeds.push(led);
  }
  const wheelGripX = isRoundWheel ? (isKart ? 0.125 : 0.132) : 0.098;
  const wheelGripY = isRoundWheel ? 0 : -0.004;
  const wheelGripZ = isRoundWheel ? 0 : 0.004;
  steeringWheel.userData.gripLocalL = new THREE.Vector3(-wheelGripX, wheelGripY, wheelGripZ);
  steeringWheel.userData.gripLocalR = new THREE.Vector3(wheelGripX, wheelGripY, wheelGripZ);
  chassisGroup.add(steeringWheel);

  // 9. High-Fidelity Articulated Driver (GLB Pilot Model when cached, with procedural F1 cockpit fallback)
  const isFormulaCockpit = !isKart && !isClosedCockpit;
  const pilotGroup = new THREE.Group();
  const basePilotY = isKart ? 0.62 : isModern ? 0.61 : isMp4Livery ? 0.64 : 0.66;
  const basePilotZ = isKart ? -0.04 : isModern ? 0.04 : 0.08;
  pilotGroup.position.set(0, basePilotY, basePilotZ);

  const flagTexture = customDriver
    ? createCountryFlagTexture(customDriver.flagColors)
    : sharedBrazilFlagTex;

  const isHeroCockpitPilot =
    (buildOptions?.isPlayerCar ?? Boolean(customDriver)) ||
    (buildOptions?.carIndex !== undefined && buildOptions.carIndex < 3);
  const cockpitGlbCheck = shouldUseGlbForCharacter({
    characterRole: 'driver',
    isHeroPilot: isHeroCockpitPilot,
    isBackgroundStatic: !isHeroCockpitPilot,
  });

  const hasQuickHelmetOverride = !customDriver && Boolean(customization?.helmetColor);
  const resolvedHelmetBase =
    customDriver?.helmet.baseColor ||
    customization?.helmetColor ||
    character.helmetColor ||
    primaryHex;
  const resolvedHelmetAcc =
    customDriver?.helmet.accentColor1 ||
    customization?.helmetSecondaryColor ||
    character.secondaryColor ||
    '#f8fafc';
  const resolvedHelmetPattern: CustomDriverProfile['helmet']['pattern'] =
    customDriver?.helmet.pattern ||
    (customization?.helmetPattern === 'stripes'
      ? 'bands'
      : customization?.helmetPattern === 'split'
      ? 'split'
      : customization?.helmetPattern === 'solid'
      ? 'solid'
      : character.helmetStripes && !hasQuickHelmetOverride
      ? 'bands'
      : 'chevron');

  let glbCockpitDriver: ReturnType<typeof createCockpitGlbDriverParts> = null;
  if (!cockpitGlbCheck.allowed) {
    logPilotFallback(
      `buildCar3D(${character.id})`,
      cockpitGlbCheck.reason || 'desativado pelo perfil móvel'
    );
  } else if (!getCachedCharacterGlb('driver')) {
    logPilotFallback(
      `buildCar3D(${character.id})`,
      getCharacterGlbLoadFailureReason('driver')
    );
  } else {
    glbCockpitDriver = createCockpitGlbDriverParts({
      poseMode: isKart ? 'kart_seated' : 'f1_seated',
      driver: customDriver,
      suitColor: character.suitColor || (character.helmetStripes ? '#dc2626' : primaryHex),
      secondaryColor: character.secondaryColor || '#f8fafc',
      helmetColor: resolvedHelmetBase,
      helmetAcc1: resolvedHelmetAcc,
      helmetAcc2: primaryHex,
      helmetPattern: resolvedHelmetPattern,
      isSenna: Boolean(character.helmetStripes && !hasQuickHelmetOverride),
      carNumber: numberStr,
      sponsorText: sponsorLabel,
      teamLivery,
      isHeroPilot: isHeroCockpitPilot,
      textureDim: 512,
    });
    if (!glbCockpitDriver) {
      logPilotFallback(
        `buildCar3D(${character.id})`,
        'createCockpitGlbDriverParts retornou null após montar pivôs do .glb'
      );
    }
  }

  let torso: THREE.Object3D;
  let armLGroup: THREE.Group;
  let armRGroup: THREE.Group;
  let handRGroup: THREE.Group;
  let curledFingersGroup: THREE.Group;
  let victoryFistPivot: THREE.Group;
  let brazilFlagProp: THREE.Group;
  let headGroup: THREE.Group;
  let visorPivot: THREE.Group;
  let browL: THREE.Mesh;
  let browR: THREE.Mesh;
  let mouthNeutral: THREE.Mesh;
  let mouthSmile: THREE.Mesh;
  let mouthSpeak: THREE.Mesh;

  if (glbCockpitDriver) {
    torso = glbCockpitDriver.torsoMesh;
    armLGroup = glbCockpitDriver.armL;
    armRGroup = glbCockpitDriver.armR;
    headGroup = glbCockpitDriver.headGroup;
    visorPivot = glbCockpitDriver.visorPivot;

    handRGroup = new THREE.Group();
    handRGroup.name = 'handRGroup';
    curledFingersGroup = new THREE.Group();
    curledFingersGroup.name = 'curledFingersGroup';
    victoryFistPivot = new THREE.Group();
    victoryFistPivot.name = 'victoryFistPivot';
    handRGroup.add(curledFingersGroup, victoryFistPivot);
    armRGroup.add(handRGroup);

    browL = new THREE.Mesh();
    browR = new THREE.Mesh();
    mouthNeutral = new THREE.Mesh();
    mouthSmile = new THREE.Mesh();
    mouthSpeak = new THREE.Mesh();
    headGroup.add(browL, browR, mouthNeutral, mouthSmile, mouthSpeak);

    brazilFlagProp = new THREE.Group();
    brazilFlagProp.position.set(-0.06, -0.02, 0.34);
    brazilFlagProp.visible = false;
    const flagPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.85, 8),
      chromeMat
    );
    flagPole.position.y = 0.38;
    const flagCloth = new THREE.Mesh(
      new THREE.PlaneGeometry(0.56, 0.38, 6, 3),
      new THREE.MeshStandardMaterial({
        map: flagTexture,
        side: THREE.DoubleSide,
        roughness: 0.6,
      })
    );
    flagCloth.position.set(0.28, 0.6, 0);
    brazilFlagProp.add(flagPole, flagCloth);
    armRGroup.add(brazilFlagProp);

    pilotGroup.name = 'pilotGroup';
    armLGroup.name = 'armLGroup';
    armRGroup.name = 'armRGroup';
    visorPivot.name = 'visorPivot';
    pilotGroup.userData.basePos = new THREE.Vector3(0, basePilotY, basePilotZ);
    pilotGroup.userData.baseTorsoRotX = glbCockpitDriver.baseTorsoRotX;
    pilotGroup.userData.torsoMesh = torso;
    pilotGroup.userData.isGlbCockpitDriver = true;
    pilotGroup.userData.isKartCockpit = isKart;
    pilotGroup.userData.glbPivots = glbCockpitDriver.glbPivots;
    pilotGroup.userData.glbRigRoot = glbCockpitDriver.visualRoot.children[0] || null;
    pilotGroup.add(glbCockpitDriver.visualRoot);
    try {
      const glbHans = buildCockpitHansAndHarnessLod({
        bodyScaleX:
          customDriver?.bodyType === 'muscular'
            ? 1.15
            : customDriver?.bodyType === 'lean'
            ? 0.96
            : 1.04,
        torsoReclineX: glbCockpitDriver.baseTorsoRotX,
        isModern,
        collarColor: customDriver
          ? customDriver.suit.secondaryColor
          : character.secondaryColor || '#f8fafc',
        harnessColor: customDriver
          ? customDriver.suit.secondaryColor
          : character.secondaryColor || '#dc2626',
      });
      glbHans.highGroup.position.set(0, 0.015, isModern ? -0.01 : 0.005);
      glbHans.medGroup.position.copy(glbHans.highGroup.position);
      pilotGroup.add(glbHans.highGroup, glbHans.medGroup);
      const glbRigRoot = pilotGroup.userData.glbRigRoot as THREE.Object3D | null;
      const lodEntry = glbRigRoot?.userData?.characterLodEntry as CharacterLodEntry | undefined;
      if (lodEntry) {
        lodEntry.tiers.high.push(glbHans.highGroup);
        lodEntry.tiers.medium.push(glbHans.medGroup);
        lodEntry.triCounts.high += countObjectsTriangles([glbHans.highGroup]);
        lodEntry.triCounts.medium += countObjectsTriangles([glbHans.medGroup]);
        applyCharacterLodTier(lodEntry, lodEntry.currentTier);
      } else {
        glbHans.medGroup.visible = false;
      }
    } catch {
      // Optional harness overlay on GLB cockpit driver
    }
    chassisGroup.add(pilotGroup);
  } else {
    const suitTex = customDriver
      ? createCustomSuitTexture(customDriver, teamLivery)
      : createRacingSuitTexture(
          character.suitColor || (character.helmetStripes ? '#dc2626' : primaryHex),
          numberStr,
          character.secondaryColor || '#f8fafc',
          teamLivery
        );
    const suitMat = new THREE.MeshStandardMaterial({
      map: suitTex,
      normalMap: sharedSuitFabricDetails.normalMap,
      normalScale: new THREE.Vector2(0.38, 0.38),
      roughnessMap: sharedSuitFabricDetails.roughnessMap,
      roughness: 0.56,
      metalness: 0.08,
    });

    const bodyScaleX =
      customDriver?.bodyType === 'muscular' ? 1.2 : customDriver?.bodyType === 'lean' ? 0.96 : 1.08;
    const torsoReclineX = isKart ? -0.06 : isModern ? -0.44 : isFormulaCockpit ? -0.26 : -0.14;
    const upperArmLen = isModern ? 0.255 : 0.22;
    const forearmLen = isModern ? 0.255 : 0.22;

    const gloveMat = new THREE.MeshStandardMaterial({
      color: customDriver
        ? customDriver.suit.gloveColor
        : character.helmetStripes
        ? '#f8fafc'
        : '#111827',
      normalMap: sharedSuitFabricDetails.normalMap,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughness: 0.58,
    });

    const quickHelmetTex = hasQuickHelmetOverride
      ? createCustomHelmetTexture({
          firstName: '',
          lastName: '',
          nickname: '',
          nationality: 'Brasil',
          countryCode: 'BR',
          flagColors: ['#16a34a', '#facc15', '#1d4ed8'],
          startingAge: 24,
          faceShape: 'oval',
          skinTone: '#e2a67d',
          hairStyle: 'short',
          hairColor: '#292524',
          eyeColor: '#2c1810',
          heightCm: 175,
          bodyType: 'athletic',
          helmet: {
            baseColor: resolvedHelmetBase,
            accentColor1: resolvedHelmetAcc,
            accentColor2: primaryHex,
            pattern: resolvedHelmetPattern,
            visorTint: 'smoke',
            sponsorText: '',
            showFlag: false,
            showNumber: true,
          },
          suit: {
            primaryColor: primaryHex,
            secondaryColor: secondaryHex,
            sleeveStyle: 'striped',
            gloveColor: '#111827',
            bootColor: '#0f172a',
            sponsorText: '',
            showDriverName: false,
            showFlag: false,
          },
          carNumber: numberStr,
        })
      : null;
    const customHelmetTex = customDriver
      ? createCustomHelmetTexture(customDriver)
      : quickHelmetTex;
    const helmetMat = customHelmetTex
      ? makeTieredMaterial(carTier, {
          map: customHelmetTex,
          roughness: 0.24,
          metalness: 0.14,
          clearcoat: 0.78,
          clearcoatRoughness: 0.1,
          envMapIntensity: 0.72,
        })
      : character.helmetStripes
      ? makeTieredMaterial(carTier, {
          map: sharedSennaHelmetTex,
          roughness: 0.24,
          metalness: 0.14,
          clearcoat: 0.78,
          clearcoatRoughness: 0.1,
          envMapIntensity: 0.72,
        })
      : makeTieredMaterial(carTier, {
          color: new THREE.Color(resolvedHelmetBase),
          roughness: 0.26,
          metalness: 0.16,
          clearcoat: 0.74,
          clearcoatRoughness: 0.1,
          envMapIntensity: 0.72,
        });
    const visorStyle = getVisorMaterialColor(customDriver?.helmet.visorTint || 'smoke');

    try {
      const geoPack = getSculptedCharacterGeoPack();
      const highLodObjs: THREE.Object3D[] = [];
      const medLodObjs: THREE.Object3D[] = [];
      const lowLodObjs: THREE.Object3D[] = [];

      // Persistent Torso Group (reclines cleanly via torso.rotation.x, holding 3 LOD torso shells)
      const torsoGroup = new THREE.Group();
      torsoGroup.name = 'torso';
      torsoGroup.position.set(0, isModern ? -0.17 : -0.15, isModern ? -0.055 : -0.025);
      torsoGroup.rotation.x = torsoReclineX;
      torso = torsoGroup;

      const torsoHigh = new THREE.Mesh(geoPack.torsoCockpitHigh, suitMat);
      torsoHigh.scale.set(bodyScaleX, 1.0, 1.06);
      const torsoMed = new THREE.Mesh(geoPack.torsoCockpitMed, suitMat);
      torsoMed.scale.set(bodyScaleX, 1.0, 1.06);
      const torsoLow = new THREE.Mesh(geoPack.torsoCockpitLow, suitMat);
      torsoLow.scale.set(bodyScaleX, 1.0, 1.06);
      torsoGroup.add(torsoHigh, torsoMed, torsoLow);
      highLodObjs.push(torsoHigh);
      medLodObjs.push(torsoMed);
      lowLodObjs.push(torsoLow);

      // Formula 1 reclined cockpit legs extending forward into nosecone pedal box
      if (isFormulaCockpit) {
        [-0.085, 0.085].forEach((lx) => {
          const thighH = new THREE.Mesh(geoPack.thighHigh, suitMat);
          thighH.scale.set(0.84, 1.12, 0.84);
          thighH.rotation.x = Math.PI / 2 - 0.14;
          thighH.position.set(lx, -0.24, 0.24);
          const thighM = new THREE.Mesh(geoPack.thighMed, suitMat);
          thighM.scale.set(0.84, 1.12, 0.84);
          thighM.rotation.x = Math.PI / 2 - 0.14;
          thighM.position.set(lx, -0.24, 0.24);
          const thighL = new THREE.Mesh(geoPack.thighLow, suitMat);
          thighL.scale.set(0.84, 1.12, 0.84);
          thighL.rotation.x = Math.PI / 2 - 0.14;
          thighL.position.set(lx, -0.24, 0.24);
          pilotGroup.add(thighH, thighM, thighL);
          highLodObjs.push(thighH);
          medLodObjs.push(thighM);
          lowLodObjs.push(thighL);
        });
      }

      // Sculpted shoulder deltoids + balaclava neck
      [-0.168 * bodyScaleX, 0.168 * bodyScaleX].forEach((sx) => {
        const deltoidH = new THREE.Mesh(geoPack.jointCapHigh, suitMat);
        deltoidH.scale.set(0.064, 0.060, 0.064);
        deltoidH.position.set(sx, isModern ? -0.065 : -0.058, isModern ? 0.005 : 0.018);
        const deltoidM = new THREE.Mesh(geoPack.jointCapMed, suitMat);
        deltoidM.scale.set(0.064, 0.060, 0.064);
        deltoidM.position.copy(deltoidH.position);
        pilotGroup.add(deltoidH, deltoidM);
        highLodObjs.push(deltoidH);
        medLodObjs.push(deltoidM);
      });

      const neckBalaclavaMat = new THREE.MeshStandardMaterial({
        color: '#111827',
        normalMap: sharedSuitFabricDetails.normalMap,
        normalScale: new THREE.Vector2(0.32, 0.32),
        roughness: 0.78,
      });
      const neckBalaclavaH = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.084, 0.095, 24),
        neckBalaclavaMat
      );
      neckBalaclavaH.position.set(0, 0.004, isModern ? 0.005 : 0.015);
      const neckBalaclavaM = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.084, 0.095, 12),
        neckBalaclavaMat
      );
      neckBalaclavaM.position.copy(neckBalaclavaH.position);
      pilotGroup.add(neckBalaclavaH, neckBalaclavaM);
      highLodObjs.push(neckBalaclavaH);
      medLodObjs.push(neckBalaclavaM);

      // HANS collar + tether straps + 5-point racing harness (High & Med LODs)
      const hansAndHarness = buildCockpitHansAndHarnessLod({
        bodyScaleX,
        torsoReclineX,
        isModern,
        collarColor: customDriver ? customDriver.suit.secondaryColor : '#f8fafc',
        harnessColor: customDriver ? customDriver.suit.secondaryColor : '#dc2626',
      });
      pilotGroup.add(hansAndHarness.highGroup, hansAndHarness.medGroup);
      highLodObjs.push(hansAndHarness.highGroup);
      medLodObjs.push(hansAndHarness.medGroup);

      // Articulated Left & Right Arms (persistent pivots for solveDriverHandsToWheel)
      armLGroup = new THREE.Group();
      armLGroup.position.set(-0.19, isModern ? -0.065 : -0.06, isModern ? 0.01 : 0.04);
      armRGroup = new THREE.Group();
      armRGroup.position.set(0.19, isModern ? -0.065 : -0.06, isModern ? 0.01 : 0.04);

      const upperScaleY = upperArmLen / 0.24;
      const foreScaleY = forearmLen / 0.23;

      const buildArmChainMeshSet = (parentUpper: THREE.Group, forearmPivot: THREE.Group) => {
        const upH = new THREE.Mesh(geoPack.upperArmCockpitHigh, suitMat);
        upH.rotation.x = Math.PI / 2;
        upH.scale.set(1, upperScaleY, 1);
        upH.position.set(0, 0, upperArmLen * 0.5);

        const upM = new THREE.Mesh(geoPack.upperArmMed, suitMat);
        upM.rotation.x = Math.PI / 2;
        upM.scale.set(1, upperScaleY, 1);
        upM.position.copy(upH.position);

        const upL = new THREE.Mesh(geoPack.upperArmLow, suitMat);
        upL.rotation.x = Math.PI / 2;
        upL.scale.set(1, upperScaleY, 1);
        upL.position.copy(upH.position);

        const elbowH = new THREE.Mesh(geoPack.jointCapHigh, suitMat);
        elbowH.scale.set(0.046, 0.046, 0.050);
        const elbowM = new THREE.Mesh(geoPack.jointCapMed, suitMat);
        elbowM.scale.set(0.046, 0.046, 0.050);

        const foH = new THREE.Mesh(geoPack.forearmCockpitHigh, suitMat);
        foH.rotation.x = Math.PI / 2;
        foH.scale.set(1, foreScaleY, 1);
        foH.position.set(0, 0, forearmLen * 0.5);

        const foM = new THREE.Mesh(geoPack.forearmMed, suitMat);
        foM.rotation.x = Math.PI / 2;
        foM.scale.set(1, foreScaleY, 1);
        foM.position.copy(foH.position);

        const foL = new THREE.Mesh(geoPack.forearmLow, suitMat);
        foL.rotation.x = Math.PI / 2;
        foL.scale.set(1, foreScaleY, 1);
        foL.position.copy(foH.position);

        const gloveCuffH = new THREE.Mesh(
          new THREE.CylinderGeometry(0.036, 0.040, 0.042, 24),
          gloveMat
        );
        gloveCuffH.rotation.x = Math.PI / 2;
        gloveCuffH.position.set(0, 0, forearmLen - 0.018);

        parentUpper.add(upH, upM, upL);
        forearmPivot.add(elbowH, elbowM, foH, foM, foL, gloveCuffH);
        highLodObjs.push(upH, elbowH, foH, gloveCuffH);
        medLodObjs.push(upM, elbowM, foM);
        lowLodObjs.push(upL, foL);
      };

      const forearmPivotL = new THREE.Group();
      forearmPivotL.name = 'forearmPivotL';
      forearmPivotL.position.set(0, 0, upperArmLen);
      forearmPivotL.userData.baseRotY = 0;
      forearmPivotL.userData.baseRotZ = 0;
      buildArmChainMeshSet(armLGroup, forearmPivotL);

      const forearmPivotR = new THREE.Group();
      forearmPivotR.name = 'forearmPivotR';
      forearmPivotR.position.set(0, 0, upperArmLen);
      forearmPivotR.userData.baseRotY = 0;
      forearmPivotR.userData.baseRotZ = 0;
      buildArmChainMeshSet(armRGroup, forearmPivotR);

      // Left 5-finger Glove (3-level LOD)
      const gloveLParts = buildSculptedHandLodParts({
        side: -1,
        material: gloveMat,
        fingerCurlX: 0.95,
      });
      const gloveL = gloveLParts.group;
      gloveL.position.set(0, 0, forearmLen);
      highLodObjs.push(...gloveLParts.highObjs);
      medLodObjs.push(...gloveLParts.medObjs);
      lowLodObjs.push(...gloveLParts.lowObjs);
      forearmPivotL.add(gloveL);

      // Right 5-finger Glove preserving handRGroup / curledFingersGroup / victoryFistPivot contract
      handRGroup = new THREE.Group();
      handRGroup.position.set(0, 0, forearmLen);
      const palmRH = new THREE.Mesh(geoPack.palmHigh, gloveMat);
      palmRH.scale.set(0.96, 1.08, 0.50);
      const palmRM = new THREE.Mesh(geoPack.palmMed, gloveMat);
      palmRM.scale.set(0.95, 1.12, 0.54);
      const palmRL = new THREE.Mesh(geoPack.palmLow, gloveMat);
      handRGroup.add(palmRH, palmRM, palmRL);
      highLodObjs.push(palmRH);
      medLodObjs.push(palmRM);
      lowLodObjs.push(palmRL);

      curledFingersGroup = new THREE.Group();
      curledFingersGroup.position.set(0, 0.032, 0);
      const fingersHighSub = new THREE.Group();
      [
        { x: -0.021, scaleY: 0.92 },
        { x: -0.007, scaleY: 1.04 },
        { x: 0.0075, scaleY: 0.97 },
        { x: 0.021, scaleY: 0.80 },
      ].forEach((fs) => {
        const f = new THREE.Mesh(geoPack.fingerHigh, gloveMat);
        f.scale.set(1, fs.scaleY, 0.96);
        f.position.set(fs.x, 0.022, 0);
        fingersHighSub.add(f);
      });
      const thumbRH = new THREE.Mesh(geoPack.thumbHigh, gloveMat);
      thumbRH.position.set(-0.033, -0.004, 0.018);
      thumbRH.rotation.z = 0.72;
      fingersHighSub.add(thumbRH);

      const thumbRM = new THREE.Mesh(geoPack.thumbMed, gloveMat);
      thumbRM.position.set(-0.032, -0.004, 0.017);
      thumbRM.rotation.z = 0.68;

      curledFingersGroup.add(fingersHighSub, thumbRM);
      highLodObjs.push(fingersHighSub);
      medLodObjs.push(thumbRM);
      handRGroup.add(curledFingersGroup);

      victoryFistPivot = new THREE.Group();
      victoryFistPivot.position.set(0, 0.03, 0);
      handRGroup.add(victoryFistPivot);

      forearmPivotR.add(handRGroup);
      armLGroup.add(forearmPivotL);
      armRGroup.add(forearmPivotR);

      // Celebration National Flag Prop attached to driver's right forearm wrist (hidden during race)
      brazilFlagProp = new THREE.Group();
      brazilFlagProp.position.set(0, -0.005, forearmLen);
      brazilFlagProp.visible = false;
      const flagPole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.012, 0.85, 24),
        chromeMat
      );
      flagPole.position.y = 0.38;
      const flagCloth = new THREE.Mesh(
        new THREE.PlaneGeometry(0.56, 0.38, 6, 3),
        new THREE.MeshStandardMaterial({
          map: flagTexture,
          side: THREE.DoubleSide,
          roughness: 0.6,
        })
      );
      flagCloth.position.set(0.28, 0.6, 0);
      brazilFlagProp.add(flagPole, flagCloth);
      forearmPivotR.add(brazilFlagProp);

      armLGroup.userData.elbowPivot = forearmPivotL;
      armLGroup.userData.gloveObj = gloveL;
      armLGroup.userData.gloveCenterLocal = gloveL.position
        .clone()
        .add(new THREE.Vector3(0, 0.004, 0.006));
      armRGroup.userData.elbowPivot = forearmPivotR;
      armRGroup.userData.gloveObj = handRGroup;
      armRGroup.userData.gloveCenterLocal = handRGroup.position
        .clone()
        .add(new THREE.Vector3(0, 0.004, 0.006));

      pilotGroup.name = 'pilotGroup';
      armLGroup.name = 'armLGroup';
      armRGroup.name = 'armRGroup';
      handRGroup.name = 'handRGroup';
      curledFingersGroup.name = 'curledFingersGroup';
      victoryFistPivot.name = 'victoryFistPivot';
      pilotGroup.userData.basePos = new THREE.Vector3(0, basePilotY, basePilotZ);
      pilotGroup.userData.baseTorsoRotX = torsoReclineX;
      pilotGroup.userData.torsoMesh = torso;
      pilotGroup.add(torso, armLGroup, armRGroup);

      // Articulated Driver Head + Realistic Sculpted Face + Detailed 3-Tier LOD Helmet + Shared Visor Pivot
      headGroup = new THREE.Group();
      headGroup.name = 'headGroup';
      headGroup.position.set(0, 0.055, 0);

      const skinColorHex = customDriver?.skinTone || '#e2a67d';
      const skinMat = makeTieredMaterial(auxTier, {
        color: skinColorHex,
        roughness: 0.62,
        normalMap: sharedSkinDetails.normalMap,
        normalScale: new THREE.Vector2(0.28, 0.28),
        roughnessMap: sharedSkinDetails.roughnessMap,
        envMapIntensity: 0.42,
      });
      const skinShadowMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(skinColorHex).multiplyScalar(0.68),
        roughness: 0.76,
      });
      const browMat = new THREE.MeshStandardMaterial({
        color: customDriver?.hairColor || '#292524',
        roughness: 0.78,
        normalMap: sharedHairDetails.normalMap,
        normalScale: new THREE.Vector2(0.35, 0.35),
      });

      const cockpitFaceGroup = new THREE.Group();
      cockpitFaceGroup.position.set(0, 0.006, 0.022);
      const faceHead = new THREE.Mesh(
        createSculptedHeadGeometry(customDriver?.faceShape || 'oval'),
        skinMat
      );
      faceHead.scale.setScalar(1.03);
      cockpitFaceGroup.add(faceHead);

      const nose = createSculptedNoseGroup(skinMat, skinShadowMat);
      nose.position.set(0, 0.008, 0.148);
      cockpitFaceGroup.add(nose);

      const eyeColorStr = customDriver?.eyeColor || '#2c1810';
      const leftEye = createDetailedEyeUnit(-1, eyeColorStr, skinMat, browMat, skinShadowMat);
      leftEye.group.position.set(-0.044, 0.024, 0.138);
      const rightEye = createDetailedEyeUnit(1, eyeColorStr, skinMat, browMat, skinShadowMat);
      rightEye.group.position.set(0.044, 0.024, 0.138);
      cockpitFaceGroup.add(leftEye.group, rightEye.group);
      headGroup.add(cockpitFaceGroup);
      highLodObjs.push(cockpitFaceGroup);

      browL = leftEye.browMesh;
      browL.position.set(-0.044, 0.056, 0.168);
      browR = rightEye.browMesh;
      browR.position.set(0.044, 0.056, 0.168);
      headGroup.add(browL, browR);
      highLodObjs.push(browL, browR);

      const neutralLipCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.024, 0.001, -0.006),
        new THREE.Vector3(-0.008, 0.0028, 0.002),
        new THREE.Vector3(0, 0.0014, 0.003),
        new THREE.Vector3(0.008, 0.0028, 0.002),
        new THREE.Vector3(0.024, 0.001, -0.006),
      ]);
      mouthNeutral = new THREE.Mesh(
        new THREE.TubeGeometry(neutralLipCurve, 14, 0.0046, 8, false),
        new THREE.MeshStandardMaterial({ color: '#9c4c3e', roughness: 0.48, envMapIntensity: 0.45 })
      );
      mouthNeutral.position.set(0, -0.052, 0.150);
      cockpitFaceGroup.add(mouthNeutral);

      const smileCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.024, 0.008, -0.007),
        new THREE.Vector3(-0.011, -0.002, 0.001),
        new THREE.Vector3(0, -0.005, 0.003),
        new THREE.Vector3(0.011, -0.002, 0.001),
        new THREE.Vector3(0.024, 0.008, -0.007),
      ]);
      mouthSmile = new THREE.Mesh(
        new THREE.TubeGeometry(smileCurve, 14, 0.0052, 8, false),
        new THREE.MeshStandardMaterial({ color: '#a85546', roughness: 0.42, envMapIntensity: 0.5 })
      );
      const smileTeeth = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.02, 0.009, 12, 1, false, -0.75, 1.5),
        new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.28, envMapIntensity: 0.6 })
      );
      smileTeeth.position.set(0, 0.001, -0.016);
      mouthSmile.add(smileTeeth);
      mouthSmile.position.set(0, -0.050, 0.151);
      mouthSmile.visible = false;
      cockpitFaceGroup.add(mouthSmile);

      mouthSpeak = new THREE.Mesh(
        new THREE.SphereGeometry(0.018, 14, 12),
        new THREE.MeshStandardMaterial({ color: '#451212', roughness: 0.72 })
      );
      const speakLipRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.017, 0.0042, 8, 16),
        new THREE.MeshStandardMaterial({ color: '#9c4c3e', roughness: 0.46 })
      );
      speakLipRing.position.z = 0.005;
      mouthSpeak.add(speakLipRing);
      mouthSpeak.scale.set(1.3, 0.7, 0.45);
      mouthSpeak.position.set(0, -0.052, 0.150);
      mouthSpeak.visible = false;
      cockpitFaceGroup.add(mouthSpeak);

      // Medium/Low inner dark balaclava head silhouette inside helmet shell
      const innerFaceMed = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 8), skinMat);
      innerFaceMed.position.set(0, 0.006, 0.018);
      headGroup.add(innerFaceMed);
      medLodObjs.push(innerFaceMed);

      // 3-Tier Helmet Shells with unified hinged visorPivot
      const cockpitHelmetHigh = buildDetailedHelmetAssembly({
        shellMaterial: helmetMat,
        chinColor: resolvedHelmetBase,
        visorColor: visorStyle.color,
        visorOpacity: visorStyle.opacity,
        visorBrowColor: resolvedHelmetAcc,
        scale: 1.045,
        includeInteriorPads: true,
        lodTier: 'high',
        materialTier: carTier,
      });
      const cockpitHelmetMed = buildDetailedHelmetAssembly({
        shellMaterial: helmetMat,
        chinColor: resolvedHelmetBase,
        visorColor: visorStyle.color,
        visorOpacity: visorStyle.opacity,
        visorBrowColor: resolvedHelmetAcc,
        scale: 1.045,
        includeInteriorPads: false,
        lodTier: 'medium',
        materialTier: carTier,
      });
      const cockpitHelmetLow = buildDetailedHelmetAssembly({
        shellMaterial: helmetMat,
        chinColor: resolvedHelmetBase,
        visorColor: visorStyle.color,
        visorOpacity: visorStyle.opacity,
        visorBrowColor: resolvedHelmetAcc,
        scale: 1.045,
        includeInteriorPads: false,
        lodTier: 'low',
        materialTier: carTier,
      });

      if (character.helmetStripes && !customDriver && !hasQuickHelmetOverride) {
        const gBandMat = new THREE.MeshStandardMaterial({
          color: '#16a34a',
          roughness: 0.28,
          side: THREE.DoubleSide,
        });
        const bBandMat = new THREE.MeshStandardMaterial({
          color: '#1e3a8a',
          roughness: 0.28,
          side: THREE.DoubleSide,
        });
        const greenBand = new THREE.Mesh(
          new THREE.CylinderGeometry(0.219, 0.219, 0.03, 24, 1, true, Math.PI * 0.28, Math.PI * 1.44),
          gBandMat
        );
        greenBand.position.y = -0.018;
        const blueBand = new THREE.Mesh(
          new THREE.CylinderGeometry(0.216, 0.216, 0.03, 24, 1, true, Math.PI * 0.28, Math.PI * 1.44),
          bBandMat
        );
        blueBand.position.y = -0.052;
        cockpitHelmetHigh.helmetGroup.add(greenBand, blueBand);
      }

      // Unified visorPivot rotating all 3 visor LODs synchronously
      visorPivot = new THREE.Group();
      visorPivot.name = 'visorPivot';
      visorPivot.position.copy(cockpitHelmetHigh.visorPivot.position);
      cockpitHelmetHigh.visorPivot.position.set(0, 0, 0);
      cockpitHelmetMed.visorPivot.position.set(0, 0, 0);
      cockpitHelmetLow.visorPivot.position.set(0, 0, 0);
      cockpitHelmetHigh.helmetGroup.remove(cockpitHelmetHigh.visorPivot);
      cockpitHelmetMed.helmetGroup.remove(cockpitHelmetMed.visorPivot);
      cockpitHelmetLow.helmetGroup.remove(cockpitHelmetLow.visorPivot);
      visorPivot.add(
        cockpitHelmetHigh.visorPivot,
        cockpitHelmetMed.visorPivot,
        cockpitHelmetLow.visorPivot
      );

      highLodObjs.push(cockpitHelmetHigh.helmetGroup, cockpitHelmetHigh.visorPivot);
      medLodObjs.push(cockpitHelmetMed.helmetGroup, cockpitHelmetMed.visorPivot);
      lowLodObjs.push(cockpitHelmetLow.helmetGroup, cockpitHelmetLow.visorPivot);

      headGroup.add(
        cockpitHelmetHigh.helmetGroup,
        cockpitHelmetMed.helmetGroup,
        cockpitHelmetLow.helmetGroup,
        visorPivot
      );
      pilotGroup.add(headGroup);
      chassisGroup.add(pilotGroup);

      registerCharacterLod({
        root: pilotGroup,
        tiers: {
          high: highLodObjs,
          medium: medLodObjs,
          low: lowLodObjs,
        },
        triCounts: {
          high: countObjectsTriangles(highLodObjs),
          medium: countObjectsTriangles(medLodObjs),
          low: countObjectsTriangles(lowLodObjs),
        },
        isHero: isHeroCockpitPilot,
      });
    } catch {
      // Fallback to simple capsule cockpit driver if sculpted assembly fails
      pilotGroup.clear();
      torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.175, 0.2, 6, 10), suitMat);
      torso.scale.set(bodyScaleX, 1.0, 0.74);
      torso.position.set(0, isModern ? -0.17 : -0.15, isModern ? -0.055 : -0.025);
      torso.rotation.x = torsoReclineX;

      armLGroup = new THREE.Group();
      armLGroup.position.set(-0.19, isModern ? -0.065 : -0.06, isModern ? 0.01 : 0.04);
      armRGroup = new THREE.Group();
      armRGroup.position.set(0.19, isModern ? -0.065 : -0.06, isModern ? 0.01 : 0.04);
      const uGeo = new THREE.CapsuleGeometry(0.05, Math.max(0.08, upperArmLen - 0.08), 4, 8);
      uGeo.rotateX(Math.PI / 2);
      const fGeo = new THREE.CapsuleGeometry(0.042, Math.max(0.08, forearmLen - 0.08), 4, 8);
      fGeo.rotateX(Math.PI / 2);
      const uL = new THREE.Mesh(uGeo, suitMat);
      uL.position.set(0, 0, upperArmLen * 0.5);
      const fPL = new THREE.Group();
      fPL.name = 'forearmPivotL';
      fPL.position.set(0, 0, upperArmLen);
      const fL = new THREE.Mesh(fGeo, suitMat);
      fL.position.set(0, 0, forearmLen * 0.5);
      const gL = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.06, 0.036), gloveMat);
      gL.position.set(0, 0, forearmLen);
      fPL.add(fL, gL);
      armLGroup.add(uL, fPL);

      const uR = new THREE.Mesh(uGeo, suitMat);
      uR.position.set(0, 0, upperArmLen * 0.5);
      const fPR = new THREE.Group();
      fPR.name = 'forearmPivotR';
      fPR.position.set(0, 0, upperArmLen);
      const fR = new THREE.Mesh(fGeo, suitMat);
      fR.position.set(0, 0, forearmLen * 0.5);
      handRGroup = new THREE.Group();
      handRGroup.position.set(0, 0, forearmLen);
      handRGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.06, 0.036), gloveMat));
      curledFingersGroup = new THREE.Group();
      victoryFistPivot = new THREE.Group();
      handRGroup.add(curledFingersGroup, victoryFistPivot);
      fPR.add(fR, handRGroup);
      armRGroup.add(uR, fPR);

      brazilFlagProp = new THREE.Group();
      brazilFlagProp.visible = false;
      fPR.add(brazilFlagProp);

      armLGroup.userData.elbowPivot = fPL;
      armLGroup.userData.gloveObj = gL;
      armLGroup.userData.gloveCenterLocal = gL.position.clone();
      armRGroup.userData.elbowPivot = fPR;
      armRGroup.userData.gloveObj = handRGroup;
      armRGroup.userData.gloveCenterLocal = handRGroup.position.clone();

      headGroup = new THREE.Group();
      headGroup.name = 'headGroup';
      headGroup.position.set(0, 0.055, 0);
      const fallbackHelmet = buildDetailedHelmetAssembly({
        shellMaterial: helmetMat,
        chinColor: resolvedHelmetBase,
        visorColor: visorStyle.color,
        visorOpacity: visorStyle.opacity,
        visorBrowColor: resolvedHelmetAcc,
        scale: 1.045,
        lodTier: 'low',
        materialTier: carTier,
      });
      visorPivot = fallbackHelmet.visorPivot;
      visorPivot.name = 'visorPivot';
      browL = new THREE.Mesh();
      browR = new THREE.Mesh();
      mouthNeutral = new THREE.Mesh();
      mouthSmile = new THREE.Mesh();
      mouthSpeak = new THREE.Mesh();
      headGroup.add(fallbackHelmet.helmetGroup, browL, browR, mouthNeutral, mouthSmile, mouthSpeak);

      pilotGroup.name = 'pilotGroup';
      armLGroup.name = 'armLGroup';
      armRGroup.name = 'armRGroup';
      handRGroup.name = 'handRGroup';
      curledFingersGroup.name = 'curledFingersGroup';
      victoryFistPivot.name = 'victoryFistPivot';
      pilotGroup.userData.basePos = new THREE.Vector3(0, basePilotY, basePilotZ);
      pilotGroup.userData.baseTorsoRotX = torsoReclineX;
      pilotGroup.userData.torsoMesh = torso;
      pilotGroup.add(torso, armLGroup, armRGroup, headGroup);
      chassisGroup.add(pilotGroup);
    }
  }

  // Calibrate seated height/Z (within cockpit bounds) and initial 9h/15h hand-to-wheel pose
  const cockpitSeatBounds = isKart
    ? { minY: 0.54, maxY: 0.72, minZ: -0.08, maxZ: 0.16 }
    : isModern
    ? { minY: 0.56, maxY: 0.69, minZ: 0.01, maxZ: 0.22 }
    : isClosedCockpit
    ? { minY: 0.60, maxY: 0.76, minZ: 0.03, maxZ: 0.22 }
    : { minY: 0.58, maxY: 0.72, minZ: 0.04, maxZ: 0.22 };
  const locatedWheel = chassisGroup.getObjectByName('steeringWheel') || steeringWheel || null;
  solveDriverHandsToWheel({
    solveRoot: chassisGroup,
    wheel: locatedWheel,
    armL: armLGroup,
    armR: armRGroup,
    pilotSeatGroup: pilotGroup,
    adjustSeat: true,
    seatBounds: cockpitSeatBounds,
    preserveCurrentIfMissing: true,
  });
  const initGlbRigRoot = pilotGroup.userData.glbRigRoot as THREE.Object3D | null | undefined;
  if (initGlbRigRoot?.userData?.hasSkeleton) {
    syncGlbPilotBoneBindings(initGlbRigRoot);
  }

  // 10. Tubular Carbon Suspension Wishbones & Pushrods (skipped for Kart & Closed-Wheel GT/LMP)
  if (!isKart && !isClosedCockpit) {
    const suspPairs: [THREE.Vector3, THREE.Vector3][] = [
      // Front Left upper/lower A-arms & pushrod
      [new THREE.Vector3(-0.22, 0.38, 1.42), new THREE.Vector3(-0.88, 0.4, 1.55)],
      [new THREE.Vector3(-0.22, 0.38, 1.68), new THREE.Vector3(-0.88, 0.4, 1.55)],
      [new THREE.Vector3(-0.2, 0.22, 1.42), new THREE.Vector3(-0.88, 0.26, 1.55)],
      [new THREE.Vector3(-0.2, 0.22, 1.68), new THREE.Vector3(-0.88, 0.26, 1.55)],
      [new THREE.Vector3(-0.22, 0.45, 1.55), new THREE.Vector3(-0.85, 0.26, 1.55)],
      // Front Right
      [new THREE.Vector3(0.22, 0.38, 1.42), new THREE.Vector3(0.88, 0.4, 1.55)],
      [new THREE.Vector3(0.22, 0.38, 1.68), new THREE.Vector3(0.88, 0.4, 1.55)],
      [new THREE.Vector3(0.2, 0.22, 1.42), new THREE.Vector3(0.88, 0.26, 1.55)],
      [new THREE.Vector3(0.2, 0.22, 1.68), new THREE.Vector3(0.88, 0.26, 1.55)],
      [new THREE.Vector3(0.22, 0.45, 1.55), new THREE.Vector3(0.85, 0.26, 1.55)],
      // Rear Left
      [new THREE.Vector3(-0.22, 0.38, -1.2), new THREE.Vector3(-0.86, 0.42, -1.35)],
      [new THREE.Vector3(-0.22, 0.38, -1.52), new THREE.Vector3(-0.86, 0.42, -1.35)],
      [new THREE.Vector3(-0.2, 0.22, -1.2), new THREE.Vector3(-0.86, 0.28, -1.35)],
      [new THREE.Vector3(-0.2, 0.22, -1.52), new THREE.Vector3(-0.86, 0.28, -1.35)],
      // Rear Right
      [new THREE.Vector3(0.22, 0.38, -1.2), new THREE.Vector3(0.86, 0.42, -1.35)],
      [new THREE.Vector3(0.22, 0.38, -1.52), new THREE.Vector3(0.86, 0.42, -1.35)],
      [new THREE.Vector3(0.2, 0.22, -1.2), new THREE.Vector3(0.86, 0.28, -1.35)],
      [new THREE.Vector3(0.2, 0.22, -1.52), new THREE.Vector3(0.86, 0.28, -1.35)],
    ];
    suspPairs.forEach(([p1, p2]) => {
      detailLodGroup.add(createTubularStrut(p1, p2, 0.017, carbonMat));
    });
  }

  // 11. FIA Rain/Brake LED & Exhausts (Formula open-wheel cars have no floating front headlights)
  if (!isKart && !isClosedCockpit) {
    const centerRainLed = new THREE.Mesh(
      new THREE.BoxGeometry(isModern ? 0.085 : 0.13, isModern ? 0.14 : 0.16, 0.07),
      brakeMat
    );
    centerRainLed.position.set(0, isModern ? 0.23 : 0.26, isModern ? -2.06 : -2.02);
    chassisGroup.add(centerRainLed);
    brakeLights.push(centerRainLed);

    if (isModern) {
      const mainExhaust = new THREE.Mesh(
        new THREE.CylinderGeometry(0.056, 0.062, 0.22, 14).rotateX(Math.PI / 2),
        chromeMat
      );
      mainExhaust.position.set(0, 0.36, -1.92);
      chassisGroup.add(mainExhaust);
    } else {
      const exhaustPipeGeo = new THREE.CylinderGeometry(0.055, 0.06, 0.24, 14);
      exhaustPipeGeo.rotateX(Math.PI / 2);
      [-0.14, 0.14].forEach((ox) => {
        const pipe = new THREE.Mesh(exhaustPipeGeo, chromeMat);
        pipe.position.set(ox, 0.34, -1.88);
        chassisGroup.add(pipe);
      });
    }
  }

  // 12. Crowned F1 / GT / Kart Tires, Stepped Alloy Barrels, Twin Spokes & Cross-Drilled Brakes
  const wheelMeshes: THREE.Mesh[] = [];
  const tireCompoundRings: THREE.Mesh[] = [];
  const brakeDiscMat = isKart ? null : sharedBrakeDiscMat.clone();
  if (brakeDiscMat) {
    brakeDiscMat.userData = {};
  }
  const caliperMat = isLotus ? sharedCaliperMatGold : sharedCaliperMatRed;

  function makeWheelGroup(isFront: boolean, isLeft: boolean): THREE.Group {
    const group = new THREE.Group();
    group.rotation.order = 'YXZ';
    const outerDir = isLeft ? -1 : 1;
    const radius = isKart
      ? isFront
        ? 0.18
        : 0.2
      : isClosedCockpit
      ? isFront
        ? 0.34
        : 0.36
      : isFront
      ? 0.36
      : 0.4;
    group.userData.wheelRadius = radius;
    const width = isKart
      ? isFront
        ? 0.18
        : 0.24
      : isClosedCockpit
      ? isFront
        ? 0.29
        : 0.33
      : isFront
      ? 0.34
      : 0.46;

    const tireGeo = createCrownedTireGeo(radius, width);
    const rimGeo = createSteppedRimBarrelGeo(radius, width, isLeft);

    const wheelContainer = new THREE.Group();
    const tire = new THREE.Mesh(tireGeo, isFront ? tireMatFront : tireMatRear);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    tire.castShadow = true;
    tire.receiveShadow = true;
    wheelContainer.add(tire, rim);

    // Recessed wheel hub collar + anodized center-lock hex nut
    const hubCap = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.18, radius * 0.2, width * 0.14, 14),
      darkTrimMat
    );
    hubCap.rotation.z = Math.PI / 2;
    hubCap.position.x = outerDir * (isModern ? width * 0.42 : width * 0.32);
    const locknut = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.1, radius * 0.125, width * 0.18, 6),
      isLotus || isMp4Livery || isWilliams || isToleman ? goldMat : chromeMat
    );
    locknut.rotation.z = Math.PI / 2;
    locknut.position.x = outerDir * (isModern ? width * 0.45 : width * 0.37);
    wheelContainer.add(hubCap, locknut);

    const ringRadius = radius * (isModern ? 0.75 : isHistoricEraCar ? 0.67 : isKart ? 0.72 : 0.73);
    const ringTube = isKart
      ? 0.014
      : isHistoricEraCar && !customization?.tireWallColor
      ? 0.015
      : 0.024;
    const ringGeoBase = new THREE.TorusGeometry(ringRadius, ringTube, 10, 32);
    ringGeoBase.rotateY(Math.PI / 2);
    const ringGeoOuter = ringGeoBase.clone().translate(outerDir * width * 0.502, 0, 0);
    const ringGeoInner = ringGeoBase.clone().translate(-outerDir * width * 0.502, 0, 0);
    const mergedRingGeo = mergeGeometries([ringGeoOuter, ringGeoInner], false) || ringGeoBase;
    ringGeoOuter.dispose();
    ringGeoInner.dispose();
    if (mergedRingGeo !== ringGeoBase) ringGeoBase.dispose();
    const ringMat = new THREE.MeshStandardMaterial({
      color: tireWallHex,
      emissive: tireWallHex,
      emissiveIntensity: 0.16,
      roughness: isHistoricEraCar ? 0.52 : 0.34,
      metalness: 0.04,
    });
    const ringMesh = new THREE.Mesh(mergedRingGeo, ringMat);
    wheelContainer.add(ringMesh);
    tireCompoundRings.push(ringMesh);

    // Recessed spokes or 18-inch F1 carbon aero wheel cover
    const spokeX = outerDir * width * 0.31;
    if (isModern) {
      // Sculpted satin-carbon 18-inch F1 aero wheel cover disc with signature concentric spectrum ring
      const coverDisc = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.585, radius * 0.57, 0.022, 26),
        sharedModernWheelCoverMat
      );
      coverDisc.rotation.z = outerDir < 0 ? Math.PI / 2 : -Math.PI / 2;
      coverDisc.position.x = outerDir * width * 0.415;
      wheelContainer.add(coverDisc);

      if (customization?.rimColor) {
        const customRimRing = new THREE.Mesh(
          new THREE.TorusGeometry(radius * 0.56, 0.012, 8, 26),
          rimMat
        );
        customRimRing.rotation.y = Math.PI / 2;
        customRimRing.position.x = outerDir * width * 0.43;
        wheelContainer.add(customRimRing);
      }
    } else if (isKart) {
      const spokeGeo = new THREE.BoxGeometry(0.018, radius * 0.48, 0.022);
      for (let sp = 0; sp < 4; sp++) {
        const ang = (sp * Math.PI) / 2;
        const spoke = new THREE.Mesh(spokeGeo, rimMat);
        spoke.position.set(spokeX, Math.cos(ang) * radius * 0.25, Math.sin(ang) * radius * 0.25);
        spoke.rotation.x = ang;
        wheelContainer.add(spoke);
      }
    } else if (isMp4Livery || isLotus || isToleman || isWilliams || character.carModelType === 'touring') {
      // Era-specific classic 13-inch deep-dish wheels (multi-spoke BBS gold for Lotus, 5/6-spoke Dymag/OZ for McLaren/Williams)
      const rimMatEra = isLotus ? goldMat : rimMat;
      const innerRing = new THREE.Mesh(
        new THREE.TorusGeometry(radius * 0.36, 0.012, 8, 22),
        rimMatEra
      );
      innerRing.rotation.y = Math.PI / 2;
      innerRing.position.x = spokeX;
      wheelContainer.add(innerRing);

      const spokeCount = isLotus || isWilliams ? 10 : isMp4Livery ? 5 : 6;
      const spokeGeo = new THREE.BoxGeometry(0.022, radius * 0.43, isLotus || isWilliams ? 0.018 : 0.032);
      for (let sp = 0; sp < spokeCount; sp++) {
        const ang = (sp * Math.PI * 2) / spokeCount;
        const spoke = new THREE.Mesh(spokeGeo, rimMatEra);
        spoke.position.set(spokeX, Math.cos(ang) * radius * 0.27, Math.sin(ang) * radius * 0.27);
        spoke.rotation.x = ang;
        wheelContainer.add(spoke);
      }
    } else {
      // Modern closed GT/LMP 5 twin-Y racing spokes
      const spokeGeo = new THREE.BoxGeometry(0.024, radius * 0.44, 0.018);
      for (let sp = 0; sp < 5; sp++) {
        const baseAng = (sp * Math.PI * 2) / 5;
        [-0.18, 0.18].forEach((offset) => {
          const ang = baseAng + offset;
          const spoke = new THREE.Mesh(spokeGeo, rimMat);
          spoke.position.set(
            spokeX,
            Math.cos(ang) * radius * 0.29,
            Math.sin(ang) * radius * 0.29
          );
          spoke.rotation.x = baseAng + offset * 1.4;
          wheelContainer.add(spoke);
        });
      }
    }

    if (!isKart && brakeDiscMat) {
      // Cross-drilled metallic rotor + hub bell inside wheelContainer (rotates with wheel)
      const discX = outerDir * width * 0.06;
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.44, radius * 0.44, 0.036, 22),
        brakeDiscMat
      );
      disc.rotation.z = Math.PI / 2;
      disc.position.x = discX;

      const rotorBell = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.2, radius * 0.22, 0.048, 16),
        darkTrimMat
      );
      rotorBell.rotation.z = Math.PI / 2;
      rotorBell.position.x = discX;
      wheelContainer.add(disc, rotorBell);

      // Fixed multi-piston monoblock brake caliper + inboard carbon cooling duct
      const caliper = new THREE.Mesh(
        new THREE.BoxGeometry(0.065, radius * 0.34, radius * 0.2),
        caliperMat
      );
      caliper.position.set(discX, radius * 0.14, -radius * 0.26);
      caliper.rotation.x = -0.45;

      const brakeDuct = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.38, radius * 0.34, 0.05, 14, 1, false, 0, Math.PI * 1.05),
        carbonMat
      );
      brakeDuct.rotation.z = Math.PI / 2;
      brakeDuct.rotation.x = isLeft ? -0.35 : 0.35;
      brakeDuct.position.set(-outerDir * width * 0.34, 0, 0);

      group.add(wheelContainer, caliper, brakeDuct);
    } else {
      group.add(wheelContainer);
    }

    const zPos = isKart
      ? isFront
        ? 0.75
        : -0.66
      : isClosedCockpit
      ? isFront
        ? 1.48
        : -1.32
      : isFront
      ? 1.55
      : -1.35;
    const xPos = isKart
      ? isLeft
        ? -0.62
        : 0.62
      : isClosedCockpit
      ? isLeft
        ? -0.86
        : 0.86
      : isLeft
      ? -0.98
      : 0.98;
    const wheelExclude = new Set<THREE.Object3D>([tire, ringMesh]);
    mergeStaticMeshesInGroup(wheelContainer, wheelExclude);

    group.position.set(xPos, radius, zPos);

    wheelMeshes.push(tire);
    return group;
  }

  const wheelFrontLeft = makeWheelGroup(true, true);
  const wheelFrontRight = makeWheelGroup(true, false);
  const wheelRearLeft = makeWheelGroup(false, true);
  const wheelRearRight = makeWheelGroup(false, false);
  root.add(wheelFrontLeft, wheelFrontRight, wheelRearLeft, wheelRearRight);

  // Batch static sub-meshes per material inside each rigid assembly group to slash draw calls
  const emptyExclude = new Set<THREE.Object3D>();
  mergeStaticMeshesInGroup(detailLodGroup, emptyExclude);
  mergeStaticMeshesInGroup(
    frontWingGroup,
    new Set<THREE.Object3D>([frontWingLeftPlate, frontWingRightPlate, frontWingFlap])
  );
  const rwExclude = new Set<THREE.Object3D>();
  if (rearWingLeftPlate) rwExclude.add(rearWingLeftPlate);
  if (rearWingRightPlate) rwExclude.add(rearWingRightPlate);
  mergeStaticMeshesInGroup(rearWingGroup, rwExclude);
  mergeStaticMeshesInGroup(steeringWheel, new Set<THREE.Object3D>(shiftLeds));

  const chassisExclude = new Set<THREE.Object3D>([
    detailLodGroup,
    frontWingGroup,
    rearWingGroup,
    steeringWheel,
    pilotGroup,
    ...scuffOverlayMeshes,
    ...brakeLights,
    ...headLights,
  ]);
  mergeStaticMeshesInGroup(chassisGroup, chassisExclude);

  const shadowCasters: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh && obj.castShadow) {
      shadowCasters.push(obj as THREE.Mesh);
    }
  });

  return {
    root,
    chassisGroup,
    detailLodGroup,
    wheelFrontLeft,
    wheelFrontRight,
    wheelRearLeft,
    wheelRearRight,
    wheelMeshes,
    tireCompoundRings,
    brakeLights,
    headLights,
    brakeDiscMat,
    wheelRadius: isKart ? 0.19 : 0.38,
    steeringWheel,
    shiftLeds,
    frontWingGroup,
    frontWingBaseY: frontWingGroup.position.y,
    frontWingLeftPlate,
    frontWingRightPlate,
    frontWingFlap,
    rearWingGroup,
    rearWingBaseY: rearWingGroup.position.y,
    rearWingLeftPlate,
    rearWingRightPlate,
    scuffOverlayMeshes,
    bodyMaterials,
    pilotGroup,
    headGroup,
    visorPivot,
    armLGroup,
    armRGroup,
    handRGroup,
    victoryFistPivot,
    curledFingersGroup,
    browL,
    browR,
    mouthNeutral,
    mouthSmile,
    mouthSpeak,
    brazilFlagProp,
    shadowCasters,
  };
}

/**
 * Distance-based LOD toggle to keep 60 FPS by hiding fine carbon suspension struts,
 * seatbelts, and wing mirrors when cars are >68m away from camera.
 */
export function setCarShadowCasting(
  components: CarMeshComponents,
  enabled: boolean
) {
  const list = components.shadowCasters;
  if (!list || list.length === 0) return;
  if (list[0].castShadow === enabled) return;
  for (let i = 0; i < list.length; i++) {
    list[i].castShadow = enabled;
  }
}

export function updateCarLOD(
  components: CarMeshComponents,
  distToCamera: number,
  maxDetailDist = 46,
  isAiCar = false
) {
  components.detailLodGroup.visible = distToCamera < maxDetailDist;
  if (isAiCar && components.bodyMaterials.length > 0) {
    const wantNoClearcoat = distToCamera > 36;
    for (let i = 0; i < components.bodyMaterials.length; i++) {
      const bm = components.bodyMaterials[i];
      if (!(bm instanceof THREE.MeshPhysicalMaterial)) continue;
      if (bm.userData?.clearcoatEnabled === false) continue;
      if (Boolean(bm.userData._lodNoClearcoat) === wantNoClearcoat) continue;
      bm.userData._lodNoClearcoat = wantNoClearcoat;
      bm.clearcoat = wantNoClearcoat
        ? 0
        : typeof bm.userData?._lastCc === 'number'
        ? bm.userData._lastCc
        : typeof bm.userData?.baseClearcoat === 'number'
        ? bm.userData.baseClearcoat
        : 0.96;
    }
  }
}

/**
 * Updates suspension movement, steering wheel, RPM LEDs, tire rotation, tire wear,
 * visual wing/body damage, and brake LEDs.
 */
export function updateCarVisuals(
  components: CarMeshComponents,
  steerAngle: number,
  speed: number,
  isBraking: boolean,
  deltaTime: number,
  options?: {
    rpm?: number;
    suspensionPitch?: number;
    suspensionRoll?: number;
    suspensionHeave?: number;
    frontWingHealth?: number;
    rearWingHealth?: number;
    suspensionHealth?: number;
    chassisHealth?: number;
    tireWear?: number;
    wheelWears?: { fl: number; fr: number; rl: number; rr: number };
    driverMode?: DriverAnimMode;
    animProgress?: number;
    speakPulse?: number;
    lowDetailDistance?: boolean;
    skipDriverAnim?: boolean;
    brakeTemp?: number;
    brakeIntensity?: number;
  }
) {
  const isFar = Boolean(options?.lowDetailDistance);
  const frontWheelTurn = steerAngle * 0.52;
  components.wheelFrontLeft.rotation.y = frontWheelTurn;
  components.wheelFrontRight.rotation.y = frontWheelTurn;
  if (!isFar) {
    components.steeringWheel.rotation.z = -steerAngle * 1.15;
  }

  const suspHealth = options?.suspensionHealth !== undefined
    ? Math.max(0, Math.min(100, options.suspensionHealth))
    : 100;
  const suspDmgRatio = suspHealth < 82 ? (82 - suspHealth) / 82 : 0;
  const suspSag = suspDmgRatio * 0.042;
  const suspRollBias = suspDmgRatio * 0.032;

  const pitch = options?.suspensionPitch ?? 0;
  const roll = (options?.suspensionRoll ?? 0) + suspRollBias;
  const heave = options?.suspensionHeave ?? 0;
  const aeroSquat = Math.min(0.035, (Math.abs(speed) / 90) * 0.035);
  components.chassisGroup.rotation.x = pitch;
  components.chassisGroup.rotation.z = roll;
  components.chassisGroup.position.y = -aeroSquat + heave - suspSag;

  // Suspension impact camber knock-out on damaged wheels
  components.wheelFrontLeft.rotation.z = suspDmgRatio * 0.14;
  components.wheelFrontRight.rotation.z = -suspDmgRatio * 0.09;
  components.wheelRearLeft.rotation.z = suspDmgRatio * 0.08;
  components.wheelRearRight.rotation.z = -suspDmgRatio * 0.11;

  const fallbackWheelR = components.wheelRadius || 0.38;
  const frontWheelR = (components.wheelFrontLeft.userData?.wheelRadius as number) || fallbackWheelR;
  const rearWheelR = (components.wheelRearLeft.userData?.wheelRadius as number) || fallbackWheelR;
  const frontRollDelta = (speed * deltaTime) / frontWheelR;
  const rearRollDelta = (speed * deltaTime) / rearWheelR;
  const wfl = components.wheelFrontLeft.children[0];
  if (wfl) wfl.rotation.x += frontRollDelta;
  const wfr = components.wheelFrontRight.children[0];
  if (wfr) wfr.rotation.x += frontRollDelta;
  const wrl = components.wheelRearLeft.children[0];
  if (wrl) wrl.rotation.x += rearRollDelta;
  const wrr = components.wheelRearRight.children[0];
  if (wrr) wrr.rotation.x += rearRollDelta;

  if (!isFar && (options?.tireWear !== undefined || options?.wheelWears !== undefined)) {
    const perWheel = options?.wheelWears;
    const avgWear = options?.tireWear ?? 100;
    const frontWear = perWheel ? (perWheel.fl + perWheel.fr) * 0.5 : avgWear;
    const rearWear = perWheel ? (perWheel.rl + perWheel.rr) * 0.5 : avgWear;
    for (let idx = 0; idx < components.wheelMeshes.length; idx++) {
      const tire = components.wheelMeshes[idx];
      const wVal = idx < 2 ? frontWear : rearWear;
      const wearRatio = Math.max(0.05, Math.min(1, wVal / 100));
      const wearQ = Math.round(wearRatio * 50);
      const mat = tire.material as THREE.MeshStandardMaterial | THREE.MeshLambertMaterial;
      if (mat.userData._lastWearQ === wearQ) continue;
      mat.userData._lastWearQ = wearQ;
      const wornFactor = 1 - wearRatio;
      const shade = 0.58 + 0.42 * wearRatio;
      mat.color.setRGB(
        Math.min(1, shade + wornFactor * 0.09),
        Math.min(1, shade + wornFactor * 0.04),
        shade
      );
      if ('roughness' in mat && typeof mat.roughness === 'number') {
        mat.roughness = 0.84 + wornFactor * 0.15;
      }
    }
  }

  if (options?.frontWingHealth !== undefined) {
    const h = Math.max(0, Math.min(100, options.frontWingHealth));
    components.frontWingLeftPlate.visible = h > 36;
    components.frontWingRightPlate.visible = h > 64;
    const flapBend = h < 75 ? (75 - h) * 0.0052 : 0;
    const baseFlapRotX = (components.frontWingFlap.userData?.baseRotX as number) ?? 0.22;
    components.frontWingFlap.rotation.x = baseFlapRotX + flapBend;
    components.frontWingGroup.rotation.z = h < 58 ? (58 - h) * 0.0024 : 0;
    components.frontWingGroup.rotation.x = h < 48 ? (48 - h) * 0.0018 : 0;
    const droop = h < 60 ? (60 - h) * 0.00075 : 0;
    components.frontWingGroup.position.y = components.frontWingBaseY - droop;
  }

  if (options?.rearWingHealth !== undefined) {
    const rh = Math.max(0, Math.min(100, options.rearWingHealth));
    if (components.rearWingLeftPlate) components.rearWingLeftPlate.visible = rh > 38;
    if (components.rearWingRightPlate) components.rearWingRightPlate.visible = rh > 64;
    components.rearWingGroup.rotation.z = rh < 68 ? -(68 - rh) * 0.0028 : 0;
    components.rearWingGroup.rotation.x = rh < 58 ? -(58 - rh) * 0.0032 : 0;
    const rDroop = rh < 66 ? (66 - rh) * 0.0012 : 0;
    components.rearWingGroup.position.y = components.rearWingBaseY - rDroop;
  }

  if (!isFar && options?.chassisHealth !== undefined) {
    const dmgFrac = Math.max(0, Math.min(1, (100 - options.chassisHealth) / 80));
    const wearOpacityQ = Math.round(Math.min(0.76, dmgFrac * 0.82) * 100) * 0.01;
    if (components.scuffOverlayMeshes.length > 0) {
      const firstScuffMat = components.scuffOverlayMeshes[0].material as THREE.MeshStandardMaterial;
      if (firstScuffMat.userData._lastWearOp !== wearOpacityQ) {
        firstScuffMat.userData._lastWearOp = wearOpacityQ;
        for (let i = 0; i < components.scuffOverlayMeshes.length; i++) {
          (components.scuffOverlayMeshes[i].material as THREE.MeshStandardMaterial).opacity =
            wearOpacityQ;
        }
      }
    }
    const clearcoatVal = Math.max(0.18, 1.0 - wearOpacityQ * 0.92);
    for (let i = 0; i < components.bodyMaterials.length; i++) {
      const bm = components.bodyMaterials[i];
      if (!(bm instanceof THREE.MeshPhysicalMaterial)) continue;
      const nextCc =
        bm.userData?.clearcoatEnabled === false
          ? 0
          : Math.min(
              typeof bm.userData?.baseClearcoat === 'number' ? bm.userData.baseClearcoat : 0.96,
              clearcoatVal
            );
      if (bm.userData._lastCc !== nextCc) {
        bm.userData._lastCc = nextCc;
        if (!bm.userData._lodNoClearcoat) {
          bm.clearcoat = nextCc;
        }
      }
    }
  }

  if (!isFar && options?.rpm !== undefined) {
    const rpmNorm = Math.min(1, Math.max(0, options.rpm / 13000));
    for (let idx = 0; idx < components.shiftLeds.length; idx++) {
      const led = components.shiftLeds[idx];
      if (led.userData?.disabledEra) {
        led.visible = false;
        continue;
      }
      led.visible = rpmNorm >= 0.45 + idx * 0.1;
    }
  }

  if (!options?.skipDriverAnim) {
    updateDriverAnimation(
      components,
      options?.driverMode || 'race',
      options?.animProgress ?? 0,
      steerAngle,
      roll,
      performance.now() * 0.001,
      options?.speakPulse ?? 0,
      pitch,
      speed,
      isBraking,
      deltaTime
    );
  }

  const brakeInt = isBraking ? Math.max(0.25, Math.min(1, options?.brakeIntensity ?? 1)) : 0;
  const brakeIntensityQ = isBraking ? Math.max(1, Math.round(brakeInt * 8)) : 0;
  for (let i = 0; i < components.brakeLights.length; i++) {
    const bl = components.brakeLights[i];
    const mat = bl.material as THREE.MeshStandardMaterial;
    if (mat.userData._lastBrakingQ === brakeIntensityQ) continue;
    mat.userData._lastBrakingQ = brakeIntensityQ;
    if (isBraking) {
      mat.color.setHex(0xff1a1a);
      mat.emissive.setHex(0xff1a1a);
      mat.emissiveIntensity = 1.4 + brakeInt * 1.6;
    } else {
      mat.color.setHex(0x6b0f0f);
      mat.emissive.setHex(0xb91c1c);
      mat.emissiveIntensity = 0.42;
    }
  }

  if (components.brakeDiscMat) {
    const temp = options?.brakeTemp ?? (isBraking ? 640 : 180);
    const heatNorm = isFar ? 0 : Math.max(0, Math.min(1, (temp - 400) / 560));
    const heatQ = Math.round(heatNorm * 20);
    if (components.brakeDiscMat.userData._lastHeatQ !== heatQ) {
      components.brakeDiscMat.userData._lastHeatQ = heatQ;
      if (heatQ <= 0) {
        components.brakeDiscMat.emissive.setHex(0x000000);
        components.brakeDiscMat.emissiveIntensity = 0;
      } else {
        const h = heatQ / 20;
        // Deep cherry red -> glowing orange -> bright yellow-orange carbon rotor incandescence
        components.brakeDiscMat.emissive.setRGB(
          0.95,
          Math.min(0.62, Math.max(0.06, (h - 0.15) * 0.68)),
          Math.max(0, (h - 0.68) * 0.35)
        );
        components.brakeDiscMat.emissiveIntensity = 0.25 + h * 2.15;
      }
    }
  }
}

// Module-scope scratch math objects for zero-GC per-frame 9h/15h steering wheel IK
const _handIkChain: THREE.Object3D[] = new Array(16);
const _handIkMatA = new THREE.Matrix4();
const _handIkMatB = new THREE.Matrix4();
const _handIkMatInv = new THREE.Matrix4();
const _handIkVecA = new THREE.Vector3();
const _handIkVecB = new THREE.Vector3();
const _handIkVecC = new THREE.Vector3();
const _handIkVecD = new THREE.Vector3();
const _handIkVecE = new THREE.Vector3();
const _handIkVecF = new THREE.Vector3();
const _handIkGripL = new THREE.Vector3();
const _handIkGripR = new THREE.Vector3();
const _handIkShL = new THREE.Vector3();
const _handIkShR = new THREE.Vector3();
const _handIkBox = new THREE.Box3();
const _handIkQuatA = new THREE.Quaternion();
const _handIkQuatB = new THREE.Quaternion();
const _handIkQuatStart = new THREE.Quaternion();

function computeLocalMatrixRelativeTo(
  node: THREE.Object3D,
  ancestor: THREE.Object3D,
  outMat: THREE.Matrix4
): boolean {
  let depth = 0;
  let cur: THREE.Object3D | null = node;
  while (cur && cur !== ancestor && depth < 16) {
    _handIkChain[depth++] = cur;
    cur = cur.parent;
  }
  if (cur !== ancestor) return false;
  outMat.identity();
  for (let i = depth - 1; i >= 0; i--) {
    const obj = _handIkChain[i];
    obj.updateMatrix();
    outMat.multiply(obj.matrix);
  }
  return true;
}

function resolveWheelGripLocalPoints(
  wheel: THREE.Object3D,
  outL: THREE.Vector3,
  outR: THREE.Vector3
): boolean {
  const udL = wheel.userData?.gripLocalL as THREE.Vector3 | undefined;
  const udR = wheel.userData?.gripLocalR as THREE.Vector3 | undefined;
  if (udL && udR) {
    outL.copy(udL);
    outR.copy(udR);
    return true;
  }
  if (wheel.children.length === 0) return false;
  wheel.updateMatrixWorld(true);
  _handIkBox.makeEmpty();
  for (let i = 0; i < wheel.children.length; i++) {
    const child = wheel.children[i];
    if ((child as THREE.Mesh).isMesh || child.children.length > 0) {
      _handIkBox.expandByObject(child, true);
    }
  }
  if (_handIkBox.isEmpty()) return false;
  _handIkMatInv.copy(wheel.matrixWorld).invert();
  _handIkBox.applyMatrix4(_handIkMatInv);
  const halfX = Math.max(Math.abs(_handIkBox.min.x), Math.abs(_handIkBox.max.x)) * 0.86;
  if (!Number.isFinite(halfX) || halfX < 0.04) return false;
  const midY = (_handIkBox.min.y + _handIkBox.max.y) * 0.5;
  outL.set(-halfX, midY, 0);
  outR.set(halfX, midY, 0);
  wheel.userData.gripLocalL = outL.clone();
  wheel.userData.gripLocalR = outR.clone();
  return true;
}

function resolveArmGloveLocalAnchor(
  arm: THREE.Object3D,
  outAnchor: THREE.Vector3
): { elbowPivot: THREE.Object3D | null; ok: boolean } {
  const elbowPivot = (arm.userData?.elbowPivot as THREE.Object3D | null | undefined) ?? null;
  const cached = arm.userData?.gloveCenterLocal as THREE.Vector3 | undefined;
  if (cached && cached.lengthSq() > 1e-6) {
    outAnchor.copy(cached);
    return { elbowPivot, ok: true };
  }
  const gloveObj =
    (arm.userData?.gloveObj as THREE.Object3D | undefined) ||
    arm.getObjectByName('handRGroup') ||
    null;
  if (!gloveObj) return { elbowPivot, ok: false };
  const host = elbowPivot || arm;
  host.updateMatrixWorld(true);
  _handIkBox.setFromObject(gloveObj, true);
  if (!_handIkBox.isEmpty()) {
    _handIkBox.getCenter(outAnchor);
  } else {
    gloveObj.getWorldPosition(outAnchor);
  }
  host.worldToLocal(outAnchor);
  if (!Number.isFinite(outAnchor.lengthSq()) || outAnchor.lengthSq() < 1e-6) {
    return { elbowPivot, ok: false };
  }
  arm.userData.gloveCenterLocal = outAnchor.clone();
  return { elbowPivot, ok: true };
}

function measureArmReachAtElbowAngle(
  arm: THREE.Object3D,
  elbowPivot: THREE.Object3D | null,
  gloveLocal: THREE.Vector3,
  thetaX: number
): number {
  if (!elbowPivot) return gloveLocal.length();
  const baseY = (elbowPivot.userData?.baseRotY as number | undefined) ?? elbowPivot.rotation.y;
  const baseZ = (elbowPivot.userData?.baseRotZ as number | undefined) ?? elbowPivot.rotation.z;
  elbowPivot.rotation.set(thetaX, baseY, baseZ);
  if (!computeLocalMatrixRelativeTo(elbowPivot, arm, _handIkMatB)) {
    return gloveLocal.length();
  }
  _handIkVecC.copy(gloveLocal).applyMatrix4(_handIkMatB);
  return _handIkVecC.length();
}

function solveSingleArmToTarget(
  arm: THREE.Object3D,
  elbowPivot: THREE.Object3D | null,
  gloveLocal: THREE.Vector3,
  targetInSolveRoot: THREE.Vector3,
  solveRoot: THREE.Object3D,
  wheelRotZ: number,
  blend: number
): boolean {
  const armParent = arm.parent;
  if (!armParent) return false;
  if (!computeLocalMatrixRelativeTo(armParent, solveRoot, _handIkMatA)) {
    return false;
  }
  _handIkMatInv.copy(_handIkMatA).invert();
  _handIkVecA.copy(targetInSolveRoot).applyMatrix4(_handIkMatInv); // target in armParent space
  _handIkVecB.copy(_handIkVecA).sub(arm.position); // vector shoulder -> target in armParent space
  const targetDist = _handIkVecB.length();
  if (!Number.isFinite(targetDist) || targetDist < 1e-4) return false;
  _handIkVecB.divideScalar(targetDist); // dirTarget

  // Determine left/right anatomical side sign in solveRoot space (-1 = left, +1 = right)
  _handIkVecD.copy(arm.position).applyMatrix4(_handIkMatA);
  const sideSign = _handIkVecD.x < 0 ? -1 : 1;

  if (elbowPivot) {
    const prevRx = elbowPivot.rotation.x;
    const baseY = (elbowPivot.userData?.baseRotY as number | undefined) ?? elbowPivot.rotation.y;
    const baseZ = (elbowPivot.userData?.baseRotZ as number | undefined) ?? elbowPivot.rotation.z;
    const minAngle = -1.72;
    const maxAngle = -0.06;
    const rLow = measureArmReachAtElbowAngle(arm, elbowPivot, gloveLocal, minAngle);
    const rHigh = measureArmReachAtElbowAngle(arm, elbowPivot, gloveLocal, maxAngle);
    const increasing = rHigh >= rLow;
    let lo = minAngle;
    let hi = maxAngle;
    const clampedTarget = THREE.MathUtils.clamp(
      targetDist,
      Math.min(rLow, rHigh),
      Math.max(rLow, rHigh)
    );
    for (let iter = 0; iter < 11; iter++) {
      const mid = (lo + hi) * 0.5;
      const rMid = measureArmReachAtElbowAngle(arm, elbowPivot, gloveLocal, mid);
      if (increasing ? rMid < clampedTarget : rMid > clampedTarget) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    const solvedRx = (lo + hi) * 0.5;
    elbowPivot.rotation.set(
      blend < 0.999 ? THREE.MathUtils.lerp(prevRx, solvedRx, blend) : solvedRx,
      baseY,
      baseZ
    );
  }

  // Evaluate glove & elbow vectors in arm local space
  let hasElbowPole = false;
  if (elbowPivot) {
    if (!computeLocalMatrixRelativeTo(elbowPivot, arm, _handIkMatB)) return false;
    _handIkVecC.copy(gloveLocal).applyMatrix4(_handIkMatB);
    _handIkVecD.setFromMatrixPosition(_handIkMatB);
    hasElbowPole = true;
  } else {
    _handIkVecC.copy(gloveLocal);
  }
  const armLen = _handIkVecC.length();
  if (!Number.isFinite(armLen) || armLen < 1e-4) return false;
  _handIkVecC.divideScalar(armLen); // dirArm in arm local space

  _handIkQuatA.setFromUnitVectors(_handIkVecC, _handIkVecB);

  let appliedPoleTwist = false;
  if (hasElbowPole) {
    // Component of elbow vector perpendicular to shoulder->glove axis in arm local space
    _handIkVecD.addScaledVector(_handIkVecC, -_handIkVecD.dot(_handIkVecC));
    if (_handIkVecD.lengthSq() > 1e-6) {
      _handIkVecD.normalize().applyQuaternion(_handIkQuatA); // current elbow pole in armParent space
      // Anatomical downward-outward elbow pole direction in solveRoot space, mapped into armParent
      _handIkVecE.set(sideSign * 0.44, -0.88, -0.16).transformDirection(_handIkMatInv);
      _handIkVecE.addScaledVector(_handIkVecB, -_handIkVecE.dot(_handIkVecB));
      if (_handIkVecE.lengthSq() > 1e-6) {
        _handIkVecE.normalize();
        _handIkVecF.crossVectors(_handIkVecD, _handIkVecE);
        const cosTwist = THREE.MathUtils.clamp(_handIkVecD.dot(_handIkVecE), -1, 1);
        const sinTwist = _handIkVecB.dot(_handIkVecF);
        const rollBias =
          Math.abs(wheelRotZ) > 1e-4 ? THREE.MathUtils.clamp(wheelRotZ * 0.12, -0.16, 0.16) : 0;
        const twistAngle = Math.atan2(sinTwist, cosTwist) + rollBias;
        _handIkQuatB.setFromAxisAngle(_handIkVecB, twistAngle);
        _handIkQuatA.premultiply(_handIkQuatB);
        appliedPoleTwist = true;
      }
    }
  }

  if (!appliedPoleTwist && Math.abs(wheelRotZ) > 1e-4) {
    const rollAngle = THREE.MathUtils.clamp(wheelRotZ * 0.28, -0.35, 0.35);
    _handIkQuatB.setFromAxisAngle(_handIkVecB, rollAngle);
    _handIkQuatA.premultiply(_handIkQuatB);
  }

  if (blend < 0.999) {
    _handIkQuatStart.copy(arm.quaternion);
    arm.quaternion.slerpQuaternions(_handIkQuatStart, _handIkQuatA, blend);
  } else {
    arm.quaternion.copy(_handIkQuatA);
  }
  return true;
}

export interface SolveHandsToWheelOptions {
  solveRoot: THREE.Object3D;
  wheel: THREE.Object3D | null | undefined;
  armL: THREE.Object3D | null | undefined;
  armR: THREE.Object3D | null | undefined;
  pilotSeatGroup?: THREE.Object3D | null;
  adjustSeat?: boolean;
  seatBounds?: { minY: number; maxY: number; minZ: number; maxZ: number };
  blend?: number;
  preserveCurrentIfMissing?: boolean;
}

export function solveDriverHandsToWheel(options: SolveHandsToWheelOptions): boolean {
  const { solveRoot, wheel, armL, armR } = options;
  if (!solveRoot || !wheel || !wheel.parent || !armL || !armR) {
    return false;
  }

  if (!resolveWheelGripLocalPoints(wheel, _handIkGripL, _handIkGripR)) {
    return false;
  }
  if (!computeLocalMatrixRelativeTo(wheel, solveRoot, _handIkMatA)) {
    return false;
  }
  _handIkGripL.applyMatrix4(_handIkMatA);
  _handIkGripR.applyMatrix4(_handIkMatA);

  const infoL = resolveArmGloveLocalAnchor(armL, _handIkVecA);
  const anchorL = _handIkVecA.clone();
  const infoR = resolveArmGloveLocalAnchor(armR, _handIkVecB);
  const anchorR = _handIkVecB.clone();
  if (!infoL.ok || !infoR.ok) {
    return false;
  }

  if (options.adjustSeat && options.pilotSeatGroup) {
    const seat = options.pilotSeatGroup;
    const bounds = options.seatBounds ?? { minY: -Infinity, maxY: Infinity, minZ: -Infinity, maxZ: Infinity };
    const elbowL = infoL.elbowPivot;
    const elbowR = infoR.elbowPivot;
    const hasElbowIK = Boolean(elbowL && elbowR);

    let minComfortReach: number;
    let maxComfortReach: number;
    let idealReach: number;
    if (hasElbowIK) {
      const rMinL = measureArmReachAtElbowAngle(armL, elbowL, anchorL, -1.58);
      const rMaxL = measureArmReachAtElbowAngle(armL, elbowL, anchorL, -0.24);
      const rIdealL = measureArmReachAtElbowAngle(armL, elbowL, anchorL, -0.76);
      const rMinR = measureArmReachAtElbowAngle(armR, elbowR, anchorR, -1.58);
      const rMaxR = measureArmReachAtElbowAngle(armR, elbowR, anchorR, -0.24);
      const rIdealR = measureArmReachAtElbowAngle(armR, elbowR, anchorR, -0.76);
      minComfortReach = Math.max(Math.min(rMinL, rMaxL), Math.min(rMinR, rMaxR));
      maxComfortReach = Math.min(Math.max(rMinL, rMaxL), Math.max(rMinR, rMaxR));
      idealReach = (rIdealL + rIdealR) * 0.5;
    } else {
      const lenL = anchorL.length();
      const lenR = anchorR.length();
      idealReach = (lenL + lenR) * 0.5;
      minComfortReach = idealReach;
      maxComfortReach = idealReach;
    }

    if (
      computeLocalMatrixRelativeTo(armL, solveRoot, _handIkMatA) &&
      computeLocalMatrixRelativeTo(armR, solveRoot, _handIkMatB)
    ) {
      _handIkShL.setFromMatrixPosition(_handIkMatA);
      _handIkShR.setFromMatrixPosition(_handIkMatB);
      const dCurr = (_handIkShL.distanceTo(_handIkGripL) + _handIkShR.distanceTo(_handIkGripR)) * 0.5;
      const needsShift = hasElbowIK
        ? dCurr < minComfortReach || dCurr > maxComfortReach
        : Math.abs(dCurr - idealReach) > 0.003;

      if (needsShift && Number.isFinite(dCurr) && dCurr > 0.05) {
        const targetReach = hasElbowIK
          ? THREE.MathUtils.clamp(idealReach, minComfortReach, maxComfortReach)
          : idealReach;
        const avgGripX = (Math.abs(_handIkGripL.x - _handIkShL.x) + Math.abs(_handIkGripR.x - _handIkShR.x)) * 0.5;
        const avgShY = (_handIkShL.y + _handIkShR.y) * 0.5;
        const avgShZ = (_handIkShL.z + _handIkShR.z) * 0.5;
        const avgGripY = (_handIkGripL.y + _handIkGripR.y) * 0.5;
        const avgGripZ = (_handIkGripL.z + _handIkGripR.z) * 0.5;

        const rYZTarget = Math.sqrt(Math.max(0.001, targetReach * targetReach - avgGripX * avgGripX));
        const dy = avgGripY - avgShY;
        const dz = avgGripZ - avgShZ;
        const rYZCurr = Math.hypot(dy, dz);
        if (rYZCurr > 0.01) {
          const ratio = rYZTarget / rYZCurr;
          const desiredShiftY = dy * (1 - ratio);
          const desiredShiftZ = dz * (1 - ratio);
          const nextY = THREE.MathUtils.clamp(seat.position.y + desiredShiftY, bounds.minY, bounds.maxY);
          const actualShiftY = nextY - seat.position.y;
          const dyAfterY = dy - actualShiftY;
          let nextZ = seat.position.z + desiredShiftZ;
          const remSq = rYZTarget * rYZTarget - dyAfterY * dyAfterY;
          if (remSq > 0.0001) {
            const dzNeeded = Math.sqrt(remSq) * (dz >= 0 ? 1 : -1);
            nextZ = seat.position.z + (dz - dzNeeded);
          }
          nextZ = THREE.MathUtils.clamp(nextZ, bounds.minZ, bounds.maxZ);
          seat.position.y = nextY;
          seat.position.z = nextZ;
          seat.updateMatrix();
          if (seat.userData?.basePos instanceof THREE.Vector3) {
            seat.userData.basePos.copy(seat.position);
          }
        }
      }
    }
  }

  const blend = options.blend === undefined ? 1 : THREE.MathUtils.clamp(options.blend, 0, 1);
  if (blend <= 0.001) return true;

  const wheelRotZ = wheel.rotation.z;
  const okL = solveSingleArmToTarget(
    armL,
    infoL.elbowPivot,
    anchorL,
    _handIkGripL,
    solveRoot,
    wheelRotZ,
    blend
  );
  const okR = solveSingleArmToTarget(
    armR,
    infoR.elbowPivot,
    anchorR,
    _handIkGripR,
    solveRoot,
    wheelRotZ,
    blend
  );
  return okL && okR;
}

export function updateDriverAnimation(
  components: CarMeshComponents,
  mode: DriverAnimMode,
  progress: number,
  steerAngle: number,
  roll: number,
  timeSec: number,
  speakPulse: number = 0,
  pitch: number = 0,
  speed: number = 0,
  isBraking: boolean = false,
  deltaTime: number = 0.016
) {
  const ud = components.pilotGroup.userData;
  const basePos = ud?.basePos as THREE.Vector3 | undefined;
  const baseY = basePos ? basePos.y : 0.65;
  const baseZ = basePos ? basePos.z : 0.08;
  const baseTorsoRotX = (ud?.baseTorsoRotX as number | undefined) ?? -0.26;
  const torsoMesh = ud?.torsoMesh as THREE.Object3D | undefined;
  const isGlbDriver = Boolean(ud?.isGlbCockpitDriver);
  const isKartCockpit = Boolean(ud?.isKartCockpit);
  const armPoseScale = isGlbDriver ? 0.58 : 1.0;
  const dt = Number.isFinite(deltaTime) ? THREE.MathUtils.clamp(deltaTime, 0.001, 0.08) : 0.016;
  const glbPivots = ud?.glbPivots as
    | {
        forearmLPivot?: THREE.Object3D | null;
        forearmRPivot?: THREE.Object3D | null;
        hipLPivot?: THREE.Object3D | null;
        hipRPivot?: THREE.Object3D | null;
        kneeLPivot?: THREE.Object3D | null;
        kneeRPivot?: THREE.Object3D | null;
      }
    | undefined;
  const baseForeX = isGlbDriver ? (isKartCockpit ? -0.58 : -0.76) : -0.22;
  const elbowLObj =
    glbPivots?.forearmLPivot ||
    (components.armLGroup.userData?.elbowPivot as THREE.Object3D | null | undefined) ||
    null;
  const elbowRObj =
    glbPivots?.forearmRPivot ||
    (components.armRGroup.userData?.elbowPivot as THREE.Object3D | null | undefined) ||
    null;

  if (mode === 'victory_gesture') {
    if (customVictoryHook) {
      customVictoryHook.onFrame(components, timeSec, progress);
      return;
    }
    // Custom P1 Athletic Victory Celebration inside cockpit:
    // 1. Visor opens smoothly, driver rises upright out of reclined F1 seat toward camera/crowd
    // 2. Right arm performs a two-beat champion fist-pump with natural elbow/wrist snap
    // 3. Left arm braces/waves victoriously while lip-sync delivers victory speech
    const p = THREE.MathUtils.clamp(progress, 0, 1);
    const gestureBlend = p * p * (3 - 2 * p);
    const cheerWave = Math.sin(timeSec * 8.2);
    const pumpLift = Math.sin(timeSec * 6.8) * 0.16 * gestureBlend;

    components.pilotGroup.position.set(
      0,
      THREE.MathUtils.lerp(baseY, baseY + 0.24, gestureBlend) + Math.abs(pumpLift) * 0.05,
      baseZ + 0.03
    );
    if (torsoMesh) {
      torsoMesh.rotation.x = THREE.MathUtils.lerp(baseTorsoRotX, -0.05, gestureBlend);
      torsoMesh.rotation.z = Math.sin(timeSec * 3.4) * 0.035 * gestureBlend;
    }
    components.visorPivot.rotation.x = THREE.MathUtils.lerp(
      0,
      -0.82,
      THREE.MathUtils.clamp(p * 3.2, 0, 1)
    );
    components.brazilFlagProp.visible = false;

    components.browL.rotation.z = -0.14 * gestureBlend;
    components.browR.rotation.z = 0.14 * gestureBlend;
    components.headGroup.rotation.set(
      -0.1 * gestureBlend + cheerWave * 0.03 * gestureBlend,
      THREE.MathUtils.lerp(0, 0.22, gestureBlend) + Math.sin(timeSec * 2.4) * 0.06 * gestureBlend,
      -0.04 * gestureBlend
    );

    const isSpeaking = speakPulse > 0.08;
    components.mouthNeutral.visible = !isSpeaking && gestureBlend < 0.25;
    components.mouthSmile.visible = !isSpeaking && gestureBlend >= 0.25;
    components.mouthSpeak.visible = isSpeaking;
    if (isSpeaking) {
      components.mouthSpeak.scale.set(1.35, 0.55 + speakPulse * 1.15, 0.45);
    }

    components.armLGroup.rotation.set(
      (THREE.MathUtils.lerp(0, -0.92, gestureBlend) + pumpLift * 0.45) * armPoseScale,
      THREE.MathUtils.lerp(0, -0.14, gestureBlend),
      THREE.MathUtils.lerp(0, -0.28, gestureBlend)
    );
    components.armRGroup.rotation.set(
      (THREE.MathUtils.lerp(0, -1.72, gestureBlend) + pumpLift) * armPoseScale,
      THREE.MathUtils.lerp(0, 0.2, gestureBlend),
      THREE.MathUtils.lerp(0, 0.3, gestureBlend) + cheerWave * 0.05 * gestureBlend
    );
    if (elbowLObj) {
      elbowLObj.rotation.x = THREE.MathUtils.lerp(
        baseForeX,
        -0.42 + Math.max(0, pumpLift) * 1.1,
        gestureBlend
      );
    }
    if (elbowRObj) {
      elbowRObj.rotation.x = THREE.MathUtils.lerp(baseForeX, -0.52, gestureBlend);
    }
    components.handRGroup.rotation.set(
      0.22 * gestureBlend,
      THREE.MathUtils.lerp(0, -0.35, gestureBlend),
      0.14 * gestureBlend
    );
    components.curledFingersGroup.rotation.x = THREE.MathUtils.lerp(0.95, 1.9, gestureBlend);
    components.victoryFistPivot.rotation.set(0, 0, 0);
    return;
  }

  if (mode === 'victory_salute') {
    // Standing tall above the F1 cockpit rim: both arms raised in a V-shaped champion crowd salute
    const p = THREE.MathUtils.clamp(progress, 0, 1);
    const saluteBlend = p * p * (3 - 2 * p);
    const pulse = Math.sin(timeSec * 5.6);
    const altPulse = Math.cos(timeSec * 5.6);

    components.pilotGroup.position.set(
      0,
      THREE.MathUtils.lerp(baseY, baseY + 0.36, saluteBlend) + Math.max(0, pulse) * 0.035,
      baseZ + 0.04
    );
    if (torsoMesh) {
      torsoMesh.rotation.x = THREE.MathUtils.lerp(baseTorsoRotX, 0.04, saluteBlend);
      torsoMesh.rotation.z = Math.sin(timeSec * 2.2) * 0.03 * saluteBlend;
    }
    components.visorPivot.rotation.x = -0.85;
    components.brazilFlagProp.visible = false;
    components.browL.rotation.z = -0.08;
    components.browR.rotation.z = 0.08;
    components.mouthNeutral.visible = false;
    components.mouthSpeak.visible = false;
    components.mouthSmile.visible = true;

    components.headGroup.rotation.set(
      -0.14,
      Math.sin(timeSec * 1.85) * 0.32,
      Math.sin(timeSec * 2.1) * 0.05
    );
    components.armLGroup.rotation.set(
      (THREE.MathUtils.lerp(0, -2.05, saluteBlend) + pulse * 0.16 * saluteBlend) * armPoseScale,
      0.12,
      THREE.MathUtils.lerp(0, -0.48, saluteBlend) - pulse * 0.08 * saluteBlend
    );
    components.armRGroup.rotation.set(
      (THREE.MathUtils.lerp(0, -2.08, saluteBlend) + altPulse * 0.16 * saluteBlend) * armPoseScale,
      -0.12,
      THREE.MathUtils.lerp(0, 0.48, saluteBlend) + altPulse * 0.08 * saluteBlend
    );
    if (elbowLObj) {
      elbowLObj.rotation.x = THREE.MathUtils.lerp(
        baseForeX,
        -0.28 - Math.max(0, altPulse) * 0.14,
        saluteBlend
      );
    }
    if (elbowRObj) {
      elbowRObj.rotation.x = THREE.MathUtils.lerp(
        baseForeX,
        -0.28 - Math.max(0, pulse) * 0.14,
        saluteBlend
      );
    }
    components.handRGroup.rotation.set(0.15, -0.22, 0.1);
    components.curledFingersGroup.rotation.x = 1.85;
    components.victoryFistPivot.rotation.set(0, 0, 0);
    return;
  }

  // Reset expression when leaving victory_gesture / victory_salute
  components.browL.rotation.z = 0;
  components.browR.rotation.z = 0;
  components.mouthSpeak.visible = false;
  components.mouthNeutral.visible = true;
  components.handRGroup.rotation.set(0, 0, 0);
  components.curledFingersGroup.rotation.x = 0.95;
  components.victoryFistPivot.rotation.set(0, 0, 0);

  if (mode === 'entering') {
    // Monoposto two-stage cockpit entry:
    // Stage 1 (0..0.48): Step over halo/monocoque rim, brace hands onto coaming, glance down into tub
    // Stage 2 (0.48..1.0): Drop smoothly into reclined seat, hands grip steering wheel, flip visor down
    const p = THREE.MathUtils.clamp(progress, 0, 1);
    const stepArc = Math.sin(Math.min(1, p / 0.55) * Math.PI) * 0.12;
    const seatSettle = THREE.MathUtils.smoothstep(p, 0.18, 0.92);
    const rimClearX = THREE.MathUtils.lerp(-0.24, 0, THREE.MathUtils.smoothstep(p, 0, 0.62));
    const seatY = THREE.MathUtils.lerp(1.06, baseY, seatSettle) + stepArc;
    const seatZ = THREE.MathUtils.lerp(0.02, baseZ, seatSettle);
    components.pilotGroup.position.set(rimClearX, seatY, seatZ);

    if (torsoMesh) {
      torsoMesh.rotation.x = THREE.MathUtils.lerp(0.08, baseTorsoRotX, seatSettle);
      torsoMesh.rotation.z = THREE.MathUtils.lerp(0.08, 0, THREE.MathUtils.smoothstep(p, 0, 0.72));
    }

    const wheelGrabBlend = THREE.MathUtils.smoothstep(p, 0.48, 0.94);
    const braceAmt = Math.sin(THREE.MathUtils.clamp(p / 0.7, 0, 1) * Math.PI);
    components.armLGroup.rotation.set(
      -0.42 * braceAmt,
      0.14 * braceAmt,
      -0.18 * braceAmt
    );
    components.armRGroup.rotation.set(
      -0.36 * braceAmt,
      -0.14 * braceAmt,
      0.18 * braceAmt
    );
    if (elbowLObj && elbowRObj) {
      const foreTarget = THREE.MathUtils.lerp(-0.34, baseForeX, wheelGrabBlend);
      elbowLObj.rotation.x = foreTarget;
      elbowRObj.rotation.x = foreTarget;
    }
    if (wheelGrabBlend > 0.02) {
      const locatedWheel =
        components.chassisGroup.getObjectByName('steeringWheel') ||
        components.steeringWheel ||
        null;
      solveDriverHandsToWheel({
        solveRoot: components.chassisGroup,
        wheel: locatedWheel,
        armL: components.armLGroup,
        armR: components.armRGroup,
        adjustSeat: false,
        blend: wheelGrabBlend,
        preserveCurrentIfMissing: true,
      });
    }
    const enteringGlbRoot = ud?.glbRigRoot as THREE.Object3D | null | undefined;
    if (enteringGlbRoot?.userData?.hasSkeleton) {
      syncGlbPilotBoneBindings(enteringGlbRoot);
    }

    const visorClose = THREE.MathUtils.smoothstep(p, 0.68, 0.96);
    components.visorPivot.rotation.x = THREE.MathUtils.lerp(-0.62, 0, visorClose);
    const focusNod = p > 0.72 ? Math.sin(((p - 0.72) / 0.28) * Math.PI) * 0.08 : 0;
    components.headGroup.rotation.set(
      THREE.MathUtils.lerp(0.24, 0.02, seatSettle) + focusNod,
      Math.sin(timeSec * 2.1) * 0.14 * (1 - seatSettle),
      THREE.MathUtils.lerp(-0.06, 0, seatSettle)
    );
    components.mouthSmile.visible = false;
    components.brazilFlagProp.visible = false;
  } else if (mode === 'celebrating') {
    const climb = Math.min(1, progress);
    const bounce = Math.abs(Math.sin(timeSec * 5.2)) * 0.03 * climb;
    components.pilotGroup.position.set(
      0,
      THREE.MathUtils.lerp(baseY, baseY + 0.34, climb) + bounce,
      baseZ + 0.04
    );
    if (torsoMesh) {
      torsoMesh.rotation.x = THREE.MathUtils.lerp(baseTorsoRotX, -0.06, climb);
      torsoMesh.rotation.z = Math.sin(timeSec * 2.6) * 0.035 * climb;
    }
    components.visorPivot.rotation.x = -0.72;
    components.mouthNeutral.visible = false;
    components.mouthSmile.visible = true;
    components.brazilFlagProp.visible = true;

    const wave = Math.sin(timeSec * 6.5) * 0.3;
    const figureEight = Math.cos(timeSec * 3.25) * 0.22;
    components.armLGroup.rotation.set((-1.42 + wave * 0.45) * armPoseScale, 0, -0.38);
    components.armRGroup.rotation.set((-1.62 + wave) * armPoseScale, figureEight, 0.32);
    if (elbowLObj) {
      elbowLObj.rotation.x = THREE.MathUtils.lerp(baseForeX, -0.44, climb);
    }
    if (elbowRObj) {
      elbowRObj.rotation.x = THREE.MathUtils.lerp(baseForeX, -0.36, climb);
    }
    components.handRGroup.rotation.z = Math.sin(timeSec * 6.5) * 0.28;
    components.headGroup.rotation.set(-0.12, Math.sin(timeSec * 2.5) * 0.28, 0);
  } else {
    // 'race' (includes stationary pit-stop readiness + full high-speed Monoposto G-force tracking)
    components.pilotGroup.position.set(0, baseY, baseZ);
    components.visorPivot.rotation.x = 0;
    components.mouthSmile.visible = false;
    components.brazilFlagProp.visible = false;

    const absSpeed = Math.abs(speed);
    const speedNorm = THREE.MathUtils.clamp(absSpeed / 78, 0, 1.15);
    const stationary = absSpeed < 0.8;

    // Cornering apex look-ahead + high-speed aero helmet buffeting + braking/throttle neck G-load
    const steerSmooth = THREE.MathUtils.damp(
      (ud.animSteer as number | undefined) ?? steerAngle,
      steerAngle,
      16,
      dt
    );
    ud.animSteer = steerSmooth;

    const apexLook = stationary
      ? Math.sin(timeSec * 1.45) * 0.14
      : THREE.MathUtils.clamp(steerSmooth * 0.36, -0.4, 0.4);
    const brakeG = isBraking ? THREE.MathUtils.clamp(absSpeed * 0.0045, 0.015, 0.11) : 0;
    const aeroBuffetX =
      speedNorm > 0.35
        ? Math.sin(timeSec * 26.0) * 0.0045 * speedNorm +
          Math.cos(timeSec * 17.0) * 0.003 * speedNorm
        : 0;
    const aeroBuffetZ =
      speedNorm > 0.35 ? Math.sin(timeSec * 21.0) * 0.004 * speedNorm : 0;
    const breatheNod = stationary ? Math.sin(timeSec * 2.2) * 0.014 : 0;

    const targetHeadY = apexLook;
    const targetHeadZ = -roll * 1.35 - steerSmooth * 0.085 + aeroBuffetZ;
    const targetHeadX = THREE.MathUtils.clamp(
      0.035 + brakeG - pitch * 1.35 + aeroBuffetX + breatheNod,
      -0.14,
      0.24
    );

    components.headGroup.rotation.y = THREE.MathUtils.damp(
      components.headGroup.rotation.y,
      targetHeadY,
      14,
      dt
    );
    components.headGroup.rotation.z = THREE.MathUtils.damp(
      components.headGroup.rotation.z,
      targetHeadZ,
      13,
      dt
    );
    components.headGroup.rotation.x = THREE.MathUtils.damp(
      components.headGroup.rotation.x,
      targetHeadX,
      12,
      dt
    );

    if (torsoMesh) {
      const targetTorsoX =
        baseTorsoRotX + brakeG * 0.65 - pitch * 0.65 + (stationary ? Math.sin(timeSec * 2.1) * 0.012 : 0);
      const targetTorsoZ = -roll * 0.68 - steerSmooth * 0.035;
      torsoMesh.rotation.x = THREE.MathUtils.damp(torsoMesh.rotation.x, targetTorsoX, 11, dt);
      torsoMesh.rotation.z = THREE.MathUtils.damp(torsoMesh.rotation.z, targetTorsoZ, 12, dt);
    }

    // Solve armL/armR (and elbow pivots if present) directly onto 9h & 15h positions of steeringWheel;
    // skip redundant 22-iteration matrix solves when steering wheel angle has barely moved.
    const lastIkSteer = (ud._lastIkSteer as number | undefined) ?? 999;
    if (!ud._handIkSolved || Math.abs(steerAngle - lastIkSteer) > 0.0025) {
      const locatedWheel =
        (ud._cachedWheelObj as THREE.Object3D | undefined) ||
        components.chassisGroup.getObjectByName('steeringWheel') ||
        components.steeringWheel ||
        null;
      if (locatedWheel) ud._cachedWheelObj = locatedWheel;
      const okIk = solveDriverHandsToWheel({
        solveRoot: components.chassisGroup,
        wheel: locatedWheel,
        armL: components.armLGroup,
        armR: components.armRGroup,
        adjustSeat: false,
        preserveCurrentIfMissing: true,
      });
      if (okIk) {
        ud._handIkSolved = true;
        ud._lastIkSteer = steerAngle;
      }
      const raceGlbRoot = ud?.glbRigRoot as THREE.Object3D | null | undefined;
      if (raceGlbRoot?.userData?.hasSkeleton) {
        syncGlbPilotBoneBindings(raceGlbRoot);
      }
    }
  }
}

export const HEAD_SKIN_TONES = [
  '#f2ccb0',
  '#e6b894',
  '#dfa378',
  '#c68356',
  '#8c5332',
  '#54301d',
] as const;

export const HEAD_HAIR_STYLES: readonly CustomDriverProfile['hairStyle'][] = [
  'short',
  'parted',
  'curly',
  'swept',
  'buzz',
  'long',
] as const;

const HEAD_HAIR_COLORS = [
  '#1c1917',
  '#3b2214',
  '#6b4423',
  '#a17435',
  '#7c2d12',
  '#94a3b8',
] as const;

const HEAD_EYE_COLORS = [
  '#451a03',
  '#a16207',
  '#15803d',
  '#0284c7',
  '#0f172a',
] as const;

function hashHeadSeed(seed: number, salt: number): number {
  let x = (Math.imul(seed | 0, 374761393) + Math.imul(salt | 0, 668265263)) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  x = x ^ (x >>> 16);
  return x >>> 0;
}

function getHeadShapeDimensions(faceShape: CustomDriverProfile['faceShape'] = 'oval') {
  if (faceShape === 'angular') {
    return { rx: 0.075, ry: 0.118, rz: 0.097 };
  }
  if (faceShape === 'broad') {
    return { rx: 0.082, ry: 0.114, rz: 0.096 };
  }
  return { rx: 0.077, ry: 0.116, rz: 0.096 };
}

function createAnatomicalHeadGeometry(
  faceShape: CustomDriverProfile['faceShape'] = 'oval'
): THREE.BufferGeometry {
  // Normalized subdivided cube-sphere avoids polar pinching at chin & crown (smooth 48-seg equator)
  const geo = new THREE.BoxGeometry(2, 2, 2, 12, 14, 12);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const smoothstep = (edge0: number, edge1: number, x: number) => {
    const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  };

  const { rx, ry, rz } = getHeadShapeDimensions(faceShape);

  for (let i = 0; i < pos.count; i++) {
    const bx = pos.getX(i);
    const by = pos.getY(i);
    const bz = pos.getZ(i);
    const invLen = 1 / (Math.hypot(bx, by, bz) || 1);
    const nx = bx * invLen;
    const ny = by * invLen;
    const nz = bz * invLen;

    let x = nx * rx;
    let y = ny * ry;
    let z = nz * rz;

    // Slight cranial fullness at parietal dome & rounded occiput
    if (ny > 0.02 && nz < 0.25) {
      const crownFull = smoothstep(0.02, 0.65, ny) * (1 - smoothstep(-0.1, 0.25, nz));
      x += Math.sign(nx) * crownFull * 0.0028;
      z -= crownFull * 0.0032;
    }

    // Subtle sub-occipital curve at lower rear skull above nape
    if (ny < -0.24 && nz < -0.15) {
      const occiputTuck = smoothstep(-0.24, -0.82, ny) * smoothstep(-0.15, -0.65, nz);
      z += occiputTuck * 0.011;
      y += occiputTuck * 0.005;
    }

    // Gentle forehead slope
    if (ny > 0.30 && nz > 0.34) {
      const foreheadFlat = smoothstep(0.30, 0.86, ny) * smoothstep(0.34, 0.85, nz);
      z -= foreheadFlat * 0.0055;
    }

    // Temple hollowing on upper lateral sides
    if (ny > 0.08 && ny < 0.56 && Math.abs(nx) > 0.62 && nz > 0.05 && nz < 0.65) {
      const templeY = Math.exp(-Math.pow((ny - 0.28) / 0.20, 2));
      const templeX = smoothstep(0.62, 0.92, Math.abs(nx));
      const templeZ = smoothstep(0.05, 0.32, nz) * (1 - smoothstep(0.45, 0.72, nz));
      x -= Math.sign(nx) * templeY * templeX * templeZ * 0.0042;
    }

    // Superciliary brow ridge & glabella
    if (nz > 0.50) {
      const browY = Math.exp(-Math.pow((ny - 0.23) / 0.11, 2));
      const browX = Math.exp(-Math.pow(Math.abs(nx) / 0.52, 2));
      z += browY * browX * smoothstep(0.50, 0.84, nz) * 0.0055;
    }

    // Recessed orbital eye sockets (eyes sit naturally inside sockets)
    if (nz > 0.52) {
      const dLeft = Math.hypot((nx + 0.38) / 0.21, (ny - 0.085) / 0.14);
      const dRight = Math.hypot((nx - 0.38) / 0.21, (ny - 0.085) / 0.14);
      const orbitDepth = Math.max(Math.exp(-dLeft * dLeft * 1.55), Math.exp(-dRight * dRight * 1.55));
      z -= orbitDepth * smoothstep(0.52, 0.82, nz) * 0.0092;
    }

    // Zygomatic cheekbones
    if (nz > 0.26) {
      const cheekY = Math.exp(-Math.pow((ny + 0.07) / 0.17, 2));
      const cheekX = Math.exp(-Math.pow((Math.abs(nx) - 0.50) / 0.20, 2));
      const cheekMask = cheekY * cheekX * smoothstep(0.26, 0.74, nz);
      x += Math.sign(nx) * cheekMask * 0.0044;
      z += cheekMask * 0.0048;
    }

    // Defined oval lower face, mandibular jaw edge, gonial angle & sculpted chin
    if (ny < -0.06) {
      const jawT = smoothstep(-0.06, -0.96, ny);
      const taperMax = faceShape === 'angular' ? 0.34 : faceShape === 'broad' ? 0.28 : 0.42;
      x *= 1 - jawT * taperMax;

      // Crisp lateral mandibular jaw corner (gonion)
      const gonialStrength = faceShape === 'angular' ? 0.0062 : faceShape === 'broad' ? 0.0045 : 0.0032;
      const gonialAngle =
        Math.exp(-Math.pow((ny + 0.46) / 0.18, 2)) *
        Math.exp(-Math.pow((Math.abs(nx) - 0.58) / 0.22, 2)) *
        smoothstep(-0.18, 0.38, nz);
      x += Math.sign(nx) * gonialAngle * gonialStrength;

      // Defined forward chin (mentum)
      if (nz > 0.20 && Math.abs(nx) < 0.44) {
        const chinT =
          smoothstep(-0.52, -0.90, ny) *
          (1 - smoothstep(0.10, 0.44, Math.abs(nx))) *
          smoothstep(0.20, 0.76, nz);
        z += chinT * (faceShape === 'angular' ? 0.0115 : 0.0092);
        y -= chinT * 0.0045;
      }

      // Clean submental under-chin tuck into the neck
      if (ny < -0.66 && nz < 0.34) {
        const tuck = smoothstep(-0.66, -0.97, ny) * (1 - smoothstep(-0.05, 0.34, nz));
        y += tuck * 0.0135;
      }
    }

    // Subtle dental/oral arch so lips integrate smoothly on the face surface
    if (nz > 0.62 && Math.abs(nx) < 0.38 && ny > -0.60 && ny < -0.18) {
      const muzzleY = Math.exp(-Math.pow((ny + 0.38) / 0.16, 2));
      const muzzleX = Math.exp(-Math.pow(Math.abs(nx) / 0.26, 2));
      z += muzzleY * muzzleX * 0.0042;
    }

    pos.setXYZ(i, x, y, z);
    if (uv) {
      uv.setXY(i, uv.getX(i) * 1.5, uv.getY(i) * 1.5);
    }
  }

  // Subtle anatomical vertex color shading (warmth on cheeks/nose/chin, soft AO in sockets & under-jaw)
  // Outer boundary vertices stay at (1, 1, 1) so neck/ears/nose seams remain invisible
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const bx = pos.getX(i);
    const by = pos.getY(i);
    const bz = pos.getZ(i);
    const len = Math.hypot(bx, by, bz) || 1;
    const nx = bx / len;
    const ny = by / len;
    const nz = bz / len;

    let r = 1.0;
    let g = 1.0;
    let b = 1.0;

    if (nz > 0.42) {
      const frontFade = smoothstep(0.42, 0.78, nz);
      // Soft recessed socket shadow
      const dL = Math.hypot((nx + 0.38) / 0.22, (ny - 0.085) / 0.14);
      const dR = Math.hypot((nx - 0.38) / 0.22, (ny - 0.085) / 0.14);
      const orbitAO = Math.max(Math.exp(-dL * dL * 1.45), Math.exp(-dR * dR * 1.45)) * frontFade;
      const aoDrop = orbitAO * 0.085;
      r -= aoDrop;
      g -= aoDrop * 1.08;
      b -= aoDrop * 1.02;

      // Subtle cheekbone & bridge warmth
      const cheekWarm =
        Math.exp(-Math.pow((ny + 0.06) / 0.19, 2)) *
        Math.exp(-Math.pow((Math.abs(nx) - 0.48) / 0.24, 2)) *
        frontFade;
      const noseWarm =
        Math.exp(-Math.pow((ny + 0.04) / 0.22, 2)) *
        Math.exp(-Math.pow(nx / 0.20, 2)) *
        smoothstep(0.68, 0.94, nz);
      const warm = Math.min(1, cheekWarm * 0.85 + noseWarm * 0.65);
      r += warm * 0.026;
      g -= warm * 0.012;
      b -= warm * 0.022;
    }

    // Soft submental under-jaw & neck shadow
    if (ny < -0.58) {
      const chinShadow =
        smoothstep(-0.58, -0.94, ny) *
        (1 - smoothstep(0.0, 0.52, nz)) *
        0.075;
      r -= chinShadow;
      g -= chinShadow * 1.06;
      b -= chinShadow * 1.04;
    }

    // Subtle temple hairline shadow
    if (ny > 0.18 && Math.abs(nx) > 0.56) {
      const templeShadow =
        smoothstep(0.18, 0.55, ny) *
        smoothstep(0.56, 0.85, Math.abs(nx)) *
        smoothstep(-0.1, 0.45, nz) *
        0.035;
      r -= templeShadow;
      g -= templeShadow;
      b -= templeShadow;
    }

    colors[i * 3] = THREE.MathUtils.clamp(r, 0.84, 1.04);
    colors[i * 3 + 1] = THREE.MathUtils.clamp(g, 0.82, 1.02);
    colors[i * 3 + 2] = THREE.MathUtils.clamp(b, 0.82, 1.02);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  geo.computeVertexNormals();
  return geo;
}

function createAnatomicalNeckGeometry(): THREE.BufferGeometry {
  // Continuous anatomical neck spanning y = -0.185 (collar) up to y = +0.022 (inside skull)
  const height = 0.207;
  const geo = new THREE.CylinderGeometry(1, 1, height, 24, 10, false);
  const pos = geo.attributes.position;
  const halfH = height * 0.5;
  const yCenter = -0.0815; // [-0.185, +0.022]

  for (let i = 0; i < pos.count; i++) {
    const x0 = pos.getX(i);
    const y0 = pos.getY(i);
    const z0 = pos.getZ(i);
    const t = THREE.MathUtils.clamp((y0 + halfH) / height, 0, 1); // 0 = collar base, 1 = skull root
    const angle = Math.atan2(x0, z0);

    // Smooth trapezius flare at base -> slender mid-neck -> subtle cranial flare inside skull
    const baseFlare = Math.pow(Math.max(0, 1 - t / 0.42), 1.6);
    const topFlare = Math.pow(Math.max(0, (t - 0.72) / 0.28), 1.4);
    const rx = 0.0485 + baseFlare * 0.021 + topFlare * 0.0055;
    const rz = 0.052 + baseFlare * 0.011 + topFlare * 0.006;

    // Subtle sternocleidomastoid & laryngeal contour on visible mid-neck
    const midMask = Math.sin(t * Math.PI);
    const scmRidge = Math.max(0, Math.cos((Math.abs(angle) - 0.52) * 3.0)) * midMask * 0.0022;
    const throatCurve = Math.max(0, Math.cos(angle * 2.2)) * Math.exp(-Math.pow((t - 0.56) / 0.18, 2)) * 0.0018;

    const rScale = Math.hypot(x0, z0);
    const nx = rScale > 1e-4 ? x0 / rScale : 0;
    const nz = rScale > 1e-4 ? z0 / rScale : 0;
    const zShift = THREE.MathUtils.lerp(-0.014, -0.004, t);

    pos.setXYZ(
      i,
      nx * (rx + scmRidge) * rScale,
      y0 + yCenter,
      nz * (rz + throatCurve) * rScale + zShift
    );
  }

  geo.computeVertexNormals();
  return geo;
}

function createAnatomicalNoseGroup(
  skinMat: THREE.Material,
  shadowSkinMat: THREE.Material
): THREE.Group {
  const nose = new THREE.Group();
  const rows = 13;
  const cols = 15;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rows; r++) {
    const v = r / (rows - 1); // 0 = radix between eyes, 1 = subnasale base
    const y = THREE.MathUtils.lerp(0.016, -0.031, v);

    // Bridge tapers slightly below radix, then widens into nasal wings (alae) near tip
    const wingBell = Math.exp(-Math.pow((v - 0.78) / 0.18, 2));
    const halfW = 0.0088 - v * 0.0012 + wingBell * 0.0074;

    // Dorsal profile: flush at radix, refined straight/natural projection to tip, tucks to philtrum
    const tipBell = Math.exp(-Math.pow((v - 0.72) / 0.24, 2));
    const bridgeRamp = Math.sin(Math.min(1, v / 0.76) * Math.PI * 0.5);
    const baseTuck = v > 0.78 ? Math.pow((v - 0.78) / 0.22, 1.5) * 0.018 : 0;
    const peakZ = -0.003 + bridgeRamp * 0.0155 + tipBell * 0.006 - baseTuck;

    for (let c = 0; c < cols; c++) {
      const uNorm = (c / (cols - 1)) * 2 - 1; // -1..+1
      const x = uNorm * halfW;

      // Smooth rounded ridge arch that sinks cleanly into cheek skin at |u| = 1
      const ridgeProfile = Math.pow(Math.max(0, Math.cos(uNorm * Math.PI * 0.5)), 1.25);
      const alaFlare =
        wingBell *
        Math.exp(-Math.pow((Math.abs(uNorm) - 0.62) / 0.28, 2)) *
        0.0042;
      const edgeEmbed = -0.011 * Math.pow(Math.abs(uNorm), 2.2) - (v < 0.08 || v > 0.92 ? 0.005 : 0);
      const z = peakZ * ridgeProfile + alaFlare + edgeEmbed;

      positions.push(x, y, z);
      uvs.push(c / (cols - 1), v);
    }
  }

  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, d, b, b, d, e);
    }
  }

  const noseGeo = new THREE.BufferGeometry();
  noseGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  noseGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  noseGeo.setIndex(indices);
  noseGeo.computeVertexNormals();

  const noseMesh = new THREE.Mesh(noseGeo, skinMat);
  noseMesh.castShadow = true;
  nose.add(noseMesh);

  // Subtle recessed nostril shadows tucked under nasal wings
  [-0.0056, 0.0056].forEach((nx) => {
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.0028, 8, 6), shadowSkinMat);
    nostril.scale.set(1.05, 0.42, 1.25);
    nostril.position.set(nx, -0.0245, 0.0065);
    nose.add(nostril);
  });

  return nose;
}

function createAnatomicalEarGroup(
  side: -1 | 1,
  skinMat: THREE.Material,
  skinShadowMat: THREE.Material
): THREE.Group {
  const earGroup = new THREE.Group();
  earGroup.name = side < 0 ? 'headEarL' : 'headEarR';

  // Sculpted outer ear plate (antihelix + tragus silhouette)
  const earPlate = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), skinMat);
  earPlate.scale.set(0.28, 1.18, 0.66);
  earPlate.castShadow = true;
  earGroup.add(earPlate);

  // Outer C-shaped helix rim wrapping top, rear, and earlobe
  const helixCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.011, 0.008),
    new THREE.Vector3(side * 0.0025, 0.023, 0.001),
    new THREE.Vector3(side * 0.0042, 0.014, -0.010),
    new THREE.Vector3(side * 0.0040, -0.004, -0.012),
    new THREE.Vector3(side * 0.0026, -0.021, -0.005),
    new THREE.Vector3(side * 0.001, -0.024, 0.004),
  ]);
  const helix = new THREE.Mesh(new THREE.TubeGeometry(helixCurve, 12, 0.0036, 6, false), skinMat);
  earGroup.add(helix);

  // Soft earlobe
  const lobe = new THREE.Mesh(new THREE.SphereGeometry(0.0062, 8, 6), skinMat);
  lobe.scale.set(0.55, 1.05, 0.78);
  lobe.position.set(side * 0.0015, -0.021, 0.001);
  earGroup.add(lobe);

  // Recessed inner concha shadow bowl
  const concha = new THREE.Mesh(new THREE.SphereGeometry(0.0115, 8, 6), skinShadowMat);
  concha.scale.set(0.24, 0.96, 0.56);
  concha.position.set(side * 0.0038, -0.002, -0.001);
  earGroup.add(concha);

  // Inner antihelix ridge
  const antihelixCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(side * 0.004, 0.012, -0.003),
    new THREE.Vector3(side * 0.0048, 0.0, -0.005),
    new THREE.Vector3(side * 0.0035, -0.011, -0.002),
  ]);
  const antihelix = new THREE.Mesh(
    new THREE.TubeGeometry(antihelixCurve, 8, 0.0024, 5, false),
    skinMat
  );
  earGroup.add(antihelix);

  return earGroup;
}

function createAnatomicalEyeUnit(
  side: -1 | 1,
  eyeColor: string,
  skinMat: THREE.Material,
  browMat: THREE.Material,
  lidShadowMat: THREE.Material
): { group: THREE.Group; browMesh: THREE.Mesh; eyelidBlink: THREE.Group } {
  const group = new THREE.Group();

  const scleraMat = new THREE.MeshStandardMaterial({
    color: '#f3f0ec',
    roughness: 0.14,
    metalness: 0.0,
    envMapIntensity: 0.85,
  });
  const irisMat = new THREE.MeshStandardMaterial({
    map: getIrisTexture(eyeColor),
    roughness: 0.2,
    metalness: 0.04,
    envMapIntensity: 0.65,
  });
  const corneaMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.05,
    metalness: 0.08,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    envMapIntensity: 1.1,
  });
  const catchlightMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: new THREE.Color('#ffffff'),
    emissiveIntensity: 0.45,
    roughness: 0.04,
    metalness: 0.0,
  });
  const lashMat = new THREE.MeshStandardMaterial({
    color: '#1b1410',
    roughness: 0.72,
    metalness: 0.02,
  });

  // Anatomical eyeball sclera (r = 0.0112 m -> ~2.35 cm visible width)
  const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.0112, 14, 10), scleraMat);
  sclera.scale.set(1.06, 0.94, 0.90);
  group.add(sclera);

  // Conformed iris + pupil resting cleanly on eyeball front pole
  const irisGeo = new THREE.CircleGeometry(0.0056, 16);
  const irisPos = irisGeo.attributes.position;
  const rx = 0.01155 * 1.06;
  const ry = 0.01155 * 0.94;
  const rz = 0.01155 * 0.90;
  for (let i = 0; i < irisPos.count; i++) {
    const ix = irisPos.getX(i);
    const iy = irisPos.getY(i);
    const nx = ix / rx;
    const ny = iy / ry;
    const iz = rz * Math.sqrt(Math.max(0.02, 1 - nx * nx - ny * ny));
    irisPos.setZ(i, iz);
  }
  irisGeo.computeVertexNormals();
  const iris = new THREE.Mesh(irisGeo, irisMat);

  // Glossy cornea dome + primary & secondary catchlights
  const cornea = new THREE.Mesh(
    new THREE.SphereGeometry(0.0068, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.42),
    corneaMat
  );
  cornea.rotation.x = Math.PI / 2;
  cornea.position.set(0, 0, 0.0056);

  const catchlightMain = new THREE.Mesh(new THREE.CircleGeometry(0.0012, 8), catchlightMat);
  catchlightMain.position.set(0.0018, 0.0018, 0.0106);
  const catchlightSub = new THREE.Mesh(new THREE.CircleGeometry(0.0006, 6), catchlightMat);
  catchlightSub.position.set(-0.0015, -0.0014, 0.0104);
  group.add(iris, cornea, catchlightMain, catchlightSub);

  // Animated upper eyelid blink shutter (rotates down cleanly over eyeball)
  const eyelidBlink = new THREE.Group();
  const blinkDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.0119, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
    skinMat
  );
  blinkDome.scale.set(1.07, 0.95, 0.92);
  eyelidBlink.add(blinkDome);
  eyelidBlink.rotation.x = -Math.PI * 0.5;
  group.add(eyelidBlink);

  // Integrated curved upper & lower eyelid hoods framing an almond eye aperture
  const upperHood = new THREE.Mesh(
    new THREE.SphereGeometry(0.0118, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.36),
    skinMat
  );
  upperHood.scale.set(1.10, 0.96, 0.95);
  upperHood.rotation.x = -0.18;
  group.add(upperHood);

  const lowerHood = new THREE.Mesh(
    new THREE.SphereGeometry(0.0117, 12, 8, 0, Math.PI * 2, Math.PI * 0.66, Math.PI * 0.34),
    skinMat
  );
  lowerHood.scale.set(1.08, 0.94, 0.94);
  lowerHood.rotation.x = 0.14;
  group.add(lowerHood);

  // Fine upper lash rim + subtle eyelid crease (tucked into skin, never bulky tubes)
  const upperLidCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.0112 * side, -0.0010, 0.0036),
    new THREE.Vector3(-0.0042 * side, 0.0048, 0.0096),
    new THREE.Vector3(0.0048 * side, 0.0044, 0.0096),
    new THREE.Vector3(0.0114 * side, -0.0014, 0.0034),
  ]);
  const lashLine = new THREE.Mesh(
    new THREE.TubeGeometry(upperLidCurve, 10, 0.00085, 6, false),
    lashMat
  );
  lashLine.position.set(0, -0.0005, 0.0006);

  const upperCrease = new THREE.Mesh(
    new THREE.TubeGeometry(upperLidCurve, 10, 0.00075, 6, false),
    lidShadowMat
  );
  upperCrease.position.set(0, 0.0026, -0.0002);
  group.add(lashLine, upperCrease);

  // Integrated tapered eyebrow arch hugging supraorbital ridge (aligned to browY = 0.024 compatibility)
  const browCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.0145 * side, -0.0095, 0.0068),
    new THREE.Vector3(-0.0042 * side, -0.0060, 0.0102),
    new THREE.Vector3(0.0068 * side, -0.0066, 0.0092),
    new THREE.Vector3(0.0165 * side, -0.0108, 0.0040),
  ]);
  const browGeo = new THREE.TubeGeometry(browCurve, 12, 0.0023, 6, false);
  const brPos = browGeo.attributes.position;
  for (let i = 0; i < brPos.count; i++) {
    const px = brPos.getX(i);
    const outerT = THREE.MathUtils.clamp((px * side + 0.0145) / 0.031, 0, 1);
    const endFade = Math.sin(THREE.MathUtils.clamp(outerT, 0.04, 0.96) * Math.PI);
    const taper = (0.45 + 0.62 * endFade) * THREE.MathUtils.lerp(1.12, 0.52, outerT);
    const baseCenterY = THREE.MathUtils.lerp(-0.0095, -0.0108, outerT) + Math.sin(outerT * Math.PI) * 0.0035;
    brPos.setY(i, baseCenterY + (brPos.getY(i) - baseCenterY) * taper);
    brPos.setZ(i, brPos.getZ(i) * 0.85);
  }
  browGeo.computeVertexNormals();
  const browMesh = new THREE.Mesh(browGeo, browMat);
  browMesh.position.set(0, 0.024, 0.0025);

  return { group, browMesh, eyelidBlink };
}

function createAnatomicalMouthGroup(lipBaseColor: string, creaseColor: string): THREE.Group {
  const mouth = new THREE.Group();
  const upperLipMat = new THREE.MeshStandardMaterial({
    color: lipBaseColor,
    roughness: 0.46,
    metalness: 0.01,
    envMapIntensity: 0.40,
  });
  const lowerLipMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(lipBaseColor).lerp(new THREE.Color('#c97b6d'), 0.18),
    roughness: 0.40,
    metalness: 0.01,
    envMapIntensity: 0.44,
  });
  const seamMat = new THREE.MeshStandardMaterial({
    color: creaseColor,
    roughness: 0.78,
  });

  // Contoured Cupid's bow upper lip curving cleanly back into face corners
  const upperCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.0205, -0.0008, -0.0052),
    new THREE.Vector3(-0.0062, 0.0024, 0.0024),
    new THREE.Vector3(0, 0.0011, 0.0034),
    new THREE.Vector3(0.0062, 0.0024, 0.0024),
    new THREE.Vector3(0.0205, -0.0008, -0.0052),
  ]);
  const upperLipGeo = new THREE.TubeGeometry(upperCurve, 16, 0.0025, 8, false);
  const upPos = upperLipGeo.attributes.position;
  for (let i = 0; i < upPos.count; i++) {
    const cornerT = Math.min(1, Math.abs(upPos.getX(i)) / 0.0205);
    const pinch = 1 - cornerT * cornerT * 0.62;
    upPos.setY(i, upPos.getY(i) * pinch);
  }
  upperLipGeo.computeVertexNormals();
  const upperLip = new THREE.Mesh(upperLipGeo, upperLipMat);
  upperLip.scale.set(1, 0.85, 0.78);

  // Fuller lower lip with soft corner taper
  const lowerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.0185, -0.0012, -0.0046),
    new THREE.Vector3(-0.0065, -0.0045, 0.0025),
    new THREE.Vector3(0, -0.0052, 0.0033),
    new THREE.Vector3(0.0065, -0.0045, 0.0025),
    new THREE.Vector3(0.0185, -0.0012, -0.0046),
  ]);
  const lowerLipGeo = new THREE.TubeGeometry(lowerCurve, 14, 0.0029, 8, false);
  const loPos = lowerLipGeo.attributes.position;
  for (let i = 0; i < loPos.count; i++) {
    const cornerT = Math.min(1, Math.abs(loPos.getX(i)) / 0.0185);
    const pinch = 1 - cornerT * cornerT * 0.58;
    loPos.setY(i, loPos.getY(i) * pinch);
  }
  lowerLipGeo.computeVertexNormals();
  const lowerLip = new THREE.Mesh(lowerLipGeo, lowerLipMat);
  lowerLip.scale.set(1, 0.88, 0.80);

  const mouthSeam = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.0195, -0.0010, -0.0048),
        new THREE.Vector3(0, -0.0015, 0.0024),
        new THREE.Vector3(0.0195, -0.0010, -0.0048),
      ]),
      12,
      0.00085,
      6,
      false
    ),
    seamMat
  );

  mouth.add(upperLip, lowerLip, mouthSeam);
  return mouth;
}

function buildAnatomicalHairMesh(
  hairStyle: CustomDriverProfile['hairStyle'],
  hairColor: string,
  hairMat: THREE.Material,
  faceShape: CustomDriverProfile['faceShape'] = 'oval'
): THREE.Group {
  const hairGroup = new THREE.Group();
  hairGroup.name = 'headHairGroup';

  const { rx, ry, rz } = getHeadShapeDimensions(faceShape);
  const wRatio = rx / 0.077;
  const smoothstep = (edge0: number, edge1: number, x: number) => {
    const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  };

  // Scalp cap contoured closely to oval cranium above feathered forehead hairline & ears
  const buildHairCap = (thickness: number, napeDrop = 0.36, partOffsetX = 0) => {
    const capGeo = new THREE.SphereGeometry(1, 34, 22, 0, Math.PI * 2, 0, Math.PI * 0.66);
    const p = capGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const nx = p.getX(i);
      let ny = p.getY(i);
      const nz = p.getZ(i);

      const frontBlend = smoothstep(-0.08, 0.36, nz);
      const templeRecess = Math.exp(-Math.pow((Math.abs(nx) - 0.50) / 0.22, 2)) * 0.045;
      // Organic feathered hairline wave along forehead instead of a ruler-flat rim
      const hairlineFeather =
        (Math.sin(nx * 18.0) * 0.016 + Math.cos(nx * 31.0 + 0.7) * 0.009) * frontBlend;
      const foreheadNy = 0.55 + templeRecess + hairlineFeather;
      const sideAboveEarMask =
        smoothstep(0.52, 0.82, Math.abs(nx)) * (1 - smoothstep(0.14, 0.42, nz));
      const sideBackNy = THREE.MathUtils.lerp(-napeDrop, 0.24, sideAboveEarMask);
      const minNy = THREE.MathUtils.lerp(sideBackNy, foreheadNy, frontBlend);

      let edgeProximity = 1.0;
      if (ny < minNy) {
        ny = minNy;
        edgeProximity = 0.10;
      } else {
        edgeProximity = smoothstep(minNy, minNy + 0.18, ny);
      }

      const horizScale = Math.sqrt(Math.max(0.0, 1 - ny * ny));
      const horizLen = Math.hypot(nx, nz) || 1;
      const ux = (nx / horizLen) * horizScale;
      const uz = (nz / horizLen) * horizScale;

      // Subtle part indentation if parted style is active
      const partGroove =
        partOffsetX !== 0 && ny > 0.44 && uz > -0.22
          ? Math.exp(-Math.pow((ux - partOffsetX) / 0.072, 2)) * 0.0024
          : 0;
      // Subtle sculpted strand ripples across crown & back
      const fiberRipple =
        (Math.sin(ux * 28.0 + uz * 8.0) * 0.0008 + Math.cos(ux * 44.0 - ny * 10.0) * 0.0005) *
        edgeProximity;

      const radOut = Math.max(
        0.0006,
        thickness * (0.14 + 0.86 * edgeProximity) - partGroove + fiberRipple
      );
      let x = ux * (rx + radOut);
      const y = ny * (ry + radOut);
      let z = uz * (rz + radOut);

      if (ny > 0.02 && uz < 0.25) {
        const crownFull = smoothstep(0.02, 0.65, ny) * (1 - smoothstep(-0.1, 0.25, uz));
        x += Math.sign(ux) * crownFull * 0.0028;
        z -= crownFull * 0.0032;
      }
      if (ny > 0.30 && uz > 0.34) {
        const foreheadFlat = smoothstep(0.30, 0.86, ny) * smoothstep(0.34, 0.85, uz);
        z -= foreheadFlat * 0.0055;
      }

      p.setXYZ(i, x, y, z);
    }
    capGeo.computeVertexNormals();
    const m = new THREE.Mesh(capGeo, hairMat);
    m.castShadow = true;
    return m;
  };

  // Sculpted sideburns (strictly in front of ears) + tapered feathered nape hairline
  const addSideburnsAndNape = (length: number) => {
    const sbX = rx * 0.88;
    [-sbX, sbX].forEach((sx) => {
      const sideCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.036, 0.020),
        new THREE.Vector3(0.001 * Math.sign(sx), 0.015, 0.018),
        new THREE.Vector3(-0.003 * Math.sign(sx), 0.015 - length * 0.62, 0.014),
      ]);
      const sb = makeTaperedStrand(sideCurve, 0.0058, 0.56, 7, 10);
      sb.position.set(sx, 0, 0);
      hairGroup.add(sb);
    });
    const napeGeo = new THREE.CylinderGeometry(
      rx * 0.89,
      rx * 0.70,
      0.048,
      20,
      2,
      false,
      Math.PI * 0.70,
      Math.PI * 0.60
    );
    const np = napeGeo.attributes.position;
    for (let i = 0; i < np.count; i++) {
      const y = np.getY(i);
      const x = np.getX(i);
      if (y < -0.012) {
        const wave = Math.sin(x * 75.0) * 0.004;
        np.setY(i, y + wave);
      }
    }
    napeGeo.computeVertexNormals();
    const nape = new THREE.Mesh(napeGeo, hairMat);
    nape.position.set(0, -0.022, -0.023);
    hairGroup.add(nape);
  };

  // Helper for fluted, tapered hair locks (sculpted lock ridges + crisp root-to-tip taper)
  const makeTaperedStrand = (
    curve: THREE.CatmullRomCurve3,
    radius: number,
    scaleX = 1.12,
    radialSteps = 8,
    tubularSteps = 14
  ): THREE.Mesh => {
    const geo = new THREE.TubeGeometry(curve, tubularSteps, radius, radialSteps, false);
    const gp = geo.attributes.position;
    const radialSegs = radialSteps + 1;
    const rings = Math.floor(gp.count / radialSegs);
    for (let r = 0; r < rings; r++) {
      const t = r / Math.max(1, rings - 1);
      const center = curve.getPointAt(t);
      const taper = 0.20 + 0.80 * Math.sin(THREE.MathUtils.clamp(t, 0.03, 0.97) * Math.PI);
      for (let s = 0; s < radialSegs; s++) {
        const idx = r * radialSegs + s;
        if (idx >= gp.count) break;
        const theta = (s / Math.max(1, radialSegs - 1)) * Math.PI * 2;
        const flute = 1.0 + 0.14 * Math.cos(theta * 3.0 + t * 2.4);
        const f = taper * flute;
        gp.setXYZ(
          idx,
          center.x + (gp.getX(idx) - center.x) * f * scaleX,
          center.y + (gp.getY(idx) - center.y) * f,
          center.z + (gp.getZ(idx) - center.z) * f
        );
      }
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, hairMat);
    m.castShadow = true;
    return m;
  };

  // Coiled / S-wave hair lock helper for natural curls & wavy locks (replaces sphere blobs)
  const makeCurlyStrand = (
    basePoints: THREE.Vector3[],
    radius: number,
    coils = 2.6,
    amp = 0.0085,
    phase = 0,
    scaleX = 1.06
  ): THREE.Mesh => {
    const baseCurve = new THREE.CatmullRomCurve3(basePoints);
    const sampleCount = 12;
    const coiledPts: THREE.Vector3[] = [];
    for (let i = 0; i < sampleCount; i++) {
      const t = i / (sampleCount - 1);
      const pt = baseCurve.getPointAt(t);
      const env = Math.sin(THREE.MathUtils.clamp(t, 0.06, 0.96) * Math.PI);
      const ang = t * Math.PI * 2 * coils + phase;
      const radialDirX = pt.x >= 0 ? 1 : -1;
      coiledPts.push(
        new THREE.Vector3(
          pt.x + Math.cos(ang) * amp * env + radialDirX * amp * 0.15 * env,
          pt.y + Math.sin(ang * 0.85) * amp * 0.55 * env,
          pt.z + Math.sin(ang) * amp * env
        )
      );
    }
    const curlyCurve = new THREE.CatmullRomCurve3(coiledPts);
    return makeTaperedStrand(curlyCurve, radius, scaleX, 7, 18);
  };

  if (hairStyle === 'buzz') {
    hairGroup.add(buildHairCap(0.0034, 0.29));
    addSideburnsAndNape(0.015);
    return hairGroup;
  }

  if (hairStyle === 'parted') {
    hairGroup.add(buildHairCap(0.0058, 0.37, -0.32));
    addSideburnsAndNape(0.025);
    // Asymmetric side-parted locks sweeping gracefully from left part toward right temple & crown
    const sweepBands = [
      { startX: -0.024, startZ: 0.062, midX: 0.016, midY: 0.112, midZ: 0.056, endX: 0.056 * wRatio, endY: 0.086, endZ: 0.032, rad: 0.0115 },
      { startX: -0.022, startZ: 0.038, midX: 0.020, midY: 0.118, midZ: 0.028, endX: 0.064 * wRatio, endY: 0.091, endZ: 0.002, rad: 0.0125 },
      { startX: -0.020, startZ: 0.008, midX: 0.022, midY: 0.120, midZ: -0.006, endX: 0.066 * wRatio, endY: 0.090, endZ: -0.030, rad: 0.013 },
      { startX: -0.018, startZ: -0.028, midX: 0.018, midY: 0.114, midZ: -0.044, endX: 0.060 * wRatio, endY: 0.078, endZ: -0.068, rad: 0.0125 },
      // Sleek left side locks tucked cleanly above left ear
      { startX: -0.028, startZ: 0.050, midX: -0.052 * wRatio, midY: 0.102, midZ: 0.026, endX: -0.066 * wRatio, endY: 0.072, endZ: -0.014, rad: 0.0105 },
      { startX: -0.026, startZ: 0.012, midX: -0.056 * wRatio, midY: 0.100, midZ: -0.016, endX: -0.068 * wRatio, endY: 0.066, endZ: -0.052, rad: 0.0105 },
    ];
    sweepBands.forEach((b) => {
      const c = new THREE.CatmullRomCurve3([
        new THREE.Vector3(b.startX, 0.102, b.startZ),
        new THREE.Vector3(b.midX, b.midY, b.midZ),
        new THREE.Vector3(b.endX, b.endY, b.endZ),
      ]);
      hairGroup.add(makeTaperedStrand(c, b.rad, 1.15));
    });
    return hairGroup;
  }

  if (hairStyle === 'curly') {
    hairGroup.add(buildHairCap(0.0072, 0.39));
    addSideburnsAndNape(0.032);
    // Layered coiled curl locks across crown, forehead wisps, temples, and nape (Senna-style natural curls)
    const curlLocks: { pts: [number, number, number][]; rad: number; coils: number; amp: number }[] = [
      // Forehead & front hairline curls
      { pts: [[-0.038, 0.104, 0.036], [-0.042, 0.094, 0.056], [-0.032, 0.076, 0.068]], rad: 0.011, coils: 2.4, amp: 0.0065 },
      { pts: [[-0.014, 0.112, 0.042], [-0.016, 0.100, 0.062], [-0.008, 0.080, 0.072]], rad: 0.0115, coils: 2.6, amp: 0.007 },
      { pts: [[0.014, 0.112, 0.042], [0.018, 0.100, 0.062], [0.012, 0.080, 0.071]], rad: 0.0115, coils: 2.6, amp: 0.007 },
      { pts: [[0.038, 0.103, 0.034], [0.044, 0.092, 0.054], [0.034, 0.074, 0.066]], rad: 0.011, coils: 2.4, amp: 0.0065 },
      // Crown & upper parietal waves
      { pts: [[-0.032, 0.118, 0.008], [-0.046 * wRatio, 0.112, -0.024], [-0.062 * wRatio, 0.086, -0.052]], rad: 0.013, coils: 2.8, amp: 0.0085 },
      { pts: [[0.0, 0.122, 0.014], [-0.004, 0.118, -0.022], [-0.006, 0.094, -0.074]], rad: 0.0135, coils: 3.0, amp: 0.009 },
      { pts: [[0.032, 0.118, 0.008], [0.048 * wRatio, 0.111, -0.026], [0.062 * wRatio, 0.084, -0.054]], rad: 0.013, coils: 2.8, amp: 0.0085 },
      // Lateral temple & above-ear curls
      { pts: [[-0.054 * wRatio, 0.096, 0.026], [-0.068 * wRatio, 0.076, 0.014], [-0.068 * wRatio, 0.050, -0.006]], rad: 0.0115, coils: 2.5, amp: 0.007 },
      { pts: [[0.054 * wRatio, 0.096, 0.026], [0.068 * wRatio, 0.076, 0.014], [0.068 * wRatio, 0.050, -0.006]], rad: 0.0115, coils: 2.5, amp: 0.007 },
      // Rear crown & occipital curls draping toward nape
      { pts: [[-0.042 * wRatio, 0.094, -0.046], [-0.050 * wRatio, 0.056, -0.078], [-0.044 * wRatio, 0.014, -0.086]], rad: 0.013, coils: 2.8, amp: 0.008 },
      { pts: [[-0.014, 0.102, -0.052], [-0.018, 0.058, -0.086], [-0.014, 0.012, -0.092]], rad: 0.0135, coils: 2.9, amp: 0.0085 },
      { pts: [[0.016, 0.102, -0.052], [0.020, 0.058, -0.086], [0.016, 0.012, -0.092]], rad: 0.0135, coils: 2.9, amp: 0.0085 },
      { pts: [[0.042 * wRatio, 0.094, -0.046], [0.050 * wRatio, 0.056, -0.078], [0.044 * wRatio, 0.014, -0.086]], rad: 0.013, coils: 2.8, amp: 0.008 },
    ];
    curlLocks.forEach((lock, idx) => {
      hairGroup.add(
        makeCurlyStrand(
          lock.pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
          lock.rad,
          lock.coils,
          lock.amp,
          idx * 1.15
        )
      );
    });
    return hairGroup;
  }

  if (hairStyle === 'swept') {
    hairGroup.add(buildHairCap(0.0060, 0.39));
    addSideburnsAndNape(0.028);
    [-0.048, -0.030, -0.012, 0.006, 0.026, 0.046].forEach((sx, idx) => {
      const distCenter = Math.abs(sx) / 0.048;
      const crestH = THREE.MathUtils.lerp(0.120, 0.100, distCenter * distCenter);
      const sweepCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * 0.86 * wRatio, 0.082, 0.066),
        new THREE.Vector3(sx * 0.96 * wRatio, crestH, 0.024),
        new THREE.Vector3(sx * 1.03 * wRatio, crestH - 0.016, -0.036),
        new THREE.Vector3(sx * 0.92 * wRatio, 0.024, -0.088),
      ]);
      hairGroup.add(makeTaperedStrand(sweepCurve, idx % 2 === 0 ? 0.0128 : 0.0115, 1.14));
    });
    return hairGroup;
  }

  if (hairStyle === 'long') {
    hairGroup.add(buildHairCap(0.0064, 0.45));
    addSideburnsAndNape(0.032);
    [-0.056, -0.038, -0.020, 0.0, 0.020, 0.038, 0.056].forEach((lx, idx) => {
      const flare = Math.sin(idx * 1.25) * 0.007;
      const tressCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(lx * 0.88 * wRatio, 0.095, -0.008),
        new THREE.Vector3(lx * 1.06 * wRatio, 0.042, -0.078),
        new THREE.Vector3((lx * 1.12 + flare) * wRatio, -0.046, -0.092),
        new THREE.Vector3((lx * 1.06 + flare * 1.4) * wRatio, -0.124, -0.080),
      ]);
      hairGroup.add(makeTaperedStrand(tressCurve, 0.0165, 1.16, 8, 16));
    });
    [-1, 1].forEach((side) => {
      const sideCurtain = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.054 * wRatio, 0.092, 0.018),
        new THREE.Vector3(side * 0.080 * wRatio, 0.040, -0.030),
        new THREE.Vector3(side * 0.085 * wRatio, -0.014, -0.048),
        new THREE.Vector3(side * 0.078 * wRatio, -0.088, -0.052),
      ]);
      hairGroup.add(makeTaperedStrand(sideCurtain, 0.0135, 1.02, 8, 16));
      const templeWisp = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.036 * wRatio, 0.100, 0.048),
        new THREE.Vector3(side * 0.068 * wRatio, 0.058, 0.026),
        new THREE.Vector3(side * 0.074 * wRatio, 0.006, -0.008),
      ]);
      hairGroup.add(makeTaperedStrand(templeWisp, 0.0085, 0.95));
    });
    return hairGroup;
  }

  // 'short' (default): layered cropped locks hugging crown, temples & feathered forehead hairline
  hairGroup.add(buildHairCap(0.0058, 0.37));
  addSideburnsAndNape(0.022);
  [-0.048, -0.028, -0.009, 0.010, 0.029, 0.048].forEach((lx, idx) => {
    const frontCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3((lx - 0.004) * wRatio, 0.108, -0.008),
      new THREE.Vector3((lx + 0.004) * wRatio, 0.100 + (idx % 2) * 0.004, 0.036),
      new THREE.Vector3((lx + 0.009) * wRatio, 0.081, 0.064),
    ]);
    hairGroup.add(makeTaperedStrand(frontCurve, 0.0108, 1.12));
  });
  [-0.036, 0.0, 0.036].forEach((bx) => {
    const crownLock = new THREE.CatmullRomCurve3([
      new THREE.Vector3(bx * wRatio, 0.114, -0.004),
      new THREE.Vector3(bx * 1.05 * wRatio, 0.094, -0.056),
      new THREE.Vector3(bx * 0.98 * wRatio, 0.042, -0.086),
    ]);
    hairGroup.add(makeTaperedStrand(crownLock, 0.0105, 1.1));
  });
  return hairGroup;
}

/**
 * Shared realistic sculpted human head builder (~1/7.5 body height proportion,
 * oval cranium with defined jaw/chin/nose/ears/neck, lit PBR sclera/iris/catchlight eyes,
 * integrated brows/lips, separate hair material, 6 seeded skin tones & 6 hairstyles)
 * mounted seamlessly onto headGroup.
 */
export function buildRealisticHumanHead(opts: {
  skinTone?: string;
  hairStyle?: CustomDriverProfile['hairStyle'];
  hairColor?: string;
  eyeColor?: string;
  faceShape?: CustomDriverProfile['faceShape'];
  balaclavaNeck?: boolean;
  seed?: number;
}): THREE.Group {
  const headGroup = new THREE.Group();
  headGroup.name = 'headGroup';
  const seedVal = opts.seed ?? 0;

  const skinColorHex =
    opts.skinTone && opts.skinTone.trim()
      ? opts.skinTone
      : HEAD_SKIN_TONES[hashHeadSeed(seedVal, 17) % HEAD_SKIN_TONES.length];
  const resolvedHairStyle: CustomDriverProfile['hairStyle'] =
    opts.hairStyle ?? HEAD_HAIR_STYLES[hashHeadSeed(seedVal, 31) % HEAD_HAIR_STYLES.length];
  const hairColorHex =
    opts.hairColor && opts.hairColor.trim()
      ? opts.hairColor
      : HEAD_HAIR_COLORS[hashHeadSeed(seedVal, 53) % HEAD_HAIR_COLORS.length];
  const eyeColorStr =
    opts.eyeColor && opts.eyeColor.trim()
      ? opts.eyeColor
      : HEAD_EYE_COLORS[hashHeadSeed(seedVal, 71) % HEAD_EYE_COLORS.length];

  const skinMat = new THREE.MeshStandardMaterial({
    color: skinColorHex,
    roughness: 0.58,
    metalness: 0.0,
    normalMap: sharedSkinDetails.normalMap,
    normalScale: new THREE.Vector2(0.24, 0.24),
    roughnessMap: sharedSkinDetails.roughnessMap,
    envMapIntensity: 0.40,
  });
  skinMat.name = 'skinMat';
  const skinShadowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(skinColorHex).multiplyScalar(0.66),
    roughness: 0.78,
  });
  skinShadowMat.name = 'skinShadowMat';

  const faceSkinMat = skinMat.clone();
  faceSkinMat.name = 'faceSkinMat';
  faceSkinMat.vertexColors = true;

  // Hair uses a separate PBR material (fiber normal/roughness)
  const hairMat = new THREE.MeshStandardMaterial({
    color: hairColorHex,
    roughness: 0.66,
    metalness: 0.04,
    normalMap: sharedHairDetails.normalMap,
    normalScale: new THREE.Vector2(0.76, 0.76),
    roughnessMap: sharedHairDetails.roughnessMap,
    envMapIntensity: 0.52,
  });
  hairMat.name = 'hairMat';
  const browMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(hairColorHex).lerp(new THREE.Color('#1c1917'), 0.24),
    roughness: 0.84,
    metalness: 0.0,
    normalMap: sharedHairDetails.normalMap,
    normalScale: new THREE.Vector2(0.28, 0.28),
    envMapIntensity: 0.28,
  });
  browMat.name = 'browMat';
  const neckMat = opts.balaclavaNeck
    ? new THREE.MeshStandardMaterial({
        color: '#111827',
        roughness: 0.78,
        normalMap: sharedSuitFabricDetails.normalMap,
        normalScale: new THREE.Vector2(0.35, 0.35),
      })
    : skinMat;

  try {
    const faceCenterY = 0.044;
    const faceShape = opts.faceShape || 'oval';
    const { rx, ry, rz } = getHeadShapeDimensions(faceShape);

    const headHighGroup = new THREE.Group();
    headHighGroup.name = 'headHighGroup';

    // Seamless anatomical neck extending from collar interior (-0.185) up into skull base (+0.022)
    const neck = new THREE.Mesh(createAnatomicalNeckGeometry(), neckMat);
    neck.name = 'headNeckMesh';
    neck.castShadow = true;
    headHighGroup.add(neck);

    const face = new THREE.Mesh(createAnatomicalHeadGeometry(faceShape), faceSkinMat);
    face.name = 'headSkinMesh';
    face.position.set(0, faceCenterY, 0);
    face.castShadow = true;
    headHighGroup.add(face);

    // Defined sculpted ears (helix, antihelix, lobe, concha) tucked neatly at sides
    [-1, 1].forEach((side) => {
      const earGroup = createAnatomicalEarGroup(side as -1 | 1, skinMat, skinShadowMat);
      earGroup.position.set(side * (rx * 0.94), faceCenterY - 0.004, -0.008);
      earGroup.rotation.set(-0.08, side * -0.22, 0);
      headHighGroup.add(earGroup);
    });

    // Continuous lofted nose seamlessly embedded in facial plane
    const nose = createAnatomicalNoseGroup(skinMat, skinShadowMat);
    nose.name = 'headNoseGroup';
    nose.position.set(0, faceCenterY + 0.002, 0.086);
    headHighGroup.add(nose);

    // Lifelike eyes nestled inside orbital sockets (sclera, radial iris, catchlights, integrated eyelids & brows)
    const leftEye = createAnatomicalEyeUnit(-1, eyeColorStr, skinMat, browMat, skinShadowMat);
    leftEye.group.position.set(-0.0295, faceCenterY + 0.010, 0.076);
    leftEye.group.add(leftEye.browMesh);

    const rightEye = createAnatomicalEyeUnit(1, eyeColorStr, skinMat, browMat, skinShadowMat);
    rightEye.group.position.set(0.0295, faceCenterY + 0.010, 0.076);
    rightEye.group.add(rightEye.browMesh);
    headHighGroup.add(leftEye.group, rightEye.group);

    // Integrated sculpted lips & mouth crease curved along dental arch
    const lipColor = new THREE.Color(skinColorHex)
      .lerp(new THREE.Color('#8c423a'), 0.36)
      .getStyle();
    const creaseColor = new THREE.Color(lipColor).multiplyScalar(0.52).getStyle();
    const mouth = createAnatomicalMouthGroup(lipColor, creaseColor);
    mouth.position.set(0, faceCenterY - 0.052, 0.086);
    headHighGroup.add(mouth);

    // 6 distinct hairstyles in separate hair material positioned around cranial center
    const hairMesh = !opts.balaclavaNeck
      ? buildAnatomicalHairMesh(resolvedHairStyle, hairColorHex, hairMat, faceShape)
      : buildAnatomicalHairMesh('buzz', hairColorHex, hairMat, faceShape);
    hairMesh.position.set(0, faceCenterY, 0);
    if (opts.balaclavaNeck) {
      hairMesh.scale.setScalar(0.985);
    }
    headHighGroup.add(hairMesh);

    // Medium LOD Head (12-14 segs: jaw-tapered oval skull, neck, simplified nose/eyes/hair cap)
    const headMedGroup = new THREE.Group();
    headMedGroup.name = 'headMedGroup';
    headMedGroup.visible = false;
    const medNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.050, 0.062, 0.19, 12), neckMat);
    medNeck.position.set(0, -0.08, -0.008);
    const medSkullGeo = new THREE.SphereGeometry(1, 14, 12);
    const medPos = medSkullGeo.attributes.position;
    for (let i = 0; i < medPos.count; i++) {
      const ny = medPos.getY(i);
      const taper = ny < 0 ? 1 - Math.abs(ny) * 0.28 : 1;
      medPos.setXYZ(i, medPos.getX(i) * rx * taper, ny * ry, medPos.getZ(i) * rz);
    }
    medSkullGeo.computeVertexNormals();
    const medSkull = new THREE.Mesh(medSkullGeo, skinMat);
    medSkull.position.set(0, faceCenterY, 0);
    const medNose = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.036, 8), skinMat);
    medNose.rotation.x = 0.28;
    medNose.position.set(0, faceCenterY - 0.006, rz * 0.98);
    const medHair = new THREE.Mesh(
      new THREE.SphereGeometry(1, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hairMat
    );
    const hairScaleBonus =
      !opts.balaclavaNeck && resolvedHairStyle === 'curly'
        ? 1.13
        : !opts.balaclavaNeck && resolvedHairStyle === 'swept'
        ? 1.10
        : 1.07;
    medHair.scale.set(
      rx * hairScaleBonus,
      ry * (resolvedHairStyle === 'swept' && !opts.balaclavaNeck ? 1.12 : hairScaleBonus),
      rz * hairScaleBonus
    );
    medHair.position.set(0, faceCenterY + 0.004, -0.004);
    if (!opts.balaclavaNeck && resolvedHairStyle === 'long') {
      const medLongDrape = new THREE.Mesh(
        new THREE.CylinderGeometry(rx * 1.04, rx * 0.94, 0.21, 10, 1, false, Math.PI * 0.62, Math.PI * 0.76),
        hairMat
      );
      medLongDrape.position.set(0, faceCenterY - 0.048, -0.018);
      headMedGroup.add(medLongDrape);
    } else if (!opts.balaclavaNeck && resolvedHairStyle === 'curly') {
      const medBackCurl = new THREE.Mesh(
        new THREE.CylinderGeometry(rx * 1.06, rx * 0.92, 0.09, 10, 1, false, Math.PI * 0.65, Math.PI * 0.70),
        hairMat
      );
      medBackCurl.position.set(0, faceCenterY + 0.005, -0.016);
      headMedGroup.add(medBackCurl);
    }
    [-1, 1].forEach((side) => {
      const medEye = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 6), skinShadowMat);
      medEye.position.set(side * 0.029, faceCenterY + 0.010, rz * 0.86);
      const medBrow = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.005, 0.008), browMat);
      medBrow.position.set(side * 0.029, faceCenterY + 0.028, rz * 0.90);
      headMedGroup.add(medEye, medBrow);
    });
    headMedGroup.add(medNeck, medSkull, medNose, medHair);

    // Low LOD Head (6-8 segs: compact silhouette for >40m & mobile)
    const headLowGroup = new THREE.Group();
    headLowGroup.name = 'headLowGroup';
    headLowGroup.visible = false;
    const lowNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.050, 0.060, 0.18, 6), neckMat);
    lowNeck.position.set(0, -0.08, -0.008);
    const lowSkull = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), skinMat);
    lowSkull.scale.set(rx, ry, rz);
    lowSkull.position.set(0, faceCenterY, 0);
    const lowHair = new THREE.Mesh(
      new THREE.SphereGeometry(1, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.6),
      hairMat
    );
    lowHair.scale.set(rx * 1.06, ry * 1.05, rz * 1.06);
    lowHair.position.set(0, faceCenterY + 0.003, -0.002);
    headLowGroup.add(lowNeck, lowSkull, lowHair);

    headGroup.add(headHighGroup, headMedGroup, headLowGroup);

    headGroup.userData = {
      ...headGroup.userData,
      headLodTiers: {
        high: headHighGroup,
        medium: headMedGroup,
        low: headLowGroup,
      },
      leftEyeGroup: leftEye.group,
      rightEyeGroup: rightEye.group,
      eyelidL: leftEye.eyelidBlink,
      eyelidR: rightEye.eyelidBlink,
      browL: leftEye.browMesh,
      browR: rightEye.browMesh,
      mouthGroup: mouth,
    };

    return headGroup;
  } catch {
    // Fallback to simple sphere head on unexpected failure
    headGroup.clear();
    const fallbackHead = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 6), skinMat);
    fallbackHead.position.set(0, 0.044, 0);
    const fallbackNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.18, 6), neckMat);
    fallbackNeck.position.set(0, -0.08, 0);
    headGroup.add(fallbackHead, fallbackNeck);
    return headGroup;
  }
}

/**
 * Animates subtle periodic eyelid blinks, natural eye saccades, and expressive mouth/brow
 * responsiveness on any head built with buildRealisticHumanHead() (zero allocations).
 */
export function animateHumanExpression(
  headTarget: THREE.Object3D | null | undefined,
  timeSec: number,
  phaseOffset = 0,
  isSpeaking = false
) {
  if (!headTarget) return;
  const ud = headTarget.userData;
  if (!ud) return;

  const eyelidL = ud.eyelidL as THREE.Object3D | undefined;
  const eyelidR = ud.eyelidR as THREE.Object3D | undefined;
  if (eyelidL && eyelidR) {
    // Organic non-metronome blink rhythm with occasional natural double-blink
    const tShift = timeSec + phaseOffset * 1.37;
    const period = 3.2 + 1.1 * Math.sin(tShift * 0.23 + phaseOffset);
    const cycle = (tShift % period) / period;
    const primaryBlink = cycle < 0.048 ? Math.sin((cycle / 0.048) * Math.PI) : 0;
    const doubleWindow =
      Math.sin(tShift * 0.61 + phaseOffset * 2.1) > 0.35 && cycle >= 0.072 && cycle < 0.118;
    const secondaryBlink = doubleWindow ? Math.sin(((cycle - 0.072) / 0.046) * Math.PI) : 0;
    const blinkAmt = Math.max(primaryBlink, secondaryBlink);
    const lidRotX = THREE.MathUtils.lerp(-Math.PI * 0.5, 0.08, blinkAmt);
    eyelidL.rotation.x = lidRotX;
    eyelidR.rotation.x = lidRotX;
  }

  const eyeL = ud.leftEyeGroup as THREE.Object3D | undefined;
  const eyeR = ud.rightEyeGroup as THREE.Object3D | undefined;
  if (eyeL && eyeR) {
    // Realistic saccadic dart-and-hold glances instead of uniform pendulum sweeps
    const rawWave =
      Math.sin(timeSec * 0.68 + phaseOffset) +
      0.55 * Math.sin(timeSec * 1.73 + phaseOffset * 1.9);
    const gazeYaw = Math.tanh(rawWave * 1.85) * 0.075;
    const gazePitch = Math.tanh(Math.sin(timeSec * 0.52 + phaseOffset * 2.4) * 1.6) * 0.032;
    eyeL.rotation.y = gazeYaw;
    eyeR.rotation.y = gazeYaw;
    eyeL.rotation.x = gazePitch;
    eyeR.rotation.x = gazePitch;
  }

  const browL = ud.browL as THREE.Object3D | undefined;
  const browR = ud.browR as THREE.Object3D | undefined;
  if (browL && browR) {
    const baseBrowY = (browL.userData?.basePosY as number | undefined) ?? browL.position.y;
    if (browL.userData && browL.userData.basePosY === undefined) {
      browL.userData.basePosY = baseBrowY;
      browR.userData.basePosY = browR.position.y;
    }
    const browAccent = isSpeaking
      ? Math.max(0, Math.sin(timeSec * 3.8 + phaseOffset)) * 0.0045
      : Math.max(0, Math.sin(timeSec * 0.9 + phaseOffset) - 0.6) * 0.005;
    browL.position.y = baseBrowY + browAccent;
    browR.position.y = ((browR.userData?.basePosY as number | undefined) ?? baseBrowY) + browAccent;
  }

  const mouth = ud.mouthGroup as THREE.Object3D | undefined;
  if (mouth) {
    if (isSpeaking) {
      const syllable =
        Math.abs(Math.sin(timeSec * 9.8 + phaseOffset)) * 0.34 +
        Math.abs(Math.sin(timeSec * 15.2 + phaseOffset * 1.7)) * 0.16;
      const phraseEnvelope = 0.45 + 0.55 * Math.max(0, Math.sin(timeSec * 2.3 + phaseOffset));
      const mouthOpenY = 1.0 + syllable * phraseEnvelope;
      const mouthWidthX = 1.0 + Math.sin(timeSec * 6.4 + phaseOffset) * 0.06;
      mouth.scale.set(mouthWidthX, mouthOpenY, 1.0);
    } else {
      mouth.scale.set(1.0, 1.0, 1.0);
    }
  }
}

/**
 * Animates articulated procedural walkable characters with natural gait kinematics
 * (pelvis bounce/sway, torso counter-yaw, hip swing, double-knee flexion, ankle pitch,
 * opposing elbow-lagged arm swing, head stabilization) and relaxed weight-shifted idles.
 * Zero per-frame allocations.
 */
export interface WalkableCharacterRig {
  root: THREE.Group;
  legL: THREE.Object3D;
  legR: THREE.Object3D;
  armL: THREE.Object3D;
  armR: THREE.Object3D;
  headGroup: THREE.Group;
}

export function animateProceduralCharacterLocomotion(
  rig: WalkableCharacterRig | null | undefined,
  elapsedSec: number,
  dt: number,
  opts: {
    state: CharacterAnimState;
    walkPhase?: number;
    walkSpeed?: number;
    turnLean?: number;
    isSpeaking?: boolean;
    phaseOffset?: number;
  }
): void {
  if (!rig || !rig.root) return;
  const ud = rig.root.userData;
  const safeDt = Number.isFinite(dt) ? THREE.MathUtils.clamp(dt, 0.001, 0.1) : 0.016;
  const phaseOffset = opts.phaseOffset ?? (ud.animPhaseOffset as number) ?? 0;
  const t = (Number.isFinite(elapsedSec) ? elapsedSec : 0) + phaseOffset;
  const state = opts.state;
  const speed = opts.walkSpeed ?? (state === 'walk' ? 4.2 : 0);
  const turnLean = THREE.MathUtils.clamp(opts.turnLean ?? 0, -0.22, 0.22);

  let loc = ud._procLocomotion as { walkBlend: number; walkPhase: number } | undefined;
  if (!loc) {
    loc = { walkBlend: state === 'walk' ? 1 : 0, walkPhase: opts.walkPhase ?? 0 };
    ud._procLocomotion = loc;
  }
  const targetBlend =
    state === 'walk' ? THREE.MathUtils.clamp(speed / 4.2, 0.32, 1.15) : 0;
  loc.walkBlend = THREE.MathUtils.damp(loc.walkBlend, targetBlend, 11, safeDt);
  if (opts.walkPhase !== undefined) {
    loc.walkPhase = opts.walkPhase;
  } else if (state === 'walk') {
    loc.walkPhase += safeDt * Math.max(4.5, speed * 2.15);
  }

  const art = ud.procArticulated as
    | {
        pelvis?: THREE.Object3D;
        torso?: THREE.Object3D;
        headGroup?: THREE.Object3D;
        armL?: THREE.Object3D;
        armR?: THREE.Object3D;
        forearmL?: THREE.Object3D;
        forearmR?: THREE.Object3D;
        wristL?: THREE.Object3D;
        wristR?: THREE.Object3D;
        legL?: THREE.Object3D;
        legR?: THREE.Object3D;
        kneeL?: THREE.Object3D;
        kneeR?: THREE.Object3D;
        ankleL?: THREE.Object3D;
        ankleR?: THREE.Object3D;
        basePelvisY?: number;
        baseTorsoY?: number;
      }
    | undefined;

  const w = loc.walkBlend;
  const p = loc.walkPhase;
  const lambda = state === 'walk' || state === 'cheer' ? 14 : 9;
  const breathe = Math.sin(t * 2.05) * 0.72 + Math.sin(t * 4.1 + 0.6) * 0.28;
  const sway = Math.sin(t * 0.76) * 0.72 + Math.sin(t * 0.34 + 1.1) * 0.28;

  if (art && art.pelvis && art.torso && art.legL && art.legR && art.armL && art.armR) {
    const basePelvisY = art.basePelvisY ?? 0.85;
    const baseTorsoY = art.baseTorsoY ?? 0.04;

    // 1. Pelvis bounce, lateral weight transfer, yaw & roll
    const s = Math.sin(p);
    const c = Math.cos(p);
    const walkPelvisY = -Math.cos(p * 2.0) * 0.023 * w;
    const idlePelvisY = breathe * 0.005 * (1 - w);
    const jumpY =
      state === 'cheer' ? Math.max(0, Math.sin(t * 4.8)) * 0.032 * (1 - w) : 0;

    art.pelvis.position.y = THREE.MathUtils.damp(
      art.pelvis.position.y,
      basePelvisY + walkPelvisY + idlePelvisY + jumpY,
      lambda,
      safeDt
    );
    art.pelvis.position.x = THREE.MathUtils.damp(
      art.pelvis.position.x,
      s * 0.017 * w + sway * 0.018 * (1 - w),
      lambda,
      safeDt
    );
    art.pelvis.rotation.y = THREE.MathUtils.damp(
      art.pelvis.rotation.y,
      s * 0.078 * w + sway * 0.035 * (1 - w),
      lambda,
      safeDt
    );
    art.pelvis.rotation.z = THREE.MathUtils.damp(
      art.pelvis.rotation.z,
      c * 0.034 * w + sway * 0.018 * (1 - w) + turnLean * 0.32,
      lambda,
      safeDt
    );

    // 2. Torso counter-rotation, athletic lean & expressive gesture posture
    let torsoRx = 0.068 * w;
    let torsoRy = -s * 0.125 * w;
    let torsoRz = -c * 0.025 * w + turnLean * 0.45;
    if (w < 0.35) {
      const iw = 1 - w;
      if (state === 'cheer') {
        torsoRx += (-0.065 + Math.sin(t * 4.8) * 0.035) * iw;
        torsoRy += Math.sin(t * 2.0) * 0.09 * iw;
        torsoRz += Math.sin(t * 2.5) * 0.04 * iw;
      } else if (state === 'talk') {
        torsoRx += (0.04 + Math.sin(t * 2.2) * 0.022) * iw;
        torsoRy += Math.sin(t * 1.2) * 0.11 * iw;
        torsoRz += sway * 0.025 * iw;
      } else if (state === 'wave') {
        torsoRx += (-0.03 + breathe * 0.015) * iw;
        torsoRy += (-0.06 + Math.sin(t * 1.4) * 0.06) * iw;
        torsoRz += -0.035 * iw;
      } else if (state === 'photo') {
        torsoRx += 0.10 * iw;
        torsoRy += Math.sin(t * 0.72) * 0.06 * iw;
      } else {
        torsoRx += breathe * 0.016 * iw;
        torsoRy += Math.sin(t * 0.55) * 0.055 * iw;
        torsoRz += -sway * 0.028 * iw;
      }
    }
    art.torso.position.y = THREE.MathUtils.damp(
      art.torso.position.y,
      baseTorsoY + breathe * 0.004,
      lambda,
      safeDt
    );
    art.torso.rotation.x = THREE.MathUtils.damp(art.torso.rotation.x, torsoRx, lambda, safeDt);
    art.torso.rotation.y = THREE.MathUtils.damp(art.torso.rotation.y, torsoRy, lambda, safeDt);
    art.torso.rotation.z = THREE.MathUtils.damp(art.torso.rotation.z, torsoRz, lambda, safeDt);

    // 3. Legs: Hip swing + double-knee flexion (swing clearance & heel-strike absorption) + ankle pitch
    const idleWeight = sway * 0.038 * (1 - w);
    const hipLWalk = s * 0.50 * w - 0.03 * w;
    const hipRWalk = -s * 0.50 * w - 0.03 * w;
    const stanceAbsorbL = Math.max(0, -Math.sin(p + 0.55)) * 0.14 * w;
    const stanceAbsorbR = Math.max(0, Math.sin(p + 0.55)) * 0.14 * w;
    const kneeLWalk =
      (Math.max(0.05, c * 0.62 + 0.12) * w) + stanceAbsorbL;
    const kneeRWalk =
      (Math.max(0.05, -c * 0.62 + 0.12) * w) + stanceAbsorbR;
    const ankleLWalk = Math.sin(p - 0.85) * 0.24 * w;
    const ankleRWalk = -Math.sin(p - 0.85) * 0.24 * w;

    art.legL.rotation.x = THREE.MathUtils.damp(
      art.legL.rotation.x,
      hipLWalk + idleWeight * 0.5,
      lambda,
      safeDt
    );
    art.legR.rotation.x = THREE.MathUtils.damp(
      art.legR.rotation.x,
      hipRWalk - idleWeight * 0.5,
      lambda,
      safeDt
    );
    art.legL.rotation.z = THREE.MathUtils.damp(
      art.legL.rotation.z,
      sway * 0.016 * (1 - w),
      lambda,
      safeDt
    );
    art.legR.rotation.z = THREE.MathUtils.damp(
      art.legR.rotation.z,
      sway * 0.016 * (1 - w),
      lambda,
      safeDt
    );

    if (art.kneeL && art.kneeR) {
      const idleKneeL = 0.04 + Math.max(0, -idleWeight) * 1.4;
      const idleKneeR = 0.04 + Math.max(0, idleWeight) * 1.4;
      art.kneeL.rotation.x = THREE.MathUtils.damp(
        art.kneeL.rotation.x,
        kneeLWalk + idleKneeL * (1 - w),
        lambda,
        safeDt
      );
      art.kneeR.rotation.x = THREE.MathUtils.damp(
        art.kneeR.rotation.x,
        kneeRWalk + idleKneeR * (1 - w),
        lambda,
        safeDt
      );
    }
    if (art.ankleL && art.ankleR) {
      art.ankleL.rotation.x = THREE.MathUtils.damp(
        art.ankleL.rotation.x,
        ankleLWalk - 0.04 * (1 - w),
        lambda,
        safeDt
      );
      art.ankleR.rotation.x = THREE.MathUtils.damp(
        art.ankleR.rotation.x,
        ankleRWalk - 0.04 * (1 - w),
        lambda,
        safeDt
      );
    }

    // 4. Arms: opposing shoulder swing + lagged elbow flexion
    let armLRx = -s * 0.42 * w - 0.04;
    let armRRx = s * 0.42 * w - 0.04;
    let armLRz = -0.07;
    let armRRz = 0.07;
    let foreLRx = (-0.24 - Math.max(0, s) * 0.34 - Math.max(0, -s) * 0.08) * w - 0.20 * (1 - w);
    let foreRRx = (-0.24 - Math.max(0, -s) * 0.34 - Math.max(0, s) * 0.08) * w - 0.20 * (1 - w);
    let foreLRz = 0.03;
    let foreRRz = -0.03;

    if (w < 0.35) {
      const iw = 1 - w;
      if (state === 'cheer') {
        const pulse = Math.sin(t * 5.0);
        const alt = Math.cos(t * 5.0);
        armLRx = THREE.MathUtils.lerp(armLRx, -2.32 + pulse * 0.22, iw);
        armRRx = THREE.MathUtils.lerp(armRRx, -2.26 + alt * 0.22, iw);
        armLRz = THREE.MathUtils.lerp(armLRz, -0.22, iw);
        armRRz = THREE.MathUtils.lerp(armRRz, 0.22, iw);
        foreLRx = THREE.MathUtils.lerp(foreLRx, -0.32 - Math.max(0, pulse) * 0.18, iw);
        foreRRx = THREE.MathUtils.lerp(foreRRx, -0.32 - Math.max(0, alt) * 0.18, iw);
      } else if (state === 'wave') {
        const wave = Math.sin(t * 5.6);
        armRRx = THREE.MathUtils.lerp(armRRx, -2.08, iw);
        armRRz = THREE.MathUtils.lerp(armRRz, 0.32 + wave * 0.20, iw);
        foreRRx = THREE.MathUtils.lerp(foreRRx, -0.44, iw);
        foreRRz = THREE.MathUtils.lerp(foreRRz, Math.sin(t * 5.6 - 0.5) * 0.24, iw);
        armLRx = THREE.MathUtils.lerp(armLRx, -0.06 + breathe * 0.02, iw);
        foreLRx = THREE.MathUtils.lerp(foreLRx, -0.22, iw);
      } else if (state === 'talk') {
        const gest = Math.sin(t * 3.3);
        const gest2 = Math.cos(t * 2.4);
        armLRx = THREE.MathUtils.lerp(armLRx, -0.34 + gest * 0.16, iw);
        armRRx = THREE.MathUtils.lerp(armRRx, -0.48 + gest2 * 0.20, iw);
        foreLRx = THREE.MathUtils.lerp(foreLRx, -0.62 + Math.sin(t * 3.3 - 0.4) * 0.16, iw);
        foreRRx = THREE.MathUtils.lerp(foreRRx, -0.78 + Math.cos(t * 2.4 - 0.4) * 0.22, iw);
      } else if (state === 'photo') {
        armLRx = THREE.MathUtils.lerp(armLRx, -1.16, iw);
        armRRx = THREE.MathUtils.lerp(armRRx, -1.12, iw);
        foreLRx = THREE.MathUtils.lerp(foreLRx, -0.96, iw);
        foreRRx = THREE.MathUtils.lerp(foreRRx, -0.92, iw);
      } else {
        const armBreath = Math.sin(t * 1.15) * 0.04;
        armLRx = THREE.MathUtils.lerp(armLRx, -0.05 + armBreath, iw);
        armRRx = THREE.MathUtils.lerp(armRRx, -0.03 - armBreath * 0.85, iw);
        armLRz = THREE.MathUtils.lerp(armLRz, -0.07 - breathe * 0.018, iw);
        armRRz = THREE.MathUtils.lerp(armRRz, 0.07 + breathe * 0.018, iw);
        foreLRx = THREE.MathUtils.lerp(foreLRx, -0.22 + breathe * 0.03, iw);
        foreRRx = THREE.MathUtils.lerp(foreRRx, -0.18 - breathe * 0.025, iw);
      }
    }

    art.armL.rotation.x = THREE.MathUtils.damp(art.armL.rotation.x, armLRx, lambda, safeDt);
    art.armR.rotation.x = THREE.MathUtils.damp(art.armR.rotation.x, armRRx, lambda, safeDt);
    art.armL.rotation.z = THREE.MathUtils.damp(art.armL.rotation.z, armLRz, lambda, safeDt);
    art.armR.rotation.z = THREE.MathUtils.damp(art.armR.rotation.z, armRRz, lambda, safeDt);
    if (art.forearmL && art.forearmR) {
      art.forearmL.rotation.x = THREE.MathUtils.damp(art.forearmL.rotation.x, foreLRx, lambda, safeDt);
      art.forearmR.rotation.x = THREE.MathUtils.damp(art.forearmR.rotation.x, foreRRx, lambda, safeDt);
      art.forearmL.rotation.z = THREE.MathUtils.damp(art.forearmL.rotation.z, foreLRz, lambda, safeDt);
      art.forearmR.rotation.z = THREE.MathUtils.damp(art.forearmR.rotation.z, foreRRz, lambda, safeDt);
    }

    // 5. Head stabilization during locomotion + natural idle/talk glances
    if (art.headGroup) {
      const walkHeadY = Math.sin(t * 1.1) * 0.065 * w;
      const walkHeadX = (-0.02 + Math.sin(p * 2.0) * 0.016) * w;
      const walkHeadZ = -c * 0.018 * w;
      const idleHeadY =
        (state === 'talk'
          ? Math.sin(t * 1.45) * 0.16
          : state === 'cheer'
          ? Math.sin(t * 2.1) * 0.22
          : Math.sin(t * 0.76) * 0.13 + Math.sin(t * 0.31) * 0.06) *
        (1 - w);
      const idleHeadX =
        (state === 'talk'
          ? 0.01 + Math.sin(t * 3.1) * 0.05
          : state === 'cheer'
          ? -0.10 + Math.sin(t * 4.4) * 0.04
          : Math.sin(t * 0.54) * 0.035) *
        (1 - w);
      art.headGroup.rotation.y = THREE.MathUtils.damp(
        art.headGroup.rotation.y,
        walkHeadY + idleHeadY,
        lambda,
        safeDt
      );
      art.headGroup.rotation.x = THREE.MathUtils.damp(
        art.headGroup.rotation.x,
        walkHeadX + idleHeadX,
        lambda,
        safeDt
      );
      art.headGroup.rotation.z = THREE.MathUtils.damp(
        art.headGroup.rotation.z,
        walkHeadZ - turnLean * 0.25,
        lambda,
        safeDt
      );
    }
  } else {
    // Simple fallback rig
    const swing = Math.sin(p) * 0.52 * w;
    rig.legL.rotation.x = THREE.MathUtils.damp(rig.legL.rotation.x, swing, lambda, safeDt);
    rig.legR.rotation.x = THREE.MathUtils.damp(rig.legR.rotation.x, -swing, lambda, safeDt);
    rig.armL.rotation.x = THREE.MathUtils.damp(
      rig.armL.rotation.x,
      state === 'cheer' ? -2.2 + Math.sin(t * 4.8) * 0.2 : -swing * 0.72,
      lambda,
      safeDt
    );
    rig.armR.rotation.x = THREE.MathUtils.damp(
      rig.armR.rotation.x,
      state === 'cheer'
        ? -2.2 + Math.cos(t * 4.8) * 0.2
        : state === 'wave'
        ? -1.8 + Math.sin(t * 5.2) * 0.25
        : swing * 0.72,
      lambda,
      safeDt
    );
    rig.headGroup.rotation.y = THREE.MathUtils.damp(
      rig.headGroup.rotation.y,
      Math.sin(t * 0.9) * 0.12,
      lambda,
      safeDt
    );
  }

  animateHumanExpression(
    rig.headGroup,
    elapsedSec,
    phaseOffset,
    Boolean(opts.isSpeaking || state === 'talk')
  );
}

export function buildWalkingCharacter3D(options: {
  suitColor: string;
  secondaryColor?: string;
  isSenna?: boolean;
  helmetColor?: string;
  carNumber?: string;
  customDriver?: CustomDriverProfile;
  helmetOff?: boolean;
  visorOpen?: boolean;
  eraYear?: number;
  hairColor?: string;
  hairStyle?: CustomDriverProfile['hairStyle'];
  skinTone?: string;
  outfitStyle?: 'racing_suit' | 'mechanic_workwear';
  characterRole?: CharacterModelRole;
  animState?: CharacterAnimState;
  randomInitialYaw?: boolean;
  isBackgroundStatic?: boolean;
  phaseOffset?: number;
  seed?: number;
  hasCap?: boolean;
  hasHeadset?: boolean;
  hasCamera?: boolean;
  hasTablet?: boolean;
  isHeroPilot?: boolean;
  teamLivery?: TeamLiveryDef;
}): WalkableCharacterRig {
  const cd = options.customDriver;
  const wearHelmet =
    !options.helmetOff &&
    options.characterRole !== 'mechanic' &&
    options.characterRole !== 'engineer' &&
    options.characterRole !== 'teamPrincipal' &&
    options.characterRole !== 'photographer' &&
    options.characterRole !== 'marshal' &&
    options.characterRole !== 'fan' &&
    Boolean(options.isSenna || options.helmetColor || cd);
  const isMechanicWorkwear =
    options.outfitStyle === 'mechanic_workwear' ||
    options.characterRole === 'mechanic' ||
    options.characterRole === 'marshal' ||
    (!wearHelmet &&
      !cd &&
      !options.isSenna &&
      !options.characterRole &&
      (options.carNumber ?? '').trim() === '');
  const resolvedRole: CharacterModelRole =
    options.characterRole ?? (isMechanicWorkwear ? 'mechanic' : 'driver');
  const isHeroPilot =
    options.isHeroPilot ?? (resolvedRole === 'driver' && !options.isBackgroundStatic);
  const glbAllowedCheck = shouldUseGlbForCharacter({
    characterRole: resolvedRole,
    isHeroPilot,
    isBackgroundStatic: options.isBackgroundStatic,
  });

  if (!glbAllowedCheck.allowed) {
    logPilotFallback(
      `buildWalkingCharacter3D(${resolvedRole})`,
      glbAllowedCheck.reason || 'desativado pelo perfil móvel'
    );
  } else if (!getCachedCharacterGlb(resolvedRole)) {
    logPilotFallback(
      `buildWalkingCharacter3D(${resolvedRole})`,
      getCharacterGlbLoadFailureReason(resolvedRole)
    );
  } else {
    const glbRig = createWalkableGlbCharacterRig({
      driver: cd,
      characterRole: resolvedRole,
      animState: options.animState,
      seed: options.seed,
      phaseOffset: options.phaseOffset,
      randomInitialYaw: options.randomInitialYaw,
      isBackgroundStatic: options.isBackgroundStatic,
      isHeroPilot,
      helmetOn: wearHelmet,
      visorOpen: options.visorOpen,
      suitColor: options.suitColor,
      secondaryColor: options.secondaryColor,
      pantsColor: resolvedRole !== 'driver' ? '#0f172a' : undefined,
      helmetColor: options.helmetColor,
      isSenna: options.isSenna,
      carNumber: options.carNumber,
      teamLivery: options.teamLivery,
      skinTone: cd?.skinTone || options.skinTone || (options.isSenna ? '#dfa378' : undefined),
      hairStyle: cd?.hairStyle || options.hairStyle || (options.isSenna ? 'curly' : undefined),
      hairColor: cd?.hairColor || options.hairColor || (options.isSenna ? '#261b14' : undefined),
      eyeColor: cd?.eyeColor || '#3b2010',
      faceShape: cd?.faceShape || 'oval',
      hasCap: options.hasCap,
      hasHeadset: options.hasHeadset ?? (resolvedRole === 'mechanic' || resolvedRole === 'marshal'),
      hasCamera: options.hasCamera,
      hasTablet: options.hasTablet,
      textureDim: cd || options.teamLivery ? 512 : 256,
      headFactory: (d) =>
        buildRealisticHumanHead({
          skinTone: d.skinTone,
          hairStyle: d.hairStyle,
          hairColor: d.hairColor,
          eyeColor: d.eyeColor,
          faceShape: d.faceShape,
          balaclavaNeck: wearHelmet,
          seed: options.seed,
        }),
    });
    if (glbRig) return glbRig;
    logPilotFallback(
      `buildWalkingCharacter3D(${resolvedRole})`,
      'createWalkableGlbCharacterRig retornou null após validação do .glb'
    );
  }

  const root = new THREE.Group();
  const useCrewUniformTex =
    Boolean(options.teamLivery) &&
    (isMechanicWorkwear || resolvedRole === 'engineer' || resolvedRole === 'teamPrincipal');

  const suitTex = useCrewUniformTex && options.teamLivery
    ? getCachedTeamCrewUniformTexture(
        options.teamLivery,
        options.suitColor || '#1e293b',
        options.secondaryColor || options.teamLivery.colors.primary,
        '#bef264'
      )
    : isMechanicWorkwear
    ? null
    : cd
    ? createCustomSuitTexture(cd, options.teamLivery)
    : createRacingSuitTexture(
        options.suitColor,
        options.carNumber || '12',
        options.secondaryColor,
        options.teamLivery
      );
  const suitMat = suitTex
    ? new THREE.MeshStandardMaterial({
        map: suitTex,
        normalMap: sharedSuitFabricDetails.normalMap,
        normalScale: new THREE.Vector2(0.32, 0.32),
        roughnessMap: sharedSuitFabricDetails.roughnessMap,
        roughness: 0.56,
        metalness: 0.06,
      })
    : new THREE.MeshStandardMaterial({
        color: options.suitColor || '#1e293b',
        roughness: 0.64,
        metalness: 0.04,
      });
  const pantsMat = isMechanicWorkwear
    ? new THREE.MeshStandardMaterial({
        color: '#0f172a',
        normalMap: sharedSuitFabricDetails.normalMap,
        normalScale: new THREE.Vector2(0.28, 0.28),
        roughnessMap: sharedSuitFabricDetails.roughnessMap,
        roughness: 0.72,
      })
    : suitMat;
  if (!suitTex && suitMat instanceof THREE.MeshStandardMaterial) {
    suitMat.normalMap = sharedSuitFabricDetails.normalMap;
    suitMat.normalScale = new THREE.Vector2(0.28, 0.28);
    suitMat.roughnessMap = sharedSuitFabricDetails.roughnessMap;
  }
  const trimMat = new THREE.MeshStandardMaterial({
    color:
      cd?.suit.secondaryColor ||
      options.secondaryColor ||
      (options.isSenna ? '#facc15' : '#f8fafc'),
    normalMap: sharedSuitFabricDetails.normalMap,
    normalScale: new THREE.Vector2(0.22, 0.22),
    roughness: 0.44,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: cd?.suit.bootColor || '#0f172a',
    roughness: 0.52,
  });
  const soleMat = new THREE.MeshStandardMaterial({ color: '#090d16', roughness: 0.85 });
  const skinToneHex = options.skinTone || cd?.skinTone || '#dfa378';
  const skinForearmMat = isMechanicWorkwear
    ? new THREE.MeshStandardMaterial({
        color: skinToneHex,
        roughness: 0.58,
        normalMap: sharedSkinDetails.normalMap,
        normalScale: new THREE.Vector2(0.24, 0.24),
        roughnessMap: sharedSkinDetails.roughnessMap,
      })
    : suitMat;
  const gloveMat = new THREE.MeshStandardMaterial({
    color: isMechanicWorkwear
      ? '#1e293b'
      : cd?.suit.gloveColor || options.suitColor,
    normalMap: sharedSuitFabricDetails.normalMap,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughness: 0.54,
  });
  const buckleMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    metalness: 0.85,
    roughness: 0.24,
  });

  const bodyScaleX =
    cd?.bodyType === 'muscular' ? 1.15 : cd?.bodyType === 'lean' ? 0.92 : 1.03;
  const bodyScaleZ =
    cd?.bodyType === 'muscular' ? 1.1 : cd?.bodyType === 'lean' ? 0.94 : 1.02;
  const heightScale = cd ? THREE.MathUtils.clamp(cd.heightCm / 176, 0.92, 1.09) : 1;

  try {
    const pack = getSculptedCharacterGeoPack();
    const highObjs: THREE.Object3D[] = [];
    const medObjs: THREE.Object3D[] = [];
    const lowObjs: THREE.Object3D[] = [];

    // Articulated Legs: hip -> thigh -> kneePivot -> calf -> anklePivot -> boot (feet flush at y=0)
    const buildLegPivot = (side: -1 | 1, name: string) => {
      const hip = new THREE.Group();
      hip.name = name;
      hip.position.set(side * 0.11, 0.85, 0);

      const hipCapH = new THREE.Mesh(pack.jointCapHigh, pantsMat);
      hipCapH.scale.set(0.072 * bodyScaleX, 0.068, 0.072 * bodyScaleZ);
      const hipCapM = new THREE.Mesh(pack.jointCapMed, pantsMat);
      hipCapM.scale.copy(hipCapH.scale);

      const thighH = new THREE.Mesh(pack.thighHigh, pantsMat);
      thighH.scale.set(bodyScaleX * 0.95, 1, bodyScaleZ * 0.95);
      thighH.position.y = -0.20;
      thighH.castShadow = true;
      const thighM = new THREE.Mesh(pack.thighMed, pantsMat);
      thighM.scale.set(bodyScaleX * 0.95, 1, bodyScaleZ * 0.95);
      thighM.position.y = -0.20;
      thighM.castShadow = true;
      const thighL = new THREE.Mesh(pack.thighLow, pantsMat);
      thighL.scale.set(bodyScaleX * 0.95, 1, bodyScaleZ * 0.95);
      thighL.position.y = -0.20;

      const kneePivot = new THREE.Group();
      kneePivot.name = side < 0 ? 'kneeL' : 'kneeR';
      kneePivot.position.set(0, -0.37, 0.006);

      const kneeCapH = new THREE.Mesh(pack.jointCapHigh, pantsMat);
      kneeCapH.scale.set(0.068 * bodyScaleX, 0.064, 0.068 * bodyScaleZ);
      const kneeCapM = new THREE.Mesh(pack.jointCapMed, pantsMat);
      kneeCapM.scale.copy(kneeCapH.scale);
      const kneePad = new THREE.Mesh(
        isMechanicWorkwear
          ? new THREE.CapsuleGeometry(0.036, 0.034, 6, 12)
          : new THREE.CylinderGeometry(0.056 * bodyScaleX, 0.058 * bodyScaleX, 0.056, 16, 1, true, -Math.PI * 0.34, Math.PI * 0.68),
        isMechanicWorkwear ? bootMat : trimMat
      );
      if (isMechanicWorkwear) {
        kneePad.rotation.z = Math.PI / 2;
        kneePad.scale.set(1.0, 1.0, 0.55);
        kneePad.position.set(0, 0, 0.048 * bodyScaleZ);
      } else {
        kneePad.position.set(0, 0, 0.012 * bodyScaleZ);
      }

      const calfH = new THREE.Mesh(pack.calfHigh, pantsMat);
      calfH.scale.set(bodyScaleX * 0.95, 1, bodyScaleZ * 0.95);
      calfH.position.set(0, -0.17, -0.016);
      calfH.castShadow = true;
      const calfM = new THREE.Mesh(pack.calfMed, pantsMat);
      calfM.scale.set(bodyScaleX * 0.95, 1, bodyScaleZ * 0.95);
      calfM.position.set(0, -0.17, -0.016);
      calfM.castShadow = true;
      const calfL = new THREE.Mesh(pack.calfLow, pantsMat);
      calfL.scale.set(bodyScaleX * 0.95, 1, bodyScaleZ * 0.95);
      calfL.position.set(0, -0.17, -0.016);

      const anklePivot = new THREE.Group();
      anklePivot.name = side < 0 ? 'ankleL' : 'ankleR';
      anklePivot.position.set(0, -0.40, 0.002);

      const bootUpperH = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.11, 8, 24), bootMat);
      bootUpperH.rotation.x = Math.PI / 2;
      bootUpperH.scale.set(0.96, 1.0, 0.86);
      bootUpperH.position.set(0, -0.012, 0.042);
      const bootUpperM = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.11, 4, 10), bootMat);
      bootUpperM.rotation.x = Math.PI / 2;
      bootUpperM.scale.set(0.96, 1.0, 0.86);
      bootUpperM.position.set(0, -0.012, 0.042);
      const bootUpperL = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.09, 0.22), bootMat);
      bootUpperL.position.set(0, -0.022, 0.040);

      const bootToeCap = new THREE.Mesh(new THREE.SphereGeometry(0.056, 14, 10), isMechanicWorkwear ? bootMat : trimMat);
      bootToeCap.scale.set(0.94, 0.64, 1.08);
      bootToeCap.position.set(0, -0.028, 0.104);

      const bootSole = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.028, 0.222), soleMat);
      bootSole.position.set(0, -0.066, 0.040);
      const ankleStrapH = new THREE.Mesh(
        new THREE.CylinderGeometry(0.062, 0.064, 0.040, 24),
        isMechanicWorkwear ? bootMat : trimMat
      );
      ankleStrapH.position.set(0, 0.054, -0.008);

      // Subtle natural relaxed stance (slight toe-out and micro knee flex)
      hip.rotation.y = side * -0.045;
      kneePivot.rotation.x = 0.04;
      anklePivot.rotation.x = -0.04;

      highObjs.push(hipCapH, thighH, kneeCapH, kneePad, calfH, bootUpperH, bootToeCap, bootSole, ankleStrapH);
      medObjs.push(hipCapM, thighM, kneeCapM, calfM, bootUpperM);
      lowObjs.push(thighL, calfL, bootUpperL);

      anklePivot.add(bootUpperH, bootUpperM, bootUpperL, bootToeCap, bootSole, ankleStrapH);
      kneePivot.add(kneeCapH, kneeCapM, kneePad, calfH, calfM, calfL, anklePivot);
      hip.add(hipCapH, hipCapM, thighH, thighM, thighL, kneePivot);
      return { hip, kneePivot, anklePivot };
    };
    const legChainL = buildLegPivot(-1, 'legL');
    const legChainR = buildLegPivot(1, 'legR');
    const legL = legChainL.hip;
    const legR = legChainR.hip;

    // Hierarchical Pelvis -> Torso -> (Collar, Head, Shoulder->Elbow->Wrist) so waist/torso bends carry upper body cleanly
    const pelvis = new THREE.Group();
    pelvis.name = 'pelvis';
    pelvis.position.set(0, 0.85, 0);

    const pelvisH = new THREE.Mesh(
      new THREE.CylinderGeometry(0.184 * bodyScaleX, 0.172 * bodyScaleX, 0.15, 24),
      pantsMat
    );
    pelvisH.scale.z = 0.68 * bodyScaleZ;
    pelvisH.position.set(0, 0.03, 0);
    const pelvisM = new THREE.Mesh(
      new THREE.CylinderGeometry(0.184 * bodyScaleX, 0.172 * bodyScaleX, 0.15, 12),
      pantsMat
    );
    pelvisM.scale.z = 0.68 * bodyScaleZ;
    pelvisM.position.set(0, 0.03, 0);
    const pelvisL = new THREE.Mesh(
      new THREE.CylinderGeometry(0.182 * bodyScaleX, 0.170 * bodyScaleX, 0.15, 8),
      pantsMat
    );
    pelvisL.scale.z = 0.68 * bodyScaleZ;
    pelvisL.position.set(0, 0.03, 0);
    highObjs.push(pelvisH);
    medObjs.push(pelvisM);
    lowObjs.push(pelvisL);

    const beltH = new THREE.Mesh(
      new THREE.CylinderGeometry(0.178 * bodyScaleX, 0.178 * bodyScaleX, 0.052, 24),
      isMechanicWorkwear ? bootMat : trimMat
    );
    beltH.scale.z = 0.68 * bodyScaleZ;
    beltH.position.set(0, 0.09, 0);
    const beltBuckle = new THREE.Mesh(
      new THREE.BoxGeometry(0.088, 0.062, 0.032),
      buckleMat
    );
    beltBuckle.position.set(0, 0.09, 0.126 * bodyScaleZ);
    highObjs.push(beltH, beltBuckle);
    pelvis.add(pelvisH, pelvisM, pelvisL, beltH, beltBuckle);

    const torso = new THREE.Group();
    torso.name = 'torso';
    torso.position.set(0, 0.04, 0);
    const torsoH = new THREE.Mesh(pack.torsoStandHigh, suitMat);
    torsoH.scale.set(bodyScaleX, 1.0, bodyScaleZ);
    torsoH.position.y = 0.26;
    torsoH.castShadow = true;
    const torsoM = new THREE.Mesh(pack.torsoStandMed, suitMat);
    torsoM.scale.set(bodyScaleX, 1.0, bodyScaleZ);
    torsoM.position.y = 0.26;
    torsoM.castShadow = true;
    const torsoL = new THREE.Mesh(pack.torsoStandLow, suitMat);
    torsoL.scale.set(bodyScaleX, 1.0, bodyScaleZ);
    torsoL.position.y = 0.26;
    torso.add(torsoH, torsoM, torsoL);
    highObjs.push(torsoH);
    medObjs.push(torsoM);
    lowObjs.push(torsoL);

    const collarH = new THREE.Mesh(
      new THREE.CylinderGeometry(
        0.105,
        0.145,
        options.eraYear && options.eraYear <= 1987 ? 0.072 : 0.062,
        24
      ),
      trimMat
    );
    collarH.position.set(0, 0.51, 0);
    const collarM = new THREE.Mesh(
      new THREE.CylinderGeometry(0.105, 0.145, 0.064, 10),
      trimMat
    );
    collarM.position.set(0, 0.51, 0);
    const collarStrap = new THREE.Mesh(
      new THREE.BoxGeometry(0.082, 0.04, 0.034),
      trimMat
    );
    collarStrap.position.set(0, 0.51, 0.108);
    highObjs.push(collarH, collarStrap);
    medObjs.push(collarM);
    torso.add(collarH, collarM, collarStrap);

    if (isMechanicWorkwear) {
      const vestMat =
        useCrewUniformTex && suitTex
          ? new THREE.MeshStandardMaterial({
              map: suitTex,
              normalMap: sharedSuitFabricDetails.normalMap,
              normalScale: new THREE.Vector2(0.3, 0.3),
              roughness: 0.56,
            })
          : new THREE.MeshStandardMaterial({
              color: '#1e293b',
              normalMap: sharedSuitFabricDetails.normalMap,
              normalScale: new THREE.Vector2(0.3, 0.3),
              roughness: 0.6,
            });
      const vestH = new THREE.Mesh(
        new THREE.CylinderGeometry(0.205 * bodyScaleX, 0.194 * bodyScaleX, 0.35, 24),
        vestMat
      );
      vestH.scale.z = 0.68 * bodyScaleZ;
      vestH.position.set(0, 0.26, 0);
      const vestM = new THREE.Mesh(
        new THREE.CylinderGeometry(0.205 * bodyScaleX, 0.194 * bodyScaleX, 0.35, 10),
        vestMat
      );
      vestM.scale.z = 0.68 * bodyScaleZ;
      vestM.position.set(0, 0.26, 0);
      const lanyard = new THREE.Mesh(
        new THREE.BoxGeometry(0.058, 0.088, 0.014),
        new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35 })
      );
      lanyard.position.set(0.045, 0.29, 0.142 * bodyScaleZ);
      highObjs.push(vestH, lanyard);
      medObjs.push(vestM);
      torso.add(vestH, vestM, lanyard);
    } else {
      const frontZipper = new THREE.Mesh(
        new THREE.BoxGeometry(0.010, 0.36, 0.008),
        buckleMat
      );
      frontZipper.position.set(0, 0.27, 0.132 * bodyScaleZ);
      highObjs.push(frontZipper);
      torso.add(frontZipper);
      [-1, 1].forEach((side) => {
        const epaulet = new THREE.Mesh(
          new THREE.BoxGeometry(0.12, 0.022, 0.072),
          trimMat
        );
        epaulet.position.set(side * 0.19 * bodyScaleX, 0.495, 0);
        epaulet.rotation.z = side * -0.18;
        highObjs.push(epaulet);
        torso.add(epaulet);
      });
    }

    // Articulated Arms (shoulder -> upperArm -> forearmPivot/elbow -> wrist/handParts)
    const buildArmPivot = (side: -1 | 1, name: string) => {
      const shoulder = new THREE.Group();
      shoulder.name = name;
      shoulder.position.set(side * 0.255 * bodyScaleX, 0.45, 0);

      const deltoidH = new THREE.Mesh(pack.jointCapHigh, suitMat);
      deltoidH.scale.setScalar(0.068);
      const deltoidM = new THREE.Mesh(pack.jointCapMed, suitMat);
      deltoidM.scale.setScalar(0.068);

      const upperH = new THREE.Mesh(pack.upperArmHigh, suitMat);
      upperH.position.set(side * 0.018, -0.14, 0);
      upperH.rotation.z = side * 0.07;
      upperH.castShadow = true;
      const upperM = new THREE.Mesh(pack.upperArmMed, suitMat);
      upperM.position.set(side * 0.018, -0.14, 0);
      upperM.rotation.z = side * 0.07;
      upperM.castShadow = true;
      const upperL = new THREE.Mesh(pack.upperArmLow, suitMat);
      upperL.position.set(side * 0.018, -0.14, 0);
      upperL.rotation.z = side * 0.07;

      const forearmPivot = new THREE.Group();
      forearmPivot.name = side < 0 ? 'forearmL' : 'forearmR';
      forearmPivot.position.set(side * 0.028, -0.265, 0.004);

      const elbowH = new THREE.Mesh(pack.jointCapHigh, isMechanicWorkwear ? skinForearmMat : suitMat);
      elbowH.scale.set(0.048, 0.046, 0.048);
      const elbowM = new THREE.Mesh(pack.jointCapMed, isMechanicWorkwear ? skinForearmMat : suitMat);
      elbowM.scale.copy(elbowH.scale);

      const forearmH = new THREE.Mesh(pack.forearmHigh, skinForearmMat);
      forearmH.position.set(side * 0.008, -0.12, 0.014);
      forearmH.castShadow = true;
      const forearmM = new THREE.Mesh(pack.forearmMed, skinForearmMat);
      forearmM.position.set(side * 0.008, -0.12, 0.014);
      forearmM.castShadow = true;
      const forearmL = new THREE.Mesh(pack.forearmLow, skinForearmMat);
      forearmL.position.set(side * 0.008, -0.12, 0.014);

      const cuffH = new THREE.Mesh(
        new THREE.CylinderGeometry(0.048, 0.046, 0.042, 24),
        trimMat
      );
      cuffH.position.set(
        side * 0.008,
        isMechanicWorkwear ? -0.005 : -0.23,
        isMechanicWorkwear ? 0.006 : 0.016
      );

      const handParts = buildSculptedHandLodParts({
        side,
        material: gloveMat,
        fingerCurlX: 0.34,
        pointDown: true,
      });
      handParts.group.position.set(side * 0.010, -0.28, 0.020);

      // Natural relaxed arm hang & elbow curve (prevents stiff T-bar/robot arms at idle)
      shoulder.rotation.set(-0.04, 0, side * 0.07);
      forearmPivot.rotation.set(-0.20, 0, side * -0.03);

      highObjs.push(deltoidH, upperH, elbowH, forearmH, cuffH, ...handParts.highObjs);
      medObjs.push(deltoidM, upperM, elbowM, forearmM, ...handParts.medObjs);
      lowObjs.push(upperL, forearmL, ...handParts.lowObjs);

      forearmPivot.add(
        elbowH,
        elbowM,
        forearmH,
        forearmM,
        forearmL,
        cuffH,
        handParts.group
      );
      shoulder.add(
        deltoidH,
        deltoidM,
        upperH,
        upperM,
        upperL,
        forearmPivot
      );
      shoulder.userData.elbowPivot = forearmPivot;
      shoulder.userData.wristPivot = handParts.group;
      shoulder.userData.gloveObj = handParts.group;
      shoulder.userData.gloveCenterLocal = new THREE.Vector3(side * 0.010, -0.28, 0.020);
      return { shoulder, forearmPivot, wristPivot: handParts.group };
    };
    const armChainL = buildArmPivot(-1, 'armL');
    const armChainR = buildArmPivot(1, 'armR');
    const armL = armChainL.shoulder;
    const armR = armChainR.shoulder;

    const headGroup = new THREE.Group();
    headGroup.name = 'headGroup';
    headGroup.position.set(0, 0.68, 0);

    let onLodTierChange: ((tier: 'high' | 'medium' | 'low') => void) | undefined;

    if (wearHelmet) {
      const innerHead = buildRealisticHumanHead({
        skinTone: cd?.skinTone || options.skinTone,
        hairStyle: cd?.hairStyle || options.hairStyle || 'curly',
        hairColor: cd?.hairColor || options.hairColor || '#261b14',
        eyeColor: cd?.eyeColor || '#3b2010',
        faceShape: cd?.faceShape || 'oval',
        balaclavaNeck: true,
        seed: options.seed,
      });
      headGroup.add(innerHead);

      const hMat = options.isSenna
        ? new THREE.MeshStandardMaterial({
            map: sharedSennaHelmetTex,
            roughness: 0.24,
            metalness: 0.18,
          })
        : cd
        ? new THREE.MeshStandardMaterial({
            map: createCustomHelmetTexture(cd),
            roughness: 0.24,
            metalness: 0.18,
          })
        : new THREE.MeshStandardMaterial({
            color: options.helmetColor || '#ffffff',
            roughness: 0.26,
            metalness: 0.16,
          });
      const visorStyle = getVisorMaterialColor(cd?.helmet.visorTint || 'smoke');
      const helmetBaseOpts = {
        shellMaterial: hMat,
        chinColor:
          cd?.helmet.baseColor ||
          (options.isSenna ? '#facc15' : options.helmetColor || '#ffffff'),
        visorColor: visorStyle.color,
        visorOpacity: options.visorOpen
          ? Math.min(0.45, visorStyle.opacity)
          : Math.min(0.76, visorStyle.opacity),
        visorBrowColor:
          cd?.helmet.accentColor1 || (options.isSenna ? '#16a34a' : '#f8fafc'),
        scale: 0.82,
        includeInteriorPads: true,
      };
      const helmetH = buildDetailedHelmetAssembly({ ...helmetBaseOpts, lodTier: 'high' });
      const helmetM = buildDetailedHelmetAssembly({ ...helmetBaseOpts, lodTier: 'medium' });
      const helmetL = buildDetailedHelmetAssembly({ ...helmetBaseOpts, lodTier: 'low' });
      [helmetH, helmetM, helmetL].forEach((hm) => {
        hm.helmetGroup.position.set(0, 0.032, 0.002);
        if (options.visorOpen) {
          hm.visorPivot.rotation.x = -0.62;
        }
        headGroup.add(hm.helmetGroup);
      });
      highObjs.push(helmetH.helmetGroup);
      medObjs.push(helmetM.helmetGroup);
      lowObjs.push(helmetL.helmetGroup);
      onLodTierChange = () => {
        helmetM.visorPivot.rotation.copy(helmetH.visorPivot.rotation);
        helmetL.visorPivot.rotation.copy(helmetH.visorPivot.rotation);
      };
      const ht = innerHead.userData.headLodTiers as
        | { high?: THREE.Object3D; medium?: THREE.Object3D; low?: THREE.Object3D }
        | undefined;
      if (ht?.high) highObjs.push(ht.high);
      if (ht?.medium) medObjs.push(ht.medium);
      if (ht?.low) lowObjs.push(ht.low);

      headGroup.userData = {
        ...headGroup.userData,
        ...innerHead.userData,
        visorPivot: helmetH.visorPivot,
      };
    } else {
      const realisticHead = buildRealisticHumanHead({
        skinTone: cd?.skinTone || options.skinTone || (options.isSenna ? '#dfa378' : undefined),
        hairStyle: cd?.hairStyle || options.hairStyle || (options.isSenna ? 'curly' : undefined),
        hairColor: cd?.hairColor || options.hairColor || (options.isSenna ? '#261b14' : undefined),
        eyeColor: cd?.eyeColor || '#3b2010',
        faceShape: cd?.faceShape || 'oval',
        seed: options.seed,
      });
      const ht = realisticHead.userData.headLodTiers as
        | { high?: THREE.Object3D; medium?: THREE.Object3D; low?: THREE.Object3D }
        | undefined;
      if (ht?.high) highObjs.push(ht.high);
      if (ht?.medium) medObjs.push(ht.medium);
      if (ht?.low) lowObjs.push(ht.low);

      if (isMechanicWorkwear) {
        const hsMat = new THREE.MeshStandardMaterial({
          color: '#020617',
          roughness: 0.38,
          metalness: 0.42,
        });
        const earL = new THREE.Mesh(
          new THREE.CylinderGeometry(0.029, 0.029, 0.024, 24),
          hsMat
        );
        earL.rotation.z = Math.PI / 2;
        earL.position.set(-0.088, 0.036, -0.008);
        const earR = earL.clone();
        earR.position.set(0.088, 0.036, -0.008);
        const band = new THREE.Mesh(
          new THREE.TorusGeometry(0.092, 0.007, 8, 24, Math.PI),
          hsMat
        );
        band.position.set(0, 0.048, -0.004);
        realisticHead.add(earL, earR, band);
        highObjs.push(earL, earR, band);
      }
      headGroup.add(realisticHead);
      headGroup.userData = {
        ...headGroup.userData,
        ...realisticHead.userData,
      };
    }

    torso.add(armL, armR, headGroup);
    pelvis.add(torso);
    root.add(legL, legR, pelvis);
    torso.userData.basePosY = torso.position.y;
    pelvis.userData.basePosY = pelvis.position.y;
    root.userData = {
      ...root.userData,
      headGroup,
      armL,
      armR,
      legL,
      legR,
      torso,
      pelvis,
      procArticulated: {
        pelvis,
        torso,
        headGroup,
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
        basePelvisY: 0.85,
        baseTorsoY: 0.04,
      },
      characterRole: resolvedRole,
      animState: options.animState ?? 'idle',
      animPhaseOffset: options.phaseOffset ?? 0,
      isBackgroundStatic: Boolean(options.isBackgroundStatic),
    };
    if (options.randomInitialYaw) {
      const seedVal = options.seed ?? 1;
      root.rotation.y += (Math.sin(seedVal * 12.9898) * 0.5) * 0.3;
    }
    root.scale.setScalar(heightScale);

    registerCharacterLod({
      root,
      tiers: { high: highObjs, medium: medObjs, low: lowObjs },
      triCounts: {
        high: countObjectsTriangles(highObjs),
        medium: countObjectsTriangles(medObjs),
        low: countObjectsTriangles(lowObjs),
      },
      isHero: Boolean(options.isHeroPilot),
      minTier: options.isHeroPilot ? 'high' : !options.isBackgroundStatic ? 'medium' : undefined,
      onTierChange: onLodTierChange,
    });
    return { root, legL, legR, armL, armR, headGroup };
  } catch {
    // Connected anatomical fallback if sculpted assembly fails (never bare stick primitives)
    root.clear();
    const beltMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17 * bodyScaleX, 0.165 * bodyScaleX, 0.14, 10),
      pantsMat
    );
    beltMesh.scale.z = 0.72 * bodyScaleZ;
    beltMesh.position.set(0, 0.87, 0);
    const legL = new THREE.Group();
    legL.name = 'legL';
    legL.position.set(-0.105, 0.85, 0);
    const legR = new THREE.Group();
    legR.name = 'legR';
    legR.position.set(0.105, 0.85, 0);
    [legL, legR].forEach((lp) => {
      const lm = new THREE.Mesh(new THREE.CapsuleGeometry(0.074, 0.64, 6, 10), pantsMat);
      lm.position.y = -0.39;
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.108, 0.095, 0.21), bootMat);
      boot.position.set(0, -0.79, 0.04);
      lp.add(lm, boot);
    });
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.195, 0.36, 6, 10), suitMat);
    torso.name = 'torso';
    torso.scale.set(bodyScaleX, 1, 0.68 * bodyScaleZ);
    torso.position.set(0, 1.15, 0);
    torso.userData.basePosY = torso.position.y;
    const neckMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.068, 0.14, 10),
      options.helmetOff ? skinForearmMat : suitMat
    );
    neckMesh.position.set(0, 1.46, 0);
    const armL = new THREE.Group();
    armL.name = 'armL';
    armL.position.set(-0.24 * bodyScaleX, 1.36, 0);
    const armR = new THREE.Group();
    armR.name = 'armR';
    armR.position.set(0.24 * bodyScaleX, 1.36, 0);
    [armL, armR].forEach((ap) => {
      const sh = new THREE.Mesh(new THREE.SphereGeometry(0.064, 8, 8), suitMat);
      const am = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.42, 6, 8), suitMat);
      am.position.y = -0.24;
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.046, 8, 6), options.helmetOff ? skinForearmMat : suitMat);
      hand.position.y = -0.49;
      ap.add(sh, am, hand);
    });
    const headGroup = new THREE.Group();
    headGroup.name = 'headGroup';
    headGroup.position.set(0, 1.56, 0);
    const hm = new THREE.Mesh(
      new THREE.SphereGeometry(0.116, 12, 10),
      options.helmetOff ? skinForearmMat : suitMat
    );
    hm.scale.set(0.94, 1.06, 1.0);
    hm.position.y = 0.03;
    headGroup.add(hm);
    if (options.helmetOff) {
      const hair = new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
        new THREE.MeshStandardMaterial({ color: options.hairColor || '#292524', roughness: 0.78 })
      );
      hair.position.set(0, 0.044, -0.01);
      headGroup.add(hair);
    } else {
      const visor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.118, 0.062, 10, 1, false, -1.0, 2.0),
        new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.14, metalness: 0.7 })
      );
      visor.position.set(0, 0.03, 0.016);
      headGroup.add(visor);
    }
    root.add(beltMesh, legL, legR, torso, neckMesh, armL, armR, headGroup);
    root.scale.setScalar(heightScale);
    root.userData = {
      ...root.userData,
      headGroup,
      armL,
      armR,
      legL,
      legR,
      torso,
      characterRole: resolvedRole,
      animState: options.animState ?? 'idle',
      animPhaseOffset: options.phaseOffset ?? 0,
      isBackgroundStatic: Boolean(options.isBackgroundStatic),
    };
    return { root, legL, legR, armL, armR, headGroup };
  }
}

/**
 * Full-body 3D Driver Showcase Rig for the My Career 3D Creator & Paddock Studio.
 * Preserves named hierarchy (headGroup, armL, armR, legL, legR, torso) and supports
 * close-up inspection with Helmet On/Off, organic sculpted face, hair, and detailed racing gear.
 */
export function buildDriverShowcase3D(
  driver: CustomDriverProfile,
  helmetOn: boolean,
  poseMode: 'standing' | 'f1_seated' = 'standing',
  teamLivery?: TeamLiveryDef
): THREE.Group {
  const root = new THREE.Group();
  const suitTex = createCustomSuitTexture(driver, teamLivery);
  const suitMat = new THREE.MeshStandardMaterial({
    map: suitTex,
    normalMap: sharedSuitFabricDetails.normalMap,
    normalScale: new THREE.Vector2(0.36, 0.36),
    roughnessMap: sharedSuitFabricDetails.roughnessMap,
    roughness: 0.54,
    metalness: 0.06,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: driver.suit.secondaryColor,
    normalMap: sharedSuitFabricDetails.normalMap,
    normalScale: new THREE.Vector2(0.24, 0.24),
    roughness: 0.4,
  });
  const bootMat = new THREE.MeshStandardMaterial({ color: driver.suit.bootColor, roughness: 0.54 });
  const soleMat = new THREE.MeshStandardMaterial({ color: '#090d16', roughness: 0.86 });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: driver.suit.gloveColor,
    normalMap: sharedSuitFabricDetails.normalMap,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughness: 0.52,
  });
  const buckleMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.86, roughness: 0.22 });

  const bodyScaleX = driver.bodyType === 'muscular' ? 1.18 : driver.bodyType === 'lean' ? 0.91 : 1.04;
  const bodyScaleZ = driver.bodyType === 'muscular' ? 1.12 : driver.bodyType === 'lean' ? 0.94 : 1.02;
  const heightScale = THREE.MathUtils.clamp(driver.heightCm / 176, 0.91, 1.1);

  try {
    const pack = getSculptedCharacterGeoPack();
    const highObjs: THREE.Object3D[] = [];
    const medObjs: THREE.Object3D[] = [];
    const lowObjs: THREE.Object3D[] = [];

    const upperBody = new THREE.Group();
    upperBody.name = 'upperBody';
    upperBody.position.set(0, 0.88, 0);

    // Articulated Legs (24-seg High, 12-seg Med, 6-seg Low)
    const buildShowcaseLeg = (lx: number, name: string) => {
      const legGroup = new THREE.Group();
      legGroup.name = name;
      legGroup.position.set(lx, 0.85, 0);

      const thighH = new THREE.Mesh(pack.thighHigh, suitMat);
      thighH.position.y = -0.20;
      thighH.scale.set(bodyScaleX * 0.96, 1, bodyScaleZ * 0.96);
      thighH.castShadow = true;
      const thighM = new THREE.Mesh(pack.thighMed, suitMat);
      thighM.position.y = -0.20;
      thighM.scale.set(bodyScaleX * 0.96, 1, bodyScaleZ * 0.96);
      thighM.castShadow = true;
      const thighL = new THREE.Mesh(pack.thighLow, suitMat);
      thighL.position.y = -0.20;
      thighL.scale.set(bodyScaleX * 0.96, 1, bodyScaleZ * 0.96);

      const kneeGroup = new THREE.Group();
      kneeGroup.position.set(0, -0.37, 0);
      const kneeJointH = new THREE.Mesh(pack.jointCapHigh, suitMat);
      kneeJointH.scale.set(0.068 * bodyScaleX, 0.065, 0.068 * bodyScaleZ);
      const kneeJointM = new THREE.Mesh(pack.jointCapMed, suitMat);
      kneeJointM.scale.copy(kneeJointH.scale);
      const kneePad = new THREE.Mesh(
        new THREE.CylinderGeometry(
          0.058 * bodyScaleX,
          0.060 * bodyScaleX,
          0.064,
          16,
          1,
          true,
          -Math.PI * 0.36,
          Math.PI * 0.72
        ),
        accentMat
      );
      kneePad.position.set(0, 0, 0.013 * bodyScaleZ);

      const calfH = new THREE.Mesh(pack.calfHigh, suitMat);
      calfH.position.set(0, -0.18, -0.01);
      calfH.scale.set(bodyScaleX * 0.94, 1, bodyScaleZ * 0.94);
      calfH.castShadow = true;
      const calfM = new THREE.Mesh(pack.calfMed, suitMat);
      calfM.position.set(0, -0.18, -0.01);
      calfM.scale.set(bodyScaleX * 0.94, 1, bodyScaleZ * 0.94);
      calfM.castShadow = true;
      const calfL = new THREE.Mesh(pack.calfLow, suitMat);
      calfL.position.set(0, -0.18, -0.01);
      calfL.scale.set(bodyScaleX * 0.94, 1, bodyScaleZ * 0.94);

      const bootUpperH = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.12, 8, 24), bootMat);
      bootUpperH.rotation.x = Math.PI / 2;
      bootUpperH.position.set(0, -0.40, 0.05);
      const bootUpperM = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.12, 4, 10), bootMat);
      bootUpperM.rotation.x = Math.PI / 2;
      bootUpperM.position.set(0, -0.40, 0.05);
      const bootUpperL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.23), bootMat);
      bootUpperL.position.set(0, -0.42, 0.05);

      const bootToeCap = new THREE.Mesh(new THREE.SphereGeometry(0.064, 24, 12), accentMat);
      bootToeCap.scale.set(0.95, 0.72, 1.12);
      bootToeCap.position.set(0, -0.415, 0.115);
      const bootSole = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.235), soleMat);
      bootSole.position.set(0, -0.458, 0.05);
      const ankleStrapH = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.07, 0.044, 24), accentMat);
      ankleStrapH.position.set(0, -0.34, 0.0);

      highObjs.push(thighH, kneeJointH, kneePad, calfH, bootUpperH, bootToeCap, bootSole, ankleStrapH);
      medObjs.push(thighM, kneeJointM, calfM, bootUpperM);
      lowObjs.push(thighL, calfL, bootUpperL);

      kneeGroup.add(
        kneeJointH,
        kneeJointM,
        kneePad,
        calfH,
        calfM,
        calfL,
        bootUpperH,
        bootUpperM,
        bootUpperL,
        bootToeCap,
        bootSole,
        ankleStrapH
      );
      legGroup.add(thighH, thighM, thighL, kneeGroup);
      legGroup.rotation.y = lx < 0 ? 0.05 : -0.05;
      if (poseMode === 'f1_seated') {
        legGroup.rotation.x = -1.80;
        kneeGroup.rotation.x = 0.26;
      }
      root.add(legGroup);
      return legGroup;
    };
    const legL = buildShowcaseLeg(-0.115, 'legL');
    const legR = buildShowcaseLeg(0.115, 'legR');

    const pelvisH = new THREE.Mesh(
      new THREE.CylinderGeometry(0.188 * bodyScaleX, 0.174 * bodyScaleX, 0.16, 24),
      suitMat
    );
    pelvisH.scale.z = 0.70 * bodyScaleZ;
    pelvisH.position.set(0, 0.88, 0);
    const pelvisM = new THREE.Mesh(
      new THREE.CylinderGeometry(0.188 * bodyScaleX, 0.174 * bodyScaleX, 0.16, 12),
      suitMat
    );
    pelvisM.scale.z = 0.70 * bodyScaleZ;
    pelvisM.position.set(0, 0.88, 0);
    const pelvisL = new THREE.Mesh(
      new THREE.CylinderGeometry(0.186 * bodyScaleX, 0.172 * bodyScaleX, 0.16, 8),
      suitMat
    );
    pelvisL.scale.z = 0.70 * bodyScaleZ;
    pelvisL.position.set(0, 0.88, 0);
    highObjs.push(pelvisH);
    medObjs.push(pelvisM);
    lowObjs.push(pelvisL);

    const torso = new THREE.Group();
    torso.name = 'torso';
    torso.position.set(0, 0.26, 0);

    const torsoH = new THREE.Mesh(pack.torsoStandHigh, suitMat);
    torsoH.scale.set(bodyScaleX, 1.0, bodyScaleZ);
    torsoH.castShadow = true;
    const torsoM = new THREE.Mesh(pack.torsoStandMed, suitMat);
    torsoM.scale.set(bodyScaleX, 1.0, bodyScaleZ);
    torsoM.castShadow = true;
    const torsoL = new THREE.Mesh(pack.torsoStandLow, suitMat);
    torsoL.scale.set(bodyScaleX, 1.0, bodyScaleZ);

    const frontZipper = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.42, 0.014), buckleMat);
    frontZipper.position.set(0, 0.02, 0.142 * bodyScaleZ);
    torso.add(torsoH, torsoM, torsoL, frontZipper);
    highObjs.push(torsoH, frontZipper);
    medObjs.push(torsoM);
    lowObjs.push(torsoL);

    [-1, 1].forEach((side) => {
      const epaulet = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.024, 0.08), accentMat);
      epaulet.position.set(side * 0.195 * bodyScaleX, 0.23, 0);
      epaulet.rotation.z = side * -0.18;
      torso.add(epaulet);
      highObjs.push(epaulet);
    });

    const beltH = new THREE.Mesh(
      new THREE.CylinderGeometry(0.182 * bodyScaleX, 0.182 * bodyScaleX, 0.056, 24),
      accentMat
    );
    beltH.scale.z = 0.70 * bodyScaleZ;
    beltH.position.set(0, 0.06, 0);
    const beltBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.066, 0.036), buckleMat);
    beltBuckle.position.set(0, 0.06, 0.136 * bodyScaleZ);

    const collarH = new THREE.Mesh(new THREE.CylinderGeometry(0.106, 0.148, 0.064, 24), accentMat);
    collarH.position.set(0, 0.51, 0);
    const collarM = new THREE.Mesh(new THREE.CylinderGeometry(0.106, 0.148, 0.064, 12), accentMat);
    collarM.position.set(0, 0.51, 0);
    const collarStrap = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.046, 0.036), accentMat);
    collarStrap.position.set(0, 0.51, 0.115);
    const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.004, 8, 16), buckleMat);
    collarRing.position.set(0.044, 0.51, 0.128);
    highObjs.push(beltH, beltBuckle, collarH, collarStrap, collarRing);
    medObjs.push(collarM);
    upperBody.add(torso, beltH, beltBuckle, collarH, collarM, collarStrap, collarRing);

    const buildShowcaseArm = (side: -1 | 1, name: string) => {
      const arm = new THREE.Group();
      arm.name = name;
      arm.position.set(side * (0.262 * bodyScaleX), 0.46, 0.01);
      arm.rotation.z = side * -0.07;

      const deltoidH = new THREE.Mesh(pack.jointCapHigh, suitMat);
      deltoidH.scale.setScalar(0.072);
      const deltoidM = new THREE.Mesh(pack.jointCapMed, suitMat);
      deltoidM.scale.setScalar(0.072);

      const upperH = new THREE.Mesh(pack.upperArmHigh, suitMat);
      upperH.position.y = -0.14;
      upperH.castShadow = true;
      const upperM = new THREE.Mesh(pack.upperArmMed, suitMat);
      upperM.position.y = -0.14;
      upperM.castShadow = true;
      const upperL = new THREE.Mesh(pack.upperArmLow, suitMat);
      upperL.position.y = -0.14;

      const forearmPivot = new THREE.Group();
      forearmPivot.position.set(0, -0.26, 0);
      const elbowCapH = new THREE.Mesh(pack.jointCapHigh, suitMat);
      elbowCapH.scale.set(0.052, 0.046, 0.052);
      const elbowCapM = new THREE.Mesh(pack.jointCapMed, suitMat);
      elbowCapM.scale.copy(elbowCapH.scale);
      const elbowPad = new THREE.Mesh(new THREE.SphereGeometry(0.050, 24, 14), accentMat);
      elbowPad.scale.set(0.9, 0.75, 0.95);
      elbowPad.position.set(0, 0, -0.012);

      const forearmH = new THREE.Mesh(pack.forearmHigh, suitMat);
      forearmH.position.set(0, -0.115, 0.016);
      forearmH.castShadow = true;
      const forearmM = new THREE.Mesh(pack.forearmMed, suitMat);
      forearmM.position.set(0, -0.115, 0.016);
      forearmM.castShadow = true;
      const forearmL = new THREE.Mesh(pack.forearmLow, suitMat);
      forearmL.position.set(0, -0.115, 0.016);

      const cuffH = new THREE.Mesh(new THREE.CylinderGeometry(0.050, 0.048, 0.05, 24), accentMat);
      cuffH.position.set(0, -0.22, 0.028);

      const handParts = buildSculptedHandLodParts({
        side,
        material: gloveMat,
        fingerCurlX: poseMode === 'f1_seated' ? 0.92 : 0.34,
        pointDown: true,
      });
      handParts.group.position.set(0, -0.275, 0.034);

      forearmPivot.add(
        elbowCapH,
        elbowCapM,
        elbowPad,
        forearmH,
        forearmM,
        forearmL,
        cuffH,
        handParts.group
      );

      if (poseMode === 'f1_seated') {
        arm.rotation.set(-0.32, side * -0.22, side * -0.32);
        forearmPivot.rotation.set(-0.54, 0, 0);
      } else {
        forearmPivot.rotation.set(-0.22, 0, side * -0.05);
      }

      arm.userData.elbowPivot = forearmPivot;
      arm.userData.gloveObj = handParts.group;
      arm.userData.gloveCenterLocal = handParts.group.position.clone();
      forearmPivot.userData.baseRotY = 0;
      forearmPivot.userData.baseRotZ = 0;

      highObjs.push(deltoidH, upperH, elbowCapH, elbowPad, forearmH, cuffH, ...handParts.highObjs);
      medObjs.push(deltoidM, upperM, elbowCapM, forearmM, ...handParts.medObjs);
      lowObjs.push(upperL, forearmL, ...handParts.lowObjs);

      arm.add(deltoidH, deltoidM, upperH, upperM, upperL, forearmPivot);
      upperBody.add(arm);
      return arm;
    };
    const armL = buildShowcaseArm(-1, 'armL');
    const armR = buildShowcaseArm(1, 'armR');

    const headGroup = new THREE.Group();
    headGroup.name = 'headGroup';
    headGroup.position.set(0, 0.69, 0);

    let onLodTierChange: ((tier: 'high' | 'medium' | 'low') => void) | undefined;

    if (helmetOn) {
      const innerFace = buildRealisticHumanHead({
        skinTone: driver.skinTone,
        hairStyle: driver.hairStyle,
        hairColor: driver.hairColor,
        eyeColor: driver.eyeColor,
        faceShape: driver.faceShape,
        balaclavaNeck: true,
      });
      headGroup.add(innerFace);
      const ht = innerFace.userData.headLodTiers as
        | { high?: THREE.Object3D; medium?: THREE.Object3D; low?: THREE.Object3D }
        | undefined;
      if (ht?.high) highObjs.push(ht.high);
      if (ht?.medium) medObjs.push(ht.medium);
      if (ht?.low) lowObjs.push(ht.low);

      const hMat = new THREE.MeshStandardMaterial({
        map: createCustomHelmetTexture(driver),
        roughness: 0.22,
        metalness: 0.18,
        envMapIntensity: 0.72,
      });
      const visorStyle = getVisorMaterialColor(driver.helmet.visorTint);
      const helmetBaseOpts = {
        shellMaterial: hMat,
        chinColor: driver.helmet.baseColor,
        visorColor: visorStyle.color,
        visorOpacity: Math.min(0.78, visorStyle.opacity),
        visorBrowColor: driver.helmet.accentColor1 || '#f8fafc',
        scale: 0.84,
        includeInteriorPads: true,
      };
      const helmetH = buildDetailedHelmetAssembly({ ...helmetBaseOpts, lodTier: 'high' });
      const helmetM = buildDetailedHelmetAssembly({ ...helmetBaseOpts, lodTier: 'medium' });
      const helmetL = buildDetailedHelmetAssembly({ ...helmetBaseOpts, lodTier: 'low' });
      [helmetH, helmetM, helmetL].forEach((hm) => {
        hm.helmetGroup.position.set(0, 0.030, 0.002);
        headGroup.add(hm.helmetGroup);
      });
      highObjs.push(helmetH.helmetGroup);
      medObjs.push(helmetM.helmetGroup);
      lowObjs.push(helmetL.helmetGroup);
      onLodTierChange = () => {
        helmetM.visorPivot.rotation.copy(helmetH.visorPivot.rotation);
        helmetL.visorPivot.rotation.copy(helmetH.visorPivot.rotation);
      };
      headGroup.userData = {
        ...headGroup.userData,
        ...innerFace.userData,
        visorPivot: helmetH.visorPivot,
      };
    } else {
      const face = buildRealisticHumanHead({
        skinTone: driver.skinTone,
        hairStyle: driver.hairStyle,
        hairColor: driver.hairColor,
        eyeColor: driver.eyeColor,
        faceShape: driver.faceShape,
      });
      const ht = face.userData.headLodTiers as
        | { high?: THREE.Object3D; medium?: THREE.Object3D; low?: THREE.Object3D }
        | undefined;
      if (ht?.high) highObjs.push(ht.high);
      if (ht?.medium) medObjs.push(ht.medium);
      if (ht?.low) lowObjs.push(ht.low);
      headGroup.add(face);
      headGroup.userData = {
        ...headGroup.userData,
        ...face.userData,
      };
    }

    upperBody.add(headGroup);
    if (poseMode === 'f1_seated') {
      upperBody.rotation.x = -0.45;
      headGroup.rotation.x = 0.36;
    }

    root.add(pelvisH, pelvisM, pelvisL, upperBody);
    root.userData = { ...root.userData, headGroup, armL, armR, legL, legR, torso, poseMode };
    root.scale.setScalar(heightScale);

    if (poseMode === 'f1_seated') {
      // Measure Box3 on full high pose before LOD registration hides inactive tiers
      highObjs.forEach((o) => (o.visible = true));
      medObjs.forEach((o) => (o.visible = false));
      lowObjs.forEach((o) => (o.visible = false));
      root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(root, true);
      if (Number.isFinite(box.min.y)) {
        const localShiftY = box.min.y / (heightScale || 1);
        pelvisH.position.y -= localShiftY;
        pelvisM.position.y -= localShiftY;
        pelvisL.position.y -= localShiftY;
        upperBody.position.y -= localShiftY;
        legL.position.y -= localShiftY;
        legR.position.y -= localShiftY;
      }
    }

    registerCharacterLod({
      root,
      tiers: { high: highObjs, medium: medObjs, low: lowObjs },
      triCounts: {
        high: countObjectsTriangles(highObjs),
        medium: countObjectsTriangles(medObjs),
        low: countObjectsTriangles(lowObjs),
      },
      isHero: true,
      minTier: 'high',
      onTierChange: onLodTierChange,
    });
    return root;
  } catch {
    // Connected anatomical showcase fallback if sculpted build fails
    root.clear();
    const beltMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.165, 0.15, 10), suitMat);
    beltMesh.scale.z = 0.72;
    beltMesh.position.set(0, 0.86, 0);
    const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.64, 6, 10), suitMat);
    legL.name = 'legL';
    legL.position.set(-0.105, 0.45, 0);
    const legR = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.64, 6, 10), suitMat);
    legR.name = 'legR';
    legR.position.set(0.105, 0.45, 0);
    const bootMatFallback = new THREE.MeshStandardMaterial({ color: driver.suit.bootColor || '#0f172a', roughness: 0.72 });
    const bootL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.095, 0.21), bootMatFallback);
    bootL.position.set(-0.105, 0.05, 0.04);
    const bootR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.095, 0.21), bootMatFallback);
    bootR.position.set(0.105, 0.05, 0.04);
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.20, 0.38, 6, 10), suitMat);
    torso.name = 'torso';
    torso.scale.set(1.06, 1, 0.68);
    torso.position.set(0, 1.15, 0);
    const skinMatFallback = new THREE.MeshStandardMaterial({ color: driver.skinTone || '#dfa378', roughness: 0.6 });
    const neckMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.068, 0.14, 10),
      helmetOn ? suitMat : skinMatFallback
    );
    neckMesh.position.set(0, 1.46, 0);
    const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.44, 6, 8), suitMat);
    armL.name = 'armL';
    armL.position.set(-0.245, 1.14, 0);
    const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.44, 6, 8), suitMat);
    armR.name = 'armR';
    armR.position.set(0.245, 1.14, 0);
    const headGroup = new THREE.Group();
    headGroup.name = 'headGroup';
    headGroup.position.set(0, 1.56, 0);
    const headSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.125, 12, 10),
      helmetOn
        ? new THREE.MeshStandardMaterial({ color: driver.helmet.baseColor || '#facc15', roughness: 0.28 })
        : skinMatFallback
    );
    headSphere.position.y = 0.03;
    headGroup.add(headSphere);
    if (helmetOn) {
      const visor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.128, 0.126, 0.066, 12, 1, false, -1.05, 2.1),
        new THREE.MeshStandardMaterial({ color: '#0b1220', roughness: 0.14, metalness: 0.68 })
      );
      visor.position.set(0, 0.03, 0.018);
      headGroup.add(visor);
    } else {
      const hair = new THREE.Mesh(
        new THREE.SphereGeometry(0.13, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
        new THREE.MeshStandardMaterial({ color: driver.hairColor || '#292524', roughness: 0.78 })
      );
      hair.position.set(0, 0.045, -0.01);
      headGroup.add(hair);
    }
    root.add(beltMesh, legL, legR, bootL, bootR, torso, neckMesh, armL, armR, headGroup);
    root.userData = { ...root.userData, headGroup, armL, armR, legL, legR, torso, poseMode };
    root.scale.setScalar(heightScale);
    return root;
  }
}

/**
 * Builds an authentic Formula 1 cockpit cutaway pod (carbon monocoque tub, reclined seat,
 * HANS headrest, titanium halo, nose cowl & butterfly steering wheel) for the Career Creator
 * when previewing the driver inside a Formula 1 car.
 */
export function buildCreatorF1CockpitPod(driver: CustomDriverProfile): THREE.Group {
  const pod = new THREE.Group();
  pod.name = 'creator_f1_cockpit_pod';

  const carbonMat = new THREE.MeshStandardMaterial({
    map: sharedCarbonDetails.map,
    normalMap: sharedCarbonDetails.normalMap,
    roughnessMap: sharedCarbonDetails.roughnessMap,
    roughness: 0.42,
    metalness: 0.22,
  });
  const bodyMat = new THREE.MeshStandardMaterial({
    color: driver.suit.primaryColor || '#dc2626',
    roughness: 0.24,
    metalness: 0.18,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: driver.suit.secondaryColor || '#f8fafc',
    roughness: 0.35,
  });
  const padMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.85 });

  // Undertray floor
  const floor = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.05, 1.95), carbonMat);
  floor.position.set(0, 0.04, 0.22);
  floor.receiveShadow = true;
  pod.add(floor);

  // Sculpted Monocoque Tub Walls + Open Cockpit Recess + Nose Cowl
  const tub = new THREE.Mesh(
    createLoftedBodyGeo(
      [
        { z: -0.62, yBottom: 0.06, yTop: 0.66, halfWidthBottom: 0.26, halfWidthMid: 0.3, halfWidthTop: 0.2 },
        { z: -0.28, yBottom: 0.06, yTop: 0.59, halfWidthBottom: 0.30, halfWidthMid: 0.33, halfWidthTop: 0.26 },
        { z: -0.22, yBottom: 0.06, yTop: 0.56, halfWidthBottom: 0.31, halfWidthMid: 0.34, halfWidthTop: 0.30, cockpitHalfWidth: 0.23, cockpitFloorY: 0.08 },
        { z: 0.12, yBottom: 0.06, yTop: 0.54, halfWidthBottom: 0.30, halfWidthMid: 0.33, halfWidthTop: 0.30, cockpitHalfWidth: 0.23, cockpitFloorY: 0.08 },
        { z: 0.44, yBottom: 0.07, yTop: 0.52, halfWidthBottom: 0.28, halfWidthMid: 0.31, halfWidthTop: 0.28, cockpitHalfWidth: 0.21, cockpitFloorY: 0.10 },
        { z: 0.50, yBottom: 0.07, yTop: 0.51, halfWidthBottom: 0.27, halfWidthMid: 0.30, halfWidthTop: 0.24 },
        { z: 1.18, yBottom: 0.09, yTop: 0.38, halfWidthBottom: 0.18, halfWidthMid: 0.21, halfWidthTop: 0.16 },
      ],
      14
    ),
    bodyMat
  );
  tub.castShadow = true;
  tub.receiveShadow = true;
  pod.add(tub);

  // Interior carbon tub side rails & seat cushion
  [-0.245, 0.245].forEach((sx) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 0.66), carbonMat);
    rail.position.set(sx, 0.31, 0.11);
    pod.add(rail);
  });
  const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.06, 0.46), padMat);
  seatBase.position.set(0, 0.11, 0.05);
  seatBase.rotation.x = -0.14;
  const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.46, 0.06), padMat);
  seatBack.position.set(0, 0.34, -0.22);
  seatBack.rotation.x = -0.45;
  pod.add(seatBase, seatBack);

  // U-Shaped HANS Headrest + Roll Hoop Airbox
  const headrest = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.24, 0.15, 16, 1, false, Math.PI * 0.55, Math.PI * 0.9),
    padMat
  );
  headrest.position.set(0, 0.61, -0.17);
  const airbox = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.34, 14), bodyMat);
  airbox.rotation.x = Math.PI / 2;
  airbox.position.set(0, 0.81, -0.42);
  const airboxTrim = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, 0.36), accentMat);
  airboxTrim.position.set(0, 0.55, 0.68);
  pod.add(headrest, airbox, airboxTrim);

  // Titanium/Carbon F1 Halo over cockpit
  const haloL = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.26, 0.57, -0.18),
    new THREE.Vector3(-0.29, 0.74, 0.02),
    new THREE.Vector3(-0.26, 0.78, 0.26),
    new THREE.Vector3(-0.13, 0.77, 0.44),
    new THREE.Vector3(0, 0.76, 0.52),
  ]);
  const haloR = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.26, 0.57, -0.18),
    new THREE.Vector3(0.29, 0.74, 0.02),
    new THREE.Vector3(0.26, 0.78, 0.26),
    new THREE.Vector3(0.13, 0.77, 0.44),
    new THREE.Vector3(0, 0.76, 0.52),
  ]);
  const haloPylon = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.76, 0.52),
    new THREE.Vector3(0, 0.63, 0.64),
    new THREE.Vector3(0, 0.48, 0.72),
  ]);
  pod.add(
    new THREE.Mesh(new THREE.TubeGeometry(haloL, 20, 0.022, 10, false), carbonMat),
    new THREE.Mesh(new THREE.TubeGeometry(haloR, 20, 0.022, 10, false), carbonMat),
    new THREE.Mesh(new THREE.TubeGeometry(haloPylon, 10, 0.016, 8, false), carbonMat)
  );

  // F1 Butterfly Steering Wheel with Telemetry LCD
  const wheel = new THREE.Group();
  wheel.name = 'creator_cockpit_wheel';
  wheel.position.set(0, 0.60, 0.21);
  wheel.rotation.x = -0.32;
  const faceplate = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.022), carbonMat);
  const gripL = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.08, 4, 8), padMat);
  gripL.position.set(-0.102, 0, 0.004);
  gripL.rotation.z = 0.12;
  const gripR = gripL.clone();
  gripR.position.set(0.102, 0, 0.004);
  gripR.rotation.z = -0.12;
  const lcd = new THREE.Mesh(
    new THREE.BoxGeometry(0.118, 0.066, 0.016),
    new THREE.MeshStandardMaterial({ map: sharedSteerDisplayTex, roughness: 0.22 })
  );
  lcd.position.z = -0.014;
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.34, 10), carbonMat);
  col.rotation.x = Math.PI / 2 - 0.3;
  col.position.set(0, -0.055, 0.17);
  wheel.userData.gripLocalL = new THREE.Vector3(-0.102, 0, 0.004);
  wheel.userData.gripLocalR = new THREE.Vector3(0.102, 0, 0.004);
  wheel.add(faceplate, gripL, gripR, lcd, col);
  pod.add(wheel);

  return pod;
}

/**
 * Builds an animated Pit Crew Team Group placed in the Pit Box on track
 * with distinct mechanic workwear (cargo pants, rolled-sleeve work polos, utility vests,
 * tool belts, headsets/caps/goggles) — never racing suits or racing helmets.
 */
export interface PitWheelPhysicsState {
  detached: boolean;
  settled: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  angVelX: number;
  wobblePhase: number;
}

export interface PitCrewRig {
  group: THREE.Group;
  mechanics: THREE.Group[];
  fuelBoom: THREE.Group;
  frontJack: THREE.Group;
  rearJack: THREE.Group;
  spareTires: THREE.Mesh[];
  spareTireRings: THREE.Mesh[];
  removedTires: THREE.Mesh[];
  removedTireRings: THREE.Mesh[];
  lollipopPivot: THREE.Group;
  lollipopDiscMat: THREE.MeshStandardMaterial;
  lollipopStopTex: THREE.CanvasTexture;
  lollipopGoTex: THREE.CanvasTexture;
  pitReleaseLightPod: THREE.Group;
  pitReleaseStopLampMat: THREE.MeshStandardMaterial;
  pitReleaseGoLampMat: THREE.MeshStandardMaterial;
  gunTipMats: THREE.MeshStandardMaterial[];
  crewBaseTransforms: {
    x: number;
    z: number;
    rotY: number;
    prop: string;
    cornerIdx: number;
    animPriority: number;
  }[];
  wheelPhysics: PitWheelPhysicsState[];
  lastServicingProgress: number;
  lastPhase: string;
}

interface ProceduralPitArticulatedPivots {
  pelvis: THREE.Group;
  torso: THREE.Group;
  headGroup: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  forearmL: THREE.Group;
  forearmR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  kneeL: THREE.Group;
  kneeR: THREE.Group;
  ankleL: THREE.Group;
  ankleR: THREE.Group;
  hipX: number;
}

interface PitMechanicPose {
  crouch: number; // 0 = upright, 1 = deep pit crouch (feet stay at y=0)
  stagger: number; // -1..+1 athletic split-stance lunge (+1 = left foot forward, -1 = right foot forward)
  walkWeight: number; // 0..1 active stepping cycle when translating across pit box
  walkPhase: number; // continuous stride phase (radians)
  pelvisYaw: number;
  pelvisRoll: number;
  pelvisShiftX: number;
  torsoPitch: number; // +X leans forward toward car
  torsoYaw: number;
  torsoRoll: number;
  headPitch: number;
  headYaw: number;
  headRoll: number;
  armLX: number;
  armLY: number;
  armLZ: number;
  foreLX: number;
  foreLY: number;
  foreLZ: number;
  armRX: number;
  armRY: number;
  armRZ: number;
  foreRX: number;
  foreRY: number;
  foreRZ: number;
}

const _pitPoseScratch: PitMechanicPose = {
  crouch: 0,
  stagger: 0,
  walkWeight: 0,
  walkPhase: 0,
  pelvisYaw: 0,
  pelvisRoll: 0,
  pelvisShiftX: 0,
  torsoPitch: 0.04,
  torsoYaw: 0,
  torsoRoll: 0,
  headPitch: 0,
  headYaw: 0,
  headRoll: 0,
  armLX: -0.06,
  armLY: 0,
  armLZ: -0.14,
  foreLX: -0.2,
  foreLY: 0,
  foreLZ: 0,
  armRX: -0.06,
  armRY: 0,
  armRZ: 0.14,
  foreRX: -0.2,
  foreRY: 0,
  foreRZ: 0,
};

function createLollipopSignTexture(mode: 'stop' | 'go'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);
  ctx.fillStyle = mode === 'stop' ? '#dc2626' : '#16a34a';
  ctx.beginPath();
  ctx.arc(64, 64, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = mode === 'stop' ? '#fef2f2' : '#dcfce7';
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(mode === 'stop' ? 'STOP' : 'GO', 64, 66);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function setPitCrewTireCompoundVisual(
  rig: PitCrewRig,
  oldCompound: TireCompound,
  newCompound: TireCompound
) {
  const newHex = TYRE_COMPOUNDS[newCompound]?.color ?? '#facc15';
  const oldHex = TYRE_COMPOUNDS[oldCompound]?.color ?? '#facc15';

  rig.spareTireRings.forEach((ring) => {
    const mat = ring.material as THREE.MeshStandardMaterial;
    mat.color.set(newHex);
    mat.emissive.set(newHex);
    mat.emissiveIntensity = 0.24;
  });

  rig.removedTireRings.forEach((ring) => {
    const mat = ring.material as THREE.MeshStandardMaterial;
    mat.color.set(oldHex);
    mat.emissive.set(oldHex);
    mat.emissiveIntensity = 0.16;
  });
}

export function buildPitCrewRig(
  maxAnimatedCrew: number = 12,
  teamLivery?: TeamLiveryDef
): PitCrewRig {
  const group = new THREE.Group();
  group.userData.maxAnimatedCrew = maxAnimatedCrew;
  const mechanics: THREE.Group[] = [];
  const gunTipMats: THREE.MeshStandardMaterial[] = [];

  const activeLivery = teamLivery || TEAM_LIVERIES.apex_motorsport;
  const teamPrimary = activeLivery.colors.primary;
  const teamSecondary = activeLivery.colors.secondary;
  const teamAccent = activeLivery.colors.accent;

  const bootMat = new THREE.MeshStandardMaterial({ color: '#090d16', roughness: 0.68 });
  const headsetMat = new THREE.MeshStandardMaterial({
    color: '#020617',
    roughness: 0.38,
    metalness: 0.42,
  });
  const gogglesMat = new THREE.MeshStandardMaterial({
    color: '#e0f2fe',
    transparent: true,
    opacity: 0.56,
    roughness: 0.08,
    metalness: 0.15,
  });

  const crewVariants: {
    x: number;
    z: number;
    rotY: number;
    shirtColor: string;
    pantsColor: string;
    vestColor: string;
    stripeColor: string;
    bodyScaleX: number;
    bodyScaleZ: number;
    heightScale: number;
    skinTone: string;
    hairColor: string;
    hairStyle: CustomDriverProfile['hairStyle'];
    headgear: 'cap_headset' | 'beanie_headset' | 'goggles_headset';
    capColor: string;
    prop: 'gun' | 'jack_crew' | 'lollipop' | 'rear_jack' | 'tire_carrier';
    cornerIdx: number; // 0: FL, 1: FR, 2: RL, 3: RR, -1: central
    animPriority: number; // lower index stays animated on mobile / reduced profiles
  }[] = [
    // 0: Front-Left wheel gunner
    {
      x: -1.72,
      z: 1.55,
      rotY: Math.PI / 2,
      shirtColor: teamPrimary,
      pantsColor: '#0f172a',
      vestColor: teamSecondary,
      stripeColor: teamAccent,
      bodyScaleX: 1.04,
      bodyScaleZ: 1.0,
      heightScale: 1.0,
      skinTone: '#d99b72',
      hairColor: '#1c1410',
      hairStyle: 'buzz',
      headgear: 'cap_headset',
      capColor: teamPrimary,
      prop: 'gun',
      cornerIdx: 0,
      animPriority: 3,
    },
    // 1: Front-Right wheel gunner (broadcast camera foreground)
    {
      x: 1.72,
      z: 1.55,
      rotY: -Math.PI / 2,
      shirtColor: teamPrimary,
      pantsColor: '#111827',
      vestColor: teamSecondary,
      stripeColor: teamAccent,
      bodyScaleX: 1.08,
      bodyScaleZ: 1.04,
      heightScale: 1.02,
      skinTone: '#f1c4a3',
      hairColor: '#3a2618',
      hairStyle: 'short',
      headgear: 'goggles_headset',
      capColor: teamSecondary,
      prop: 'gun',
      cornerIdx: 1,
      animPriority: 1,
    },
    // 2: Rear-Left wheel gunner
    {
      x: -1.72,
      z: -1.35,
      rotY: Math.PI / 2,
      shirtColor: teamPrimary,
      pantsColor: '#1e293b',
      vestColor: teamSecondary,
      stripeColor: teamAccent,
      bodyScaleX: 0.96,
      bodyScaleZ: 0.96,
      heightScale: 0.98,
      skinTone: '#c6865c',
      hairColor: '#0f172a',
      hairStyle: 'curly',
      headgear: 'beanie_headset',
      capColor: teamPrimary,
      prop: 'gun',
      cornerIdx: 2,
      animPriority: 7,
    },
    // 3: Rear-Right wheel gunner
    {
      x: 1.72,
      z: -1.35,
      rotY: -Math.PI / 2,
      shirtColor: teamPrimary,
      pantsColor: '#0f172a',
      vestColor: teamSecondary,
      stripeColor: teamAccent,
      bodyScaleX: 1.05,
      bodyScaleZ: 1.02,
      heightScale: 1.01,
      skinTone: '#e6b894',
      hairColor: '#5e4328',
      hairStyle: 'swept',
      headgear: 'cap_headset',
      capColor: teamPrimary,
      prop: 'gun',
      cornerIdx: 3,
      animPriority: 5,
    },
    // 4: Front jack operator (kept at index 4 for stage references)
    {
      x: 0.14,
      z: 3.35,
      rotY: Math.PI,
      shirtColor: teamPrimary,
      pantsColor: '#1e293b',
      vestColor: '#f97316',
      stripeColor: teamAccent,
      bodyScaleX: 1.1,
      bodyScaleZ: 1.06,
      heightScale: 1.04,
      skinTone: '#dfa378',
      hairColor: '#292524',
      hairStyle: 'short',
      headgear: 'cap_headset',
      capColor: teamPrimary,
      prop: 'jack_crew',
      cornerIdx: -1,
      animPriority: 0,
    },
    // 5: Lollipop & pit-exit release signal controller
    {
      x: -1.52,
      z: 2.22,
      rotY: Math.PI * 0.68,
      shirtColor: teamPrimary,
      pantsColor: '#0f172a',
      vestColor: '#eab308',
      stripeColor: '#0f172a',
      bodyScaleX: 0.96,
      bodyScaleZ: 0.96,
      heightScale: 0.99,
      skinTone: '#8d5524',
      hairColor: '#0f172a',
      hairStyle: 'buzz',
      headgear: 'goggles_headset',
      capColor: '#0f172a',
      prop: 'lollipop',
      cornerIdx: -1,
      animPriority: 6,
    },
    // 6: Rear jack operator
    {
      x: -0.14,
      z: -3.15,
      rotY: 0,
      shirtColor: teamPrimary,
      pantsColor: '#1e293b',
      vestColor: teamSecondary,
      stripeColor: teamAccent,
      bodyScaleX: 1.06,
      bodyScaleZ: 1.04,
      heightScale: 1.02,
      skinTone: '#c6865c',
      hairColor: '#1c1410',
      hairStyle: 'short',
      headgear: 'cap_headset',
      capColor: teamPrimary,
      prop: 'rear_jack',
      cornerIdx: -1,
      animPriority: 4,
    },
    // 7: Front-Left tire carrier / mounter
    {
      x: -2.06,
      z: 2.12,
      rotY: Math.PI * 0.64,
      shirtColor: teamPrimary,
      pantsColor: '#0f172a',
      vestColor: teamSecondary,
      stripeColor: teamAccent,
      bodyScaleX: 1.02,
      bodyScaleZ: 1.0,
      heightScale: 1.0,
      skinTone: '#e6b894',
      hairColor: '#292524',
      hairStyle: 'short',
      headgear: 'goggles_headset',
      capColor: teamSecondary,
      prop: 'tire_carrier',
      cornerIdx: 0,
      animPriority: 9,
    },
    // 8: Front-Right tire carrier / mounter (broadcast camera foreground)
    {
      x: 2.06,
      z: 2.12,
      rotY: -Math.PI * 0.64,
      shirtColor: teamPrimary,
      pantsColor: '#111827',
      vestColor: teamSecondary,
      stripeColor: teamAccent,
      bodyScaleX: 1.04,
      bodyScaleZ: 1.02,
      heightScale: 1.01,
      skinTone: '#d99b72',
      hairColor: '#1c1410',
      hairStyle: 'buzz',
      headgear: 'cap_headset',
      capColor: teamPrimary,
      prop: 'tire_carrier',
      cornerIdx: 1,
      animPriority: 2,
    },
    // 9: Rear-Left tire carrier / mounter
    {
      x: -2.06,
      z: -0.78,
      rotY: Math.PI * 0.64,
      shirtColor: teamPrimary,
      pantsColor: '#1e293b',
      vestColor: teamSecondary,
      stripeColor: teamAccent,
      bodyScaleX: 1.0,
      bodyScaleZ: 0.98,
      heightScale: 0.99,
      skinTone: '#f1c4a3',
      hairColor: '#5e4328',
      hairStyle: 'swept',
      headgear: 'beanie_headset',
      capColor: teamPrimary,
      prop: 'tire_carrier',
      cornerIdx: 2,
      animPriority: 10,
    },
    // 10: Rear-Right tire carrier / mounter
    {
      x: 2.06,
      z: -0.78,
      rotY: -Math.PI * 0.64,
      shirtColor: teamPrimary,
      pantsColor: '#0f172a',
      vestColor: teamSecondary,
      stripeColor: teamAccent,
      bodyScaleX: 1.04,
      bodyScaleZ: 1.0,
      heightScale: 1.02,
      skinTone: '#c6865c',
      hairColor: '#0f172a',
      hairStyle: 'curly',
      headgear: 'goggles_headset',
      capColor: teamSecondary,
      prop: 'tire_carrier',
      cornerIdx: 3,
      animPriority: 8,
    },
  ];

  const crewBaseTransforms = crewVariants.map((v) => ({
    x: v.x,
    z: v.z,
    rotY: v.rotY,
    prop: v.prop,
    cornerIdx: v.cornerIdx,
    animPriority: v.animPriority,
  }));

  const makeWheelGunProp = () => {
    const gunGroup = new THREE.Group();
    const gunBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.088, 0.1, 0.27),
      new THREE.MeshStandardMaterial({
        color: teamPrimary,
        metalness: 0.45,
        roughness: 0.35,
      })
    );
    const gripHandle = new THREE.Mesh(
      new THREE.BoxGeometry(0.048, 0.11, 0.055),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.72 })
    );
    gripHandle.position.set(0, -0.08, -0.02);
    const nozzle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.036, 0.16, 10),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.78, roughness: 0.22 })
    );
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.z = 0.19;

    const tipMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#38bdf8',
      emissiveIntensity: 0.0,
      roughness: 0.25,
    });
    gunTipMats.push(tipMat);
    const ledRing = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.011, 6, 14), tipMat);
    ledRing.position.z = 0.14;

    gunGroup.add(gunBody, gripHandle, nozzle, ledRing);
    return gunGroup;
  };

  crewVariants.forEach((v, idx) => {
    const isStaticBg = v.animPriority >= maxAnimatedCrew;
    const crewGlbCheck = shouldUseGlbForCharacter({
      characterRole: 'mechanic',
      isHeroPilot: false,
      isBackgroundStatic: isStaticBg,
    });
    if (!crewGlbCheck.allowed) {
      logPilotFallback(
        `buildPitCrewRig(mechanic#${idx})`,
        crewGlbCheck.reason || 'desativado pelo perfil móvel'
      );
    } else if (!getCachedCharacterGlb('mechanic')) {
      logPilotFallback(
        `buildPitCrewRig(mechanic#${idx})`,
        getCharacterGlbLoadFailureReason('mechanic')
      );
    } else {
      const glbCrew = createCrewGlbPersonRig({
        characterRole: 'mechanic',
        role: 'mechanic_pit_vest',
        animState: 'idle',
        seed: 100 + idx,
        randomInitialYaw: false,
        isBackgroundStatic: isStaticBg,
        helmetOn: false,
        suitColor: v.shirtColor,
        secondaryColor: v.vestColor,
        pantsColor: v.pantsColor,
        skinTone: v.skinTone,
        hairStyle: v.hairStyle,
        hairColor: v.hairColor,
        bodyType: v.bodyScaleX > 1.07 ? 'muscular' : v.bodyScaleX < 0.97 ? 'lean' : 'athletic',
        heightCm: Math.round(175 * v.heightScale),
        hasCap: v.headgear === 'cap_headset' || v.headgear === 'beanie_headset',
        hasHeadset: true,
        hasGoggles: v.headgear === 'goggles_headset',
        teamLivery: activeLivery,
        textureDim: 512,
        headFactory: (d) =>
          buildRealisticHumanHead({
            skinTone: d.skinTone,
            hairStyle: d.hairStyle,
            hairColor: d.hairColor,
            balaclavaNeck: false,
            seed: 100 + idx,
          }),
      });
      if (glbCrew) {
        if (v.prop === 'gun') {
          const gun = makeWheelGunProp();
          const elbowHost =
            (glbCrew.armR.userData?.elbowPivot as THREE.Object3D | undefined) || glbCrew.armR;
          const gloveLocal = glbCrew.armR.userData?.gloveCenterLocal as THREE.Vector3 | undefined;
          if (gloveLocal) {
            gun.position.copy(gloveLocal);
            gun.position.y -= 0.04;
            gun.position.z += 0.06;
          } else {
            gun.position.set(0.02, -0.44, 0.06);
          }
          gun.rotation.x = Math.PI / 2;
          elbowHost.add(gun);
        }
        glbCrew.root.userData.headGroup = glbCrew.head;
        glbCrew.root.userData.head = glbCrew.head;
        glbCrew.root.userData.armL = glbCrew.armL;
        glbCrew.root.userData.armR = glbCrew.armR;
        glbCrew.root.userData.isBackgroundStatic = isStaticBg;
        glbCrew.root.userData.baseX = v.x;
        glbCrew.root.userData.baseZ = v.z;
        glbCrew.root.userData.baseRotY = v.rotY;
        glbCrew.root.userData.prop = v.prop;
        glbCrew.root.userData.cornerIdx = v.cornerIdx;
        glbCrew.root.userData.animPriority = v.animPriority;
        if (isStaticBg && v.prop === 'tire_carrier') {
          glbCrew.root.visible = false;
        }
        const idleParkX = isStaticBg && v.prop === 'gun' ? (v.x < 0 ? -2.25 : 2.25) : v.x;
        glbCrew.root.position.set(idleParkX, 0, v.z);
        glbCrew.root.rotation.y = v.rotY;
        group.add(glbCrew.root);
        mechanics.push(glbCrew.root);
        return;
      }
    }

    // Procedural articulated mechanic rig with sculpted 24-28 seg High / 12-14 seg Med / 6-8 seg Low LODs,
    // 5-finger hands, separate PBR materials, and graceful fallback preserving headGroup/armL/armR hierarchy.
    const m = new THREE.Group();
    const crewUniformTex = getCachedTeamCrewUniformTexture(
      activeLivery,
      v.shirtColor,
      v.vestColor,
      v.stripeColor
    );
    const shirtMat = new THREE.MeshStandardMaterial({
      color: v.shirtColor,
      normalMap: sharedSuitFabricDetails.normalMap,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughnessMap: sharedSuitFabricDetails.roughnessMap,
      roughness: 0.68,
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: v.skinTone,
      roughness: 0.58,
      normalMap: sharedSkinDetails.normalMap,
      normalScale: new THREE.Vector2(0.24, 0.24),
      roughnessMap: sharedSkinDetails.roughnessMap,
    });
    const stripeMat = new THREE.MeshStandardMaterial({
      color: v.stripeColor,
      roughness: 0.36,
    });
    const pantsMat = new THREE.MeshStandardMaterial({
      color: v.pantsColor,
      normalMap: sharedSuitFabricDetails.normalMap,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughnessMap: sharedSuitFabricDetails.roughnessMap,
      roughness: 0.76,
    });
    const vestMat = new THREE.MeshStandardMaterial({
      map: crewUniformTex,
      normalMap: sharedSuitFabricDetails.normalMap,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughness: 0.56,
    });
    const workGloveMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      normalMap: sharedSuitFabricDetails.normalMap,
      normalScale: new THREE.Vector2(0.3, 0.3),
      roughness: 0.65,
    });

    const hipX = 0.105 * v.bodyScaleX;

    try {
      const pack = getSculptedCharacterGeoPack();
      const highObjs: THREE.Object3D[] = [];
      const medObjs: THREE.Object3D[] = [];
      const lowObjs: THREE.Object3D[] = [];

      const pocketGeo = new THREE.BoxGeometry(0.034, 0.12, 0.1);
      const kneePadGeo = new THREE.BoxGeometry(0.095, 0.072, 0.042);
      const bootGeoH = new THREE.CapsuleGeometry(0.056, 0.11, 8, 24);
      bootGeoH.rotateX(Math.PI / 2);
      const bootGeoM = new THREE.CapsuleGeometry(0.056, 0.11, 4, 10);
      bootGeoM.rotateX(Math.PI / 2);
      const bootGeoL = new THREE.BoxGeometry(0.11, 0.09, 0.2);

      const buildArticulatedLeg = (sideSign: -1 | 1) => {
        const hipPivot = new THREE.Group();
        hipPivot.name = sideSign < 0 ? 'legL' : 'legR';
        hipPivot.position.set(sideSign * hipX, 0.78, 0);

        const thighH = new THREE.Mesh(pack.thighHigh, pantsMat);
        thighH.scale.set(v.bodyScaleX * 0.88, 1.0, v.bodyScaleZ * 0.88);
        thighH.position.set(0, -0.18, 0);
        thighH.castShadow = true;
        const thighM = new THREE.Mesh(pack.thighMed, pantsMat);
        thighM.scale.set(v.bodyScaleX * 0.88, 1.0, v.bodyScaleZ * 0.88);
        thighM.position.set(0, -0.18, 0);
        thighM.castShadow = true;
        const thighL = new THREE.Mesh(pack.thighLow, pantsMat);
        thighL.scale.set(v.bodyScaleX * 0.88, 1.0, v.bodyScaleZ * 0.88);
        thighL.position.set(0, -0.18, 0);

        const pocket = new THREE.Mesh(pocketGeo, bootMat);
        pocket.position.set(sideSign * 0.068, -0.2, 0);

        const kneePivot = new THREE.Group();
        kneePivot.name = sideSign < 0 ? 'kneeL' : 'kneeR';
        kneePivot.position.set(0, -0.36, 0);

        const kneeCapH = new THREE.Mesh(pack.jointCapHigh, pantsMat);
        kneeCapH.scale.set(0.064 * v.bodyScaleX, 0.06, 0.064 * v.bodyScaleZ);
        const kneeCapM = new THREE.Mesh(pack.jointCapMed, pantsMat);
        kneeCapM.scale.copy(kneeCapH.scale);
        const kneePad = new THREE.Mesh(kneePadGeo, bootMat);
        kneePad.position.set(0, -0.02, 0.064 * v.bodyScaleZ);

        const shinH = new THREE.Mesh(pack.calfHigh, pantsMat);
        shinH.scale.set(v.bodyScaleX * 0.9, 1.0, v.bodyScaleZ * 0.9);
        shinH.position.set(0, -0.18, 0);
        shinH.castShadow = true;
        const shinM = new THREE.Mesh(pack.calfMed, pantsMat);
        shinM.scale.set(v.bodyScaleX * 0.9, 1.0, v.bodyScaleZ * 0.9);
        shinM.position.set(0, -0.18, 0);
        shinM.castShadow = true;
        const shinL = new THREE.Mesh(pack.calfLow, pantsMat);
        shinL.scale.set(v.bodyScaleX * 0.9, 1.0, v.bodyScaleZ * 0.9);
        shinL.position.set(0, -0.18, 0);

        const anklePivot = new THREE.Group();
        anklePivot.name = sideSign < 0 ? 'ankleL' : 'ankleR';
        anklePivot.position.set(0, -0.36, 0);

        const bootH = new THREE.Mesh(bootGeoH, bootMat);
        bootH.position.set(0, -0.004, 0.044);
        bootH.castShadow = true;
        const bootM = new THREE.Mesh(bootGeoM, bootMat);
        bootM.position.set(0, -0.004, 0.044);
        const bootL = new THREE.Mesh(bootGeoL, bootMat);
        bootL.position.set(0, -0.004, 0.044);

        highObjs.push(thighH, pocket, kneeCapH, kneePad, shinH, bootH);
        medObjs.push(thighM, kneeCapM, shinM, bootM);
        lowObjs.push(thighL, shinL, bootL);

        anklePivot.add(bootH, bootM, bootL);
        kneePivot.add(kneeCapH, kneeCapM, kneePad, shinH, shinM, shinL, anklePivot);
        hipPivot.add(thighH, thighM, thighL, pocket, kneePivot);
        m.add(hipPivot);
        return { hipPivot, kneePivot, anklePivot };
      };

      const legChainL = buildArticulatedLeg(-1);
      const legChainR = buildArticulatedLeg(1);

      // Pelvis + Waist Pivot
      const pelvis = new THREE.Group();
      pelvis.name = 'pelvis';
      pelvis.position.set(0, 0.78, 0);

      const toolBeltH = new THREE.Mesh(
        new THREE.CylinderGeometry(0.184 * v.bodyScaleX, 0.184 * v.bodyScaleX, 0.065, 24),
        bootMat
      );
      toolBeltH.scale.z = 0.72 * v.bodyScaleZ;
      toolBeltH.position.y = 0.04;
      const radioClip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.075, 0.036), headsetMat);
      radioClip.position.set(0.13 * v.bodyScaleX, 0.045, 0.12 * v.bodyScaleZ);
      highObjs.push(toolBeltH, radioClip);
      pelvis.add(toolBeltH, radioClip);

      const torso = new THREE.Group();
      torso.name = 'torso';
      torso.position.set(0, 0.06, 0);

      const torsoH = new THREE.Mesh(pack.torsoStandHigh, shirtMat);
      torsoH.scale.set(v.bodyScaleX * 0.94, 1.0, v.bodyScaleZ * 0.94);
      torsoH.position.y = 0.25;
      torsoH.castShadow = true;
      const torsoM = new THREE.Mesh(pack.torsoStandMed, shirtMat);
      torsoM.scale.set(v.bodyScaleX * 0.94, 1.0, v.bodyScaleZ * 0.94);
      torsoM.position.y = 0.25;
      torsoM.castShadow = true;
      const torsoL = new THREE.Mesh(pack.torsoStandLow, shirtMat);
      torsoL.scale.set(v.bodyScaleX * 0.94, 1.0, v.bodyScaleZ * 0.94);
      torsoL.position.y = 0.25;

      const vestH = new THREE.Mesh(
        new THREE.CylinderGeometry(0.194 * v.bodyScaleX, 0.186 * v.bodyScaleX, 0.32, 24),
        vestMat
      );
      vestH.scale.z = 0.70 * v.bodyScaleZ;
      vestH.position.y = 0.24;
      vestH.castShadow = true;
      const vestM = new THREE.Mesh(
        new THREE.CylinderGeometry(0.194 * v.bodyScaleX, 0.186 * v.bodyScaleX, 0.32, 12),
        vestMat
      );
      vestM.scale.z = 0.70 * v.bodyScaleZ;
      vestM.position.y = 0.24;

      const hiVisStripeH = new THREE.Mesh(
        new THREE.CylinderGeometry(0.198 * v.bodyScaleX, 0.198 * v.bodyScaleX, 0.046, 24),
        stripeMat
      );
      hiVisStripeH.scale.z = 0.71 * v.bodyScaleZ;
      hiVisStripeH.position.y = 0.17;

      highObjs.push(torsoH, vestH, hiVisStripeH);
      medObjs.push(torsoM, vestM);
      lowObjs.push(torsoL);
      torso.add(torsoH, torsoM, torsoL, vestH, vestM, hiVisStripeH);

      // HeadGroup (name preserved) mounted atop torso waist pivot
      const headGroup = new THREE.Group();
      headGroup.name = 'headGroup';
      headGroup.position.set(0, 0.52, 0);

      const mechHead = buildRealisticHumanHead({
        skinTone: v.skinTone,
        hairStyle: v.hairStyle,
        hairColor: v.hairColor,
        balaclavaNeck: false,
        seed: 100 + idx,
      });
      mechHead.position.y = 0.17;
      const ht = mechHead.userData.headLodTiers as
        | { high?: THREE.Object3D; medium?: THREE.Object3D; low?: THREE.Object3D }
        | undefined;
      if (ht?.high) highObjs.push(ht.high);
      if (ht?.medium) medObjs.push(ht.medium);
      if (ht?.low) lowObjs.push(ht.low);

      const earL = new THREE.Mesh(
        new THREE.CylinderGeometry(0.029, 0.029, 0.024, 24),
        headsetMat
      );
      earL.rotation.z = Math.PI / 2;
      earL.position.set(-0.088, 0.036, -0.008);
      const earR = earL.clone();
      earR.position.set(0.088, 0.036, -0.008);
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(0.092, 0.007, 8, 24, Math.PI),
        headsetMat
      );
      band.position.set(0, 0.048, -0.004);
      const mic = new THREE.Mesh(new THREE.CapsuleGeometry(0.005, 0.062, 4, 12), headsetMat);
      mic.rotation.x = Math.PI / 2;
      mic.position.set(-0.062, 0.002, 0.072);
      mechHead.add(earL, earR, band, mic);
      highObjs.push(earL, earR, band, mic);

      if (v.headgear === 'cap_headset') {
        const capMat = new THREE.MeshStandardMaterial({ color: v.capColor, roughness: 0.62 });
        const capCrown = new THREE.Mesh(
          new THREE.SphereGeometry(0.089, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52),
          capMat
        );
        capCrown.scale.set(0.94, 1.0, 1.15);
        capCrown.position.set(0, 0.078, -0.004);
        const brim = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.012, 0.082), capMat);
        brim.position.set(0, 0.088, 0.095);
        const capLow = new THREE.Mesh(
          new THREE.SphereGeometry(0.089, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.52),
          capMat
        );
        capLow.scale.set(0.94, 1.0, 1.15);
        capLow.position.set(0, 0.078, -0.004);
        mechHead.add(capCrown, brim, capLow);
        highObjs.push(capCrown, brim);
        medObjs.push(capLow);
        lowObjs.push(capLow);
      } else if (v.headgear === 'beanie_headset') {
        const beanieMat = new THREE.MeshStandardMaterial({ color: v.capColor, roughness: 0.88 });
        const beanie = new THREE.Mesh(
          new THREE.SphereGeometry(0.091, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.56),
          beanieMat
        );
        beanie.scale.set(0.94, 1.02, 1.14);
        beanie.position.set(0, 0.075, -0.004);
        const beanieCuff = new THREE.Mesh(
          new THREE.TorusGeometry(0.086, 0.011, 8, 24),
          stripeMat
        );
        beanieCuff.rotation.x = Math.PI / 2;
        beanieCuff.scale.set(0.94, 1.14, 1.0);
        beanieCuff.position.set(0, 0.084, -0.004);
        const beanieLow = new THREE.Mesh(
          new THREE.SphereGeometry(0.091, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.56),
          beanieMat
        );
        beanieLow.scale.set(0.94, 1.02, 1.14);
        beanieLow.position.set(0, 0.075, -0.004);
        mechHead.add(beanie, beanieCuff, beanieLow);
        highObjs.push(beanie, beanieCuff);
        medObjs.push(beanieLow);
        lowObjs.push(beanieLow);
      } else {
        const glassesLens = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.032, 0.016), gogglesMat);
        glassesLens.position.set(0, 0.054, 0.096);
        const glassesBridge = new THREE.Mesh(
          new THREE.BoxGeometry(0.138, 0.009, 0.018),
          headsetMat
        );
        glassesBridge.position.set(0, 0.068, 0.095);
        mechHead.add(glassesLens, glassesBridge);
        highObjs.push(glassesLens, glassesBridge);
      }
      headGroup.add(mechHead);

      // Shoulder (armL / armR preserved) -> Elbow (forearmL / forearmR) -> 5-finger Glove
      const buildArticulatedArm = (sideSign: -1 | 1) => {
        const shoulder = new THREE.Group();
        shoulder.name = sideSign < 0 ? 'armL' : 'armR';
        shoulder.position.set(sideSign * 0.22 * v.bodyScaleX, 0.43, 0);

        const deltoidH = new THREE.Mesh(pack.jointCapHigh, shirtMat);
        deltoidH.scale.setScalar(0.062);
        const deltoidM = new THREE.Mesh(pack.jointCapMed, shirtMat);
        deltoidM.scale.setScalar(0.062);
        const sleeveH = new THREE.Mesh(pack.upperArmHigh, shirtMat);
        sleeveH.position.set(0, -0.11, 0);
        sleeveH.castShadow = true;
        const sleeveM = new THREE.Mesh(pack.upperArmMed, shirtMat);
        sleeveM.position.set(0, -0.11, 0);
        sleeveM.castShadow = true;
        const sleeveL = new THREE.Mesh(pack.upperArmLow, shirtMat);
        sleeveL.position.set(0, -0.11, 0);

        const forearm = new THREE.Group();
        forearm.name = sideSign < 0 ? 'forearmL' : 'forearmR';
        forearm.position.set(0, -0.24, 0);

        const elbowH = new THREE.Mesh(pack.jointCapHigh, skinMat);
        elbowH.scale.set(0.044, 0.042, 0.044);
        const elbowM = new THREE.Mesh(pack.jointCapMed, skinMat);
        elbowM.scale.copy(elbowH.scale);
        const foreH = new THREE.Mesh(pack.forearmHigh, skinMat);
        foreH.position.set(0, -0.12, 0);
        foreH.castShadow = true;
        const foreM = new THREE.Mesh(pack.forearmMed, skinMat);
        foreM.position.set(0, -0.12, 0);
        foreM.castShadow = true;
        const foreL = new THREE.Mesh(pack.forearmLow, skinMat);
        foreL.position.set(0, -0.12, 0);

        const handParts = buildSculptedHandLodParts({
          side: sideSign,
          material: workGloveMat,
          fingerCurlX: 0.45,
          pointDown: true,
        });
        handParts.group.position.set(0, -0.24, 0);

        highObjs.push(deltoidH, sleeveH, elbowH, foreH, ...handParts.highObjs);
        medObjs.push(deltoidM, sleeveM, elbowM, foreM, ...handParts.medObjs);
        lowObjs.push(sleeveL, foreL, ...handParts.lowObjs);

        forearm.add(elbowH, elbowM, foreH, foreM, foreL, handParts.group);
        shoulder.add(deltoidH, deltoidM, sleeveH, sleeveM, sleeveL, forearm);
        torso.add(shoulder);
        return { shoulder, forearm };
      };

      const armChainL = buildArticulatedArm(-1);
      const armChainR = buildArticulatedArm(1);

      if (v.prop === 'gun') {
        const gun = makeWheelGunProp();
        gun.rotation.x = Math.PI / 2;
        gun.position.set(0, -0.27, 0.04);
        armChainR.forearm.add(gun);
      }

      torso.add(headGroup);
      pelvis.add(torso);
      m.add(pelvis);

      const pitArticulated: ProceduralPitArticulatedPivots = {
        pelvis,
        torso,
        headGroup,
        armL: armChainL.shoulder,
        armR: armChainR.shoulder,
        forearmL: armChainL.forearm,
        forearmR: armChainR.forearm,
        legL: legChainL.hipPivot,
        legR: legChainR.hipPivot,
        kneeL: legChainL.kneePivot,
        kneeR: legChainR.kneePivot,
        ankleL: legChainL.anklePivot,
        ankleR: legChainR.anklePivot,
        hipX,
      };

      m.userData.pitArticulated = pitArticulated;
      m.userData.headGroup = headGroup;
      m.userData.head = headGroup;
      m.userData.armL = armChainL.shoulder;
      m.userData.armR = armChainR.shoulder;
      m.userData.legL = legChainL.hipPivot;
      m.userData.legR = legChainR.hipPivot;
      m.userData.torso = torso;
      m.userData.baseX = v.x;
      m.userData.baseZ = v.z;
      m.userData.baseRotY = v.rotY;
      m.userData.prop = v.prop;
      m.userData.cornerIdx = v.cornerIdx;
      m.userData.animPriority = v.animPriority;
      m.userData.isBackgroundStatic = isStaticBg;
      if (isStaticBg && v.prop === 'tire_carrier') {
        m.visible = false;
      }
      const idleParkX = isStaticBg && v.prop === 'gun' ? (v.x < 0 ? -2.25 : 2.25) : v.x;
      m.position.set(idleParkX, 0, v.z);
      m.rotation.y = v.rotY;
      m.scale.setScalar(v.heightScale);
      m.castShadow = true;
      registerCharacterLod({
        root: m,
        tiers: { high: highObjs, medium: medObjs, low: lowObjs },
        triCounts: {
          high: countObjectsTriangles(highObjs),
          medium: countObjectsTriangles(medObjs),
          low: countObjectsTriangles(lowObjs),
        },
        minTier: !isStaticBg ? 'medium' : undefined,
      });
      group.add(m);
      mechanics.push(m);
    } catch {
      // Fallback mechanic preserving pitArticulated & headGroup/armL/armR hierarchy with connected neck & cap
      m.clear();
      const buildFallbackLeg = (sideSign: -1 | 1) => {
        const hipPivot = new THREE.Group();
        hipPivot.name = sideSign < 0 ? 'legL' : 'legR';
        hipPivot.position.set(sideSign * hipX, 0.78, 0);
        const th = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.24, 6, 8), pantsMat);
        th.position.y = -0.18;
        const kneePivot = new THREE.Group();
        kneePivot.name = sideSign < 0 ? 'kneeL' : 'kneeR';
        kneePivot.position.y = -0.36;
        const sh = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.24, 6, 8), pantsMat);
        sh.position.y = -0.18;
        const anklePivot = new THREE.Group();
        anklePivot.name = sideSign < 0 ? 'ankleL' : 'ankleR';
        anklePivot.position.y = -0.36;
        const bt = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.2), bootMat);
        bt.position.set(0, -0.004, 0.044);
        anklePivot.add(bt);
        kneePivot.add(sh, anklePivot);
        hipPivot.add(th, kneePivot);
        m.add(hipPivot);
        return { hipPivot, kneePivot, anklePivot };
      };
      const legChainL = buildFallbackLeg(-1);
      const legChainR = buildFallbackLeg(1);
      const pelvis = new THREE.Group();
      pelvis.name = 'pelvis';
      pelvis.position.set(0, 0.78, 0);
      const pelvisMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.145, 0.14, 10), pantsMat);
      pelvisMesh.scale.set(1.06, 1, 0.72);
      pelvis.add(pelvisMesh);
      const torso = new THREE.Group();
      torso.name = 'torso';
      torso.position.set(0, 0.06, 0);
      const tm = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.30, 6, 10), vestMat);
      tm.scale.set(v.bodyScaleX, 1, 0.72);
      tm.position.y = 0.22;
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.14, 10), skinMat);
      neck.position.y = 0.47;
      torso.add(tm, neck);
      const headGroup = new THREE.Group();
      headGroup.name = 'headGroup';
      headGroup.position.set(0, 0.52, 0);
      const hm = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), skinMat);
      hm.position.y = 0.2;
      const capDome = new THREE.Mesh(
        new THREE.SphereGeometry(0.116, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
        vestMat
      );
      capDome.position.set(0, 0.22, -0.005);
      headGroup.add(hm, capDome);
      const buildFallbackArm = (sideSign: -1 | 1) => {
        const shoulder = new THREE.Group();
        shoulder.name = sideSign < 0 ? 'armL' : 'armR';
        shoulder.position.set(sideSign * 0.22 * v.bodyScaleX, 0.43, 0);
        const sl = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.13, 4, 8), shirtMat);
        sl.position.y = -0.11;
        const forearm = new THREE.Group();
        forearm.name = sideSign < 0 ? 'forearmL' : 'forearmR';
        forearm.position.y = -0.24;
        const fm = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.17, 4, 8), skinMat);
        fm.position.y = -0.12;
        forearm.add(fm);
        shoulder.add(sl, forearm);
        torso.add(shoulder);
        return { shoulder, forearm };
      };
      const armChainL = buildFallbackArm(-1);
      const armChainR = buildFallbackArm(1);
      torso.add(headGroup);
      pelvis.add(torso);
      m.add(pelvis);
      m.userData.pitArticulated = {
        pelvis,
        torso,
        headGroup,
        armL: armChainL.shoulder,
        armR: armChainR.shoulder,
        forearmL: armChainL.forearm,
        forearmR: armChainR.forearm,
        legL: legChainL.hipPivot,
        legR: legChainR.hipPivot,
        kneeL: legChainL.kneePivot,
        kneeR: legChainR.kneePivot,
        ankleL: legChainL.anklePivot,
        ankleR: legChainR.anklePivot,
        hipX,
      };
      m.userData.headGroup = headGroup;
      m.userData.head = headGroup;
      m.userData.armL = armChainL.shoulder;
      m.userData.armR = armChainR.shoulder;
      m.userData.legL = legChainL.hipPivot;
      m.userData.legR = legChainR.hipPivot;
      m.userData.torso = torso;
      m.userData.baseX = v.x;
      m.userData.baseZ = v.z;
      m.userData.baseRotY = v.rotY;
      m.userData.prop = v.prop;
      m.userData.cornerIdx = v.cornerIdx;
      m.userData.animPriority = v.animPriority;
      m.userData.isBackgroundStatic = isStaticBg;
      if (isStaticBg && v.prop === 'tire_carrier') m.visible = false;
      m.position.set(isStaticBg && v.prop === 'gun' ? (v.x < 0 ? -2.25 : 2.25) : v.x, 0, v.z);
      m.rotation.y = v.rotY;
      m.scale.setScalar(v.heightScale);
      group.add(m);
      mechanics.push(m);
    }
  });

  // Classic F1 Lollipop Sign mounted at the lollipop controller station (drops over nose in STOP, lifts GO)
  const lollipopStopTex = createLollipopSignTexture('stop');
  const lollipopGoTex = createLollipopSignTexture('go');
  const lollipopPivot = new THREE.Group();
  lollipopPivot.position.set(-1.35, 1.24, 1.95);
  const lolliStick = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.026, 1.55, 8),
    new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.65, roughness: 0.32 })
  );
  lolliStick.rotation.z = Math.PI / 2;
  lolliStick.rotation.y = 0.42;
  lolliStick.position.set(0.62, 0.06, -0.32);

  const lollipopDiscMat = new THREE.MeshStandardMaterial({
    map: lollipopStopTex,
    emissive: new THREE.Color('#dc2626'),
    emissiveIntensity: 0.35,
    roughness: 0.32,
  });
  const lolliDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.24, 0.032, 22),
    lollipopDiscMat
  );
  lolliDisc.rotation.x = Math.PI / 2;
  lolliDisc.position.set(1.22, 0.08, -0.64);
  lollipopPivot.add(lolliStick, lolliDisc);
  group.add(lollipopPivot);

  // Pit Exit Release Light Gantry Pod (Red STOP / Bright Green GO signal lamp on pit exit)
  const pitReleaseLightPod = new THREE.Group();
  pitReleaseLightPod.position.set(-1.32, 0, 2.65);
  const stanchionMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    metalness: 0.55,
    roughness: 0.4,
  });
  const stanchionBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.16, 0.06, 12),
    stanchionMat
  );
  stanchionBase.position.y = 0.03;
  const stanchionPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.032, 2.08, 10),
    stanchionMat
  );
  stanchionPole.position.y = 1.04;
  const podHousing = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.48, 0.16), stanchionMat);
  podHousing.position.set(0.04, 2.1, 0);
  podHousing.rotation.y = 0.28;

  const pitReleaseStopLampMat = new THREE.MeshStandardMaterial({
    color: '#dc2626',
    emissive: '#ef4444',
    emissiveIntensity: 1.35,
    roughness: 0.2,
  });
  const pitReleaseGoLampMat = new THREE.MeshStandardMaterial({
    color: '#14532d',
    emissive: '#22c55e',
    emissiveIntensity: 0.04,
    roughness: 0.2,
  });
  const lampGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.04, 18);
  lampGeo.rotateX(Math.PI / 2);
  const stopLampFront = new THREE.Mesh(lampGeo, pitReleaseStopLampMat);
  stopLampFront.position.set(0, 0.11, 0);
  const goLampFront = new THREE.Mesh(lampGeo, pitReleaseGoLampMat);
  goLampFront.position.set(0, -0.11, 0);
  podHousing.add(stopLampFront, goLampFront);
  pitReleaseLightPod.add(stanchionBase, stanchionPole, podHousing);
  group.add(pitReleaseLightPod);

  const fuelBoom = new THREE.Group();
  fuelBoom.position.set(-2.5, 2.5, -0.35);
  const boomArm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 2.4, 10),
    new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.56, roughness: 0.36 })
  );
  boomArm.rotation.z = Math.PI / 2;
  boomArm.position.x = 1.0;
  const hose = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 1.55, 10),
    new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.72 })
  );
  hose.position.set(1.65, -0.75, 0);
  fuelBoom.add(boomArm, hose);
  group.add(fuelBoom);

  const frontJack = new THREE.Group();
  frontJack.position.set(0, 0.08, 2.75);
  const jackMat = new THREE.MeshStandardMaterial({
    color: '#facc15',
    metalness: 0.48,
    roughness: 0.36,
  });
  const jackBar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.25, 10), jackMat);
  jackBar.rotation.x = Math.PI / 2 + 0.55;
  jackBar.position.set(0, 0.38, 0.34);
  const jackHandleT = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 8), headsetMat);
  jackHandleT.rotation.z = Math.PI / 2;
  jackHandleT.position.set(0, 0.68, 0.74);
  const jackCradle = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.28), jackMat);
  jackCradle.position.set(0, 0.02, -0.22);
  frontJack.add(jackBar, jackHandleT, jackCradle);
  group.add(frontJack);

  const rearJack = new THREE.Group();
  rearJack.position.set(0, 0.08, -2.55);
  const rearJackBar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.036, 1.12, 10),
    new THREE.MeshStandardMaterial({ color: '#ef4444', metalness: 0.45, roughness: 0.38 })
  );
  rearJackBar.rotation.x = -(Math.PI / 2 + 0.55);
  rearJackBar.position.set(0, 0.34, -0.3);
  const rearJackHandleT = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.024, 0.38, 8),
    headsetMat
  );
  rearJackHandleT.rotation.z = Math.PI / 2;
  rearJackHandleT.position.set(0, 0.62, -0.66);
  const rearJackCradle = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.05, 0.22), jackMat);
  rearJackCradle.position.set(0, 0.02, 0.2);
  rearJack.add(rearJackBar, rearJackHandleT, rearJackCradle);
  group.add(rearJack);

  const spareTires: THREE.Mesh[] = [];
  const spareTireRings: THREE.Mesh[] = [];
  const removedTires: THREE.Mesh[] = [];
  const removedTireRings: THREE.Mesh[] = [];
  const spareGeo = createCrownedTireGeo(0.38, 0.4);
  const spareMat = new THREE.MeshStandardMaterial({
    map: sharedTireTextures.map,
    roughness: 0.86,
  });
  const rimCoreGeo = new THREE.CylinderGeometry(0.21, 0.21, 0.36, 18);
  rimCoreGeo.rotateZ(Math.PI / 2);
  const rimCoreMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    metalness: 0.72,
    roughness: 0.28,
  });
  const lockNutGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.42, 6);
  lockNutGeo.rotateZ(Math.PI / 2);
  const lockNutMat = new THREE.MeshStandardMaterial({
    color: '#e2e8f0',
    metalness: 0.85,
    roughness: 0.22,
  });
  const spareRingGeo = new THREE.TorusGeometry(0.285, 0.024, 8, 28);
  spareRingGeo.rotateY(Math.PI / 2);

  const makeCrewTire = (isLeft: boolean, isSpare: boolean) => {
    const t = new THREE.Mesh(spareGeo, spareMat);
    const rimCore = new THREE.Mesh(rimCoreGeo, rimCoreMat);
    const lockNut = new THREE.Mesh(lockNutGeo, lockNutMat);
    const ringMat = new THREE.MeshStandardMaterial({
      color: '#facc15',
      emissive: '#facc15',
      emissiveIntensity: isSpare ? 0.22 : 0.14,
      roughness: 0.35,
    });
    const ringOuter = new THREE.Mesh(spareRingGeo, ringMat);
    ringOuter.position.x = (isLeft ? -1 : 1) * 0.202;
    const ringInner = new THREE.Mesh(spareRingGeo, ringMat);
    ringInner.position.x = (isLeft ? 1 : -1) * 0.202;
    t.add(rimCore, lockNut, ringOuter, ringInner);
    return { t, ringOuter };
  };

  const wheelPhysics: PitWheelPhysicsState[] = [];
  const initTireSlots: [number, number, number][] = [
    [-0.98, 0.38, 1.55],
    [0.98, 0.38, 1.55],
    [-0.98, 0.38, -1.35],
    [0.98, 0.38, -1.35],
  ];

  initTireSlots.forEach(([hubX, ty, tz]) => {
    const isLeft = hubX < 0;
    const sign = isLeft ? -1 : 1;
    const { t: spare, ringOuter: spareRing } = makeCrewTire(isLeft, true);
    spare.position.set(sign * 1.9, 0.74, tz + 0.52);
    group.add(spare);
    spareTires.push(spare);
    spareTireRings.push(spareRing);

    const { t: removed, ringOuter: removedRing } = makeCrewTire(isLeft, false);
    removed.position.set(hubX, ty, tz);
    removed.visible = false;
    group.add(removed);
    removedTires.push(removed);
    removedTireRings.push(removedRing);

    wheelPhysics.push({
      detached: false,
      settled: false,
      pos: new THREE.Vector3(hubX, ty, tz),
      vel: new THREE.Vector3(),
      angVelX: 0,
      wobblePhase: 0,
    });
  });

  return {
    group,
    mechanics,
    fuelBoom,
    frontJack,
    rearJack,
    spareTires,
    spareTireRings,
    removedTires,
    removedTireRings,
    lollipopPivot,
    lollipopDiscMat,
    lollipopStopTex,
    lollipopGoTex,
    pitReleaseLightPod,
    pitReleaseStopLampMat,
    pitReleaseGoLampMat,
    gunTipMats,
    crewBaseTransforms,
    wheelPhysics,
    lastServicingProgress: -1,
    lastPhase: 'idle',
  };
}

function applyMechanicArticulatedPose(
  m: THREE.Group,
  pose: PitMechanicPose,
  dt: number
) {
  // Ground invariant: mechanic root ALWAYS stays at pit lane level y = 0
  m.position.y = 0;

  const crouch = THREE.MathUtils.clamp(pose.crouch, 0, 1);
  const stagger = THREE.MathUtils.clamp(pose.stagger, -1, 1);
  const walkW = THREE.MathUtils.clamp(pose.walkWeight, 0, 1);
  const walkSin = Math.sin(pose.walkPhase);
  const walkCos = Math.cos(pose.walkPhase);
  const walkBob = Math.abs(walkSin) * 0.028 * walkW;

  const proc = m.userData?.pitArticulated as ProceduralPitArticulatedPivots | undefined;
  const lambda = 16;

  if (proc) {
    // 2-bone analytical leg IK + athletic split-stance lunge + live translational walk stride
    const pelvisDrop = crouch * 0.27;
    const targetPelvisY = 0.78 - pelvisDrop + walkBob;
    const targetPelvisZ = -crouch * 0.04;
    proc.pelvis.position.x = THREE.MathUtils.damp(proc.pelvis.position.x, pose.pelvisShiftX, lambda, dt);
    proc.pelvis.position.y = THREE.MathUtils.damp(proc.pelvis.position.y, targetPelvisY, lambda, dt);
    proc.pelvis.position.z = THREE.MathUtils.damp(proc.pelvis.position.z, targetPelvisZ, lambda, dt);
    proc.pelvis.rotation.y = THREE.MathUtils.damp(
      proc.pelvis.rotation.y,
      pose.pelvisYaw + walkSin * 0.07 * walkW,
      lambda,
      dt
    );
    proc.pelvis.rotation.z = THREE.MathUtils.damp(
      proc.pelvis.rotation.z,
      pose.pelvisRoll + walkSin * 0.03 * walkW,
      lambda,
      dt
    );

    const curPelvisY = proc.pelvis.position.y;
    const curPelvisZ = proc.pelvis.position.z;
    const vertSpan = THREE.MathUtils.clamp(curPelvisY - 0.06, 0.22, 0.72);
    const cosTheta = THREE.MathUtils.clamp(vertSpan / 0.72, 0.3, 1);
    const theta = Math.acos(cosTheta);

    // Asymmetric split lunge (front leg forward / trailing leg braced) blended with real stepping cycle
    const splitHipL = -stagger * 0.32 * (0.45 + 0.55 * crouch);
    const splitHipR = stagger * 0.30 * (0.45 + 0.55 * crouch);
    const walkHipL = walkSin * 0.44 * walkW;
    const walkHipR = -walkSin * 0.44 * walkW;

    const targetHipLX = -theta + splitHipL + walkHipL;
    const targetHipRX = -theta + splitHipR + walkHipR;
    const targetKneeL = Math.max(
      0.04,
      2 * theta +
        (stagger > 0 ? -stagger * 0.14 : -stagger * 0.16) * (0.4 + 0.6 * crouch) +
        Math.max(0, -walkCos) * 0.52 * walkW
    );
    const targetKneeR = Math.max(
      0.04,
      2 * theta +
        (stagger < 0 ? stagger * 0.14 : stagger * 0.16) * (0.4 + 0.6 * crouch) +
        Math.max(0, walkCos) * 0.52 * walkW
    );

    proc.legL.position.x = THREE.MathUtils.damp(proc.legL.position.x, -proc.hipX + pose.pelvisShiftX * 0.6, lambda, dt);
    proc.legR.position.x = THREE.MathUtils.damp(proc.legR.position.x, proc.hipX + pose.pelvisShiftX * 0.6, lambda, dt);
    proc.legL.position.y = curPelvisY;
    proc.legL.position.z = curPelvisZ;
    proc.legR.position.y = curPelvisY;
    proc.legR.position.z = curPelvisZ;

    proc.legL.rotation.x = THREE.MathUtils.damp(proc.legL.rotation.x, targetHipLX, lambda, dt);
    proc.legL.rotation.y = THREE.MathUtils.damp(proc.legL.rotation.y, 0.05 + 0.05 * crouch, lambda, dt);
    proc.legL.rotation.z = THREE.MathUtils.damp(proc.legL.rotation.z, -0.03 * crouch, lambda, dt);

    proc.legR.rotation.x = THREE.MathUtils.damp(proc.legR.rotation.x, targetHipRX, lambda, dt);
    proc.legR.rotation.y = THREE.MathUtils.damp(proc.legR.rotation.y, -0.05 - 0.05 * crouch, lambda, dt);
    proc.legR.rotation.z = THREE.MathUtils.damp(proc.legR.rotation.z, 0.03 * crouch, lambda, dt);

    proc.kneeL.rotation.x = THREE.MathUtils.damp(proc.kneeL.rotation.x, targetKneeL, lambda, dt);
    proc.kneeR.rotation.x = THREE.MathUtils.damp(proc.kneeR.rotation.x, targetKneeR, lambda, dt);
    proc.ankleL.rotation.x = THREE.MathUtils.damp(
      proc.ankleL.rotation.x,
      -(targetHipLX + targetKneeL) + walkCos * 0.14 * walkW,
      lambda,
      dt
    );
    proc.ankleR.rotation.x = THREE.MathUtils.damp(
      proc.ankleR.rotation.x,
      -(targetHipRX + targetKneeR) - walkCos * 0.14 * walkW,
      lambda,
      dt
    );

    proc.torso.rotation.x = THREE.MathUtils.damp(proc.torso.rotation.x, pose.torsoPitch + 0.04 * walkW, lambda, dt);
    proc.torso.rotation.y = THREE.MathUtils.damp(
      proc.torso.rotation.y,
      pose.torsoYaw - walkSin * 0.09 * walkW,
      lambda,
      dt
    );
    proc.torso.rotation.z = THREE.MathUtils.damp(proc.torso.rotation.z, pose.torsoRoll, lambda, dt);

    proc.headGroup.rotation.x = THREE.MathUtils.damp(proc.headGroup.rotation.x, pose.headPitch, lambda, dt);
    proc.headGroup.rotation.y = THREE.MathUtils.damp(proc.headGroup.rotation.y, pose.headYaw, lambda, dt);
    proc.headGroup.rotation.z = THREE.MathUtils.damp(proc.headGroup.rotation.z, pose.headRoll, lambda, dt);

    proc.armL.rotation.x = THREE.MathUtils.damp(proc.armL.rotation.x, pose.armLX, lambda, dt);
    proc.armL.rotation.y = THREE.MathUtils.damp(proc.armL.rotation.y, pose.armLY, lambda, dt);
    proc.armL.rotation.z = THREE.MathUtils.damp(proc.armL.rotation.z, pose.armLZ, lambda, dt);
    proc.forearmL.rotation.x = THREE.MathUtils.damp(proc.forearmL.rotation.x, pose.foreLX, lambda, dt);
    proc.forearmL.rotation.y = THREE.MathUtils.damp(proc.forearmL.rotation.y, pose.foreLY, lambda, dt);
    proc.forearmL.rotation.z = THREE.MathUtils.damp(proc.forearmL.rotation.z, pose.foreLZ, lambda, dt);

    proc.armR.rotation.x = THREE.MathUtils.damp(proc.armR.rotation.x, pose.armRX, lambda, dt);
    proc.armR.rotation.y = THREE.MathUtils.damp(proc.armR.rotation.y, pose.armRY, lambda, dt);
    proc.armR.rotation.z = THREE.MathUtils.damp(proc.armR.rotation.z, pose.armRZ, lambda, dt);
    proc.forearmR.rotation.x = THREE.MathUtils.damp(proc.forearmR.rotation.x, pose.foreRX, lambda, dt);
    proc.forearmR.rotation.y = THREE.MathUtils.damp(proc.forearmR.rotation.y, pose.foreRY, lambda, dt);
    proc.forearmR.rotation.z = THREE.MathUtils.damp(proc.forearmR.rotation.z, pose.foreRZ, lambda, dt);
    return;
  }

  // GLB Modular Pivots (Piloto-v1.glb on desktop)
  const pivots = m.userData?.glbModularPivots as
    | {
        upperBodyPivot?: THREE.Group | null;
        headMountPivot?: THREE.Group | null;
        armLPivot?: THREE.Group | null;
        armRPivot?: THREE.Group | null;
        forearmLPivot?: THREE.Group | null;
        forearmRPivot?: THREE.Group | null;
        hipLPivot?: THREE.Group | null;
        hipRPivot?: THREE.Group | null;
        kneeLPivot?: THREE.Group | null;
        kneeRPivot?: THREE.Group | null;
      }
    | undefined;
  const modelContainer = m.userData?.glbModelContainer as THREE.Object3D | undefined;
  const baseModelY = (m.userData?.glbBaseModelY as number) ?? 0;
  const baseModelX = (m.userData?.glbBaseModelX as number) ?? 0;

  if (pivots && modelContainer) {
    const theta = crouch * 0.82;
    const pelvisDrop = 0.78 * (1 - Math.cos(theta));
    modelContainer.position.y = THREE.MathUtils.damp(
      modelContainer.position.y,
      baseModelY - pelvisDrop + walkBob,
      lambda,
      dt
    );
    modelContainer.position.x = THREE.MathUtils.damp(
      modelContainer.position.x,
      baseModelX + pose.pelvisShiftX,
      lambda,
      dt
    );

    const splitHipL = -stagger * 0.28 * (0.45 + 0.55 * crouch);
    const splitHipR = stagger * 0.26 * (0.45 + 0.55 * crouch);
    const targetHipLX = -theta + splitHipL + walkSin * 0.42 * walkW;
    const targetHipRX = -theta + splitHipR - walkSin * 0.42 * walkW;
    const targetKneeL = Math.max(
      0.04,
      2 * theta +
        (stagger > 0 ? -stagger * 0.12 : -stagger * 0.14) * (0.4 + 0.6 * crouch) +
        Math.max(0, -walkCos) * 0.5 * walkW
    );
    const targetKneeR = Math.max(
      0.04,
      2 * theta +
        (stagger < 0 ? stagger * 0.12 : stagger * 0.14) * (0.4 + 0.6 * crouch) +
        Math.max(0, walkCos) * 0.5 * walkW
    );

    // Note Piloto-v1.glb (+Z facing): hipRPivot/armRPivot/forearmRPivot are on -X (left side)
    if (pivots.hipRPivot) {
      pivots.hipRPivot.rotation.x = THREE.MathUtils.damp(pivots.hipRPivot.rotation.x, targetHipLX, lambda, dt);
      pivots.hipRPivot.rotation.y = THREE.MathUtils.damp(pivots.hipRPivot.rotation.y, 0.05 + 0.05 * crouch, lambda, dt);
      pivots.hipRPivot.rotation.z = THREE.MathUtils.damp(pivots.hipRPivot.rotation.z, -0.025 * crouch, lambda, dt);
    }
    if (pivots.hipLPivot) {
      pivots.hipLPivot.rotation.x = THREE.MathUtils.damp(pivots.hipLPivot.rotation.x, targetHipRX, lambda, dt);
      pivots.hipLPivot.rotation.y = THREE.MathUtils.damp(pivots.hipLPivot.rotation.y, -0.05 - 0.05 * crouch, lambda, dt);
      pivots.hipLPivot.rotation.z = THREE.MathUtils.damp(pivots.hipLPivot.rotation.z, 0.025 * crouch, lambda, dt);
    }
    if (pivots.kneeRPivot) {
      pivots.kneeRPivot.rotation.x = THREE.MathUtils.damp(pivots.kneeRPivot.rotation.x, targetKneeL, lambda, dt);
    }
    if (pivots.kneeLPivot) {
      pivots.kneeLPivot.rotation.x = THREE.MathUtils.damp(pivots.kneeLPivot.rotation.x, targetKneeR, lambda, dt);
    }
    if (pivots.upperBodyPivot) {
      pivots.upperBodyPivot.rotation.x = THREE.MathUtils.damp(
        pivots.upperBodyPivot.rotation.x,
        pose.torsoPitch + 0.04 * walkW,
        lambda,
        dt
      );
      pivots.upperBodyPivot.rotation.y = THREE.MathUtils.damp(
        pivots.upperBodyPivot.rotation.y,
        pose.torsoYaw + pose.pelvisYaw - walkSin * 0.08 * walkW,
        lambda,
        dt
      );
      pivots.upperBodyPivot.rotation.z = THREE.MathUtils.damp(
        pivots.upperBodyPivot.rotation.z,
        pose.torsoRoll + pose.pelvisRoll * 0.5,
        lambda,
        dt
      );
    }
    if (pivots.headMountPivot) {
      pivots.headMountPivot.rotation.x = THREE.MathUtils.damp(pivots.headMountPivot.rotation.x, pose.headPitch, lambda, dt);
      pivots.headMountPivot.rotation.y = THREE.MathUtils.damp(pivots.headMountPivot.rotation.y, pose.headYaw, lambda, dt);
      pivots.headMountPivot.rotation.z = THREE.MathUtils.damp(pivots.headMountPivot.rotation.z, pose.headRoll, lambda, dt);
    }
    // Note Piloto-v1.glb (+Z facing): armRPivot is -X (left side), armLPivot is +X (right side)
    if (pivots.armRPivot) {
      pivots.armRPivot.rotation.x = THREE.MathUtils.damp(pivots.armRPivot.rotation.x, pose.armLX, lambda, dt);
      pivots.armRPivot.rotation.y = THREE.MathUtils.damp(pivots.armRPivot.rotation.y, pose.armLY, lambda, dt);
      pivots.armRPivot.rotation.z = THREE.MathUtils.damp(pivots.armRPivot.rotation.z, pose.armLZ, lambda, dt);
    }
    if (pivots.forearmRPivot) {
      pivots.forearmRPivot.rotation.x = THREE.MathUtils.damp(pivots.forearmRPivot.rotation.x, pose.foreLX, lambda, dt);
      pivots.forearmRPivot.rotation.y = THREE.MathUtils.damp(pivots.forearmRPivot.rotation.y, pose.foreLY, lambda, dt);
      pivots.forearmRPivot.rotation.z = THREE.MathUtils.damp(pivots.forearmRPivot.rotation.z, pose.foreLZ, lambda, dt);
    }
    if (pivots.armLPivot) {
      pivots.armLPivot.rotation.x = THREE.MathUtils.damp(pivots.armLPivot.rotation.x, pose.armRX, lambda, dt);
      pivots.armLPivot.rotation.y = THREE.MathUtils.damp(pivots.armLPivot.rotation.y, pose.armRY, lambda, dt);
      pivots.armLPivot.rotation.z = THREE.MathUtils.damp(pivots.armLPivot.rotation.z, pose.armRZ, lambda, dt);
    }
    if (pivots.forearmLPivot) {
      pivots.forearmLPivot.rotation.x = THREE.MathUtils.damp(pivots.forearmLPivot.rotation.x, pose.foreRX, lambda, dt);
      pivots.forearmLPivot.rotation.y = THREE.MathUtils.damp(pivots.forearmLPivot.rotation.y, pose.foreRY, lambda, dt);
      pivots.forearmLPivot.rotation.z = THREE.MathUtils.damp(pivots.forearmLPivot.rotation.z, pose.foreRZ, lambda, dt);
    }
  }
}

export function animatePitCrewRig(
  rig: PitCrewRig,
  phase: 'idle' | 'entering' | 'jacking' | 'servicing' | 'exiting',
  timeSec: number,
  maxAnimatedCrewOverride?: number,
  deltaTime: number = 0.016,
  options?: {
    progress?: number; // 0..1 inside servicing
    jackProgress?: number; // 0..1 inside jacking
    oldCompound?: TireCompound;
    newCompound?: TireCompound;
  }
) {
  const maxAnimated =
    maxAnimatedCrewOverride ??
    (rig.group.userData?.maxAnimatedCrew as number | undefined) ??
    12;
  const dt = Number.isFinite(deltaTime) ? THREE.MathUtils.clamp(deltaTime, 0.001, 0.08) : 0.016;
  const p = THREE.MathUtils.clamp(options?.progress ?? 0.5, 0, 1);
  const jProg = THREE.MathUtils.clamp(
    options?.jackProgress ?? (phase === 'jacking' ? 0.65 : phase === 'servicing' ? 1 : 0),
    0,
    1
  );

  if (options?.oldCompound && options?.newCompound) {
    setPitCrewTireCompoundVisual(rig, options.oldCompound, options.newCompound);
  }

  const isServicing = phase === 'servicing';
  const isJacking = phase === 'jacking';
  const isWorking = isServicing || isJacking;

  // Reset simple wheel physics cleanly whenever a fresh stop begins or loops
  const progressWrapped =
    isServicing && rig.lastServicingProgress >= 0 && p + 0.25 < rig.lastServicingProgress;
  if (phase === 'idle' || phase === 'entering' || (isJacking && rig.lastPhase !== 'jacking') || progressWrapped) {
    for (let i = 0; i < rig.wheelPhysics.length; i++) {
      const wp = rig.wheelPhysics[i];
      wp.detached = false;
      wp.settled = false;
      wp.vel.set(0, 0, 0);
      wp.angVelX = 0;
    }
  }
  rig.lastServicingProgress = isServicing ? p : -1;
  rig.lastPhase = phase;

  // Check gun activity per corner for gun LED color/pulse
  let anyGunTightening = false;
  let anyGunActive = false;
  for (let c = 0; c < 4; c++) {
    const cp = isServicing ? getPitCornerProgress(p, c) : 0;
    const unbolt = isServicing && cp < 0.22;
    const tighten = isServicing && cp >= 0.70 && cp < 0.88;
    if (unbolt || tighten) anyGunActive = true;
    if (tighten) anyGunTightening = true;
  }

  if (rig.gunTipMats?.length) {
    const tipColor = anyGunTightening ? '#22c55e' : '#38bdf8';
    for (let g = 0; g < rig.gunTipMats.length; g++) {
      const cp = isServicing ? getPitCornerProgress(p, g) : 0;
      const gunHot = isServicing && (cp < 0.22 || (cp >= 0.70 && cp < 0.88));
      rig.gunTipMats[g].color.set(tipColor);
      rig.gunTipMats[g].emissive.set(tipColor);
      rig.gunTipMats[g].emissiveIntensity = gunHot
        ? 0.95 + Math.abs(Math.sin(timeSec * 38 + g)) * 1.4
        : anyGunActive
        ? 0.25
        : 0;
    }
  }

  const tireSlots: [number, number, number][] = [
    [-0.98, 0.38, 1.55],
    [0.98, 0.38, 1.55],
    [-0.98, 0.38, -1.35],
    [0.98, 0.38, -1.35],
  ];

  // Animate each mechanic using articulated shoulder/elbow/waist/hip/knee/ankle pivots (feet always at y=0)
  rig.mechanics.forEach((m, idx) => {
    const base = rig.crewBaseTransforms?.[idx];
    const baseX = base?.x ?? (m.userData?.baseX as number | undefined) ?? m.position.x;
    const baseZ = base?.z ?? (m.userData?.baseZ as number | undefined) ?? m.position.z;
    const baseRotY = (m.userData?.baseRotY as number | undefined) ?? base?.rotY ?? m.rotation.y;
    const prop = base?.prop ?? (m.userData?.prop as string | undefined) ?? 'gun';
    const cornerIdx = base?.cornerIdx ?? (m.userData?.cornerIdx as number | undefined) ?? -1;
    const priority = base?.animPriority ?? (m.userData?.animPriority as number | undefined) ?? idx;
    const isOverMobileBudget = priority >= maxAnimated;

    if (isOverMobileBudget) {
      if (prop === 'tire_carrier') {
        m.visible = false;
        return;
      }
      // Keep non-animated reserve crew cleanly upright on box boundary (no frozen mid-crouch)
      m.position.x = THREE.MathUtils.damp(m.position.x, baseX < 0 ? Math.min(baseX, -2.2) : Math.max(baseX, 2.2), 10, dt);
      m.position.y = 0;
      m.position.z = THREE.MathUtils.damp(m.position.z, baseZ, 10, dt);
      m.rotation.y = baseRotY;
      return;
    }
    m.visible = true;

    let walkState = m.userData._walkState as
      | { prevX: number; prevZ: number; walkPhase: number; walkBlend: number }
      | undefined;
    if (!walkState) {
      walkState = {
        prevX: m.position.x,
        prevZ: m.position.z,
        walkPhase: idx * 0.9,
        walkBlend: 0,
      };
      m.userData._walkState = walkState;
    }

    let targetX = baseX;
    let targetZ = baseZ;
    let targetRotY = baseRotY;

    const pose = _pitPoseScratch;
    const phaseOff = idx * 1.15;
    const breathe = Math.sin(timeSec * 2.0 + phaseOff) + 0.35 * Math.sin(timeSec * 4.1 + phaseOff);
    const sway = Math.sin(timeSec * 1.15 + phaseOff * 0.7);
    pose.crouch = 0.05;
    pose.stagger = (idx % 2 === 0 ? 1 : -1) * 0.22;
    pose.walkWeight = 0;
    pose.walkPhase = walkState.walkPhase;
    pose.pelvisYaw = sway * 0.04;
    pose.pelvisRoll = sway * 0.025;
    pose.pelvisShiftX = sway * 0.015;
    pose.torsoPitch = 0.05 + breathe * 0.018;
    pose.torsoYaw = -sway * 0.03;
    pose.torsoRoll = -sway * 0.02;
    pose.headPitch = 0.02 + Math.sin(timeSec * 1.4 + phaseOff) * 0.025;
    pose.headYaw = Math.sin(timeSec * 0.85 + idx) * 0.14;
    pose.headRoll = sway * 0.02;
    pose.armLX = -0.10 + breathe * 0.025;
    pose.armLY = 0.04;
    pose.armLZ = -0.12;
    pose.foreLX = -0.26;
    pose.foreLY = 0.04;
    pose.foreLZ = 0;
    pose.armRX = -0.10 - breathe * 0.025;
    pose.armRY = -0.04;
    pose.armRZ = 0.12;
    pose.foreRX = -0.26;
    pose.foreRY = -0.04;
    pose.foreRZ = 0;

    let armsLockedToTask = false;

    if (prop === 'gun' && cornerIdx >= 0) {
      const [hubX, , hubZ] = tireSlots[cornerIdx];
      const sign = hubX < 0 ? -1 : 1;
      const cp = isServicing ? getPitCornerProgress(p, cornerIdx) : 0;

      if (phase === 'entering') {
        armsLockedToTask = true;
        targetX = sign * 1.72;
        targetZ = hubZ - 0.06;
        pose.crouch = 0.28;
        pose.stagger = sign * 0.55;
        pose.pelvisYaw = sign * 0.12;
        pose.torsoPitch = 0.26;
        pose.torsoYaw = sign * 0.10;
        pose.headPitch = 0.08;
        pose.headYaw = -sign * 0.14; // Watching car nose entering box
        pose.armRX = -0.68;
        pose.armRY = 0.08;
        pose.armRZ = 0.08;
        pose.foreRX = -0.82;
        pose.foreRY = -0.1;
        pose.armLX = -0.42;
        pose.armLY = -0.12;
        pose.foreLX = -0.68;
      } else if (isJacking) {
        armsLockedToTask = true;
        const approachU = THREE.MathUtils.smoothstep(jProg, 0, 1);
        targetX = sign * THREE.MathUtils.lerp(1.72, 1.66, approachU);
        targetZ = hubZ - 0.04;
        pose.crouch = 0.28 + 0.64 * approachU;
        pose.stagger = sign * THREE.MathUtils.lerp(0.55, 0.78, approachU);
        pose.pelvisYaw = sign * 0.16 * approachU;
        pose.pelvisShiftX = -sign * 0.03 * approachU;
        pose.torsoPitch = THREE.MathUtils.lerp(0.26, 0.68, approachU);
        pose.torsoYaw = sign * 0.14 * approachU;
        pose.headPitch = 0.14;
        pose.headYaw = 0;
        pose.armRX = THREE.MathUtils.lerp(-0.68, -0.84, approachU);
        pose.armRY = 0.06;
        pose.armRZ = 0.04;
        pose.foreRX = THREE.MathUtils.lerp(-0.82, -0.94, approachU);
        pose.armLX = THREE.MathUtils.lerp(-0.42, -0.76, approachU);
        pose.armLY = -0.22 * approachU;
        pose.foreLX = THREE.MathUtils.lerp(-0.68, -0.92, approachU);
      } else if (isServicing) {
        armsLockedToTask = true;
        if (cp < 0.22) {
          // 1) Athletic split-lunge with wheel gun torque recoil on wheel nut
          const impactVib = Math.sin(timeSec * 44 + cornerIdx * 1.7) * 0.036;
          const impactYaw = Math.cos(timeSec * 36 + cornerIdx) * 0.024;
          targetX = sign * 1.66;
          targetZ = hubZ - 0.04;
          pose.crouch = 0.92;
          pose.stagger = sign * 0.80;
          pose.pelvisYaw = sign * 0.18;
          pose.pelvisShiftX = -sign * 0.04;
          pose.torsoPitch = 0.68 + impactVib * 0.35;
          pose.torsoYaw = sign * 0.15 + impactYaw;
          pose.torsoRoll = impactYaw * 0.8;
          pose.headPitch = 0.18;
          pose.headYaw = -sign * 0.06;
          pose.headRoll = -impactYaw * 0.5;
          pose.armRX = -0.84 + impactVib;
          pose.armRY = 0.06;
          pose.armRZ = 0.04;
          pose.foreRX = -0.94 - impactVib * 0.7;
          pose.foreRY = impactYaw;
          pose.armLX = -0.78 + impactVib * 0.75;
          pose.armLY = -0.24;
          pose.armLZ = -0.05;
          pose.foreLX = -0.92;
        } else if (cp < 0.44) {
          // 2) Pull old wheel outward & shift weight onto back foot clearing carrier lane
          const pullU = THREE.MathUtils.smoothstep((cp - 0.22) / 0.14, 0, 1);
          const clearU = THREE.MathUtils.smoothstep((cp - 0.34) / 0.1, 0, 1);
          targetX = sign * THREE.MathUtils.lerp(1.66, 1.90, pullU);
          targetZ = hubZ - 0.04 - clearU * 0.36;
          pose.crouch = THREE.MathUtils.lerp(0.92, 0.70, clearU);
          pose.stagger = THREE.MathUtils.lerp(sign * 0.80, -sign * 0.48, pullU);
          pose.pelvisShiftX = sign * 0.05 * pullU;
          pose.pelvisYaw = THREE.MathUtils.lerp(sign * 0.18, -sign * 0.16, clearU);
          pose.torsoPitch = THREE.MathUtils.lerp(0.68, 0.42, clearU);
          pose.torsoYaw = THREE.MathUtils.lerp(sign * 0.15, -sign * 0.22, pullU);
          pose.torsoRoll = sign * -0.08 * pullU;
          pose.headPitch = 0.14;
          pose.headYaw = sign * -0.24;
          pose.armRX = THREE.MathUtils.lerp(-0.84, -0.44, pullU);
          pose.foreRX = THREE.MathUtils.lerp(-0.94, -0.72, pullU);
          pose.armLX = THREE.MathUtils.lerp(-0.78, -0.54, pullU);
          pose.foreLX = -0.76;
        } else if (cp < 0.70) {
          // 3) Poised crouch tracking tire carrier seating new tire, then lunging back in
          const readyIn = THREE.MathUtils.smoothstep((cp - 0.58) / 0.12, 0, 1);
          targetX = sign * THREE.MathUtils.lerp(1.90, 1.69, readyIn);
          targetZ = THREE.MathUtils.lerp(hubZ - 0.40, hubZ - 0.06, readyIn);
          pose.crouch = THREE.MathUtils.lerp(0.70, 0.88, readyIn);
          pose.stagger = THREE.MathUtils.lerp(-sign * 0.35, sign * 0.72, readyIn);
          pose.pelvisYaw = THREE.MathUtils.lerp(-sign * 0.12, sign * 0.14, readyIn);
          pose.torsoPitch = THREE.MathUtils.lerp(0.42, 0.64, readyIn);
          pose.torsoYaw = THREE.MathUtils.lerp(-sign * 0.12, sign * 0.12, readyIn);
          pose.headPitch = 0.16;
          pose.headYaw = THREE.MathUtils.lerp(sign * 0.22, 0, readyIn);
          pose.armRX = THREE.MathUtils.lerp(-0.52, -0.82, readyIn);
          pose.foreRX = -0.88;
          pose.armLX = -0.66;
          pose.foreLX = -0.84;
        } else if (cp < 0.88) {
          // 4) Final nut tighten with green LED torque kick
          const impactVib = Math.sin(timeSec * 46 + cornerIdx * 2.1) * 0.036;
          const torqueKick = Math.cos(timeSec * 38 + cornerIdx) * 0.025;
          targetX = sign * 1.66;
          targetZ = hubZ - 0.04;
          pose.crouch = 0.92;
          pose.stagger = sign * 0.82;
          pose.pelvisYaw = sign * 0.18;
          pose.pelvisShiftX = -sign * 0.04;
          pose.torsoPitch = 0.68 + impactVib * 0.35;
          pose.torsoYaw = sign * 0.15 + torqueKick;
          pose.torsoRoll = torqueKick * 0.7;
          pose.headPitch = 0.18;
          pose.headYaw = 0;
          pose.armRX = -0.84 + impactVib;
          pose.foreRX = -0.94 - impactVib * 0.7;
          pose.armLX = -0.78 + impactVib * 0.75;
          pose.armLY = -0.24;
          pose.foreLX = -0.92;
        } else {
          // 5) Stand up tall, step clear & punch right arm high signaling WHEEL OK!
          const sigU = THREE.MathUtils.smoothstep((cp - 0.88) / 0.12, 0, 1);
          targetX = sign * THREE.MathUtils.lerp(1.66, 1.88, sigU);
          targetZ = hubZ - 0.04;
          pose.crouch = THREE.MathUtils.lerp(0.92, 0, sigU);
          pose.stagger = THREE.MathUtils.lerp(sign * 0.82, sign * 0.28, sigU);
          pose.pelvisYaw = THREE.MathUtils.lerp(sign * 0.18, 0, sigU);
          pose.torsoPitch = THREE.MathUtils.lerp(0.68, -0.04, sigU);
          pose.torsoYaw = THREE.MathUtils.lerp(sign * 0.15, -sign * 0.1, sigU);
          pose.headPitch = THREE.MathUtils.lerp(0.18, -0.08, sigU);
          pose.headYaw = sign * -0.18 * sigU;
          pose.armRX = THREE.MathUtils.lerp(-0.84, -2.65, sigU);
          pose.armRZ = THREE.MathUtils.lerp(0.04, 0.24, sigU);
          pose.foreRX = THREE.MathUtils.lerp(-0.94, -0.14, sigU);
          pose.armLX = THREE.MathUtils.lerp(-0.78, -0.18, sigU);
          pose.foreLX = THREE.MathUtils.lerp(-0.92, -0.28, sigU);
        }
      } else if (phase === 'exiting') {
        targetX = sign * 1.94;
        targetZ = hubZ - 0.08;
        targetRotY = sign < 0 ? Math.PI * 0.35 : -Math.PI * 0.35;
        pose.crouch = 0.04;
        pose.stagger = sign * 0.28;
        pose.torsoPitch = -0.03;
        pose.headPitch = -0.06;
        pose.headYaw = sign * -0.25; // Watching car accelerate out
        pose.armRX = -2.45 + Math.sin(timeSec * 7.2 + idx) * 0.14;
        pose.armRZ = 0.22;
        pose.foreRX = -0.22;
        pose.armLX = -0.14;
        pose.foreLX = -0.28;
      } else {
        pose.crouch = 0.08;
        pose.stagger = sign * 0.32;
        pose.armRX = -0.22 + breathe * 0.03;
        pose.foreRX = -0.44;
        pose.armLX = -0.12 - breathe * 0.03;
        pose.foreLX = -0.28;
      }
    } else if (prop === 'tire_carrier' && cornerIdx >= 0) {
      const [hubX, , hubZ] = tireSlots[cornerIdx];
      const sign = hubX < 0 ? -1 : 1;
      const cp = isServicing ? getPitCornerProgress(p, cornerIdx) : 0;
      armsLockedToTask = true;

      if (phase === 'entering' || isJacking) {
        targetX = sign * 2.04;
        targetZ = hubZ + 0.54;
        targetRotY = sign < 0 ? Math.PI * 0.62 : -Math.PI * 0.62;
        pose.crouch = isJacking ? 0.12 + 0.18 * jProg : 0.14;
        pose.stagger = sign * 0.42;
        pose.torsoPitch = 0.12;
        pose.armLX = -0.92;
        pose.armLY = -0.24;
        pose.armLZ = -0.16;
        pose.foreLX = -0.64;
        pose.foreLY = 0.14;
        pose.armRX = -0.92;
        pose.armRY = 0.24;
        pose.armRZ = 0.16;
        pose.foreRX = -0.64;
        pose.foreRY = -0.14;
      } else if (isServicing) {
        if (cp < 0.38) {
          // Wait poised forward cradling new wheel with bent knees
          targetX = sign * 1.96;
          targetZ = hubZ + 0.52;
          targetRotY = sign < 0 ? Math.PI * 0.58 : -Math.PI * 0.58;
          pose.crouch = 0.34;
          pose.stagger = -sign * 0.48;
          pose.torsoPitch = 0.20;
          pose.headYaw = sign * 0.22;
          pose.armLX = -0.96;
          pose.armLY = -0.24;
          pose.armLZ = -0.14;
          pose.foreLX = -0.66;
          pose.foreLY = 0.14;
          pose.armRX = -0.96;
          pose.armRY = 0.24;
          pose.armRZ = 0.14;
          pose.foreRX = -0.66;
          pose.foreRY = -0.14;
        } else if (cp < 0.70) {
          // Step into wheel slot, drop into squat lunge & push new tire cleanly onto hub
          const moveIn = THREE.MathUtils.smoothstep((cp - 0.38) / 0.18, 0, 1);
          const pushIn = THREE.MathUtils.smoothstep((cp - 0.54) / 0.16, 0, 1);
          targetX = sign * THREE.MathUtils.lerp(1.96, 1.56, moveIn);
          targetZ = THREE.MathUtils.lerp(hubZ + 0.52, hubZ + 0.08, moveIn);
          targetRotY = sign < 0 ? THREE.MathUtils.lerp(Math.PI * 0.58, Math.PI * 0.5, moveIn) : THREE.MathUtils.lerp(-Math.PI * 0.58, -Math.PI * 0.5, moveIn);
          pose.crouch = THREE.MathUtils.lerp(0.34, 0.88, moveIn);
          pose.stagger = -sign * THREE.MathUtils.lerp(0.48, 0.74, moveIn);
          pose.pelvisYaw = -sign * 0.12 * moveIn;
          pose.torsoPitch = THREE.MathUtils.lerp(0.20, 0.64, moveIn) + pushIn * 0.08;
          pose.headPitch = 0.18;
          pose.headYaw = 0;
          pose.armLX = THREE.MathUtils.lerp(-0.96, -1.06 - pushIn * 0.12, moveIn);
          pose.armLY = -0.22 + pushIn * 0.1;
          pose.armLZ = -0.16 - pushIn * 0.08;
          pose.foreLX = THREE.MathUtils.lerp(-0.66, -0.36, pushIn);
          pose.foreLY = 0.14;
          pose.armRX = THREE.MathUtils.lerp(-0.96, -1.06 - pushIn * 0.12, moveIn);
          pose.armRY = 0.22 - pushIn * 0.1;
          pose.armRZ = 0.16 + pushIn * 0.08;
          pose.foreRX = THREE.MathUtils.lerp(-0.66, -0.36, pushIn);
          pose.foreRY = -0.14;
        } else if (cp < 0.90) {
          // Release wheel & step smartly back out of gunner's lane
          const backU = THREE.MathUtils.smoothstep((cp - 0.70) / 0.16, 0, 1);
          targetX = sign * THREE.MathUtils.lerp(1.56, 2.08, backU);
          targetZ = THREE.MathUtils.lerp(hubZ + 0.08, hubZ + 0.58, backU);
          targetRotY = sign < 0 ? Math.PI * 0.58 : -Math.PI * 0.58;
          pose.crouch = THREE.MathUtils.lerp(0.88, 0.08, backU);
          pose.stagger = -sign * THREE.MathUtils.lerp(0.74, 0.30, backU);
          pose.torsoPitch = THREE.MathUtils.lerp(0.68, 0.06, backU);
          pose.armLX = THREE.MathUtils.lerp(-1.10, -0.16, backU);
          pose.foreLX = THREE.MathUtils.lerp(-0.36, -0.26, backU);
          pose.armRX = THREE.MathUtils.lerp(-1.10, -0.16, backU);
          pose.foreRX = THREE.MathUtils.lerp(-0.36, -0.26, backU);
          armsLockedToTask = backU < 0.35;
        } else {
          armsLockedToTask = false;
          targetX = sign * 2.12;
          targetZ = hubZ + 0.62;
          pose.crouch = 0.04;
          pose.stagger = sign * 0.25;
          pose.torsoPitch = 0.02;
          pose.armRX = -2.35;
          pose.armRZ = 0.18;
          pose.foreRX = -0.24;
        }
      } else if (phase === 'exiting') {
        armsLockedToTask = false;
        targetX = sign * 2.15;
        targetZ = hubZ + 0.65;
        pose.crouch = 0.04;
        pose.armRX = -2.15 + Math.sin(timeSec * 6.2 + idx) * 0.12;
        pose.armRZ = 0.18;
        pose.foreRX = -0.24;
      } else {
        pose.crouch = 0.14;
        pose.stagger = sign * 0.35;
        pose.torsoPitch = 0.08 + breathe * 0.015;
        pose.armLX = -0.88;
        pose.armLY = -0.24;
        pose.armLZ = -0.16;
        pose.foreLX = -0.64;
        pose.foreLY = 0.14;
        pose.armRX = -0.88;
        pose.armRY = 0.24;
        pose.armRZ = 0.16;
        pose.foreRX = -0.64;
        pose.foreRY = -0.14;
      }
    } else if (prop === 'jack_crew') {
      armsLockedToTask = true;
      if (phase === 'entering') {
        targetX = 0.14;
        targetZ = 3.45;
        pose.crouch = 0.26;
        pose.stagger = 0.62;
        pose.torsoPitch = 0.24;
        pose.armLX = -0.84;
        pose.foreLX = -0.48;
        pose.armRX = -0.84;
        pose.foreRX = -0.48;
      } else if (isJacking) {
        // Athletic full-body lever drop onto front jack
        targetX = 0.14;
        targetZ = 3.42;
        pose.crouch = THREE.MathUtils.lerp(0.26, 0.70, jProg);
        pose.stagger = THREE.MathUtils.lerp(0.62, 0.85, jProg);
        pose.pelvisYaw = 0.12 * jProg;
        pose.torsoPitch = THREE.MathUtils.lerp(0.24, 0.56, jProg);
        pose.headPitch = 0.12;
        pose.armLX = THREE.MathUtils.lerp(-0.84, -1.06, jProg);
        pose.foreLX = THREE.MathUtils.lerp(-0.48, -0.42, jProg);
        pose.armRX = THREE.MathUtils.lerp(-0.84, -1.06, jProg);
        pose.foreRX = THREE.MathUtils.lerp(-0.48, -0.42, jProg);
      } else if (isServicing) {
        if (p < 0.80) {
          targetX = 0.14;
          targetZ = 3.42;
          pose.crouch = 0.70;
          pose.stagger = 0.82;
          pose.pelvisYaw = 0.10;
          pose.torsoPitch = 0.56 + breathe * 0.015;
          pose.headPitch = 0.08;
          pose.headYaw = Math.sin(timeSec * 3.8) * 0.22; // Watching left & right wheel gunners
          pose.armLX = -1.06;
          pose.foreLX = -0.42;
          pose.armRX = -1.06;
          pose.foreRX = -0.42;
        } else {
          // Snap jack down & step briskly clear of front wing
          const releaseU = THREE.MathUtils.smoothstep((p - 0.80) / 0.12, 0, 1);
          const clearU = THREE.MathUtils.smoothstep((p - 0.85) / 0.15, 0, 1);
          targetX = THREE.MathUtils.lerp(0.14, -1.45, clearU);
          targetZ = THREE.MathUtils.lerp(3.42, 3.25, clearU);
          targetRotY = THREE.MathUtils.lerp(Math.PI, Math.PI * 0.72, clearU);
          pose.crouch = THREE.MathUtils.lerp(0.70, 0.05, releaseU);
          pose.stagger = THREE.MathUtils.lerp(0.82, 0.35, releaseU);
          pose.torsoPitch = THREE.MathUtils.lerp(0.56, 0.04, releaseU);
          pose.armLX = THREE.MathUtils.lerp(-1.06, -0.35, releaseU);
          pose.foreLX = -0.32;
          pose.armRX = THREE.MathUtils.lerp(-1.06, -0.35, releaseU);
          pose.foreRX = -0.32;
        }
      } else if (phase === 'exiting') {
        armsLockedToTask = false;
        targetX = -1.85;
        targetZ = 3.2;
        targetRotY = Math.PI * 0.65;
        pose.crouch = 0.04;
        pose.stagger = 0.3;
        pose.armRX = -1.95 + Math.sin(timeSec * 6.0) * 0.1;
        pose.armRZ = 0.2;
        pose.foreRX = -0.25;
      } else {
        pose.crouch = 0.10;
        pose.stagger = 0.45;
        pose.armLX = -0.60;
        pose.foreLX = -0.46;
        pose.armRX = -0.60;
        pose.foreRX = -0.46;
      }
    } else if (prop === 'rear_jack') {
      armsLockedToTask = true;
      if (phase === 'entering') {
        targetX = -0.14;
        targetZ = -3.18;
        pose.crouch = 0.26;
        pose.stagger = -0.62;
        pose.torsoPitch = 0.24;
        pose.armLX = -0.84;
        pose.foreLX = -0.48;
        pose.armRX = -0.84;
        pose.foreRX = -0.48;
      } else if (isJacking) {
        targetX = -0.14;
        targetZ = -3.15;
        pose.crouch = THREE.MathUtils.lerp(0.26, 0.70, jProg);
        pose.stagger = THREE.MathUtils.lerp(-0.62, -0.85, jProg);
        pose.pelvisYaw = -0.12 * jProg;
        pose.torsoPitch = THREE.MathUtils.lerp(0.24, 0.56, jProg);
        pose.headPitch = 0.12;
        pose.armLX = THREE.MathUtils.lerp(-0.84, -1.06, jProg);
        pose.foreLX = -0.44;
        pose.armRX = THREE.MathUtils.lerp(-0.84, -1.06, jProg);
        pose.foreRX = -0.44;
      } else if (isServicing) {
        if (p < 0.80) {
          targetX = -0.14;
          targetZ = -3.15;
          pose.crouch = 0.70;
          pose.stagger = -0.82;
          pose.torsoPitch = 0.56 + breathe * 0.015;
          pose.headYaw = Math.sin(timeSec * 3.6 + 1) * 0.2;
          pose.armLX = -1.06;
          pose.foreLX = -0.44;
          pose.armRX = -1.06;
          pose.foreRX = -0.44;
        } else {
          const releaseU = THREE.MathUtils.smoothstep((p - 0.80) / 0.12, 0, 1);
          const clearU = THREE.MathUtils.smoothstep((p - 0.85) / 0.15, 0, 1);
          targetX = THREE.MathUtils.lerp(-0.14, 0.95, clearU);
          targetZ = THREE.MathUtils.lerp(-3.15, -3.22, clearU);
          pose.crouch = THREE.MathUtils.lerp(0.70, 0.05, releaseU);
          pose.stagger = THREE.MathUtils.lerp(-0.82, -0.32, releaseU);
          pose.torsoPitch = THREE.MathUtils.lerp(0.56, 0.04, releaseU);
          pose.armLX = THREE.MathUtils.lerp(-1.06, -0.35, releaseU);
          pose.foreLX = -0.32;
          pose.armRX = THREE.MathUtils.lerp(-1.06, -0.35, releaseU);
          pose.foreRX = -0.32;
        }
      } else if (phase === 'exiting') {
        armsLockedToTask = false;
        targetX = 1.05;
        targetZ = -3.25;
        pose.crouch = 0.04;
        pose.armRX = -0.25;
      } else {
        pose.crouch = 0.10;
        pose.stagger = -0.45;
        pose.armLX = -0.60;
        pose.foreLX = -0.46;
        pose.armRX = -0.60;
        pose.foreRX = -0.46;
      }
    } else if (prop === 'lollipop') {
      armsLockedToTask = true;
      if (isJacking || (isServicing && p < 0.90)) {
        targetX = -1.42;
        targetZ = 2.08;
        pose.crouch = 0.18;
        pose.stagger = 0.45;
        pose.torsoPitch = 0.12;
        pose.headYaw = -0.24 + Math.sin(timeSec * 3.1) * 0.14; // Scanning corner gunners & pit exit
        pose.armLX = -0.96;
        pose.foreLX = -0.58;
        pose.armRX = -0.96;
        pose.foreRX = -0.58;
      } else if ((isServicing && p >= 0.90) || phase === 'exiting') {
        targetX = -1.78;
        targetZ = 2.22;
        pose.crouch = 0.02;
        pose.stagger = 0.3;
        pose.torsoPitch = -0.02;
        pose.headYaw = -0.32;
        pose.armLX = -1.88;
        pose.foreLX = -0.22;
        pose.armRX = -1.88;
        pose.foreRX = -0.22;
      } else {
        pose.crouch = 0.08;
        pose.stagger = 0.35;
        pose.armLX = -0.76;
        pose.foreLX = -0.46;
        pose.armRX = -0.76;
        pose.foreRX = -0.46;
      }
    }

    m.position.x = THREE.MathUtils.damp(m.position.x, targetX, 14, dt);
    m.position.z = THREE.MathUtils.damp(m.position.z, targetZ, 14, dt);
    m.rotation.y = THREE.MathUtils.damp(m.rotation.y, targetRotY, 12, dt);

    // Derive live horizontal ground speed so translational moves step cleanly with real knee/hip gait
    const dxMove = m.position.x - walkState.prevX;
    const dzMove = m.position.z - walkState.prevZ;
    walkState.prevX = m.position.x;
    walkState.prevZ = m.position.z;
    const moveSpeed = Math.hypot(dxMove, dzMove) / Math.max(0.004, dt);
    const targetWalkBlend = moveSpeed > 0.22 ? THREE.MathUtils.clamp((moveSpeed - 0.18) / 1.15, 0, 1) : 0;
    walkState.walkBlend = THREE.MathUtils.damp(walkState.walkBlend, targetWalkBlend, 12, dt);
    if (walkState.walkBlend > 0.02) {
      walkState.walkPhase += dt * THREE.MathUtils.clamp(moveSpeed * 4.4, 5.2, 12.0);
    }
    pose.walkWeight = walkState.walkBlend;
    pose.walkPhase = walkState.walkPhase;
    if (!armsLockedToTask && walkState.walkBlend > 0.08) {
      const armStride = Math.sin(walkState.walkPhase) * 0.38 * walkState.walkBlend;
      pose.armLX -= armStride;
      pose.armRX += armStride;
      pose.foreLX = Math.min(pose.foreLX, -0.35);
      pose.foreRX = Math.min(pose.foreRX, -0.35);
    }

    applyMechanicArticulatedPose(m, pose, dt);
  });

  // Lollipop + Pit Release Light Pod: RED STOP until p >= 0.90, then bright GREEN GO on exit
  const lollipopGo = phase === 'exiting' || (isServicing && p >= 0.90);
  const lollipopVisible = phase !== 'idle';
  rig.lollipopPivot.visible = lollipopVisible;
  const targetLolliRotZ = lollipopGo ? 0.78 : phase === 'entering' ? 0.35 : -0.04;
  rig.lollipopPivot.rotation.z = THREE.MathUtils.damp(
    rig.lollipopPivot.rotation.z,
    targetLolliRotZ,
    16,
    dt
  );
  if (lollipopGo) {
    if (rig.lollipopDiscMat.map !== rig.lollipopGoTex) {
      rig.lollipopDiscMat.map = rig.lollipopGoTex;
      rig.lollipopDiscMat.needsUpdate = true;
    }
    rig.lollipopDiscMat.emissive.set('#16a34a');
    rig.lollipopDiscMat.emissiveIntensity = 0.72;
    rig.pitReleaseStopLampMat.color.set('#450a0a');
    rig.pitReleaseStopLampMat.emissiveIntensity = 0.05;
    rig.pitReleaseGoLampMat.color.set('#22c55e');
    rig.pitReleaseGoLampMat.emissiveIntensity = 2.15;
  } else {
    if (rig.lollipopDiscMat.map !== rig.lollipopStopTex) {
      rig.lollipopDiscMat.map = rig.lollipopStopTex;
      rig.lollipopDiscMat.needsUpdate = true;
    }
    rig.lollipopDiscMat.emissive.set('#dc2626');
    rig.lollipopDiscMat.emissiveIntensity = isWorking ? 0.55 : 0.22;
    rig.pitReleaseStopLampMat.color.set('#dc2626');
    rig.pitReleaseStopLampMat.emissiveIntensity = isWorking || phase === 'entering' ? 1.55 : 0.45;
    rig.pitReleaseGoLampMat.color.set('#14532d');
    rig.pitReleaseGoLampMat.emissiveIntensity = 0.04;
  }

  const targetBoomRotY = isServicing ? -0.44 : 0.35;
  rig.fuelBoom.rotation.y = THREE.MathUtils.damp(rig.fuelBoom.rotation.y, targetBoomRotY, 10, dt);
  const targetBoomX = isServicing ? -2.28 : -2.5;
  rig.fuelBoom.position.x = THREE.MathUtils.damp(rig.fuelBoom.position.x, targetBoomX, 10, dt);

  // Front & rear jacks lift smoothly during jacking, hold through wheel swaps, drop at p >= 0.80..0.92
  let jackLiftFactor = 0;
  if (isJacking) {
    jackLiftFactor = THREE.MathUtils.smoothstep(jProg, 0.08, 0.95);
  } else if (isServicing) {
    jackLiftFactor = p < 0.80 ? 1 : 1 - THREE.MathUtils.smoothstep((p - 0.80) / 0.12, 0, 1);
  }
  const targetJackRotX = -0.25 * jackLiftFactor;
  rig.frontJack.rotation.x = THREE.MathUtils.damp(rig.frontJack.rotation.x, targetJackRotX, 16, dt);
  const targetFrontJackX =
    phase === 'exiting'
      ? -1.85
      : isServicing && p >= 0.86
      ? THREE.MathUtils.lerp(0, -1.25, (p - 0.86) / 0.14)
      : 0;
  rig.frontJack.position.x = THREE.MathUtils.damp(rig.frontJack.position.x, targetFrontJackX, 14, dt);

  if (rig.rearJack) {
    rig.rearJack.rotation.x = THREE.MathUtils.damp(rig.rearJack.rotation.x, 0.25 * jackLiftFactor, 16, dt);
    rig.rearJack.position.x = THREE.MathUtils.damp(
      rig.rearJack.position.x,
      phase === 'exiting'
        ? 0.95
        : isServicing && p >= 0.86
        ? THREE.MathUtils.lerp(0, 0.8, (p - 0.86) / 0.14)
        : 0,
      14,
      dt
    );
  }

  // Independent per-wheel swap:
  // - Spare (new compound) carried in carrier's hands & seated onto hub during cp 0.38..0.70
  // - Removed (old compound) pulled off & dropped under gravity + gentle ground bounce + short roll (y >= 0.38)
  const tireRadius = 0.38;
  rig.spareTires.forEach((tire, idx) => {
    const [hubX, hubY, hubZ] = tireSlots[idx] || [0, tireRadius, 0];
    const sign = hubX < 0 ? -1 : 1;
    const cp = isServicing ? getPitCornerProgress(p, idx) : 0;
    let targetX = sign * 1.92;
    let targetY = 0.74;
    let targetZ = hubZ + 0.52;
    let visible = true;

    if (phase === 'entering' || isJacking) {
      targetX = sign * 1.88;
      targetY = 0.74 - 0.08 * jProg;
      targetZ = hubZ + 0.5;
    } else if (isServicing) {
      if (cp < 0.38) {
        // Carried in carrier mechanic's hands waiting forward of hub
        targetX = sign * 1.78;
        targetY = 0.66;
        targetZ = hubZ + 0.46;
      } else if (cp < 0.54) {
        // Carrier squats & swings new tire into hub alignment
        const carryU = THREE.MathUtils.smoothstep((cp - 0.38) / 0.16, 0, 1);
        targetX = sign * THREE.MathUtils.lerp(1.78, 1.24, carryU);
        targetY = THREE.MathUtils.lerp(0.66, hubY + 0.03, carryU);
        targetZ = THREE.MathUtils.lerp(hubZ + 0.46, hubZ + 0.03, carryU);
      } else if (cp < 0.70) {
        // Mounted smoothly onto the wheel hub
        const seatU = THREE.MathUtils.smoothstep((cp - 0.54) / 0.16, 0, 1);
        targetX = sign * THREE.MathUtils.lerp(1.24, 0.98, seatU);
        targetY = THREE.MathUtils.lerp(hubY + 0.03, hubY, seatU);
        targetZ = THREE.MathUtils.lerp(hubZ + 0.03, hubZ, seatU);
        tire.rotation.x += dt * 3.4;
      } else {
        // Locked on hub; real car wheel takes over visually
        visible = false;
      }
    } else if (phase === 'exiting') {
      visible = false;
    }

    tire.visible = visible;
    tire.position.x = THREE.MathUtils.damp(tire.position.x, targetX, 20, dt);
    tire.position.y = THREE.MathUtils.damp(tire.position.y, targetY, 20, dt);
    tire.position.z = THREE.MathUtils.damp(tire.position.z, targetZ, 20, dt);
  });

  rig.removedTires.forEach((tire, idx) => {
    const [hubX, hubY, hubZ] = tireSlots[idx] || [0, tireRadius, 0];
    const sign = hubX < 0 ? -1 : 1;
    const cp = isServicing ? getPitCornerProgress(p, idx) : 0;
    const wp = rig.wheelPhysics[idx];

    if (isServicing && cp >= 0.22 && cp < 0.96) {
      tire.visible = true;
      if (cp < 0.34) {
        // Gunner pulls old wheel outward off the hub
        const pullU = THREE.MathUtils.smoothstep((cp - 0.22) / 0.12, 0, 1);
        const px = sign * THREE.MathUtils.lerp(0.98, 1.56, pullU);
        const py = hubY + 0.05 * Math.sin(pullU * Math.PI);
        const pz = hubZ - 0.18 * pullU;
        tire.position.set(px, py, pz);
        tire.rotation.z = sign * -0.08 * pullU;
        wp.pos.set(px, py, pz);
        wp.detached = false;
        wp.settled = false;
      } else {
        // Simple wheel physics: drop under gravity, small bounce, short roll (never below ground y=tireRadius)
        if (!wp.detached) {
          wp.detached = true;
          wp.settled = false;
          wp.vel.set(sign * 1.15, 0.35, -0.78);
          wp.angVelX = -5.8;
          wp.wobblePhase = idx * 1.2;
        }
        if (!wp.settled) {
          wp.vel.y -= 9.81 * dt;
          wp.pos.addScaledVector(wp.vel, dt);

          // Floor collision at pit lane y = 0 -> tire center minimum y = tireRadius (0.38)
          if (wp.pos.y <= tireRadius) {
            wp.pos.y = tireRadius;
            if (wp.vel.y < -0.32) {
              wp.vel.y = -wp.vel.y * 0.30;
            } else {
              wp.vel.y = 0;
            }
            const groundDrag = Math.exp(-5.4 * dt);
            wp.vel.x *= groundDrag;
            wp.vel.z *= groundDrag;
            wp.angVelX *= groundDrag;
            if (Math.abs(wp.vel.x) + Math.abs(wp.vel.z) + Math.abs(wp.vel.y) < 0.04) {
              wp.vel.set(0, 0, 0);
              wp.angVelX = 0;
              wp.settled = true;
            }
          } else {
            const airDrag = Math.exp(-0.8 * dt);
            wp.vel.x *= airDrag;
            wp.vel.z *= airDrag;
          }

          tire.rotation.x += wp.angVelX * dt;
          tire.rotation.z = THREE.MathUtils.damp(
            tire.rotation.z,
            sign * -0.06 * Math.min(1, wp.vel.length()),
            8,
            dt
          );
        }
        tire.position.copy(wp.pos);
      }
    } else {
      tire.visible = false;
      tire.position.set(hubX, hubY, hubZ);
      tire.rotation.set(0, 0, 0);
      wp.pos.set(hubX, hubY, hubZ);
      wp.detached = false;
      wp.settled = false;
    }
  });
}

export interface StartMarshalRig {
  group: THREE.Group;
  personRoot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  headGroup: THREE.Group;
  flagMesh: THREE.Mesh;
  flagMat: THREE.MeshStandardMaterial;
  checkeredTex: THREE.CanvasTexture;
}

export function buildStartMarshal3D(): StartMarshalRig {
  const group = new THREE.Group();

  // Raised trackside starter platform with safety railing
  const platGeo = new THREE.BoxGeometry(2.1, 1.05, 1.9);
  const platMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.65, metalness: 0.25 });
  const platform = new THREE.Mesh(platGeo, platMat);
  platform.position.y = 0.525;
  platform.castShadow = true;
  platform.receiveShadow = true;
  group.add(platform);

  const railMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.42, metalness: 0.36 });
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.07, 0.07), railMat);
  topRail.position.set(0, 1.92, 0.9);
  const railPostL = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.9, 8), railMat);
  railPostL.position.set(-1.0, 1.48, 0.9);
  const railPostR = railPostL.clone();
  railPostR.position.set(1.0, 1.48, 0.9);
  group.add(topRail, railPostL, railPostR);

  const ckCanvas = document.createElement('canvas');
  ckCanvas.width = 128;
  ckCanvas.height = 96;
  const ctx = ckCanvas.getContext('2d')!;
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 8; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#0f172a';
      ctx.fillRect(c * 16, r * 16, 16, 16);
    }
  }
  const checkeredTex = new THREE.CanvasTexture(ckCanvas);
  checkeredTex.colorSpace = THREE.SRGBColorSpace;

  const flagMat = new THREE.MeshStandardMaterial({
    color: '#22c55e',
    roughness: 0.45,
    side: THREE.DoubleSide,
  });
  const flagMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.56, 6, 3), flagMat);

  const marshalGlbCheck = shouldUseGlbForCharacter({
    characterRole: 'marshal',
    isHeroPilot: false,
    isBackgroundStatic: true,
  });
  let glbMarshal: ReturnType<typeof createCrewGlbPersonRig> = null;
  if (!marshalGlbCheck.allowed) {
    logPilotFallback(
      'buildStartMarshal3D',
      marshalGlbCheck.reason || 'desativado pelo perfil móvel'
    );
  } else if (!getCachedCharacterGlb('marshal')) {
    logPilotFallback('buildStartMarshal3D', getCharacterGlbLoadFailureReason('marshal'));
  } else {
    glbMarshal = createCrewGlbPersonRig({
        characterRole: 'marshal',
        role: 'mechanic_pit_vest',
        animState: 'idle',
        seed: 701,
        helmetOn: false,
        suitColor: '#f97316',
        secondaryColor: '#bef264',
        pantsColor: '#0f172a',
        skinTone: '#d99b72',
        hairStyle: 'short',
        hairColor: '#292524',
        hasCap: true,
        hasHeadset: true,
        textureDim: 256,
        headFactory: (d) =>
          buildRealisticHumanHead({
            skinTone: d.skinTone,
            hairStyle: d.hairStyle,
            hairColor: d.hairColor,
            seed: 701,
          }),
      });
  }
  if (marshalGlbCheck.allowed && getCachedCharacterGlb('marshal') && !glbMarshal) {
    logPilotFallback('buildStartMarshal3D', 'createCrewGlbPersonRig retornou null');
  }

  if (glbMarshal) {
    glbMarshal.root.position.set(0, 1.05, 0.05);
    group.add(glbMarshal.root);

    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 1.35, 8),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.55, roughness: 0.36 })
    );
    pole.position.set(0.04, -0.02, 0.24);
    pole.rotation.x = 0.42;
    glbMarshal.armR.add(pole);

    flagMesh.position.set(0.04, 0.38, 0.64);
    flagMesh.rotation.y = Math.PI / 2;
    glbMarshal.armR.add(flagMesh);

    return {
      group,
      personRoot: glbMarshal.root,
      rightArmPivot: glbMarshal.armR,
      leftArmPivot: glbMarshal.armL,
      headGroup: glbMarshal.head,
      flagMesh,
      flagMat,
      checkeredTex,
    };
  }

  // Realistic Human Race Starter Marshal on platform (y = 1.05) w/ 3-level LOD & fallback
  const person = new THREE.Group();
  person.position.set(0, 1.05, 0.05);
  group.add(person);

  const pantsMat = new THREE.MeshStandardMaterial({
    color: '#0f172a',
    normalMap: sharedSuitFabricDetails.normalMap,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughnessMap: sharedSuitFabricDetails.roughnessMap,
    roughness: 0.72,
  });
  const vestMat = new THREE.MeshStandardMaterial({
    color: '#f97316',
    normalMap: sharedSuitFabricDetails.normalMap,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughnessMap: sharedSuitFabricDetails.roughnessMap,
    roughness: 0.52,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: '#bef264',
    emissive: '#4d7c0f',
    emissiveIntensity: 0.26,
    roughness: 0.38,
  });
  const bootMat = new THREE.MeshStandardMaterial({ color: '#090d16', roughness: 0.64 });
  const headsetMat = new THREE.MeshStandardMaterial({ color: '#020617', roughness: 0.42, metalness: 0.35 });

  const leftArmPivot = new THREE.Group();
  leftArmPivot.name = 'armL';
  leftArmPivot.position.set(-0.24, 1.31, 0);
  const rightArmPivot = new THREE.Group();
  rightArmPivot.name = 'armR';
  rightArmPivot.position.set(0.24, 1.31, 0);

  let headGroup: THREE.Group;
  try {
    const pack = getSculptedCharacterGeoPack();
    const highObjs: THREE.Object3D[] = [];
    const medObjs: THREE.Object3D[] = [];
    const lowObjs: THREE.Object3D[] = [];

    [-0.11, 0.11].forEach((lx) => {
      const thighH = new THREE.Mesh(pack.thighHigh, pantsMat);
      thighH.position.set(lx, 0.64, 0);
      thighH.castShadow = true;
      const kneeCapH = new THREE.Mesh(pack.jointCapHigh, pantsMat);
      kneeCapH.scale.set(0.068, 0.064, 0.068);
      kneeCapH.position.set(lx, 0.46, 0.005);
      const calfH = new THREE.Mesh(pack.calfHigh, pantsMat);
      calfH.position.set(lx, 0.28, -0.005);
      calfH.castShadow = true;
      const bootH = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.11, 8, 24), bootMat);
      bootH.rotation.x = Math.PI / 2;
      bootH.position.set(lx, 0.08, 0.05);

      const thighM = new THREE.Mesh(pack.thighMed, pantsMat);
      thighM.position.set(lx, 0.64, 0);
      thighM.castShadow = true;
      const kneeCapM = new THREE.Mesh(pack.jointCapMed, pantsMat);
      kneeCapM.scale.copy(kneeCapH.scale);
      kneeCapM.position.copy(kneeCapH.position);
      const calfM = new THREE.Mesh(pack.calfMed, pantsMat);
      calfM.position.set(lx, 0.28, -0.005);
      calfM.castShadow = true;
      const bootM = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.11, 4, 10), bootMat);
      bootM.rotation.x = Math.PI / 2;
      bootM.position.set(lx, 0.08, 0.05);

      const thighL = new THREE.Mesh(pack.thighLow, pantsMat);
      thighL.position.set(lx, 0.64, 0);
      const calfL = new THREE.Mesh(pack.calfLow, pantsMat);
      calfL.position.set(lx, 0.28, -0.005);
      const bootL = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.095, 0.22), bootMat);
      bootL.position.set(lx, 0.07, 0.048);

      highObjs.push(thighH, kneeCapH, calfH, bootH);
      medObjs.push(thighM, kneeCapM, calfM, bootM);
      lowObjs.push(thighL, calfL, bootL);
      person.add(thighH, kneeCapH, calfH, bootH, thighM, kneeCapM, calfM, bootM, thighL, calfL, bootL);
    });

    const torsoH = new THREE.Mesh(pack.torsoStandHigh, vestMat);
    torsoH.position.set(0, 1.12, 0);
    torsoH.castShadow = true;
    const torsoM = new THREE.Mesh(pack.torsoStandMed, vestMat);
    torsoM.position.set(0, 1.12, 0);
    torsoM.castShadow = true;
    const torsoL = new THREE.Mesh(pack.torsoStandLow, vestMat);
    torsoL.position.set(0, 1.12, 0);
    person.add(torsoH, torsoM, torsoL);

    const reflector1 = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.066, 0.27), stripeMat);
    reflector1.position.set(0, 1.18, 0);
    const reflector2 = reflector1.clone();
    reflector2.position.set(0, 1.00, 0);
    person.add(reflector1, reflector2);
    highObjs.push(torsoH, reflector1, reflector2);
    medObjs.push(torsoM);
    lowObjs.push(torsoL);

    headGroup = buildRealisticHumanHead({
      skinTone: '#d99b72',
      hairStyle: 'short',
      hairColor: '#292524',
      seed: 701,
    });
    headGroup.position.set(0, 1.56, 0);
    const ht = headGroup.userData.headLodTiers as
      | { high?: THREE.Object3D; medium?: THREE.Object3D; low?: THREE.Object3D }
      | undefined;
    if (ht?.high) highObjs.push(ht.high);
    if (ht?.medium) medObjs.push(ht.medium);
    if (ht?.low) lowObjs.push(ht.low);

    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.090, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.54),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.5 })
    );
    cap.scale.set(0.94, 1.0, 1.15);
    cap.position.set(0, 0.078, -0.004);
    const visorBrim = new THREE.Mesh(
      new THREE.BoxGeometry(0.138, 0.012, 0.084),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.4 })
    );
    visorBrim.position.set(0, 0.088, 0.096);
    const earL = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.030, 0.025, 24), headsetMat);
    earL.rotation.z = Math.PI / 2;
    earL.position.set(-0.088, 0.036, -0.008);
    const earR = earL.clone();
    earR.position.set(0.088, 0.036, -0.008);
    headGroup.add(cap, visorBrim, earL, earR);
    highObjs.push(cap, visorBrim, earL, earR);
    person.add(headGroup);

    // Left Arm (24-seg High / 12-seg Med / 6-seg Low + elbow + 5-finger hand)
    const lDeltoidH = new THREE.Mesh(pack.jointCapHigh, vestMat);
    lDeltoidH.scale.setScalar(0.062);
    const lDeltoidM = new THREE.Mesh(pack.jointCapMed, vestMat);
    lDeltoidM.scale.setScalar(0.062);
    const lUpperH = new THREE.Mesh(pack.upperArmHigh, vestMat);
    lUpperH.position.set(0, -0.14, 0.02);
    const lElbowH = new THREE.Mesh(pack.jointCapHigh, vestMat);
    lElbowH.scale.setScalar(0.048);
    lElbowH.position.set(0, -0.26, 0.025);
    const lElbowM = new THREE.Mesh(pack.jointCapMed, vestMat);
    lElbowM.scale.setScalar(0.048);
    lElbowM.position.copy(lElbowH.position);
    const lForeH = new THREE.Mesh(pack.forearmHigh, vestMat);
    lForeH.position.set(0, -0.38, 0.035);

    const lUpperM = new THREE.Mesh(pack.upperArmMed, vestMat);
    lUpperM.position.copy(lUpperH.position);
    const lForeM = new THREE.Mesh(pack.forearmMed, vestMat);
    lForeM.position.copy(lForeH.position);
    const lUpperL = new THREE.Mesh(pack.upperArmLow, vestMat);
    lUpperL.position.copy(lUpperH.position);
    const lForeL = new THREE.Mesh(pack.forearmLow, vestMat);
    lForeL.position.copy(lForeH.position);

    const lHandParts = buildSculptedHandLodParts({
      side: -1,
      material: bootMat,
      fingerCurlX: 0.35,
      pointDown: true,
    });
    lHandParts.group.position.set(0, -0.50, 0.045);
    leftArmPivot.add(
      lDeltoidH,
      lDeltoidM,
      lUpperH,
      lElbowH,
      lElbowM,
      lForeH,
      lUpperM,
      lForeM,
      lUpperL,
      lForeL,
      lHandParts.group
    );
    highObjs.push(lDeltoidH, lUpperH, lElbowH, lForeH, ...lHandParts.highObjs);
    medObjs.push(lDeltoidM, lUpperM, lElbowM, lForeM, ...lHandParts.medObjs);
    lowObjs.push(lUpperL, lForeL, ...lHandParts.lowObjs);
    person.add(leftArmPivot);

    // Right Arm (holding flag pole + 5-finger gripping hand)
    const rDeltoidH = new THREE.Mesh(pack.jointCapHigh, vestMat);
    rDeltoidH.scale.setScalar(0.062);
    const rDeltoidM = new THREE.Mesh(pack.jointCapMed, vestMat);
    rDeltoidM.scale.setScalar(0.062);
    const rUpperH = new THREE.Mesh(pack.upperArmHigh, vestMat);
    rUpperH.position.set(0.02, -0.11, 0.06);
    rUpperH.rotation.x = -0.55;
    const rElbowH = new THREE.Mesh(pack.jointCapHigh, vestMat);
    rElbowH.scale.setScalar(0.048);
    rElbowH.position.set(0.035, -0.20, 0.14);
    const rElbowM = new THREE.Mesh(pack.jointCapMed, vestMat);
    rElbowM.scale.setScalar(0.048);
    rElbowM.position.copy(rElbowH.position);
    const rForeH = new THREE.Mesh(pack.forearmHigh, vestMat);
    rForeH.position.set(0.045, -0.26, 0.22);
    rForeH.rotation.x = -0.85;

    const rUpperM = new THREE.Mesh(pack.upperArmMed, vestMat);
    rUpperM.position.copy(rUpperH.position);
    rUpperM.rotation.copy(rUpperH.rotation);
    const rForeM = new THREE.Mesh(pack.forearmMed, vestMat);
    rForeM.position.copy(rForeH.position);
    rForeM.rotation.copy(rForeH.rotation);
    const rUpperL = new THREE.Mesh(pack.upperArmLow, vestMat);
    rUpperL.position.copy(rUpperH.position);
    rUpperL.rotation.copy(rUpperH.rotation);
    const rForeL = new THREE.Mesh(pack.forearmLow, vestMat);
    rForeL.position.copy(rForeH.position);
    rForeL.rotation.copy(rForeH.rotation);

    const rHandParts = buildSculptedHandLodParts({
      side: 1,
      material: bootMat,
      fingerCurlX: 0.95,
      pointDown: false,
    });
    rHandParts.group.position.set(0.05, -0.32, 0.30);
    rHandParts.group.rotation.x = 0.85;
    rightArmPivot.add(
      rDeltoidH,
      rDeltoidM,
      rUpperH,
      rElbowH,
      rElbowM,
      rForeH,
      rUpperM,
      rForeM,
      rUpperL,
      rForeL,
      rHandParts.group
    );
    highObjs.push(rDeltoidH, rUpperH, rElbowH, rForeH, ...rHandParts.highObjs);
    medObjs.push(rDeltoidM, rUpperM, rElbowM, rForeM, ...rHandParts.medObjs);
    lowObjs.push(rUpperL, rForeL, ...rHandParts.lowObjs);

    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 1.35, 24),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.55, roughness: 0.36 })
    );
    pole.position.set(0.06, 0.18, 0.34);
    pole.rotation.x = 0.35;
    rightArmPivot.add(pole);

    flagMesh.position.set(0.06, 0.6, 0.72);
    flagMesh.rotation.y = Math.PI / 2;
    rightArmPivot.add(flagMesh);
    person.add(rightArmPivot);

    registerCharacterLod({
      root: person,
      tiers: { high: highObjs, medium: medObjs, low: lowObjs },
      triCounts: {
        high: countObjectsTriangles(highObjs),
        medium: countObjectsTriangles(medObjs),
        low: countObjectsTriangles(lowObjs),
      },
      minTier: 'medium',
    });
  } catch {
    // Connected anatomical marshal fallback
    person.clear();
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.16, 0.15, 10), pantsMat);
    belt.scale.z = 0.72;
    belt.position.set(0, 0.85, 0);
    person.add(belt);
    [-0.11, 0.11].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.64, 6, 8), pantsMat);
      leg.position.set(lx, 0.45, 0);
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.095, 0.21), new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.75 }));
      boot.position.set(lx, 0.05, 0.04);
      person.add(leg, boot);
    });
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.42, 6, 10), vestMat);
    torso.scale.set(1.04, 1, 0.7);
    torso.position.set(0, 1.12, 0);
    const marshalSkin = new THREE.MeshStandardMaterial({ color: '#d99b72', roughness: 0.6 });
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.066, 0.14, 10), marshalSkin);
    neck.position.set(0, 1.44, 0);
    headGroup = new THREE.Group();
    headGroup.name = 'headGroup';
    headGroup.position.set(0, 1.56, 0);
    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.114, 10, 8), marshalSkin);
    const capMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
      vestMat
    );
    capMesh.position.y = 0.018;
    headGroup.add(headMesh, capMesh);
    leftArmPivot.clear();
    rightArmPivot.clear();
    const la = new THREE.Mesh(new THREE.CapsuleGeometry(0.054, 0.42, 6, 8), vestMat);
    la.position.set(0, -0.23, 0.04);
    leftArmPivot.add(la);
    const ra = new THREE.Mesh(new THREE.CapsuleGeometry(0.054, 0.42, 6, 8), vestMat);
    ra.position.set(0.04, -0.2, 0.14);
    ra.rotation.x = -0.7;
    rightArmPivot.add(ra, flagMesh);
    flagMesh.position.set(0.06, 0.6, 0.72);
    flagMesh.rotation.y = Math.PI / 2;
    person.add(torso, neck, headGroup, leftArmPivot, rightArmPivot);
  }

  return {
    group,
    personRoot: person,
    rightArmPivot,
    leftArmPivot,
    headGroup,
    flagMesh,
    flagMat,
    checkeredTex,
  };
}

export function animateStartMarshal(
  rig: StartMarshalRig,
  mode: 'prep' | 'lights' | 'go' | 'checkered' | 'idle',
  timeSec: number,
  deltaTime: number = 0.016
) {
  const dt = Number.isFinite(deltaTime) ? THREE.MathUtils.clamp(deltaTime, 0.001, 0.08) : 0.016;
  if (rig.personRoot?.userData?.isGlbPilot) {
    animateGlbPilotRig(rig.personRoot, timeSec, {
      dt,
      state: mode === 'go' || mode === 'checkered' ? 'wave' : 'idle',
      controlArms: false,
      controlHead: false,
    });
  }

  let targetRX = -0.15 + Math.sin(timeSec * 2.0) * 0.08;
  let targetRZ = 0.02;
  let targetLX = Math.sin(timeSec * 1.8) * 0.05;
  let targetLZ = 0;
  let targetFlagZ = Math.sin(timeSec * 3.5) * 0.08;
  let targetHeadY = Math.sin(timeSec * 0.9) * 0.12;
  let targetHeadX = 0.02;

  if (mode === 'go') {
    if (rig.flagMat.map) {
      rig.flagMat.map = null;
      rig.flagMat.needsUpdate = true;
    }
    rig.flagMat.color.set('#22c55e');
    targetRX = -1.65 + Math.sin(timeSec * 14) * 0.48;
    targetRZ = -0.3 + Math.cos(timeSec * 14) * 0.25;
    targetLX = -0.6;
    targetLZ = -0.18;
    targetFlagZ = Math.sin(timeSec * 18) * 0.22;
    targetHeadY = Math.sin(timeSec * 2) * 0.08;
    targetHeadX = -0.04;
  } else if (mode === 'checkered') {
    if (rig.flagMat.map !== rig.checkeredTex) {
      rig.flagMat.map = rig.checkeredTex;
      rig.flagMat.color.set('#ffffff');
      rig.flagMat.needsUpdate = true;
    }
    targetRX = -1.52 + Math.sin(timeSec * 11) * 0.55;
    targetRZ = -0.22 + Math.cos(timeSec * 11) * 0.3;
    targetLX = -0.45 + Math.sin(timeSec * 4.5) * 0.1;
    targetLZ = -0.14;
    targetFlagZ = Math.sin(timeSec * 14) * 0.26;
    targetHeadY = Math.sin(timeSec * 3) * 0.14;
    targetHeadX = -0.05;
  } else if (mode === 'lights') {
    if (rig.flagMat.map) {
      rig.flagMat.map = null;
      rig.flagMat.needsUpdate = true;
    }
    rig.flagMat.color.set('#ef4444');
    targetRX = -0.35;
    targetRZ = 0.05;
    targetLX = -1.05; // Arm raised holding grid steady under red lights
    targetLZ = -0.16;
    targetFlagZ = Math.sin(timeSec * 4) * 0.06;
    targetHeadY = Math.sin(timeSec * 1.4) * 0.15;
  } else if (mode === 'prep') {
    if (rig.flagMat.map) {
      rig.flagMat.map = null;
      rig.flagMat.needsUpdate = true;
    }
    rig.flagMat.color.set('#facc15');
    targetRX = -0.5 + Math.sin(timeSec * 3.2) * 0.18;
    targetLX = -0.25 + Math.cos(timeSec * 2.5) * 0.12;
    targetFlagZ = Math.sin(timeSec * 5) * 0.1;
    targetHeadY = Math.sin(timeSec * 1.6) * 0.22;
  } else {
    if (rig.flagMat.map) {
      rig.flagMat.map = null;
      rig.flagMat.needsUpdate = true;
    }
    rig.flagMat.color.set('#22c55e');
  }

  rig.rightArmPivot.rotation.x = THREE.MathUtils.damp(rig.rightArmPivot.rotation.x, targetRX, 12, dt);
  rig.rightArmPivot.rotation.z = THREE.MathUtils.damp(rig.rightArmPivot.rotation.z, targetRZ, 12, dt);
  rig.leftArmPivot.rotation.x = THREE.MathUtils.damp(rig.leftArmPivot.rotation.x, targetLX, 10, dt);
  rig.leftArmPivot.rotation.z = THREE.MathUtils.damp(rig.leftArmPivot.rotation.z, targetLZ, 10, dt);
  rig.flagMesh.rotation.z = THREE.MathUtils.damp(rig.flagMesh.rotation.z, targetFlagZ, 14, dt);
  rig.headGroup.rotation.y = THREE.MathUtils.damp(rig.headGroup.rotation.y, targetHeadY, 9, dt);
  rig.headGroup.rotation.x = THREE.MathUtils.damp(rig.headGroup.rotation.x, targetHeadX, 9, dt);
}
