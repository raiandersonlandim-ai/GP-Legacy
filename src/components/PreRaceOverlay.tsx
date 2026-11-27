import React, { useMemo, useState } from 'react';
import {
  CarCustomization,
  FuelLoadMode,
  GridOpponentInfo,
  PreRaceStrategy,
  RaceWeatherForecast,
  TireCompound,
} from '../types/game';
import { TrackData } from '../game/trackBuilder';
import { PreRaceStagePhase } from '../game/raceCeremony';
import { TYRE_COMPOUNDS, TYRE_COMPOUNDS_LIST } from '../game/tyreCompounds';
import { getDriverShortCode } from '../game/carBuilder';
import { NarratorCaption } from '../audio/narrator';
import { GameLogo } from './GameLogo';
import {
  CloudRain,
  Sun,
  CloudFog,
  Sunset,
  Moon,
  Thermometer,
  Droplets,
  Wind,
  Gauge,
  MapPin,
  Wrench,
  Users,
  Radio,
  SkipForward,
  Sliders,
  ChevronDown,
  ChevronUp,
  Flag,
  Volume2,
  VolumeX,
} from 'lucide-react';

interface PreRaceOverlayProps {
  track: TrackData | null;
  forecast: RaceWeatherForecast;
  opponents: GridOpponentInfo[];
  strategy: PreRaceStrategy;
  stagePhase: PreRaceStagePhase;
  autoProgressPct: number;
  autoPaused: boolean;
  totalLaps: number;
  driverName: string;
  teamName: string;
  driverQuote?: string;
  narratorCaption: NarratorCaption | null;
  narratorMuted?: boolean;
  onToggleNarratorMute?: () => void;
  onSelectStage: (stage: PreRaceStagePhase) => void;
  onChangeStrategy: (next: PreRaceStrategy) => void;
  onStartCountdown: () => void;
}

const COMPOUND_META = TYRE_COMPOUNDS_LIST.map((c) => ({
  id: c.id,
  label: c.label,
  short: c.shortCode,
  dotColor: c.color,
  colorName: c.colorName,
  desc: c.description,
}));

const SETUP_META: {
  id: CarCustomization['setupPreset'];
  label: string;
  desc: string;
}[] = [
  { id: 'top_speed', label: 'Baixo Arrasto', desc: '+14 km/h em retas' },
  { id: 'balanced', label: 'Equilibrado', desc: 'Versátil em todos setores' },
  { id: 'downforce', label: 'Alta Carga', desc: '+12 curva e estabilidade' },
];

const FUEL_META: {
  id: FuelLoadMode;
  label: string;
  desc: string;
}[] = [
  { id: 'light_attack', label: 'Ataque (78%)', desc: 'Carro leve · Largada forte' },
  { id: 'balanced', label: 'Padrão (92%)', desc: 'Ritmo e autonomia seguros' },
  { id: 'full_save', label: 'Eco (100%)', desc: 'Menor consumo · Stint longo' },
];

const STAGE_TABS: { id: PreRaceStagePhase; num: string; label: string }[] = [
  { id: 'weather_track', num: '01', label: 'Clima & Pista' },
  { id: 'paddock_prep', num: '02', label: 'Mecânicos' },
  { id: 'cockpit_grid', num: '03', label: 'Cockpit & Grid' },
  { id: 'strategy_ready', num: '04', label: 'Alinhamento' },
];

