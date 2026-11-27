import React, { useEffect, useMemo, useState } from 'react';
import {
  CarState,
  ChampionshipStanding,
  LegendaryChallenge,
  PodiumCeremonyPhase,
  StoryChapter,
} from '../types/game';
import { TROPHIES, getDriverShortCode, resolveCharacterDef } from '../game/carBuilder';
import { TRACK_THEMES } from '../game/trackBuilder';
import { PodiumCameraMode } from '../game/raceCeremony';
import { formatCredits, OFFICIAL_F1_POINTS_TABLE } from '../data/myCareerData';
import { NarratorCaption } from '../audio/narrator';
import confetti from 'canvas-confetti';
import {
  Trophy,
  RotateCcw,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Minus,
  Home,
  Medal,
  Award,
  Star,
  Film,
  Eye,
  Camera,
  ListOrdered,
  MessageCircle,
  TrendingUp,
  Radio,
  Volume2,
  VolumeX,
  Calendar,
  CheckCircle2,
  X,
} from 'lucide-react';

export interface ActiveCareerPodiumSummary {
  session: 'practice' | 'qualifying' | 'race';
  driverName: string;
  teamName: string;
  tierName: string;
  trackName: string;
  nationality: string;
  pointsEarned: number;
  gridPosAssigned?: number;
  skillPointsGained: number;
  championshipPosition?: number;
  totalChampionshipPoints?: number;
  constructorRank?: number;
  constructorPoints?: number;
  driverLevel?: number;
  driverXp?: number;
  driverXpToNextLevel?: number;
  teamMorale?: number;
  aeroLevel?: number;
  reputation?: number;
  racePrizeCredits?: number;
  overtakes?: number;
  isSeasonEnd?: boolean;
  poleWinnerName?: string;
  playerWonPole?: boolean;
  fastestLapWinnerName?: string;
  playerWonFastestLap?: boolean;
  driverOfTheDayName?: string;
  playerWonDriverOfTheDay?: boolean;
}

interface PodiumScreenProps {
  cars: CarState[];
  isChampionship: boolean;
  activeChallenge?: LegendaryChallenge | null;
  activeStoryChapter?: StoryChapter | null;
  activeCareerSession?: ActiveCareerPodiumSummary | null;
  isFinalStoryChapter?: boolean;
  newlyUnlockedTrophies?: string[];
  championshipStandings?: ChampionshipStanding[];
  championshipTrackIds?: string[];
  playerCharacterId?: string;
  currentTrackIndex: number;
  totalTracks: number;
  hasReplay?: boolean;
  unreadRivalMessagesCount?: number;
  ceremonyPhase?: PodiumCeremonyPhase;
  ceremonyCameraMode?: PodiumCameraMode;
  narratorCaption?: NarratorCaption | null;
  narratorMuted?: boolean;
  onToggleNarratorMute?: () => void;
  onChangeCameraMode?: (mode: PodiumCameraMode) => void;
  onTriggerPhotoBurst?: () => void;
  onWatchReplay?: () => void;
  onOpenRivalMessages?: () => void;
  onNextTrack: () => void;
  onRestart: () => void;
  onMenu: () => void;
}

const PHASE_LABELS: Record<PodiumCeremonyPhase, string> = {
  climb: 'Subida Oficial ao Pódio',
  award_p3: 'Entrega P3 · Troféu & Medalha de Bronze',
  award_p2: 'Entrega P2 · Troféu & Medalha de Prata',
  award_p1: 'Entrega P1 · Troféu de Campeão & Ouro',
  celebration: 'Consagração · Champanhe & Imprensa',
};

const CAM_LABELS: { id: PodiumCameraMode; label: string }[] = [
  { id: 'director', label: 'Diretor' },
  { id: 'p1_hero', label: 'P1' },
  { id: 'wide_press', label: 'Imprensa' },
  { id: 'parc_ferme', label: 'Parc Fermé' },
];

