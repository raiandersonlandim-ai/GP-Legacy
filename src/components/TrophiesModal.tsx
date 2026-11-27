import React from 'react';
import { TROPHIES } from '../game/carBuilder';
import { Trophy, Lock, CheckCircle2, X, Star } from 'lucide-react';

interface TrophiesModalProps {
  unlockedTrophies: string[];
  onClose: () => void;
}

export const TrophiesModal: React.FC<TrophiesModalProps> = ({
  unlockedTrophies,
  onClose,
}) => {
  const tierStyles: Record<string, string> = {
    bronze: 'text-amber-500 border-amber-700/50 bg-amber-950/25',
    silver: 'text-slate-300 border-slate-500/50 bg-slate-800/45',
    gold: 'text-amber-400 border-amber-500/60 bg-amber-950/25',
    legendary: 'text-rose-400 border-rose-500/60 bg-rose-950/25',
  };

  const tierLabels: Record<string, string> = {
    bronze: 'Bronze',
    silver: 'Prata',
    gold: 'Ouro',
    legendary: 'Lendário',
  };

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center p-4 mobile-land:p-2 bg-[#04070f]/92 pointer-events-auto select-none overflow-y-auto">
      <div className="gt-enter bg-[#0b101b] border border-white/15 rounded-2xl p-6 md:p-8 mobile-land:p-4 max-w-4xl w-full max-h-[95dvh] shadow-2xl flex flex-col gap-5 mobile-land:gap-2.5 my-auto overflow-hidden">
        <div className="flex justify-between items-center border-b border-white/10 pb-4 mobile-land:pb-2 shrink-0">
          <div>
            <h2 className="font-display text-2xl md:text-3xl mobile-land:text-lg font-black text-white flex items-center gap-2.5">
              <Trophy className="w-7 h-7 mobile-land:w-5 mobile-land:h-5 text-amber-400" /> Sala de Troféus
            </h2>
            <p className="text-xs mobile-land:text-[11px] text-slate-400 font-semibold mt-0.5 tabular-nums">
              Conquistas desbloqueadas: {unlockedTrophies.length} de {TROPHIES.length}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar sala de troféus"
            className="min-h-[44px] min-w-[44px] mobile-land:min-h-[34px] mobile-land:min-w-[34px] flex items-center justify-center bg-slate-900 hover:bg-slate-800 border border-white/10 rounded-xl text-slate-300 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 mobile-land:grid-cols-3 lg:grid-cols-4 gap-3 mobile-land:gap-2 min-h-0 flex-1 overflow-y-auto pr-1">
          {TROPHIES.map((tr) => {
            const isUnlocked = unlockedTrophies.includes(tr.id);
            return (
              <div
                key={tr.id}
                className={`p-4 mobile-land:p-2.5 rounded-xl border flex flex-col justify-between gap-3 mobile-land:gap-1.5 transition-colors ${
                  isUnlocked
                    ? tierStyles[tr.tier]
                    : 'bg-[#080c15] border-white/10 opacity-60'
                }`}
              >
                <div className="flex justify-between items-start">
                  <div className="p-2.5 mobile-land:p-1.5 rounded-xl bg-[#050811] border border-white/10">
                    {isUnlocked ? (
                      tr.tier === 'legendary' ? (
                        <Star className="w-6 h-6 mobile-land:w-4 mobile-land:h-4 text-amber-400 fill-current" />
                      ) : (
                        <Trophy className="w-6 h-6 mobile-land:w-4 mobile-land:h-4 text-amber-400" />
                      )
                    ) : (
                      <Lock className="w-6 h-6 mobile-land:w-4 mobile-land:h-4 text-slate-500" />
                    )}
                  </div>
                  {isUnlocked && <CheckCircle2 className="w-5 h-5 mobile-land:w-4 mobile-land:h-4 text-emerald-400" />}
                </div>

                <div>
                  <h3 className="font-display text-sm mobile-land:text-xs font-bold text-white mb-1">{tr.name}</h3>
                  <p className="text-xs mobile-land:text-[11px] text-slate-300 leading-relaxed">{tr.description}</p>
                </div>

                <span className="text-[11px] mobile-land:text-[10px] font-semibold text-slate-400">
                  Categoria: {tierLabels[tr.tier] || tr.tier}
                </span>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="min-h-[46px] mobile-land:min-h-[36px] w-full py-3 mobile-land:py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-black text-sm mobile-land:text-xs rounded-xl transition-colors shrink-0"
        >
          Fechar Sala de Troféus
        </button>
      </div>
    </div>
  );
};
