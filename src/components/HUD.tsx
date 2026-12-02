import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CameraMode,
  CarState,
  LegendaryChallenge,
  RaceFlagStatus,
  StoryChapter,
  TireCompound,
} from '../types/game';
import {
  TrackData,
  getPitCorridorConfig,
  samplePitRibbonMetrics,
  sampleTrackFrame,
} from '../game/trackBuilder';
import { PHYSICS_TUNING } from '../game/physicsEngine';
import { TYRE_COMPOUNDS } from '../game/tyreCompounds';
import { getDriverShortCode } from '../game/carBuilder';
import { NarratorCaption } from '../audio/narrator';
import { PitStopPanel } from './PitStopPanel';
import { Camera, RotateCcw, AlertTriangle, Radio, Wrench, Lock, Volume2, VolumeX, Gauge, SkipForward } from 'lucide-react';

interface PitTestHudBar {
  phase: 'garage_prep' | 'pit_exit' | 'free_test';
  timeLeft: number;
  compoundLabel: string;
  compoundColor: string;
  speedLimitKmh: number;
  onSkipToGrid: () => void;
}

interface HUDProps {
  playerCar: CarState | null;
  allCars: CarState[];
  track: TrackData | null;
  notification: string | null;
  narratorCaption?: NarratorCaption | null;
  narratorMuted?: boolean;
  onToggleNarratorMute?: () => void;
  raceFlag?: RaceFlagStatus;
  activeChallenge?: LegendaryChallenge | null;
  activeStoryChapter?: StoryChapter | null;
  totalLaps?: number;
  pitTestBar?: PitTestHudBar | null;
  onPause: () => void;
  onToggleCamera: () => void;
  onRespawn: () => void;
  onSelectPitCompound: (compound: TireCompound) => void;
  onRequestPitStop: () => void;
  onRequestEngineerRadio?: () => void;
  cameraMode: CameraMode;
}

