import * as THREE from 'three';
import { CarCustomization, CharacterDef, CustomDriverProfile } from '../types/game';

export type LiveryEmblemShape =
  | 'chevron'
  | 'crest'
  | 'star'
  | 'wings'
  | 'shield'
  | 'bull'
  | 'leaf'
  | 'diamond'
  | 'turbine'
  | 'bolt';

export type LiveryStripeStyle =
  | 'arrow'
  | 'racing_stripes'
  | 'split'
  | 'classic'
  | 'chevron_80s'
  | 'gold_pinstripe';

export interface TeamLiveryDef {
  id: string;
  teamName: string;
  era: 'modern' | '80s' | '90s';
  colors: {
    primary: string;
    secondary: string;
    accent: string;
  };
  numbers: [string, string];
  sponsors: {
    primary: string;
    secondary: string[];
    tyre: string;
  };
  engine: string;
  emblem: LiveryEmblemShape;
  stripeStyle: LiveryStripeStyle;
}

export const TEAM_LIVERIES: Record<string, TeamLiveryDef> = {
  // ==========================================================
  // MODERN F1 TEAMS (2026 GRID)
  // ==========================================================
  apex_motorsport: {
    id: 'apex_motorsport',
    teamName: 'Apex Motorsport Works',
    era: 'modern',
    colors: { primary: '#0284c7', secondary: '#0f172a', accent: '#38bdf8' },
    numbers: ['7', '24'],
    sponsors: {
      primary: 'APEX QUANTUM',
      secondary: ['TECHCORE', 'AEROX', 'VALVE'],
      tyre: 'P ZERO',
    },
    engine: 'APEX V6 HYBRID',
    emblem: 'chevron',
    stripeStyle: 'arrow',
  },
  brasil_gp_works: {
    id: 'brasil_gp_works',
    teamName: 'Brasil GP Works',
    era: 'modern',
    colors: { primary: '#16a34a', secondary: '#facc15', accent: '#1d4ed8' },
    numbers: ['1', '12'],
    sponsors: {
      primary: 'PETROBRAS GP',
      secondary: ['NACIONAL', 'BRASÍLIA', 'EMBRAER'],
      tyre: 'P ZERO',
    },
    engine: 'BRASIL E-TECH V6',
    emblem: 'star',
    stripeStyle: 'racing_stripes',
  },
  scuderia_rosso: {
    id: 'scuderia_rosso',
    teamName: 'Scuderia Rosso',
    era: 'modern',
    colors: { primary: '#dc2626', secondary: '#facc15', accent: '#f8fafc' },
    numbers: ['16', '55'],
    sponsors: {
      primary: 'ROSSO CORSE',
      secondary: ['SHELL V-POWER', 'VELOCE', 'PISTA'],
      tyre: 'P ZERO',
    },
    engine: 'ROSSO 066 V6',
    emblem: 'shield',
    stripeStyle: 'split',
  },
  silver_arrows: {
    id: 'silver_arrows',
    teamName: 'Silver Arrows GP',
    era: 'modern',
    colors: { primary: '#0f172a', secondary: '#14b8a6', accent: '#cbd5e1' },
    numbers: ['63', '44'],
    sponsors: {
      primary: 'PETRONEX',
      secondary: ['INEOS PRO', 'SILVER LABS', 'SOLARIS'],
      tyre: 'P ZERO',
    },
    engine: 'SILVER M17 V6',
    emblem: 'turbine',
    stripeStyle: 'arrow',
  },
  papaya_works: {
    id: 'papaya_works',
    teamName: 'Papaya Works F1',
    era: 'modern',
    colors: { primary: '#f97316', secondary: '#0f172a', accent: '#38bdf8' },
    numbers: ['4', '81'],
    sponsors: {
      primary: 'PAPAYA CLOUD',
      secondary: ['CHROMEX', 'ANDROID', 'GULF'],
      tyre: 'P ZERO',
    },
    engine: 'PAPAYA HPP V6',
    emblem: 'wings',
    stripeStyle: 'split',
  },
  cobalt_bull: {
    id: 'cobalt_bull',
    teamName: 'Cobalt Bull Racing',
    era: 'modern',
    colors: { primary: '#1e3a8a', secondary: '#ef4444', accent: '#facc15' },
    numbers: ['33', '11'],
    sponsors: {
      primary: 'COBALT ENERGY',
      secondary: ['ORACLE', 'BYBIT', 'MOBIL 1'],
      tyre: 'P ZERO',
    },
    engine: 'COBALT RBPT V6',
    emblem: 'bull',
    stripeStyle: 'arrow',
  },
  emerald_works: {
    id: 'emerald_works',
    teamName: 'Emerald Works GP',
    era: 'modern',
    colors: { primary: '#065f46', secondary: '#84cc16', accent: '#f8fafc' },
    numbers: ['18', '14'],
    sponsors: {
      primary: 'ARAMCO GREEN',
      secondary: ['COGNIZANT', 'VALVOLINE', 'JCB'],
      tyre: 'P ZERO',
    },
    engine: 'EMERALD V6',
    emblem: 'wings',
    stripeStyle: 'racing_stripes',
  },
  azur_alpine: {
    id: 'azur_alpine',
    teamName: 'Azur Motorsport F1',
    era: 'modern',
    colors: { primary: '#2563eb', secondary: '#ec4899', accent: '#f8fafc' },
    numbers: ['10', '31'],
    sponsors: {
      primary: 'AZUR BWT',
      secondary: ['CASTROL', 'MICROSOFT', 'KAPPA'],
      tyre: 'P ZERO',
    },
    engine: 'AZUR RE26 V6',
    emblem: 'diamond',
    stripeStyle: 'split',
  },
  grove_heritage: {
    id: 'grove_heritage',
    teamName: 'Grove Heritage GP',
    era: 'modern',
    colors: { primary: '#1d4ed8', secondary: '#38bdf8', accent: '#f97316' },
    numbers: ['23', '2'],
    sponsors: {
      primary: 'GROVE GULF',
      secondary: ['DURACELL', 'KOMATSU', 'KRAKEN'],
      tyre: 'P ZERO',
    },
    engine: 'GROVE V6 HYBRID',
    emblem: 'crest',
    stripeStyle: 'classic',
  },
  valkyrie_gp: {
    id: 'valkyrie_gp',
    teamName: 'Valkyrie Haas GP',
    era: 'modern',
    colors: { primary: '#f8fafc', secondary: '#dc2626', accent: '#0f172a' },
    numbers: ['20', '27'],
    sponsors: {
      primary: 'VALKYRIE CNC',
      secondary: ['MONEYGRAM', 'CHIPOTLE', 'PALM'],
      tyre: 'P ZERO',
    },
    engine: 'VALKYRIE V6',
    emblem: 'bolt',
    stripeStyle: 'racing_stripes',
  },
  obsidian_sauber: {
    id: 'obsidian_sauber',
    teamName: 'Obsidian Sauber GP',
    era: 'modern',
    colors: { primary: '#111827', secondary: '#22c55e', accent: '#f8fafc' },
    numbers: ['27', '77'],
    sponsors: {
      primary: 'KICK OBSIDIAN',
      secondary: ['STAKE', 'ACRONIS', 'SINGHA'],
      tyre: 'P ZERO',
    },
    engine: 'OBSIDIAN V6',
    emblem: 'diamond',
    stripeStyle: 'arrow',
  },
  veloce_modern: {
    id: 'veloce_modern',
    teamName: 'Veloce Norte GP',
    era: 'modern',
    colors: { primary: '#dc2626', secondary: '#facc15', accent: '#0f172a' },
    numbers: ['18', '22'],
    sponsors: {
      primary: 'VELOCE',
      secondary: ['PIRELLI', 'SUDAMÉRICA', 'BREMBO'],
      tyre: 'P ZERO',
    },
    engine: 'VELOCE V6',
    emblem: 'bolt',
    stripeStyle: 'racing_stripes',
  },
  atlantico_modern: {
    id: 'atlantico_modern',
    teamName: 'Atlântico F1',
    era: 'modern',
    colors: { primary: '#0ea5e9', secondary: '#f8fafc', accent: '#0f172a' },
    numbers: ['25', '26'],
    sponsors: {
      primary: 'ATLÂNTICO',
      secondary: ['OCEANO', 'BRADESCO', 'PETRO'],
      tyre: 'P ZERO',
    },
    engine: 'ATLÂNTICO V6',
    emblem: 'crest',
    stripeStyle: 'arrow',
  },
  pampa_modern: {
    id: 'pampa_modern',
    teamName: 'Pampa Apex F1',
    era: 'modern',
    colors: { primary: '#16a34a', secondary: '#0f172a', accent: '#facc15' },
    numbers: ['21', '29'],
    sponsors: {
      primary: 'PAMPA',
      secondary: ['IPIRANGA', 'SUL AERO', 'TURBO'],
      tyre: 'P ZERO',
    },
    engine: 'PAMPA V6',
    emblem: 'star',
    stripeStyle: 'split',
  },

  // GT & Endurance
  veloce_scuderia: {
    id: 'veloce_scuderia',
    teamName: 'Veloce Scuderia Corse',
    era: 'modern',
    colors: { primary: '#dc2626', secondary: '#facc15', accent: '#f8fafc' },
    numbers: ['51', '52'],
    sponsors: {
      primary: 'VELOCE CORSE',
      secondary: ['SHELL', 'BREMBO', 'PISTA'],
      tyre: 'P ZERO',
    },
    engine: 'VELOCE V8 GT',
    emblem: 'shield',
    stripeStyle: 'racing_stripes',
  },
  solstice_gt: {
    id: 'solstice_gt',
    teamName: 'Solstice Clubsport',
    era: 'modern',
    colors: { primary: '#d97706', secondary: '#1e293b', accent: '#f8fafc' },
    numbers: ['22', '24'],
    sponsors: {
      primary: 'SOLSTICE',
      secondary: ['MOBIL 1', 'BILSTEIN', 'SPARCO'],
      tyre: 'MICHELIN',
    },
    engine: 'SOLSTICE V8',
    emblem: 'crest',
    stripeStyle: 'classic',
  },
  boreal_prototypes: {
    id: 'boreal_prototypes',
    teamName: 'Boreal Prototypes Le Mans',
    era: 'modern',
    colors: { primary: '#0f172a', secondary: '#22c55e', accent: '#f8fafc' },
    numbers: ['8', '7'],
    sponsors: {
      primary: 'BOREAL LMH',
      secondary: ['TOTAL', 'DENSO', 'MICHELIN'],
      tyre: 'MICHELIN',
    },
    engine: 'BOREAL HYBRID',
    emblem: 'turbine',
    stripeStyle: 'arrow',
  },
  apex_endurance: {
    id: 'apex_endurance',
    teamName: 'Apex Endurance Factory',
    era: 'modern',
    colors: { primary: '#1e3a8a', secondary: '#38bdf8', accent: '#f8fafc' },
    numbers: ['10', '11'],
    sponsors: {
      primary: 'APEX ENDURANCE',
      secondary: ['SHELL', 'BOSCH', 'DALLARA'],
      tyre: 'MICHELIN',
    },
    engine: 'APEX LMH V8',
    emblem: 'chevron',
    stripeStyle: 'split',
  },

  // ==========================================================
  // STORY MODE: 1970s / 1980s / 1990s HISTORIC TEAMS
  // ==========================================================
  senna_kart: {
    id: 'senna_kart',
    teamName: 'Kart Brasil Interlagos',
    era: '80s',
    colors: { primary: '#facc15', secondary: '#16a34a', accent: '#1d4ed8' },
    numbers: ['47', '12'],
    sponsors: {
      primary: 'NACIONAL',
      secondary: ['POOL', 'BRASIL', 'INTERLAGOS'],
      tyre: 'VEGA',
    },
    engine: 'PARILLA 100CC',
    emblem: 'star',
    stripeStyle: 'racing_stripes',
  },
  senna_kart_mundial: {
    id: 'senna_kart_mundial',
    teamName: 'DAP Kart Internacional',
    era: '80s',
    colors: { primary: '#16a34a', secondary: '#facc15', accent: '#0284c7' },
    numbers: ['12', '4'],
    sponsors: {
      primary: 'DAP KART',
      secondary: ['NACIONAL', 'CIK-FIA', 'CASTROL'],
      tyre: 'VEGA',
    },
    engine: 'DAP 100CC 2T',
    emblem: 'star',
    stripeStyle: 'racing_stripes',
  },
  senna_ff1600: {
    id: 'senna_ff1600',
    teamName: 'Van Diemen Racing',
    era: '80s',
    colors: { primary: '#facc15', secondary: '#1d4ed8', accent: '#f8fafc' },
    numbers: ['1', '12'],
    sponsors: {
      primary: 'BANERJ',
      secondary: ['RUSSELL', 'SHELL', 'DUNLOP'],
      tyre: 'DUNLOP',
    },
    engine: 'FORD KENT 1600',
    emblem: 'crest',
    stripeStyle: 'racing_stripes',
  },
  senna_f3: {
    id: 'senna_f3',
    teamName: 'West Surrey Racing F3',
    era: '80s',
    colors: { primary: '#f8fafc', secondary: '#dc2626', accent: '#facc15' },
    numbers: ['1', '3'],
    sponsors: {
      primary: 'MARLBORO F3',
      secondary: ['WEST SURREY', 'MOBIL', 'AVON'],
      tyre: 'AVON',
    },
    engine: 'TOYOTA NOVAMOTOR',
    emblem: 'chevron',
    stripeStyle: 'chevron_80s',
  },
  toleman_84: {
    id: 'toleman_84',
    teamName: 'Toleman Motorsport',
    era: '80s',
    colors: { primary: '#f8fafc', secondary: '#1d4ed8', accent: '#dc2626' },
    numbers: ['19', '20'],
    sponsors: {
      primary: 'CANDY',
      secondary: ['SEGAFREDO', 'MAGIRUS', 'NACIONAL'],
      tyre: 'MICHELIN',
    },
    engine: 'HART 415T TURBO',
    emblem: 'chevron',
    stripeStyle: 'racing_stripes',
  },
  lotus_85: {
    id: 'lotus_85',
    teamName: 'Team Lotus Classic',
    era: '80s',
    colors: { primary: '#0b0f17', secondary: '#eab308', accent: '#f8fafc' },
    numbers: ['12', '11'],
    sponsors: {
      primary: 'JOHN PLAYER',
      secondary: ['JPS 97T', 'OLYMPUS', 'ELF'],
      tyre: 'GOODYEAR',
    },
    engine: 'RENAULT EF15 TURBO',
    emblem: 'leaf',
    stripeStyle: 'gold_pinstripe',
  },
  mclaren_88: {
    id: 'mclaren_88',
    teamName: 'McLaren Honda MP4/4',
    era: '80s',
    colors: { primary: '#dc2626', secondary: '#f8fafc', accent: '#0f172a' },
    numbers: ['12', '11'],
    sponsors: {
      primary: 'MARLBORO MP4',
      secondary: ['SHELL', 'TAG HEUER', 'NACIONAL'],
      tyre: 'GOODYEAR',
    },
    engine: 'HONDA RA168E TURBO',
    emblem: 'chevron',
    stripeStyle: 'chevron_80s',
  },
  mclaren_89_90: {
    id: 'mclaren_89_90',
    teamName: 'McLaren Honda V10',
    era: '90s',
    colors: { primary: '#dc2626', secondary: '#f8fafc', accent: '#facc15' },
    numbers: ['1', '27'],
    sponsors: {
      primary: 'MARLBORO V10',
      secondary: ['SHELL', 'COURTAULDS', 'NACIONAL'],
      tyre: 'GOODYEAR',
    },
    engine: 'HONDA V10 RA109E',
    emblem: 'chevron',
    stripeStyle: 'chevron_80s',
  },
  mclaren_91: {
    id: 'mclaren_91',
    teamName: 'McLaren Honda V12',
    era: '90s',
    colors: { primary: '#dc2626', secondary: '#f8fafc', accent: '#22c55e' },
    numbers: ['1', '2'],
    sponsors: {
      primary: 'MARLBORO V12',
      secondary: ['SHELL', 'TAG HEUER', 'NACIONAL'],
      tyre: 'GOODYEAR',
    },
    engine: 'HONDA V12 RA121E',
    emblem: 'chevron',
    stripeStyle: 'chevron_80s',
  },
  mclaren_93: {
    id: 'mclaren_93',
    teamName: 'McLaren Ford MP4/8',
    era: '90s',
    colors: { primary: '#dc2626', secondary: '#f8fafc', accent: '#38bdf8' },
    numbers: ['8', '7'],
    sponsors: {
      primary: 'MARLBORO',
      secondary: ['SHELL', 'KENWOOD', 'NACIONAL'],
      tyre: 'GOODYEAR',
    },
    engine: 'FORD HB V8',
    emblem: 'chevron',
    stripeStyle: 'chevron_80s',
  },
  williams_94: {
    id: 'williams_94',
    teamName: 'Williams Renault FW16',
    era: '90s',
    colors: { primary: '#1d4ed8', secondary: '#f8fafc', accent: '#eab308' },
    numbers: ['2', '0'],
    sponsors: {
      primary: 'ROTHMANS',
      secondary: ['ELF', 'SANYO', 'SEGA'],
      tyre: 'GOODYEAR',
    },
    engine: 'RENAULT RS6 V10',
    emblem: 'crest',
    stripeStyle: 'classic',
  },
  benetton_94: {
    id: 'benetton_94',
    teamName: 'Benetton Ford B194',
    era: '90s',
    colors: { primary: '#0284c7', secondary: '#22c55e', accent: '#facc15' },
    numbers: ['5', '6'],
    sponsors: {
      primary: 'MILD SEVEN',
      secondary: ['BENETTON', 'ELF', 'BITBURGER'],
      tyre: 'GOODYEAR',
    },
    engine: 'FORD ZETEC-R V8',
    emblem: 'diamond',
    stripeStyle: 'split',
  },
  ferrari_classic: {
    id: 'ferrari_classic',
    teamName: 'Scuderia Classic 641',
    era: '90s',
    colors: { primary: '#b91c1c', secondary: '#111827', accent: '#facc15' },
    numbers: ['27', '28'],
    sponsors: {
      primary: 'AGIP F1',
      secondary: ['FIAT', 'MAGNETI', 'MARLBORO'],
      tyre: 'GOODYEAR',
    },
    engine: 'SCUDERIA V12',
    emblem: 'shield',
    stripeStyle: 'classic',
  },
  brabham_classic: {
    id: 'brabham_classic',
    teamName: 'Brabham Parmalat BT52',
    era: '80s',
    colors: { primary: '#0f172a', secondary: '#f8fafc', accent: '#38bdf8' },
    numbers: ['5', '6'],
    sponsors: {
      primary: 'PARMALAT',
      secondary: ['OLIVETTI', 'CASTROL', 'SANTAL'],
      tyre: 'MICHELIN',
    },
    engine: 'BMW M12 TURBO',
    emblem: 'arrow' as unknown as LiveryEmblemShape, // normalized below
    stripeStyle: 'arrow',
  },
  nordic_williams_80s: {
    id: 'nordic_williams_80s',
    teamName: 'Williams Saudia / Canon',
    era: '80s',
    colors: { primary: '#f8fafc', secondary: '#1d4ed8', accent: '#eab308' },
    numbers: ['5', '6'],
    sponsors: {
      primary: 'CANON',
      secondary: ['MOBIL 1', 'ICI', 'DENIM'],
      tyre: 'GOODYEAR',
    },
    engine: 'HONDA RA166E TURBO',
    emblem: 'crest',
    stripeStyle: 'racing_stripes',
  },
  italia_80s: {
    id: 'italia_80s',
    teamName: 'Team Italia Alfa / Osella',
    era: '80s',
    colors: { primary: '#0f766e', secondary: '#e2e8f0', accent: '#facc15' },
    numbers: ['24', '22'],
    sponsors: {
      primary: 'SEGAFREDO',
      secondary: ['OLIO FIAT', 'ALFA', 'PIRELLI'],
      tyre: 'PIRELLI',
    },
    engine: 'ALFA 890T TURBO',
    emblem: 'shield',
    stripeStyle: 'classic',
  },
  britannia_80s: {
    id: 'britannia_80s',
    teamName: 'Tyrrell Britannia GP',
    era: '80s',
    colors: { primary: '#065f46', secondary: '#f8fafc', accent: '#facc15' },
    numbers: ['3', '4'],
    sponsors: {
      primary: 'COURTAULDS',
      secondary: ['DATA GENERAL', 'ELF', 'DUNLOP'],
      tyre: 'GOODYEAR',
    },
    engine: 'FORD COSWORTH DFY',
    emblem: 'wings',
    stripeStyle: 'classic',
  },

  // ==========================================================
  // MY CAREER PROGRESSION & F1 TEAMS
  // ==========================================================
  kart_paulista: {
    id: 'kart_paulista',
    teamName: 'Kart Paulista Júnior',
    era: 'modern',
    colors: { primary: '#16a34a', secondary: '#facc15', accent: '#1d4ed8' },
    numbers: ['21', '14'],
    sponsors: {
      primary: 'PAULISTA KART',
      secondary: ['TECHKART', 'NACIONAL', 'VEGA'],
      tyre: 'VEGA',
    },
    engine: 'ROTAX 125CC JR',
    emblem: 'star',
    stripeStyle: 'racing_stripes',
  },
  kart_euro: {
    id: 'kart_euro',
    teamName: 'CRG Kart Factory',
    era: 'modern',
    colors: { primary: '#dc2626', secondary: '#f8fafc', accent: '#111827' },
    numbers: ['12', '7'],
    sponsors: {
      primary: 'CRG FACTORY',
      secondary: ['TM RACING', 'SPARCO', 'VEGA'],
      tyre: 'VEGA',
    },
    engine: 'TM KART KZ-R2',
    emblem: 'shield',
    stripeStyle: 'racing_stripes',
  },
  f4_brasil: {
    id: 'f4_brasil',
    teamName: 'Veloce F4 Squadra',
    era: 'modern',
    colors: { primary: '#0284c7', secondary: '#f8fafc', accent: '#facc15' },
    numbers: ['21', '18'],
    sponsors: {
      primary: 'VELOCE F4',
      secondary: ['TATUUS', 'BREMBO', 'PIRELLI'],
      tyre: 'P ZERO',
    },
    engine: 'ABARTH 1.4L TURBO',
    emblem: 'chevron',
    stripeStyle: 'arrow',
  },
  f4_prema: {
    id: 'f4_prema',
    teamName: 'Apex Junior Motorsport',
    era: 'modern',
    colors: { primary: '#dc2626', secondary: '#16a34a', accent: '#ffffff' },
    numbers: ['12', '8'],
    sponsors: {
      primary: 'APEX JUNIOR',
      secondary: ['PREMA LAB', 'SPARCO', 'PIRELLI'],
      tyre: 'P ZERO',
    },
    engine: 'AUTOTECNICA V4',
    emblem: 'shield',
    stripeStyle: 'split',
  },
  f3_trident: {
    id: 'f3_trident',
    teamName: 'Trident Euro F3',
    era: 'modern',
    colors: { primary: '#1d4ed8', secondary: '#facc15', accent: '#f8fafc' },
    numbers: ['21', '77'],
    sponsors: {
      primary: 'TRIDENT EURO',
      secondary: ['DALLARA', 'ELF', 'PIRELLI'],
      tyre: 'P ZERO',
    },
    engine: 'MECACHROME V6',
    emblem: 'crest',
    stripeStyle: 'split',
  },
  f3_carlin: {
    id: 'f3_carlin',
    teamName: 'Britannia Racing F3',
    era: 'modern',
    colors: { primary: '#eab308', secondary: '#0f172a', accent: '#f8fafc' },
    numbers: ['3', '21'],
    sponsors: {
      primary: 'BRITANNIA GP',
      secondary: ['CARLIN', 'CASTROL', 'PIRELLI'],
      tyre: 'P ZERO',
    },
    engine: 'MECACHROME WORKS',
    emblem: 'wings',
    stripeStyle: 'arrow',
  },
  f2_dams: {
    id: 'f2_dams',
    teamName: 'DAMS GP Racing',
    era: 'modern',
    colors: { primary: '#0ea5e9', secondary: '#0f172a', accent: '#f8fafc' },
    numbers: ['6', '21'],
    sponsors: {
      primary: 'DAMS LUCAS OIL',
      secondary: ['YACCO', 'BREMBO', 'PIRELLI'],
      tyre: 'P ZERO',
    },
    engine: 'MECACHROME TURBO',
    emblem: 'chevron',
    stripeStyle: 'racing_stripes',
  },
  f2_invicta: {
    id: 'f2_invicta',
    teamName: 'Invicta Virtuosi F2',
    era: 'modern',
    colors: { primary: '#facc15', secondary: '#111827', accent: '#38bdf8' },
    numbers: ['4', '10'],
    sponsors: {
      primary: 'INVICTA WATCH',
      secondary: ['VIRTUOSI', 'MOBIL 1', 'PIRELLI'],
      tyre: 'P ZERO',
    },
    engine: 'MECACHROME PRO V6',
    emblem: 'bolt',
    stripeStyle: 'racing_stripes',
  },
  haas_sauber_f1: {
    id: 'haas_sauber_f1',
    teamName: 'Sauber / Haas GP',
    era: 'modern',
    colors: { primary: '#334155', secondary: '#10b981', accent: '#f8fafc' },
    numbers: ['27', '21'],
    sponsors: {
      primary: 'KICK SAUBER',
      secondary: ['MONEYGRAM', 'STAKE', 'PIRELLI'],
      tyre: 'P ZERO',
    },
    engine: 'ROSSO 067 V6 HYBRID',
    emblem: 'diamond',
    stripeStyle: 'arrow',
  },
};

