import React from 'react';
import { Award, Box, Code2, FileText, Sparkles, Terminal, X } from 'lucide-react';
import { GameLogo } from './GameLogo';

interface CreditsModalProps {
  onClose: () => void;
}

const CREDIT_ENTRIES = [
  {
    name: 'Vinícius Mota',
    role: 'Programador',
    accent: 'from-amber-400/20 to-amber-500/5 border-amber-400/35 text-amber-300',
    icon: Code2,
  },
  {
    name: 'Rai Landim',
    role: 'Assistente de Programador',
    accent: 'from-cyan-400/20 to-cyan-500/5 border-cyan-400/35 text-cyan-300',
    icon: Terminal,
  },
  {
    name: 'Felipe Ribeiro',
    role: 'Assistente de Programador',
    accent: 'from-emerald-400/20 to-emerald-500/5 border-emerald-400/35 text-emerald-300',
    icon: Sparkles,
  },
  {
    name: 'Carlos Vinícius',
    role: 'Roteirista',
    accent: 'from-rose-400/20 to-rose-500/5 border-rose-400/35 text-rose-300',
    icon: FileText,
  },
  {
    name: 'Maria Emilly',
    role: 'Diretora de Modelo',
    accent: 'from-violet-400/20 to-violet-500/5 border-violet-400/35 text-violet-300',
    icon: Box,
  },
];

export const CreditsModal: React.FC<CreditsModalProps> = ({ onClose }) => {
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center p-4 mobile-land:p-2 bg-[#04070f]/92 backdrop-blur-md pointer-events-auto select-none">
      <div className="gt-enter bg-[#0b101b] border border-white/15 rounded-2xl p-5 sm:p-7 mobile-land:p-4 max-w-xl w-full max-h-[92vh] mobile-land:max-h-[94dvh] overflow-y-auto shadow-2xl flex flex-col gap-5 mobile-land:gap-3">
        <div className="flex items-start justify-between border-b border-white/10 pb-4 mobile-land:pb-2.5 gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-widest text-amber-400 flex items-center gap-1.5 mb-1.5">
              <Award className="w-3.5 h-3.5" /> Créditos Oficiais
            </div>
            <GameLogo size="medium" />
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar créditos"
            className="min-h-[42px] min-w-[42px] mobile-land:min-h-[34px] mobile-land:min-w-[34px] flex items-center justify-center bg-slate-900 hover:bg-slate-800 border border-white/10 rounded-xl text-slate-300 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 mobile-land:grid-cols-2 gap-3 mobile-land:gap-2">
          {CREDIT_ENTRIES.map((entry) => {
            const Icon = entry.icon;
            return (
              <div
                key={entry.name}
                className={`bg-gradient-to-br ${entry.accent} border rounded-xl p-4 mobile-land:p-3 flex items-center gap-3.5 shadow-lg`}
              >
                <div className="w-10 h-10 mobile-land:w-8 mobile-land:h-8 rounded-xl bg-slate-950/70 border border-white/10 flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5 mobile-land:w-4 mobile-land:h-4" />
                </div>
                <div className="min-w-0">
                  <div className="font-display font-black text-white text-sm sm:text-base mobile-land:text-sm truncate">
                    {entry.name}
                  </div>
                  <div className="text-xs mobile-land:text-[11px] font-semibold text-slate-300">
                    {entry.role}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="bg-[#080c15] border border-white/10 rounded-xl p-3.5 mobile-land:p-2.5 text-center text-xs mobile-land:text-[11px] text-slate-400 leading-relaxed">
          <div className="font-semibold text-slate-200 mb-0.5">
            {`Vinícius Mota — Programador · Rai Landim — Assistente de Programador`}
          </div>
          <div className="font-semibold text-slate-200 mb-0.5">
            {`Felipe Ribeiro — Assistente de Programador · Carlos Vinícius — Roteirista`}
          </div>
          <div className="font-semibold text-slate-200">
            {`Maria Emilly — Diretora de Modelo`}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] mobile-land:min-h-[36px] w-full py-2.5 px-4 bg-gradient-to-r from-amber-400 via-yellow-400 to-emerald-400 hover:brightness-110 text-slate-950 font-display font-black text-xs sm:text-sm rounded-xl transition-transform active:scale-[0.99]"
        >
          Voltar ao Menu
        </button>
      </div>
    </div>
  );
};
