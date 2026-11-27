import React from 'react';
import { X, Gamepad2, Trophy, Gauge, Camera, Star } from 'lucide-react';

interface HowToPlayModalProps {
  onClose: () => void;
}

export const HowToPlayModal: React.FC<HowToPlayModalProps> = ({ onClose }) => {
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center p-4 mobile-land:p-2 bg-[#04070f]/92 pointer-events-auto select-none overflow-y-auto">
      <div className="gt-enter bg-[#0b101b] border border-white/15 rounded-2xl p-6 md:p-8 mobile-land:p-4 max-w-2xl mobile-land:max-w-3xl w-full max-h-[95dvh] overflow-y-auto shadow-2xl flex flex-col gap-5 mobile-land:gap-3 my-auto">
        <div className="flex justify-between items-center border-b border-white/10 pb-4 mobile-land:pb-2.5">
          <h2 className="font-display text-xl sm:text-2xl mobile-land:text-base font-black text-white flex items-center gap-2.5">
            <Gamepad2 className="w-6 h-6 mobile-land:w-5 mobile-land:h-5 text-amber-400" /> Manual do Piloto
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar manual"
            className="min-h-[44px] min-w-[44px] mobile-land:min-h-[34px] mobile-land:min-w-[34px] flex items-center justify-center bg-slate-900 hover:bg-slate-800 border border-white/10 rounded-xl text-slate-300 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-col gap-4 mobile-land:gap-2.5 text-sm text-slate-300">
          <div className="bg-[#080c15] p-4 mobile-land:p-3 rounded-xl border border-white/10 flex flex-col gap-3 mobile-land:gap-2">
            <h3 className="text-xs font-bold text-amber-400">
              Controles no Teclado, Controle e Toque
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 mobile-land:grid-cols-3 gap-2.5 mobile-land:gap-2 text-xs">
              <div className="flex items-center gap-2">
                <kbd className="px-2 py-1 bg-slate-800 rounded font-mono font-bold text-white border border-white/15">
                  W / ↑
                </kbd>
                <span>Acelerar</span>
              </div>
              <div className="flex items-center gap-2">
                <kbd className="px-2 py-1 bg-slate-800 rounded font-mono font-bold text-white border border-white/15">
                  S / ↓
                </kbd>
                <span>Frear / Ré</span>
              </div>
              <div className="flex items-center gap-2">
                <kbd className="px-2 py-1 bg-slate-800 rounded font-mono font-bold text-white border border-white/15">
                  A / D / ◀ ▶
                </kbd>
                <span>Esterçar (Teclado ou Setas na Tela)</span>
              </div>
              <div className="flex items-center gap-2">
                <kbd className="px-2 py-1 bg-slate-800 rounded font-mono font-bold text-white border border-white/15">
                  P / Esc
                </kbd>
                <span>Pausar Corrida</span>
              </div>
              <div className="flex items-center gap-2">
                <kbd className="px-2 py-1 bg-slate-800 rounded font-mono font-bold text-white border border-white/15">
                  C
                </kbd>
                <span>5 Câmeras (Chase, Baixa, Cockpit, T-Cam, Heli)</span>
              </div>
              <div className="flex items-center gap-2">
                <kbd className="px-2 py-1 bg-amber-900 rounded font-mono font-bold text-amber-200 border border-amber-500/50">
                  B
                </kbd>
                <span>Solicitar Pit Stop e Troca de Pneus</span>
              </div>
              <div className="flex items-center gap-2">
                <kbd className="px-2 py-1 bg-slate-800 rounded font-mono font-bold text-white border border-white/15">
                  R
                </kbd>
                <span>Reposicionar na Pista</span>
              </div>
              <div className="flex items-center gap-2">
                <kbd className="px-2 py-1 bg-cyan-950 rounded font-mono font-bold text-cyan-200 border border-cyan-500/50">
                  T
                </kbd>
                <span>Rádio do Engenheiro de Corrida</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 mobile-land:grid-cols-3 gap-3 mobile-land:gap-2">
            <div className="bg-[#080c15] p-3.5 mobile-land:p-2.5 rounded-xl border border-white/10 flex flex-col gap-1.5">
              <span className="flex items-center gap-1.5 text-xs font-bold text-amber-400">
                <Camera className="w-4 h-4" /> Carreira e Senna
              </span>
              <p className="text-xs mobile-land:text-[11px] text-slate-400 leading-relaxed">
                Jogue os 12 capítulos da história de Ayrton Senna ou evolua seu próprio piloto do
                Kart à Fórmula 1.
              </p>
            </div>

            <div className="bg-[#080c15] p-3.5 mobile-land:p-2.5 rounded-xl border border-white/10 flex flex-col gap-1.5">
              <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                <Gauge className="w-4 h-4" /> Telemetria e Split
              </span>
              <p className="text-xs mobile-land:text-[11px] text-slate-400 leading-relaxed">
                Acompanhe o Split Timer em tempo real, temperaturas por roda, desgaste e vácuo
                aerodinâmico.
              </p>
            </div>

            <div className="bg-[#080c15] p-3.5 mobile-land:p-2.5 rounded-xl border border-white/10 flex flex-col gap-1.5">
              <span className="flex items-center gap-1.5 text-xs font-bold text-red-400">
                <Star className="w-4 h-4" /> Multi-Classes
              </span>
              <p className="text-xs mobile-land:text-[11px] text-slate-400 leading-relaxed">
                Alterne entre Fórmula, GT3, GT4, Protótipos Le Mans, Supercars e Turismo na garagem.
              </p>
            </div>
          </div>

          <div className="bg-[#080c15] p-3.5 mobile-land:p-2.5 rounded-xl border border-white/10 flex items-center gap-3 text-xs mobile-land:text-[11px] text-slate-300">
            <Trophy className="w-5 h-5 text-amber-400 shrink-0" />
            <span>
              Dispute o Campeonato Mundial em 16 circuitos internacionais com clima dinâmico,
              corridas noturnas e estratégia completa de boxes.
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="min-h-[46px] mobile-land:min-h-[38px] w-full py-3.5 mobile-land:py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-black text-sm mobile-land:text-xs rounded-xl transition-colors shrink-0"
        >
          Voltar para a Pista
        </button>
      </div>
    </div>
  );
};
