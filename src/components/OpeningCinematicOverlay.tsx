import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, VolumeX, SkipForward } from 'lucide-react';
import { GameLogo } from './GameLogo';
import {
  computeOpeningMirrorRect,
  OpeningFrameState,
} from '../game/openingCinematic';
import { soundManager } from '../audio/soundManager';

interface OpeningCinematicOverlayProps {
  frameState: OpeningFrameState;
  isMobile: boolean;
  isMuted?: boolean;
  onToggleMute?: () => void;
  onSkip: () => void;
}

const RAIN_AUDIO_CANDIDATES = [
  '/audio/opening_rain.mp3',
  '/audio/rain.mp3',
  '/audio/chuva.mp3',
  '/audio/opening_rain.ogg',
  '/audio/opening_rain.wav',
];

const ENGINE_AUDIO_CANDIDATES = [
  '/audio/opening_engine.mp3',
  '/audio/engine.mp3',
  '/audio/motor.mp3',
  '/audio/opening_engine.ogg',
  '/audio/opening_engine.wav',
];

async function findExistingAudioFromList(
  manifestFiles: string[] | null,
  candidates: string[]
): Promise<string | null> {
  if (manifestFiles !== null) {
    for (const url of candidates) {
      if (manifestFiles.includes(url)) return url;
    }
    return null;
  }
  for (const url of candidates) {
    try {
      const res = await fetch(url, { method: 'HEAD' });
      if (!res.ok) continue;
      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (contentType.includes('text/html')) continue;
      return url;
    } catch {
      // Ignore missing files silently
    }
  }
  return null;
}

const VISOR_DROPLETS = [
  { x: 14, y: 24, len: 26, op: 0.48 },
  { x: 22, y: 64, len: 34, op: 0.42 },
  { x: 31, y: 19, len: 20, op: 0.38 },
  { x: 43, y: 74, len: 28, op: 0.45 },
  { x: 58, y: 22, len: 24, op: 0.40 },
  { x: 69, y: 68, len: 32, op: 0.46 },
  { x: 78, y: 28, len: 22, op: 0.44 },
  { x: 86, y: 58, len: 30, op: 0.48 },
  { x: 9, y: 48, len: 36, op: 0.52 },
  { x: 91, y: 42, len: 36, op: 0.50 },
];

