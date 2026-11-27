import {
  CareerTierId,
  LeaderboardEntry,
  LeaderboardRegionId,
  MyCareerSave,
  RankedLeaderboardRow,
} from '../types/game';
import {
  computeOverallRating,
  getCarUpgradeSummary,
  getDriverFullName,
} from './myCareerData';

export interface LeaderboardRegionMeta {
  id: LeaderboardRegionId;
  label: string;
  shortLabel: string;
}

export const LEADERBOARD_REGIONS: LeaderboardRegionMeta[] = [
  { id: 'america_sul', label: 'América do Sul', shortLabel: 'Am. Sul' },
  { id: 'europa', label: 'Europa', shortLabel: 'Europa' },
  { id: 'america_norte', label: 'América do Norte', shortLabel: 'Am. Norte' },
  { id: 'asia_oceania', label: 'Ásia & Oceania', shortLabel: 'Ásia/Oceania' },
];

export function getRegionForCountryCode(countryCode: string): LeaderboardRegionId {
  const code = (countryCode || '').trim().toUpperCase();
  if (['BRA', 'ARG', 'COL', 'CHL', 'URU', 'PER', 'ECU'].includes(code)) {
    return 'america_sul';
  }
  if (['USA', 'CAN', 'MEX'].includes(code)) {
    return 'america_norte';
  }
  if (['JPN', 'AUS', 'NZL', 'CHN', 'KOR', 'IND', 'THA', 'IDN'].includes(code)) {
    return 'asia_oceania';
  }
  return 'europa';
}

export function getRegionLabel(region: LeaderboardRegionId): string {
  return LEADERBOARD_REGIONS.find((r) => r.id === region)?.label || 'Mundial';
}

/**
 * Calcula o rating oficial do piloto na Carreira (escala ~40.0 a 99.9).
 * Piloto recém-criado no Kart (OVR ~46, sem vitórias) inicia em ~41.8,
 * posicionado nas últimas colocações entre os ~200 pilotos do ranking.
 */
export function computeCareerLeaderboardRating(save: MyCareerSave): number {
  const ovr = computeOverallRating(save.attributes);
  const tierFloor: Record<CareerTierId, number> = {
    kart: 16.0,
    f4: 19.5,
    f3: 23.0,
    f2: 26.5,
    f1: 30.0,
  };
  const upgrades = getCarUpgradeSummary(save);
  const carPerfBonus = (upgrades.totalInstalled / Math.max(1, upgrades.maxTotal)) * 3.5;

  const stats = save.stats;
  const trophyBonus = Math.min(
    8.5,
    (stats.championships || 0) * 2.2 +
      (stats.wins || 0) * 0.14 +
      (stats.podiums || 0) * 0.04 +
      (stats.poles || 0) * 0.08 +
      (stats.fastestLaps || 0) * 0.06 +
      (stats.driverOfTheDay || 0) * 0.08
  );
  const repBonus = Math.min(2.5, Math.max(0, (save.reputation || 0) / 300));
  const raw = ovr * 0.56 + tierFloor[save.tier] + carPerfBonus + trophyBonus + repBonus;
  return Math.round(Math.max(35, Math.min(99.9, raw)) * 10) / 10;
}

export function buildLeaderboardEntryFromCareer(
  save: MyCareerSave,
  entryId: string,
  uid?: string
): LeaderboardEntry {
  const fullName = getDriverFullName(save.driver).slice(0, 48);
  const countryCode = (save.driver.countryCode || 'BRA').slice(0, 4).toUpperCase();
  const nationality = (save.driver.nationality || 'Brasil').slice(0, 40);
  return {
    id: entryId,
    ...(uid ? { uid } : {}),
    isSimulated: false,
    driverName: fullName,
    countryCode,
    nationality,
    region: getRegionForCountryCode(countryCode),
    teamName: (save.contract.teamName || 'Equipe Independente').slice(0, 60),
    tier: save.tier,
    carNumber: (save.driver.carNumber || '21').slice(0, 4),
    rating: computeCareerLeaderboardRating(save),
    seasonNumber: Math.max(1, Math.min(99, save.seasonNumber || 1)),
    championships: Math.max(0, Math.min(99, save.stats.championships || 0)),
    wins: Math.max(0, Math.min(999, save.stats.wins || 0)),
    podiums: Math.max(0, Math.min(999, save.stats.podiums || 0)),
    poles: Math.max(0, Math.min(999, save.stats.poles || 0)),
    fastestLaps: Math.max(0, Math.min(999, save.stats.fastestLaps || 0)),
    potdAwards: Math.max(0, Math.min(999, save.stats.driverOfTheDay || 0)),
    updatedAt: new Date().toISOString(),
  };
}