// Ensure brabham_classic emblem is valid LiveryEmblemShape
TEAM_LIVERIES.brabham_classic.emblem = 'chevron';

const CHARACTER_TO_LIVERY_ID: Record<string, string> = {
  // Modern F1
  nitro_f1_26: 'apex_motorsport',
  brasil_f1_26: 'brasil_gp_works',
  rosso_f1_26: 'scuderia_rosso',
  silver_f1_26: 'silver_arrows',
  papaya_f1_26: 'papaya_works',
  cobalt_f1_26: 'cobalt_bull',
  emerald_f1_26: 'emerald_works',
  alpine_f1_26: 'azur_alpine',
  nordic_f1_26: 'grove_heritage',
  valkyrie_f1_26: 'valkyrie_gp',
  obsidian_f1_26: 'obsidian_sauber',
  // Rivals
  rival_hamilton: 'silver_arrows',
  rival_raikkonen: 'obsidian_sauber',
  rival_alonso: 'emerald_works',
  rival_barrichello: 'brasil_gp_works',
  rival_massa: 'scuderia_rosso',
  rival_vinicius_natan: 'veloce_modern',
  rival_raianderson: 'atlantico_modern',
  rival_felipe: 'pampa_modern',
  // Historic Story Mode
  senna_kart: 'senna_kart',
  senna_kart_mundial: 'senna_kart_mundial',
  senna_ff1600: 'senna_ff1600',
  senna_f3: 'senna_f3',
  senna_toleman: 'toleman_84',
  senna_lotus: 'lotus_85',
  senna_mp4: 'mclaren_88',
  senna_mp4_5: 'mclaren_89_90',
  senna_mp4_5b: 'mclaren_89_90',
  senna_mp4_6: 'mclaren_91',
  senna_mp4_8: 'mclaren_93',
  senna_williams: 'williams_94',
  // Historic Rivals
  rival_prost: 'mclaren_88',
  rival_mansell: 'williams_94',
  rival_piquet: 'lotus_85',
  rival_berger: 'ferrari_classic',
  rival_hill: 'williams_94',
  rival_patrese: 'italia_80s',
  rival_alesi: 'ferrari_classic',
  rival_lauda: 'mclaren_88',
  rival_schumacher: 'benetton_94',
  rival_hakkinen: 'mclaren_93',
  rival_fittipaldi: 'lotus_85',
  rival_villeneuve: 'ferrari_classic',
  rival_keke: 'nordic_williams_80s',
  rival_brundle: 'britannia_80s',
  rival_moreno: 'lotus_85',
  // My Career Team & Manufacturer aliases
  f1_haas_sauber: 'haas_sauber_f1',
  f1_williams: 'grove_heritage',
  f1_mclaren: 'papaya_works',
  f1_ferrari: 'scuderia_rosso',
  kart_paulista: 'kart_paulista',
  kart_euro: 'kart_euro',
  f4_brasil: 'f4_brasil',
  f4_prema: 'f4_prema',
  f3_trident: 'f3_trident',
  f3_carlin: 'f3_carlin',
  f2_dams: 'f2_dams',
  f2_invicta: 'f2_invicta',
  // My Career Tier Rivals
  rk_1: 'kart_paulista',
  rk_2: 'kart_euro',
  rk_3: 'kart_paulista',
  rk_4: 'f4_brasil',
  rk_5: 'kart_euro',
  rk_6: 'papaya_works',
  rf4_1: 'f4_brasil',
  rf4_2: 'f4_prema',
  rf4_3: 'papaya_works',
  rf4_4: 'scuderia_rosso',
  rf4_5: 'silver_arrows',
  rf4_6: 'f4_prema',
  rf3_1: 'f3_carlin',
  rf3_2: 'f4_prema',
  rf3_3: 'f3_trident',
  rf3_4: 'f2_invicta',
  rf3_5: 'azur_alpine',
  rf3_6: 'scuderia_rosso',
  rf2_1: 'f2_invicta',
  rf2_2: 'brasil_gp_works',
  rf2_3: 'f4_prema',
  rf2_4: 'f2_dams',
  rf2_5: 'obsidian_sauber',
  rf2_6: 'papaya_works',
  rf1_1: 'cobalt_bull',
  rf1_2: 'scuderia_rosso',
  rf1_3: 'papaya_works',
  rf1_4: 'silver_arrows',
  rf1_5: 'emerald_works',
  rf1_6: 'grove_heritage',
};

