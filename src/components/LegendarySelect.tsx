import React from 'react';
import { LEGENDARY_CHALLENGES } from '../game/carBuilder';
import { TRACK_THEMES } from '../game/trackBuilder';
import { LegendaryChallenge } from '../types/game';
import { ChevronLeft, Star, Play, CheckCircle2, CloudRain, Gauge } from 'lucide-react';

interface LegendarySelectProps {
  unlockedTrophies: string[];
  onStartChallenge: (challenge: LegendaryChallenge) => void;
  onBack: () => void;
}

export const LegendarySelect: React.FC<LegendarySelectProps> = ({
  unlockedTrophies,
  onStartChallenge,
  onBack,
}) => {
  return (
    <div className="absolute inset-0 z-30 flex flex-col justify-between p-4 md:p-8 mobile-land:p-3 pointer-events-auto select-none bg-[#050811]/94 overflow-y-auto mobile-land:overflow-hidden">
      {/* Header */}
      <div className="flex justify-between items-center w-full max-w-5xl mx-auto pb-4 mobile-land:pb-2 border-b border-white/10 gap-4 mobile-land:gap-2 shrink-0">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] mobile-land:min-h-[34px] px-4 mobile-land:px-3 py-2 mobile-land:py-1 bg-slate-900 hover:bg-slate-800 border border-white/10 rounded-xl text-slate-200 text-xs sm:text-sm mobile-land:text-xs font-bold flex items-center gap-1.5 transition-colors"
        >
          <ChevronLeft className="w-4 h-4" /> Voltar
        </button>

        <div className="text-center flex-1">
          <h1 className="font-display text-2xl md:text-4xl mobile-land:text-lg font-black tracking-wide text-white">
            Desafios Lendários
          </h1>
          <p className="text-xs mobile-land:text-[11px] font-semibold text-amber-400 mt-0.5">
            Reviva os marcos históricos da carreira de Ayrton Senna
          </p>
        </div>

        <div className="w-20 hidden sm:block mobile-land:hidden" />
      </div>

      {/* Challenges Grid */}
      <div className="gt-enter grid grid-cols-1 md:grid-cols-2 mobile-land:grid-cols-2 gap-5 mobile-land:gap-2.5 max-w-5xl w-full mx-auto my-6 mobile-land:my-2 mobile-land:min-h-0 mobile-land:flex-1 mobile-land:overflow-y-auto mobile-land:pr-1">
        {LEGENDARY_CHALLENGES.map((ch) => {
          const completed = unlockedTrophies.includes(ch.trophyId);
          const track = TRACK_THEMES[ch.trackId];

          return (
            <div
              key={ch.id}
              className={`rounded-2xl p-5 mobile-land:p-3 border flex flex-col justify-between gap-4 mobile-land:gap-2 transition-colors ${
                completed
                  ? 'bg-[#0b101b] border-amber-400/70 shadow-xl shadow-amber-500/10'
                  : 'bg-[#080c15] border-white/10 hover:border-red-500/60'
              }`}
            >
              <div>
                <div className="flex justify-between items-center mb-2 mobile-land:mb-1 text-xs mobile-land:text-[11px] font-semibold">
                  <span className="text-red-400">
                    Temporada {ch.year} <span className="text-slate-600 mx-1">·</span>{' '}
                    <span className="text-slate-300">{track?.name}</span>
                  </span>
                  {completed ? (
                    <span className="flex items-center gap-1 text-emerald-400 font-bold">
                      <CheckCircle2 className="w-4 h-4" /> Conquistado
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-amber-400 font-bold">
                      <Star className="w-4 h-4 fill-current" /> Lendário
                    </span>
                  )}
                </div>

                <h2 className="font-display text-lg sm:text-xl mobile-land:text-sm font-black text-white mb-2 mobile-land:mb-1">
                  {ch.title}
                </h2>
                <p className="text-xs mobile-land:text-[11px] text-slate-300 leading-relaxed mb-3 mobile-land:mb-2 mobile-land:line-clamp-2">{ch.description}</p>

                <div className="bg-[#0b101b] p-3.5 mobile-land:p-2 rounded-xl border border-white/10 flex flex-col gap-1.5 mobile-land:gap-1 text-xs mobile-land:text-[11px] tabular-nums">
                  <div className="text-amber-300 font-semibold">
                    Objetivo: <span className="text-white">{ch.objectiveText}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 mobile-land:gap-2 text-slate-400 font-mono text-[11px] mobile-land:text-[10px]">
                    <span>Largada P{ch.startPosition}</span>
                    <span aria-hidden="true">·</span>
                    <span>{ch.laps} Voltas</span>
                    {ch.gearPenalty && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="flex items-center gap-1 text-orange-400">
                          <Gauge className="w-3.5 h-3.5" /> Só 6ª Marcha
                        </span>
                      </>
                    )}
                    {ch.weatherOverride === 'rain' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="flex items-center gap-1 text-sky-400">
                          <CloudRain className="w-3.5 h-3.5" /> Chuva
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onStartChallenge(ch)}
                className="min-h-[46px] mobile-land:min-h-[36px] w-full py-3 mobile-land:py-1.5 bg-gradient-to-r from-red-600 via-orange-500 to-amber-500 hover:brightness-110 text-white font-display font-black text-xs sm:text-sm mobile-land:text-xs rounded-xl shadow-lg flex items-center justify-center gap-2 transition-transform active:scale-95"
              >
                <Play className="w-4 h-4 fill-current" /> Aceitar Desafio Histórico
              </button>
            </div>
          );
        })}
      </div>

      <div className="text-center text-xs mobile-land:text-[11px] text-slate-400 border-t border-white/10 pt-3 mobile-land:pt-1.5 max-w-5xl w-full mx-auto shrink-0">
        Cada desafio concluído desbloqueia um Troféu Lendário exclusivo na Sala de Troféus.
      </div>
    </div>
  );
};
