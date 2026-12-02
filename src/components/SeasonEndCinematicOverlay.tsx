import React, { useEffect, useRef, useState } from 'react';
import { SkipForward, Trophy, Volume2, VolumeX } from 'lucide-react';
import { SeasonEndCinematicProgress } from '../game/raceCeremony';

interface SeasonEndCinematicOverlayProps {
  progress: SeasonEndCinematicProgress | null;
  driverName: string;
  teamName: string;
  tierLabel: string;
  playerRank: number;
  playerPoints: number;
  playerWins: number;
  playerPodiums: number;
  seasonYear: number;
  isMobile: boolean;
  isMuted?: boolean;
  onToggleMute?: () => void;
  onSkip: () => void;
}

const CROWD_AUDIO_CANDIDATES = [
  '/audio/season_crowd.mp3',
  '/audio/crowd.mp3',
  '/audio/torcida.mp3',
  '/audio/season_crowd.ogg',
  '/audio/season_crowd.wav',
];

const MUSIC_AUDIO_CANDIDATES = [
  '/audio/season_music.mp3',
  '/audio/champion.mp3',
  '/audio/campeao.mp3',
  '/audio/season_music.ogg',
  '/audio/season_music.wav',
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

function getActLabel(progress: SeasonEndCinematicProgress | null): string {
  if (!progress) return '';
  if (progress.variant === 'champion') {
    switch (progress.act) {
      case 'aerial':
        return 'Fim de Temporada · Entardecer';
      case 'parc_ferme':
        return 'Parque Fermé';
      case 'driver_walk':
        return 'Rumo ao Pódio';
      case 'trophy_lift':
        return 'Entrega do Troféu';
      case 'team_finale':
        return '';
      default:
        return '';
    }
  }
  if (progress.variant === 'podium_runnerup') {
    return progress.showTitleCard ? '' : 'Pódio do Campeonato';
  }
  return 'Garagem · Resumo da Temporada';
}

export const SeasonEndCinematicOverlay: React.FC<SeasonEndCinematicOverlayProps> = ({
  progress,
  driverName,
  teamName,
  tierLabel,
  playerRank,
  playerPoints,
  playerWins,
  playerPodiums,
  seasonYear,
  isMobile,
  isMuted,
  onToggleMute,
  onSkip,
}) => {
  const [localMuted, setLocalMuted] = useState(false);
  const muted = isMuted ?? localMuted;

  const crowdAudioRef = useRef<HTMLAudioElement | null>(null);
  const musicAudioRef = useRef<HTMLAudioElement | null>(null);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  // Spacebar skips immediately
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

  // Play optional real audio files ONLY if present in public/audio/ (never synthetic audio/TTS)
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

      const [crowdSrc, musicSrc] = await Promise.all([
        findExistingAudioFromList(manifestFiles, CROWD_AUDIO_CANDIDATES),
        findExistingAudioFromList(manifestFiles, MUSIC_AUDIO_CANDIDATES),
      ]);
      if (!active) return;

      if (crowdSrc) {
        const audio = new Audio(crowdSrc);
        audio.loop = true;
        audio.volume = 0.45;
        audio.muted = mutedRef.current;
        crowdAudioRef.current = audio;
        audio.play().catch(() => {});
      }
      if (musicSrc) {
        const audio = new Audio(musicSrc);
        audio.loop = true;
        audio.volume = 0.48;
        audio.muted = mutedRef.current;
        musicAudioRef.current = audio;
        audio.play().catch(() => {});
      }
    })();

    return () => {
      active = false;
      if (crowdAudioRef.current) {
        crowdAudioRef.current.pause();
        crowdAudioRef.current.src = '';
        crowdAudioRef.current = null;
      }
      if (musicAudioRef.current) {
        musicAudioRef.current.pause();
        musicAudioRef.current.src = '';
        musicAudioRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (crowdAudioRef.current) {
      crowdAudioRef.current.muted = muted;
    }
    if (musicAudioRef.current) {
      musicAudioRef.current.muted = muted;
    }
  }, [muted]);

  const variant = progress?.variant ?? (playerRank === 1 ? 'champion' : playerRank <= 3 ? 'podium_runnerup' : 'garage_summary');
  const fadeAlpha = progress?.fadeAlpha ?? 0;
  const showTitleCard = Boolean(progress?.showTitleCard);
  const actLabel = getActLabel(progress);

  const isChampion = variant === 'champion';
  const isRunnerUp = variant === 'podium_runnerup';
  const isGarage = variant === 'garage_summary';

  const medalTone =
    playerRank === 1
      ? 'text-amber-300 border-amber-400/50 bg-amber-500/15'
      : playerRank === 2
      ? 'text-slate-200 border-slate-300/45 bg-slate-400/15'
      : 'text-orange-300 border-orange-400/45 bg-orange-500/15';

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="Cinemática de fim de temporada — toque ou pressione Espaço para pular"
      onClick={onSkip}
      className="fixed inset-0 z-[52] select-none overflow-hidden cursor-pointer"
    >
      {/* Top & Bottom Cinema Letterbox Bars */}
      <div className="pointer-events-none absolute top-0 inset-x-0 h-8 sm:h-10 bg-black/95 z-20" />
      <div className="pointer-events-none absolute bottom-0 inset-x-0 h-8 sm:h-10 bg-black/95 z-20" />

      {/* Top-Left Subtle Tier Caption */}
      <div className="pointer-events-none absolute top-11 sm:top-13 left-3 sm:left-6 z-20 flex flex-col gap-0.5">
        <span className="text-[10px] sm:text-xs font-mono uppercase tracking-[0.22em] text-white/75 drop-shadow">
          {tierLabel} · {seasonYear}
        </span>
      </div>

      {/* Always-Visible Controls: Mute + Pular (Espaço ou toque) */}
      <div className="absolute top-1.5 sm:top-2 right-3 sm:right-5 z-30 flex items-center gap-2">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (onToggleMute) {
              onToggleMute();
            } else {
              setLocalMuted((m) => !m);
            }
          }}
          aria-label={muted ? 'Ativar som da cinemática' : 'Silenciar cinemática'}
          title={muted ? 'Ativar som' : 'Mudo'}
          className="min-h-[34px] px-2.5 py-1 rounded-md bg-[#0a0d16]/85 hover:bg-[#161c2c] border border-white/20 text-slate-100 text-xs font-semibold flex items-center gap-1.5 transition-colors"
        >
          {muted ? (
            <VolumeX className="w-4 h-4 text-rose-400" />
          ) : (
            <Volume2 className="w-4 h-4 text-white" />
          )}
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

      {/* Bottom-Left Short Portuguese Scene Caption */}
      {actLabel && !showTitleCard && (
        <div className="pointer-events-none absolute bottom-12 sm:bottom-14 left-3 sm:left-6 z-20">
          <div className="bg-black/50 backdrop-blur-sm border border-white/15 rounded-lg px-3 py-1.5 shadow-lg">
            <p className="text-xs sm:text-sm font-semibold tracking-wide text-slate-100">
              {actLabel}
            </p>
          </div>
        </div>
      )}

      {/* Champion Finale Title Card (Act 5: 23s–29s) */}
      {isChampion && showTitleCard && (
        <div className="pointer-events-none absolute inset-x-0 bottom-14 sm:bottom-16 z-20 flex justify-center px-4">
          <div className="max-w-xl w-full bg-black/60 backdrop-blur-md border border-amber-400/40 rounded-2xl px-6 py-4 sm:px-8 sm:py-5 text-center shadow-[0_20px_60px_rgba(0,0,0,0.85)]">
            <div className="inline-flex items-center gap-2 text-amber-300 text-xs font-mono uppercase tracking-[0.26em] mb-1">
              <Trophy className="w-4 h-4" />
              <span>{tierLabel}</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-black italic uppercase tracking-tight text-white drop-shadow-[0_4px_18px_rgba(250,204,21,0.45)]">
              CAMPEÃO {seasonYear}
            </h1>
            <p className="mt-1.5 text-base sm:text-xl font-bold text-amber-200 tracking-wide">
              {driverName}
            </p>
            <p className="text-xs sm:text-sm font-semibold uppercase tracking-[0.18em] text-slate-300">
              {teamName}
            </p>
            <div className="mt-3 pt-2.5 border-t border-white/15 flex items-center justify-center gap-5 text-xs font-mono text-slate-200 tabular-nums">
              <span>{playerPoints} PTS</span>
              <span>{playerWins} VITÓRIAS</span>
              <span>{playerPodiums} PÓDIOS</span>
            </div>
          </div>
        </div>
      )}

      {/* Vice / 3º Runner-Up Title Card */}
      {isRunnerUp && showTitleCard && (
        <div className="pointer-events-none absolute inset-x-0 bottom-14 sm:bottom-16 z-20 flex justify-center px-4">
          <div className="max-w-lg w-full bg-black/60 backdrop-blur-md border border-white/20 rounded-2xl px-5 py-4 text-center shadow-2xl">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border text-[11px] font-mono uppercase tracking-widest mb-1.5 ${medalTone}`}
            >
              {playerRank === 2 ? 'Troféu de Prata' : 'Troféu de Bronze'}
            </span>
            <h2 className="text-2xl sm:text-3xl font-black italic uppercase tracking-tight text-white">
              {playerRank === 2 ? `VICE-CAMPEÃO ${seasonYear}` : `3º NO CAMPEONATO ${seasonYear}`}
            </h2>
            <p className="mt-1 text-sm sm:text-base font-bold text-slate-100">{driverName}</p>
            <p className="text-xs uppercase tracking-[0.18em] text-slate-300">{teamName}</p>
            <div className="mt-2.5 pt-2 border-t border-white/15 flex items-center justify-center gap-5 text-xs font-mono text-slate-200 tabular-nums">
              <span>{playerPoints} PTS</span>
              <span>{playerWins} VITÓRIAS</span>
              <span>{playerPodiums} PÓDIOS</span>
            </div>
          </div>
        </div>
      )}

      {/* 4º+ Garage Summary Overlay */}
      {isGarage && showTitleCard && (
        <div
          className={`pointer-events-none absolute z-20 ${
            isMobile
              ? 'bottom-11 inset-x-3'
              : 'bottom-14 right-6 max-w-md w-full'
          }`}
        >
          <div className="bg-black/65 backdrop-blur-md border border-white/20 rounded-2xl p-4 sm:p-5 shadow-2xl">
            <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-slate-300">
              Fim de Temporada · {seasonYear}
            </p>
            <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-white mt-0.5">
              {driverName}
            </h2>
            <p className="text-xs font-semibold uppercase tracking-[0.15em] text-cyan-300">
              {teamName}
            </p>
            <div className="mt-3 grid grid-cols-4 gap-2 text-center tabular-nums">
              <div className="bg-white/5 border border-white/10 rounded-lg py-2 px-1">
                <div className="text-[10px] font-mono uppercase text-slate-400">Posição</div>
                <div className="text-base sm:text-lg font-black text-white">{playerRank}º</div>
              </div>
              <div className="bg-white/5 border border-white/10 rounded-lg py-2 px-1">
                <div className="text-[10px] font-mono uppercase text-slate-400">Pontos</div>
                <div className="text-base sm:text-lg font-black text-amber-300">{playerPoints}</div>
              </div>
              <div className="bg-white/5 border border-white/10 rounded-lg py-2 px-1">
                <div className="text-[10px] font-mono uppercase text-slate-400">Vitórias</div>
                <div className="text-base sm:text-lg font-black text-emerald-300">{playerWins}</div>
              </div>
              <div className="bg-white/5 border border-white/10 rounded-lg py-2 px-1">
                <div className="text-[10px] font-mono uppercase text-slate-400">Pódios</div>
                <div className="text-base sm:text-lg font-black text-cyan-300">{playerPodiums}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Subtle Skip Hint */}
      <div className="pointer-events-none absolute bottom-2 sm:bottom-2.5 right-3 sm:right-5 z-30">
        <span className="text-[10px] font-mono uppercase tracking-widest text-slate-400">
          {isMobile ? 'Toque para pular' : 'Espaço ou toque para pular'}
        </span>
      </div>

      {/* Black Fade Curtain */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-black z-10 transition-opacity duration-200"
        style={{ opacity: fadeAlpha }}
      />
    </div>
  );
};