export function resolveTeamLiveryById(liveryId?: string): TeamLiveryDef {
  if (liveryId && TEAM_LIVERIES[liveryId]) {
    return TEAM_LIVERIES[liveryId];
  }
  return TEAM_LIVERIES.apex_motorsport;
}

export function resolveTeamLivery(
  character: CharacterDef,
  customization?: CarCustomization
): TeamLiveryDef {
  const rawId = character.id.replace(/^grid_team_/, '');
  const mfgId = character.manufacturerId;
  const mappedMfg =
    mfgId && mfgId !== 'senna_heritage'
      ? TEAM_LIVERIES[mfgId]
        ? mfgId
        : CHARACTER_TO_LIVERY_ID[mfgId]
      : undefined;
  const mappedId =
    mappedMfg ||
    CHARACTER_TO_LIVERY_ID[rawId] ||
    (character.carModelType === 'mp4'
      ? 'mclaren_88'
      : character.carModelType === 'williams'
      ? 'williams_94'
      : character.carModelType === 'lotus'
      ? 'lotus_85'
      : character.carModelType === 'toleman'
      ? 'toleman_84'
      : character.carModelType === 'kart'
      ? 'senna_kart'
      : 'apex_motorsport');

  const base = resolveTeamLiveryById(mappedId);
  const customSponsor = customization?.sponsorText?.trim();
  const customPrimary = customization?.primaryColor;
  const customSecondary = customization?.secondaryColor;

  if (!customSponsor && !customPrimary && !customSecondary) {
    return base;
  }

  return {
    ...base,
    colors: {
      primary: customPrimary || base.colors.primary,
      secondary: customSecondary || base.colors.secondary,
      accent: base.colors.accent,
    },
    sponsors: {
      ...base.sponsors,
      primary: customSponsor ? customSponsor.toUpperCase().slice(0, 14) : base.sponsors.primary,
    },
  };
}

