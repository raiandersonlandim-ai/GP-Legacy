import React, { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { Award, Newspaper, Sparkles, Trophy } from 'lucide-react';
import { CareerCelebrationPayload, MyCareerSave } from '../types/game';
import { CAREER_TIERS, getDriverFullName } from '../data/myCareerData';

interface CareerCelebrationModalProps {
  celebration: CareerCelebrationPayload;
  save: MyCareerSave;
  onClose: () => void;
}

export const CareerCelebrationModal: React.FC<CareerCelebrationModalProps> = ({
  celebration,
  save,
  onClose,
}) => {
  const fullName = getDriverFullName(save.driver);
  const tierInfo = CAREER_TIERS[save.tier];

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    try {
      confetti({
        particleCount: celebration.kind === 'f1_title' ? 120 : 75,
        spread: 70,
        origin: { y: 0.62 },
        colors: ['#facc15', '#38bdf8', '#34d399', celebration.accentColor],
      });
    } catch {
      // Ignore if canvas-confetti cannot spawn in headless tests
    }
  }, [celebration.id, celebration.kind, celebration.accentColor]);

  return (
    <div className="fixed inset-0 z-50 bg-[#04070f]/92 flex items-center justify-center p-4 mobile-land:p-2">
      <div className="w-full max-w-xl max-h-[94dvh] flex flex-col bg-[#080c15] border border-white/15 rounded-2xl overflow-hidden shadow-2xl">
        <div
          className="px-6 py-5 mobile-land:px-4 mobile-land:py-2.5 border-b border-white/10 flex items-center justify-between gap-4 shrink-0"
          style={{
            background: `linear-gradient(135deg, ${celebration.accentColor}28 0%, rgba(8,12,21,0.98) 70%)`,
          }}
        >
          <div>
            <div className="text-[11px] font-mono font-bold uppercase tracking-[0.2em] text-amber-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" /> Marco Histórico da Carreira
            </div>
            <h2 className="font-display text-2xl sm:text-3xl mobile-land:text-lg font-black text-white uppercase mt-1 mobile-land:mt-0.5">
              {celebration.title}
            </h2>
            <p className="text-xs sm:text-sm mobile-land:text-xs text-slate-300 mt-0.5">{celebration.subtitle}</p>
          </div>

          <div
            className="w-14 h-14 mobile-land:w-10 mobile-land:h-10 rounded-2xl flex items-center justify-center border border-white/15 shrink-0"
            style={{ backgroundColor: `${celebration.accentColor}22` }}
          >
            {celebration.kind === 'f1_title' || celebration.kind === 'season_title' ? (
              <Trophy className="w-7 h-7 mobile-land:w-5 mobile-land:h-5 text-amber-300" />
            ) : (
              <Award className="w-7 h-7 mobile-land:w-5 mobile-land:h-5 text-cyan-300" />
            )}
          </div>
        </div>

        <div className="p-6 mobile-land:p-3.5 space-y-4 mobile-land:space-y-2.5 overflow-y-auto min-h-0 flex-1">
          <div className="bg-[#0b101b] border border-white/10 rounded-xl p-4 mobile-land:p-2.5">
            <div className="text-[10px] font-mono font-bold uppercase tracking-widest text-cyan-400 flex items-center gap-1.5 mb-1">
              <Newspaper className="w-3.5 h-3.5" /> Manchete Mundial
            </div>
            <div className="font-display text-sm sm:text-base mobile-land:text-xs font-black text-white uppercase">
              {celebration.headline}
            </div>
          </div>

          <p className="text-sm mobile-land:text-xs text-slate-200 leading-relaxed">{celebration.description}</p>

          <div className="grid grid-cols-3 gap-2.5 mobile-land:gap-2 tabular-nums text-center">
            <div className="bg-[#0b101b] border border-white/10 rounded-xl p-3 mobile-land:p-2">
              <div className="text-[10px] font-bold text-slate-400 uppercase">Vitórias</div>
              <div className="text-lg mobile-land:text-sm font-black font-mono text-white mt-0.5">
                {save.stats.wins}
              </div>
            </div>
            <div className="bg-[#0b101b] border border-white/10 rounded-xl p-3 mobile-land:p-2">
              <div className="text-[10px] font-bold text-slate-400 uppercase">Pódios</div>
              <div className="text-lg mobile-land:text-sm font-black font-mono text-emerald-400 mt-0.5">
                {save.stats.podiums}
              </div>
            </div>
            <div className="bg-[#0b101b] border border-white/10 rounded-xl p-3 mobile-land:p-2">
              <div className="text-[10px] font-bold text-slate-400 uppercase">Reputação</div>
              <div className="text-lg mobile-land:text-sm font-black font-mono text-amber-300 mt-0.5">
                {save.reputation} pts
              </div>
            </div>
          </div>

          <div className="text-xs mobile-land:text-[11px] font-mono text-emerald-300 bg-emerald-950/35 border border-emerald-500/30 rounded-xl px-4 py-2.5 mobile-land:px-3 mobile-land:py-2 flex items-center justify-between gap-2">
            <span>{celebration.rewardSummary}</span>
            <span className="text-slate-400">
              {fullName} · {tierInfo.shortName}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[44px] mobile-land:min-h-[38px] py-3 mobile-land:py-2 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display font-black text-xs sm:text-sm uppercase rounded-xl transition-colors"
          >
            Continuar Carreira
          </button>
        </div>
      </div>
    </div>
  );
};
