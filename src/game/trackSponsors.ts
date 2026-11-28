import * as THREE from 'three';

export type SponsorCategory =
  | 'banks'
  | 'oil'
  | 'tech'
  | 'drinks'
  | 'tyres'
  | 'watches'
  | 'airlines'
  | 'motorsport';

export type SponsorEra = 'modern' | '90s' | '80s' | 'kart70s';

export type SponsorTextStyle =
  | 'bold_sans'
  | 'italic_speed'
  | 'serif_crest'
  | 'condensed_tech'
  | 'chevron_classic';

export type SponsorPattern =
  | 'crest_rails'
  | 'speed_stripes'
  | 'chevron_wings'
  | 'split_diagonal'
  | 'checkered_edge'
  | 'tech_grid'
  | 'classic_frame'
  | 'shell_band';

export type SponsorEmblem =
  | 'pecten'
  | 'crown'
  | 'star'
  | 'pzero'
  | 'sunburst'
  | 'smile'
  | 'chevron'
  | 'petro_diamond'
  | 'honda_h'
  | 'shield'
  | 'bulls'
  | 'wing'
  | 'drop'
  | 'maple'
  | 'none';

export interface TrackSponsorDef {
  id: string;
  name: string;
  subtitle?: string;
  category: SponsorCategory;
  bgColor: string;
  textColor: string;
  accentColor: string;
  secondaryColor?: string;
  textStyle: SponsorTextStyle;
  pattern: SponsorPattern;
  emblem?: SponsorEmblem;
  /** Relative frequency weight (higher = appears more often along track sequences) */
  weight: number;
  eras: SponsorEra[];
  /** Optional country or trackId whitelist for regional GP sponsors */
  countries?: string[];
  trackIds?: string[];
}

/**
 * Editable catalogue of real-life motorsport sponsors.
 * Adjust colors, emblems, or relative `weight` in one place.
 */
