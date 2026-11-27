import React from 'react';
import { ChevronRight, Flag, Lightbulb, RefreshCw } from 'lucide-react';
import { RacingTip } from '../data/racingTips';

export interface TrackLoadBannerInfo {
  trackId: string;
  trackName: string;
  country: string;
  lengthKm: number;
  turns: number;
  weatherLabel: string;
  progress: number;
  stageLabel: string;
  ready: boolean;
}

interface RaceLoadingTipsProps {
  tip: RacingTip;
  trackInfo: TrackLoadBannerInfo;
  onNextTip: () => void;
  onContinue?: () => void;
}

export const RaceLoadingTips: React.FC<RaceLoadingTipsProps> = ({
  tip,
  trackInfo,
  onNextTip,
  onContinue,
}) => {
  const isTrivia = tip.category === 'curiosidade';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Carregando pista e exibindo dicas de corrida"
      className="absolute inset-0 z-50 flex items-center justify-center p-4 sm:p-8 mobile-land:p-2.5 bg-[#050811]/95 backdrop-blur-sm pointer-events-auto select-none overflow-y-auto"
    >
      <div className="gt-enter w-full max-w-2xl bg-[#0b101b] border border-white/12 rounded-2xl p-6 sm:p-8 mobile-land:p-4 shadow-2xl flex flex-col gap-6 mobile-land:gap-3 my-auto max-h-[94dvh] overflow-y-auto">
        {/* Track Header & Loading Progress */}
        <div className="flex flex-col gap-3 mobile-land:gap-1.5 border-b border-white/10 pb-5 mobile-land:pb-3">
          <div className="flex items-center justify-between gap-4">
            <span className="text-xs font-medium text-amber-400">
              {trackInfo.ready ? 'Circuito pronto' : 'Carregando pista'}
            </span>
            <span className="font-mono text-xs text-slate-400 tabular-nums">
              {Math.round(trackInfo.progress)}%
            </span>
          </div>

          <h2 className="font-display text-2xl sm:text-3xl mobile-land:text-xl font-bold text-white tracking-tight text-balance">
            {trackInfo.trackName}
          </h2>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm mobile-land:text-xs text-slate-400 tabular-nums">
            <span>{trackInfo.country}</span>
            <span aria-hidden="true">·</span>
            <span>{trackInfo.lengthKm.toFixed(3)} km</span>
            <span aria-hidden="true">·</span>
            <span>{trackInfo.turns} curvas</span>
            <span aria-hidden="true">·</span>
            <span>{trackInfo.weatherLabel}</span>
          </div>

          <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden mt-1">
            <div
              className="h-full bg-amber-400 transition-[width] duration-200 ease-out"
              style={{ width: `${Math.max(8, Math.min(100, trackInfo.progress))}%` }}
            />
          </div>

          <p className="text-xs text-slate-400 font-mono">{trackInfo.stageLabel}</p>
        </div>

        {/* Dicas de Corrida Section */}
        <section aria-labelledby="racing-tips-heading" className="flex flex-col gap-3 mobile-land:gap-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {isTrivia ? (
                <Flag className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
              ) : (
                <Lightbulb className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden="true" />
              )}
              <h3
                id="racing-tips-heading"
                className="font-display text-sm font-bold tracking-wide text-slate-200"
              >
                Dicas de Corrida
              </h3>
            </div>

            <span className="text-xs text-slate-400">
              {isTrivia ? 'Curiosidade do automobilismo' : 'Instrução de pilotagem'}
            </span>
          </div>

          <div className="flex flex-col gap-2 mobile-land:gap-1 py-1 mobile-land:py-0">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-base sm:text-lg mobile-land:text-sm font-semibold text-white">
                {tip.title}
              </p>
              {tip.keyHint && (
                <kbd className="px-2.5 py-1 bg-slate-900 border border-white/15 rounded-md font-mono text-xs font-semibold text-amber-300 whitespace-nowrap shrink-0">
                  Tecla {tip.keyHint}
                </kbd>
              )}
            </div>
            <p className="text-sm sm:text-base mobile-land:text-xs text-slate-300 leading-relaxed max-w-[65ch]">
              {tip.text}
            </p>
          </div>
        </section>

        {/* Actions Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 mobile-land:pt-2.5 border-t border-white/10">
          <button
            type="button"
            onClick={onNextTip}
            className="min-h-[44px] mobile-land:min-h-[38px] px-4 py-2 mobile-land:py-1.5 bg-slate-900 hover:bg-slate-800 border border-white/12 text-slate-200 hover:text-white text-xs sm:text-sm font-medium rounded-xl flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            <RefreshCw className="w-4 h-4 text-slate-400" aria-hidden="true" />
            Próxima dica
          </button>

          {trackInfo.ready && onContinue ? (
            <button
              type="button"
              onClick={onContinue}
              className="min-h-[44px] mobile-land:min-h-[38px] px-5 py-2 mobile-land:py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-bold text-xs sm:text-sm rounded-xl flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-white"
            >
              Ir para o grid
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          ) : (
            <span className="text-xs text-slate-400 font-mono tabular-nums">
              Preparando largada...
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