export const OpeningCinematicOverlay: React.FC<OpeningCinematicOverlayProps> = ({
  frameState,
  isMobile,
  isMuted,
  onToggleMute,
  onSkip,
}) => {
  const [localMuted, setLocalMuted] = useState(false);
  const muted = isMuted ?? localMuted;
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 720,
  }));

  const rainAudioRef = useRef<HTMLAudioElement | null>(null);
  const engineAudioRef = useRef<HTMLAudioElement | null>(null);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  // Track viewport size for pixel-matched mirror housing on desktop
  useEffect(() => {
    const syncSize = () => {
      setViewport({
        w: window.innerWidth,
        h: window.innerHeight,
      });
    };
    window.addEventListener('resize', syncSize);
    return () => window.removeEventListener('resize', syncSize);
  }, []);

  // Spacebar skips cinematic
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        onSkip();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onSkip]);

  // Load optional real rain/engine audio files from public/audio/ if present
  useEffect(() => {
    let active = true;
    (async () => {
      let manifestFiles: string[] | null = null;
      try {
        const res = await fetch('/api/audio/story-manifest', { method: 'GET' });
        if (res.ok) {
          const data = (await res.json()) as { files?: unknown };
          if (Array.isArray(data?.files)) {
            manifestFiles = data.files.filter((f): f is string => typeof f === 'string');
          }
        }
      } catch {
        manifestFiles = null;
      }

      const [rainSrc, engineSrc] = await Promise.all([
        findExistingAudioFromList(manifestFiles, RAIN_AUDIO_CANDIDATES),
        findExistingAudioFromList(manifestFiles, ENGINE_AUDIO_CANDIDATES),
      ]);
      if (!active) return;

      if (rainSrc) {
        const audio = new Audio(rainSrc);
        audio.loop = true;
        audio.volume = 0.5;
        audio.muted = mutedRef.current;
        rainAudioRef.current = audio;
        audio.play().catch(() => {});
      }
      if (engineSrc) {
        const audio = new Audio(engineSrc);
        audio.loop = true;
        audio.volume = 0.42;
        audio.muted = mutedRef.current;
        engineAudioRef.current = audio;
        audio.play().catch(() => {});
      }
    })();

    return () => {
      active = false;
      if (rainAudioRef.current) {
        rainAudioRef.current.pause();
        rainAudioRef.current.src = '';
        rainAudioRef.current = null;
      }
      if (engineAudioRef.current) {
        engineAudioRef.current.pause();
        engineAudioRef.current.src = '';
        engineAudioRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (rainAudioRef.current) {
      rainAudioRef.current.muted = muted;
    }
    if (engineAudioRef.current) {
      engineAudioRef.current.muted = muted;
    }
  }, [muted]);

  const mirrorRect = useMemo(
    () => computeOpeningMirrorRect(viewport.w, viewport.h),
    [viewport.w, viewport.h]
  );

  // Smooth ping-pong wiper rotation across top visor (-52 deg .. +52 deg)
  const wiperSwing = Math.sin(frameState.wiperPhase * Math.PI * 2);
  const wiperAngleDeg = wiperSwing * 50;

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="Abertura cinematográfica — toque ou pressione Espaço para pular"
      onClick={onSkip}
      className="fixed inset-0 z-[52] select-none overflow-hidden cursor-pointer"
    >
      {/* First-person helmet visor rim, rain streaks, and wiper */}
      {frameState.isFirstPerson && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            boxShadow: isMobile
              ? 'inset 0 0 70px 26px rgba(4, 7, 13, 0.88)'
              : 'inset 0 0 110px 44px rgba(4, 7, 13, 0.92)',
          }}
        >
          {/* Helmet upper brow & tear-off visor strip */}
          <div className="absolute top-7 sm:top-10 inset-x-0 h-14 bg-gradient-to-b from-[#04060b] via-[#0a0f18]/80 to-transparent" />
          {/* Helmet lower chin bar silhouette */}
          <div className="absolute bottom-7 sm:bottom-10 inset-x-0 h-10 bg-gradient-to-t from-[#04060b] via-[#090d16]/75 to-transparent" />

          {/* Visor raindrops */}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full opacity-80"
          >
            <defs>
              <linearGradient id="visorDropGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="rgba(224,242,254,0.05)" />
                <stop offset="65%" stopColor="rgba(224,242,254,0.55)" />
                <stop offset="100%" stopColor="rgba(255,255,255,0.85)" />
              </linearGradient>
            </defs>
            {VISOR_DROPLETS.map((d, idx) => {
              const speedScale = Math.max(0.7, frameState.cameraSpeedKmh / 225);
              const driftY = ((frameState.elapsedSec * 16 * speedScale + idx * 11) % 26) - 8;
              const driftX = (idx % 2 === 0 ? -1 : 1) * Math.sin(frameState.elapsedSec * 2.2 + idx) * (1.1 + frameState.buffetIntensity * 1.4);
              // Clear droplets briefly as wiper blade sweeps over their horizontal angle
              const dropAngleDeg = (d.x - 50) * 1.05;
              const wiperDist = Math.abs(wiperAngleDeg - dropAngleDeg);
              const wipedFade = wiperDist < 9 ? 0.15 + (wiperDist / 9) * 0.85 : 1;
              const streakLen = d.len * (0.24 + 0.08 * speedScale);
              return (
                <g key={idx} opacity={d.op * wipedFade}>
                  <line
                    x1={d.x}
                    y1={d.y + driftY * 0.3}
                    x2={d.x + driftX}
                    y2={d.y + driftY * 0.3 + streakLen}
                    stroke="url(#visorDropGrad)"
                    strokeWidth="0.34"
                    strokeLinecap="round"
                  />
                  <circle
                    cx={d.x + driftX}
                    cy={d.y + driftY * 0.3 + streakLen}
                    r="0.36"
                    fill="rgba(226,242,255,0.78)"
                  />
                </g>
              );
            })}
          </svg>

          {/* Subtle aerodynamic spray mist along visor edges during slipstream/overtake */}
          {frameState.buffetIntensity > 0.08 && (
            <div
              className="absolute inset-0"
              style={{
                opacity: Math.min(0.42, frameState.buffetIntensity * 0.45),
                background:
                  'radial-gradient(circle at 50% 50%, transparent 45%, rgba(203,225,245,0.34) 100%)',
              }}
            />
          )}

          {/* Animated wiper blade sweeping across the visor */}
          <div
            className="absolute left-1/2 bottom-[10%] w-1.5 origin-bottom"
            style={{
              height: isMobile ? '46%' : '54%',
              transform: `translateX(-50%) rotate(${wiperAngleDeg}deg)`,
            }}
          >
            <div className="w-full h-full rounded-full bg-gradient-to-t from-slate-900/95 via-slate-800/80 to-slate-400/50 shadow-[0_0_8px_rgba(0,0,0,0.8)]" />
          </div>
        </div>
      )}

      {/* Desktop rearview mirror housing framing the live rear camera viewport (15..22s) */}
      {frameState.showRearview && !isMobile && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed rounded-lg border-2 border-slate-700/90 shadow-[0_12px_32px_rgba(0,0,0,0.85)] overflow-hidden"
          style={{
            left: `${mirrorRect.left}px`,
            top: `${mirrorRect.top}px`,
            width: `${mirrorRect.width}px`,
            height: `${mirrorRect.height}px`,
          }}
        >
          <div className="absolute inset-0 bg-gradient-to-br from-white/10 via-transparent to-black/25" />
          <div className="absolute top-1 left-2 text-[9px] font-mono uppercase tracking-[0.22em] text-slate-300/75 drop-shadow">
            Retrovisor
          </div>
        </div>
      )}

      {/* Top cinema letterbox bar */}
      <div className="pointer-events-none absolute top-0 inset-x-0 h-9 sm:h-11 bg-black z-20" />
      {/* Bottom cinema letterbox bar */}
      <div className="pointer-events-none absolute bottom-0 inset-x-0 h-9 sm:h-11 bg-black z-20" />

      {/* Fade to black + Logo reveal (22..28s) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-black z-10 transition-opacity duration-300"
        style={{ opacity: frameState.fadeAlpha }}
      />
      {frameState.showLogo && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center p-6 animate-fade-in">
          <GameLogo size="large" animated />
        </div>
      )}

      {/* Controls: Mute & Skip (always visible) */}
      <div className="absolute top-2 sm:top-2.5 right-3 sm:right-5 z-30 flex items-center gap-2">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            soundManager.userGesture();
            soundManager.syncOpeningElapsed(frameState.elapsedSec);
            if (onToggleMute) {
              onToggleMute();
            } else {
              setLocalMuted((m) => !m);
            }
          }}
          aria-label={muted ? 'Ativar som da abertura' : 'Silenciar abertura'}
          title={muted ? 'Ativar som' : 'Mudo'}
          className="min-h-[34px] px-2.5 py-1 rounded-md bg-[#0a0d16]/85 hover:bg-[#161c2c] border border-white/15 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors"
        >
          {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-white" />}
          <span className="hidden sm:inline">{muted ? 'Mudo' : 'Som'}</span>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSkip();
          }}
          className="min-h-[34px] px-3.5 py-1 rounded-md bg-red-600/90 hover:bg-red-500 border border-red-400/50 text-white text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 shadow-lg transition-colors"
        >
          <span>Pular</span>
          <SkipForward className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