export const HUD: React.FC<HUDProps> = React.memo(({
  playerCar,
  allCars,
  track,
  notification,
  narratorCaption,
  narratorMuted = false,
  onToggleNarratorMute,
  raceFlag = 'green',
  activeChallenge,
  activeStoryChapter,
  totalLaps = 3,
  pitTestBar = null,
  onPause,
  onToggleCamera,
  onRespawn,
  onSelectPitCompound,
  onRequestPitStop,
  onRequestEngineerRadio,
  cameraMode,
}) => {
  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [minimapResizeTick, setMinimapResizeTick] = useState(0);
  const minimapCacheRef = useRef<{
    track: TrackData | null;
    width: number;
    height: number;
    cssW: number;
    cssH: number;
    dpr: number;
    cx: number;
    cz: number;
    scale: number;
    bgCanvas: HTMLCanvasElement;
  } | null>(null);

  useEffect(() => {
    const canvas = minimapCanvasRef.current;
    if (!canvas || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      setMinimapResizeTick((v) => v + 1);
    });
    ro.observe(canvas);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const canvas = minimapCanvasRef.current;
    if (!canvas || !track) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = Math.max(48, Math.round(canvas.clientWidth || 136));
    const cssH = Math.max(48, Math.round(canvas.clientHeight || 136));
    const pixelW = Math.max(1, Math.round(cssW * dpr));
    const pixelH = Math.max(1, Math.round(cssH * dpr));

    if (canvas.width !== pixelW || canvas.height !== pixelH) {
      canvas.width = pixelW;
      canvas.height = pixelH;
    }

    let cache = minimapCacheRef.current;
    if (
      !cache ||
      cache.track !== track ||
      cache.width !== pixelW ||
      cache.height !== pixelH ||
      cache.dpr !== dpr
    ) {
      const pts = track.samplePoints;
      const pitConfig = track.pitCorridor ?? getPitCorridorConfig(track.theme.id);
      const halfW = track.roadWidth * 0.5;
      const curbW = track.curbWidth ?? 1.7;
      const pitPts: { x: number; z: number }[] = [];
      const pitSteps = 28;
      for (let s = 0; s <= pitSteps; s++) {
        const t =
          pitConfig.entryOpenStart +
          ((pitConfig.exitOpenEnd - pitConfig.entryOpenStart) * s) / pitSteps;
        const f = sampleTrackFrame(track, t);
        const m = samplePitRibbonMetrics(halfW, curbW, track.pitLaneOffset, t, pitConfig);
        const lat = s === 0 || s === pitSteps ? 0 : m.centerLat;
        pitPts.push({
          x: f.point.x + f.right.x * lat,
          z: f.point.z + f.right.z * lat,
        });
      }

      let minX = Infinity,
        maxX = -Infinity,
        minZ = Infinity,
        maxZ = -Infinity;
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.z < minZ) minZ = p.z;
        if (p.z > maxZ) maxZ = p.z;
      }
      for (let i = 0; i < pitPts.length; i++) {
        const p = pitPts[i];
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.z < minZ) minZ = p.z;
        if (p.z > maxZ) maxZ = p.z;
      }

      const pad = Math.max(9, Math.round(cssW * 0.13));
      const w = Math.max(16, cssW - pad * 2);
      const h = Math.max(16, cssH - pad * 2);
      const scale = Math.min(w / (maxX - minX || 1), h / (maxZ - minZ || 1));
      const cx = (minX + maxX) * 0.5;
      const cz = (minZ + maxZ) * 0.5;
      const mapX = (x: number) => cssW * 0.5 + (x - cx) * scale;
      const mapY = (z: number) => cssH * 0.5 + (z - cz) * scale;

      const bgCanvas = document.createElement('canvas');
      bgCanvas.width = pixelW;
      bgCanvas.height = pixelH;
      const bgCtx = bgCanvas.getContext('2d');
      if (bgCtx) {
        bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const compact = cssW < 80;

        // Track dark halo for clean contrast
        bgCtx.beginPath();
        bgCtx.strokeStyle = 'rgba(2, 6, 23, 0.78)';
        bgCtx.lineWidth = compact ? 5.5 : 9;
        bgCtx.lineCap = 'round';
        bgCtx.lineJoin = 'round';
        for (let idx = 0; idx < pts.length; idx++) {
          const mx = mapX(pts[idx].x);
          const my = mapY(pts[idx].z);
          if (idx === 0) bgCtx.moveTo(mx, my);
          else bgCtx.lineTo(mx, my);
        }
        bgCtx.closePath();
        bgCtx.stroke();

        // Outer asphalt shoulder rim
        bgCtx.beginPath();
        bgCtx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        bgCtx.lineWidth = compact ? 4 : 6.5;
        for (let idx = 0; idx < pts.length; idx++) {
          const mx = mapX(pts[idx].x);
          const my = mapY(pts[idx].z);
          if (idx === 0) bgCtx.moveTo(mx, my);
          else bgCtx.lineTo(mx, my);
        }
        bgCtx.closePath();
        bgCtx.stroke();

        // Pit lane corridor polyline connecting entry -> pit lane -> exit
        if (pitPts.length > 1) {
          bgCtx.beginPath();
          bgCtx.strokeStyle = 'rgba(14, 165, 233, 0.30)';
          bgCtx.lineWidth = compact ? 3.2 : 4.8;
          for (let idx = 0; idx < pitPts.length; idx++) {
            const mx = mapX(pitPts[idx].x);
            const my = mapY(pitPts[idx].z);
            if (idx === 0) bgCtx.moveTo(mx, my);
            else bgCtx.lineTo(mx, my);
          }
          bgCtx.stroke();

          bgCtx.beginPath();
          bgCtx.strokeStyle = '#38bdf8';
          bgCtx.lineWidth = compact ? 1.6 : 2.3;
          for (let idx = 0; idx < pitPts.length; idx++) {
            const mx = mapX(pitPts[idx].x);
            const my = mapY(pitPts[idx].z);
            if (idx === 0) bgCtx.moveTo(mx, my);
            else bgCtx.lineTo(mx, my);
          }
          bgCtx.stroke();
        }

        // Main racing ribbon
        bgCtx.beginPath();
        bgCtx.strokeStyle = '#f59e0b';
        bgCtx.lineWidth = compact ? 1.8 : 2.6;
        for (let idx = 0; idx < pts.length; idx++) {
          const mx = mapX(pts[idx].x);
          const my = mapY(pts[idx].z);
          if (idx === 0) bgCtx.moveTo(mx, my);
          else bgCtx.lineTo(mx, my);
        }
        bgCtx.closePath();
        bgCtx.stroke();

        // Pit box marker
        if (track.pitBoxFrame) {
          const pitX = track.pitBoxFrame.point.x + track.pitBoxFrame.right.x * track.pitLaneOffset;
          const pitZ = track.pitBoxFrame.point.z + track.pitBoxFrame.right.z * track.pitLaneOffset;
          const bx = mapX(pitX);
          const by = mapY(pitZ);
          const boxSz = compact ? 3.6 : 5.2;
          bgCtx.fillStyle = '#38bdf8';
          bgCtx.fillRect(bx - boxSz * 0.5, by - boxSz * 0.5, boxSz, boxSz);
          bgCtx.strokeStyle = '#ffffff';
          bgCtx.lineWidth = 1;
          bgCtx.strokeRect(bx - boxSz * 0.5, by - boxSz * 0.5, boxSz, boxSz);
        }

        // Directional perpendicular Start/Finish line & forward chevron
        if (pts.length > 0) {
          const sx = mapX(pts[0].x);
          const sy = mapY(pts[0].z);
          const tan = track.sampleTangents[0];
          const tLen = tan ? Math.hypot(tan.x, tan.z) : 0;
          const fx = tLen > 1e-4 ? tan.x / tLen : 0;
          const fy = tLen > 1e-4 ? tan.z / tLen : -1;
          const nx = -fy;
          const ny = fx;
          const tickHalf = compact ? 3.8 : 5.5;

          bgCtx.strokeStyle = '#ffffff';
          bgCtx.lineWidth = compact ? 2 : 2.6;
          bgCtx.beginPath();
          bgCtx.moveTo(sx - nx * tickHalf, sy - ny * tickHalf);
          bgCtx.lineTo(sx + nx * tickHalf, sy + ny * tickHalf);
          bgCtx.stroke();

          bgCtx.strokeStyle = '#ef4444';
          bgCtx.lineWidth = compact ? 1.2 : 1.5;
          bgCtx.beginPath();
          bgCtx.moveTo(sx - nx * (tickHalf * 0.45), sy - ny * (tickHalf * 0.45));
          bgCtx.lineTo(sx + nx * (tickHalf * 0.45), sy + ny * (tickHalf * 0.45));
          bgCtx.stroke();

          if (!compact) {
            const tipX = sx + fx * 6.5;
            const tipY = sy + fy * 6.5;
            bgCtx.fillStyle = '#ffffff';
            bgCtx.beginPath();
            bgCtx.moveTo(tipX, tipY);
            bgCtx.lineTo(tipX - fx * 4.2 + nx * 2.6, tipY - fy * 4.2 + ny * 2.6);
            bgCtx.lineTo(tipX - fx * 4.2 - nx * 2.6, tipY - fy * 4.2 - ny * 2.6);
            bgCtx.closePath();
            bgCtx.fill();
          }
        }
      }

      cache = {
        track,
        width: pixelW,
        height: pixelH,
        cssW,
        cssH,
        dpr,
        cx,
        cz,
        scale,
        bgCanvas,
      };
      minimapCacheRef.current = cache;
    }

    const { cx, cz, scale, bgCanvas, cssW: cW, cssH: cH, dpr: cDpr } = cache;
    const mapX = (x: number) => cW * 0.5 + (x - cx) * scale;
    const mapY = (z: number) => cH * 0.5 + (z - cz) * scale;
    const compact = cW < 80;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, pixelW, pixelH);
    ctx.setTransform(cDpr, 0, 0, cDpr, 0, 0);
    ctx.drawImage(bgCanvas, 0, 0, cW, cH);

    for (let i = 0; i < allCars.length; i++) {
      const c = allCars[i];
      if (c.isPlayer) continue;
      const mx = mapX(c.position.x);
      const my = mapY(c.position.z);
      ctx.fillStyle = c.color || '#ef4444';
      ctx.beginPath();
      ctx.arc(mx, my, compact ? 2.4 : 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.85)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    if (playerCar) {
      const px = mapX(playerCar.position.x);
      const py = mapY(playerCar.position.z);
      if (playerCar.pitPhase === 'requested' || playerCar.pitPhase === 'entering') {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = compact ? 1.2 : 1.8;
        ctx.beginPath();
        ctx.arc(px, py, compact ? 5 : 7.5, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(px, py, compact ? 3.4 : 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#16a34a';
      ctx.lineWidth = compact ? 1.4 : 1.8;
      ctx.stroke();
    }
  }, [track, allCars, playerCar, minimapResizeTick]);

  if (!playerCar) return null;

  const displaySpeed = Math.max(
    0,
    Math.round(Math.abs(playerCar.speed) * PHYSICS_TUNING.maxSpeed.hudDisplayMultiplier)
  );
  const rpm = playerCar.rpm || 3200;
  const rpmNorm = Math.min(1, Math.max(0, rpm / 13000));

  const formatTime = (secs: number) => {
    if (!secs || secs >= 9999) return '--:--.--';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    const ms = Math.floor((secs % 1) * 100);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}.${ms
      .toString()
      .padStart(2, '0')}`;
  };

  const liveStandings = [...allCars].sort((a, b) => a.finishPosition - b.finishPosition);

  const camLabels: Record<CameraMode, string> = {
    chase: 'Perseguição',
    low_chase: 'Câmera Baixa',
    cockpit: 'Cockpit',
    tcam: 'T-Cam Onboard',
    far: 'Helicóptero',
  };

  const getTempColor = (temp: number) => {
    if (temp > 106) return 'text-red-400';
    if (temp > 92) return 'text-amber-300';
    if (temp < 64) return 'text-sky-400';
    return 'text-emerald-400';
  };

  const getWearColor = (wear: number) => {
    if (wear < 35) return 'bg-red-500';
    if (wear < 65) return 'bg-amber-400';
    return 'bg-emerald-400';
  };

  const arcLen = 220;
  const rpmDash = arcLen * rpmNorm;

  return (
    <div className="absolute inset-0 pointer-events-none z-20 flex flex-col justify-between p-3 sm:p-4 mobile-land:px-[max(10px,env(safe-area-inset-left))] mobile-land:py-2 font-sans select-none overflow-hidden">

      {/* Top Broadcast Telemetry Strip */}
      <div className="flex flex-col gap-2 mobile-land:gap-1 w-full">
        <div className="flex justify-between items-start w-full gap-2">
          {/* Position + Lap + Flags + Damage */}
          <div className="flex items-center gap-2 mobile-land:gap-1.5">
            <div className="bg-[#080c15]/92 border border-amber-400/50 px-3.5 py-2 mobile-land:px-2.5 mobile-land:py-1 rounded-xl shadow-lg flex flex-col items-center">
              <span className="text-[10px] mobile-land:text-[8px] text-amber-400 font-bold tracking-wider">
                Posição
              </span>
              <div className="flex items-baseline gap-1 font-display tabular-nums">
                <span className="text-2xl md:text-3xl mobile-land:text-lg font-black text-white">
                  P{playerCar.finishPosition}
                </span>
                <span className="text-xs mobile-land:text-[10px] text-slate-400 font-bold">/ {allCars.length || 8}</span>
              </div>
            </div>

            <div className="bg-[#080c15]/92 border border-white/10 px-3.5 py-2 mobile-land:px-2.5 mobile-land:py-1 rounded-xl flex flex-col items-center">
              <span className="text-[10px] mobile-land:text-[8px] text-slate-400 font-bold tracking-wider">
                Volta
              </span>
              <div className="flex items-baseline gap-1 font-display tabular-nums">
                <span className="text-2xl md:text-3xl mobile-land:text-lg font-black text-emerald-400">
                  {Math.max(1, playerCar.currentLap)}
                </span>
                <span className="text-xs mobile-land:text-[10px] text-slate-400 font-bold">/ {totalLaps}</span>
              </div>
            </div>

            {raceFlag !== 'green' && (
              <div className="bg-amber-400 border border-amber-200 text-slate-950 px-3 py-1.5 mobile-land:px-2 mobile-land:py-1 rounded-xl font-display font-black text-xs mobile-land:text-[10px] tracking-wide shadow-lg">
                {raceFlag === 'vsc'
                  ? '⚠ VSC Ativo'
                  : raceFlag === 'sc'
                  ? '⚠ Safety Car'
                  : '⚑ Bandeira Amarela'}
              </div>
            )}

            {(activeChallenge?.gearPenalty || activeStoryChapter?.gearPenalty) && (
              <div
                data-testid="hud-gear-locked-badge"
                className="bg-orange-950/92 border border-orange-400/80 text-orange-300 px-2.5 py-1.5 mobile-land:px-2 mobile-land:py-1 rounded-xl font-display font-black text-[11px] mobile-land:text-[9px] tracking-wide shadow-lg flex items-center gap-1.5 whitespace-nowrap"
              >
                <Gauge className="w-3.5 h-3.5 mobile-land:w-3 mobile-land:h-3 text-orange-400 shrink-0" />
                <span>6ª MARCHA TRAVADA</span>
              </div>
            )}

            {(playerCar.frontWingHealth < 85 ||
              playerCar.rearWingHealth < 85 ||
              playerCar.suspensionHealth < 85 ||
              playerCar.chassisHealth < 85) && (
              <div className="bg-red-950/92 border border-red-500/70 px-3 py-2 mobile-land:px-2 mobile-land:py-1 rounded-xl hidden sm:flex mobile-land:!flex items-center gap-2 mobile-land:gap-1">
                <AlertTriangle className="w-4 h-4 mobile-land:w-3 mobile-land:h-3 text-red-400 shrink-0" />
                <div className="grid grid-cols-2 gap-x-2.5 gap-y-0.5 text-[10px] mobile-land:text-[8.5px] font-mono font-bold text-red-200 leading-tight tabular-nums">
                  <div>ASA D: {Math.round(playerCar.frontWingHealth)}%</div>
                  <div>ASA T: {Math.round(playerCar.rearWingHealth)}%</div>
                  <div>SUSP: {Math.round(playerCar.suspensionHealth)}%</div>
                  <div>CHASSI: {Math.round(playerCar.chassisHealth)}%</div>
                </div>
              </div>
            )}
          </div>

          {/* Center Timing Tower (+ Integrated Pit Test Strip when active, zero overlap) */}
          <div className="flex flex-col items-center gap-1.5 mobile-land:gap-1 min-w-0">
            {pitTestBar && (
              <div className="pointer-events-auto bg-[#080c15]/95 border border-white/15 rounded-xl px-3 py-1.5 mobile-land:px-2 mobile-land:py-1 shadow-xl flex items-center gap-2.5 mobile-land:gap-1.5 flex-wrap justify-center">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      pitTestBar.phase === 'free_test'
                        ? 'bg-emerald-400 animate-pulse'
                        : 'bg-amber-400 animate-pulse'
                    }`}
                  />
                  <span className="font-mono text-[10px] sm:text-xs mobile-land:text-[9px] font-bold uppercase tracking-wider text-slate-200 whitespace-nowrap">
                    {pitTestBar.phase === 'pit_exit'
                      ? `Pit · ${pitTestBar.speedLimitKmh} km/h`
                      : 'Teste'}
                  </span>
                </div>

                <div className="flex items-center gap-1 px-2 py-0.5 mobile-land:px-1.5 rounded-md bg-slate-900/90 border border-white/10 font-mono text-[10px] mobile-land:text-[9px] font-bold text-slate-200 whitespace-nowrap">
                  <span
                    className="w-2 h-2 rounded-full border border-white/25 shrink-0"
                    style={{ backgroundColor: pitTestBar.compoundColor }}
                  />
                  <span>{pitTestBar.compoundLabel}</span>
                </div>

                <div
                  className={`font-mono text-sm sm:text-base mobile-land:text-xs font-black tabular-nums px-2 py-0.5 mobile-land:px-1.5 rounded-md bg-slate-900/90 border border-white/10 ${
                    pitTestBar.phase === 'free_test' && pitTestBar.timeLeft <= 10
                      ? 'text-red-400 border-red-500/40'
                      : 'text-amber-300'
                  }`}
                >
                  {`${String(Math.floor(pitTestBar.timeLeft / 60)).padStart(2, '0')}:${String(
                    pitTestBar.timeLeft % 60
                  ).padStart(2, '0')}`}
                </div>

                <button
                  type="button"
                  onClick={pitTestBar.onSkipToGrid}
                  className="min-h-[32px] mobile-land:min-h-[26px] px-2.5 py-1 mobile-land:px-2 mobile-land:py-0.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-black text-[10px] sm:text-xs mobile-land:text-[9px] uppercase rounded-lg transition-colors shadow flex items-center gap-1 whitespace-nowrap"
                >
                  <SkipForward className="w-3.5 h-3.5 mobile-land:w-3 mobile-land:h-3" /> Ir para o grid
                </button>
              </div>
            )}

            <div className="bg-[#080c15]/92 border border-white/10 px-4 py-2 mobile-land:px-2.5 mobile-land:py-1 rounded-xl flex flex-col items-center shadow-lg tabular-nums">
              <div className="text-[11px] mobile-land:text-[9px] font-bold text-emerald-400 tracking-wide">
                {track?.theme.name || 'Grande Prêmio'}
              </div>
            <div className="flex items-center gap-2.5 mobile-land:gap-1.5">
              <div className="flex items-center gap-1.5">
                <span className="text-xs mobile-land:hidden text-slate-400 font-semibold">Volta</span>
                <span className="text-base md:text-lg mobile-land:text-sm font-mono font-black text-amber-400 tracking-tight">
                  {formatTime(playerCar.currentLapTime)}
                </span>
              </div>
              {(() => {
                const hasDelta =
                  playerCar.splitDelta !== null &&
                  playerCar.splitDelta !== undefined &&
                  Number.isFinite(playerCar.splitDelta);
                if (!hasDelta) {
                  return (
                    <span
                      data-testid="hud-split-timer"
                      title="Diferença para a melhor volta"
                      className="px-2 py-0.5 mobile-land:px-1.5 rounded border border-white/10 bg-slate-900 text-[11px] mobile-land:text-[9px] font-mono font-bold text-slate-400"
                    >
                      SPLIT --.--s
                    </span>
                  );
                }
                const delta = playerCar.splitDelta as number;
                const isFaster = delta <= -0.005;
                const isSlower = delta >= 0.005;
                const sign = isFaster ? '-' : isSlower ? '+' : '±';
                const badgeCls = isFaster
                  ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-300'
                  : isSlower
                  ? 'bg-red-500/20 border-red-400/70 text-red-300'
                  : 'bg-slate-800/90 border-slate-600 text-slate-200';
                return (
                  <span
                    data-testid="hud-split-timer"
                    className={`px-2 py-0.5 mobile-land:px-1.5 rounded border text-xs mobile-land:text-[10px] font-mono font-black tracking-tight ${badgeCls}`}
                  >
                    {sign}
                    {Math.abs(delta).toFixed(2)}s
                  </span>
                );
              })()}
            </div>
            <div className="flex items-center gap-2.5 text-[11px] mobile-land:text-[9px] text-slate-400">
              <span>
                Melhor{' '}
                <strong className="font-mono text-emerald-400">
                  {formatTime(playerCar.bestLapTime)}
                </strong>
              </span>
              <span className="text-slate-600">·</span>
              <span>
                Asas{' '}
                <strong
                  className={
                    Math.min(playerCar.frontWingHealth, playerCar.rearWingHealth) < 55
                      ? 'text-red-400'
                      : 'text-slate-200'
                  }
                >
                  {Math.round(Math.min(playerCar.frontWingHealth, playerCar.rearWingHealth))}%
                </strong>
              </span>
              <span className="text-slate-600 hidden sm:inline mobile-land:hidden">·</span>
              <span className="hidden sm:inline mobile-land:hidden">
                Susp{' '}
                <strong
                  className={playerCar.suspensionHealth < 55 ? 'text-red-400' : 'text-slate-200'}
                >
                  {Math.round(playerCar.suspensionHealth)}%
                </strong>
              </span>
            </div>
            {(activeChallenge || activeStoryChapter) && (
              <div
                data-testid="hud-objective-text"
                className="text-[11px] mobile-land:text-[9px] mobile-land:leading-tight font-semibold text-amber-300 mt-0.5 text-center max-w-xs mobile-land:max-w-[230px]"
              >
                {activeStoryChapter
                  ? `${activeStoryChapter.year} · ${activeStoryChapter.objectiveText}`
                  : activeChallenge?.objectiveText}
              </div>
            )}
            </div>
          </div>

          {/* Right Quick Actions (44px min mobile hit target) */}
          <div className="flex items-center gap-2 mobile-land:gap-1.5 pointer-events-auto">
            {onToggleNarratorMute && (
              <button
                type="button"
                onClick={onToggleNarratorMute}
                data-testid="hud-narrator-mute-btn"
                aria-label={narratorMuted ? 'Ativar narração' : 'Desligar narração'}
                title={narratorMuted ? 'Ativar narração' : 'Desligar narração'}
                className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] mobile-land:min-h-[36px] mobile-land:min-w-[36px] px-2.5 py-2 mobile-land:py-1 bg-[#080c15]/92 hover:bg-slate-800 border border-white/15 rounded-xl text-slate-200 transition-colors flex items-center justify-center gap-1.5 shadow"
              >
                {narratorMuted ? (
                  <VolumeX className="w-4 h-4 text-rose-400" />
                ) : (
                  <Volume2 className="w-4 h-4 text-emerald-400" />
                )}
                <span className="text-xs font-bold hidden lg:inline mobile-land:hidden">
                  {narratorMuted ? 'Sem Voz' : 'Voz'}
                </span>
              </button>
            )}

            {onRequestEngineerRadio && (
              <button
                type="button"
                onClick={onRequestEngineerRadio}
                data-testid="hud-engineer-radio-btn"
                className={`min-h-[44px] sm:min-h-[38px] mobile-land:min-h-[36px] px-3 mobile-land:px-2.5 py-2 mobile-land:py-1 border rounded-xl transition-colors flex items-center gap-1.5 shadow ${
                  narratorCaption?.role === 'radio'
                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                    : 'bg-[#080c15]/92 hover:bg-slate-800 border-white/15 text-slate-200'
                }`}
                title="Rádio do Engenheiro de Corrida (T)"
              >
                <Radio className="w-4 h-4 text-cyan-400" />
                <span className="text-xs font-bold hidden sm:inline mobile-land:hidden">
                  Rádio (T)
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleCamera}
              className="min-h-[44px] sm:min-h-[38px] mobile-land:min-h-[36px] px-3 mobile-land:px-2.5 py-2 mobile-land:py-1 bg-[#080c15]/92 hover:bg-slate-800 border border-white/15 rounded-xl text-slate-200 transition-colors flex items-center gap-1.5 shadow"
              title="Alternar Câmera 3D (C)"
            >
              <Camera className="w-4 h-4 text-amber-400" />
              <span className="text-xs font-bold hidden sm:inline mobile-land:hidden">
                {camLabels[cameraMode]}
              </span>
            </button>

            <button
              type="button"
              onClick={onRespawn}
              className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] mobile-land:min-h-[36px] mobile-land:min-w-[36px] flex items-center justify-center bg-[#080c15]/92 hover:bg-slate-800 border border-white/15 rounded-xl text-slate-200 transition-colors shadow"
              title="Reposicionar na Pista (R)"
            >
              <RotateCcw className="w-4 h-4 text-amber-400" />
            </button>

            <button
              type="button"
              onClick={onPause}
              className="min-h-[44px] sm:min-h-[38px] mobile-land:min-h-[36px] px-3.5 mobile-land:px-2.5 py-2 mobile-land:py-1 bg-[#080c15]/92 hover:bg-slate-800 border border-white/15 rounded-xl text-slate-200 text-xs mobile-land:text-[11px] font-bold transition-colors shadow whitespace-nowrap"
            >
              Pausa (P)
            </button>
          </div>
        </div>

        {/* Live Broadcast Narrator / Team Radio Ticker */}
        {narratorCaption && (
          <div className="self-center max-w-2xl w-full flex justify-center">
            <div
              className={`px-4 py-1.5 mobile-land:px-3 mobile-land:py-1 rounded-xl border shadow-xl flex items-center gap-2 text-xs md:text-sm mobile-land:text-[11px] font-semibold ${
                narratorCaption.role === 'radio'
                  ? 'bg-[#080c15]/95 border-cyan-400/70 text-cyan-100'
                  : narratorCaption.emphasis === 'urgent'
                  ? 'bg-amber-950/95 border-amber-400 text-amber-100'
                  : 'bg-[#080c15]/95 border-amber-400/60 text-slate-100'
              }`}
            >
              <Radio
                className={`w-4 h-4 shrink-0 ${
                  narratorCaption.role === 'radio' ? 'text-cyan-400' : 'text-amber-400'
                }`}
              />
              <span className="text-xs mobile-land:text-[10px] font-bold text-amber-300 shrink-0">
                {narratorCaption.speaker}:
              </span>
              <span className="truncate md:whitespace-normal">{narratorCaption.text}</span>
            </div>
          </div>
        )}
      </div>

      {/* Left Timing Tower — Classificação ao Vivo */}
      {liveStandings.length > 0 && (
        <div
          data-testid="live-classification"
          className="hidden sm:flex mobile-land:!hidden flex-col gap-1 self-start bg-[#080c15]/92 border border-white/10 rounded-2xl p-2.5 shadow-2xl w-[244px] my-auto tabular-nums"
        >
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-amber-400 px-1 pb-1 border-b border-white/10">
            <span>Classificação</span>
            <span className="font-mono text-slate-400">
              V{Math.max(1, playerCar.currentLap)}/{totalLaps}
            </span>
          </div>
          <div className="flex flex-col gap-0.5 max-h-[34vh] overflow-y-auto pr-0.5">
            {liveStandings.slice(0, 10).map((car) => {
              const pos = car.finishPosition;
              const shortCode = getDriverShortCode(car.name, car.shortCode);
              const gapDisplay =
                pos === 1
                  ? 'LÍDER'
                  : car.gapText ||
                    (typeof car.gapSeconds === 'number'
                      ? `+${car.gapSeconds.toFixed(2)}s`
                      : '--');
              return (
                <div
                  key={car.id}
                  className={`flex items-center justify-between gap-1.5 px-1.5 py-1 rounded-lg text-[11px] ${
                    car.isPlayer
                      ? 'bg-emerald-500/20 border border-emerald-400/60 text-white font-bold'
                      : 'text-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="w-5 font-mono font-black text-amber-300 shrink-0">
                      {pos}
                    </span>
                    <span
                      className="w-1.5 h-3.5 rounded-sm shrink-0"
                      style={{ backgroundColor: car.color || '#38bdf8' }}
                    />
                    <span className="font-mono text-[10px] font-bold text-slate-400 w-7 shrink-0">
                      {shortCode}
                    </span>
                    <span dir="ltr" className="truncate text-[11px]">
                      {car.name.replace(' (Você)', '')}
                    </span>
                  </div>
                  <span
                    className={`font-mono text-[10px] shrink-0 ${
                      pos === 1 ? 'text-amber-300 font-bold' : 'text-slate-400'
                    }`}
                  >
                    {gapDisplay}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Upper Non-Blocking Event Banner */}
      {notification && (
        <div
          data-testid="race-notification"
          className="absolute top-[13%] mobile-land:top-[22%] left-1/2 -translate-x-1/2 z-30 pointer-events-none"
        >
          <div className="bg-[#080c15]/95 border border-amber-400/85 text-amber-300 font-display font-black text-xs md:text-base mobile-land:text-xs px-5 py-1.5 mobile-land:px-3.5 mobile-land:py-1 rounded-xl shadow-xl tracking-wide whitespace-nowrap">
            {notification}
          </div>
        </div>
      )}

      {/* Animated Pit Crew Service Overlay (2s Mechanic Feedback) */}
      <AnimatePresence>
        {(playerCar.pitPhase === 'jacking' ||
          playerCar.pitPhase === 'servicing' ||
          playerCar.pitPhase === 'exiting') && (
          <motion.div
            key="pit-service-overlay"
            initial={{ opacity: 0, y: -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.96 }}
            transition={{ duration: 0.18 }}
            data-testid="pit-service-overlay"
            className="absolute top-[20.5%] mobile-land:top-[26%] left-1/2 -translate-x-1/2 z-30 pointer-events-none"
          >
            <motion.div
              animate={
                playerCar.pitPhase === 'servicing'
                  ? {
                      boxShadow: [
                        '0 0 0px rgba(245,158,11,0.0)',
                        '0 0 22px rgba(245,158,11,0.35)',
                        '0 0 0px rgba(245,158,11,0.0)',
                      ],
                    }
                  : {}
              }
              transition={
                playerCar.pitPhase === 'servicing'
                  ? { duration: 0.55, repeat: Infinity, ease: 'easeInOut' }
                  : undefined
              }
              className={`bg-[#080c15]/94 border rounded-2xl px-4 py-2.5 mobile-land:px-3 mobile-land:py-2 flex items-center gap-3.5 shadow-2xl min-w-[270px] mobile-land:min-w-[230px] ${
                playerCar.pitPhase === 'exiting'
                  ? 'border-emerald-400/85'
                  : 'border-amber-400/80'
              }`}
            >
              <motion.div
                animate={
                  playerCar.pitPhase === 'servicing'
                    ? { rotate: [-20, 22, -16, 18, 0] }
                    : playerCar.pitPhase === 'jacking'
                    ? { y: [0, -3, 0] }
                    : { scale: [1, 1.12, 1] }
                }
                transition={{
                  duration: playerCar.pitPhase === 'servicing' ? 0.36 : 0.5,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }}
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                  playerCar.pitPhase === 'exiting'
                    ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-300'
                    : 'bg-amber-500/20 border-amber-400/60 text-amber-300'
                }`}
              >
                <Wrench className="w-4 h-4" />
              </motion.div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-3">
                  <span
                    className={`text-xs font-display font-black tracking-wide ${
                      playerCar.pitPhase === 'exiting' ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    {playerCar.pitPhase === 'jacking'
                      ? 'MACACO HIDRÁULICO'
                      : playerCar.pitPhase === 'servicing'
                      ? 'EQUIPE NO BOX'
                      : 'SAÍDA LIBERADA'}
                  </span>
                  <span className="font-mono font-black text-xs tabular-nums text-white">
                    {playerCar.pitPhase === 'servicing'
                      ? `${Math.max(0, playerCar.pitTimer).toFixed(1)}s`
                      : playerCar.pitPhase === 'exiting'
                      ? 'GO!'
                      : '...'}
                  </span>
                </div>

                {/* 4-Wheel Mechanic Station Indicators + Animated Sweep */}
                <div className="flex items-center gap-1.5 mt-1.5">
                  {(['DE', 'DD', 'TE', 'TD'] as const).map((wheel, idx) => {
                    const progress =
                      playerCar.pitPhase === 'exiting'
                        ? 1
                        : playerCar.pitPhase === 'servicing'
                        ? Math.min(1, Math.max(0, 1 - playerCar.pitTimer / 2.0))
                        : 0;
                    const done = playerCar.pitPhase === 'exiting' || progress >= (idx + 1) * 0.24;
                    return (
                      <motion.span
                        key={wheel}
                        animate={
                          playerCar.pitPhase === 'servicing' && !done
                            ? { opacity: [0.45, 1, 0.45], scale: [0.97, 1.04, 0.97] }
                            : { opacity: 1, scale: 1 }
                        }
                        transition={{
                          duration: 0.35,
                          delay: idx * 0.08,
                          repeat: playerCar.pitPhase === 'servicing' && !done ? Infinity : 0,
                        }}
                        className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-black border ${
                          done
                            ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-300'
                            : 'bg-amber-500/15 border-amber-400/50 text-amber-200'
                        }`}
                      >
                        {wheel}
                      </motion.span>
                    );
                  })}
                  {playerCar.pitPhase !== 'exiting' && (
                    <span className="ml-auto flex items-center gap-1 text-[9px] font-semibold text-slate-300">
                      <Lock className="w-2.5 h-2.5 text-amber-300" /> Direção
                    </span>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom Telemetry Row (centered cleanly between virtual pedals/arrows on mobile landscape) */}
      <div className="flex justify-between mobile-land:justify-center items-end w-full gap-2 mobile-land:gap-2 mobile-land:px-[140px]">
        <div className="flex items-end gap-2.5">
          <div className="bg-[#080c15]/92 border border-white/10 p-2 mobile-land:p-1 rounded-2xl mobile-land:rounded-xl shadow-2xl flex flex-col items-center">
            <canvas
              ref={minimapCanvasRef}
              width={136}
              height={136}
              className="w-24 h-24 sm:w-28 sm:h-28 md:w-32 md:h-32 mobile-land:!w-14 mobile-land:!h-14 rounded-xl mobile-land:rounded-lg"
            />
            <span className="text-[10px] mobile-land:hidden font-semibold text-slate-400 mt-0.5">
              Traçado <span className="text-slate-600">·</span>{' '}
              <span className="text-sky-400">Box</span>
            </span>
          </div>

          <div className="hidden md:block mobile-land:!hidden">
            <PitStopPanel
              playerCar={playerCar}
              onSelectCompound={onSelectPitCompound}
              onRequestPitStop={onRequestPitStop}
            />
          </div>
        </div>

        {/* Mobile Quick Pit */}
        <div className="flex items-end gap-2 mobile-land:gap-1.5">
          <button
            type="button"
            onClick={onRequestPitStop}
            className={`md:hidden mobile-land:!flex min-h-[44px] mobile-land:min-h-[38px] pointer-events-auto px-3.5 py-2.5 mobile-land:px-2.5 mobile-land:py-1.5 rounded-xl border text-xs mobile-land:text-[10px] font-bold flex items-center gap-1.5 whitespace-nowrap ${
              playerCar.pitPhase === 'requested'
                ? 'bg-amber-400 text-slate-950 border-amber-300'
                : 'bg-[#080c15]/92 text-slate-200 border-white/15'
            }`}
          >
            <Wrench className="w-3.5 h-3.5" /> Box
          </button>
        </div>

        {/* Right: 4-Wheel Tire Temp/Wear + GT7 Tachometer */}
        <div className="flex items-end gap-2.5">
          <div className="bg-[#080c15]/92 border border-white/10 p-2.5 rounded-2xl shadow-2xl hidden sm:flex mobile-land:!hidden flex-col gap-1.5 min-w-[152px]">
            <div className="flex justify-between items-center text-[10px] font-bold text-slate-400">
              <span>Pneus</span>
              <span className="flex items-center gap-1.5 text-white">
                <span
                  className="w-2.5 h-2.5 rounded-full inline-block border border-white/25"
                  style={{
                    backgroundColor:
                      (TYRE_COMPOUNDS[playerCar.tireCompound] || TYRE_COMPOUNDS.medium).color,
                  }}
                />
                {(TYRE_COMPOUNDS[playerCar.tireCompound] || TYRE_COMPOUNDS.medium).label}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-[10px] font-mono tabular-nums">
              {(
                [
                  ['DE', playerCar.wheels?.flTemp, playerCar.wheels?.flWear],
                  ['DD', playerCar.wheels?.frTemp, playerCar.wheels?.frWear],
                  ['TE', playerCar.wheels?.rlTemp, playerCar.wheels?.rlWear],
                  ['TD', playerCar.wheels?.rrTemp, playerCar.wheels?.rrWear],
                ] as const
              ).map(([label, rawTemp, rawWear]) => {
                const temp = Math.round(rawTemp ?? playerCar.tireTemp ?? 75);
                const wear = Math.round(rawWear ?? playerCar.tireWear ?? 100);
                return (
                  <div
                    key={label}
                    className="bg-slate-900 border border-white/10 rounded-lg px-1.5 py-1 flex flex-col gap-0.5"
                  >
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400 font-bold">{label}</span>
                      <span className={`font-bold ${getTempColor(temp)}`}>{temp}°C</span>
                    </div>
                    <div className="w-full h-1 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${getWearColor(wear)}`}
                        style={{ width: `${wear}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            {playerCar.steeringSlipInfo && (
              <div className="pt-1 border-t border-white/10 flex flex-col gap-0.5 text-[10px] font-bold tabular-nums">
                <div className="flex items-center justify-between">
                  {playerCar.wheelLockup > 0.25 ? (
                    <span className="text-red-400">Travamento</span>
                  ) : playerCar.absActive ? (
                    <span className="text-amber-300">ABS Ativo</span>
                  ) : playerCar.onWaterPuddle ? (
                    <span className="text-sky-400">Aquaplanagem</span>
                  ) : playerCar.slipstreamActive ? (
                    <span className="text-cyan-300">Vácuo Ativo</span>
                  ) : playerCar.brakingAssistActive ? (
                    <span className="text-cyan-400">Freio Assist.</span>
                  ) : playerCar.steeringSlipInfo.oversteer > 0.25 ? (
                    <span className="text-red-400">Sobresterço</span>
                  ) : playerCar.steeringSlipInfo.understeer > 0.25 ? (
                    <span className="text-amber-300">Subesterço</span>
                  ) : (
                    <span className="text-emerald-400">Aderência OK</span>
                  )}
                  <span className="text-slate-400 font-mono">
                    {Math.round(playerCar.steeringSlipInfo.speedSteerRatio * 100)}%
                  </span>
                </div>
                {typeof playerCar.brakeTemp === 'number' && (
                  <div className="flex items-center justify-between text-[9px] font-mono">
                    <span className="text-slate-400">Freios</span>
                    <span
                      className={
                        playerCar.brakeTemp > 840
                          ? 'text-red-400'
                          : playerCar.brakeTemp >= 240
                          ? 'text-amber-300'
                          : 'text-sky-300'
                      }
                    >
                      {Math.round(playerCar.brakeTemp)}°C
                      {(playerCar.brakeFade ?? 0) > 0.15 ? ' (FADIGA)' : ''}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="bg-[#080c15]/92 border border-white/10 p-3 mobile-land:p-1.5 rounded-2xl mobile-land:rounded-xl shadow-2xl flex flex-col items-center min-w-[178px] md:min-w-[210px] mobile-land:min-w-[132px]">
            <div className="flex items-center justify-center gap-1.5 mobile-land:gap-1 mb-1 mobile-land:mb-0.5">
              {[0.45, 0.58, 0.7, 0.82, 0.92].map((thresh, i) => {
                const active = rpmNorm >= thresh;
                const ledColor =
                  i < 2 ? 'bg-emerald-400' : i < 4 ? 'bg-amber-400' : 'bg-red-500';
                return (
                  <span
                    key={i}
                    className={`w-3.5 h-1.5 mobile-land:w-2.5 mobile-land:h-1 rounded-sm ${
                      active ? ledColor : 'bg-slate-800'
                    }`}
                  />
                );
              })}
            </div>

            <div className="relative w-36 h-20 mobile-land:w-24 mobile-land:h-12 flex items-end justify-center">
              <svg viewBox="0 0 180 100" className="w-full h-full overflow-visible">
                <path
                  d="M 20 90 A 70 70 0 0 1 160 90"
                  fill="none"
                  stroke="#1e293b"
                  strokeWidth="12"
                  strokeLinecap="round"
                />
                <path
                  d="M 20 90 A 70 70 0 0 1 160 90"
                  fill="none"
                  stroke={rpmNorm > 0.85 ? '#ef4444' : '#f59e0b'}
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={`${rpmDash} ${arcLen}`}
                />
              </svg>

              <div className="absolute bottom-0 flex flex-col items-center tabular-nums">
                <div className="flex items-baseline gap-1">
                  <span className="font-display text-3xl md:text-4xl mobile-land:text-xl font-black text-white tracking-tight">
                    {displaySpeed}
                  </span>
                  <span className="text-[10px] mobile-land:text-[8px] font-bold text-amber-400">KM/H</span>
                </div>
                <div className="flex items-center gap-2 mobile-land:gap-1 text-[10px] mobile-land:text-[8px] font-mono text-slate-400">
                  <span className="px-1.5 py-0.2 mobile-land:px-1 bg-amber-400 text-slate-950 font-black rounded">
                    M{playerCar.gear || 1}
                  </span>
                  <span>{(rpm / 1000).toFixed(1)}k RPM</span>
                </div>
              </div>
            </div>

            <div className="w-full mt-2 mobile-land:mt-1 flex items-center justify-between text-[10px] mobile-land:text-[8px] font-mono text-slate-400 pt-1 border-t border-white/10 tabular-nums">
              <span>Volta {Math.max(1, playerCar.currentLap)}/{totalLaps}</span>
              <span className={playerCar.slipstreamActive ? 'text-cyan-300 font-bold' : 'text-slate-300'}>
                {playerCar.slipstreamActive ? 'VÁCUO' : playerCar.gapText || 'F1 SIM'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

