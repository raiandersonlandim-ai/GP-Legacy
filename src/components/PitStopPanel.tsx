import React from 'react';
import { motion } from 'motion/react';
import { CarState, TireCompound } from '../types/game';
import { TYRE_COMPOUNDS_LIST } from '../game/tyreCompounds';
import { Wrench, Fuel, Lock, CheckCircle2 } from 'lucide-react';

interface PitStopPanelProps {
  playerCar: CarState;
  onSelectCompound: (compound: TireCompound) => void;
  onRequestPitStop: () => void;
}

const COMPOUND_ACCENTS: Record<TireCompound, string> = {
  soft: 'border-red-500 text-red-400',
  medium: 'border-amber-400 text-amber-300',
  hard: 'border-slate-200 text-slate-100',
  inter: 'border-emerald-400 text-emerald-300',
  wet: 'border-sky-400 text-sky-300',
};

const COMPOUNDS = TYRE_COMPOUNDS_LIST.map((c) => ({
  id: c.id,
  label: c.id === 'inter' ? 'Interm.' : c.label,
  code: c.shortCode,
  accent: COMPOUND_ACCENTS[c.id],
  desc: c.description,
}));

export const PitStopPanel: React.FC<PitStopPanelProps> = ({
  playerCar,
  onSelectCompound,
  onRequestPitStop,
}) => {
  const inPitService =
    playerCar.pitPhase === 'entering' ||
    playerCar.pitPhase === 'jacking' ||
    playerCar.pitPhase === 'servicing' ||
    playerCar.pitPhase === 'exiting';

  const isServicing = playerCar.pitPhase === 'servicing';
  const isStopped = Math.abs(playerCar.speed) <= 0.05;
  const isEngineOn = playerCar.engineRunning !== false && playerCar.rpm >= 1000;
  const servicePct = isServicing
    ? Math.max(5, Math.min(100, (1 - playerCar.pitTimer / 2.0) * 100))
    : playerCar.pitPhase === 'exiting'
    ? 100
    : 35;

  const phaseLabel: Record<string, string> = {
    requested: 'Box Confirmado (Reta Principal)',
    entering: 'Pit Lane · Limite 80 km/h',
    jacking: 'Elevando no Macaco Hidráulico',
    servicing: 'Equipe Trabalhando no Carro',
    exiting: 'Liberado — Retornando à Pista',
  };

  return (
    <div className="bg-[#080c15]/92 border border-white/10 rounded-2xl p-2.5 flex flex-col gap-2 pointer-events-auto shadow-2xl min-w-[244px]">
      <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-slate-300">
        <span className="flex items-center gap-1.5 text-amber-300">
          <Wrench className="w-3.5 h-3.5" /> Boxes ({playerCar.pitStopsCount})
        </span>
        <div className="flex items-center gap-2 font-mono tabular-nums">
          {(playerCar.frontWingHealth < 85 ||
            playerCar.rearWingHealth < 85 ||
            playerCar.suspensionHealth < 85 ||
            playerCar.chassisHealth < 85) && (
            <span className="text-[10px] font-bold text-red-400">Reparo</span>
          )}
          {playerCar.tireWear < 40 && (
            <span className="text-[10px] font-bold text-amber-300">
              Pneu {Math.round(playerCar.tireWear)}%
            </span>
          )}
          <span className="flex items-center gap-1 text-slate-300">
            <Fuel className="w-3 h-3 text-emerald-400" />
            {Math.round(playerCar.fuelLevel)}%
          </span>
        </div>
      </div>

      {/* 5-Compound Tire Strategy Selector */}
      <div className="grid grid-cols-5 gap-1">
        {COMPOUNDS.map((c) => {
          const isNext = playerCar.nextPitCompound === c.id;
          const isActive = playerCar.tireCompound === c.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => onSelectCompound(c.id)}
              title={`${c.label}: ${c.desc}`}
              className={`min-h-[38px] py-1 px-0.5 rounded-lg border text-[10px] font-bold transition-colors flex flex-col items-center justify-center ${
                isNext
                  ? `${c.accent} bg-slate-900 shadow-inner`
                  : 'border-white/10 text-slate-400 bg-[#0b101b] hover:text-slate-100'
              }`}
            >
              <span className="font-mono font-black">{c.code}</span>
              <span className="text-[8px] font-semibold leading-none opacity-85">
                {isActive ? 'Uso' : c.label}
              </span>
            </button>
          );
        })}
      </div>

      {inPitService ? (
        <motion.div
          animate={
            isServicing
              ? {
                  borderColor: [
                    'rgba(251, 191, 36, 0.5)',
                    'rgba(251, 191, 36, 0.95)',
                    'rgba(251, 191, 36, 0.5)',
                  ],
                }
              : {}
          }
          transition={isServicing ? { duration: 0.45, repeat: Infinity, ease: 'easeInOut' } : undefined}
          className="bg-amber-500/15 border border-amber-400/60 rounded-lg px-2.5 py-1.5 text-center relative overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 text-[10px] font-bold text-amber-300">
            <span className="flex items-center gap-1 truncate">
              {isServicing && (
                <motion.span
                  animate={{ rotate: [-18, 18, -18] }}
                  transition={{ duration: 0.28, repeat: Infinity, ease: 'easeInOut' }}
                  className="inline-flex shrink-0"
                >
                  <Wrench className="w-3 h-3 text-amber-300" />
                </motion.span>
              )}
              <span>{phaseLabel[playerCar.pitPhase]}</span>
            </span>
            {isServicing && (
              <span className="font-mono tabular-nums text-amber-200 shrink-0">
                {Math.max(0, playerCar.pitTimer).toFixed(1)}s
              </span>
            )}
          </div>
          <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden mt-1 relative">
            <div
              className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-100"
              style={{ width: `${servicePct}%` }}
            />
            {isServicing && (
              <motion.div
                className="absolute inset-y-0 w-10 bg-gradient-to-r from-transparent via-white/45 to-transparent"
                animate={{ x: [-40, 220] }}
                transition={{ duration: 0.65, repeat: Infinity, ease: 'linear' }}
              />
            )}
          </div>
          {isServicing && (
            <div className="mt-1 flex items-center justify-between text-[9px] font-semibold text-slate-300">
              <span className="flex items-center gap-1 text-amber-200/90">
                <Lock className="w-2.5 h-2.5" /> Direção travada
              </span>
              <span className="flex items-center gap-1 text-emerald-300/95">
                <CheckCircle2 className="w-2.5 h-2.5" />
                {isStopped && isEngineOn ? 'Parado · Motor OK' : 'Verificando...'}
              </span>
            </div>
          )}
        </motion.div>
      ) : (
        <button
          type="button"
          onClick={onRequestPitStop}
          className={`min-h-[36px] w-full py-1.5 px-2.5 rounded-lg text-[11px] font-bold transition-colors border ${
            playerCar.pitPhase === 'requested'
              ? 'bg-amber-400 text-slate-950 border-amber-300'
              : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-white/15'
          }`}
        >
          {playerCar.pitPhase === 'requested' ? 'Box Solicitado (B)' : 'Entrar nos Boxes (B)'}
        </button>
      )}
    </div>
  );
};