export function getTeamTextureReuseKey(livery: TeamLiveryDef): string {
  return `${livery.id}|${livery.colors.primary}|${livery.colors.secondary}|${livery.colors.accent}|${livery.sponsors.primary}|${livery.engine}`;
}

export function getPitBoxLiveries(
  isHistoricEra: boolean,
  playerLivery?: TeamLiveryDef,
  eraYear?: string
): TeamLiveryDef[] {
  const yearNum = eraYear ? Number((eraYear.match(/\d{4}/) || [])[0]) : null;
  const historicPoolIds =
    yearNum && yearNum <= 1987
      ? [
          'toleman_84',
          'lotus_85',
          'brabham_classic',
          'lotus_85',
          'nordic_williams_80s',
          'italia_80s',
          'britannia_80s',
        ]
      : [
          'mclaren_88',
          'lotus_85',
          'ferrari_classic',
          'mclaren_89_90',
          'williams_94',
          'benetton_94',
          'mclaren_93',
        ];

  const modernPoolIds = [
    'brasil_gp_works',
    'scuderia_rosso',
    'silver_arrows',
    'apex_motorsport',
    'papaya_works',
    'cobalt_bull',
    'emerald_works',
  ];

  const poolIds = isHistoricEra ? historicPoolIds : modernPoolIds;
  const result = poolIds.map((id) => resolveTeamLiveryById(id));

  // Center pit bay (index 3, local z = 0) belongs to the player's team!
  if (playerLivery) {
    result[3] = playerLivery;
  }
  return result;
}

