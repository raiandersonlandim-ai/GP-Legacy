import { TireCompound, TrackTheme } from '../types/game';

export interface TyreCompoundSpec {
  id: TireCompound;
  label: string;
  shortCode: 'S' | 'M' | 'H' | 'I' | 'W';
  color: string;
  colorName: string;
  /** Base dry grip multiplier (lateral, braking, traction) */
  grip: number;
  /** Rain grip multiplier */
  wetGrip: number;
  /** Damp / fog grip multiplier */
  fogGrip: number;
  /** Base dry wear rate multiplier (higher = wears faster) */
  wear: number;
  /** Rain wear rate multiplier */
  wetWear: number;
  /** Damp / fog wear rate multiplier */
  fogWear: number;
  /** Base dry pace multiplier (top speed & acceleration) */
  pace: number;
  /** Rain pace multiplier */
  wetPace: number;
  /** Damp / fog pace multiplier */
  fogPace: number;
  /** Thermal buildup factor */
  heatRate: number;
  /** Ideal operating temperature in °C */
  idealTempC: number;
  description: string;
}

export interface TyreCompoundPhysicsMetrics {
  gripMult: number;
  wearRate: number;
  paceMult: number;
  heatRate: number;
  idealTempC: number;
}

export const TYRE_COMPOUNDS: Record<TireCompound, TyreCompoundSpec> = {
  soft: {
    id: 'soft',
    label: 'Macio',
    shortCode: 'S',
    color: '#ef4444',
    colorName: 'Vermelho',
    grip: 1.13,
    wetGrip: 0.64,
    fogGrip: 0.94,
    wear: 1.75,
    wetWear: 1.4,
    fogWear: 1.5,
    pace: 1.032,
    wetPace: 0.855,
    fogPace: 0.965,
    heatRate: 1.35,
    idealTempC: 88,
    description: 'Máxima aderência e ritmo de classificação, com desgaste acelerado.',
  },
  medium: {
    id: 'medium',
    label: 'Médio',
    shortCode: 'M',
    color: '#facc15',
    colorName: 'Amarelo',
    grip: 1.0,
    wetGrip: 0.61,
    fogGrip: 0.96,
    wear: 1.0,
    wetWear: 1.1,
    fogWear: 1.0,
    pace: 1.0,
    wetPace: 0.845,
    fogPace: 0.975,
    heatRate: 1.0,
    idealTempC: 80,
    description: 'Equilíbrio ideal entre ritmo constante, aderência e durabilidade.',
  },
  hard: {
    id: 'hard',
    label: 'Duro',
    shortCode: 'H',
    color: '#f8fafc',
    colorName: 'Branco',
    grip: 0.94,
    wetGrip: 0.56,
    fogGrip: 0.89,
    wear: 0.52,
    wetWear: 0.72,
    fogWear: 0.6,
    pace: 0.978,
    wetPace: 0.82,
    fogPace: 0.945,
    heatRate: 0.72,
    idealTempC: 74,
    description: 'Alta resistência ao desgaste para stints longos sem perder consistência.',
  },
  inter: {
    id: 'inter',
    label: 'Intermediário',
    shortCode: 'I',
    color: '#22c55e',
    colorName: 'Verde',
    grip: 0.89,
    wetGrip: 1.08,
    fogGrip: 1.1,
    wear: 1.45,
    wetWear: 1.02,
    fogWear: 0.94,
    pace: 0.942,
    wetPace: 0.985,
    fogPace: 1.024,
    heatRate: 1.08,
    idealTempC: 68,
    description: 'Sulcos para pista úmida, garoa ou neblina fria com ótimo escoamento.',
  },
  wet: {
    id: 'wet',
    label: 'Chuva',
    shortCode: 'W',
    color: '#38bdf8',
    colorName: 'Azul',
    grip: 0.78,
    wetGrip: 1.24,
    fogGrip: 0.97,
    wear: 2.05,
    wetWear: 0.75,
    fogWear: 1.32,
    pace: 0.885,
    wetPace: 1.045,
    fogPace: 0.955,
    heatRate: 1.55,
    idealTempC: 60,
    description: 'Drenagem máxima contra aquaplanagem e tração forte sob chuva intensa.',
  },
};

export const TYRE_COMPOUND_ORDER: TireCompound[] = [
  'soft',
  'medium',
  'hard',
  'inter',
  'wet',
];

export const TYRE_COMPOUNDS_LIST: TyreCompoundSpec[] = TYRE_COMPOUND_ORDER.map(
  (id) => TYRE_COMPOUNDS[id]
);

/**
 * Shared compound physics evaluation applied identically to both Player and AI.
 */
export function getTyreCompoundMetrics(
  compound: TireCompound,
  weather: TrackTheme['weather']
): TyreCompoundPhysicsMetrics {
  const spec = TYRE_COMPOUNDS[compound] || TYRE_COMPOUNDS.medium;
  if (weather === 'rain') {
    return {
      gripMult: spec.wetGrip,
      wearRate: spec.wetWear,
      paceMult: spec.wetPace,
      heatRate: spec.heatRate,
      idealTempC: spec.idealTempC,
    };
  }
  if (weather === 'fog') {
    return {
      gripMult: spec.fogGrip,
      wearRate: spec.fogWear,
      paceMult: spec.fogPace,
      heatRate: spec.heatRate,
      idealTempC: spec.idealTempC,
    };
  }
  return {
    gripMult: spec.grip,
    wearRate: spec.wear,
    paceMult: spec.pace,
    heatRate: spec.heatRate,
    idealTempC: spec.idealTempC,
  };
}

/**
 * Shared thermal grip curve applied identically to both Player and AI.
 */
export function computeTireTempGripMultiplier(tempAvgC: number): number {
  if (tempAvgC < 64) {
    const t = Math.max(0, Math.min(1, (tempAvgC - 45) / 19));
    return 0.82 + 0.18 * t;
  }
  if (tempAvgC > 103) {
    return Math.max(0.76, 1.0 - (tempAvgC - 103) * 0.0085);
  }
  return 1.0;
}

/**
 * Determines the recommended "Melhor para esta pista" tyre compound based on weather and race distance.
 */
export function getRecommendedTyreCompound(
  weather: TrackTheme['weather'],
  laps: number,
  trackId?: string
): TireCompound {
  if (weather === 'rain') return 'wet';
  if (weather === 'fog') return 'inter';
  if (laps <= 2) return 'soft';
  if ((trackId === 'monaco' || weather === 'night') && laps <= 3) return 'soft';
  if (laps >= 6) return 'hard';
  return 'medium';
}

/**
 * Selects starting tyre compounds for AI opponents following the same weather/stint logic.
 */
export function selectAiStartTyreCompound(
  weather: TrackTheme['weather'],
  laps: number,
  slot: number
): TireCompound {
  if (weather === 'rain') {
    return slot % 6 === 5 ? 'inter' : 'wet';
  }
  if (weather === 'fog') {
    return slot % 5 === 4 ? 'medium' : 'inter';
  }
  if (laps <= 2) {
    return slot % 3 === 2 ? 'medium' : 'soft';
  }
  if (laps >= 6) {
    return slot % 4 === 0 ? 'medium' : slot % 4 === 1 ? 'soft' : 'hard';
  }
  return slot % 4 === 0 ? 'soft' : slot % 4 === 3 ? 'hard' : 'medium';
}
