import React, { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { Award, Flag, Home, Medal, Star, Trophy } from 'lucide-react';
import { ChampionshipStanding } from '../types/game';
import { TROPHIES, resolveCharacterDef } from '../game/carBuilder';
import { TRACK_THEMES } from '../game/trackBuilder';

export interface FinalChampionshipSummary {
  standings: ChampionshipStanding[];
  playerCharId: string;
  playerName: string;
  playerTeamName: string;
  totalStages: number;
  trackIds: string[];
  wonTitle: boolean;
  trophyUnlockedNow: boolean;
  careerExtras?: {
    tierName: string;
    seasonNumber: number;
    constructorChampionName: string;
    constructorChampionPoints: number;
    playerConstructorName: string;
    playerConstructorRank: number;
    playerConstructorPoints: number;
    top3TrophyEarned: boolean;
    trophyId?: string;
    totalPoles: number;
    totalFastestLaps: number;
    totalPotd: number;
    ctaLabel?: string;
  };
}

interface ChampionshipFinalScreenProps {
  summary: FinalChampionshipSummary;
  onBackToMenu: () => void;
}

export const ChampionshipFinalScreen: React.FC<ChampionshipFinalScreenProps> = ({
  summary,
  onBackToMenu,
}) => {
  const { standings, playerCharId, playerName, playerTeamName, totalStages, trackIds, wonTitle } =
    summary;

  const champion = standings[0];
  const championTeam =
    champion?.teamName ||
    (champion ? resolveCharacterDef(champion.characterId).teamName : 'Fórmula 1');
  const championWins = champion ? champion.positions.filter((p) => p === 1).length : 0;

  const playerIdx = standings.findIndex(
    (entry) => entry.characterId === playerCharId || entry.name.includes('(Você)')
  );
  const playerRank = playerIdx >= 0 ? playerIdx + 1 : standings.length;
  const playerEntry = playerIdx >= 0 ? standings[playerIdx] : null;
  const playerWins = playerEntry ? playerEntry.positions.filter((p) => p === 1).length : 0;
  const playerPodiums = playerEntry ? playerEntry.positions.filter((p) => p <= 3).length : 0;
  const playerBestFinish =
    playerEntry && playerEntry.positions.length > 0
      ? Math.min(...playerEntry.positions)
      : null;

  const careerExtras = summary.careerExtras;
  const top3Trophy =
    TROPHIES.find(
      (t) =>
        t.id ===
        (careerExtras?.trophyId || (wonTitle ? 'trophy_world_champ' : 'trophy_career_top3'))
    ) || TROPHIES.find((t) => t.id === 'trophy_world_champ');
  const showTrophyBanner = Boolean(
    (wonTitle && top3Trophy) || (careerExtras?.top3TrophyEarned && top3Trophy)
  );

  useEffect(() => {
    if (!wonTitle && !careerExtras?.top3TrophyEarned) return;
    try {
      confetti({
        particleCount: wonTitle ? 110 : 70,
        spread: 85,
        colors: ['#facc15', '#16a34a', '#ffffff'],
        origin: { y: 0.55 },
      });
    } catch {
      // Non-fatal fallback
    }
  }, [wonTitle, careerExtras?.top3TrophyEarned]);

  const podiumCards = [
    {
      rank: 2,
      entry: standings[1],
      label: '2º Lugar · Prata',
      icon: Medal,
      border: 'border-slate-400/50',
      accent: 'text-slate-200',
    },
    {
      rank: 1,
      entry: standings[0],
      label: careerExtras ? '1º Lugar · Campeão' : '1º Lugar · Campeão Mundial',
      icon: Trophy,
      border: 'border-amber-400/80',
      accent: 'text-amber-300',
    },
    {
      rank: 3,
      entry: standings[2],
      label: '3º Lugar · Bronze',
      icon: Award,
      border: 'border-amber-600/60',
      accent: 'text-amber-500',
    },
  ];

  return (
    <div
      data-testid="championship-final-screen"
      className="screen-fade-enter absolute inset-0 z-30 flex flex-col justify-between p-4 md:p-8 mobile-land:px-[max(14px,env(safe-area-inset-left))] mobile-land:py-3 pointer-events-auto select-none bg-[#050811]/95 overflow-y-auto"
    >
      <div className="max-w-5xl w-full mx-auto my-auto flex flex-col gap-5 mobile-land:gap-3">
        {/* Hero Header: World / Career Champion */}
        <div className="text-center space-y-1.5">
          <div className="text-xs font-mono uppercase tracking-[0.22em] text-amber-400">
            {careerExtras
              ? `Temporada ${careerExtras.seasonNumber} Encerrada · ${careerExtras.tierName} · ${totalStages} Etapas`
              : `Temporada Encerrada · ${totalStages} Etapas`}
          </div>
          <h1 className="font-display text-2xl sm:text-4xl md:text-5xl mobile-land:text-2xl font-black text-white text-balance">
            {wonTitle ? (
              <span className="text-amber-300">
                {careerExtras ? `Campeão da ${careerExtras.tierName}!` : 'Campeão Mundial de Fórmula 1!'}
              </span>
            ) : careerExtras?.top3TrophyEarned ? (
              <span className="text-cyan-300">Pódio Final no Campeonato (P{playerRank})!</span>
            ) : (
              <span>{careerExtras ? `Fim da Temporada · ${careerExtras.tierName}` : 'Fim do Campeonato Mundial'}</span>
            )}
          </h1>
          {champion && (
            <p className="text-sm sm:text-base text-slate-300">
              Campeão de Pilotos:{' '}
              <strong className="text-amber-300">
                {champion.name.replace(' (Você)', '')}
              </strong>{' '}
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>{' '}
              <span>{championTeam}</span>{' '}
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>{' '}
              <span className="font-mono tabular-nums text-white font-bold">
                {champion.points} pts ({championWins} {championWins === 1 ? 'vitória' : 'vitórias'})
              </span>
            </p>
          )}
          {careerExtras && (
            <p className="text-xs sm:text-sm text-cyan-300 font-mono">
              Campeão de Construtores: <strong>{careerExtras.constructorChampionName}</strong> ({careerExtras.constructorChampionPoints} pts)
            </p>
          )}
        </div>

        {/* Trophy Banner if Player Won or Top 3 */}
        {showTrophyBanner && top3Trophy && (
          <div
            data-testid="championship-final-trophy"
            className={`rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-4 flex-wrap border ${
              wonTitle
                ? 'bg-amber-400/10 border-amber-400/60'
                : 'bg-cyan-400/10 border-cyan-400/50'
            }`}
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="p-3 rounded-xl bg-[#080c15] border border-amber-400/50 text-amber-300 shrink-0">
                <Trophy className="w-7 h-7" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-mono uppercase tracking-wider text-amber-300 font-bold flex items-center gap-1.5">
                  <Star className="w-3.5 h-3.5 fill-current" />
                  {wonTitle ? 'Troféu de Campeão Conquistado' : `Troféu Top 3 Conquistado (P${playerRank})`}
                </div>
                <div className="font-display text-lg sm:text-xl font-black text-white truncate">
                  {top3Trophy.name}
                </div>
                <div className="text-xs sm:text-sm text-slate-300">
                  {top3Trophy.description}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Top 3 Championship Podium */}
        <div className="bg-[#080c15] border border-white/10 rounded-2xl p-4 sm:p-6 shadow-2xl space-y-4">
          <h2 className="font-display text-base sm:text-lg font-black text-amber-400">
            Pódio do Campeonato (Top 3)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 tabular-nums">
            {podiumCards.map((card) => {
              const IconComp = card.icon;
              if (!card.entry) return null;
              const entryTeam =
                card.entry.teamName || resolveCharacterDef(card.entry.characterId).teamName;
              const wins = card.entry.positions.filter((p) => p === 1).length;
              const isPlayer =
                card.entry.characterId === playerCharId || card.entry.name.includes('(Você)');
              return (
                <div
                  key={card.rank}
                  className={`bg-[#0b101b] border ${card.border} rounded-xl p-4 flex flex-col justify-between gap-2 ${
                    card.rank === 1 ? 'sm:-mt-1.5' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-xs font-mono font-bold uppercase ${card.accent}`}>
                      {card.label}
                    </span>
                    <IconComp className={`w-5 h-5 shrink-0 ${card.accent}`} />
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-base sm:text-lg font-black text-white truncate">
                      {card.entry.name.replace(' (Você)', '')}
                      {isPlayer ? ' (Você)' : ''}
                    </div>
                    <div className="text-xs text-slate-400 truncate">{entryTeam}</div>
                  </div>
                  <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs font-mono">
                    <span className="text-slate-400">
                      {wins} {wins === 1 ? 'vitória' : 'vitórias'}
                    </span>
                    <span className="text-amber-300 font-black text-sm">
                      {card.entry.points} pts
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Player Season Summary + Final Standings Snippet */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
          <div className="bg-[#080c15] border border-white/10 rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4 tabular-nums">
            <div>
              <h2 className="font-display text-base sm:text-lg font-black text-white">
                Resumo da Temporada do Jogador
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {playerName} · {playerTeamName}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="bg-[#0b101b] border border-white/10 rounded-xl p-3">
                <div className="text-[10px] font-mono uppercase text-slate-400">Posição Final</div>
                <div className="font-display text-xl font-black text-amber-300 mt-0.5">
                  P{playerRank}
                </div>
              </div>
              <div className="bg-[#0b101b] border border-white/10 rounded-xl p-3">
                <div className="text-[10px] font-mono uppercase text-slate-400">Pontuação</div>
                <div className="font-display text-xl font-black text-white mt-0.5">
                  {playerEntry?.points ?? 0} pts
                </div>
              </div>
              <div className="bg-[#0b101b] border border-white/10 rounded-xl p-3">
                <div className="text-[10px] font-mono uppercase text-slate-400">Vitórias</div>
                <div className="font-display text-xl font-black text-emerald-400 mt-0.5">
                  {playerWins}
                </div>
              </div>
              <div className="bg-[#0b101b] border border-white/10 rounded-xl p-3">
                <div className="text-[10px] font-mono uppercase text-slate-400">Pódios</div>
                <div className="font-display text-xl font-black text-cyan-300 mt-0.5">
                  {playerPodiums}
                </div>
              </div>
            </div>

            {careerExtras && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-white/10 text-xs font-mono">
                <div className="bg-[#0b101b] border border-white/10 rounded-lg px-2.5 py-2">
                  <div className="text-[10px] text-slate-400 uppercase">Construtores</div>
                  <div className="font-bold text-cyan-300 mt-0.5">
                    #{careerExtras.playerConstructorRank} ({careerExtras.playerConstructorPoints} pts)
                  </div>
                </div>
                <div className="bg-[#0b101b] border border-white/10 rounded-lg px-2.5 py-2">
                  <div className="text-[10px] text-slate-400 uppercase">Poles</div>
                  <div className="font-bold text-amber-300 mt-0.5">{careerExtras.totalPoles}</div>
                </div>
                <div className="bg-[#0b101b] border border-white/10 rounded-lg px-2.5 py-2">
                  <div className="text-[10px] text-slate-400 uppercase">Volta Rápida</div>
                  <div className="font-bold text-emerald-300 mt-0.5">{careerExtras.totalFastestLaps}</div>
                </div>
                <div className="bg-[#0b101b] border border-white/10 rounded-lg px-2.5 py-2">
                  <div className="text-[10px] text-slate-400 uppercase">Piloto do Dia</div>
                  <div className="font-bold text-white mt-0.5">{careerExtras.totalPotd}</div>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300 pt-2 border-t border-white/10 font-mono">
              <span>
                Melhor chegada:{' '}
                <strong className="text-white">
                  {playerBestFinish ? `P${playerBestFinish}` : '--'}
                </strong>
              </span>
              <span>
                Etapas concluídas:{' '}
                <strong className="text-white">
                  {playerEntry?.positions.length ?? trackIds.length}/{totalStages}
                </strong>
              </span>
            </div>

            {playerEntry && playerEntry.positions.length > 0 && (
              <div className="flex flex-wrap gap-1.5 text-[11px] font-mono">
                {trackIds.map((tId, idx) => {
                  const pos = playerEntry.positions[idx];
                  const trackName = TRACK_THEMES[tId]?.name || tId;
                  return (
                    <span
                      key={tId}
                      className="px-2 py-1 rounded-lg bg-[#0b101b] border border-white/10 text-slate-300"
                    >
                      {idx + 1}. {trackName}:{' '}
                      <strong className={pos === 1 ? 'text-amber-300' : 'text-white'}>
                        {pos ? `P${pos}` : '--'}
                      </strong>
                    </span>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-[#080c15] border border-white/10 rounded-2xl p-4 sm:p-5 flex flex-col gap-3 tabular-nums">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base sm:text-lg font-black text-amber-400">
                Classificação Final
              </h2>
              <span className="text-xs font-mono text-slate-400 flex items-center gap-1">
                <Flag className="w-3.5 h-3.5" /> {standings.length} pilotos
              </span>
            </div>

            <div className="flex flex-col gap-1.5 overflow-y-auto max-h-[240px] pr-1">
              {standings.map((entry, idx) => {
                const isPlayer =
                  entry.characterId === playerCharId || entry.name.includes('(Você)');
                const entryTeam =
                  entry.teamName || resolveCharacterDef(entry.characterId).teamName;
                return (
                  <div
                    key={entry.characterId}
                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs ${
                      isPlayer
                        ? 'bg-emerald-950/60 border-amber-400 text-white font-bold'
                        : 'bg-[#0b101b] border-white/10 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono font-black text-amber-300 w-7 shrink-0">
                        P{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate">{entry.name.replace(' (Você)', '')}</div>
                        <div className="text-[10px] text-slate-400 truncate">{entryTeam}</div>
                      </div>
                    </div>
                    <span className="font-mono font-black text-amber-300 shrink-0">
                      {entry.points} pts
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer Action */}
        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={onBackToMenu}
            className="min-h-[48px] px-7 py-3 bg-gradient-to-r from-amber-400 to-emerald-400 hover:brightness-110 text-slate-950 font-display font-black text-sm sm:text-base rounded-xl flex items-center justify-center gap-2 shadow-xl transition-transform active:scale-95 whitespace-nowrap"
          >
            <Home className="w-5 h-5" /> {careerExtras?.ctaLabel || 'Voltar ao menu'}
          </button>
        </div>
      </div>
    </div>
  );
};