// ==========================================================
// CACHED SHARED TEXTURE REGISTRY (512..1024, Reused per Team)
// ==========================================================

const sharedLiveryTextureCache = new Map<string, THREE.CanvasTexture>();

function finalizeCachedTexture(
  key: string,
  canvas: HTMLCanvasElement,
  options?: { wrapS?: THREE.Wrapping; wrapT?: THREE.Wrapping; anisotropy?: number }
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = options?.wrapS ?? THREE.ClampToEdgeWrapping;
  tex.wrapT = options?.wrapT ?? THREE.ClampToEdgeWrapping;
  tex.anisotropy = options?.anisotropy ?? 8;
  tex.userData.isSharedTexture = true;
  tex.needsUpdate = true;
  sharedLiveryTextureCache.set(key, tex);
  return tex;
}

const _lumCol = new THREE.Color();
export function getContrastTextColor(bgHex: string): string {
  _lumCol.set(bgHex || '#0f172a');
  const lum = 0.299 * _lumCol.r + 0.587 * _lumCol.g + 0.114 * _lumCol.b;
  return lum > 0.56 ? '#0b101b' : '#f8fafc';
}

// ==========================================================
// CANVAS 2D STYLIZED EMBLEMS, MOTOR BADGES & TYPOGRAPHY
// ==========================================================

