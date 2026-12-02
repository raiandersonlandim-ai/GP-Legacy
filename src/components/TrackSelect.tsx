import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  TRACK_THEMES,
  WEATHER_DISPLAY_META,
  getEffectiveTrackGrip,
  getPitCorridorConfig,
  getTrackControlPoints,
  samplePitRibbonMetrics,
} from '../game/trackBuilder';
import {
  AIDifficulty,
  GridSizePreference,
  TrackRecord,
  WeatherMode,
  WeatherPreference,
} from '../types/game';
import {
  ChevronLeft,
  Lock,
  Trophy,
  Timer,
  Play,
  CloudRain,
  Sun,
  Sunset,
  Moon,
  CloudFog,
  CloudSun,
  Users,
  Flag,
  Cpu,
} from 'lucide-react';
import { GameLogo } from './GameLogo';

interface TrackMiniatureProps {
  trackId: string;
  strokeColor: string;
  bgColor: string;
}

const TrackMiniature: React.FC<TrackMiniatureProps> = ({ trackId, strokeColor, bgColor }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = Math.max(120, Math.round(canvas.clientWidth || 240));
    const cssH = Math.max(48, Math.round(canvas.clientHeight || 116));
    const pixelW = Math.round(cssW * dpr);
    const pixelH = Math.round(cssH * dpr);
    if (canvas.width !== pixelW || canvas.height !== pixelH) {
      canvas.width = pixelW;
      canvas.height = pixelH;
    }

    const pts = getTrackControlPoints(trackId);
    const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
    const samples = curve.getPoints(180);

    const theme = TRACK_THEMES[trackId];
    const halfW = (theme?.roadWidth ?? 14.5) * 0.5;
    const curbW = 1.7;
    const pitLaneOffset = -(halfW + 4.8);
    const pitConfig = getPitCorridorConfig(trackId);

    const pitPts: { x: number; z: number }[] = [];
    const pitSteps = 22;
    for (let s = 0; s <= pitSteps; s++) {
      const t =
        pitConfig.entryOpenStart +
        ((pitConfig.exitOpenEnd - pitConfig.entryOpenStart) * s) / pitSteps;
      const p = curve.getPointAt(t);
      const tan = curve.getTangentAt(t);
      const rLen = Math.hypot(-tan.z, tan.x) || 1;
      const rx = -tan.z / rLen;
      const rz = tan.x / rLen;
      const m = samplePitRibbonMetrics(halfW, curbW, pitLaneOffset, t, pitConfig);
      const lat = s === 0 || s === pitSteps ? 0 : m.centerLat;
      pitPts.push({ x: p.x + rx * lat, z: p.z + rz * lat });
    }

    let minX = Infinity,
      maxX = -Infinity,
      minZ = Infinity,
      maxZ = -Infinity;
    samples.forEach((p) => {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    });
    pitPts.forEach((p) => {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    });

    const pad = Math.min(16, Math.round(cssH * 0.16));
    const w = Math.max(24, cssW - pad * 2);
    const h = Math.max(20, cssH - pad * 2);
    const scale = Math.min(w / (maxX - minX || 1), h / (maxZ - minZ || 1));
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    const mapX = (x: number) => cssW * 0.5 + (x - cx) * scale;
    const mapY = (z: number) => cssH * 0.5 + (z - cz) * scale;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, pixelW, pixelH);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = bgColor;
    ctx.globalAlpha = 0.14;
    ctx.fillRect(0, 0, cssW, cssH);
    ctx.globalAlpha = 1;

    // Outer road shadow casing
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(255,255,255,0.20)';
    ctx.lineWidth = cssH < 70 ? 5 : 6.8;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    samples.forEach((p, i) => {
      const x = mapX(p.x);
      const y = mapY(p.z);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.stroke();

    // Pit lane corridor in cyan
    if (pitPts.length > 1) {
      ctx.beginPath();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = cssH < 70 ? 1.8 : 2.3;
      pitPts.forEach((p, i) => {
        const x = mapX(p.x);
        const y = mapY(p.z);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }

    // Track primary stroke
    ctx.beginPath();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = cssH < 70 ? 2.2 : 2.8;
    samples.forEach((p, i) => {
      const x = mapX(p.x);
      const y = mapY(p.z);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.stroke();

    // Perpendicular Start/Finish tick & start dot
    const startX = mapX(samples[0].x);
    const startY = mapY(samples[0].z);
    const tan0 = curve.getTangentAt(0);
    const tLen = Math.hypot(tan0.x, tan0.z) || 1;
    const nx = -tan0.z / tLen;
    const ny = tan0.x / tLen;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(startX - nx * 5, startY - ny * 5);
    ctx.lineTo(startX + nx * 5, startY + ny * 5);
    ctx.stroke();

    ctx.fillStyle = '#ef1e28';
    ctx.beginPath();
    ctx.arc(startX, startY, cssH < 70 ? 3 : 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }, [trackId, strokeColor, bgColor]);

  return (
    <canvas
      ref={canvasRef}
      width={240}
      height={116}
      className="w-full h-24 mobile-land:h-14 rounded-lg border border-white/10 bg-[#05070c] mb-3 mobile-land:mb-1.5"
    />
  );
};

interface TrackSelectProps {
  unlockedTrackIds: string[];
  records: Record<string, TrackRecord>;
  selectedTrackId: string;
  onSelectTrack: (id: string) => void;
  onConfirm: () => void;
  onBack: () => void;
  isChampionship?: boolean;
  gridSize?: GridSizePreference;
  recommendedGridSize?: 8 | 12 | 16 | 20;
  onSelectGridSize?: (g: GridSizePreference) => void;
  laps?: number;
  onSelectLaps?: (laps: number) => void;
  difficulty?: AIDifficulty;
  onSelectDifficulty?: (d: AIDifficulty) => void;
  selectedWeather?: WeatherPreference;
  onSelectWeather?: (w: WeatherPreference) => void;
}

type RegionFilter = 'all' | 'americas' | 'europe' | 'asia' | 'middle_east';
type WeatherFilter = 'all' | 'dry' | 'rain_fog' | 'night';

const WEATHER_CHOICE_OPTIONS: {
  id: WeatherPreference;
  label: string;
}[] = [
  { id: 'auto', label: 'Padrão' },
  { id: 'clear', label: 'Limpo' },
  { id: 'monaco_sun', label: 'Sol Forte' },
  { id: 'sunset', label: 'Entardecer' },
  { id: 'fog', label: 'Neblina' },
  { id: 'rain', label: 'Chuva' },
  { id: 'night', label: 'Noturno' },
];

const renderWeatherGlyph = (w: WeatherMode | 'auto', isAutoActive = false) => {
  if (w === 'auto') return <CloudSun className={`w-3.5 h-3.5 shrink-0 ${isAutoActive ? 'text-white' : 'text-amber-300'}`} />;
  if (w === 'rain') return <CloudRain className="w-3.5 h-3.5 text-sky-300 shrink-0" />;
  if (w === 'fog') return <CloudFog className="w-3.5 h-3.5 text-slate-300 shrink-0" />;
  if (w === 'sunset') return <Sunset className="w-3.5 h-3.5 text-amber-400 shrink-0" />;
  if (w === 'night') return <Moon className="w-3.5 h-3.5 text-indigo-300 shrink-0" />;
  return <Sun className="w-3.5 h-3.5 text-amber-300 shrink-0" />;
};

export const TrackSelect: React.FC<TrackSelectProps> = ({
  unlockedTrackIds,
  records,
  selectedTrackId,
  onSelectTrack,
  onConfirm,
  onBack,
  isChampionship = false,
  gridSize = 'auto',
  recommendedGridSize = 12,
  onSelectGridSize,
  laps = 3,
  onSelectLaps,
  difficulty = 'medium',
  onSelectDifficulty,
  selectedWeather = 'auto',
  onSelectWeather,
}) => {
  const [regionFilter, setRegionFilter] = useState<RegionFilter>('all');
  const [weatherFilter, setWeatherFilter] = useState<WeatherFilter>('all');

  const allTracks = Object.values(TRACK_THEMES);

  const filteredTracks = useMemo(() => {
    return allTracks.filter((track) => {
      const reg = (track.region || '').toLowerCase();
      const matchRegion =
        regionFilter === 'all' ||
        (regionFilter === 'americas' && (reg.includes('américa') || reg.includes('america'))) ||
        (regionFilter === 'europe' && reg.includes('europa')) ||
        (regionFilter === 'asia' && reg.includes('ásia')) ||
        (regionFilter === 'middle_east' && reg.includes('oriente'));

      const matchWeather =
        weatherFilter === 'all' ||
        (weatherFilter === 'dry' &&
          (track.weather === 'clear' ||
            track.weather === 'monaco_sun' ||
            track.weather === 'sunset')) ||
        (weatherFilter === 'rain_fog' &&
          (track.weather === 'rain' || track.weather === 'fog')) ||
        (weatherFilter === 'night' && track.weather === 'night');

      return matchRegion && matchWeather;
    });
  }, [allTracks, regionFilter, weatherFilter]);

  const unlockedFilteredIds = useMemo(
    () =>
      filteredTracks
        .filter((t) => unlockedTrackIds.includes(t.id))
        .map((t) => t.id),
    [filteredTracks, unlockedTrackIds]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'Escape') {
        e.preventDefault();
        onBack();
        return;
      }

      if (e.key === 'Enter') {
        const activeEl = document.activeElement as HTMLElement | null;
        if (activeEl && activeEl.tagName === 'BUTTON') return;
        e.preventDefault();
        onConfirm();
        return;
      }

      if (
        (e.key === 'ArrowRight' ||
          e.key === 'ArrowLeft' ||
          e.key === 'ArrowDown' ||
          e.key === 'ArrowUp') &&
        unlockedFilteredIds.length > 0
      ) {
        e.preventDefault();
        const curIdx = Math.max(0, unlockedFilteredIds.indexOf(selectedTrackId));
        const delta = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
        const nextIdx = (curIdx + delta + unlockedFilteredIds.length) % unlockedFilteredIds.length;
        onSelectTrack(unlockedFilteredIds[nextIdx]);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onBack, onConfirm, onSelectTrack, selectedTrackId, unlockedFilteredIds]);

  const formatTime = (secs?: number) => {
    if (!secs || secs >= 9999) return '--:--.--';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    const ms = Math.floor((secs % 1) * 100);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}.${ms
      .toString()
      .padStart(2, '0')}`;
  };

  const getDifficultyColor = (diff: string) => {
    if (diff === 'Fácil') return 'text-slate-200';
    if (diff === 'Médio') return 'text-white';
    return 'text-red-400';
  };

  const selectedTrack = TRACK_THEMES[selectedTrackId] || allTracks[0];
  const selectedTrackEffectiveWeather: WeatherMode =
    selectedWeather !== 'auto' ? selectedWeather : selectedTrack.weather;
  const selectedTrackEffectiveGrip = Math.round(
    getEffectiveTrackGrip(selectedTrack, selectedTrackEffectiveWeather) * 100
  );

  return (
    <div className="screen-fade-enter absolute inset-0 z-30 flex flex-col justify-between p-4 md:p-7 mobile-land:p-2.5 pointer-events-auto select-none bg-[#05070c]/96 overflow-y-auto mobile-land:overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 f1-speed-stripes opacity-65"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-0 right-0 h-1 bg-gradient-to-r from-red-600 via-white/80 to-red-600/40"
      />

      {/* Top 3-Zone Bar */}
      <header className="flex flex-wrap justify-between items-center w-full max-w-7xl mx-auto gap-4 mobile-land:gap-2 pb-4 mobile-land:pb-2 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] mobile-land:min-h-[34px] px-4 mobile-land:px-3 py-2 mobile-land:py-1 -skew-x-12 bg-[#0a0d16] hover:bg-[#141a29] border border-white/15 hover:border-red-500/70 rounded-md text-white text-xs sm:text-sm mobile-land:text-xs font-display italic font-bold uppercase transition-colors whitespace-nowrap"
          >
            <span className="skew-x-12 flex items-center gap-1.5">
              <ChevronLeft className="w-4 h-4 text-red-500" /> Voltar
            </span>
          </button>
          <GameLogo size="small" className="hidden md:inline-flex mobile-land:hidden" />
        </div>

        <div className="text-center flex-1 min-w-[200px]">
          <h1 className="font-display italic uppercase text-xl md:text-3xl mobile-land:text-lg font-black tracking-wide text-white text-balance">
            Circuitos Internacionais
          </h1>
          <p className="text-xs mobile-land:text-[11px] text-slate-400 mt-0.5 tabular-nums">
            {isChampionship
              ? 'Campeonato Mundial · Calendário de Etapas'
              : `${allTracks.length} autódromos disponíveis · Selecione o traçado do Grande Prêmio`}
          </p>
        </div>

        <button
          type="button"
          onClick={onConfirm}
          className="min-h-[44px] mobile-land:min-h-[34px] px-5 mobile-land:px-3.5 py-2.5 mobile-land:py-1.5 -skew-x-12 bg-red-600 hover:bg-red-500 border border-white/70 text-white font-display italic uppercase font-black text-xs sm:text-sm mobile-land:text-xs rounded-md shadow-lg whitespace-nowrap transition-all active:scale-95"
        >
          <span className="skew-x-12 flex items-center gap-2">
            <Play className="w-4 h-4 fill-current" /> Iniciar Grande Prêmio
          </span>
        </button>
      </header>

      {/* Filter Bar */}
      <div className="w-full max-w-7xl mx-auto mt-4 mobile-land:mt-2 flex flex-wrap mobile-land:flex-nowrap mobile-land:overflow-x-auto items-center justify-between gap-3 mobile-land:gap-2 shrink-0 pb-0.5">
        <div className="flex items-center gap-1.5 flex-wrap mobile-land:flex-nowrap shrink-0">
          {(
            [
              ['all', 'Todos os Continentes'],
              ['americas', 'Américas'],
              ['europe', 'Europa'],
              ['asia', 'Ásia'],
              ['middle_east', 'Oriente Médio'],
            ] as [RegionFilter, string][]
          ).map(([reg, label]) => (
            <button
              key={reg}
              type="button"
              onClick={() => setRegionFilter(reg)}
              className={`min-h-[38px] mobile-land:min-h-[30px] px-3 mobile-land:px-2.5 py-1.5 mobile-land:py-1 rounded-md text-xs mobile-land:text-[11px] font-display italic font-bold uppercase border transition-colors whitespace-nowrap ${
                regionFilter === reg
                  ? 'bg-red-600 text-white border-white/80'
                  : 'bg-[#0a0d16] text-slate-300 border-white/12 hover:border-red-500/60 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap mobile-land:flex-nowrap shrink-0">
          {(
            [
              ['all', 'Qualquer Clima'],
              ['dry', 'Seco'],
              ['rain_fog', 'Chuva / Neblina'],
              ['night', 'Noturno'],
            ] as [WeatherFilter, string][]
          ).map(([wf, label]) => (
            <button
              key={wf}
              type="button"
              onClick={() => setWeatherFilter(wf)}
              className={`min-h-[38px] mobile-land:min-h-[30px] px-3 mobile-land:px-2.5 py-1.5 mobile-land:py-1 rounded-md text-xs mobile-land:text-[11px] font-display italic font-bold uppercase border transition-colors whitespace-nowrap ${
                weatherFilter === wf
                  ? 'bg-white text-black border-white'
                  : 'bg-[#0a0d16] text-slate-300 border-white/12 hover:border-white/50 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {onSelectGridSize && (
          <div className="flex items-center gap-1.5 flex-wrap mobile-land:flex-nowrap shrink-0">
            <span className="text-[11px] font-bold text-slate-400 flex items-center gap-1 mr-0.5 whitespace-nowrap">
              <Users className="w-3.5 h-3.5 text-red-500" /> Grid:
            </span>
            {(
              [
                ['auto', `Auto (${recommendedGridSize})`],
                [8, '8'],
                [12, '12'],
                [16, '16'],
                [20, '20'],
              ] as [GridSizePreference, string][]
            ).map(([gVal, label]) => (
              <button
                key={String(gVal)}
                type="button"
                onClick={() => onSelectGridSize(gVal)}
                className={`min-h-[38px] mobile-land:min-h-[30px] px-2.5 mobile-land:px-2 py-1.5 mobile-land:py-1 rounded-md text-xs mobile-land:text-[11px] font-bold border transition-colors whitespace-nowrap tabular-nums ${
                  gridSize === gVal
                    ? 'bg-red-600 text-white border-white/80'
                    : 'bg-[#0a0d16] text-slate-300 border-white/12 hover:border-red-500/60 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {onSelectLaps && (
          <div className="flex items-center gap-1.5 flex-wrap mobile-land:flex-nowrap shrink-0">
            <span className="text-[11px] font-bold text-slate-400 flex items-center gap-1 mr-0.5 whitespace-nowrap">
              <Flag className="w-3.5 h-3.5 text-red-500" /> Voltas:
            </span>
            {[1, 3, 5, 10, 15].map((lapCount) => (
              <button
                key={lapCount}
                type="button"
                data-testid={`laps-option-${lapCount}`}
                onClick={() => onSelectLaps(lapCount)}
                className={`min-h-[38px] mobile-land:min-h-[30px] px-2.5 mobile-land:px-2 py-1.5 mobile-land:py-1 rounded-md text-xs mobile-land:text-[11px] font-bold border transition-colors whitespace-nowrap tabular-nums ${
                  laps === lapCount
                    ? 'bg-red-600 text-white border-white/80'
                    : 'bg-[#0a0d16] text-slate-300 border-white/12 hover:border-red-500/60 hover:text-white'
                }`}
              >
                {lapCount}
              </button>
            ))}
          </div>
        )}

        {onSelectDifficulty && (
          <div className="flex items-center gap-1.5 flex-wrap mobile-land:flex-nowrap shrink-0">
            <span className="text-[11px] font-bold text-slate-400 flex items-center gap-1 mr-0.5 whitespace-nowrap">
              <Cpu className="w-3.5 h-3.5 text-red-500" /> IA:
            </span>
            {(
              [
                ['easy', 'Fácil'],
                ['medium', 'Normal'],
                ['hard', 'Difícil'],
              ] as [AIDifficulty, string][]
            ).map(([d, label]) => (
              <button
                key={d}
                type="button"
                onClick={() => onSelectDifficulty(d)}
                className={`min-h-[38px] mobile-land:min-h-[30px] px-2.5 mobile-land:px-2 py-1.5 mobile-land:py-1 rounded-md text-xs mobile-land:text-[11px] font-display italic font-bold uppercase border transition-colors whitespace-nowrap ${
                  difficulty === d
                    ? 'bg-white text-black border-white'
                    : 'bg-[#0a0d16] text-slate-300 border-white/12 hover:border-white/50 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {onSelectWeather && (
          <div className="flex items-center gap-1.5 flex-wrap mobile-land:flex-nowrap shrink-0 w-full pt-1 border-t border-white/10">
            <span className="text-[11px] font-bold text-slate-300 flex items-center gap-1 mr-1 whitespace-nowrap">
              <CloudSun className="w-3.5 h-3.5 text-amber-400" /> Clima da Corrida:
            </span>
            {WEATHER_CHOICE_OPTIONS.map((opt) => {
              const active = selectedWeather === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`weather-option-${opt.id}`}
                  onClick={() => onSelectWeather(opt.id)}
                  className={`min-h-[36px] mobile-land:min-h-[28px] px-2.5 mobile-land:px-2 py-1 rounded-md text-xs mobile-land:text-[11px] font-display italic font-bold uppercase border transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                    active
                      ? 'bg-amber-400 text-slate-950 border-amber-200'
                      : 'bg-[#0a0d16] text-slate-300 border-white/12 hover:border-amber-400/60 hover:text-white'
                  }`}
                >
                  {opt.id !== 'auto' && renderWeatherGlyph(opt.id, active)}
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Track Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 mobile-land:grid-cols-3 lg:grid-cols-4 gap-4 mobile-land:gap-2.5 my-5 mobile-land:my-2 w-full max-w-7xl mx-auto mobile-land:min-h-0 mobile-land:flex-1 mobile-land:overflow-y-auto mobile-land:pr-1">
        {filteredTracks.map((track) => {
          const isUnlocked = unlockedTrackIds.includes(track.id);
          const isSelected = track.id === selectedTrackId;
          const rec = records[track.id];
          const effectiveWeather: WeatherMode =
            selectedWeather !== 'auto' ? selectedWeather : track.weather;
          const effectiveGripPct = Math.round(
            getEffectiveTrackGrip(track, effectiveWeather) * 100
          );

          return (
            <button
              key={track.id}
              type="button"
              disabled={!isUnlocked}
              onClick={() => isUnlocked && onSelectTrack(track.id)}
              className={`relative text-left rounded-xl p-4 mobile-land:p-2.5 border transition-all duration-150 flex flex-col justify-between overflow-hidden focus-visible:outline-2 focus-visible:outline-red-500 ${
                isSelected
                  ? 'border-red-500 bg-[#111521] shadow-[0_0_26px_rgba(239,30,40,0.22)]'
                  : isUnlocked
                  ? 'border-white/12 bg-[#0a0d16] hover:border-white/40 cursor-pointer'
                  : 'border-white/5 bg-[#06080e] opacity-55 cursor-not-allowed'
              }`}
            >
              <div
                className={`absolute top-0 left-0 right-0 h-1 ${
                  isSelected ? 'bg-red-600' : ''
                }`}
                style={isSelected ? undefined : { backgroundColor: track.curbColor1 }}
              />

              <div className="mt-1 w-full">
                <div className="flex justify-between items-center mb-2 text-[11px] font-semibold">
                  <span className="text-red-400">
                    {track.country}
                    <span className="text-slate-600 mx-1">·</span>
                    <span className="text-slate-400">{track.region || 'Mundial'}</span>
                  </span>
                  <span className={getDifficultyColor(track.difficulty)}>{track.difficulty}</span>
                </div>

                <TrackMiniature
                  trackId={track.id}
                  strokeColor={isSelected ? '#ef1e28' : '#f1f5f9'}
                  bgColor={track.skyColor}
                />

                <div className="flex items-center justify-between gap-2 mb-1">
                  <h3 className="font-display italic uppercase text-sm sm:text-base font-black text-white truncate">
                    {track.name}
                  </h3>
                  <span className="flex items-center gap-1 text-[10px] font-mono font-bold text-slate-200 shrink-0">
                    {renderWeatherGlyph(effectiveWeather)}
                    <span>{WEATHER_DISPLAY_META[effectiveWeather].shortLabel}</span>
                  </span>
                </div>

                <div className="text-[11px] font-mono tabular-nums text-slate-300 mb-2">
                  <span>{track.lengthKm?.toFixed(3) ?? '4.500'} km</span>
                  <span className="text-slate-600 mx-1.5">·</span>
                  <span>{track.turns ?? 14} curvas</span>
                  <span className="text-slate-600 mx-1.5">·</span>
                  <span>Aderência {effectiveGripPct}%</span>
                </div>

                <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed mb-3">
                  {track.description}
                </p>
              </div>

              <div className="w-full pt-2.5 border-t border-white/10 flex flex-col gap-1 text-xs tabular-nums">
                {isUnlocked ? (
                  <>
                    <div className="flex justify-between items-center text-slate-300">
                      <span className="flex items-center gap-1 text-[11px] text-slate-400">
                        <Timer className="w-3.5 h-3.5 text-red-500" /> Recorde Pessoal
                      </span>
                      <span className="font-mono font-bold text-white">
                        {formatTime(rec?.bestLap)}
                      </span>
                    </div>

                    <div className="flex justify-between items-center text-slate-300">
                      <span className="flex items-center gap-1 text-[11px] text-slate-400">
                        <Trophy className="w-3.5 h-3.5 text-red-500" /> Vitórias · Ref.
                      </span>
                      <span className="font-mono font-bold text-slate-200">
                        {rec?.wins || 0} · {track.lapRecord || '1:18.000'}
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="flex items-center justify-center gap-2 py-2 text-slate-500 font-semibold">
                    <Lock className="w-4 h-4" />
                    <span>Circuito Bloqueado</span>
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Bottom Confirm */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mobile-land:gap-2 w-full max-w-7xl mx-auto pt-3 mobile-land:pt-2 border-t border-white/10 shrink-0">
        <div className="text-xs mobile-land:text-[11px] text-slate-300 tabular-nums truncate">
          Circuito Selecionado:{' '}
          <strong className="text-white font-display italic uppercase">{selectedTrack.name}</strong>
          <span className="text-slate-600 mx-2">·</span>
          <span>Clima: {WEATHER_DISPLAY_META[selectedTrackEffectiveWeather].shortLabel}</span>
          <span className="text-slate-600 mx-2">·</span>
          <span>Aderência {selectedTrackEffectiveGrip}%</span>
          <span className="text-slate-600 mx-2">·</span>
          <span>{gridSize === 'auto' ? recommendedGridSize : gridSize} Pilotos</span>
          <span className="text-slate-600 mx-2">·</span>
          <span>{laps} {laps === 1 ? 'Volta' : 'Voltas'}</span>
        </div>
        <button
          type="button"
          onClick={onConfirm}
          className="min-h-[48px] mobile-land:min-h-[36px] w-full sm:w-auto px-8 mobile-land:px-5 py-3 mobile-land:py-1.5 -skew-x-12 bg-red-600 hover:bg-red-500 border border-white/70 text-white font-display italic uppercase font-black text-sm sm:text-base mobile-land:text-xs rounded-md shadow-xl transition-all active:scale-95 shrink-0"
        >
          <span className="skew-x-12 flex items-center justify-center gap-2">
            <Play className="w-5 h-5 mobile-land:w-4 mobile-land:h-4 fill-current" /> Iniciar Grande Prêmio
          </span>
        </button>
      </div>
    </div>
  );
};