export const TRACK_SPONSORS: TrackSponsorDef[] = [
  // === GLOBAL MODERN F1 PARTNERS ===
  {
    id: 'shell_vpower',
    name: 'V-Power',
    category: 'oil',
    bgColor: '#dd1d21',
    textColor: '#ffffff',
    accentColor: '#ffd500',
    secondaryColor: '#ffffff',
    textStyle: 'italic_speed',
    pattern: 'shell_band',
    emblem: 'pecten',
    weight: 12,
    eras: ['modern', '90s', '80s'],
  },
  {
    id: 'pirelli_pzero',
    name: 'PIRELLI',
    subtitle: 'P ZERO',
    category: 'tyres',
    bgColor: '#0b0f19',
    textColor: '#facc15',
    accentColor: '#dc2626',
    secondaryColor: '#ffffff',
    textStyle: 'italic_speed',
    pattern: 'crest_rails',
    emblem: 'pzero',
    weight: 11,
    eras: ['modern', '90s'],
  },
  {
    id: 'rolex',
    name: 'ROLEX',
    subtitle: 'OFFICIAL TIMEPIECE',
    category: 'watches',
    bgColor: '#006039',
    textColor: '#f8fafc',
    accentColor: '#d4af37',
    textStyle: 'serif_crest',
    pattern: 'crest_rails',
    emblem: 'crown',
    weight: 11,
    eras: ['modern'],
  },
  {
    id: 'aramco',
    name: 'aramco',
    subtitle: 'POWERED BY SYNTHETIC FUEL',
    category: 'oil',
    bgColor: '#041e42',
    textColor: '#ffffff',
    accentColor: '#00b16a',
    secondaryColor: '#00a3e0',
    textStyle: 'bold_sans',
    pattern: 'speed_stripes',
    emblem: 'sunburst',
    weight: 10,
    eras: ['modern'],
  },
  {
    id: 'heineken_00',
    name: 'Heineken 0.0',
    subtitle: 'WHEN YOU DRIVE, NEVER DRINK',
    category: 'drinks',
    bgColor: '#006837',
    textColor: '#ffffff',
    accentColor: '#dc2626',
    secondaryColor: '#e2e8f0',
    textStyle: 'bold_sans',
    pattern: 'crest_rails',
    emblem: 'star',
    weight: 10,
    eras: ['modern'],
  },
  {
    id: 'dhl_express',
    name: 'DHL',
    subtitle: 'OFFICIAL LOGISTICS PARTNER',
    category: 'airlines',
    bgColor: '#ffcc00',
    textColor: '#d40511',
    accentColor: '#d40511',
    secondaryColor: '#111827',
    textStyle: 'italic_speed',
    pattern: 'speed_stripes',
    emblem: 'none',
    weight: 9,
    eras: ['modern'],
  },
  {
    id: 'qatar_airways',
    name: 'QATAR AIRWAYS',
    subtitle: 'OFFICIAL AIRLINE PARTNER',
    category: 'airlines',
    bgColor: '#5c0632',
    textColor: '#ffffff',
    accentColor: '#d4af37',
    textStyle: 'serif_crest',
    pattern: 'split_diagonal',
    emblem: 'wing',
    weight: 8,
    eras: ['modern'],
  },
  {
    id: 'aws_cloud',
    name: 'aws',
    subtitle: 'F1 INSIGHTS · CLOUD TELEMETRY',
    category: 'tech',
    bgColor: '#232f3e',
    textColor: '#ffffff',
    accentColor: '#ff9900',
    textStyle: 'bold_sans',
    pattern: 'tech_grid',
    emblem: 'smile',
    weight: 8,
    eras: ['modern'],
  },
  {
    id: 'msc_cruises',
    name: 'MSC CRUISES',
    subtitle: 'WORLD CHAMPIONSHIP',
    category: 'airlines',
    bgColor: '#002244',
    textColor: '#ffffff',
    accentColor: '#d4af37',
    textStyle: 'serif_crest',
    pattern: 'crest_rails',
    emblem: 'star',
    weight: 7,
    eras: ['modern'],
  },
  {
    id: 'lenovo_f1',
    name: 'Lenovo',
    subtitle: 'OFFICIAL TECHNOLOGY',
    category: 'tech',
    bgColor: '#e2231a',
    textColor: '#ffffff',
    accentColor: '#0f172a',
    textStyle: 'bold_sans',
    pattern: 'split_diagonal',
    emblem: 'none',
    weight: 7,
    eras: ['modern'],
  },
  {
    id: 'crypto_com',
    name: 'crypto.com',
    subtitle: 'GLOBAL PARTNER',
    category: 'banks',
    bgColor: '#0b1426',
    textColor: '#ffffff',
    accentColor: '#1199fa',
    textStyle: 'condensed_tech',
    pattern: 'tech_grid',
    emblem: 'shield',
    weight: 6,
    eras: ['modern'],
  },
  {
    id: 'santander_bank',
    name: 'Santander',
    subtitle: 'OFFICIAL BANKING PARTNER',
    category: 'banks',
    bgColor: '#ec0000',
    textColor: '#ffffff',
    accentColor: '#ffffff',
    textStyle: 'bold_sans',
    pattern: 'speed_stripes',
    emblem: 'none',
    weight: 6,
    eras: ['modern'],
  },

  // === REGIONAL REAL GRAND PRIX SPONSORS (ALL 16 CIRCUITS) ===
  {
    id: 'br_petrobras',
    name: 'PETROBRAS',
    subtitle: 'BRASIL · INTERLAGOS',
    category: 'oil',
    bgColor: '#007a33',
    textColor: '#fde047',
    accentColor: '#facc15',
    secondaryColor: '#003f87',
    textStyle: 'bold_sans',
    pattern: 'split_diagonal',
    emblem: 'petro_diamond',
    weight: 12,
    eras: ['modern', '90s', '80s', 'kart70s'],
    countries: ['Brasil'],
    trackIds: ['interlagos'],
  },
  {
    id: 'br_porto_seguro',
    name: 'PORTO SEGURO',
    subtitle: 'GRANDE PRÊMIO DE SÃO PAULO',
    category: 'banks',
    bgColor: '#0046ad',
    textColor: '#ffffff',
    accentColor: '#38bdf8',
    textStyle: 'bold_sans',
    pattern: 'speed_stripes',
    emblem: 'none',
    weight: 9,
    eras: ['modern', '90s'],
    countries: ['Brasil'],
    trackIds: ['interlagos'],
  },
  {
    id: 'mc_tag_heuer',
    name: 'TAG HEUER',
    subtitle: 'MONACO GRAND PRIX',
    category: 'watches',
    bgColor: '#0f172a',
    textColor: '#ffffff',
    accentColor: '#dc2626',
    secondaryColor: '#16a34a',
    textStyle: 'bold_sans',
    pattern: 'crest_rails',
    emblem: 'shield',
    weight: 12,
    eras: ['modern', '90s', '80s'],
    countries: ['Mônaco'],
    trackIds: ['monaco'],
  },
  {
    id: 'it_brembo',
    name: 'brembo',
    subtitle: 'ITALIA · HIGH PERFORMANCE BRAKES',
    category: 'motorsport',
    bgColor: '#c8102e',
    textColor: '#ffffff',
    accentColor: '#111827',
    textStyle: 'italic_speed',
    pattern: 'speed_stripes',
    emblem: 'wing',
    weight: 11,
    eras: ['modern', '90s', '80s'],
    countries: ['Itália'],
    trackIds: ['monza', 'imola'],
  },
  {
    id: 'jp_honda',
    name: 'HONDA',
    subtitle: 'SUZUKA CIRCUIT · JAPAN',
    category: 'motorsport',
    bgColor: '#cc0000',
    textColor: '#ffffff',
    accentColor: '#ffffff',
    textStyle: 'bold_sans',
    pattern: 'crest_rails',
    emblem: 'honda_h',
    weight: 12,
    eras: ['modern', '90s', '80s'],
    countries: ['Japão'],
    trackIds: ['suzuka'],
  },
  {
    id: 'uk_petronas',
    name: 'PETRONAS',
    subtitle: 'SILVERSTONE · SYNTIUM',
    category: 'oil',
    bgColor: '#003b36',
    textColor: '#ffffff',
    accentColor: '#00d2be',
    textStyle: 'bold_sans',
    pattern: 'split_diagonal',
    emblem: 'drop',
    weight: 11,
    eras: ['modern'],
    countries: ['Reino Unido'],
    trackIds: ['silverstone', 'donington'],
  },
  {
    id: 'at_redbull',
    name: 'Red Bull',
    subtitle: 'SPIELBERG · ÖSTERREICH',
    category: 'drinks',
    bgColor: '#0a1d4e',
    textColor: '#facc15',
    accentColor: '#dc2626',
    secondaryColor: '#ffffff',
    textStyle: 'italic_speed',
    pattern: 'split_diagonal',
    emblem: 'bulls',
    weight: 12,
    eras: ['modern'],
    countries: ['Áustria'],
    trackIds: ['red_bull_ring'],
  },
  {
    id: 'be_total_spa',
    name: 'TotalEnergies',
    subtitle: 'SPA-FRANCORCHAMPS · BELGIUM',
    category: 'oil',
    bgColor: '#0f172a',
    textColor: '#ffffff',
    accentColor: '#ef4444',
    secondaryColor: '#38bdf8',
    textStyle: 'bold_sans',
    pattern: 'speed_stripes',
    emblem: 'drop',
    weight: 10,
    eras: ['modern', '90s'],
    countries: ['Bélgica'],
    trackIds: ['spa'],
  },
  {
    id: 'ae_etihad',
    name: 'ETIHAD AIRWAYS',
    subtitle: 'YAS MARINA · ABU DHABI',
    category: 'airlines',
    bgColor: '#2c1f16',
    textColor: '#f8fafc',
    accentColor: '#d4af37',
    textStyle: 'serif_crest',
    pattern: 'crest_rails',
    emblem: 'crown',
    weight: 11,
    eras: ['modern'],
    countries: ['Emirados Árabes'],
    trackIds: ['yas_marina'],
  },
  {
    id: 'sg_airlines',
    name: 'SINGAPORE AIRLINES',
    subtitle: 'MARINA BAY NIGHT RACE',
    category: 'airlines',
    bgColor: '#002664',
    textColor: '#ffffff',
    accentColor: '#f4a900',
    textStyle: 'serif_crest',
    pattern: 'split_diagonal',
    emblem: 'wing',
    weight: 11,
    eras: ['modern'],
    countries: ['Singapura'],
    trackIds: ['marina_bay'],
  },
  {
    id: 'us_dell',
    name: 'DELL',
    subtitle: 'AUSTIN TEXAS · COTA',
    category: 'tech',
    bgColor: '#007db8',
    textColor: '#ffffff',
    accentColor: '#facc15',
    textStyle: 'bold_sans',
    pattern: 'tech_grid',
    emblem: 'none',
    weight: 10,
    eras: ['modern'],
    countries: ['EUA'],
    trackIds: ['cota'],
  },
  {
    id: 'hu_mol',
    name: 'MOL GROUP',
    subtitle: 'HUNGARORING · BUDAPEST',
    category: 'oil',
    bgColor: '#005a32',
    textColor: '#ffffff',
    accentColor: '#dc2626',
    textStyle: 'bold_sans',
    pattern: 'speed_stripes',
    emblem: 'drop',
    weight: 10,
    eras: ['modern', '90s'],
    countries: ['Hungria'],
    trackIds: ['hungaroring'],
  },
  {
    id: 'nl_zandvoort',
    name: 'Heineken · NL',
    subtitle: 'DUTCH GRAND PRIX · ZANDVOORT',
    category: 'drinks',
    bgColor: '#006837',
    textColor: '#ffffff',
    accentColor: '#f97316',
    textStyle: 'bold_sans',
    pattern: 'crest_rails',
    emblem: 'star',
    weight: 11,
    eras: ['modern'],
    countries: ['Holanda'],
    trackIds: ['zandvoort'],
  },
  {
    id: 'ca_aircanada',
    name: 'AIR CANADA',
    subtitle: 'MONTREAL · GILLES VILLENEUVE',
    category: 'airlines',
    bgColor: '#0b0f19',
    textColor: '#ffffff',
    accentColor: '#d80621',
    textStyle: 'bold_sans',
    pattern: 'crest_rails',
    emblem: 'maple',
    weight: 11,
    eras: ['modern', '90s'],
    countries: ['Canadá'],
    trackIds: ['montreal'],
  },
  {
    id: 'de_bilstein',
    name: 'BILSTEIN',
    subtitle: 'NÜRBURGRING · EIFEL',
    category: 'motorsport',
    bgColor: '#004b87',
    textColor: '#facc15',
    accentColor: '#facc15',
    textStyle: 'bold_sans',
    pattern: 'speed_stripes',
    emblem: 'none',
    weight: 11,
    eras: ['modern', '90s', '80s'],
    countries: ['Alemanha'],
    trackIds: ['nurburgring'],
  },

  // === HISTORIC STORY MODE (1970s KART, 1980s & 1990s F1) ===
  {
    id: 'hist_marlboro',
    name: 'Marlboro',
    subtitle: 'WORLD CHAMPIONSHIP',
    category: 'motorsport',
    bgColor: '#cc1818',
    textColor: '#ffffff',
    accentColor: '#111827',
    textStyle: 'chevron_classic',
    pattern: 'chevron_wings',
    emblem: 'chevron',
    weight: 11,
    eras: ['80s', '90s'],
  },
  {
    id: 'hist_goodyear',
    name: 'GOODYEAR',
    subtitle: 'EAGLE F1 TYRES',
    category: 'tyres',
    bgColor: '#002f6c',
    textColor: '#ffd100',
    accentColor: '#ffffff',
    textStyle: 'italic_speed',
    pattern: 'classic_frame',
    emblem: 'wing',
    weight: 11,
    eras: ['80s', '90s'],
  },
  {
    id: 'hist_mobil1',
    name: 'Mobil 1',
    subtitle: 'SYNTHETIC LUBRICANT',
    category: 'oil',
    bgColor: '#f1f5f9',
    textColor: '#004b87',
    accentColor: '#dc2626',
    textStyle: 'bold_sans',
    pattern: 'classic_frame',
    emblem: 'drop',
    weight: 9,
    eras: ['80s', '90s'],
  },
  {
    id: 'hist_tagheuer',
    name: 'TAG Heuer',
    subtitle: 'OFFICIAL TIMEKEEPER',
    category: 'watches',
    bgColor: '#006837',
    textColor: '#ffffff',
    accentColor: '#dc2626',
    textStyle: 'serif_crest',
    pattern: 'classic_frame',
    emblem: 'shield',
    weight: 9,
    eras: ['80s', '90s'],
  },
  {
    id: 'hist_elf',
    name: 'elf',
    subtitle: 'CARBURANTS COMPÉTITION',
    category: 'oil',
    bgColor: '#003a8f',
    textColor: '#ffffff',
    accentColor: '#dc2626',
    textStyle: 'bold_sans',
    pattern: 'checkered_edge',
    emblem: 'drop',
    weight: 8,
    eras: ['80s', '90s'],
  },
  {
    id: 'hist_canon',
    name: 'Canon',
    subtitle: 'WORLDWIDE PARTNER',
    category: 'tech',
    bgColor: '#f8fafc',
    textColor: '#cc0000',
    accentColor: '#111827',
    textStyle: 'serif_crest',
    pattern: 'classic_frame',
    emblem: 'none',
    weight: 8,
    eras: ['80s', '90s'],
  },
  {
    id: 'hist_agip',
    name: 'Agip',
    subtitle: 'FORMULA 1 FUEL',
    category: 'oil',
    bgColor: '#ffd100',
    textColor: '#111827',
    accentColor: '#dc2626',
    textStyle: 'bold_sans',
    pattern: 'classic_frame',
    emblem: 'none',
    weight: 7,
    eras: ['80s', '90s'],
  },
  {
    id: 'hist_castrol',
    name: 'Castrol',
    subtitle: 'RACING LUBRICANTS',
    category: 'oil',
    bgColor: '#006837',
    textColor: '#ffffff',
    accentColor: '#dc2626',
    textStyle: 'italic_speed',
    pattern: 'classic_frame',
    emblem: 'drop',
    weight: 10,
    eras: ['kart70s', '80s', '90s'],
  },
  {
    id: 'hist_kart_parilla',
    name: 'PARILLA 100',
    subtitle: 'KARTING CHAMPIONSHIP',
    category: 'motorsport',
    bgColor: '#1c1917',
    textColor: '#facc15',
    accentColor: '#dc2626',
    textStyle: 'condensed_tech',
    pattern: 'checkered_edge',
    emblem: 'wing',
    weight: 8,
    eras: ['kart70s'],
  },
  {
    id: 'hist_kart_vega',
    name: 'VEGA TYRES',
    subtitle: 'PNEUS KARTING 1978',
    category: 'tyres',
    bgColor: '#14532d',
    textColor: '#ffffff',
    accentColor: '#facc15',
    textStyle: 'italic_speed',
    pattern: 'classic_frame',
    emblem: 'star',
    weight: 8,
    eras: ['kart70s'],
  },
];