// ==========================================
// 200 PILOTOS SIMULADOS (MARCADOS INTERNAMENTE)
// ==========================================

interface CountryPoolItem {
  code: string;
  nationality: string;
  region: LeaderboardRegionId;
  firstNames: string[];
  lastNames: string[];
}

const COUNTRY_POOL: CountryPoolItem[] = [
  {
    code: 'BRA',
    nationality: 'Brasil',
    region: 'america_sul',
    firstNames: ['Rafael', 'Thiago', 'Gabriel', 'Matheus', 'Lucas', 'Caio', 'Bruno', 'Enzo', 'Felipe', 'Igor'],
    lastNames: ['Barrichello', 'Bortoleto', 'Drugovich', 'Fittipaldi', 'Piquet', 'Nogueira', 'Medeiros', 'Tavares', 'Cardoso', 'Siqueira'],
  },
  {
    code: 'ARG',
    nationality: 'Argentina',
    region: 'america_sul',
    firstNames: ['Franco', 'Agustín', 'Mateo', 'Nicolás', 'Tomás', 'Julián', 'Santiago', 'Valentin'],
    lastNames: ['Colapinto', 'Canapino', 'Guerrieri', 'Urrutia', 'Rossi', 'Ponce', 'Ledesma', 'Ferreyra'],
  },
  {
    code: 'COL',
    nationality: 'Colômbia',
    region: 'america_sul',
    firstNames: ['Sebastián', 'Juan', 'Tatiana', 'Diego', 'Camilo'],
    lastNames: ['Montoya', 'Munoz', 'Calderón', 'Vargas', 'Restrepo'],
  },
  {
    code: 'GBR',
    nationality: 'Reino Unido',
    region: 'europa',
    firstNames: ['Oliver', 'George', 'Lando', 'Callum', 'Arthur', 'Lewis', 'Jack', 'Harry', 'Freddie', 'Luke'],
    lastNames: ['Bearman', 'Browning', 'Crawford', 'Vesti', 'Hampshire', 'Whitaker', 'Benson', 'Clarke', 'Foster', 'Pryce'],
  },
  {
    code: 'ITA',
    nationality: 'Itália',
    region: 'europa',
    firstNames: ['Andrea', 'Lorenzo', 'Marco', 'Giulio', 'Leonardo', 'Matteo', 'Davide', 'Simone'],
    lastNames: ['Antonelli', 'Fornaroli', 'Minì', 'Bianchi', 'Conti', 'Bellini', 'Moretti', 'Ferrara'],
  },
  {
    code: 'GER',
    nationality: 'Alemanha',
    region: 'europa',
    firstNames: ['Sebastian', 'Lukas', 'Tim', 'Maximilian', 'Jonas', 'Felix', 'Tobias', 'Moritz'],
    lastNames: ['Tramnitz', 'Goethe', 'Beckmann', 'Keller', 'Weber', 'Hoffmann', 'Schreiber', 'Vogel'],
  },
  {
    code: 'FRA',
    nationality: 'França',
    region: 'europa',
    firstNames: ['Théo', 'Victor', 'Isack', 'Pierre', 'Esteban', 'Jules', 'Clément', 'Romain'],
    lastNames: ['Pourchaire', 'Martins', 'Hadjar', 'Novalak', 'Delacroix', 'Laurent', 'Mercier', 'Roux'],
  },
  {
    code: 'ESP',
    nationality: 'Espanha',
    region: 'europa',
    firstNames: ['Carlos', 'Pepe', 'Mari', 'Alex', 'Javier', 'Pablo', 'Adrián'],
    lastNames: ['Martí', 'Boya', 'Palou', 'Alonso', 'Serrano', 'Navarro', 'Vidal'],
  },
  {
    code: 'NED',
    nationality: 'Holanda',
    region: 'europa',
    firstNames: ['Max', 'Richard', 'Laurens', 'Tijmen', 'Dilano', 'Kas', 'Rik'],
    lastNames: ['Verschoor', 'van Hoepen', 'Verhagen', 'De Vries', 'Bakker', 'Hendriks', 'Smit'],
  },
  {
    code: 'FIN',
    nationality: 'Finlândia',
    region: 'europa',
    firstNames: ['Valtteri', 'Tuukka', 'Luka', 'Niklas', 'Elias', 'Mikko'],
    lastNames: ['Taponen', 'Kallio', 'Mäkinen', 'Korhonen', 'Laine', 'Virtanen'],
  },
  {
    code: 'USA',
    nationality: 'Estados Unidos',
    region: 'america_norte',
    firstNames: ['Jak', 'Colton', 'Logan', 'Kyle', 'Connor', 'Josef', 'Ugo', 'Nolan'],
    lastNames: ['Crawford', 'Herta', 'Kirkwood', 'Ugochukwu', 'Siegel', 'Foster', 'Sullivan', 'Mercer'],
  },
  {
    code: 'CAN',
    nationality: 'Canadá',
    region: 'america_norte',
    firstNames: ['Lance', 'Nicholas', 'Devlin', 'Zachary', 'Ryan'],
    lastNames: ['DeFrancesco', 'Latifi', 'Robichon', 'Bouchard', 'Tremblay'],
  },
  {
    code: 'MEX',
    nationality: 'México',
    region: 'america_norte',
    firstNames: ['Sergio', 'Patricio', 'Noel', 'Santiago', 'Mateo'],
    lastNames: ["O'Ward", 'León', 'Ramos', 'Villalobos', 'Escobedo'],
  },
  {
    code: 'JPN',
    nationality: 'Japão',
    region: 'asia_oceania',
    firstNames: ['Yuki', 'Ayumu', 'Ritomo', 'Ren', 'Tadasuke', 'Sho', 'Kenta', 'Haruto'],
    lastNames: ['Iwasa', 'Miyata', 'Sato', 'Makino', 'Tsuboi', 'Kobayashi', 'Tanaka', 'Fujita'],
  },
  {
    code: 'AUS',
    nationality: 'Austrália',
    region: 'asia_oceania',
    firstNames: ['Oscar', 'Jack', 'Christian', 'Hugh', 'Tommy', 'James'],
    lastNames: ['Doohan', 'Mansell', 'Barter', 'Wharton', 'Smith', 'McLaughlin'],
  },
  {
    code: 'NZL',
    nationality: 'Nova Zelândia',
    region: 'asia_oceania',
    firstNames: ['Liam', 'Marcus', 'Callum', 'Louis', 'Scott'],
    lastNames: ['Lawson', 'Armstrong', 'Hedge', 'Sharp', 'Dixon'],
  },
];

