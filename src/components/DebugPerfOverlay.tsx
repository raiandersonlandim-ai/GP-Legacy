import React from 'react';

export interface PerfDiagSnapshot {
  fps: number;
  budgetFps: number;
  drawCalls: number;
  triangles: number;
  textures: number;
  geometries: number;
  programs: number;
  lights: number;
  shadowCasters: number;
  heapUsedMb: number | null;
  heapLimitMb: number | null;
  drawingWidth: number;
  drawingHeight: number;
  appliedDpr: number;
  dynScale: number;
  cpuTickMs: number;
  physicsMs: number;
  aiMs: number;
  collisionsMs: number;
  terrainMs: number;
  particlesMs: number;
  atmosphereMs: number;
  sceneUpdateMs: number;
  hudSyncMs: number;
  hudReactMs: number;
  renderMs: number;
  lastTrackId: string;
  lastTrackLoadMs: number;
  lastBuildTrackMs: number;
  lastPhysicsInitMs: number;
  lastShaderCompileMs: number;
  gameState: string;
  qualityLabel: string;
  activeFlags: string[];
}

interface DebugPerfOverlayProps {
  visible: boolean;
  snapshot: PerfDiagSnapshot | null;
  onClose?: () => void;
}

export const DebugPerfOverlay: React.FC<DebugPerfOverlayProps> = ({
  visible,
  snapshot,
  onClose,
}) => {
  if (!visible || !snapshot) return null;

  const fmtMs = (n: number) => `${n.toFixed(2)}ms`;

  return (
    <div
      data-testid="debug-perf-panel"
      className="fixed top-2 left-2 z-[95] pointer-events-auto select-none rounded-lg border border-cyan-400/40 bg-slate-950/92 px-3 py-2 font-mono text-[11px] leading-tight text-slate-100 shadow-2xl min-w-[290px]"
    >
      <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-1 mb-1.5">
        <span className="font-bold text-cyan-300 tracking-wider uppercase">
          DEBUG · {snapshot.gameState}
        </span>
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-slate-400">{snapshot.qualityLabel}</span>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-300"
              title="Fechar painel (F9)"
            >
              ×
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 tabular-nums">
        <div>
          FPS:{' '}
          <span
            className={
              snapshot.fps >= 50
                ? 'text-emerald-400 font-bold'
                : snapshot.fps >= 28
                ? 'text-amber-300 font-bold'
                : 'text-rose-400 font-bold'
            }
          >
            {snapshot.fps}
          </span>
        </div>
        <div>
          Budget CPU:{' '}
          <span className="text-sky-300 font-bold">{snapshot.budgetFps} FPS</span>
        </div>
        <div>
          Draw calls: <span className="text-amber-300 font-bold">{snapshot.drawCalls}</span>
        </div>
        <div>
          Triângulos:{' '}
          <span className="text-amber-300 font-bold">
            {(snapshot.triangles / 1000).toFixed(1)}k
          </span>
        </div>
        <div>
          Texturas: <span className="text-white">{snapshot.textures}</span>
        </div>
        <div>
          Geometrias: <span className="text-white">{snapshot.geometries}</span>
        </div>
        <div>
          Luzes: <span className="text-white">{snapshot.lights}</span> (sh:{' '}
          {snapshot.shadowCasters})
        </div>
        <div>
          Pixel ratio:{' '}
          <span className="text-white">
            {snapshot.appliedDpr.toFixed(2)} (dyn {snapshot.dynScale.toFixed(2)})
          </span>
        </div>
        <div>
          Res:{' '}
          <span className="text-slate-200">
            {snapshot.drawingWidth}×{snapshot.drawingHeight}
          </span>
        </div>
        <div>
          Programs: <span className="text-white">{snapshot.programs}</span>
        </div>
        <div className="col-span-2">
          Memória JS:{' '}
          <span className="text-emerald-300">
            {snapshot.heapUsedMb !== null
              ? `${snapshot.heapUsedMb.toFixed(1)} MB${
                  snapshot.heapLimitMb !== null ? ` / ${snapshot.heapLimitMb.toFixed(0)} MB` : ''
                }`
              : 'N/D'}
          </span>
        </div>
      </div>

      <div className="mt-1.5 border-t border-white/10 pt-1 text-[10px] text-slate-300 tabular-nums grid grid-cols-2 gap-x-3 gap-y-0.5">
        <div className="flex justify-between">
          <span>Física:</span>
          <span className="text-white">{fmtMs(snapshot.physicsMs)}</span>
        </div>
        <div className="flex justify-between">
          <span>IA:</span>
          <span className="text-white">{fmtMs(snapshot.aiMs)}</span>
        </div>
        <div className="flex justify-between">
          <span>Colisões:</span>
          <span className="text-white">{fmtMs(snapshot.collisionsMs)}</span>
        </div>
        <div className="flex justify-between">
          <span>Terreno:</span>
          <span className="text-white">{fmtMs(snapshot.terrainMs)}</span>
        </div>
        <div className="flex justify-between">
          <span>Partículas:</span>
          <span className="text-white">{fmtMs(snapshot.particlesMs)}</span>
        </div>
        <div className="flex justify-between">
          <span>HUD/React:</span>
          <span className="text-white">{fmtMs(snapshot.hudReactMs)}</span>
        </div>
        <div className="flex justify-between">
          <span>Atualiz. cena:</span>
          <span className="text-white">{fmtMs(snapshot.sceneUpdateMs)}</span>
        </div>
        <div className="flex justify-between">
          <span>Render:</span>
          <span className="text-cyan-200 font-bold">{fmtMs(snapshot.renderMs)}</span>
        </div>
        <div className="col-span-2 flex justify-between border-t border-white/5 pt-0.5 text-slate-400">
          <span>Total CPU Tick:</span>
          <span className="text-cyan-200">{fmtMs(snapshot.cpuTickMs)}</span>
        </div>
        {snapshot.lastTrackId && (
          <div className="col-span-2 flex justify-between text-slate-400">
            <span>Load ({snapshot.lastTrackId}):</span>
            <span>
              {snapshot.lastTrackLoadMs.toFixed(0)}ms (track {snapshot.lastBuildTrackMs.toFixed(0)}
              ms)
            </span>
          </div>
        )}
      </div>

      {snapshot.activeFlags.length > 0 && (
        <div className="mt-1.5 border-t border-white/10 pt-1 flex flex-wrap gap-1">
          {snapshot.activeFlags.map((flag) => (
            <span
              key={flag}
              className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[9px] font-bold"
            >
              {flag}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