export interface SponsorAtlasSlot {
  sponsor: TrackSponsorDef;
  col: number;
  row: number;
  /** Normalized UV rect [u0, v0, du, dv] with anti-bleed padding */
  uvSlot: [number, number, number, number];
}

export interface SponsorAtlasBuildResult {
  texture: THREE.CanvasTexture;
  slots: SponsorAtlasSlot[];
  weightedOrder: number[];
  cols: number;
  rows: number;
}

export function resolveSponsorEra(
  isHistoricEra: boolean,
  parsedEraYear: number | null
): SponsorEra {
  if (!isHistoricEra) return 'modern';
  if (parsedEraYear && parsedEraYear <= 1980) return 'kart70s';
  if (parsedEraYear && parsedEraYear <= 1989) return '80s';
  return '90s';
}

export function selectSponsorsForCircuit(
  trackId: string,
  country: string,
  era: SponsorEra
): TrackSponsorDef[] {
  const eraMatches = TRACK_SPONSORS.filter((s) => s.eras.includes(era));
  const regional = eraMatches.filter(
    (s) =>
      (s.trackIds && s.trackIds.includes(trackId)) ||
      (s.countries && s.countries.includes(country))
  );
  const globalPool = eraMatches.filter((s) => !s.trackIds && !s.countries);
  const combined = [...regional, ...globalPool];
  return combined.length > 0 ? combined : TRACK_SPONSORS.slice(0, 8);
}

