import React from 'react';
import {
  RaceWeatherForecast,
  TireCompound,
} from '../types/game';
import {
  TYRE_COMPOUNDS,
  TYRE_COMPOUNDS_LIST,
  getTyreCompoundMetrics,
} from '../game/tyreCompounds';
import { TrackData } from '../game/trackBuilder';
import {
  CloudRain,
  CloudFog,
  Moon,
  Sun,
  Sunset,
  Sparkles,
  Play,
  SkipForward,
  AlertTriangle,
  CheckCircle2,
  Thermometer,
  Droplets,
} from 'lucide-react';

interface PitGarageTyreMenuProps {
  track: TrackData | null;
  forecast: RaceWeatherForecast;
  selectedCompound: TireCompound;
  testDurationSec: number;
  onSelectCompound: (compound: TireCompound) => void;
  onConfirmStartTest: () => void;
  onSkipToGrid: () => void;
}

export const PitGarageTyreMenu: React.FC<PitGarageTyreMenuProps> = ({
  track,
  forecast,
  selectedCompound,
  testDurationSec,
  onSelectCompound,
  onConfirmStartTest,
  onSkipToGrid,
}) => {
  const WeatherIcon =
    forecast.weather === 'rain'
      ? CloudRain
      : forecast.weather === 'fog'
      ? CloudFog
      : forecast.weather === 'sunset'
      ? Sunset
      : forecast.weather === 'night'
      ? Moon
      : Sun;

  const isRain = forecast.weather === 'rain';
  const isFog = forecast.weather === 'fog';
  const isSlick =
    selectedCompound === 'soft' ||
    selectedCompound === 'medium' ||
    selectedCompound === 'hard';
  const isRainCompound =
    selectedCompound === 'inter' || selectedCompound === 'wet';

  const hasWeatherMismatch =
    (isRain && isSlick) || (!isRain && !isFog && isRainCompound);

  const recommendedSpec = TYRE_COMPOUNDS[forecast.recommendedCompound];
  const selectedSpec = TYRE_COMPOUNDS[selectedCompound];

  const formatMetricPct = (val: number) => `${Math.round(val * 100)}%`;
  const formatPaceDelta = (paceMult: number) => {
    const pct = (paceMult - 1) * 100;
    if (Math.abs(pct) < 0.25) return 'Base';
    return `${pct > 0 ? '+' : ''}${pct.toFixed(1)}%`;
  };
  const formatWearLabel = (wearRate: number) => {
    if (wearRate <= 0.65) return 'Muito Baixo';
    if (wearRate <= 0.92) return 'Baixo';
    if (wearRate <= 1.15) return 'Equilibrado';
    if (wearRate <= 1.55) return 'Alto';
    return 'Extremo';
  };

  return (
    <div
      data-testid="pit-garage-tyre-menu"
      className="pointer-events-none absolute inset-x-0 bottom-2.5 sm:bottom-5 mobile-land:bottom-1.5 z-30 flex justify-center px-2.5 sm:px-4"
    >
      <div className="pointer-events-auto w-full max-w-5xl bg-[#080c15]/95 border border-white/15 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[54dvh] mobile-land:max-h-[58dvh]">
        {/* Header: Boxes + Track Weather + Best for this track */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 mobile-land:px-3 mobile-land:py-1.5 border-b border-white/10 bg-[#0b101b]">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 min-w-0">
            <span className="font-display text-xs sm:text-sm mobile-land:text-[11px] font-black uppercase tracking-wider text-white">
              Boxes · Seleção de Pneus
            </span>
            <span className="text-slate-600 hidden sm:inline">|</span>
            <span className="flex items-center gap-1.5 font-mono text-[11px] mobile-land:text-[9px] text-amber-300 font-bold">
              <WeatherIcon className="w-3.5 h-3.5 shrink-0" />
              {track?.theme.name || 'Circuito'} · {forecast.weatherLabel}
            </span>
            <span className="hidden md:inline-flex items-center gap-1 font-mono text-[10px] text-slate-300">
              <Thermometer className="w-3 h-3 text-amber-400" />
              Pista {forecast.trackTempC}°C
            </span>
            <span className="hidden md:inline-flex items-center gap-1 font-mono text-[10px] text-sky-300">
              <Droplets className="w-3 h-3" />
              Chuva {forecast.rainProbabilityPct}%
            </span>
          </div>

          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/50 text-emerald-300 font-mono text-[10px] mobile-land:text-[9px] font-bold">
            <Sparkles className="w-3 h-3 shrink-0" />
            <span>
              Melhor para esta pista:{' '}
              <strong className="text-white">
                {recommendedSpec.label} ({recommendedSpec.colorName})
              </strong>
            </span>
          </div>
        </div>

        {/* 5 Compound Cards */}
        <div className="p-2.5 sm:p-3.5 mobile-land:p-2 overflow-y-auto">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mobile-land:gap-1.5">
            {TYRE_COMPOUNDS_LIST.map((comp) => {
              const isSelected = selectedCompound === comp.id;
              const isRecommended = forecast.recommendedCompound === comp.id;
              const metrics = getTyreCompoundMetrics(comp.id, forecast.weather);
              const gripBarPct = Math.min(100, Math.max(18, Math.round((metrics.gripMult / 1.25) * 100)));
              const paceBarPct = Math.min(100, Math.max(18, Math.round(((metrics.paceMult - 0.78) / 0.28) * 100)));
              const wearBarPct = Math.min(100, Math.max(15, Math.round((metrics.wearRate / 2.1) * 100)));

              return (
                <button
                  key={comp.id}
                  type="button"
                  onClick={() => onSelectCompound(comp.id)}
                  className={`relative text-left rounded-xl p-2.5 mobile-land:p-1.5 border transition-all flex flex-col gap-1.5 mobile-land:gap-1 ${
                    isSelected
                      ? 'bg-slate-800/95 border-amber-400 shadow-[0_0_0_1px_rgba(251,191,36,0.45)]'
                      : isRecommended
                      ? 'bg-emerald-950/35 border-emerald-400/70 hover:border-emerald-300'
                      : 'bg-[#0b101b] border-white/10 hover:border-white/30'
                  }`}
                >
                  {isRecommended && (
                    <span className="inline-flex items-center gap-1 self-start px-1.5 py-0.5 rounded bg-emerald-400 text-slate-950 font-mono text-[9px] mobile-land:text-[8px] font-black uppercase tracking-wide">
                      <Sparkles className="w-2.5 h-2.5" /> Melhor para esta pista
                    </span>
                  )}

                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      {/* Colored Tire Sidewall Icon */}
                      <span
                        className="w-6 h-6 mobile-land:w-5 mobile-land:h-5 rounded-full bg-slate-950 border-[3px] flex items-center justify-center font-mono text-[10px] mobile-land:text-[9px] font-black text-white shrink-0"
                        style={{ borderColor: comp.color }}
                      >
                        {comp.shortCode}
                      </span>
                      <div className="min-w-0">
                        <div className="font-display text-xs mobile-land:text-[10px] font-black text-white leading-tight truncate">
                          {comp.label}
                        </div>
                        <div
                          className="font-mono text-[9px] mobile-land:text-[8px] font-bold uppercase"
                          style={{ color: comp.color }}
                        >
                          {comp.colorName}
                        </div>
                      </div>
                    </div>

                    {isSelected && (
                      <span className="font-mono text-[9px] font-black px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 shrink-0">
                        ATIVO
                      </span>
                    )}
                  </div>

                  {/* Stats: Grip, Desgaste, Ritmo */}
                  <div className="flex flex-col gap-1 text-[10px] mobile-land:text-[8.5px] font-mono tabular-nums pt-0.5">
                    <div>
                      <div className="flex justify-between text-slate-300">
                        <span>Grip</span>
                        <span className="font-bold text-white">{formatMetricPct(metrics.gripMult)}</span>
                      </div>
                      <div className="w-full h-1 bg-slate-900 rounded-full overflow-hidden mt-0.5">
                        <div
                          className="h-full bg-emerald-400 rounded-full"
                          style={{ width: `${gripBarPct}%` }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-slate-300">
                        <span>Desgaste</span>
                        <span className="font-bold text-amber-300">{formatWearLabel(metrics.wearRate)}</span>
                      </div>
                      <div className="w-full h-1 bg-slate-900 rounded-full overflow-hidden mt-0.5">
                        <div
                          className={`h-full rounded-full ${
                            metrics.wearRate > 1.45
                              ? 'bg-red-400'
                              : metrics.wearRate > 0.95
                              ? 'bg-amber-400'
                              : 'bg-cyan-400'
                          }`}
                          style={{ width: `${wearBarPct}%` }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-slate-300">
                        <span>Ritmo</span>
                        <span
                          className={`font-bold ${
                            metrics.paceMult > 1.005
                              ? 'text-cyan-300'
                              : metrics.paceMult < 0.97
                              ? 'text-slate-400'
                              : 'text-white'
                          }`}
                        >
                          {formatPaceDelta(metrics.paceMult)}
                        </span>
                      </div>
                      <div className="w-full h-1 bg-slate-900 rounded-full overflow-hidden mt-0.5">
                        <div
                          className="h-full bg-sky-400 rounded-full"
                          style={{ width: `${paceBarPct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Footer Status & Confirm CTA */}
          <div className="mt-2.5 mobile-land:mt-1.5 pt-2.5 mobile-land:pt-1.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs mobile-land:text-[10px] min-w-0 flex-1">
              {hasWeatherMismatch ? (
                <span className="flex items-center gap-1.5 text-amber-300 font-semibold">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    Atenção ({forecast.weatherLabel}): {selectedSpec.label} perde eficiência neste clima. Recomendado: {recommendedSpec.label}.
                  </span>
                </span>
              ) : (
                <span className="flex items-center gap-1.5 text-slate-200">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="truncate">
                    <strong className="text-white">{selectedSpec.label} ({selectedSpec.colorName})</strong> — {selectedSpec.description}
                  </span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0 ml-auto">
              <button
                type="button"
                onClick={onSkipToGrid}
                className="min-h-[38px] mobile-land:min-h-[32px] px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-slate-200 border border-white/15 font-display font-bold text-[11px] uppercase rounded-xl transition-colors flex items-center gap-1.5 whitespace-nowrap"
              >
                <SkipForward className="w-3.5 h-3.5" /> Ir ao Grid
              </button>
              <button
                type="button"
                onClick={onConfirmStartTest}
                className="min-h-[38px] mobile-land:min-h-[32px] px-4 py-1.5 bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-display font-black text-xs uppercase rounded-xl transition-colors shadow-lg flex items-center gap-1.5 whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 fill-current" /> Iniciar Teste ({testDurationSec}s)
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