export function drawLiveryEmblem(
  ctx: CanvasRenderingContext2D,
  emblem: LiveryEmblemShape,
  cx: number,
  cy: number,
  r: number,
  fillCol: string,
  accentCol: string
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = fillCol;
  ctx.strokeStyle = accentCol;
  ctx.lineWidth = Math.max(2, r * 0.12);

  switch (emblem) {
    case 'chevron': {
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.85);
      ctx.lineTo(r * 0.9, r * 0.45);
      ctx.lineTo(r * 0.45, r * 0.78);
      ctx.lineTo(0, -r * 0.18);
      ctx.lineTo(-r * 0.45, r * 0.78);
      ctx.lineTo(-r * 0.9, r * 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'shield': {
      ctx.beginPath();
      ctx.moveTo(-r * 0.75, -r * 0.85);
      ctx.lineTo(r * 0.75, -r * 0.85);
      ctx.lineTo(r * 0.75, r * 0.05);
      ctx.quadraticCurveTo(r * 0.65, r * 0.72, 0, r * 0.95);
      ctx.quadraticCurveTo(-r * 0.65, r * 0.72, -r * 0.75, r * 0.05);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = accentCol;
      ctx.fillRect(-r * 0.42, -r * 0.48, r * 0.84, r * 0.22);
      break;
    }
    case 'star': {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const ang = (i * Math.PI) / 5 - Math.PI / 2;
        const rad = i % 2 === 0 ? r * 0.92 : r * 0.42;
        const px = Math.cos(ang) * rad;
        const py = Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'wings': {
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(s * r * 1.05, -r * 0.55);
        ctx.lineTo(s * r * 0.85, -r * 0.15);
        ctx.lineTo(s * r * 0.65, r * 0.25);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = accentCol;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'bull': {
      ctx.beginPath();
      ctx.arc(0, r * 0.1, r * 0.58, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = fillCol;
      ctx.lineWidth = Math.max(3, r * 0.2);
      ctx.beginPath();
      ctx.moveTo(-r * 0.45, -r * 0.25);
      ctx.quadraticCurveTo(-r * 0.95, -r * 0.8, -r * 0.6, -r * 0.95);
      ctx.moveTo(r * 0.45, -r * 0.25);
      ctx.quadraticCurveTo(r * 0.95, -r * 0.8, r * 0.6, -r * 0.95);
      ctx.stroke();
      break;
    }
    case 'leaf': {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.86, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = accentCol;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.64);
      ctx.lineTo(r * 0.48, 0);
      ctx.lineTo(0, r * 0.64);
      ctx.lineTo(-r * 0.48, 0);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'turbine': {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
      ctx.strokeStyle = fillCol;
      ctx.lineWidth = Math.max(2, r * 0.16);
      ctx.stroke();
      ctx.fillStyle = accentCol;
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3 - Math.PI / 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78);
        ctx.lineTo(Math.cos(a + 0.35) * r * 0.34, Math.sin(a + 0.35) * r * 0.34);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'bolt': {
      ctx.beginPath();
      ctx.moveTo(r * 0.18, -r * 0.92);
      ctx.lineTo(-r * 0.46, r * 0.08);
      ctx.lineTo(r * 0.05, r * 0.08);
      ctx.lineTo(-r * 0.22, r * 0.92);
      ctx.lineTo(r * 0.48, -r * 0.12);
      ctx.lineTo(-r * 0.04, -r * 0.12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'diamond': {
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.92);
      ctx.lineTo(r * 0.78, 0);
      ctx.lineTo(0, r * 0.92);
      ctx.lineTo(-r * 0.78, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'crest':
    default: {
      ctx.beginPath();
      ctx.roundRect(-r * 0.72, -r * 0.72, r * 1.44, r * 1.44, r * 0.28);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = accentCol;
      ctx.fillRect(-r * 0.5, -r * 0.14, r, r * 0.28);
      break;
    }
  }
  ctx.restore();
}

export function drawMotorBadge(
  ctx: CanvasRenderingContext2D,
  engineText: string,
  cx: number,
  cy: number,
  width: number,
  height: number,
  bgColor: string,
  accentColor: string
): void {
  const clean = (engineText || 'V6 HYBRID').trim().slice(0, 18).toUpperCase();
  ctx.save();
  ctx.translate(cx, cy);

  ctx.fillStyle = bgColor;
  ctx.beginPath();
  ctx.roundRect(-width * 0.5, -height * 0.5, width, height, Math.min(12, height * 0.24));
  ctx.fill();

  ctx.strokeStyle = accentColor;
  ctx.lineWidth = Math.max(2, height * 0.06);
  ctx.stroke();

  // Accent bar on left
  ctx.fillStyle = accentColor;
  ctx.fillRect(-width * 0.46, -height * 0.34, width * 0.05, height * 0.68);

  const fg = getContrastTextColor(bgColor);
  ctx.fillStyle = accentColor;
  ctx.font = `800 ${Math.round(height * 0.24)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('POWERED BY', width * 0.03, -height * 0.22);

  ctx.fillStyle = fg;
  ctx.font = `900 italic ${Math.round(height * 0.36)}px sans-serif`;
  ctx.fillText(clean, width * 0.03, height * 0.16);
  ctx.restore();
}

export function drawStylizedSponsorWordmark(
  ctx: CanvasRenderingContext2D,
  brand: string,
  cx: number,
  cy: number,
  width: number,
  height: number,
  bgColor: string,
  textColor: string,
  accentColor: string,
  withFrame = true
): void {
  const label = (brand || 'NITRO F1').trim().slice(0, 15).toUpperCase();
  ctx.save();
  ctx.translate(cx, cy);

  if (withFrame) {
    ctx.fillStyle = bgColor;
    ctx.beginPath();
    ctx.roundRect(-width * 0.5, -height * 0.5, width, height, Math.min(14, height * 0.2));
    ctx.fill();
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = Math.max(2, height * 0.05);
    ctx.stroke();
  }

  // Stylized speed underline swoosh
  ctx.fillStyle = accentColor;
  ctx.fillRect(-width * 0.42, height * 0.29, width * 0.84, Math.max(3, height * 0.08));

  ctx.fillStyle = textColor;
  const fontSize = Math.round(height * (label.length > 11 ? 0.38 : 0.46));
  ctx.font = `900 italic ${fontSize}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, -height * 0.03, width * 0.88);
  ctx.restore();
}

// ==========================================================
// BODYWORK CANVAS TEXTURE PAINTERS (1024x1024 & 512x512)
// ==========================================================

export function getCachedIntegratedBodyTexture(
  cacheKey: string,
  size: number,
  baseHex: string,
  baseOverlayImage: CanvasImageSource | null,
  painter: (ctx: CanvasRenderingContext2D, size: number) => void,
  isCarbon = false
): THREE.CanvasTexture {
  const existing = sharedLiveryTextureCache.get(cacheKey);
  if (existing) return existing;

  const texSize = Math.max(512, Math.min(1024, size));
  const canvas = document.createElement('canvas');
  canvas.width = texSize;
  canvas.height = texSize;
  const ctx = canvas.getContext('2d')!;

  if (isCarbon && baseOverlayImage) {
    const cell = texSize / 3;
    for (let ty = 0; ty < 3; ty++) {
      for (let tx = 0; tx < 3; tx++) {
        ctx.drawImage(baseOverlayImage, tx * cell, ty * cell, cell, cell);
      }
    }
  } else {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, texSize, texSize);
    if (baseOverlayImage) {
      ctx.globalCompositeOperation = 'multiply';
      ctx.drawImage(baseOverlayImage, 0, 0, texSize, texSize);
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  painter(ctx, texSize);

  return finalizeCachedTexture(cacheKey, canvas, {
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
    anisotropy: 8,
  });
}

export function stampTeamEngineCoverOnMonocoque(
  ctx: CanvasRenderingContext2D,
  size: number,
  livery: TeamLiveryDef
): void {
  const textOnSec = getContrastTextColor(livery.colors.secondary);
  const textOnPri = getContrastTextColor(livery.colors.primary);

  // Stamp engine cover / airbox flank on both left (u=0.75) and right (u=0.25)
  (['right', 'left'] as const).forEach((side) => {
    const uCenter = side === 'right' ? 0.25 : 0.75;
    const rot = side === 'right' ? Math.PI / 2 : -Math.PI / 2;
    ctx.save();
    ctx.translate(uCenter * size, (1 - 0.2) * size);
    ctx.rotate(rot);
    const scale = size / 1024;
    ctx.scale(scale, scale);

    // Racing accent stripe across engine cover flank
    ctx.fillStyle = livery.colors.secondary;
    ctx.fillRect(-190, -14, 380, 12);
    ctx.fillStyle = livery.colors.accent;
    ctx.fillRect(-190, 2, 380, 6);

    // Engine supplier badge (Motor por equipe)
    drawMotorBadge(
      ctx,
      livery.engine,
      0,
      -42,
      250,
      54,
      livery.colors.secondary,
      livery.colors.accent
    );

    // Secondary sponsor mark
    const secBrand = livery.sponsors.secondary[0] || livery.teamName;
    ctx.fillStyle = textOnPri;
    ctx.font = '900 italic 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(secBrand.slice(0, 14).toUpperCase(), 0, 32);

    // Team emblem near roll hoop
    drawLiveryEmblem(
      ctx,
      livery.emblem,
      side === 'right' ? 148 : -148,
      -42,
      20,
      livery.colors.accent,
      textOnSec
    );

    ctx.restore();
  });
}

export function stampTeamSharkFinArtwork(
  ctx: CanvasRenderingContext2D,
  size: number,
  livery: TeamLiveryDef
): void {
  // Shark fin & rear carbon shroud carry team stripes, emblem, secondary sponsors & motor
  ctx.save();
  // Diagonal racing band
  ctx.fillStyle = livery.colors.primary;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.72);
  ctx.lineTo(size, size * 0.24);
  ctx.lineTo(size, size * 0.42);
  ctx.lineTo(0, size * 0.9);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = livery.colors.accent;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.67);
  ctx.lineTo(size, size * 0.19);
  ctx.lineTo(size, size * 0.24);
  ctx.lineTo(0, size * 0.72);
  ctx.closePath();
  ctx.fill();

  // Repeat motor badge & sponsors across UV layout so ExtrudeGeometry / lofted shroud always hits crisp logos
  [size * 0.28, size * 0.72].forEach((cy) => {
    drawMotorBadge(
      ctx,
      livery.engine,
      size * 0.5,
      cy,
      size * 0.52,
      size * 0.11,
      '#0b101b',
      livery.colors.accent
    );
    drawLiveryEmblem(
      ctx,
      livery.emblem,
      size * 0.16,
      cy,
      size * 0.055,
      livery.colors.primary,
      livery.colors.accent
    );
    const sec1 = livery.sponsors.secondary[1] || livery.sponsors.secondary[0] || livery.sponsors.primary;
    drawStylizedSponsorWordmark(
      ctx,
      sec1,
      size * 0.82,
      cy,
      size * 0.28,
      size * 0.09,
      livery.colors.secondary,
      getContrastTextColor(livery.colors.secondary),
      livery.colors.accent,
      true
    );
  });

  ctx.restore();
}

export function stampTeamSidepodArtwork(
  ctx: CanvasRenderingContext2D,
  size: number,
  side: 'left' | 'right',
  livery: TeamLiveryDef,
  isHistoric: boolean
): void {
  const uCenter = side === 'right' ? 0.25 : 0.75;
  const vCenter = isHistoric ? 0.52 : 0.54;
  const rot = side === 'right' ? Math.PI / 2 : -Math.PI / 2;

  ctx.save();
  ctx.translate(uCenter * size, (1 - vCenter) * size);
  ctx.rotate(rot);
  const scale = size / 1024;
  ctx.scale(scale, scale);

  // Geometric flank swoosh / speed stripe
  if (livery.stripeStyle === 'gold_pinstripe') {
    ctx.fillStyle = livery.colors.secondary;
    ctx.fillRect(-235, -72, 470, 5);
    ctx.fillRect(-235, 66, 470, 5);
  } else if (livery.stripeStyle === 'chevron_80s') {
    ctx.fillStyle = livery.colors.primary;
    ctx.beginPath();
    ctx.moveTo(-235, 72);
    ctx.lineTo(-140, -72);
    ctx.lineTo(-95, -72);
    ctx.lineTo(-190, 72);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = livery.colors.primary;
    ctx.fillRect(-230, 52, 460, 12);
    ctx.fillStyle = livery.colors.accent;
    ctx.fillRect(-230, 66, 460, 5);
  }

  // Team emblem on forward flank
  drawLiveryEmblem(
    ctx,
    livery.emblem,
    -172,
    -6,
    30,
    isHistoric ? livery.colors.secondary : livery.colors.primary,
    livery.colors.accent
  );

  // Primary sponsor wordmark
  const baseBg = isHistoric ? livery.colors.secondary : '#0b101b';
  const primaryFg = isHistoric ? getContrastTextColor(livery.colors.primary) : '#f8fafc';
  drawStylizedSponsorWordmark(
    ctx,
    livery.sponsors.primary,
    24,
    -14,
    320,
    68,
    baseBg,
    isHistoric && livery.era !== '80s' ? primaryFg : isHistoric ? getContrastTextColor(livery.id.includes('mclaren') ? livery.colors.secondary : livery.colors.primary) : '#f8fafc',
    livery.colors.accent,
    !isHistoric
  );

  // Motor + Secondary sponsors along lower sidepod edge
  const secTag = livery.sponsors.secondary[0] || '';
  const engineShort = livery.engine;
  ctx.fillStyle = isHistoric
    ? getContrastTextColor(livery.id.includes('mclaren') ? livery.colors.secondary : livery.colors.primary)
    : '#cbd5e1';
  ctx.font = '800 italic 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    secTag ? `${secTag}  ·  ${engineShort}` : engineShort,
    24,
    36,
    330
  );

  ctx.restore();
}

export function stampTeamNoseconeArtwork(
  ctx: CanvasRenderingContext2D,
  size: number,
  vCenter: number,
  uvW: number,
  uvH: number,
  num: string,
  bgHex: string,
  livery: TeamLiveryDef
): void {
  const fgColor = getContrastTextColor(bgHex);
  ctx.save();
  ctx.translate(0.5 * size, (1 - vCenter) * size);
  ctx.rotate(Math.PI);
  ctx.scale((uvW * size) / 256, (uvH * size) / 512);

  // Nose stripes
  ctx.fillStyle = livery.colors.secondary;
  ctx.fillRect(-118, -245, 22, 480);
  ctx.fillRect(96, -245, 22, 480);

  // Car number
  ctx.fillStyle = fgColor;
  ctx.font = 'italic 900 128px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText((num || '7').slice(0, 2), 0, -148);

  // Team emblem
  drawLiveryEmblem(ctx, livery.emblem, 0, -48, 30, livery.colors.secondary, livery.colors.accent);

  // Primary sponsor + secondary + motor + tyre supplier
  ctx.fillStyle = livery.colors.accent;
  ctx.font = '900 24px sans-serif';
  ctx.fillText(livery.sponsors.primary.slice(0, 12), 0, 12, 220);

  ctx.fillStyle = fgColor;
  ctx.font = '800 18px sans-serif';
  ctx.fillText((livery.sponsors.secondary[1] || livery.sponsors.secondary[0] || 'F1').slice(0, 12), 0, 52, 210);

  ctx.fillStyle = livery.colors.secondary === bgHex ? livery.colors.accent : livery.colors.secondary;
  ctx.font = '800 italic 16px sans-serif';
  ctx.fillText(livery.engine.slice(0, 16), 0, 92, 210);

  // Tyre supplier badge (P ZERO for modern, GOODYEAR/MICHELIN/etc. for 80s/90s)
  const tyreLabel = livery.sponsors.tyre || (livery.era === 'modern' ? 'P ZERO' : 'GOODYEAR');
  ctx.fillStyle = livery.era === 'modern' ? '#facc15' : '#0b101b';
  ctx.beginPath();
  ctx.roundRect(-64, 122, 128, 34, 6);
  ctx.fill();
  ctx.fillStyle = livery.era === 'modern' ? '#dc2626' : '#facc15';
  ctx.font = '900 19px sans-serif';
  ctx.fillText(tyreLabel, 0, 140, 116);

  ctx.restore();
}

export function stampTeamRearWingArtwork(
  ctx: CanvasRenderingContext2D,
  size: number,
  bgHex: string,
  livery: TeamLiveryDef
): void {
  const textCol = getContrastTextColor(bgHex);
  ctx.save();
  ctx.translate(0.5 * size, (1 - 0.25) * size);
  ctx.rotate(Math.PI);
  ctx.scale((0.86 * size) / 512, (0.4 * size) / 128);

  // Accent bars on rear wing tips
  ctx.fillStyle = livery.colors.accent;
  ctx.fillRect(-250, -56, 20, 112);
  ctx.fillRect(230, -56, 20, 112);

  drawStylizedSponsorWordmark(
    ctx,
    livery.sponsors.primary,
    0,
    -4,
    400,
    92,
    bgHex,
    textCol,
    livery.colors.accent,
    false
  );
  ctx.restore();
}

export function stampTeamFrontWingArtwork(
  ctx: CanvasRenderingContext2D,
  size: number,
  bgHex: string,
  livery: TeamLiveryDef,
  isHistoric: boolean
): void {
  const textCol = getContrastTextColor(bgHex);
  ctx.save();
  // Front wing upper surface is viewed from ahead (+Z -> -Z), where +X is screen-right and v=0.25 is top surface
  ctx.translate(0.5 * size, (1 - 0.25) * size);
  ctx.scale((0.88 * size) / 512, (0.42 * size) / 128);

  // Outer wing tip stripes
  ctx.fillStyle = livery.colors.secondary === bgHex ? livery.colors.accent : livery.colors.secondary;
  ctx.fillRect(-248, -54, 44, 108);
  ctx.fillRect(204, -54, 44, 108);
  ctx.fillStyle = livery.colors.accent;
  ctx.fillRect(-200, -54, 10, 108);
  ctx.fillRect(190, -54, 10, 108);

  drawLiveryEmblem(
    ctx,
    livery.emblem,
    -148,
    0,
    24,
    livery.colors.accent,
    textCol
  );

  // Primary sponsor or historic secondary across front wing main plane
  const frontWord = isHistoric
    ? livery.sponsors.secondary[0] || livery.sponsors.primary
    : livery.sponsors.primary;
  drawStylizedSponsorWordmark(
    ctx,
    frontWord,
    0,
    -2,
    246,
    78,
    bgHex,
    textCol,
    livery.colors.accent,
    false
  );

  // Tyre supplier or engine mark on opposite side
  const sideBadge = isHistoric
    ? livery.sponsors.tyre || livery.engine
    : livery.sponsors.secondary[0] || livery.sponsors.tyre;
  ctx.fillStyle = textCol;
  ctx.font = '900 italic 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(sideBadge.slice(0, 11).toUpperCase(), 146, 2, 100);

  ctx.restore();
}

export function stampTeamHistoricNoseconeArtwork(
  ctx: CanvasRenderingContext2D,
  size: number,
  bgHex: string,
  numStr: string,
  livery: TeamLiveryDef
): void {
  const fgColor = getContrastTextColor(bgHex);
  const altCol = livery.colors.primary === bgHex ? livery.colors.secondary : livery.colors.primary;
  ctx.save();
  ctx.translate(0.5 * size, (1 - 0.56) * size);
  ctx.rotate(Math.PI);
  const sc = size / 1024;
  ctx.scale(sc, sc);

  // Historic longitudinal pinstripes / racing flank bands
  ctx.fillStyle = altCol;
  ctx.fillRect(-164, -360, 20, 720);
  ctx.fillRect(144, -360, 20, 720);
  if (livery.stripeStyle === 'gold_pinstripe') {
    ctx.fillStyle = livery.colors.accent;
    ctx.fillRect(-138, -360, 6, 720);
    ctx.fillRect(132, -360, 6, 720);
  }

  // Roundel car number
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, -135, 92, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 9;
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 104px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText((numStr || '12').slice(0, 2), 0, -129);

  // Team emblem
  drawLiveryEmblem(ctx, livery.emblem, 0, -4, 34, altCol, livery.colors.accent);

  // Primary period sponsor across nose top
  drawStylizedSponsorWordmark(
    ctx,
    livery.sponsors.primary,
    0,
    82,
    252,
    66,
    bgHex,
    fgColor,
    livery.colors.accent,
    false
  );

  // Period engine badge (e.g. HONDA RA168E TURBO, RENAULT RS6 V10, HART 415T TURBO)
  drawMotorBadge(ctx, livery.engine, 0, 166, 224, 50, '#0b101b', livery.colors.accent);

  // Period tyre supplier pill (GOODYEAR, MICHELIN, DUNLOP, AVON)
  const tyreLabel = livery.sponsors.tyre || 'GOODYEAR';
  ctx.fillStyle = '#0b101b';
  ctx.beginPath();
  ctx.roundRect(-78, 224, 156, 38, 8);
  ctx.fill();
  ctx.fillStyle = livery.colors.accent === '#0f172a' ? '#facc15' : '#facc15';
  ctx.font = '900 italic 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tyreLabel.slice(0, 10).toUpperCase(), 0, 244, 140);

  ctx.restore();
}

// ==========================================================
// DRIVER SUIT CANVAS TEXTURE (512x512, Cached per Team/Suit)
// ==========================================================

export function getCachedTeamSuitTexture(params: {
  livery: TeamLiveryDef;
  suitColor: string;
  accentColor: string;
  numberStr: string;
  customDriver?: CustomDriverProfile;
}): THREE.CanvasTexture {
  const { livery, suitColor, accentColor, numberStr, customDriver } = params;
  const driverFlagKey = customDriver
    ? `${customDriver.lastName}|${customDriver.suit.sleeveStyle}|${customDriver.suit.showDriverName}|${customDriver.suit.showFlag}|${customDriver.flagColors.join(',')}|${customDriver.suit.sponsorText}`
    : 'std';
  const cacheKey = `suit512|${getTeamTextureReuseKey(livery)}|${suitColor}|${accentColor}|${numberStr}|${driverFlagKey}`;
  const existing = sharedLiveryTextureCache.get(cacheKey);
  if (existing) return existing;

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const primarySuit = customDriver?.suit.primaryColor || suitColor || livery.colors.primary;
  const secondarySuit = customDriver?.suit.secondaryColor || accentColor || livery.colors.secondary;
  const textOnSuit = getContrastTextColor(primarySuit);

  ctx.fillStyle = primarySuit;
  ctx.fillRect(0, 0, size, size);

  // Fireproof Nomex quilted stitching
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 4;
  for (let x = 44; x < size; x += 68) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size);
    ctx.stroke();
  }

  // Shoulder epaulettes & racing stripes
  ctx.fillStyle = secondarySuit;
  ctx.fillRect(0, 22, size, 44);
  ctx.fillStyle = livery.colors.accent;
  ctx.fillRect(0, 72, size, 12);

  // Side torso stripes
  ctx.fillStyle = secondarySuit;
  ctx.fillRect(0, 0, 38, size);
  ctx.fillRect(size - 38, 0, 38, size);

  if (customDriver?.suit.sleeveStyle === 'striped') {
    ctx.fillStyle = secondarySuit;
    ctx.fillRect(0, 272, size, 28);
  } else if (customDriver?.suit.sleeveStyle === 'cuffed') {
    ctx.fillStyle = secondarySuit;
    ctx.fillRect(0, 448, size, 44);
  }

  // Primary sponsor chest plate
  const chestSponsor = customDriver?.suit.sponsorText?.trim() || livery.sponsors.primary;
  drawStylizedSponsorWordmark(
    ctx,
    chestSponsor,
    256,
    158,
    330,
    92,
    '#f8fafc',
    '#0b101b',
    livery.colors.accent,
    true
  );

  // Team emblem & Engine supplier badge on upper chest / ribs
  drawLiveryEmblem(ctx, livery.emblem, 118, 260, 28, secondarySuit, livery.colors.accent);
  drawMotorBadge(
    ctx,
    livery.engine,
    302,
    260,
    220,
    52,
    '#0b101b',
    livery.colors.accent
  );

  // Secondary sponsor belt & driver number badge
  ctx.fillStyle = '#0b101b';
  ctx.fillRect(0, 318, size, 38);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 italic 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const secList = livery.sponsors.secondary;
  ctx.fillText(
    `${secList[0] || livery.teamName}   ·   ${secList[1] || livery.sponsors.tyre}`.toUpperCase(),
    256,
    337,
    430
  );

  // Waist number & optional driver name / flag
  ctx.fillStyle = textOnSuit;
  ctx.font = '900 italic 42px sans-serif';
  ctx.fillText(
    customDriver?.suit.showDriverName
      ? `${customDriver.lastName.slice(0, 10).toUpperCase()} #${numberStr}`
      : `#${numberStr}`,
    256,
    404,
    360
  );

  if (customDriver?.suit.showFlag) {
    const fc = customDriver.flagColors;
    ctx.fillStyle = fc[0];
    ctx.fillRect(196, 442, 120, 14);
    ctx.fillStyle = fc[1];
    ctx.fillRect(196, 456, 120, 14);
    ctx.fillStyle = fc[2];
    ctx.fillRect(196, 470, 120, 14);
  }

  return finalizeCachedTexture(cacheKey, canvas, { anisotropy: 8 });
}

// ==========================================================
// PIT CREW & PIT BOXES TEXTURES (512..1024, Cached per Team)
// ==========================================================

export function getCachedTeamCrewUniformTexture(
  livery: TeamLiveryDef,
  shirtColor: string,
  vestColor: string,
  stripeColor: string
): THREE.CanvasTexture {
  const cacheKey = `crew512|${getTeamTextureReuseKey(livery)}|${shirtColor}|${vestColor}|${stripeColor}`;
  const existing = sharedLiveryTextureCache.get(cacheKey);
  if (existing) return existing;

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = shirtColor;
  ctx.fillRect(0, 0, size, size);

  // Team utility vest block
  ctx.fillStyle = vestColor;
  ctx.fillRect(24, 96, size - 48, 290);

  // High-vis stripe
  ctx.fillStyle = stripeColor;
  ctx.fillRect(0, 224, size, 32);

  // Team sponsor & motor on crew chest/back
  drawStylizedSponsorWordmark(
    ctx,
    livery.sponsors.primary,
    256,
    154,
    320,
    80,
    '#0b101b',
    '#f8fafc',
    livery.colors.accent,
    true
  );

  drawLiveryEmblem(ctx, livery.emblem, 124, 326, 28, livery.colors.primary, livery.colors.accent);
  drawMotorBadge(ctx, livery.engine, 306, 326, 210, 48, '#0b101b', livery.colors.accent);

  return finalizeCachedTexture(cacheKey, canvas, { anisotropy: 8 });
}

export function getCachedPitBoxBoardTexture(
  livery: TeamLiveryDef,
  variant: 'header' | 'garage_wall' | 'gantry' = 'header',
  anisotropy = 8
): THREE.CanvasTexture {
  const cacheKey = `pitbox|${variant}|${getTeamTextureReuseKey(livery)}`;
  const existing = sharedLiveryTextureCache.get(cacheKey);
  if (existing) return existing;

  const w = variant === 'garage_wall' ? 1024 : 1024;
  const h = variant === 'garage_wall' ? 512 : 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const isHist = livery.era === '80s' || livery.era === '90s';
  const bg = livery.colors.primary;
  const sec = livery.colors.secondary;
  const acc = livery.colors.accent;
  const textOnBg = getContrastTextColor(bg);

  // Background fill + subtle brushed sheen
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  if (!isHist) {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, 'rgba(255,255,255,0.08)');
    grad.addColorStop(0.5, 'rgba(0,0,0,0.04)');
    grad.addColorStop(1, 'rgba(0,0,0,0.34)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  // Diagonal geometric team band on right
  ctx.fillStyle = sec;
  ctx.beginPath();
  ctx.moveTo(w * 0.72, 0);
  ctx.lineTo(w, 0);
  ctx.lineTo(w, h);
  ctx.lineTo(w * 0.62, h);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = acc;
  ctx.fillRect(0, 0, 26, h);
  ctx.fillRect(0, h - 18, w, 18);

  if (variant === 'header') {
    // Pit Bay Fascia Board: Team Emblem + Primary Sponsor + Car Numbers + Motor Badge
    drawLiveryEmblem(ctx, livery.emblem, 108, 178, 56, sec, acc);

    ctx.fillStyle = textOnBg;
    ctx.font = '900 italic 66px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(livery.sponsors.primary.toUpperCase(), 196, 134, 490);

    ctx.fillStyle = acc === bg ? textOnBg : acc;
    ctx.font = '800 32px sans-serif';
    ctx.fillText(livery.teamName.toUpperCase(), 196, 210, 480);

    // Secondary sponsors strip across bottom
    ctx.fillStyle = '#0b101b';
    ctx.fillRect(26, 290, w * 0.61, 148);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 italic 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      livery.sponsors.secondary.slice(0, 3).join('   ·   ').toUpperCase(),
      26 + w * 0.305,
      364,
      w * 0.56
    );

    // Right panel: Driver Numbers + Motor
    const textOnSec = getContrastTextColor(sec);
    ctx.fillStyle = textOnSec;
    ctx.font = '900 italic 96px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`#${livery.numbers[0]}  #${livery.numbers[1]}`, w * 0.84, 152, 290);

    drawMotorBadge(ctx, livery.engine, w * 0.83, 336, 300, 96, '#0b101b', acc);
  } else {
    // Garage Interior Wall / Pit Gantry Board
    drawLiveryEmblem(ctx, livery.emblem, 132, 160, 68, sec, acc);

    ctx.fillStyle = textOnBg;
    ctx.font = '900 italic 78px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(livery.sponsors.primary.toUpperCase(), 234, 130, 500);

    ctx.fillStyle = acc === bg ? textOnBg : acc;
    ctx.font = '800 34px sans-serif';
    ctx.fillText(
      `${livery.teamName.toUpperCase()}  ·  ${isHist ? 'CLASSIC ERA' : 'OFFICIAL BOX'}`,
      234,
      206,
      500
    );

    drawMotorBadge(ctx, livery.engine, 360, 356, 390, 98, '#0b101b', acc);

    // Tyre & Secondary Sponsor Column on right
    const textOnSec = getContrastTextColor(sec);
    ctx.fillStyle = textOnSec;
    ctx.font = '900 italic 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(livery.sponsors.tyre, w * 0.84, 128, 280);

    livery.sponsors.secondary.slice(0, 3).forEach((s, i) => {
      ctx.fillStyle = textOnSec;
      ctx.font = '800 30px sans-serif';
      ctx.fillText(s.toUpperCase(), w * 0.84, 236 + i * 74, 280);
    });
  }

  return finalizeCachedTexture(cacheKey, canvas, { anisotropy });
}