export const PodiumScreen: React.FC<PodiumScreenProps> = ({
  cars,
  isChampionship,
  activeChallenge,
  activeStoryChapter,
  activeCareerSession,
  isFinalStoryChapter = false,
  newlyUnlockedTrophies = [],
  championshipStandings,
  championshipTrackIds = [],
  playerCharacterId,
  currentTrackIndex,
  totalTracks,
  hasReplay = false,
  unreadRivalMessagesCount = 0,
  ceremonyPhase = 'climb',
  ceremonyCameraMode = 'director',
  narratorCaption = null,
  narratorMuted = false,
  onToggleNarratorMute,
  onChangeCameraMode,
  onTriggerPhotoBurst,
  onWatchReplay,
  onOpenRivalMessages,
  onNextTrack,
  onRestart,
  onMenu,
}) => {
  const isRaceCeremony = !activeCareerSession || activeCareerSession.session === 'race';
  const [showClassification, setShowClassification] = useState(!isRaceCeremony);
  const [showChampionshipModal, setShowChampionshipModal] = useState(false);

  const championshipRows = useMemo(() => {
    if (!isChampionship || !championshipStandings || championshipStandings.length === 0) {
      return [];
    }
    const ptsTable = [15, 12, 10, 8, 6, 5, 4, 3, 2, 1];
    let prevRankMap: Map<string, number> | null = null;
    if (currentTrackIndex >= 1) {
      const prevList = championshipStandings
        .map((entry) => {
          const prevPos = entry.positions.slice(0, currentTrackIndex);
          const prevPts = prevPos.reduce((sum, p) => sum + (ptsTable[p - 1] ?? 0), 0);
          return {
            characterId: entry.characterId,
            points: prevPts,
            positions: prevPos,
          };
        })
        .sort((a, b) => {
          if (b.points !== a.points) return b.points - a.points;
          const aWins = a.positions.filter((p) => p === 1).length;
          const bWins = b.positions.filter((p) => p === 1).length;
          if (bWins !== aWins) return bWins - aWins;
          const aBest = a.positions.length ? Math.min(...a.positions) : 99;
          const bBest = b.positions.length ? Math.min(...b.positions) : 99;
          return aBest - bBest;
        });
      prevRankMap = new Map(prevList.map((e, i) => [e.characterId, i + 1]));
    }

    return championshipStandings.map((entry, idx) => {
      const rank = idx + 1;
      const prevRank = prevRankMap ? (prevRankMap.get(entry.characterId) ?? rank) : rank;
      const delta = currentTrackIndex >= 1 ? prevRank - rank : 0;
      const teamName = entry.teamName || resolveCharacterDef(entry.characterId).teamName;
      const isPlayer =
        Boolean(playerCharacterId && entry.characterId === playerCharacterId) ||
        entry.name.includes('(Você)');
      return {
        entry,
        rank,
        delta,
        teamName,
        isPlayer,
      };
    });
  }, [isChampionship, championshipStandings, currentTrackIndex, playerCharacterId]);

  const sortedCars = [...cars].sort((a, b) => a.finishPosition - b.finishPosition);
  const playerCar = cars.find((c) => c.isPlayer);
  const playerPos = playerCar?.finishPosition || cars.length || 8;
  const playerPodium = playerPos <= 3;

  const challengeSuccess = activeChallenge
    ? playerPos <= activeChallenge.targetPosition
    : activeStoryChapter
    ? playerPos <= activeStoryChapter.targetPosition
    : false;

  const fireConfetti = () => {
    try {
      confetti({
        particleCount: 95,
        spread: 75,
        colors: ['#facc15', '#16a34a', '#ffffff'],
        origin: { y: 0.6 },
      });
    } catch {
      // Non-fatal fallback
    }
  };

  useEffect(() => {
    if (
      (playerPodium && isRaceCeremony) ||
      challengeSuccess ||
      (activeCareerSession?.session === 'qualifying' && activeCareerSession.gridPosAssigned === 1)
    ) {
      fireConfetti();
    }
  }, [playerPodium, challengeSuccess, activeCareerSession, isRaceCeremony]);

  useEffect(() => {
    if (ceremonyPhase === 'award_p1') {
      fireConfetti();
    }
  }, [ceremonyPhase]);

  const formatTime = (secs?: number) => {
    if (!secs || secs >= 9999) return '--:--.--';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    const ms = Math.floor((secs % 1) * 100);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}.${ms
      .toString()
      .padStart(2, '0')}`;
  };

  const getPositionBadge = (pos: number) => {
    if (pos === 1) return 'bg-amber-400 text-slate-950';
    if (pos === 2) return 'bg-slate-300 text-slate-950';
    if (pos === 3) return 'bg-amber-600 text-white';
    return 'bg-slate-800 text-slate-300';
  };

  const isFinalChampionshipStage = isChampionship && currentTrackIndex >= totalTracks - 1;
  const driverLabel = activeCareerSession?.driverName || playerCar?.name.replace(' (Você)', '') || 'Piloto';
  const careerPointsTable = OFFICIAL_F1_POINTS_TABLE;
  const winnerName = sortedCars[0]?.name.replace(' (Você)', '') || 'Campeão';

  const championshipModalNode = showChampionshipModal && isChampionship && (
    <div
      data-testid="championship-standings-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#04070f]/92 backdrop-blur-sm pointer-events-auto"
    >
      <div className="gt-enter bg-[#0b101b] border border-white/15 rounded-2xl p-4 sm:p-6 max-w-5xl w-full max-h-[92dvh] shadow-2xl flex flex-col gap-4 overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3 shrink-0">
          <div>
            <h2 className="font-display text-lg sm:text-2xl font-black text-amber-400 flex items-center gap-2">
              <Trophy className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" />
              Classificação do Campeonato Mundial
            </h2>
            <p className="text-xs text-slate-400 font-mono mt-0.5">
              Etapa {currentTrackIndex + 1} de {totalTracks} · {championshipRows.length} pilotos inscritos
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowChampionshipModal(false)}
            aria-label="Fechar classificação"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center bg-slate-900 hover:bg-slate-800 border border-white/10 rounded-xl text-slate-300 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-0 flex-1 overflow-hidden">
          {/* Standings Table */}
          <div className="lg:col-span-7 flex flex-col min-h-0 bg-[#080c15] border border-white/10 rounded-xl p-3 sm:p-4">
            <div className="grid grid-cols-[44px_48px_1fr_1fr_64px] gap-2 px-2 pb-2 border-b border-white/10 text-[10px] font-mono uppercase tracking-wider text-slate-400 shrink-0">
              <span>Pos</span>
              <span>Var.</span>
              <span>Piloto</span>
              <span>Equipe</span>
              <span className="text-right">Pts</span>
            </div>
            <div className="overflow-y-auto flex-1 divide-y divide-white/5 tabular-nums pr-1">
              {championshipRows.map(({ entry, rank, delta, teamName, isPlayer }) => (
                <div
                  key={entry.characterId}
                  className={`grid grid-cols-[44px_48px_1fr_1fr_64px] gap-2 items-center px-2 py-2 text-xs rounded-lg ${
                    isPlayer
                      ? 'bg-emerald-950/60 text-white font-bold'
                      : 'text-slate-200'
                  }`}
                >
                  <span className="font-mono font-black text-amber-300">P{rank}</span>
                  <span className="font-mono text-[11px] font-bold flex items-center gap-0.5">
                    {delta > 0 ? (
                      <span className="text-emerald-400 inline-flex items-center gap-0.5">
                        <ArrowUp className="w-3.5 h-3.5" />
                        {delta}
                      </span>
                    ) : delta < 0 ? (
                      <span className="text-rose-400 inline-flex items-center gap-0.5">
                        <ArrowDown className="w-3.5 h-3.5" />
                        {Math.abs(delta)}
                      </span>
                    ) : (
                      <span className="text-slate-500 inline-flex items-center">
                        <Minus className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </span>
                  <span className="truncate">{entry.name.replace(' (Você)', '')}{isPlayer ? ' (Você)' : ''}</span>
                  <span className="truncate text-slate-400 text-[11px]">{teamName}</span>
                  <span className="text-right font-mono font-black text-amber-300">
                    {entry.points}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Stage Calendar */}
          <div className="lg:col-span-5 flex flex-col min-h-0 bg-[#080c15] border border-white/10 rounded-xl p-3 sm:p-4">
            <h3 className="font-display text-sm font-black text-white flex items-center gap-2 pb-2 border-b border-white/10 shrink-0">
              <Calendar className="w-4 h-4 text-amber-400" />
              Calendário da Temporada ({totalTracks} Etapas)
            </h3>
            <div className="overflow-y-auto flex-1 flex flex-col gap-1.5 pt-2 pr-1 tabular-nums">
              {Array.from({ length: totalTracks }).map((_, idx) => {
                const trackId = championshipTrackIds[idx];
                const trackName = trackId
                  ? TRACK_THEMES[trackId]?.name || trackId
                  : `Etapa ${idx + 1}`;
                const isCurrent = idx === currentTrackIndex;
                const isDone = idx < currentTrackIndex;
                return (
                  <div
                    key={trackId || idx}
                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs ${
                      isCurrent
                        ? 'bg-amber-400/15 border-amber-400/70 text-white font-bold'
                        : isDone
                        ? 'bg-emerald-950/30 border-emerald-500/25 text-slate-300'
                        : 'bg-[#0b101b] border-white/10 text-slate-400'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-[11px] font-bold text-amber-300 w-7 shrink-0">
                        #{idx + 1}
                      </span>
                      <span className="truncate">{trackName}</span>
                    </div>
                    <span className="text-[10px] font-mono uppercase shrink-0">
                      {isCurrent ? (
                        <span className="text-amber-300 font-black">Etapa Atual</span>
                      ) : isDone ? (
                        <span className="text-emerald-400 inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Concluída
                        </span>
                      ) : (
                        <span className="text-slate-500">Agendada</span>
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex justify-end shrink-0 pt-1">
          <button
            type="button"
            onClick={() => setShowChampionshipModal(false)}
            className="min-h-[42px] px-5 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-black text-xs sm:text-sm rounded-xl transition-colors"
          >
            Fechar Classificação
          </button>
        </div>
      </div>
    </div>
  );

  // Live Unobstructed 3D Podium Ceremony View
  if (isRaceCeremony && !showClassification) {
    return (
      <div
        data-testid="podium-ceremony-hud"
        className="screen-fade-enter absolute inset-0 z-30 flex flex-col justify-between p-3 sm:p-6 mobile-land:p-2 mobile-land:px-[max(12px,env(safe-area-inset-left))] pointer-events-none select-none"
      >
        {/* Top Broadcast Header + Camera / Photo Controls */}
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div className="bg-[#080c15]/95 border border-amber-400/40 px-4 py-2.5 mobile-land:px-3 mobile-land:py-1.5 rounded-2xl shadow-2xl pointer-events-auto max-w-xl">
            <div className="flex flex-wrap items-center gap-2">
              <div className="font-mono text-[10px] mobile-land:text-[9px] font-bold uppercase tracking-[0.18em] text-amber-400">
                {PHASE_LABELS[ceremonyPhase]}
              </div>
              {activeChallenge && (
                <span
                  data-testid="podium-challenge-status"
                  className={`px-2 py-0.5 rounded-md border text-[10px] mobile-land:text-[9px] font-display font-black uppercase tracking-wide ${
                    challengeSuccess
                      ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-300'
                      : 'bg-red-500/20 border-red-400/70 text-red-300'
                  }`}
                >
                  {challengeSuccess ? 'Desafio Concluído' : 'Não Concluído'}
                </span>
              )}
            </div>
            <div className="font-display text-lg sm:text-2xl mobile-land:text-sm font-black text-white uppercase mt-0.5 leading-tight">
              {winnerName} vence o Grande Prêmio
            </div>
            <div className="text-[11px] mobile-land:text-[9px] font-mono text-slate-300 mt-0.5">
              {activeCareerSession
                ? `${activeCareerSession.tierName} · ${activeCareerSession.trackName}`
                : activeStoryChapter
                ? `${activeStoryChapter.year} · ${activeStoryChapter.title}`
                : activeChallenge
                ? activeChallenge.title
                : isChampionship
                ? `Campeonato Mundial · Etapa ${currentTrackIndex + 1} de ${totalTracks}`
                : 'Cerimônia Oficial de Premiação'}
              {playerCar ? ` · Você: P${playerPos}` : ''}
            </div>

            {activeCareerSession && (
              <div className="flex flex-wrap items-center gap-1.5 mt-1.5 font-mono text-[10px] tabular-nums">
                {activeCareerSession.championshipPosition !== undefined && (
                  <span className="px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/40 text-cyan-300 font-bold">
                    Camp. P{activeCareerSession.championshipPosition} ·{' '}
                    {activeCareerSession.totalChampionshipPoints ?? 0} pts
                  </span>
                )}
                {activeCareerSession.driverLevel !== undefined && (
                  <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 font-bold">
                    Nível {activeCareerSession.driverLevel} · +{activeCareerSession.skillPointsGained} PT
                  </span>
                )}
              </div>
            )}

            {newlyUnlockedTrophies.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {newlyUnlockedTrophies.map((tId) => {
                  const tDef = TROPHIES.find((t) => t.id === tId);
                  if (!tDef) return null;
                  return (
                    <span
                      key={tId}
                      className="px-2 py-0.5 rounded bg-amber-400/20 border border-amber-400/50 text-amber-300 text-[10px] font-bold inline-flex items-center gap-1"
                    >
                      <Star className="w-3 h-3 fill-current text-amber-400" />
                      {tDef.name}
                    </span>
                  );
                })}
              </div>
            )}

            {activeStoryChapter && challengeSuccess && isFinalStoryChapter && (
              <div className="mt-2 px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/60 text-emerald-200 text-xs font-bold inline-flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>Parabéns! Todos os carros foram desbloqueados</span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pointer-events-auto ml-auto">
            {onChangeCameraMode &&
              CAM_LABELS.map((cam) => (
                <button
                  key={cam.id}
                  type="button"
                  onClick={() => onChangeCameraMode(cam.id)}
                  className={`min-h-[36px] mobile-land:min-h-[30px] px-2.5 py-1.5 rounded-xl font-mono text-[10px] font-bold uppercase border transition-colors whitespace-nowrap shrink-0 ${
                    ceremonyCameraMode === cam.id
                      ? 'bg-amber-400 text-slate-950 border-amber-300'
                      : 'bg-[#080c15]/95 text-slate-300 border-white/15 hover:text-white'
                  }`}
                >
                  {cam.label}
                </button>
              ))}

            {onTriggerPhotoBurst && (
              <button
                type="button"
                onClick={() => {
                  onTriggerPhotoBurst();
                  fireConfetti();
                }}
                className="min-h-[36px] mobile-land:min-h-[30px] px-3 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-display font-black text-[11px] uppercase flex items-center gap-1.5 shadow-lg whitespace-nowrap shrink-0"
              >
                <Camera className="w-3.5 h-3.5" /> Foto
              </button>
            )}

            {onToggleNarratorMute && (
              <button
                type="button"
                onClick={onToggleNarratorMute}
                aria-label={narratorMuted ? 'Ativar narração' : 'Desligar narração'}
                title={narratorMuted ? 'Ativar narração' : 'Desligar narração'}
                className="min-h-[36px] min-w-[36px] mobile-land:min-h-[30px] mobile-land:min-w-[30px] px-2.5 py-1.5 rounded-xl bg-[#080c15]/95 hover:bg-slate-800 border border-white/15 text-slate-200 font-bold text-[11px] flex items-center justify-center gap-1.5 shadow-lg whitespace-nowrap shrink-0"
              >
                {narratorMuted ? (
                  <VolumeX className="w-3.5 h-3.5 text-rose-400" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                )}
                <span className="hidden sm:inline mobile-land:hidden">
                  {narratorMuted ? 'Sem Voz' : 'Narração'}
                </span>
              </button>
            )}

            {isChampionship && championshipRows.length > 0 && (
              <button
                type="button"
                onClick={() => setShowChampionshipModal(true)}
                className="min-h-[36px] mobile-land:min-h-[30px] px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-black text-[11px] uppercase flex items-center gap-1.5 shadow-lg whitespace-nowrap shrink-0"
              >
                <Trophy className="w-3.5 h-3.5" /> Ver classificação
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowClassification(true)}
              className="min-h-[36px] mobile-land:min-h-[30px] px-3.5 py-1.5 rounded-xl bg-[#080c15]/95 hover:bg-slate-800 border border-amber-400/60 text-amber-300 font-display font-black text-[11px] uppercase flex items-center gap-1.5 shadow-lg whitespace-nowrap shrink-0"
            >
              <ListOrdered className="w-3.5 h-3.5" /> Resultado da Etapa
            </button>
          </div>
        </div>

        {/* Bottom Dock: Top 3 Real Finishers Award Strip + Actions */}
        <div className="w-full max-w-5xl mx-auto flex flex-col gap-2 pointer-events-auto">
          {narratorCaption && (
            <div className="self-center max-w-2xl w-full flex justify-center pointer-events-none">
              <div className="px-4 py-1.5 mobile-land:px-3 mobile-land:py-1 rounded-xl border border-amber-400/60 bg-[#080c15]/95 text-slate-100 shadow-xl flex items-center gap-2 text-xs md:text-sm mobile-land:text-[11px] font-semibold">
                <Radio className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="text-xs font-bold text-amber-300 shrink-0">
                  {narratorCaption.speaker}:
                </span>
                <span className="line-clamp-2">{narratorCaption.text}</span>
              </div>
            </div>
          )}
          <div className="grid grid-cols-3 gap-2 mobile-land:gap-1.5 bg-[#080c15]/95 border border-white/15 rounded-2xl p-2.5 mobile-land:p-1.5 shadow-2xl tabular-nums">
            {[
              { rank: 1, car: sortedCars[1], badge: 'P2 · Prata', icon: Medal, accent: 'text-slate-200 border-slate-400/40', awardedAt: 'award_p2' },
              { rank: 0, car: sortedCars[0], badge: 'P1 · Campeão Ouro', icon: Trophy, accent: 'text-amber-300 border-amber-400/70', awardedAt: 'award_p1' },
              { rank: 2, car: sortedCars[2], badge: 'P3 · Bronze', icon: Award, accent: 'text-amber-500 border-amber-600/50', awardedAt: 'award_p3' },
            ].map((slot) => {
              if (!slot.car) return <div key={slot.rank} />;
              const IconComp = slot.icon;
              const isAwarded =
                ceremonyPhase === 'celebration' ||
                (slot.rank === 2 && (ceremonyPhase === 'award_p3' || ceremonyPhase === 'award_p2' || ceremonyPhase === 'award_p1')) ||
                (slot.rank === 1 && (ceremonyPhase === 'award_p2' || ceremonyPhase === 'award_p1')) ||
                (slot.rank === 0 && ceremonyPhase === 'award_p1');
              return (
                <div
                  key={slot.car.id}
                  className={`flex items-center justify-between gap-2 px-2.5 py-2 mobile-land:py-1 rounded-xl border bg-[#0b101b] ${slot.accent}`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <IconComp className="w-4 h-4 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[9px] font-mono uppercase tracking-wider opacity-85 truncate">
                        {slot.badge}
                      </div>
                      <div dir="ltr" className="text-xs mobile-land:text-[10px] font-black text-white truncate">
                        {slot.car.name.replace(' (Você)', '')}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0 font-mono">
                    <div className="text-[11px] mobile-land:text-[9px] font-bold text-slate-200">
                      {formatTime(slot.car.totalTime)}
                    </div>
                    <div className={`text-[9px] font-bold ${isAwarded ? 'text-emerald-400' : 'text-slate-500'}`}>
                      {isAwarded ? 'Premiado' : 'No Pódio'}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={onMenu}
              className="min-h-[42px] mobile-land:min-h-[34px] px-4 py-2 bg-[#080c15]/95 hover:bg-slate-800 border border-white/15 text-slate-200 font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-lg whitespace-nowrap shrink-0"
            >
              <Home className="w-4 h-4 text-slate-400" /> Menu
            </button>

            {hasReplay && onWatchReplay && (
              <button
                type="button"
                onClick={onWatchReplay}
                className="min-h-[42px] mobile-land:min-h-[34px] px-4 py-2 bg-[#080c15]/95 hover:bg-slate-800 border border-cyan-500/50 text-cyan-300 font-display font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-lg whitespace-nowrap shrink-0"
              >
                <Film className="w-4 h-4 text-cyan-400" /> Replay
              </button>
            )}

            {activeCareerSession?.session === 'race' && onOpenRivalMessages && (
              <button
                type="button"
                data-testid="podium-rival-messages-btn"
                onClick={onOpenRivalMessages}
                className="min-h-[42px] mobile-land:min-h-[34px] px-4 py-2 bg-[#080c15]/95 hover:bg-slate-800 border border-amber-400/55 text-amber-300 font-display font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-lg whitespace-nowrap shrink-0"
              >
                <MessageCircle className="w-4 h-4 text-amber-400" />
                <span>
                  Rivais{unreadRivalMessagesCount > 0 ? ` (${unreadRivalMessagesCount})` : ''}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onNextTrack}
              className="min-h-[42px] mobile-land:min-h-[34px] flex-1 min-w-[200px] max-w-sm py-2 px-5 bg-gradient-to-r from-amber-400 to-emerald-400 hover:brightness-110 text-slate-950 font-display font-black text-xs sm:text-sm rounded-xl flex items-center justify-center gap-2 shadow-xl whitespace-nowrap"
            >
              <span>
                {activeCareerSession
                  ? 'Voltar ao Hub da Carreira'
                  : activeStoryChapter
                  ? challengeSuccess
                    ? isFinalStoryChapter
                      ? 'Ver Epílogo & Legado'
                      : 'Ver Conclusão & Próxima Era'
                    : 'Voltar ao Paddock'
                  : activeChallenge
                  ? 'Outros Desafios'
                  : isFinalChampionshipStage
                  ? 'Ver Resultado Final'
                  : 'Próximo Grande Prêmio'}
              </span>
              <ArrowRight className="w-4 h-4 stroke-[3]" />
            </button>
          </div>
        </div>
        {championshipModalNode}
      </div>
    );
  }

  return (
    <div className="screen-fade-enter absolute inset-0 z-30 flex flex-col justify-between p-4 md:p-8 mobile-land:px-[max(14px,env(safe-area-inset-left))] mobile-land:py-2.5 pointer-events-auto select-none bg-[#050811]/95 overflow-y-auto">
      {/* Top Header */}
      <div className="text-center my-2 mobile-land:my-0.5">
        <h1 className="font-display text-2xl sm:text-3xl md:text-5xl mobile-land:text-xl font-black tracking-wide text-white">
          {activeCareerSession ? (
            activeCareerSession.session === 'practice' ? (
              <span className="text-cyan-300">Treino Livre Concluído</span>
            ) : activeCareerSession.session === 'qualifying' ? (
              <span className="text-amber-300">
                Grid Definido: P{activeCareerSession.gridPosAssigned || playerPos}
              </span>
            ) : playerPos === 1 ? (
              <span className="text-amber-300">
                Vitória de {activeCareerSession.driverName}
              </span>
            ) : playerPodium ? (
              <span className="text-amber-300">
                Pódio de {activeCareerSession.driverName}
              </span>
            ) : (
              <span className="text-slate-200">Corrida Finalizada</span>
            )
          ) : activeStoryChapter ? (
            challengeSuccess ? (
              <span className="text-amber-400">
                Capítulo {activeStoryChapter.chapterNumber} Concluído!
              </span>
            ) : (
              <span className="text-rose-400">Meta Não Atingida · Tente Novamente</span>
            )
          ) : activeChallenge ? (
            challengeSuccess ? (
              <span className="text-amber-400">Desafio Lendário Concluído</span>
            ) : (
              <span className="text-red-400">Desafio Não Concluído</span>
            )
          ) : playerPodium ? (
            <span className="text-amber-300">Pódio Oficial do Grande Prêmio</span>
          ) : (
            <span className="text-slate-200">Bandeira Quadriculada</span>
          )}
        </h1>
        <p className="text-xs sm:text-sm font-semibold text-slate-400 mt-1">
          {activeCareerSession
            ? `${activeCareerSession.tierName} · ${activeCareerSession.teamName} · GP de ${activeCareerSession.trackName}`
            : activeStoryChapter
            ? `${activeStoryChapter.year} · ${activeStoryChapter.title} (${activeStoryChapter.historicalReferenceResult})`
            : activeChallenge
            ? activeChallenge.title
            : isChampionship
            ? `Campeonato Mundial · Etapa ${currentTrackIndex + 1} de ${totalTracks}`
            : 'Grande Prêmio Oficial'}
        </p>

        {newlyUnlockedTrophies.length > 0 && (
          <div className="mt-3 flex justify-center gap-3 flex-wrap">
            {newlyUnlockedTrophies.map((tId) => {
              const tDef = TROPHIES.find((t) => t.id === tId);
              if (!tDef) return null;
              return (
                <div
                  key={tId}
                  className="px-4 py-1.5 rounded-xl bg-amber-400/15 border border-amber-400/60 text-amber-300 text-xs font-bold flex items-center gap-1.5"
                >
                  <Star className="w-4 h-4 fill-current text-amber-400" />
                  Troféu Desbloqueado: {tDef.name}
                </div>
              );
            })}
          </div>
        )}

        {activeStoryChapter && challengeSuccess && isFinalStoryChapter && (
          <div className="mt-3 flex justify-center">
            <div className="px-4 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/60 text-emerald-200 text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-lg">
              <Trophy className="w-4 h-4 text-amber-300 shrink-0" />
              <span>Parabéns! Todos os carros foram desbloqueados</span>
            </div>
          </div>
        )}

        {(narratorCaption || onToggleNarratorMute) && (
          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2 max-w-3xl mx-auto">
            {narratorCaption && (
              <div className="px-4 py-1.5 rounded-xl border border-amber-400/55 bg-[#080c15]/95 text-slate-100 shadow-lg flex items-center gap-2 text-xs sm:text-sm font-semibold text-left">
                <Radio className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="font-bold text-amber-300 shrink-0">
                  {narratorCaption.speaker}:
                </span>
                <span>{narratorCaption.text}</span>
              </div>
            )}
            {onToggleNarratorMute && (
              <button
                type="button"
                onClick={onToggleNarratorMute}
                aria-label={narratorMuted ? 'Ativar narração' : 'Desligar narração'}
                className="min-h-[34px] px-3 py-1 rounded-xl bg-[#080c15] hover:bg-slate-800 border border-white/15 text-slate-200 text-xs font-bold flex items-center gap-1.5 shadow"
              >
                {narratorMuted ? (
                  <VolumeX className="w-3.5 h-3.5 text-rose-400" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                )}
                <span>{narratorMuted ? 'Sem Voz' : 'Narração'}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Main Content */}
      <div className="gt-enter flex flex-col lg:flex-row mobile-land:flex-row gap-6 mobile-land:gap-3 max-w-6xl w-full mx-auto my-auto items-stretch">
        {/* Left: Top 3 Podium */}
        <div className="flex-1 bg-[#080c15] border border-white/10 rounded-2xl p-6 mobile-land:p-3 flex flex-col justify-between shadow-2xl">
          <div className="flex items-center justify-between mb-4 mobile-land:mb-1.5">
            <h2 className="font-display text-lg mobile-land:text-sm font-black text-amber-400">
              {activeCareerSession?.session === 'practice'
                ? 'Resumo do Treino'
                : activeCareerSession?.session === 'qualifying'
                ? 'Resultado da Classificação'
                : 'Pódio Oficial'}
            </h2>
            {isRaceCeremony && (
              <button
                type="button"
                onClick={() => setShowClassification(false)}
                className="min-h-[38px] mobile-land:min-h-[30px] px-3 py-1.5 mobile-land:px-2 mobile-land:py-1 bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs mobile-land:text-[10px] font-display font-black rounded-xl flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Eye className="w-3.5 h-3.5" /> Ver Cerimônia 3D
              </button>
            )}
          </div>

          <div className="flex justify-center items-end gap-3 md:gap-6 mobile-land:gap-2 my-auto pt-4 mobile-land:pt-1">
            {sortedCars[1] && (
              <div className="flex flex-col items-center">
                <div dir="ltr" className="text-xs mobile-land:text-[10px] font-bold text-slate-200 truncate max-w-[116px] mb-1">
                  {sortedCars[1].name.replace(' (Você)', '')}
                </div>
                <div
                  className="w-16 h-10 mobile-land:w-14 mobile-land:h-7 rounded-t-xl border-t-2 border-slate-300 flex items-center justify-center text-xs font-black text-slate-950"
                  style={{ backgroundColor: sortedCars[1].color }}
                >
                  P2
                </div>
                <div className="w-20 md:w-24 mobile-land:w-16 h-24 mobile-land:h-14 bg-[#0b101b] rounded-b-xl border border-white/15 flex flex-col items-center justify-center text-slate-200 tabular-nums">
                  <Medal className="w-6 h-6 mobile-land:w-4 mobile-land:h-4 text-slate-300" />
                  <span className="text-xs mobile-land:text-[10px] font-mono font-bold mt-1 mobile-land:mt-0.5">
                    {formatTime(sortedCars[1].totalTime)}
                  </span>
                </div>
              </div>
            )}

            {sortedCars[0] && (
              <div className="flex flex-col items-center">
                <div dir="ltr" className="text-sm mobile-land:text-xs font-black text-amber-400 truncate max-w-[136px] mb-1">
                  {sortedCars[0].name.replace(' (Você)', '')}
                </div>
                <div
                  className="w-20 h-12 mobile-land:w-16 mobile-land:h-8 rounded-t-xl border-t-2 border-amber-300 flex items-center justify-center text-sm mobile-land:text-xs font-black text-slate-950"
                  style={{ backgroundColor: sortedCars[0].color }}
                >
                  P1
                </div>
                <div className="w-24 md:w-32 mobile-land:w-20 h-36 mobile-land:h-20 bg-gradient-to-t from-[#0b101b] to-amber-500/45 rounded-b-xl border border-amber-400 flex flex-col items-center justify-center text-amber-300 shadow-xl tabular-nums">
                  <Trophy className="w-10 h-10 mobile-land:w-5 mobile-land:h-5 text-amber-400" />
                  <span className="text-sm mobile-land:text-[11px] font-mono font-black mt-2 mobile-land:mt-0.5">
                    {formatTime(sortedCars[0].totalTime)}
                  </span>
                </div>
              </div>
            )}

            {sortedCars[2] && (
              <div className="flex flex-col items-center">
                <div dir="ltr" className="text-xs mobile-land:text-[10px] font-bold text-amber-400 truncate max-w-[116px] mb-1">
                  {sortedCars[2].name.replace(' (Você)', '')}
                </div>
                <div
                  className="w-16 h-10 mobile-land:w-14 mobile-land:h-7 rounded-t-xl border-t-2 border-amber-600 flex items-center justify-center text-xs font-black text-white"
                  style={{ backgroundColor: sortedCars[2].color }}
                >
                  P3
                </div>
                <div className="w-20 md:w-24 mobile-land:w-16 h-20 mobile-land:h-12 bg-[#0b101b] rounded-b-xl border border-amber-700/70 flex flex-col items-center justify-center text-amber-300 tabular-nums">
                  <Award className="w-6 h-6 mobile-land:w-4 mobile-land:h-4 text-amber-500" />
                  <span className="text-xs mobile-land:text-[10px] font-mono font-bold mt-1 mobile-land:mt-0.5">
                    {formatTime(sortedCars[2].totalTime)}
                  </span>
                </div>
              </div>
            )}
          </div>

          {playerCar && (
            <div className="bg-[#0b101b] p-4 mobile-land:p-2 rounded-xl border border-white/10 flex justify-between items-center mt-6 mobile-land:mt-2 tabular-nums">
              <div>
                <span className="text-xs mobile-land:text-[10px] text-slate-400 font-semibold">
                  Resultado {driverLabel}
                </span>
                <div className="font-display text-2xl mobile-land:text-base font-black text-white">
                  {activeCareerSession?.session === 'qualifying'
                    ? `Grid P${activeCareerSession.gridPosAssigned || playerCar.finishPosition}`
                    : `P${playerCar.finishPosition} (${playerCar.finishPosition}º Lugar)`}
                </div>
                {activeCareerSession && (
                  <div className="text-xs mobile-land:text-[10px] font-bold text-cyan-400 mt-0.5">
                    {activeCareerSession.pointsEarned > 0
                      ? `+${activeCareerSession.pointsEarned} pts no Campeonato · `
                      : ''}
                    +{activeCareerSession.skillPointsGained} Ponto(s) de Evolução
                  </div>
                )}
              </div>
              <div className="text-right">
                <span className="text-xs mobile-land:text-[10px] text-slate-400 font-semibold">Melhor Volta</span>
                <div className="text-lg mobile-land:text-sm font-mono font-black text-emerald-400">
                  {formatTime(playerCar.bestLapTime)}
                </div>
              </div>
            </div>
          )}

          {activeCareerSession && (
            <div className="bg-[#0b101b] p-3.5 mobile-land:p-2 rounded-xl border border-cyan-400/30 mt-3 mobile-land:mt-1.5 space-y-2 tabular-nums">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5" /> Evolução & Campeonato
                </span>
                {activeCareerSession.racePrizeCredits !== undefined && activeCareerSession.racePrizeCredits > 0 && (
                  <span className="font-mono text-[10px] font-bold text-amber-300">
                    +{formatCredits(activeCareerSession.racePrizeCredits)}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2 mobile-land:gap-1.5 text-center">
                <div className="bg-[#080c15] border border-white/10 rounded-lg px-2 py-1.5">
                  <div className="text-[9px] font-mono uppercase text-slate-400">Campeonato</div>
                  <div className="font-display text-sm font-black text-white">
                    {activeCareerSession.championshipPosition !== undefined
                      ? `P${activeCareerSession.championshipPosition}`
                      : '--'}
                  </div>
                  <div className="text-[10px] font-mono text-amber-300">
                    {activeCareerSession.totalChampionshipPoints ?? 0} pts
                  </div>
                </div>

                <div className="bg-[#080c15] border border-white/10 rounded-lg px-2 py-1.5">
                  <div className="text-[9px] font-mono uppercase text-slate-400">Piloto</div>
                  <div className="font-display text-sm font-black text-emerald-400">
                    Nv {activeCareerSession.driverLevel ?? 1}
                  </div>
                  <div className="text-[10px] font-mono text-cyan-300">
                    +{activeCareerSession.skillPointsGained} PT
                  </div>
                </div>

                <div className="bg-[#080c15] border border-white/10 rounded-lg px-2 py-1.5">
                  <div className="text-[9px] font-mono uppercase text-slate-400">Equipe / Aero</div>
                  <div className="font-display text-sm font-black text-white">
                    {activeCareerSession.teamMorale ?? 75}%
                  </div>
                  <div className="text-[10px] font-mono text-slate-300">
                    Aero {activeCareerSession.aeroLevel ?? 0}/4
                  </div>
                </div>
              </div>

              {activeCareerSession.session === 'race' &&
                (activeCareerSession.poleWinnerName ||
                  activeCareerSession.fastestLapWinnerName ||
                  activeCareerSession.driverOfTheDayName) && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mobile-land:gap-1.5 pt-1">
                    <div
                      className={`rounded-lg border px-2.5 py-1.5 ${
                        activeCareerSession.playerWonPole
                          ? 'bg-amber-400/12 border-amber-400/50'
                          : 'bg-[#080c15] border-white/10'
                      }`}
                    >
                      <div className="text-[9px] font-mono uppercase text-amber-300">Pole Position</div>
                      <div className="text-[11px] font-bold text-white truncate">
                        {activeCareerSession.poleWinnerName}
                      </div>
                    </div>
                    <div
                      className={`rounded-lg border px-2.5 py-1.5 ${
                        activeCareerSession.playerWonFastestLap
                          ? 'bg-emerald-400/12 border-emerald-400/50'
                          : 'bg-[#080c15] border-white/10'
                      }`}
                    >
                      <div className="text-[9px] font-mono uppercase text-emerald-300">Volta Mais Rápida</div>
                      <div className="text-[11px] font-bold text-white truncate">
                        {activeCareerSession.fastestLapWinnerName}
                      </div>
                    </div>
                    <div
                      className={`rounded-lg border px-2.5 py-1.5 ${
                        activeCareerSession.playerWonDriverOfTheDay
                          ? 'bg-cyan-400/12 border-cyan-400/50'
                          : 'bg-[#080c15] border-white/10'
                      }`}
                    >
                      <div className="text-[9px] font-mono uppercase text-cyan-300">Piloto do Dia</div>
                      <div className="text-[11px] font-bold text-white truncate">
                        {activeCareerSession.driverOfTheDayName}
                      </div>
                    </div>
                  </div>
                )}

              {activeCareerSession.driverXp !== undefined &&
                activeCareerSession.driverXpToNextLevel !== undefined &&
                activeCareerSession.driverXpToNextLevel > 0 && (
                  <div>
                    <div className="flex justify-between text-[10px] font-mono text-slate-400 mb-1">
                      <span>Progresso de Nível</span>
                      <span>
                        {activeCareerSession.driverXp} / {activeCareerSession.driverXpToNextLevel} XP
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-300"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.round(
                              (activeCareerSession.driverXp / activeCareerSession.driverXpToNextLevel) * 100
                            )
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                )}
            </div>
          )}

          {activeStoryChapter && playerCar && (
            <div className="bg-[#0b101b] p-3.5 mobile-land:p-2 rounded-xl border border-amber-400/25 mt-3 mobile-land:mt-1.5 space-y-1 text-xs mobile-land:text-[10px]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono uppercase text-amber-300 font-bold">
                  Resultado do Capítulo ({activeStoryChapter.year})
                </span>
                <span className={`font-bold ${challengeSuccess ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {challengeSuccess ? 'Objetivo Cumprido' : `Meta: Top ${activeStoryChapter.targetPosition}`}
                </span>
              </div>
              <p className="text-slate-300 leading-snug">
                {activeStoryChapter.storyTexts?.resultado ?? activeStoryChapter.historicalReferenceResult}
              </p>
              {challengeSuccess && (activeStoryChapter.storyTexts?.encerramento || activeStoryChapter.conclusionScenes[0]) && (
                <p className="text-slate-400 italic leading-snug">
                  &ldquo;{activeStoryChapter.storyTexts?.encerramento ?? activeStoryChapter.conclusionScenes[0]?.dialogue}&rdquo;
                </p>
              )}
            </div>
          )}
        </div>

        {/* Right: Results Table */}
        <div className="flex-1 bg-[#080c15] border border-white/10 rounded-2xl p-6 mobile-land:p-3 flex flex-col justify-between shadow-2xl">
          <h2 className="font-display text-lg mobile-land:text-sm font-black text-amber-400 mb-3 mobile-land:mb-1.5">
            {activeCareerSession?.session === 'race' || isChampionship
              ? 'Pontuação do Grande Prêmio'
              : 'Classificação da Sessão'}
          </h2>

          <div className="flex flex-col gap-1.5 mobile-land:gap-1 overflow-y-auto max-h-[300px] mobile-land:max-h-[165px] pr-1 tabular-nums">
            {sortedCars.map((car, idx) => {
              const posBadge = getPositionBadge(idx + 1);
              const pointsEarned = activeCareerSession
                ? careerPointsTable[idx] ?? 0
                : [15, 12, 10, 8, 6, 5, 4, 3, 2, 1][idx] ?? 0;
              const showPts =
                (activeCareerSession && activeCareerSession.session === 'race') ||
                isChampionship;

              return (
                <div
                  key={car.id}
                  className={`flex items-center justify-between p-2.5 mobile-land:p-1.5 rounded-xl border transition-colors ${
                    car.isPlayer
                      ? 'bg-emerald-950/60 border-amber-400 text-white font-bold'
                      : 'bg-[#0b101b] border-white/10 text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-3 mobile-land:gap-2 min-w-0">
                    <span
                      className={`w-7 h-6 mobile-land:w-6 mobile-land:h-5 rounded-lg font-mono text-xs mobile-land:text-[10px] font-black flex items-center justify-center shrink-0 ${posBadge}`}
                    >
                      P{idx + 1}
                    </span>
                    <span className="font-mono text-[11px] mobile-land:text-[10px] font-bold text-slate-400 w-8 shrink-0">
                      {getDriverShortCode(car.name, car.shortCode)}
                    </span>
                    <span dir="ltr" className="text-sm mobile-land:text-xs font-semibold truncate max-w-[200px]">
                      {car.name}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 mobile-land:gap-2 text-xs mobile-land:text-[10px] font-mono shrink-0">
                    {idx > 0 && car.gapText && (
                      <span className="text-slate-500 hidden sm:inline">{car.gapText}</span>
                    )}
                    <span className="text-slate-300">{formatTime(car.totalTime)}</span>
                    {showPts && (
                      <span className="text-amber-400 font-black">+{pointsEarned} pts</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {isChampionship && championshipStandings && championshipStandings.length > 0 && (
            <div className="mt-4 mobile-land:mt-2 pt-3 mobile-land:pt-1.5 border-t border-white/10 flex flex-wrap justify-between items-center gap-2 text-xs mobile-land:text-[10px] text-slate-300 font-bold">
              <div>
                <span>Líder do Campeonato: </span>
                <span className="text-amber-400 font-mono">
                  {championshipStandings[0]?.name} ({championshipStandings[0]?.points} pts)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowChampionshipModal(true)}
                className="min-h-[34px] px-3 py-1 bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/50 text-amber-300 font-display font-black text-[11px] rounded-xl flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Trophy className="w-3.5 h-3.5" /> Ver classificação
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Action Buttons */}
      <div className="flex flex-wrap justify-center items-center gap-3 mobile-land:gap-2 mt-4 mobile-land:mt-2 w-full max-w-3xl mx-auto">
        <button
          type="button"
          onClick={onMenu}
          className="min-h-[48px] mobile-land:min-h-[38px] px-5 py-3 mobile-land:px-3.5 mobile-land:py-1.5 bg-slate-900 hover:bg-slate-800 border border-white/15 text-slate-200 font-bold text-sm mobile-land:text-xs rounded-xl flex items-center gap-2 transition-colors shadow-lg active:scale-95 whitespace-nowrap shrink-0"
        >
          <Home className="w-5 h-5 mobile-land:w-4 mobile-land:h-4 text-slate-400" /> Menu
        </button>

        {hasReplay && onWatchReplay && (
          <button
            type="button"
            onClick={onWatchReplay}
            className="min-h-[48px] mobile-land:min-h-[38px] px-5 py-3 mobile-land:px-3.5 mobile-land:py-1.5 bg-slate-900 hover:bg-slate-800 border border-cyan-500/50 text-cyan-300 font-display font-bold text-xs sm:text-sm rounded-xl flex items-center gap-2 transition-colors shadow-lg active:scale-95 whitespace-nowrap shrink-0"
          >
            <Film className="w-5 h-5 mobile-land:w-4 mobile-land:h-4 text-cyan-400" /> Replay Cinematográfico
          </button>
        )}

        {activeCareerSession?.session === 'race' && onOpenRivalMessages && (
          <button
            type="button"
            data-testid="podium-rival-messages-btn"
            onClick={onOpenRivalMessages}
            className="min-h-[48px] mobile-land:min-h-[38px] px-5 py-3 mobile-land:px-3.5 mobile-land:py-1.5 bg-slate-900 hover:bg-slate-800 border border-amber-400/55 text-amber-300 font-display font-bold text-xs sm:text-sm rounded-xl flex items-center gap-2 transition-colors shadow-lg active:scale-95 whitespace-nowrap shrink-0"
          >
            <MessageCircle className="w-5 h-5 mobile-land:w-4 mobile-land:h-4 text-amber-400" />
            <span>
              Mensagens de Rivais{unreadRivalMessagesCount > 0 ? ` (${unreadRivalMessagesCount})` : ''}
            </span>
          </button>
        )}

        {(!activeCareerSession || activeCareerSession.session !== 'race') && (
          <button
            type="button"
            onClick={onRestart}
            className="min-h-[48px] mobile-land:min-h-[38px] px-5 py-3 mobile-land:px-3.5 mobile-land:py-1.5 bg-slate-900 hover:bg-slate-800 border border-white/15 text-slate-200 font-bold text-sm mobile-land:text-xs rounded-xl flex items-center gap-2 transition-colors shadow-lg active:scale-95 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-5 h-5 mobile-land:w-4 mobile-land:h-4 text-amber-400" /> Repetir
          </button>
        )}

        <button
          type="button"
          onClick={onNextTrack}
          className="min-h-[48px] mobile-land:min-h-[38px] flex-1 min-w-[210px] py-3.5 px-6 mobile-land:py-1.5 mobile-land:px-4 bg-gradient-to-r from-amber-400 to-emerald-400 hover:brightness-110 text-slate-950 font-display font-black text-sm sm:text-base mobile-land:text-xs rounded-xl flex items-center justify-center gap-2 transition-transform shadow-xl active:scale-95 whitespace-nowrap"
        >
          <span>
            {activeCareerSession
              ? activeCareerSession.session === 'practice'
                ? 'Ir para Classificação'
                : activeCareerSession.session === 'qualifying'
                ? 'Ir para a Corrida'
                : activeCareerSession.isSeasonEnd
                ? 'Ver Tela do Campeão & Propostas'
                : 'Voltar ao Hub da Carreira'
              : activeStoryChapter
              ? challengeSuccess
                ? isFinalStoryChapter
                  ? 'Ver Epílogo & Legado'
                  : 'Ver Conclusão & Próxima Era'
                : 'Voltar ao Paddock'
              : activeChallenge
              ? 'Outros Desafios'
              : isFinalChampionshipStage
              ? 'Ver Resultado Final'
              : 'Próximo Grande Prêmio'}
          </span>
          <ArrowRight className="w-5 h-5 stroke-[3]" />
        </button>
      </div>
      {championshipModalNode}
    </div>
  );
};