const SIM_TEAMS_BY_TIER: Record<CareerTierId, string[]> = {
  f1: [
    'Scuderia Rosso Corsa',
    'Silver Arrow Works',
    'Apex Energy F1 Team',
    'Britannia Papaya Racing',
    'Greenwich Works F1',
    'Alpine Bleue F1',
    'Toro Energia Racing',
    'Hinwil Sauber Motorsport',
  ],
  f2: [
    'Invicta Virtuosi F2',
    'MP Motorsport Orange',
    'Rodin Carlin F2',
    'DAMS Lucas Oil',
    'Trident Blue F2',
  ],
  f3: [
    'Prema Continental F3',
    'Trident Eurospeed',
    'ART International F3',
    'Hitech Pulse-Eight',
    'Campos Iberian F3',
  ],
  f4: [
    'Brazuka Junior Formula',
    'Monza Academy Racing',
    'Silverstone Young Guns',
    'Fuji Rising Formula',
    'Nordic Apex Academy',
  ],
  kart: [
    'Kartódromo Paulista Pro',
    'Sul-Brasileira Kart',
    'Parma Kart Works',
    'Buckmore Junior Team',
    'Suzuka Mini-Kart Club',
    'Miami Sprint Kart',
  ],
};

function createSimulatedPilots(): LeaderboardEntry[] {
  const total = 200;
  const entries: LeaderboardEntry[] = [];
  const usedNames = new Set<string>();

  for (let i = 0; i < total; i++) {
    // Deterministic pseudo-random selector from index i
    const cIdx = (i * 7 + Math.floor(i / 5)) % COUNTRY_POOL.length;
    const country = COUNTRY_POOL[cIdx];
    const fIdx = (i * 3 + 1) % country.firstNames.length;
    const lIdx = (i * 5 + Math.floor(i / 3)) % country.lastNames.length;
    let driverName = `${country.firstNames[fIdx]} ${country.lastNames[lIdx]}`;
    if (usedNames.has(driverName)) {
      const altLIdx = (lIdx + 3 + (i % 4)) % country.lastNames.length;
      driverName = `${country.firstNames[fIdx]} ${country.lastNames[altLIdx]}`;
      if (usedNames.has(driverName)) {
        driverName = `${country.firstNames[fIdx]} ${country.lastNames[altLIdx]} Jr.`;
      }
    }
    usedNames.add(driverName);

    // Tier & rating curve:
    // Ranks 0..24   -> F1 Elite (88.0..98.4)
    // Ranks 25..74  -> F1/F3 Contenders (71.5..87.8)
    // Ranks 75..144 -> F3/F4 Midfield (54.0..71.2)
    // Ranks 145..189 -> Kart/Rookie Pack (43.2..53.8)
    // Ranks 190..199 -> Bottom Rookies (36.8..41.3) -> new player (41.8) lands around P191!
    let tier: CareerTierId = 'kart';
    let rating = 45.0;
    if (i < 25) {
      tier = 'f1';
      rating = 98.4 - (i / 24) * 10.4;
    } else if (i < 75) {
      tier = i < 42 ? 'f1' : 'f2';
      rating = 87.8 - ((i - 25) / 49) * 16.3;
    } else if (i < 145) {
      tier = i < 105 ? 'f3' : 'f4';
      rating = 71.2 - ((i - 75) / 69) * 17.2;
    } else if (i < 190) {
      tier = i < 162 ? 'f4' : 'kart';
      rating = 53.8 - ((i - 145) / 44) * 10.6;
    } else {
      tier = 'kart';
      rating = 41.3 - ((i - 190) / 9) * 4.5;
    }

    const jitter = (((i * 17) % 5) - 2) * 0.05;
    const finalRating = Math.round(Math.max(36.0, Math.min(99.2, rating + jitter)) * 10) / 10;

    const teams = SIM_TEAMS_BY_TIER[tier];
    const teamName = teams[(i * 3) % teams.length];
    const carNumber = String(2 + ((i * 11) % 97));
    const championships =
      i < 8 ? Math.max(1, 5 - Math.floor(i / 2)) : i < 35 ? (i % 3 === 0 ? 1 : 0) : 0;
    const wins =
      i < 25
        ? 14 + Math.max(0, 38 - i * 1.4)
        : i < 75
        ? 4 + (i % 10)
        : i < 145
        ? i % 5
        : i < 185
        ? i % 2
        : 0;
    const podiums = Math.round(wins * 2.4) + (i < 160 ? 2 + (i % 6) : 0);
    const poles = Math.round(wins * 0.85) + (i < 90 ? i % 3 : 0);
    const fastestLaps = Math.round(wins * 0.7) + (i < 110 ? i % 4 : 0);
    const potdAwards = i < 60 ? 1 + (i % 5) : i < 140 ? i % 2 : 0;

    // Subtle baseline seasonal movement for simulated rivals (-3..+3)
    const mod = i % 7;
    const baseDelta = mod === 0 ? 2 : mod === 1 ? -1 : mod === 2 ? 1 : mod === 3 ? -2 : mod === 4 ? 3 : 0;

    entries.push({
      id: `sim_pilot_${String(i + 1).padStart(3, '0')}`,
      isSimulated: true,
      driverName,
      countryCode: country.code,
      nationality: country.nationality,
      region: country.region,
      teamName,
      tier,
      carNumber,
      rating: finalRating,
      seasonNumber: tier === 'f1' ? 4 + (i % 6) : tier === 'f3' ? 2 + (i % 3) : 1 + (i % 2),
      championships,
      wins: Math.round(wins),
      podiums,
      poles,
      fastestLaps,
      potdAwards,
      baseDelta,
      updatedAt: '2026-01-01T00:00:00.000Z',
    });
  }

  return entries;
}