function drawBrandEmblem(
  ctx: CanvasRenderingContext2D,
  emblem: SponsorEmblem | undefined,
  cx: number,
  cy: number,
  size: number,
  sponsor: TrackSponsorDef
) {
  if (!emblem || emblem === 'none') return;
  ctx.save();
  ctx.translate(cx, cy);

  if (emblem === 'pecten') {
    // Classic red-rimmed golden Shell scallop ("pecten") silhouette
    const r = size * 0.48;
    ctx.fillStyle = '#dd1d21';
    ctx.beginPath();
    ctx.arc(0, -r * 0.08, r * 1.05, Math.PI * 0.92, Math.PI * 2.08);
    ctx.lineTo(r * 0.36, r * 0.85);
    ctx.lineTo(-r * 0.36, r * 0.85);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffd500';
    ctx.beginPath();
    ctx.arc(0, -r * 0.08, r * 0.88, Math.PI * 0.95, Math.PI * 2.05);
    ctx.lineTo(r * 0.28, r * 0.72);
    ctx.lineTo(-r * 0.28, r * 0.72);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#dd1d21';
    ctx.lineWidth = Math.max(2, size * 0.045);
    for (let k = -2; k <= 2; k++) {
      const ang = -Math.PI / 2 + k * 0.32;
      ctx.beginPath();
      ctx.moveTo(k * r * 0.06, r * 0.62);
      ctx.lineTo(Math.cos(ang) * r * 0.82, Math.sin(ang) * r * 0.82 - r * 0.08);
      ctx.stroke();
    }
  } else if (emblem === 'crown') {
    // Gold 5-point watchmakers crown
    const s = size * 0.42;
    ctx.fillStyle = sponsor.accentColor;
    ctx.beginPath();
    ctx.moveTo(-s * 0.7, s * 0.55);
    ctx.lineTo(-s * 0.9, -s * 0.25);
    ctx.lineTo(-s * 0.4, s * 0.15);
    ctx.lineTo(-s * 0.45, -s * 0.65);
    ctx.lineTo(-s * 0.12, s * 0.08);
    ctx.lineTo(0, -s * 0.82);
    ctx.lineTo(s * 0.12, s * 0.08);
    ctx.lineTo(s * 0.45, -s * 0.65);
    ctx.lineTo(s * 0.4, s * 0.15);
    ctx.lineTo(s * 0.9, -s * 0.25);
    ctx.lineTo(s * 0.7, s * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-s * 0.72, s * 0.62, s * 1.44, s * 0.18);
  } else if (emblem === 'star') {
    // 5-pointed star (Heineken / Vega)
    const outer = size * 0.44;
    const inner = size * 0.18;
    ctx.fillStyle = sponsor.accentColor;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
  } else if (emblem === 'pzero') {
    // Elongated red bar with bold yellow PIRELLI badge
    const w = size * 1.35;
    const h = size * 0.52;
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-w * 0.44, -h * 0.26, w * 0.88, h * 0.52);
  } else if (emblem === 'sunburst') {
    // Radial clean green/blue petals
    const r = size * 0.4;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.fillStyle = i % 2 === 0 ? sponsor.accentColor : sponsor.secondaryColor || sponsor.accentColor;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 0.65, Math.sin(a) * r * 0.65, r * 0.24, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(2, size * 0.05);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
    ctx.stroke();
  } else if (emblem === 'smile') {
    // Curved AWS orange arrow
    const s = size * 0.55;
    ctx.strokeStyle = sponsor.accentColor;
    ctx.lineWidth = Math.max(3, size * 0.09);
    ctx.beginPath();
    ctx.arc(0, -s * 0.25, s * 0.8, Math.PI * 0.24, Math.PI * 0.76);
    ctx.stroke();
    ctx.fillStyle = sponsor.accentColor;
    ctx.beginPath();
    ctx.moveTo(s * 0.56, s * 0.26);
    ctx.lineTo(s * 0.78, s * 0.14);
    ctx.lineTo(s * 0.72, s * 0.44);
    ctx.closePath();
    ctx.fill();
  } else if (emblem === 'chevron') {
    // Classic pointed racing chevron
    const s = size * 0.48;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-s * 0.8, s * 0.6);
    ctx.lineTo(0, -s * 0.55);
    ctx.lineTo(s * 0.8, s * 0.6);
    ctx.lineTo(0, 0.05 * s);
    ctx.closePath();
    ctx.fill();
  } else if (emblem === 'petro_diamond') {
    // Green/yellow diamond crest
    const s = size * 0.46;
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s, 0);
    ctx.lineTo(0, s);
    ctx.lineTo(-s, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#007a33';
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.55);
    ctx.lineTo(s * 0.55, 0);
    ctx.lineTo(0, s * 0.55);
    ctx.lineTo(-s * 0.55, 0);
    ctx.closePath();
    ctx.fill();
  } else if (emblem === 'honda_h') {
    // Rounded rectangular white H badge
    const s = size * 0.45;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(3, size * 0.08);
    ctx.strokeRect(-s, -s * 0.85, s * 2, s * 1.7);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-s * 0.62, -s * 0.65, s * 0.28, s * 1.3);
    ctx.fillRect(s * 0.34, -s * 0.65, s * 0.28, s * 1.3);
    ctx.fillRect(-s * 0.38, -s * 0.14, s * 0.76, s * 0.28);
  } else if (emblem === 'shield') {
    const s = size * 0.44;
    ctx.fillStyle = sponsor.accentColor;
    ctx.beginPath();
    ctx.moveTo(-s * 0.82, -s * 0.8);
    ctx.lineTo(s * 0.82, -s * 0.8);
    ctx.lineTo(s * 0.82, s * 0.1);
    ctx.lineTo(0, s * 0.92);
    ctx.lineTo(-s * 0.82, s * 0.1);
    ctx.closePath();
    ctx.fill();
    if (sponsor.secondaryColor) {
      ctx.fillStyle = sponsor.secondaryColor;
      ctx.fillRect(-s * 0.62, -s * 0.6, s * 1.24, s * 0.34);
    }
  } else if (emblem === 'bulls') {
    // Golden solar disk flanked by bold red speed triangles
    const r = size * 0.38;
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(-r * 1.35, -r * 0.2);
    ctx.lineTo(-r * 0.25, -r * 0.55);
    ctx.lineTo(-r * 0.25, r * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(r * 1.35, -r * 0.2);
    ctx.lineTo(r * 0.25, -r * 0.55);
    ctx.lineTo(r * 0.25, r * 0.45);
    ctx.closePath();
    ctx.fill();
  } else if (emblem === 'wing') {
    const s = size * 0.48;
    ctx.fillStyle = sponsor.accentColor;
    for (let i = 0; i < 3; i++) {
      ctx.fillRect(-s, -s * 0.55 + i * s * 0.38, s * (2.0 - i * 0.38), s * 0.22);
    }
  } else if (emblem === 'drop') {
    const s = size * 0.46;
    ctx.fillStyle = sponsor.accentColor;
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.quadraticCurveTo(s * 0.9, s * 0.2, 0, s);
    ctx.quadraticCurveTo(-s * 0.9, s * 0.2, 0, -s);
    ctx.closePath();
    ctx.fill();
  } else if (emblem === 'maple') {
    const r = size * 0.45;
    ctx.strokeStyle = sponsor.accentColor;
    ctx.lineWidth = Math.max(2, size * 0.06);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = sponsor.accentColor;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.72);
    ctx.lineTo(r * 0.22, -r * 0.22);
    ctx.lineTo(r * 0.65, -r * 0.15);
    ctx.lineTo(r * 0.32, r * 0.22);
    ctx.lineTo(r * 0.44, r * 0.62);
    ctx.lineTo(0, r * 0.38);
    ctx.lineTo(-r * 0.44, r * 0.62);
    ctx.lineTo(-r * 0.32, r * 0.22);
    ctx.lineTo(-r * 0.65, -r * 0.15);
    ctx.lineTo(-r * 0.22, -r * 0.22);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

function drawSponsorCell(
  ctx: CanvasRenderingContext2D,
  sponsor: TrackSponsorDef,
  x: number,
  y: number,
  w: number,
  h: number,
  isHistoric: boolean
) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  // Dark slim border pad prevents mipmap atlas bleed between adjacent cells
  const pad = Math.max(3, Math.round(h * 0.025));
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(x, y, w, h);

  const ix = x + pad;
  const iy = y + pad;
  const iw = w - pad * 2;
  const ih = h - pad * 2;

  ctx.fillStyle = sponsor.bgColor;
  ctx.fillRect(ix, iy, iw, ih);

  // Subtle painted wall sheen
  const sheen = ctx.createLinearGradient(ix, iy, ix, iy + ih);
  sheen.addColorStop(0, isHistoric ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.12)');
  sheen.addColorStop(0.55, 'rgba(255,255,255,0.0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = sheen;
  ctx.fillRect(ix, iy, iw, ih);

  const fontPrefix =
    sponsor.textStyle === 'italic_speed'
      ? 'italic 900'
      : sponsor.textStyle === 'serif_crest'
      ? '900'
      : sponsor.textStyle === 'condensed_tech'
      ? '800'
      : '900';
  const fontFamily =
    sponsor.textStyle === 'serif_crest'
      ? 'Georgia, "Times New Roman", serif'
      : sponsor.textStyle === 'condensed_tech'
      ? '"Trebuchet MS", "Arial Narrow", sans-serif'
      : 'system-ui, -apple-system, "Segoe UI", sans-serif';

  // === REAL-LIFE SHELL V-POWER BAND LAYOUT (matches pit-wall reference photo) ===
  if (sponsor.pattern === 'shell_band') {
    const whiteBandW = iw * 0.21;
    const whiteBandX = ix + iw * 0.08;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(whiteBandX, iy, whiteBandW, ih);

    drawBrandEmblem(
      ctx,
      'pecten',
      whiteBandX + whiteBandW * 0.5,
      iy + ih * 0.5,
      ih * 0.84,
      sponsor
    );

    // Huge bold white italic "V-Power" filling the right 70% of panel height
    const textRegionX = whiteBandX + whiteBandW + iw * 0.035;
    const textRegionW = ix + iw - textRegionX - iw * 0.04;
    let mainSize = Math.round(ih * 0.72);
    const minMain = Math.round(ih * 0.34);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    while (mainSize > minMain) {
      ctx.font = `italic 900 ${mainSize}px system-ui, -apple-system, "Segoe UI", sans-serif`;
      if (ctx.measureText(sponsor.name).width <= textRegionW) break;
      mainSize -= 3;
    }
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillText(sponsor.name, textRegionX + 2, iy + ih * 0.53 + 2);
    ctx.fillStyle = sponsor.textColor;
    ctx.fillText(sponsor.name, textRegionX, iy + ih * 0.53);

    ctx.restore();
    return;
  }

  // Standard architectural F1 wall-wrap layout (4:1 aspect)
  const barH = Math.max(3, Math.round(ih * 0.08));
  const sideW = Math.max(2, Math.round(iw * 0.028));

  if (sponsor.pattern === 'chevron_wings') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(ix, iy);
    ctx.lineTo(ix + iw * 0.11, iy);
    ctx.lineTo(ix + iw * 0.05, iy + ih * 0.5);
    ctx.lineTo(ix + iw * 0.11, iy + ih);
    ctx.lineTo(ix, iy + ih);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(ix + iw, iy);
    ctx.lineTo(ix + iw * 0.89, iy);
    ctx.lineTo(ix + iw * 0.95, iy + ih * 0.5);
    ctx.lineTo(ix + iw * 0.89, iy + ih);
    ctx.lineTo(ix + iw, iy + ih);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = sponsor.accentColor;
    ctx.fillRect(ix, iy + ih - barH, iw, barH);
  } else if (sponsor.pattern === 'speed_stripes') {
    ctx.fillStyle = sponsor.accentColor;
    ctx.fillRect(ix, iy, sideW, ih);
    ctx.fillRect(ix + iw - sideW, iy, sideW, ih);
    ctx.fillRect(ix, iy + ih - barH, iw, barH);

    const stripeLen = iw * 0.065;
    const stripeH = Math.max(4, Math.round(ih * 0.07));
    ctx.fillRect(ix + iw - sideW - 10 - stripeLen, iy + ih * 0.2, stripeLen, stripeH);
    ctx.fillRect(ix + iw - sideW - 10 - stripeLen * 0.65, iy + ih * 0.34, stripeLen * 0.65, stripeH);
  } else if (sponsor.pattern === 'split_diagonal') {
    ctx.fillStyle = sponsor.accentColor;
    ctx.beginPath();
    ctx.moveTo(ix, iy);
    ctx.lineTo(ix + iw * 0.08, iy);
    ctx.lineTo(ix + iw * 0.035, iy + ih);
    ctx.lineTo(ix, iy + ih);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(ix + iw, iy);
    ctx.lineTo(ix + iw * 0.92, iy);
    ctx.lineTo(ix + iw * 0.965, iy + ih);
    ctx.lineTo(ix + iw, iy + ih);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(ix, iy + ih - barH, iw, barH);
  } else if (sponsor.pattern === 'checkered_edge') {
    const sq = Math.max(8, Math.round(ih / 4));
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 2; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? sponsor.accentColor : sponsor.textColor;
        ctx.fillRect(ix + c * sq, iy + r * sq, sq, sq);
        ctx.fillRect(ix + iw - (c + 1) * sq, iy + r * sq, sq, sq);
      }
    }
    ctx.fillStyle = sponsor.accentColor;
    ctx.fillRect(ix, iy + ih - barH, iw, barH);
  } else if (sponsor.pattern === 'tech_grid') {
    ctx.fillStyle = sponsor.accentColor;
    ctx.fillRect(ix, iy, sideW, ih);
    ctx.fillRect(ix + iw - sideW, iy, sideW, ih);
    ctx.fillRect(ix, iy + ih - barH, iw, barH);
  } else if (sponsor.pattern === 'crest_rails') {
    ctx.fillStyle = sponsor.accentColor;
    ctx.fillRect(ix, iy, iw, Math.max(4, Math.round(barH * 0.72)));
    ctx.fillRect(ix, iy + ih - barH, iw, barH);
    ctx.fillRect(ix, iy, sideW, ih);
    ctx.fillRect(ix + iw - sideW, iy, sideW, ih);
  } else {
    ctx.fillStyle = sponsor.accentColor;
    ctx.fillRect(ix, iy, sideW, ih);
    ctx.fillRect(ix + iw - sideW, iy, sideW, ih);
    ctx.fillRect(ix, iy + ih - barH, iw, barH);
  }

  // Left emblem flanking the main bold wordmark
  const hasEmblem = Boolean(sponsor.emblem && sponsor.emblem !== 'none');
  if (hasEmblem) {
    drawBrandEmblem(
      ctx,
      sponsor.emblem,
      ix + iw * 0.16,
      iy + ih * 0.48,
      ih * 0.68,
      sponsor
    );
  }

  const hasSub = Boolean(sponsor.subtitle && sponsor.subtitle.length > 0);
  const textCenterX = hasEmblem ? ix + iw * 0.58 : ix + iw * 0.5;
  const textMaxW = hasEmblem ? iw * 0.64 : iw * 0.78;
  const mainCenterY = hasSub ? iy + ih * 0.43 : iy + ih * 0.5;

  let mainSize = Math.round(ih * (hasSub ? 0.52 : 0.66));
  const minMain = Math.round(ih * 0.24);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  while (mainSize > minMain) {
    ctx.font = `${fontPrefix} ${mainSize}px ${fontFamily}`;
    if (ctx.measureText(sponsor.name).width <= textMaxW) break;
    mainSize -= 3;
  }

  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillText(sponsor.name, textCenterX + 1.5, mainCenterY + 2);
  ctx.fillStyle = sponsor.textColor;
  ctx.fillText(sponsor.name, textCenterX, mainCenterY);

  if (hasSub && sponsor.subtitle) {
    const subMaxW = hasEmblem ? iw * 0.62 : iw * 0.74;
    let subSize = Math.round(ih * 0.165);
    const minSub = Math.round(ih * 0.105);
    while (subSize > minSub) {
      ctx.font = `800 ${subSize}px system-ui, sans-serif`;
      if (ctx.measureText(sponsor.subtitle).width <= subMaxW) break;
      subSize -= 1;
    }
    ctx.fillStyle =
      sponsor.pattern === 'chevron_wings'
        ? '#ffffff'
        : sponsor.secondaryColor || sponsor.accentColor;
    ctx.fillText(sponsor.subtitle, textCenterX, iy + ih * 0.77);
  }

  ctx.restore();
}