export const PreRaceOverlay: React.FC<PreRaceOverlayProps> = ({
  track,
  forecast,
  opponents,
  strategy,
  stagePhase,
  autoProgressPct,
  autoPaused,
  totalLaps,
  driverName,
  teamName,
  driverQuote,
  narratorCaption,
  narratorMuted = false,
  onToggleNarratorMute,
  onSelectStage,
  onChangeStrategy,
  onStartCountdown,
}) => {
  const [activeTab, setActiveTab] = useState<'circuit' | 'strategy' | 'grid'>('circuit');
  const [panelCollapsed, setPanelCollapsed] = useState(false);

  const playerOpponent = useMemo(
    () => opponents.find((o) => o.isPlayer) || opponents[0],
    [opponents]
  );

  const { svgPath, startPt } = useMemo(() => {
    const pts = track?.samplePoints || [];
    if (pts.length < 3) return { svgPath: '', startPt: null as { x: number; y: number } | null };
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }
    const w = 180;
    const h = 100;
    const pad = 12;
    const sc = Math.min((w - pad * 2) / (maxX - minX || 1), (h - pad * 2) / (maxZ - minZ || 1));
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    let sPt: { x: number; y: number } | null = null;
    const path =
      pts
        .map((p, idx) => {
          const px = w * 0.5 + (p.x - cx) * sc;
          const py = h * 0.5 + (p.z - cz) * sc;
          if (idx === 0) sPt = { x: px, y: py };
          return `${idx === 0 ? 'M' : 'L'}${px.toFixed(1)},${py.toFixed(1)}`;
        })
        .join(' ') + ' Z';
    return { svgPath: path, startPt: sPt };
  }, [track]);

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

  const isRecommendedWarning =
    (forecast.weather === 'rain' && strategy.tireCompound !== 'wet' && strategy.tireCompound !== 'inter') ||
    (forecast.weather !== 'rain' && forecast.weather !== 'fog' && (strategy.tireCompound === 'wet' || strategy.tireCompound === 'inter'));

  return (
    <div
      data-testid="prerace-presentation"
      className="absolute inset-0 z-40 flex flex-col justify-between p-3 sm:p-6 mobile-land:p-2 mobile-land:px-[max(12px,env(safe-area-inset-left))] pointer-events-none select-none"
    >
      {/* Top Broadcast Bar */}
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="bg-[#080c15]/95 border border-white/15 px-4 py-3 mobile-land:px-3 mobile-land:py-1.5 rounded-2xl shadow-2xl pointer-events-auto max-w-xl">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] mobile-land:text-[9px] font-bold tracking-[0.16em] text-emerald-400 uppercase">
            <span>Pré-Corrida · {totalLaps} {totalLaps === 1 ? 'Volta' : 'Voltas'}</span>
            <span className="text-slate-500">·</span>
            <span className="text-amber-300 flex items-center gap-1">
              <WeatherIcon className="w-3.5 h-3.5" />
              {forecast.weatherLabel}
            </span>
            {playerOpponent && (
              <>
                <span className="text-slate-500">·</span>
                <span className="text-cyan-300 tabular-nums">Grid P{playerOpponent.gridPos}</span>
              </>
            )}
          </div>

          <div className="font-display text-xl sm:text-2xl mobile-land:text-base font-black text-white uppercase mt-0.5 leading-tight">
            {track?.theme.name || 'Interlagos'}
          </div>

          {/* Live Weather Telemetry Strip */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-[11px] mobile-land:text-[9px] font-mono text-slate-300 tabular-nums">
            <span className="flex items-center gap-1" title="Temperatura Ambiente / Asfalto">
              <Thermometer className="w-3.5 h-3.5 text-amber-400" />
              Ar {forecast.ambientTempC}°C / Pista {forecast.trackTempC}°C
            </span>
            <span className="flex items-center gap-1" title="Probabilidade de Chuva">
              <Droplets className="w-3.5 h-3.5 text-sky-400" />
              Chuva {forecast.rainProbabilityPct}%
            </span>
            <span className="flex items-center gap-1" title="Vento">
              <Wind className="w-3.5 h-3.5 text-cyan-300" />
              {forecast.windKmh} km/h
            </span>
            <span className="flex items-center gap-1" title="Aderência da Pista">
              <Gauge className="w-3.5 h-3.5 text-emerald-400" />
              Grip {forecast.gripPct}%
            </span>
          </div>

          {/* Director Stage Selector */}
          <div className="flex flex-wrap items-center gap-1.5 mt-2.5 mobile-land:mt-1.5">
            {STAGE_TABS.map((st) => {
              const active = stagePhase === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => onSelectStage(st.id)}
                  className={`min-h-[30px] mobile-land:min-h-[26px] px-2.5 py-1 rounded-lg font-mono text-[10px] mobile-land:text-[9px] font-bold uppercase whitespace-nowrap shrink-0 border transition-colors ${
                    active
                      ? 'bg-amber-400 text-slate-950 border-amber-300'
                      : 'bg-[#0b101b] text-slate-300 border-white/10 hover:border-white/30 hover:text-white'
                  }`}
                >
                  {st.num}. {st.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Brand + Narrator Caption + Start Lights CTA */}
        <div className="flex flex-col items-end gap-2 ml-auto">
          <div className="flex items-center gap-2">
            <GameLogo size="small" className="hidden md:inline-flex mobile-land:hidden mr-1" />
            {onToggleNarratorMute && (
              <button
                type="button"
                onClick={onToggleNarratorMute}
                data-testid="prerace-narrator-mute-btn"
                aria-label={narratorMuted ? 'Ativar narração' : 'Silenciar narração'}
                title={narratorMuted ? 'Ativar narração' : 'Desligar narração'}
                className="pointer-events-auto min-h-[44px] min-w-[44px] mobile-land:min-h-[36px] mobile-land:min-w-[36px] px-3 py-2 mobile-land:px-2.5 mobile-land:py-1.5 bg-[#080c15]/95 hover:bg-slate-800 border border-white/15 text-slate-200 rounded-xl flex items-center justify-center gap-1.5 text-xs font-bold shadow-xl transition-colors"
              >
                {narratorMuted ? (
                  <VolumeX className="w-4 h-4 text-rose-400" />
                ) : (
                  <Volume2 className="w-4 h-4 text-emerald-400" />
                )}
                <span className="hidden sm:inline mobile-land:hidden">
                  {narratorMuted ? 'Sem Voz' : 'Narração'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onStartCountdown}
              className="pointer-events-auto min-h-[44px] mobile-land:min-h-[36px] px-5 py-2.5 mobile-land:px-3.5 mobile-land:py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-black text-xs uppercase rounded-xl flex items-center gap-2 shadow-xl transition-colors whitespace-nowrap shrink-0"
            >
              <SkipForward className="w-4 h-4" /> Ir para Luzes de Largada
            </button>
          </div>

          {!autoPaused && (
            <div className="w-48 bg-[#080c15]/95 border border-white/10 rounded-lg px-2.5 py-1.5 pointer-events-auto">
              <div className="flex justify-between font-mono text-[9px] text-slate-400 uppercase mb-1">
                <span>Diretor de TV</span>
                <span className="tabular-nums">{Math.round(autoProgressPct)}%</span>
              </div>
              <div className="w-full h-1 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-all duration-150"
                  style={{ width: `${Math.min(100, Math.max(0, autoProgressPct))}%` }}
                />
              </div>
            </div>
          )}

          {narratorCaption && (
            <div className="flex items-center gap-2 bg-[#080c15]/95 border border-amber-400/50 px-3.5 py-2 rounded-xl max-w-md shadow-xl text-xs text-slate-100">
              <Radio className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="font-bold text-amber-300 shrink-0">{narratorCaption.speaker}:</span>
              <span className="line-clamp-2">{narratorCaption.text}</span>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Interactive Dock (Keeps Center 3D Scene Completely Unobstructed) */}
      <div className="w-full max-w-5xl mx-auto pointer-events-auto bg-[#080c15]/95 border border-white/15 rounded-2xl shadow-2xl overflow-hidden">
        {/* Dock Tab Header */}
        <div className="flex items-center justify-between gap-2 px-3 py-2 mobile-land:py-1 border-b border-white/10 bg-[#0b101b]">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            <button
              type="button"
              onClick={() => {
                setActiveTab('circuit');
                setPanelCollapsed(false);
              }}
              className={`min-h-[34px] mobile-land:min-h-[28px] px-3 py-1 rounded-lg text-xs mobile-land:text-[10px] font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 border transition-colors ${
                activeTab === 'circuit' && !panelCollapsed
                  ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                  : 'bg-[#080c15] text-slate-300 border-white/10 hover:text-white'
              }`}
            >
              <MapPin className="w-3.5 h-3.5" /> Circuito & Clima
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('strategy');
                setPanelCollapsed(false);
              }}
              className={`min-h-[34px] mobile-land:min-h-[28px] px-3 py-1 rounded-lg text-xs mobile-land:text-[10px] font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 border transition-colors ${
                activeTab === 'strategy' && !panelCollapsed
                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                  : 'bg-[#080c15] text-slate-300 border-white/10 hover:text-white'
              }`}
            >
              <Wrench className="w-3.5 h-3.5" /> Estratégia Inicial
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('grid');
                setPanelCollapsed(false);
              }}
              className={`min-h-[34px] mobile-land:min-h-[28px] px-3 py-1 rounded-lg text-xs mobile-land:text-[10px] font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 border transition-colors ${
                activeTab === 'grid' && !panelCollapsed
                  ? 'bg-emerald-400 text-slate-950 border-emerald-300'
                  : 'bg-[#080c15] text-slate-300 border-white/10 hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" /> Grid & Rivais ({opponents.length})
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline font-mono text-[11px] text-slate-400">
              Pneu: <strong className="text-white uppercase">{COMPOUND_META.find((c) => c.id === strategy.tireCompound)?.label}</strong>
            </span>
            <button
              type="button"
              onClick={() => setPanelCollapsed((c) => !c)}
              aria-label={panelCollapsed ? 'Expandir painel pré-corrida' : 'Recolher painel pré-corrida'}
              className="min-h-[32px] min-w-[32px] px-2 rounded-lg bg-[#080c15] border border-white/10 text-slate-300 hover:text-white flex items-center justify-center"
            >
              {panelCollapsed ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Tab Body */}
        {!panelCollapsed && (
          <div className="p-3 sm:p-4 mobile-land:p-2 max-h-[230px] mobile-land:max-h-[140px] overflow-y-auto">
            {activeTab === 'circuit' && (
              <div className="flex flex-col sm:flex-row items-center gap-4 mobile-land:gap-2.5">
                {svgPath && (
                  <div className="shrink-0 bg-[#050811] border border-white/10 rounded-xl p-2">
                    <svg viewBox="0 0 180 100" className="w-40 h-20 mobile-land:w-28 mobile-land:h-14">
                      <path
                        d={svgPath}
                        fill="none"
                        stroke="rgba(255,255,255,0.22)"
                        strokeWidth="6"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                      />
                      <path
                        d={svgPath}
                        fill="none"
                        stroke="#f59e0b"
                        strokeWidth="2.5"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                      />
                      {startPt && (
                        <circle
                          cx={startPt.x}
                          cy={startPt.y}
                          r="4.5"
                          fill="#22c55e"
                          stroke="#ffffff"
                          strokeWidth="1.5"
                        />
                      )}
                    </svg>
                  </div>
                )}

                <div className="flex-1 min-w-0 grid grid-cols-1 md:grid-cols-2 gap-3 mobile-land:gap-2 w-full">
                  <div>
                    <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-amber-400">
                      {teamName}
                    </div>
                    <div dir="ltr" className="font-display text-lg mobile-land:text-sm font-black text-white uppercase truncate">
                      {driverName}
                    </div>
                    <p className="text-xs mobile-land:text-[10px] text-slate-300 mt-0.5 line-clamp-2">
                      {driverQuote ? `“${driverQuote}”` : track?.theme.description}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs mobile-land:text-[10px] font-mono tabular-nums bg-[#0b101b] border border-white/10 rounded-xl p-2.5 mobile-land:p-1.5">
                    <div>
                      <span className="text-slate-400 block text-[10px]">Extensão</span>
                      <span className="text-white font-bold">{track?.theme.lengthKm?.toFixed(3) ?? '4.309'} km</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">Curvas / Dific.</span>
                      <span className="text-white font-bold">{track?.theme.turns ?? 14} · {track?.theme.difficulty || 'Médio'}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">Condição</span>
                      <span className="text-cyan-300 font-bold truncate block">{forecast.trackConditionLabel}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">Recorde</span>
                      <span className="text-amber-300 font-bold">{track?.theme.lapRecord || '1:10.540'}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'strategy' && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 mobile-land:gap-2">
                {/* 1. Tire Compound */}
                <div className="bg-[#0b101b] border border-white/10 rounded-xl p-2.5">
                  <div className="flex items-center justify-between text-[10px] font-mono font-bold uppercase text-slate-400 mb-1.5">
                    <span>Composto de Largada</span>
                    <span className="text-emerald-400">
                      Melhor: {TYRE_COMPOUNDS[forecast.recommendedCompound].label}
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-1">
                    {COMPOUND_META.map((comp) => {
                      const active = strategy.tireCompound === comp.id;
                      const isRec = forecast.recommendedCompound === comp.id;
                      return (
                        <button
                          key={comp.id}
                          type="button"
                          onClick={() => onChangeStrategy({ ...strategy, tireCompound: comp.id })}
                          title={`${comp.label} (${comp.colorName}): ${comp.desc}`}
                          className={`min-h-[42px] rounded-lg border flex flex-col items-center justify-center p-1 transition-colors ${
                            active
                              ? 'bg-slate-800 border-amber-400 text-white'
                              : isRec
                              ? 'bg-emerald-950/35 border-emerald-400/60 text-emerald-200 hover:text-white'
                              : 'bg-[#080c15] border-white/10 text-slate-400 hover:text-white'
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full mb-0.5"
                            style={{ backgroundColor: comp.dotColor }}
                          />
                          <span className="font-mono text-[10px] font-black">{comp.short}</span>
                          {isRec && <span className="text-[7.5px] text-emerald-400 font-bold">MELHOR</span>}
                        </button>
                      );
                    })}
                  </div>
                  <div className="text-[10px] mt-1.5 text-slate-300">
                    {isRecommendedWarning ? (
                      <span className="text-amber-300 font-semibold">
                        Atenção: composto fora da janela climática ({forecast.weatherLabel}).
                      </span>
                    ) : (
                      <span>{COMPOUND_META.find((c) => c.id === strategy.tireCompound)?.desc}</span>
                    )}
                  </div>
                </div>

                {/* 2. Aero Setup */}
                <div className="bg-[#0b101b] border border-white/10 rounded-xl p-2.5">
                  <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase text-slate-400 mb-1.5">
                    <Sliders className="w-3.5 h-3.5 text-cyan-400" /> Acerto Aerodinâmico
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {SETUP_META.map((st) => {
                      const active = strategy.setupPreset === st.id;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => onChangeStrategy({ ...strategy, setupPreset: st.id })}
                          className={`min-h-[44px] rounded-lg border p-1.5 text-left transition-colors ${
                            active
                              ? 'bg-cyan-500/20 border-cyan-400 text-white'
                              : 'bg-[#080c15] border-white/10 text-slate-400 hover:text-white'
                          }`}
                        >
                          <div className="text-[10px] font-bold leading-tight">{st.label}</div>
                          <div className="text-[9px] text-slate-400 leading-tight mt-0.5">{st.desc}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 3. Fuel & Launch Mode */}
                <div className="bg-[#0b101b] border border-white/10 rounded-xl p-2.5">
                  <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase text-slate-400 mb-1.5">
                    <Flag className="w-3.5 h-3.5 text-emerald-400" /> Combustível & Largada
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {FUEL_META.map((fm) => {
                      const active = strategy.fuelLoadMode === fm.id;
                      return (
                        <button
                          key={fm.id}
                          type="button"
                          onClick={() => onChangeStrategy({ ...strategy, fuelLoadMode: fm.id })}
                          className={`min-h-[44px] rounded-lg border p-1.5 text-left transition-colors ${
                            active
                              ? 'bg-emerald-500/20 border-emerald-400 text-white'
                              : 'bg-[#080c15] border-white/10 text-slate-400 hover:text-white'
                          }`}
                        >
                          <div className="text-[10px] font-bold leading-tight">{fm.label}</div>
                          <div className="text-[9px] text-slate-400 leading-tight mt-0.5">{fm.desc}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'grid' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 tabular-nums">
                {opponents.map((opp) => {
                  const compInfo = COMPOUND_META.find((c) => c.id === opp.tireCompound);
                  const shortCode = getDriverShortCode(opp.name, opp.shortCode);
                  return (
                    <div
                      key={opp.id}
                      className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border ${
                        opp.isPlayer
                          ? 'bg-emerald-950/60 border-amber-400 text-white'
                          : 'bg-[#0b101b] border-white/10 text-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-xs font-black text-amber-400 w-6 shrink-0">
                          P{opp.gridPos}
                        </span>
                        <span
                          className="w-2 h-6 rounded-sm shrink-0"
                          style={{ backgroundColor: opp.color }}
                        />
                        <div className="min-w-0">
                          <div dir="ltr" className="text-xs font-bold truncate">
                            {opp.name} {opp.isPlayer ? '(Você)' : ''}
                          </div>
                          <div className="text-[10px] text-slate-400 truncate">
                            <span className="font-mono font-bold text-slate-300">{shortCode}</span> · #{opp.carNumber} · {opp.teamName}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col items-end shrink-0 font-mono text-[10px]">
                        <span className="flex items-center gap-1 font-bold text-slate-200">
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: compInfo?.dotColor || '#facc15' }}
                          />
                          {compInfo?.short || 'M'}
                        </span>
                        <span className="text-[9px] text-slate-400">
                          {opp.topSpeed} km/h
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