export const SIMULATED_LEADERBOARD_PILOTS: LeaderboardEntry[] = createSimulatedPilots();

// ==========================================
// SNAPSHOT DE SUBIDA / DESCIDA (localStorage)
// ==========================================

const LB_RANK_SNAPSHOT_PREFIX = 'gp_legacy_lb_rank_snap_v1_';

interface StoredRankEntry {
  worldRank: number;
  regionalRank: number;
  worldDelta: number;
  regionalDelta: number;
  rating?: number;
}

type StoredRankMap = Record<string, StoredRankEntry>;

function readStoredRankMap(userId: string): StoredRankMap {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(`${LB_RANK_SNAPSHOT_PREFIX}${userId}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as StoredRankMap) : {};
  } catch {
    return {};
  }
}

function writeStoredRankMap(userId: string, map: StoredRankMap): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(`${LB_RANK_SNAPSHOT_PREFIX}${userId}`, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function buildMergedLeaderboard(opts: {
  userId: string;
  playerEntry: LeaderboardEntry;
  realEntries: LeaderboardEntry[];
  isGuest: boolean;
  snapshotSettled?: boolean;
}): RankedLeaderboardRow[] {
  const { userId, playerEntry, realEntries, isGuest, snapshotSettled = true } = opts;
  const byId = new Map<string, LeaderboardEntry>();

  for (const sim of SIMULATED_LEADERBOARD_PILOTS) {
    byId.set(sim.id, { ...sim, isSimulated: true });
  }

  // Convidado usa só os simulados (+ o registro local do próprio convidado)
  if (!isGuest) {
    for (const real of realEntries) {
      if (!real || !real.id) continue;
      byId.set(real.id, { ...real, isSimulated: false });
    }
  }

  // Always reflect latest local career state for the active player row
  byId.set(playerEntry.id, { ...playerEntry, isSimulated: false });

  const sorted = Array.from(byId.values()).sort(
    (a, b) =>
      b.rating - a.rating ||
      b.championships - a.championships ||
      b.wins - a.wins ||
      b.podiums - a.podiums ||
      a.driverName.localeCompare(b.driverName)
  );

  // Compute regional ranks
  const regionCounters: Record<LeaderboardRegionId, number> = {
    america_sul: 0,
    europa: 0,
    america_norte: 0,
    asia_oceania: 0,
  };

  const snapKey = userId || 'guest_local';
  const prevMap = readStoredRankMap(snapKey);
  const nextMap: StoredRankMap = {};
  let snapshotChanged = false;

  const rows: RankedLeaderboardRow[] = sorted.map((entry, idx) => {
    const worldRank = idx + 1;
    regionCounters[entry.region] += 1;
    const regionalRank = regionCounters[entry.region];
    const isPlayer = entry.id === playerEntry.id;

    const prev = prevMap[entry.id];
    let worldDelta = entry.isSimulated ? entry.baseDelta ?? 0 : 0;
    let regionalDelta = entry.isSimulated ? entry.baseDelta ?? 0 : 0;

    if (prev) {
      if (prev.worldRank !== worldRank) {
        if (isPlayer && !snapshotSettled && prev.rating === entry.rating && typeof prev.worldDelta === 'number') {
          worldDelta = prev.worldDelta;
        } else {
          worldDelta = prev.worldRank - worldRank;
        }
      } else if (typeof prev.worldDelta === 'number') {
        worldDelta = prev.worldDelta;
      }

      if (prev.regionalRank !== regionalRank) {
        if (isPlayer && !snapshotSettled && prev.rating === entry.rating && typeof prev.regionalDelta === 'number') {
          regionalDelta = prev.regionalDelta;
        } else {
          regionalDelta = prev.regionalRank - regionalRank;
        }
      } else if (typeof prev.regionalDelta === 'number') {
        regionalDelta = prev.regionalDelta;
      }
    }

    if (
      !prev ||
      prev.worldRank !== worldRank ||
      prev.regionalRank !== regionalRank ||
      prev.worldDelta !== worldDelta ||
      prev.regionalDelta !== regionalDelta ||
      prev.rating !== entry.rating
    ) {
      snapshotChanged = true;
    }

    nextMap[entry.id] = {
      worldRank,
      regionalRank,
      worldDelta,
      regionalDelta,
      rating: entry.rating,
    };

    return {
      ...entry,
      isPlayer,
      worldRank,
      regionalRank,
      worldDelta,
      regionalDelta,
    };
  });

  if (snapshotChanged && (isGuest || snapshotSettled)) {
    writeStoredRankMap(snapKey, nextMap);
  }
  return rows;
}