/**
 * Generates ONE shared procedural CanvasTexture atlas (4096x1024 on High/Ultra,
 * 2048x512 on Medium/Low) so 4:1 F1 barrier wraps render without horizontal stretch.
 */
export function buildSponsorAtlasTexture(
  trackId: string,
  country: string,
  isHistoricEra: boolean,
  parsedEraYear: number | null,
  propTexSize: number,
  anisotropy: number
): SponsorAtlasBuildResult {
  const era = resolveSponsorEra(isHistoricEra, parsedEraYear);
  const pool = selectSponsorsForCircuit(trackId, country, era);
  const cols = 4;
  const rows = 4;
  const totalSlots = cols * rows;

  // Cap sponsor atlas CanvasTexture at 1024x256 (512x128 on low), keeping 4:1 F1 wall-panel cell ratio
  const atlasW = propTexSize >= 512 ? 1024 : 512;
  const atlasH = atlasW / 4;
  const cellW = atlasW / cols;
  const cellH = atlasH / rows;

  const canvas = document.createElement('canvas');
  canvas.width = atlasW;
  canvas.height = atlasH;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, atlasW, atlasH);

  const slots: SponsorAtlasSlot[] = [];
  const weightedOrder: number[] = [];

  for (let idx = 0; idx < totalSlots; idx++) {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const sponsor = pool[idx % pool.length];
    const x = col * cellW;
    const y = row * cellH;

    drawSponsorCell(ctx, sponsor, x, y, cellW, cellH, isHistoricEra);

    // Inset UV by cell margin so mipmaps never bleed across adjacent cells.
    const uPad = 2 / atlasW;
    const vPad = 2 / atlasH;
    const u0 = col / cols + uPad;
    const du = 1 / cols - uPad * 2;
    const vBottom = 1 - (row + 1) / rows + vPad;
    const dv = 1 / rows - vPad * 2;

    slots.push({
      sponsor,
      col,
      row,
      uvSlot: [u0, vBottom, du, dv],
    });

    const repeatCount = Math.max(1, Math.min(4, Math.round(sponsor.weight / 3)));
    for (let w = 0; w < repeatCount; w++) {
      weightedOrder.push(idx);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;

  return {
    texture,
    slots,
    weightedOrder: weightedOrder.length > 0 ? weightedOrder : [0],
    cols,
    rows,
  };
}
