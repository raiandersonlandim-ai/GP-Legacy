import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpRight,
  Award,
  Bell,
  Briefcase,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  CloudFog,
  CloudRain,
  Coins,
  Flag,
  Flame,
  Gauge,
  Globe,
  Handshake,
  MapPin,
  MessageCircle,
  MessageSquare,
  Mic,
  Minus,
  Newspaper,
  Palette,
  Play,
  Plus,
  RefreshCw,
  ShieldAlert,
  SkipForward,
  Sparkles,
  Sun,
  Sunset,
  Target,
  Trophy,
  TrendingUp,
  Users,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  CarCustomization,
  CareerCarUpgrades,
  CareerEventChoice,
  CareerSponsorDeal,
  ContractOffer,
  DriverAttributes,
  LeaderboardRegionId,
  LeaderboardScope,
  MyCareerSave,
  RankedLeaderboardRow,
} from '../types/game';
import {
  ATTRIBUTE_LABELS,
  CAREER_ACHIEVEMENTS,
  CAREER_CAR_UPGRADES,
  CAREER_SPONSORS,
  CAREER_TIERS,
  NegotiationDemandType,
  SIMULATOR_TRAINING_COST_BY_TIER,
  buildOfferFromScoutInvite,
  computeCareerAeroUpgradeLevel,
  computeOverallRating,
  formatCredits,
  getCarUpgradeCost,
  getCarUpgradeSummary,
  getCareerLevelTitle,
  getDriverFullName,
  getReputationRank,
  getTeamById,
  getTeamsForTier,
  getTierBaseRacePrize,
  getUnlockedSponsors,
  getXpForNextLevel,
  negotiateContractStep,
  sortConstructorStandings,
  sortDriverStandings,
} from '../data/myCareerData';
import { TRACK_THEMES } from '../game/trackBuilder';

import {
  LEADERBOARD_REGIONS,
  getRegionForCountryCode,
  getRegionLabel,
} from '../data/careerLeaderboard';

interface MyCareerHubProps {
  save: MyCareerSave;
  setupPreset: CarCustomization['setupPreset'];
  leaderboardRows: RankedLeaderboardRow[];
  leaderboardLoading?: boolean;
  isGuestUser?: boolean;
  onRefreshLeaderboard?: () => void;
  onSelectSetup: (preset: CarCustomization['setupPreset']) => void;
  onLaunchSession: (session: 'practice' | 'qualifying' | 'race') => void;
  onSimulatePractice: () => void;
  onAnswerEvent: (choice: CareerEventChoice) => void;
  onRequestPreRaceInterview?: () => void;
  onRequestEngineerBriefing?: () => void;
  onUpgradeAttribute: (key: keyof DriverAttributes) => void;
  onUpgradeCarPart?: (key: keyof CareerCarUpgrades) => void;
  onBuySimulatorTraining: () => void;
  onSelectSponsor?: (sponsor: CareerSponsorDeal) => void;
  onMarkNotificationsRead: () => void;
  onAcceptContractOffer: (offer: ContractOffer) => void;
  onRenewCurrentContract?: (offer: ContractOffer) => void;
  onOpenSeasonFinalScreen?: () => void;
  onOpenRivalSocial?: () => void;
  onOpenCustomizePilot: () => void;
  onBackMenu: () => void;
}

type HubTab = 'weekend' | 'attributes' | 'contracts' | 'standings' | 'ranking' | 'legacy';

export const MyCareerHub: React.FC<MyCareerHubProps> = ({
  save,
  setupPreset,
  leaderboardRows,
  leaderboardLoading = false,
  isGuestUser = false,
  onRefreshLeaderboard,
  onSelectSetup,
  onLaunchSession,
  onSimulatePractice,
  onAnswerEvent,
  onRequestPreRaceInterview,
  onRequestEngineerBriefing,
  onUpgradeAttribute,
  onUpgradeCarPart,
  onBuySimulatorTraining,
  onSelectSponsor,
  onMarkNotificationsRead,
  onAcceptContractOffer,
  onRenewCurrentContract,
  onOpenSeasonFinalScreen,
  onOpenRivalSocial,
  onOpenCustomizePilot,
  onBackMenu,
}) => {
  const [activeTab, setActiveTab] = useState<HubTab>('weekend');
  const [standingsSubTab, setStandingsSubTab] = useState<'drivers' | 'constructors' | 'calendar' | 'rivals'>('drivers');
  const [lbScope, setLbScope] = useState<LeaderboardScope>('world');
  const [lbRegion, setLbRegion] = useState<LeaderboardRegionId>(() =>
    getRegionForCountryCode(save.driver.countryCode || 'BRA')
  );
  const [lbSliceMode, setLbSliceMode] = useState<'all' | 'around_me' | 'top25'>('all');
  const playerRowRef = useRef<HTMLDivElement | null>(null);
  const [negotiatingDraft, setNegotiatingDraft] = useState<{
    offer: ContractOffer;
    patience: number;
    message: string;
    isMidSeasonRenewal?: boolean;
  } | null>(null);

  const tierInfo = CAREER_TIERS[save.tier];
  const team = getTeamById(save.contract.teamId);
  const fullName = getDriverFullName(save.driver);
  const ovr = computeOverallRating(save.attributes);
  const credits = save.credits || 0;
  const trainingCost = SIMULATOR_TRAINING_COST_BY_TIER[save.tier];
  const level = save.level || 1;
  const xp = save.xp || 0;
  const xpNext = save.xpToNextLevel || getXpForNextLevel(level);
  const xpPct = Math.min(100, Math.round((xp / Math.max(1, xpNext)) * 100));
  const levelTitle = getCareerLevelTitle(level);
  const repRank = getReputationRank(save.reputation);
  const activeSponsor = save.activeSponsor || CAREER_SPONSORS[0];
  const unlockedSponsorsCount = getUnlockedSponsors(save).length;
  const scoutInvites = save.scoutInvites || [];

  const trackId = save.calendarTrackIds[save.currentRoundIndex] || 'interlagos';
  const trackTheme = TRACK_THEMES[trackId] || TRACK_THEMES.interlagos;
  const sortedStandings = sortDriverStandings(save.driverStandings);
  const playerRow = sortedStandings.find((r) => r.isPlayer);
  const playerRank = sortedStandings.findIndex((r) => r.isPlayer) + 1 || 1;
  const playerPoints = playerRow?.points || 0;
  const playerWins = playerRow?.wins || 0;
  const playerPodiums = playerRow?.podiums || 0;
  const sortedConstructors = sortConstructorStandings(save.constructorStandings);
  const teamConstructorIndex = sortedConstructors.findIndex((c) => c.teamId === team.id);
  const teamConstructorRank = teamConstructorIndex >= 0 ? teamConstructorIndex + 1 : 1;
  const teamConstructorPts = teamConstructorIndex >= 0 ? sortedConstructors[teamConstructorIndex].points : playerPoints;
  const aeroUpgradeLevel = computeCareerAeroUpgradeLevel(save);
  const carUpgradeSummary = getCarUpgradeSummary(save);
  const unreadNotifs = (save.notifications || []).filter((n) => !n.read).length;
  const unreadRivalMsgs = (save.rivalMessages || []).filter((m) => !m.answered).length;
  const tierMaxCap = Math.min(99, 62 + tierInfo.order * 7 + Math.min(10, (save.seasonNumber - 1) * 2));

  const playerLbRow = useMemo(
    () => leaderboardRows.find((r) => r.isPlayer) || null,
    [leaderboardRows]
  );
  const playerRegion = getRegionForCountryCode(save.driver.countryCode || 'BRA');
  const playerRegionCount = useMemo(
    () => leaderboardRows.filter((r) => r.region === playerRegion).length,
    [leaderboardRows, playerRegion]
  );
  const filteredLeaderboardRows = useMemo(() => {
    const base =
      lbScope === 'regional'
        ? leaderboardRows.filter((r) => r.region === lbRegion)
        : leaderboardRows;
    if (lbSliceMode === 'top25') return base.slice(0, 25);
    if (lbSliceMode === 'around_me') {
      const pIdx = base.findIndex((r) => r.isPlayer);
      if (pIdx >= 0) {
        const start = Math.max(0, pIdx - 12);
        const end = Math.min(base.length, pIdx + 13);
        return base.slice(start, end);
      }
    }
    return base;
  }, [leaderboardRows, lbScope, lbRegion, lbSliceMode]);

  const weatherMeta =
    trackTheme.weather === 'rain'
      ? { label: 'Chuva Intensa', gripNote: 'Pista molhada · Pneus de Chuva', color: 'text-sky-300', Icon: CloudRain }
      : trackTheme.weather === 'fog'
      ? { label: 'Neblina Densa', gripNote: 'Visibilidade reduzida nas freadas', color: 'text-slate-200', Icon: CloudFog }
      : trackTheme.weather === 'sunset'
      ? { label: 'Entardecer', gripNote: 'Asfalto esfriando no fim da tarde', color: 'text-amber-300', Icon: Sunset }
      : { label: 'Tempo Firme', gripNote: 'Asfalto seco e aderência ideal', color: 'text-amber-300', Icon: Sun };
  const WeatherIcon = weatherMeta.Icon;

  const formatBestLap = (sec: number) => {
    if (!Number.isFinite(sec) || sec >= 9000) return '--:--.--';
    const mins = Math.floor(sec / 60);
    const rem = (sec % 60).toFixed(2).padStart(5, '0');
    return `${mins}:${rem}`;
  };

  const seatStatusLabel =
    playerRank <= save.contract.targetPosition && save.teamMorale >= 55
      ? { text: 'Assento Seguro', color: 'text-emerald-400' }
      : save.teamMorale >= 40
      ? { text: 'Em Observação', color: 'text-amber-300' }
      : { text: 'Sob Pressão', color: 'text-rose-400' };

  const startNegotiation = (offer: ContractOffer, isMidSeasonRenewal = false) => {
    setNegotiatingDraft({
      offer: { ...offer },
      patience: 100,
      message: `Mesa aberta com a diretoria da ${offer.teamName}. Faça suas exigências antes de assinar.`,
      isMidSeasonRenewal,
    });
  };

  const handleDemand = (demand: NegotiationDemandType) => {
    if (!negotiatingDraft) return;
    const res = negotiateContractStep(
      negotiatingDraft.offer,
      negotiatingDraft.patience,
      demand,
      save.reputation
    );
    setNegotiatingDraft({
      ...negotiatingDraft,
      offer: res.updatedOffer,
      patience: res.nextPatience,
      message: res.responseMessage,
    });
  };

  const buildCurrentRenewalOffer = (): ContractOffer => {
    const prize = getTierBaseRacePrize(team.tier);
    return {
      id: `offer_early_renew_${team.id}_s${save.seasonNumber}`,
      teamId: team.id,
      teamName: team.name,
      tier: team.tier,
      role: playerRank <= 2 ? 'Piloto Titular' : save.contract.role,
      seasons: 2,
      targetPosition: Math.max(1, Math.min(4, save.contract.targetPosition)),
      salaryLabel: team.baseSalaryLabel,
      carPerformance: team.performanceRating,
      reason: 'Extensão antecipada com a equipe atual mantendo a base técnica.',
      signingBonusCredits: Math.round(prize.win * 0.9),
      raceWinBonusCredits: save.contract.raceWinBonusCredits || prize.win,
      podiumBonusCredits: save.contract.podiumBonusCredits || prize.podium,
      clausesText: 'Renovação de vínculo mantendo meta de desempenho na temporada.',
    };
  };

  return (
    <div className="absolute inset-0 z-30 flex flex-col justify-between p-4 md:p-6 mobile-land:p-2 pointer-events-none select-none">
      {/* Subtle atmospheric left scrim so 3D showroom remains sharp on the right */}
      <div
        aria-hidden="true"
        className="fixed inset-0 -z-10 pointer-events-none bg-gradient-to-r from-[#050811]/72 via-[#050811]/18 to-transparent"
      />

      {/* Top Documentary Career Header Bar */}
      <header className="doc-panel-enter pointer-events-auto flex flex-wrap items-center justify-between gap-3 mobile-land:gap-2 bg-[#070b14]/84 backdrop-blur-xl border border-white/12 rounded-2xl mobile-land:rounded-xl px-4 py-3 mobile-land:px-3 mobile-land:py-1.5 shadow-2xl">
        <div className="flex items-center gap-3 mobile-land:gap-2 min-w-0">
          <button
            type="button"
            onClick={onBackMenu}
            className="min-h-[42px] sm:min-h-[38px] mobile-land:min-h-[34px] px-3.5 mobile-land:px-2.5 py-2 mobile-land:py-1 bg-[#0b101b] hover:bg-slate-800 border border-white/15 text-slate-200 text-xs font-semibold rounded-xl flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <ArrowLeft className="w-4 h-4 mobile-land:w-3.5 mobile-land:h-3.5 text-amber-400" /> Menu
          </button>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] mobile-land:text-[10px] font-mono uppercase tracking-wider text-cyan-300">
              <span>{tierInfo.shortName}</span>
              <span className="text-slate-600">·</span>
              <span>Temp. {save.seasonNumber}</span>
              <span className="text-slate-600">·</span>
              <span className="text-slate-300">{save.currentAge} anos</span>
              <span className="text-slate-600">·</span>
              <span className="text-slate-300">{save.driver.nationality}</span>
            </div>
            <div
              dir="ltr"
              className="font-editorial text-lg md:text-xl mobile-land:text-sm font-bold text-white truncate"
            >
              {fullName} <span className="font-mono text-amber-300">#{save.driver.carNumber}</span>{' '}
              <span className="text-slate-400 font-sans text-sm mobile-land:text-xs font-normal">
                — {team.name}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 mobile-land:gap-1.5 tabular-nums">
          <div className="bg-[#060912]/90 border border-white/12 px-3 py-1.5 mobile-land:px-2 mobile-land:py-1 rounded-xl flex items-center gap-2 mobile-land:gap-1.5">
            <Coins className="w-4 h-4 mobile-land:w-3.5 mobile-land:h-3.5 text-amber-400" />
            <div>
              <div className="text-[9px] font-mono uppercase text-slate-400 leading-none">Saldo</div>
              <div className="text-xs mobile-land:text-[11px] font-bold font-mono text-amber-300">
                {formatCredits(credits)}
              </div>
            </div>
          </div>

          <div className="text-right hidden sm:block mobile-land:hidden px-1">
            <div className="text-[10px] font-mono text-slate-400 uppercase">
              Nível {level} · {repRank.label}
            </div>
            <div className="text-xs font-bold text-amber-300 font-mono">
              P{playerRank} ({playerPoints} pts) · Rep {save.reputation} · Aero {aeroUpgradeLevel}/4
            </div>
          </div>

          {onOpenRivalSocial && (
            <button
              type="button"
              data-testid="hub-rival-social-btn"
              onClick={onOpenRivalSocial}
              className={`min-h-[40px] mobile-land:min-h-[34px] px-3.5 mobile-land:px-2.5 py-2 mobile-land:py-1 rounded-xl font-bold text-xs mobile-land:text-[11px] flex items-center gap-1.5 whitespace-nowrap shrink-0 border transition-colors ${
                unreadRivalMsgs > 0
                  ? 'bg-amber-400/18 hover:bg-amber-400/28 border-amber-400/60 text-amber-300'
                  : 'bg-[#0b101b] hover:bg-slate-800 border-white/15 text-slate-200'
              }`}
            >
              <MessageCircle className="w-4 h-4 mobile-land:w-3.5 mobile-land:h-3.5" />
              <span>
                Paddock Social{unreadRivalMsgs > 0 ? ` (${unreadRivalMsgs})` : ''}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenCustomizePilot}
            className="min-h-[40px] mobile-land:min-h-[34px] px-3.5 mobile-land:px-2.5 py-2 mobile-land:py-1 bg-[#0b101b] hover:bg-slate-800 border border-cyan-500/40 text-cyan-300 font-bold text-xs mobile-land:text-[11px] rounded-xl flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <Palette className="w-4 h-4 mobile-land:w-3.5 mobile-land:h-3.5" /> Personalizar Piloto
          </button>
        </div>
      </header>

      {/* Main Docked Left Workspace + Right 3D Team Showcase Spacer */}
      <div className="flex-1 flex flex-col lg:flex-row mobile-land:flex-row gap-4 mobile-land:gap-2.5 my-3 mobile-land:my-1.5 min-h-0">
        {/* Docked Documentary Paddock Dashboard */}
        <div className="doc-stagger-1 pointer-events-auto w-full lg:w-[740px] mobile-land:w-[min(66vw,580px)] mobile-land:flex-none bg-[#070b14]/84 backdrop-blur-xl border border-white/12 rounded-2xl p-4 md:p-5 mobile-land:p-2.5 flex flex-col gap-3 mobile-land:gap-2 shadow-2xl overflow-hidden">
          {/* Navigation Tabs */}
          <nav className="flex gap-1.5 mobile-land:gap-1 overflow-x-auto pb-2 border-b border-white/10 shrink-0">
            {[
              { id: 'weekend' as const, label: 'Painel Geral', icon: Flag },
              { id: 'attributes' as const, label: `Piloto (${save.skillPoints} PT)`, icon: TrendingUp },
              { id: 'contracts' as const, label: 'Contratos & Patrocínio', icon: Briefcase },
              { id: 'standings' as const, label: 'Campeonato & Rivais', icon: Trophy },
              {
                id: 'ranking' as const,
                label: playerLbRow ? `Ranking #${playerLbRow.worldRank}` : 'Ranking',
                icon: Globe,
              },
              {
                id: 'legacy' as const,
                label: unreadNotifs > 0 ? `Arquivo (${unreadNotifs})` : 'Arquivo & Notif.',
                icon: Newspaper,
              },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[38px] mobile-land:min-h-[32px] px-3 mobile-land:px-2.5 py-1.5 mobile-land:py-1 rounded-xl text-xs mobile-land:text-[11px] font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all ${
                    active
                      ? 'bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 font-extrabold shadow'
                      : 'bg-[#0b101b]/90 text-slate-300 hover:bg-slate-800 border border-white/5'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Scrollable Body */}
          <div key={activeTab} className="doc-panel-enter flex-1 overflow-y-auto pr-1 space-y-3.5 mobile-land:space-y-2.5">
            {/* TAB 1: SPORTS DOCUMENTARY OVERVIEW DASHBOARD */}
            {activeTab === 'weekend' && (
              <>
                {save.seasonSummaryPending ? (
                  <div className="bg-[#090e1a]/90 border border-amber-400/50 rounded-2xl p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="font-mono text-[10px] tracking-[0.2em] text-amber-400 uppercase">
                          Fim de Temporada · Balanço Oficial
                        </div>
                        <h2 className="font-editorial text-2xl font-bold text-white mt-0.5">
                          Temporada {save.seasonNumber} Concluída ({tierInfo.shortName})
                        </h2>
                        <div className="text-xs text-slate-300 mt-1">
                          Campeão Pilotos:{' '}
                          <strong className="text-amber-300">{sortedStandings[0]?.name || fullName}</strong>
                          <span className="text-slate-600 mx-1.5">·</span>
                          Construtores:{' '}
                          <strong className="text-cyan-300">{sortedConstructors[0]?.teamName || team.name}</strong>
                        </div>
                      </div>
                      {onOpenSeasonFinalScreen ? (
                        <button
                          type="button"
                          onClick={onOpenSeasonFinalScreen}
                          className="min-h-[40px] px-3.5 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-black text-xs rounded-xl flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow"
                        >
                          <Trophy className="w-4 h-4" />
                          <span>Tela do Campeão</span>
                        </button>
                      ) : (
                        <Trophy className="w-9 h-9 text-amber-400 shrink-0" />
                      )}
                    </div>

                    {playerRank <= 3 && (
                      <div className="bg-amber-400/10 border border-amber-400/45 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-amber-300 flex items-center gap-1.5">
                          <Award className="w-4 h-4 shrink-0" />
                          {playerRank === 1
                            ? `Título conquistado na ${tierInfo.shortName}! Troféu de Campeão desbloqueado.`
                            : `Pódio final no campeonato (P${playerRank})! Troféu Top 3 desbloqueado.`}
                        </span>
                        <span className="font-mono text-amber-200 font-bold shrink-0">TOP 3</span>
                      </div>
                    )}

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 tabular-nums">
                      <div className="bg-[#060912] border border-white/10 rounded-xl p-3">
                        <div className="text-[10px] font-mono text-slate-400 uppercase">Posição Final</div>
                        <div className="text-xl font-black font-mono text-amber-300 mt-0.5">P{playerRank}</div>
                      </div>
                      <div className="bg-[#060912] border border-white/10 rounded-xl p-3">
                        <div className="text-[10px] font-mono text-slate-400 uppercase">Pontos</div>
                        <div className="text-xl font-black font-mono text-white mt-0.5">
                          {playerPoints} pts
                        </div>
                      </div>
                      <div className="bg-[#060912] border border-white/10 rounded-xl p-3">
                        <div className="text-[10px] font-mono text-slate-400 uppercase">Vitórias / Pódios</div>
                        <div className="text-xl font-black font-mono text-emerald-400 mt-0.5">
                          {playerWins}V / {playerPodiums}P
                        </div>
                      </div>
                      <div className="bg-[#060912] border border-white/10 rounded-xl p-3">
                        <div className="text-[10px] font-mono text-slate-400 uppercase">Prêmios da Temp.</div>
                        <div className="text-xs font-black font-mono text-cyan-300 mt-1">
                          {save.seasonResults.filter((r) => r.poleEarned).length} Pole ·{' '}
                          {save.seasonResults.filter((r) => r.fastestLap).length} VR ·{' '}
                          {save.seasonResults.filter((r) => r.driverOfTheDay).length} PD
                        </div>
                      </div>
                    </div>

                    <div>
                      <h3 className="font-mono text-xs font-bold text-cyan-300 uppercase tracking-wider mb-2">
                        Negociação de Contratos · Temporada {save.seasonNumber + 1}
                      </h3>
                      <div className="space-y-2.5">
                        {save.pendingOffers.map((offer) => {
                          const offerTier = CAREER_TIERS[offer.tier];
                          return (
                            <div
                              key={offer.id}
                              className={`bg-[#060912] border rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                                offer.isRivalPoach
                                  ? 'border-emerald-400/60'
                                  : 'border-white/10'
                              }`}
                            >
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] font-bold uppercase text-emerald-400">
                                  <span>{offerTier.shortName}</span>
                                  <span className="text-slate-600">·</span>
                                  <span>{offer.role}</span>
                                  <span className="text-slate-600">·</span>
                                  <span>{offer.seasons} Temp.</span>
                                  <span className="text-slate-600">·</span>
                                  <span>Carro {offer.carPerformance}/100</span>
                                </div>
                                <div className="font-editorial text-lg font-bold text-white">
                                  {offer.teamName}
                                </div>
                                {(offer.manufacturer || offer.engineSupplier) && (
                                  <div className="text-[11px] font-semibold text-cyan-300">
                                    Fabricante: {offer.manufacturer || 'Independente'} · Motor: {offer.engineSupplier || 'Padrão'}
                                  </div>
                                )}
                                <div className="text-xs text-slate-300">{offer.reason}</div>
                                <div className="text-[11px] font-mono text-amber-300 tabular-nums">
                                  Meta: P{offer.targetPosition} · {offer.salaryLabel}
                                  {offer.signingBonusCredits ? ` · Luvas +${formatCredits(offer.signingBonusCredits)}` : ''}
                                  {offer.raceWinBonusCredits ? ` · Vit. +${formatCredits(offer.raceWinBonusCredits)}` : ''}
                                </div>
                                {offer.clausesText && (
                                  <div className="text-[11px] text-slate-400">{offer.clausesText}</div>
                                )}
                              </div>

                              <div className="flex sm:flex-col gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => startNegotiation(offer, false)}
                                  className="min-h-[40px] px-3.5 py-2 bg-slate-900 hover:bg-slate-800 border border-cyan-500/40 text-cyan-300 font-bold text-xs uppercase rounded-xl flex items-center justify-center gap-1.5 whitespace-nowrap"
                                >
                                  <Handshake className="w-3.5 h-3.5" /> Negociar Termos
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onAcceptContractOffer(offer)}
                                  className="min-h-[40px] px-4 py-2 bg-gradient-to-r from-cyan-400 to-emerald-400 hover:brightness-110 text-slate-950 font-black text-xs uppercase rounded-xl flex items-center justify-center gap-1.5 whitespace-nowrap"
                                >
                                  <Check className="w-4 h-4 stroke-[3]" /> Assinar Contrato
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Interactive Between-Race Event */}
                    {save.pendingEvent && (
                      <div className="bg-[#09101f]/92 border border-cyan-400/50 rounded-2xl p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-mono text-[10px] font-bold tracking-widest text-cyan-400 uppercase flex items-center gap-1.5">
                              <MessageSquare className="w-3.5 h-3.5" /> {save.pendingEvent.role}
                            </div>
                            <h3 className="font-editorial text-lg font-bold text-white mt-0.5">
                              {save.pendingEvent.title}
                            </h3>
                            <div className="text-[11px] font-semibold text-slate-400">
                              {save.pendingEvent.speaker}
                            </div>
                          </div>
                        </div>

                        <p className="text-xs text-slate-200 leading-relaxed bg-[#050811]/90 border border-white/10 rounded-xl p-3 italic">
                          &ldquo;{save.pendingEvent.prompt}&rdquo;
                        </p>

                        <div className="grid grid-cols-1 gap-2">
                          {save.pendingEvent.choices.map((ch, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => onAnswerEvent(ch)}
                              className="w-full text-left px-3.5 py-2.5 bg-[#060912] hover:bg-slate-800 border border-white/10 hover:border-cyan-400 rounded-xl text-xs font-bold text-slate-100 flex items-center justify-between gap-2 transition-all"
                            >
                              <span>{ch.label}</span>
                              <span className="text-[10px] font-mono text-emerald-400 shrink-0 tabular-nums">
                                +{ch.reputationDelta} Rep
                                {ch.xpBonus ? ` · +${ch.xpBonus} PT` : ''}
                                {ch.creditsDelta ? ` · +${formatCredits(ch.creditsDelta)}` : ''}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* ROW 1: PILOTO · EQUIPE · CONTRATO */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mobile-land:gap-2 tabular-nums">
                      {/* Card 1: Piloto */}
                      <div className="bg-[#090e1a]/92 border border-white/12 rounded-2xl p-3.5 mobile-land:p-2.5 flex flex-col justify-between gap-2.5 shadow-lg">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className="w-10 h-10 mobile-land:w-8 mobile-land:h-8 rounded-xl border border-white/25 flex flex-col items-center justify-center shrink-0 font-mono text-xs font-black"
                              style={{
                                background: `linear-gradient(135deg, ${save.driver.helmet.baseColor}42, ${save.driver.suit.primaryColor}68)`,
                                borderColor: `${save.driver.helmet.baseColor}99`,
                              }}
                            >
                              <span className="text-white">#{save.driver.carNumber}</span>
                            </div>
                            <div className="min-w-0">
                              <div className="font-mono text-[10px] uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                                <span>Piloto · OVR {ovr}</span>
                                <span className="inline-flex items-center gap-0.5">
                                  {(save.driver.flagColors || ['#16a34a', '#facc15', '#1e3a8a']).map((fc, i) => (
                                    <span key={i} className="w-2 h-1.5 rounded-xs" style={{ backgroundColor: fc }} />
                                  ))}
                                </span>
                              </div>
                              <div dir="ltr" className="font-editorial text-base mobile-land:text-sm font-bold text-white truncate">
                                {fullName}
                              </div>
                              <div className="text-[11px] text-slate-400 truncate">
                                {save.driver.nationality} · {save.currentAge} anos
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={onOpenCustomizePilot}
                              title="Editar Piloto em 3D"
                              className="p-1.5 rounded-lg bg-[#060912] hover:bg-slate-800 border border-white/10 text-slate-300 hover:text-amber-300 transition-colors"
                            >
                              <Palette className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setActiveTab('attributes')}
                              title="Abrir Perfil e Evolução"
                              className="p-1.5 rounded-lg bg-[#060912] hover:bg-slate-800 border border-white/10 text-slate-300 hover:text-cyan-300 transition-colors"
                            >
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="space-y-1 pt-1 border-t border-white/10">
                          <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                            <span>Nv. {level} · {levelTitle}</span>
                            <span className="text-cyan-300">
                              {xp}/{xpNext} XP
                            </span>
                          </div>
                          <div className="h-1.5 bg-[#050811] rounded-full overflow-hidden border border-white/10">
                            <div
                              className="h-full bg-gradient-to-r from-amber-400 to-cyan-400"
                              style={{ width: `${xpPct}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Card 2: Equipe */}
                      <div className="bg-[#090e1a]/92 border border-white/12 rounded-2xl p-3.5 mobile-land:p-2.5 flex flex-col justify-between gap-2 relative overflow-hidden shadow-lg">
                        <div
                          aria-hidden="true"
                          className="absolute inset-x-0 top-0 h-[2px]"
                          style={{ backgroundColor: team.primaryColor }}
                        />
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                              Equipe Atual · {tierInfo.shortName}
                            </div>
                            <div className="font-editorial text-base mobile-land:text-sm font-bold text-white truncate mt-0.5">
                              {team.name}
                            </div>
                            <div className="text-[11px] text-slate-300 truncate">
                              {save.contract.manufacturer || team.manufacturer || 'Chassi Oficial'} ·{' '}
                              {save.contract.engineSupplier || team.engineSupplier || 'Motor Oficial'}
                            </div>
                          </div>

                          <div
                            className="w-7 h-7 rounded-lg border border-white/20 shrink-0"
                            style={{
                              background: `linear-gradient(135deg, ${team.primaryColor}, ${team.secondaryColor})`,
                            }}
                            title={`Pintura ${team.name}`}
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/10 text-[11px]">
                          <div className="truncate">
                            <span className="text-slate-400">Parceiro: </span>
                            <span className="font-semibold text-white">{team.teammateName}</span>
                          </div>
                          <div className="text-right truncate">
                            <span className="text-slate-400">Moral: </span>
                            <span className="font-mono font-bold text-emerald-400">{save.teamMorale}%</span>
                          </div>
                        </div>
                      </div>

                      {/* Card 3: Contrato */}
                      <button
                        type="button"
                        onClick={() => setActiveTab('contracts')}
                        className="text-left bg-[#090e1a]/92 hover:bg-[#0c1324] border border-white/12 hover:border-amber-400/45 rounded-2xl p-3.5 mobile-land:p-2.5 flex flex-col justify-between gap-2 transition-colors shadow-lg"
                      >
                        <div className="flex items-start justify-between gap-2 w-full">
                          <div className="min-w-0">
                            <div className="font-mono text-[10px] uppercase tracking-wider text-amber-300">
                              Contrato · {save.contract.seasonsRemaining} Temp. rest.
                            </div>
                            <div className="text-sm mobile-land:text-xs font-bold text-white truncate mt-0.5">
                              {save.contract.role}
                            </div>
                            <div className={`text-[11px] font-mono font-semibold mt-0.5 ${seatStatusLabel.color}`}>
                              Meta P{save.contract.targetPosition} · {seatStatusLabel.text}
                            </div>
                          </div>
                          <Briefcase className="w-4 h-4 text-amber-400 shrink-0" />
                        </div>

                        <div className="w-full pt-2 border-t border-white/10 flex items-center justify-between text-[11px] font-mono text-slate-300">
                          <span className="truncate">{save.contract.salaryLabel}</span>
                          <span className="text-emerald-400 shrink-0">
                            +{formatCredits(save.contract.raceWinBonusCredits || getTierBaseRacePrize(save.tier).win)}/Vit
                          </span>
                        </div>
                      </button>
                    </div>

                    {/* ROW 2: PONTOS & POSIÇÃO NO CAMPEONATO · UPGRADES · PATROCINADORES */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mobile-land:gap-2 tabular-nums">
                      {/* Card 4: Pontos e Posição no Campeonato */}
                      <button
                        type="button"
                        onClick={() => setActiveTab('standings')}
                        className="text-left bg-[#090e1a]/92 hover:bg-[#0c1324] border border-white/12 hover:border-amber-400/45 rounded-2xl p-3.5 mobile-land:p-2.5 transition-colors flex flex-col justify-between gap-2 shadow-lg"
                      >
                        <div className="flex items-center justify-between text-[10px] font-mono uppercase text-slate-400">
                          <span>Campeonato · Pilotos &amp; Constr.</span>
                          <Trophy className="w-3.5 h-3.5 text-amber-400" />
                        </div>
                        <div className="flex items-baseline justify-between gap-2">
                          <div>
                            <span className="font-display text-2xl mobile-land:text-lg font-black text-amber-300">
                              P{playerRank}
                            </span>
                            <span className="text-[11px] text-slate-400 ml-1.5">Pilotos</span>
                          </div>
                          <span className="font-mono text-sm font-black text-white">
                            {playerPoints} pts
                          </span>
                        </div>
                        <div className="pt-1.5 border-t border-white/10 flex items-center justify-between text-[11px] font-mono text-slate-300">
                          <span>{playerWins}V · {playerPodiums} Pódios</span>
                          <span className="text-cyan-300">Constr. #{teamConstructorRank} ({teamConstructorPts})</span>
                        </div>
                      </button>

                      {/* Card 5: Upgrades (Carro & Habilidades) */}
                      <button
                        type="button"
                        onClick={() => setActiveTab('attributes')}
                        className="text-left bg-[#090e1a]/92 hover:bg-[#0c1324] border border-white/12 hover:border-emerald-400/45 rounded-2xl p-3.5 mobile-land:p-2.5 transition-colors flex flex-col justify-between gap-2 shadow-lg"
                      >
                        <div className="flex items-center justify-between text-[10px] font-mono uppercase text-slate-400">
                          <span>Upgrades &amp; Evolução</span>
                          <Wrench className="w-3.5 h-3.5 text-emerald-400" />
                        </div>
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-mono text-lg mobile-land:text-sm font-black text-emerald-400">
                            Carro {carUpgradeSummary.effectivePerformance}/99
                          </span>
                          <span className="font-mono text-xs font-bold text-cyan-300">
                            {save.skillPoints} PT disp.
                          </span>
                        </div>
                        <div className="space-y-1">
                          <div className="h-1.5 bg-[#050811] rounded-full overflow-hidden border border-white/10">
                            <div
                              className="h-full bg-gradient-to-r from-emerald-400 to-cyan-400"
                              style={{ width: `${Math.round((carUpgradeSummary.totalInstalled / carUpgradeSummary.maxTotal) * 100)}%` }}
                            />
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono truncate">
                            Peças {carUpgradeSummary.totalInstalled}/{carUpgradeSummary.maxTotal} · Aero 3D {aeroUpgradeLevel}/4
                          </div>
                        </div>
                      </button>

                      {/* Card 6: Patrocinadores */}
                      <button
                        type="button"
                        onClick={() => setActiveTab('contracts')}
                        className="text-left bg-[#090e1a]/92 hover:bg-[#0c1324] border border-white/12 hover:border-cyan-400/45 rounded-2xl p-3.5 mobile-land:p-2.5 transition-colors flex flex-col justify-between gap-2 relative overflow-hidden shadow-lg"
                      >
                        <div
                          aria-hidden="true"
                          className="absolute inset-x-0 top-0 h-[2px]"
                          style={{ backgroundColor: activeSponsor.accentColor }}
                        />
                        <div className="flex items-center justify-between text-[10px] font-mono uppercase text-slate-400">
                          <span>Patrocinadores</span>
                          <span className="text-[10px] font-mono text-cyan-300">
                            {unlockedSponsorsCount}/{CAREER_SPONSORS.length} disp.
                          </span>
                        </div>
                        <div className="font-editorial text-base mobile-land:text-sm font-bold text-white truncate">
                          {activeSponsor.name}
                        </div>
                        <div className="pt-1.5 border-t border-white/10 flex items-center justify-between text-[11px] font-mono">
                          <span className="text-emerald-400">+{formatCredits(activeSponsor.raceBonusCredits)}/GP</span>
                          <span className="text-amber-300">+{activeSponsor.reputationBonusPct}% Rep</span>
                        </div>
                      </button>
                    </div>

                    {/* ROW 3: FEATURED CARD — PRÓXIMA CORRIDA (PISTA E CLIMA) */}
                    <div className="relative rounded-2xl overflow-hidden border border-white/14 bg-[#080d18]/94 p-4 mobile-land:p-3 space-y-3.5 mobile-land:space-y-2 shadow-xl">
                      {/* Atmospheric blurred circuit tint */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute -top-12 -right-12 w-56 h-56 rounded-full blur-3xl opacity-20"
                        style={{ backgroundColor: trackTheme.skyColor || '#0284c7' }}
                      />

                      <div className="relative z-10 flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-3 mobile-land:pb-2">
                        <div className="min-w-0">
                          <div className="font-mono text-[10px] font-bold tracking-[0.2em] text-amber-400 uppercase">
                            Próxima Corrida · Etapa {save.currentRoundIndex + 1}/{save.calendarTrackIds.length} ·{' '}
                            {tierInfo.shortName}
                          </div>
                          <h2 className="font-editorial text-2xl sm:text-3xl mobile-land:text-lg font-bold text-white mt-0.5 leading-tight">
                            GP de {trackTheme.name}
                          </h2>
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs mobile-land:text-[11px] text-slate-300 mt-1">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                              {trackTheme.country}
                            </span>
                            <span className="text-slate-600">·</span>
                            <span className={`inline-flex items-center gap-1 font-semibold ${weatherMeta.color}`}>
                              <WeatherIcon className="w-3.5 h-3.5 shrink-0" />
                              {weatherMeta.label}
                            </span>
                            <span className="text-slate-600 hidden sm:inline">·</span>
                            <span className="text-slate-400 hidden sm:inline">{weatherMeta.gripNote}</span>
                            <span className="text-slate-600">·</span>
                            <span className="font-mono tabular-nums">
                              {trackTheme.lengthKm != null ? `${trackTheme.lengthKm.toFixed(2)} km · ` : ''}
                              {trackTheme.turns != null ? `${trackTheme.turns} curvas · ` : ''}
                              {tierInfo.lapsPerRace} Voltas
                            </span>
                          </div>
                        </div>

                        <div className="text-right tabular-nums bg-[#050811]/90 border border-white/10 px-3 py-2 rounded-xl shrink-0">
                          <div className="text-[10px] font-mono text-slate-400 uppercase">Grid / Meta</div>
                          <div className="text-xs sm:text-sm font-bold font-mono text-cyan-300 mt-0.5">
                            {save.currentSession === 'race' ? `Largada P${save.qualifyingGridPos}` : 'A definir'} · Meta P{save.contract.targetPosition}
                          </div>
                        </div>
                      </div>

                      {/* Weekend Progression Stepper */}
                      <div className="relative z-10 grid grid-cols-3 gap-2">
                        {[
                          {
                            id: 'practice' as const,
                            step: '1. Treino Livre',
                            done: save.practiceCompleted,
                            desc: '1 volta rápida (+1 PT · +CR)',
                          },
                          {
                            id: 'qualifying' as const,
                            step: '2. Classificação',
                            done: save.currentSession === 'race',
                            desc: 'Defina sua posição oficial',
                          },
                          {
                            id: 'race' as const,
                            step: '3. Corrida Oficial',
                            done: false,
                            desc: `${tierInfo.lapsPerRace} voltas · Pontos & Prêmio`,
                          },
                        ].map((s) => {
                          const isCurrent = save.currentSession === s.id;
                          return (
                            <div
                              key={s.id}
                              className={`p-2.5 mobile-land:p-2 rounded-xl border transition-colors ${
                                isCurrent
                                  ? 'bg-cyan-950/45 border-cyan-400 text-white'
                                  : s.done
                                  ? 'bg-emerald-950/35 border-emerald-500/45 text-emerald-200'
                                  : 'bg-[#050811]/85 border-white/10 text-slate-400'
                              }`}
                            >
                              <div className="text-[11px] font-bold uppercase flex items-center justify-between gap-1">
                                <span className="truncate">{s.step}</span>
                                {s.done && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                              </div>
                              <div className="text-[10px] opacity-85 mt-0.5 line-clamp-1">{s.desc}</div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Car Setup Preset Selector */}
                      <div className="relative z-10">
                        <div className="text-[10px] font-mono font-bold text-slate-400 uppercase mb-1.5 flex items-center gap-1.5">
                          <Wrench className="w-3.5 h-3.5 text-amber-400" /> Acerto do Carro (Setup)
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          {(
                            [
                              { id: 'balanced', label: 'Equilibrado', desc: 'Reta & Curvas' },
                              { id: 'top_speed', label: 'Vel. Máxima', desc: '+Reta / -Asa' },
                              { id: 'downforce', label: 'Pressão Aero', desc: '+Curvas & Chuva' },
                            ] as const
                          ).map((preset) => (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => onSelectSetup(preset.id)}
                              className={`py-2 px-2.5 mobile-land:py-1.5 rounded-xl border text-left transition-all ${
                                setupPreset === preset.id
                                  ? 'bg-amber-400/16 border-amber-400 text-white'
                                  : 'bg-[#050811]/85 border-white/10 text-slate-400 hover:border-white/25'
                              }`}
                            >
                              <div className="text-xs mobile-land:text-[11px] font-bold uppercase">{preset.label}</div>
                              <div className="text-[10px] opacity-80">{preset.desc}</div>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Primary Launch Actions */}
                      <div className="relative z-10 flex flex-wrap gap-2 pt-0.5">
                        {save.currentSession === 'practice' && (
                          <>
                            <button
                              type="button"
                              onClick={() => onLaunchSession('practice')}
                              className="flex-1 min-w-[210px] py-3 px-5 mobile-land:py-2 bg-gradient-to-r from-cyan-400 to-emerald-400 hover:brightness-110 text-slate-950 font-display font-black text-xs sm:text-sm uppercase rounded-xl flex items-center justify-center gap-2 shadow-xl transition-transform active:scale-95"
                            >
                              <Play className="w-4 h-4 fill-current" /> Entrar na Pista — Treino Livre
                            </button>
                            <button
                              type="button"
                              onClick={onSimulatePractice}
                              className="py-3 px-4 mobile-land:py-2 bg-[#060912] hover:bg-slate-800 border border-white/15 text-slate-200 font-bold text-xs uppercase rounded-xl flex items-center gap-1.5 whitespace-nowrap transition-colors"
                            >
                              <SkipForward className="w-4 h-4 text-cyan-400" /> Ir à Classificação
                            </button>
                          </>
                        )}

                        {save.currentSession === 'qualifying' && (
                          <button
                            type="button"
                            onClick={() => onLaunchSession('qualifying')}
                            className="w-full py-3.5 px-5 mobile-land:py-2.5 bg-gradient-to-r from-amber-400 to-yellow-300 hover:brightness-110 text-slate-950 font-display font-black text-sm sm:text-base uppercase rounded-xl flex items-center justify-center gap-2 shadow-xl transition-transform active:scale-95"
                          >
                            <Gauge className="w-5 h-5" /> Disputar Classificação Oficial (Grid)
                          </button>
                        )}

                        {save.currentSession === 'race' && (
                          <button
                            type="button"
                            onClick={() => onLaunchSession('race')}
                            className="w-full py-3.5 px-5 mobile-land:py-2.5 bg-gradient-to-r from-emerald-400 via-yellow-400 to-amber-400 hover:brightness-110 text-slate-950 font-display font-black text-sm sm:text-base uppercase rounded-xl flex items-center justify-center gap-2 shadow-xl transition-transform active:scale-95"
                          >
                            <Flag className="w-5 h-5" /> Largar em P{save.qualifyingGridPos} — Corrida do GP!
                          </button>
                        )}

                        {!save.pendingEvent &&
                          save.preRaceInterviewDoneRound !== save.currentRoundIndex &&
                          onRequestPreRaceInterview && (
                            <button
                              type="button"
                              onClick={onRequestPreRaceInterview}
                              className="flex-1 min-w-[190px] min-h-[38px] py-2 px-3.5 bg-[#060912] hover:bg-slate-800 border border-cyan-500/35 text-cyan-300 font-bold text-xs uppercase rounded-xl flex items-center justify-center gap-2 transition-colors"
                            >
                              <Mic className="w-4 h-4" /> Entrevista à Imprensa (+Rep)
                            </button>
                          )}
                        {!save.pendingEvent && onRequestEngineerBriefing && (
                          <button
                            type="button"
                            onClick={onRequestEngineerBriefing}
                            className="flex-1 min-w-[190px] min-h-[38px] py-2 px-3.5 bg-[#060912] hover:bg-slate-800 border border-emerald-500/35 text-emerald-300 font-bold text-xs uppercase rounded-xl flex items-center justify-center gap-2 transition-colors"
                          >
                            <MessageSquare className="w-4 h-4" /> Briefing Engenheiro (+PT)
                          </button>
                        )}
                      </div>
                    </div>

                    {/* ROW 4: SEASON OBJECTIVES */}
                    <div className="bg-[#090e1a]/88 border border-white/12 rounded-2xl p-4 mobile-land:p-3 space-y-2.5">
                      <div className="font-mono text-[11px] font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                        <Target className="w-4 h-4" /> Objetivos &amp; Metas da Temporada {save.seasonNumber}
                      </div>
                      <div className="space-y-2 tabular-nums">
                        {(save.seasonObjectives || []).map((obj) => {
                          const pct = Math.min(100, Math.round((obj.currentValue / Math.max(1, obj.targetValue)) * 100));
                          return (
                            <div
                              key={obj.id}
                              className={`p-3 rounded-xl border ${
                                obj.completed
                                  ? 'bg-emerald-950/30 border-emerald-500/50'
                                  : 'bg-[#060912]/90 border-white/10'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span className="font-bold text-white flex items-center gap-1.5">
                                  {obj.completed && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                                  {obj.title}
                                </span>
                                <span className="font-mono text-amber-300 font-bold">
                                  {Math.min(obj.currentValue, obj.targetValue)}/{obj.targetValue}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-400 mt-0.5">{obj.description}</div>
                              <div className="mt-2 flex items-center gap-3">
                                <div className="flex-1 h-1.5 bg-slate-900 rounded-full overflow-hidden">
                                  <div
                                    className={`h-full ${obj.completed ? 'bg-emerald-400' : 'bg-cyan-400'}`}
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                                <span className="text-[10px] font-mono text-amber-300 whitespace-nowrap">
                                  +{formatCredits(obj.rewardCredits)} · +{obj.rewardSkillPoints} PT
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}
              </>
            )}

            {/* TAB 2: PILOT PROFILE, ATTRIBUTES, TRAINING & ACHIEVEMENTS */}
            {activeTab === 'attributes' && (
              <div className="space-y-4">
                <div className="bg-[#090e1a]/90 border border-white/12 rounded-2xl p-4 space-y-3 tabular-nums">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <div className="text-[10px] font-mono text-slate-400 uppercase">Piloto</div>
                      <div dir="ltr" className="text-sm font-bold text-white truncate">{fullName}</div>
                      <div dir="ltr" className="text-[11px] text-slate-400">#{save.driver.carNumber} · {save.driver.nickname}</div>
                    </div>
                    <div>
                      <div className="text-[10px] font-mono text-slate-400 uppercase">Overall / Teto</div>
                      <div className="text-sm font-black font-mono text-cyan-300">{ovr} / {tierMaxCap}</div>
                      <div className="text-[11px] text-slate-400">Rep. {save.reputation} ({repRank.label})</div>
                    </div>
                    <div>
                      <div className="text-[10px] font-mono text-slate-400 uppercase">Saldo Atual</div>
                      <div className="text-sm font-black font-mono text-amber-300">{formatCredits(credits)}</div>
                      <div className="text-[11px] text-slate-400">Acumulado {formatCredits(save.totalEarningsCredits || credits)}</div>
                    </div>
                    <div>
                      <div className="text-[10px] font-mono text-slate-400 uppercase">Evolução</div>
                      <div className="text-sm font-black font-mono text-emerald-400">{save.skillPoints} PT</div>
                      <div className="text-[11px] text-slate-400">{save.currentAge} anos</div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-white/10 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-white flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                        Nível {level} · {levelTitle}
                      </span>
                      <span className="font-mono text-cyan-300">
                        {xp} / {xpNext} XP (+1 PT ao subir)
                      </span>
                    </div>
                    <div className="h-2 bg-[#050811] rounded-full overflow-hidden border border-white/10">
                      <div
                        className="h-full bg-gradient-to-r from-amber-400 to-cyan-400"
                        style={{ width: `${xpPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Car Development Upgrades Section */}
                {onUpgradeCarPart && (
                  <div className="bg-[#090e1a]/90 border border-emerald-500/35 rounded-2xl p-4 space-y-3 tabular-nums">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-emerald-400 uppercase flex items-center gap-1.5 font-mono">
                          <Wrench className="w-4 h-4" /> Desenvolvimento do Carro ({carUpgradeSummary.totalInstalled}/{carUpgradeSummary.maxTotal})
                        </div>
                        <div className="text-[11px] text-slate-300 mt-0.5">
                          Desempenho atual: <strong className="text-white">{carUpgradeSummary.effectivePerformance}/99</strong> · Pacote Aero 3D: <strong className="text-cyan-300">{aeroUpgradeLevel}/4</strong>
                        </div>
                      </div>
                      <div className="text-xs font-mono font-bold text-amber-300">
                        Saldo: {formatCredits(credits)}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {CAREER_CAR_UPGRADES.map((part) => {
                        const lvl = carUpgradeSummary.upgrades[part.key];
                        const isMax = lvl >= 4;
                        const cost = isMax ? 0 : getCarUpgradeCost(save.tier, part.key, lvl);
                        const canBuy = !isMax && credits >= cost;
                        return (
                          <div
                            key={part.key}
                            className="bg-[#060912] border border-white/10 rounded-xl p-3 flex flex-col justify-between gap-2"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="text-xs font-bold text-white uppercase">{part.label}</div>
                                <div className="text-[11px] text-slate-400 mt-0.5">{part.desc}</div>
                                <div className="text-[10px] font-mono text-emerald-300 mt-1">{part.impactLabel}</div>
                              </div>
                              <span className="font-mono text-sm font-black text-amber-300 shrink-0">
                                Nv {lvl}/4
                              </span>
                            </div>

                            <div className="flex items-center gap-2 pt-1">
                              <div className="flex-1 grid grid-cols-4 gap-1">
                                {[1, 2, 3, 4].map((step) => (
                                  <div
                                    key={step}
                                    className={`h-1.5 rounded-full ${
                                      lvl >= step ? 'bg-emerald-400' : 'bg-slate-800'
                                    }`}
                                  />
                                ))}
                              </div>
                              <button
                                type="button"
                                disabled={!canBuy}
                                onClick={() => onUpgradeCarPart(part.key)}
                                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black uppercase whitespace-nowrap ${
                                  isMax
                                    ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/40 cursor-default'
                                    : canBuy
                                    ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950'
                                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                                }`}
                              >
                                {isMax ? 'Máximo' : `Evoluir (${formatCredits(cost)})`}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Invest Credits in Simulator Training */}
                <div className="bg-[#090e1a]/90 border border-cyan-500/40 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-cyan-300 uppercase flex items-center gap-1.5 font-mono">
                      <Zap className="w-4 h-4 text-amber-400" /> Sessão Intensiva no Simulador
                    </div>
                    <div className="text-[11px] text-slate-300 mt-0.5">
                      Invista parte dos seus prêmios para ganhar +1 Ponto de Evolução e +8% Moral da Equipe.
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={credits < trainingCost}
                    onClick={onBuySimulatorTraining}
                    className={`px-4 py-2.5 rounded-xl font-black text-xs uppercase whitespace-nowrap flex items-center gap-1.5 ${
                      credits >= trainingCost
                        ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <Coins className="w-3.5 h-3.5" /> Treinar ({formatCredits(trainingCost)})
                  </button>
                </div>

                {/* Driver Attributes Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {ATTRIBUTE_LABELS.map((attr) => {
                    const value = save.attributes[attr.key];
                    const canUpgrade = save.skillPoints > 0 && value < tierMaxCap;
                    return (
                      <div
                        key={attr.key}
                        className="bg-[#090e1a]/90 border border-white/12 rounded-2xl p-3.5 flex flex-col justify-between gap-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-xs font-bold text-white uppercase">{attr.label}</div>
                            <div className="text-[11px] text-slate-400 mt-0.5">{attr.desc}</div>
                          </div>
                          <span className="text-lg font-black font-mono text-amber-300 tabular-nums">
                            {value}
                          </span>
                        </div>

                        <div className="flex items-center gap-2.5">
                          <div className="flex-1 h-2 bg-[#050811] rounded-full overflow-hidden border border-white/10">
                            <div
                              className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400"
                              style={{ width: `${Math.min(100, value)}%` }}
                            />
                          </div>
                          <button
                            type="button"
                            disabled={!canUpgrade}
                            onClick={() => onUpgradeAttribute(attr.key)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-black flex items-center gap-1 whitespace-nowrap ${
                              canUpgrade
                                ? 'bg-cyan-400 hover:bg-cyan-300 text-slate-950'
                                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            <Plus className="w-3.5 h-3.5" /> +1
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Detailed Career Telemetry & Performance Metrics */}
                <div className="bg-[#090e1a]/90 border border-white/12 rounded-2xl p-4 space-y-2.5 tabular-nums">
                  <div className="font-mono text-xs font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-1.5">
                    <TrendingUp className="w-4 h-4" /> Estatísticas da Carreira
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                    <div className="bg-[#060912] border border-white/10 rounded-xl p-2.5">
                      <div className="text-[10px] font-mono text-slate-400 uppercase">Taxa Vitórias</div>
                      <div className="font-mono font-black text-amber-300 text-sm mt-0.5">
                        {save.stats.races > 0 ? Math.round((save.stats.wins / save.stats.races) * 100) : 0}%
                      </div>
                    </div>
                    <div className="bg-[#060912] border border-white/10 rounded-xl p-2.5">
                      <div className="text-[10px] font-mono text-slate-400 uppercase">Taxa Pódios</div>
                      <div className="font-mono font-black text-emerald-400 text-sm mt-0.5">
                        {save.stats.races > 0 ? Math.round((save.stats.podiums / save.stats.races) * 100) : 0}%
                      </div>
                    </div>
                    <div className="bg-[#060912] border border-white/10 rounded-xl p-2.5">
                      <div className="text-[10px] font-mono text-slate-400 uppercase">Posição Média</div>
                      <div className="font-mono font-black text-white text-sm mt-0.5">
                        {save.stats.races > 0 && save.stats.finishSum
                          ? `P${(save.stats.finishSum / save.stats.races).toFixed(1)}`
                          : '--'}
                      </div>
                    </div>
                    <div className="bg-[#060912] border border-white/10 rounded-xl p-2.5">
                      <div className="text-[10px] font-mono text-slate-400 uppercase">Ultrapassagens</div>
                      <div className="font-mono font-black text-cyan-300 text-sm mt-0.5">
                        {save.stats.totalOvertakes || 0}
                      </div>
                    </div>
                    <div className="bg-[#060912] border border-white/10 rounded-xl p-2.5">
                      <div className="text-[10px] font-mono text-slate-400 uppercase">Voltas Comp.</div>
                      <div className="font-mono font-black text-white text-sm mt-0.5">
                        {save.stats.lapsCompleted || 0}
                      </div>
                    </div>
                    <div className="bg-[#060912] border border-white/10 rounded-xl p-2.5">
                      <div className="text-[10px] font-mono text-slate-400 uppercase">Vitórias Chuva</div>
                      <div className="font-mono font-black text-sky-300 text-sm mt-0.5">
                        {save.stats.rainWins || 0}
                      </div>
                    </div>
                    <div className="bg-[#060912] border border-white/10 rounded-xl p-2.5">
                      <div className="text-[10px] font-mono text-slate-400 uppercase">Corridas Limpas</div>
                      <div className="font-mono font-black text-emerald-300 text-sm mt-0.5">
                        {save.stats.cleanRaces || 0}
                      </div>
                    </div>
                    <div className="bg-[#060912] border border-white/10 rounded-xl p-2.5">
                      <div className="text-[10px] font-mono text-slate-400 uppercase">Duelo Equipe</div>
                      <div className="font-mono font-black text-white text-sm mt-0.5">
                        {save.stats.teammateH2HWins || 0}V × {save.stats.teammateH2HLosses || 0}D
                      </div>
                    </div>
                  </div>
                </div>

                {/* Career Exclusive Achievements */}
                <div className="bg-[#090e1a]/90 border border-white/12 rounded-2xl p-4 space-y-2.5">
                  <div className="font-mono text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Award className="w-4 h-4" /> Conquistas da Carreira ({(save.unlockedAchievements || []).length}/{CAREER_ACHIEVEMENTS.length})
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {CAREER_ACHIEVEMENTS.map((ach) => {
                      const unlocked = (save.unlockedAchievements || []).includes(ach.id);
                      return (
                        <div
                          key={ach.id}
                          className={`p-3 rounded-xl border text-xs ${
                            unlocked
                              ? 'bg-emerald-950/30 border-emerald-500/50 text-white'
                              : 'bg-[#060912] border-white/10 text-slate-500'
                          }`}
                        >
                          <div className="font-bold flex items-center justify-between gap-2">
                            <span>{ach.title}</span>
                            {unlocked && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                          </div>
                          <div className="text-[11px] opacity-85 mt-0.5">{ach.description}</div>
                          <div className="text-[10px] font-mono text-amber-300 mt-1">
                            +{formatCredits(ach.rewardCredits)} · +{ach.rewardReputation} Rep
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: TEAM, CONTRACT CLAUSES & SPONSORS */}
            {activeTab === 'contracts' && (
              <div className="space-y-4">
                <div className="bg-[#090e1a]/90 border border-white/12 rounded-2xl p-4 space-y-3 relative overflow-hidden">
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 h-[2px]"
                    style={{ backgroundColor: team.primaryColor }}
                  />
                  <div className="flex items-center justify-between border-b border-white/10 pb-3">
                    <div>
                      <div className="font-mono text-[10px] font-bold text-emerald-400 uppercase tracking-widest">
                        Contrato Ativo · {save.contract.role} · {save.contract.seasonsRemaining} Temp.
                      </div>
                      <h3 className="font-editorial text-2xl font-bold text-white mt-0.5">
                        {team.name}
                      </h3>
                      <div className="text-[11px] font-semibold text-cyan-300 mt-0.5">
                        Fabricante: {save.contract.manufacturer || team.manufacturer || 'Fábrica Oficial'} · Motor: {save.contract.engineSupplier || team.engineSupplier || 'Unidade Oficial'}
                      </div>
                    </div>
                    <div className="text-right tabular-nums">
                      <div className="text-[10px] font-mono text-slate-400 uppercase">Desempenho Carro</div>
                      <div className="text-xl font-black font-mono text-amber-300">
                        {team.performanceRating} / 100
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-slate-300">{team.description}</p>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 tabular-nums text-xs">
                    <div className="bg-[#060912] border border-white/10 rounded-xl p-2.5">
                      <div className="text-[10px] font-mono text-slate-400 uppercase">Companheiro</div>
                      <div className="font-bold text-white mt-0.5 truncate">{team.teammateName}</div>
                    </div>
                    <div className="bg-[#060912] border border-white/10 rounded-xl p-2.5">
                      <div className="text-[10px] font-mono text-slate-400 uppercase">Meta Contratual</div>
                      <div className="font-bold text-cyan-300 mt-0.5">P{save.contract.targetPosition} ou melhor</div>
                    </div>
                    <div className="bg-[#060912] border border-white/10 rounded-xl p-2.5">
                      <div className="text-[10px] font-mono text-slate-400 uppercase">Bônus Vitória</div>
                      <div className="font-bold text-amber-300 mt-0.5 font-mono">
                        {formatCredits(save.contract.raceWinBonusCredits || 0)}
                      </div>
                    </div>
                    <div className="bg-[#060912] border border-white/10 rounded-xl p-2.5">
                      <div className="text-[10px] font-mono text-slate-400 uppercase">Moral / Assento</div>
                      <div className={`font-bold mt-0.5 ${seatStatusLabel.color}`}>
                        {save.teamMorale}% · {seatStatusLabel.text}
                      </div>
                    </div>
                  </div>

                  {save.contract.clausesText && (
                    <div className="bg-[#060912] border border-white/10 rounded-xl p-3 text-[11px] text-slate-300 flex items-center gap-2">
                      <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
                      <span>
                        <strong className="text-white">Cláusula:</strong> {save.contract.clausesText}
                      </span>
                    </div>
                  )}

                  {onRenewCurrentContract && !save.seasonSummaryPending && (
                    <div className="pt-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => startNegotiation(buildCurrentRenewalOffer(), true)}
                        className="min-h-[40px] px-4 py-2 bg-[#060912] hover:bg-slate-800 border border-cyan-500/40 text-cyan-300 font-bold text-xs uppercase rounded-xl flex items-center gap-1.5"
                      >
                        <Handshake className="w-4 h-4" /> Negociar Renovação Antecipada
                      </button>
                    </div>
                  )}
                </div>

                {/* Reputation Rank & Official Sponsors */}
                <div className="bg-[#090e1a]/90 border border-white/12 rounded-2xl p-4 space-y-3 tabular-nums">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-[10px] font-mono font-bold uppercase text-amber-300">
                        Sistema de Reputação &amp; Patrocinadores
                      </div>
                      <div className="text-sm font-bold text-white mt-0.5">
                        {repRank.label} · {save.reputation} Pontos
                      </div>
                    </div>
                    <div className="text-[11px] font-mono text-slate-400">
                      {repRank.nextLabel
                        ? `Próximo nível: ${repRank.nextLabel} (${repRank.nextThreshold} pts)`
                        : 'Status Máximo Atingido'}
                    </div>
                  </div>
                  <div className="h-2 bg-[#050811] rounded-full overflow-hidden border border-white/10">
                    <div
                      className="h-full transition-all"
                      style={{ width: `${repRank.progressPct}%`, backgroundColor: repRank.accentColor }}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {CAREER_SPONSORS.map((sp) => {
                      const unlocked =
                        save.reputation >= sp.reputationRequired &&
                        tierInfo.order >= CAREER_TIERS[sp.tierMin].order;
                      const isActive = activeSponsor.id === sp.id;
                      return (
                        <div
                          key={sp.id}
                          className={`p-3 rounded-xl border text-xs flex flex-col justify-between gap-2 ${
                            isActive
                              ? 'bg-emerald-950/35 border-emerald-400/70'
                              : unlocked
                              ? 'bg-[#060912] border-white/10'
                              : 'bg-[#060912]/50 border-white/5 opacity-60'
                          }`}
                        >
                          <div>
                            <div className="font-bold text-white flex items-center justify-between gap-2">
                              <span className="flex items-center gap-1.5">
                                <span
                                  className="w-2.5 h-2.5 rounded-xs shrink-0"
                                  style={{ backgroundColor: sp.accentColor }}
                                />
                                {sp.name}
                              </span>
                              <span className="text-[10px] font-mono text-emerald-400">
                                +{formatCredits(sp.raceBonusCredits)}/GP
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5">{sp.tagline}</div>
                          </div>

                          <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                            <span className="text-slate-400">
                              Pódio +{formatCredits(sp.podiumBonusCredits)} · +{sp.reputationBonusPct}% Rep
                            </span>
                            {isActive ? (
                              <span className="text-emerald-400 font-bold uppercase">Ativo</span>
                            ) : unlocked && onSelectSponsor ? (
                              <button
                                type="button"
                                onClick={() => onSelectSponsor(sp)}
                                className="px-2.5 py-1 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black uppercase rounded-lg"
                              >
                                Assinar
                              </button>
                            ) : (
                              <span className="text-slate-500">
                                {CAREER_TIERS[sp.tierMin].shortName} · {sp.reputationRequired} Rep
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Mid-Season Scout Invites */}
                {scoutInvites.length > 0 && (
                  <div className="bg-[#090e1a]/90 border border-emerald-500/40 rounded-2xl p-4 space-y-2.5 tabular-nums">
                    <div className="font-mono text-xs font-bold text-emerald-400 uppercase flex items-center gap-1.5">
                      <Handshake className="w-4 h-4" /> Convites de Olheiros ({scoutInvites.length})
                    </div>
                    <div className="space-y-2">
                      {scoutInvites.map((inv) => {
                        const offerFromInvite = buildOfferFromScoutInvite(inv);
                        return (
                          <div
                            key={inv.id}
                            className="bg-[#060912] border border-white/10 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                          >
                            <div className="space-y-0.5">
                              <div className="text-[10px] font-mono font-bold uppercase text-cyan-400">
                                {CAREER_TIERS[inv.tier].shortName} · {inv.role} · Carro {inv.carPerformance}/100
                              </div>
                              <div className="font-bold text-white text-sm">{inv.teamName}</div>
                              <div className="text-slate-300">{inv.message}</div>
                              <div className="text-[11px] font-mono text-amber-300">
                                Luvas +{formatCredits(inv.signingBonusCredits)} · Expira na Etapa {inv.expiresRound + 1}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => startNegotiation(offerFromInvite, false)}
                              className="min-h-[40px] px-3.5 py-2 bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black uppercase rounded-xl whitespace-nowrap shrink-0"
                            >
                              Negociar Transferência
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Progress Roadmap Kart -> F1 */}
                <div className="bg-[#090e1a]/90 border border-white/12 rounded-2xl p-4">
                  <div className="font-mono text-xs font-bold text-white uppercase mb-3">
                    Escada Oficial de Categorias (Kart → F1)
                  </div>
                  <div className="grid grid-cols-5 gap-2">
                    {(['kart', 'f4', 'f3', 'f2', 'f1'] as const).map((tid) => {
                      const t = CAREER_TIERS[tid];
                      const active = save.tier === tid;
                      const passed = CAREER_TIERS[save.tier].order > t.order;
                      return (
                        <div
                          key={tid}
                          className={`p-2.5 rounded-xl border text-center ${
                            active
                              ? 'bg-cyan-400/20 border-cyan-400 text-white'
                              : passed
                              ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                              : 'bg-[#060912] border-white/10 text-slate-500'
                          }`}
                        >
                          <div className="text-xs font-black uppercase">{t.shortName}</div>
                          <div className="text-[10px] font-mono mt-0.5">{t.topSpeedBase} km/h</div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Scouting Teams in Current & Next Tier */}
                <div className="bg-[#090e1a]/90 border border-white/12 rounded-2xl p-4 space-y-2.5">
                  <div className="font-mono text-xs font-bold text-cyan-400 uppercase">
                    Equipes da {tierInfo.shortName} {tierInfo.nextTier ? `& ${CAREER_TIERS[tierInfo.nextTier].shortName}` : ''}
                  </div>
                  <div className="space-y-2 tabular-nums">
                    {[
                      ...getTeamsForTier(save.tier),
                      ...(tierInfo.nextTier ? getTeamsForTier(tierInfo.nextTier) : []),
                    ].map((t) => {
                      const isCurrent = t.id === team.id;
                      const eligible = save.reputation >= t.reputationRequired;
                      return (
                        <div
                          key={t.id}
                          className={`p-3 rounded-xl border flex items-center justify-between gap-3 text-xs ${
                            isCurrent
                              ? 'bg-cyan-950/40 border-cyan-400'
                              : 'bg-[#060912] border-white/10'
                          }`}
                        >
                          <div>
                            <div className="font-bold text-white flex items-center gap-2">
                              <span
                                className="w-2.5 h-2.5 rounded-xs shrink-0"
                                style={{ backgroundColor: t.primaryColor }}
                              />
                              <span>{t.name}</span>
                              <span className="text-[10px] font-mono text-slate-400">
                                ({CAREER_TIERS[t.tier].shortName})
                              </span>
                            </div>
                            <div className="text-[11px] text-cyan-300/90 mt-0.5">
                              {t.manufacturer || 'Chassi Oficial'} · Motor {t.engineSupplier || 'Oficial'}
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5">{t.baseSalaryLabel} · {t.description}</div>
                          </div>
                          <div className="text-right shrink-0 font-mono">
                            <div className="text-amber-300 font-black">Carro {t.performanceRating}</div>
                            <div className={`text-[10px] ${eligible ? 'text-emerald-400' : 'text-slate-500'}`}>
                              {isCurrent
                                ? 'Equipe Atual'
                                : eligible
                                ? 'Elegível'
                                : `Req. ${t.reputationRequired} Rep`}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: STANDINGS, CALENDAR & DYNAMIC RIVALRIES */}
            {activeTab === 'standings' && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'drivers' as const, label: 'Pilotos' },
                    { id: 'constructors' as const, label: 'Construtores' },
                    { id: 'calendar' as const, label: 'Calendário' },
                    { id: 'rivals' as const, label: 'Rivalidades & IA' },
                  ].map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setStandingsSubTab(st.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase whitespace-nowrap transition-colors ${
                        standingsSubTab === st.id
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-[#090e1a] text-slate-300 border border-white/10 hover:border-white/25'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>

                {standingsSubTab === 'drivers' && (
                  <div className="space-y-2 tabular-nums">
                    <div className="text-[10px] font-mono text-slate-400 uppercase px-1">
                      Pontuação Oficial: 25 · 18 · 15 · 12 · 10 · 8 · 6 · 4 · 2 · 1 · Legenda: V Vitórias · P Pódios · PL Pole · VR Volta Rápida · PD Piloto do Dia
                    </div>
                    <div className="space-y-1.5">
                      {sortedStandings.map((row, idx) => (
                        <div
                          key={row.id}
                          className={`flex items-center justify-between p-2.5 rounded-xl border text-xs ${
                            row.isPlayer
                              ? 'bg-cyan-950/50 border-cyan-400 text-white font-bold'
                              : 'bg-[#090e1a]/90 border-white/10 text-slate-300'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-6 font-mono font-black text-amber-400 shrink-0">P{idx + 1}</span>
                            <span
                              className="w-2.5 h-2.5 rounded-xs shrink-0"
                              style={{ backgroundColor: row.color }}
                            />
                            <div className="min-w-0">
                              <div dir="ltr" className="font-bold truncate">{row.name}</div>
                              <div className="text-[10px] text-slate-400 truncate">{row.teamName}</div>
                            </div>
                          </div>
                          <div className="flex items-center gap-3 font-mono shrink-0">
                            <span className="text-slate-400 text-[11px] hidden sm:inline">
                              {row.wins}V · {row.podiums}P · {row.poles}PL · {row.fastestLaps || 0}VR · {row.driverOfTheDay || 0}PD
                            </span>
                            <span className="text-slate-400 text-[11px] sm:hidden">
                              {row.wins}V · {row.poles}PL
                            </span>
                            <span className="text-white font-black">{row.points} pts</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {standingsSubTab === 'constructors' && (
                  <div className="space-y-2 tabular-nums">
                    <div className="text-[10px] font-mono text-slate-400 uppercase px-1">
                      Campeonato de Construtores · Soma dos 2 carros da equipe
                    </div>
                    <div className="space-y-1.5">
                      {sortedConstructors.map((c, idx) => (
                        <div
                          key={c.teamId}
                          className={`flex items-center justify-between p-3 rounded-xl border text-xs ${
                            c.isPlayerTeam
                              ? 'bg-cyan-950/50 border-cyan-400 text-white font-bold'
                              : 'bg-[#090e1a]/90 border-white/10 text-slate-300'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="w-6 font-mono font-black text-amber-400">#{idx + 1}</span>
                            <span className="w-3 h-3 rounded-xs shrink-0" style={{ backgroundColor: c.color }} />
                            <span>{c.teamName}</span>
                          </div>
                          <div className="flex items-center gap-3 font-mono">
                            <span className="text-slate-400">{c.wins ?? 0}V · {c.podiums ?? 0}P</span>
                            <span className="font-black text-white">{c.points} pts</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {standingsSubTab === 'calendar' && (
                  <div className="space-y-2">
                    {save.calendarTrackIds.map((tId, idx) => {
                      const theme = TRACK_THEMES[tId] || TRACK_THEMES.interlagos;
                      const done = save.seasonResults.find((r) => r.roundIndex === idx);
                      const isCurrent = idx === save.currentRoundIndex && !save.seasonSummaryPending;
                      return (
                        <div
                          key={`${tId}_${idx}`}
                          className={`flex items-center justify-between gap-2 p-3 rounded-xl border text-xs ${
                            isCurrent
                              ? 'bg-cyan-950/40 border-cyan-400 text-white'
                              : 'bg-[#090e1a]/90 border-white/10 text-slate-300'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Calendar className="w-4 h-4 text-cyan-400 shrink-0" />
                            <div className="min-w-0">
                              <div className="font-bold uppercase truncate">
                                Etapa {idx + 1}: {theme.name}
                              </div>
                              <div className="text-[10px] text-slate-400 truncate">
                                {theme.country} ·{' '}
                                {theme.weather === 'rain'
                                  ? 'Chuva'
                                  : theme.weather === 'fog'
                                  ? 'Neblina'
                                  : theme.weather === 'sunset'
                                  ? 'Entardecer'
                                  : 'Tempo Firme'}
                                {done && (done.poleDriverName || done.fastestLapDriverName || done.driverOfTheDayName) && (
                                  <>
                                    {' '}
                                    · Pole: {done.poleDriverName || '--'} · VR: {done.fastestLapDriverName || '--'} · PD: {done.driverOfTheDayName || '--'}
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                          <div className="font-mono font-bold text-right shrink-0">
                            {done ? (
                              <div>
                                <div className="text-emerald-400">
                                  P{done.finishPos} (+{done.pointsEarned} pts)
                                </div>
                                {(done.poleEarned || done.fastestLap || done.driverOfTheDay) && (
                                  <div className="text-[10px] text-amber-300">
                                    {[
                                      done.poleEarned ? 'POLE' : '',
                                      done.fastestLap ? 'VR' : '',
                                      done.driverOfTheDay ? 'PD' : '',
                                    ]
                                      .filter(Boolean)
                                      .join(' · ')}
                                  </div>
                                )}
                              </div>
                            ) : isCurrent ? (
                              <span className="text-amber-300">PRÓXIMA</span>
                            ) : (
                              <span className="text-slate-500">AGENDADA</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {standingsSubTab === 'rivals' && (
                  <div className="space-y-2.5">
                    {onOpenRivalSocial && (
                      <div className="bg-[#090e1a]/90 border border-cyan-500/35 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs text-slate-300">
                          <span className="font-bold text-white">PaddockGrid &amp; Mensagens Diretas</span>
                          <span className="text-slate-400"> · Responda rivais para alterar tensão e respeito</span>
                        </div>
                        <button
                          type="button"
                          onClick={onOpenRivalSocial}
                          className="min-h-[38px] px-3.5 py-1.5 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs uppercase rounded-xl flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>
                            Abrir Mensagens{unreadRivalMsgs > 0 ? ` (${unreadRivalMsgs})` : ''}
                          </span>
                        </button>
                      </div>
                    )}
                    {save.rivalries.map((riv) => (
                      <div
                        key={riv.rivalId}
                        className="bg-[#090e1a]/90 border border-white/10 rounded-2xl p-3.5 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <Flame
                              className={`w-4 h-4 shrink-0 ${
                                riv.tension >= 60 ? 'text-rose-400' : 'text-amber-400'
                              }`}
                            />
                            <div>
                              <div className="text-sm font-bold text-white">
                                {riv.name} #{riv.carNumber}{' '}
                                {riv.isTeammate ? '(Companheiro)' : ''}
                              </div>
                              <div className="text-[11px] text-slate-400">
                                {riv.teamName} · Perfil {riv.personalityLabel || 'Competitivo'} · Agressividade IA {riv.aiAggression ?? 60}%
                              </div>
                            </div>
                          </div>
                          <div className="text-right tabular-nums">
                            <span className="text-xs font-bold uppercase text-amber-300 block">
                              {riv.relationLabel}
                            </span>
                            <span className="text-[11px] font-mono text-cyan-300">
                              H2H: Você {riv.h2hWins || 0} × {riv.h2hLosses || 0} Rival
                            </span>
                          </div>
                        </div>

                        {riv.bio && (
                          <div className="text-[11px] text-slate-400">{riv.bio}</div>
                        )}

                        <div className="grid grid-cols-2 gap-3 text-[11px] tabular-nums">
                          <div>
                            <div className="flex justify-between text-slate-400 mb-1">
                              <span>Tensão</span>
                              <span className="font-mono text-rose-400">{riv.tension}%</span>
                            </div>
                            <div className="h-1.5 bg-[#050811] rounded-full overflow-hidden">
                              <div
                                className="h-full bg-rose-500"
                                style={{ width: `${riv.tension}%` }}
                              />
                            </div>
                          </div>
                          <div>
                            <div className="flex justify-between text-slate-400 mb-1">
                              <span>Respeito</span>
                              <span className="font-mono text-emerald-400">{riv.respect}%</span>
                            </div>
                            <div className="h-1.5 bg-[#050811] rounded-full overflow-hidden">
                              <div
                                className="h-full bg-emerald-400"
                                style={{ width: `${riv.respect}%` }}
                              />
                            </div>
                          </div>
                        </div>

                        <div className="text-[11px] text-slate-300 italic">
                          &ldquo;{riv.lastQuote}&rdquo;
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 5: RANKING REGIONAL & MUNDIAL POR RATING */}
            {activeTab === 'ranking' && (
              <div className="space-y-3 tabular-nums">
                {/* Player Rating & Position Summary */}
                <div className="bg-[#090e1a]/94 border border-cyan-500/35 rounded-2xl p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="font-mono text-[10px] font-bold tracking-[0.2em] text-cyan-400 uppercase flex items-center gap-1.5">
                        <Globe className="w-3.5 h-3.5" /> Ranking Oficial por Rating
                      </div>
                      <h3 className="font-editorial text-xl font-bold text-white mt-0.5">
                        Classificação {lbScope === 'world' ? 'Mundial' : `Regional · ${getRegionLabel(lbRegion)}`}
                      </h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {isGuestUser
                          ? `Modo Convidado · ${leaderboardRows.length - 1} pilotos simulados + perfil local.`
                          : `Sincronizado com jogadores reais e circuito de ${leaderboardRows.length} pilotos.`}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {!isGuestUser && onRefreshLeaderboard && (
                        <button
                          type="button"
                          onClick={onRefreshLeaderboard}
                          disabled={leaderboardLoading}
                          className="min-h-[36px] px-3 py-1.5 bg-[#060912] hover:bg-slate-800 border border-white/15 text-slate-200 text-[11px] font-bold uppercase rounded-xl flex items-center gap-1.5 disabled:opacity-50"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${leaderboardLoading ? 'animate-spin text-cyan-400' : 'text-cyan-400'}`} />
                          Atualizar
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setLbSliceMode('all');
                          window.setTimeout(() => {
                            playerRowRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                          }, 40);
                        }}
                        className="min-h-[36px] px-3 py-1.5 bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-[11px] font-black uppercase rounded-xl whitespace-nowrap"
                      >
                        Minha Posição
                      </button>
                    </div>
                  </div>

                  {playerLbRow && (
                    <div className="grid grid-cols-3 gap-2.5">
                      <div className="bg-[#060912] border border-white/10 rounded-xl p-2.5">
                        <div className="text-[10px] font-mono text-slate-400 uppercase">Mundial</div>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="font-display text-lg font-black text-amber-300">
                            #{playerLbRow.worldRank}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400">
                            /{leaderboardRows.length}
                          </span>
                          {playerLbRow.worldDelta > 0 ? (
                            <span className="inline-flex items-center gap-0.5 text-[11px] font-mono font-bold text-emerald-400">
                              <ArrowUp className="w-3 h-3" />
                              {playerLbRow.worldDelta}
                            </span>
                          ) : playerLbRow.worldDelta < 0 ? (
                            <span className="inline-flex items-center gap-0.5 text-[11px] font-mono font-bold text-rose-400">
                              <ArrowDown className="w-3 h-3" />
                              {Math.abs(playerLbRow.worldDelta)}
                            </span>
                          ) : (
                            <Minus className="w-3 h-3 text-slate-500" />
                          )}
                        </div>
                      </div>

                      <div className="bg-[#060912] border border-white/10 rounded-xl p-2.5">
                        <div className="text-[10px] font-mono text-slate-400 uppercase truncate">
                          {getRegionLabel(playerRegion)}
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="font-display text-lg font-black text-cyan-300">
                            #{playerLbRow.regionalRank}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400">
                            /{playerRegionCount}
                          </span>
                          {playerLbRow.regionalDelta > 0 ? (
                            <span className="inline-flex items-center gap-0.5 text-[11px] font-mono font-bold text-emerald-400">
                              <ArrowUp className="w-3 h-3" />
                              {playerLbRow.regionalDelta}
                            </span>
                          ) : playerLbRow.regionalDelta < 0 ? (
                            <span className="inline-flex items-center gap-0.5 text-[11px] font-mono font-bold text-rose-400">
                              <ArrowDown className="w-3 h-3" />
                              {Math.abs(playerLbRow.regionalDelta)}
                            </span>
                          ) : (
                            <Minus className="w-3 h-3 text-slate-500" />
                          )}
                        </div>
                      </div>

                      <div className="bg-[#060912] border border-white/10 rounded-xl p-2.5">
                        <div className="text-[10px] font-mono text-slate-400 uppercase">Seu Rating</div>
                        <div className="font-mono text-lg font-black text-emerald-400 mt-0.5">
                          {playerLbRow.rating.toFixed(1)}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Scope & View Filters */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setLbScope('world')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase ${
                        lbScope === 'world'
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-[#090e1a] text-slate-300 border border-white/10 hover:border-white/25'
                      }`}
                    >
                      Mundial ({leaderboardRows.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setLbScope('regional')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase ${
                        lbScope === 'regional'
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-[#090e1a] text-slate-300 border border-white/10 hover:border-white/25'
                      }`}
                    >
                      Regional
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {(
                      [
                        { id: 'all', label: 'Todos' },
                        { id: 'around_me', label: 'Perto de Você' },
                        { id: 'top25', label: 'Top 25' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setLbSliceMode(m.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase ${
                          lbSliceMode === m.id
                            ? 'bg-cyan-400/20 border border-cyan-400 text-cyan-200'
                            : 'bg-[#090e1a] border border-white/10 text-slate-400 hover:text-white'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {lbScope === 'regional' && (
                  <div className="flex flex-wrap gap-1.5">
                    {LEADERBOARD_REGIONS.map((reg) => {
                      const count = leaderboardRows.filter((r) => r.region === reg.id).length;
                      return (
                        <button
                          key={reg.id}
                          type="button"
                          onClick={() => setLbRegion(reg.id)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                            lbRegion === reg.id
                              ? 'bg-emerald-400 text-slate-950 font-bold'
                              : 'bg-[#090e1a] border border-white/10 text-slate-300 hover:border-white/25'
                          }`}
                        >
                          {reg.label} ({count})
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Ranking Table */}
                <div className="space-y-1.5 max-h-[380px] overflow-y-auto pr-1">
                  {filteredLeaderboardRows.map((row) => {
                    const rank = lbScope === 'world' ? row.worldRank : row.regionalRank;
                    const delta = lbScope === 'world' ? row.worldDelta : row.regionalDelta;
                    const tierShort = CAREER_TIERS[row.tier]?.shortName || 'Kart';
                    return (
                      <div
                        key={row.id}
                        ref={row.isPlayer ? playerRowRef : undefined}
                        className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border text-xs ${
                          row.isPlayer
                            ? 'bg-cyan-950/55 border-cyan-400 text-white shadow-lg'
                            : rank <= 3
                            ? 'bg-[#0c1222] border-amber-400/35 text-slate-100'
                            : 'bg-[#090e1a]/90 border-white/10 text-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-10 font-mono font-black shrink-0 flex items-center gap-1 ${
                              rank === 1
                                ? 'text-amber-300'
                                : rank <= 3
                                ? 'text-amber-400'
                                : row.isPlayer
                                ? 'text-cyan-300'
                                : 'text-slate-400'
                            }`}
                          >
                            {rank <= 3 && <Trophy className="w-3 h-3 shrink-0" />}
                            <span>#{rank}</span>
                          </span>

                          {/* Up / Down Rank Delta Indicator */}
                          <span
                            title={
                              delta > 0
                                ? `Subiu ${delta} posição(ões)`
                                : delta < 0
                                ? `Caiu ${Math.abs(delta)} posição(ões)`
                                : 'Sem alteração'
                            }
                            className="w-10 flex items-center justify-center shrink-0 font-mono text-[11px] font-bold"
                          >
                            {delta > 0 ? (
                              <span className="inline-flex items-center gap-0.5 text-emerald-400">
                                <ArrowUp className="w-3.5 h-3.5" />
                                {delta}
                              </span>
                            ) : delta < 0 ? (
                              <span className="inline-flex items-center gap-0.5 text-rose-400">
                                <ArrowDown className="w-3.5 h-3.5" />
                                {Math.abs(delta)}
                              </span>
                            ) : (
                              <Minus className="w-3.5 h-3.5 text-slate-600" />
                            )}
                          </span>

                          <div className="min-w-0">
                            <div dir="ltr" className="font-bold text-white truncate flex items-center gap-1.5">
                              <span className="truncate">{row.driverName}</span>
                              <span className="text-[10px] font-mono text-slate-400 shrink-0">
                                {row.countryCode} · #{row.carNumber}
                              </span>
                              {row.isPlayer && (
                                <span className="text-[10px] font-mono font-black uppercase text-cyan-300 shrink-0">
                                  · VOCÊ
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-slate-400 truncate">
                              {row.teamName} · {tierShort} · {getRegionLabel(row.region)}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0 font-mono text-right">
                          <span className="hidden sm:inline text-[11px] text-slate-400">
                            {row.championships > 0 ? `${row.championships}T · ` : ''}
                            {row.wins}V · {row.podiums}P
                          </span>
                          <span
                            className={`min-w-[46px] text-sm font-black ${
                              row.isPlayer ? 'text-cyan-300' : 'text-amber-300'
                            }`}
                          >
                            {row.rating.toFixed(1)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 6: NOTIFICATIONS, CAREER STATS, RECORDS, SEASON HISTORY & GALLERY */}
            {activeTab === 'legacy' && (
              <div className="space-y-4">
                <div className="bg-[#090e1a]/90 border border-white/12 rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="font-mono text-xs font-bold text-amber-400 uppercase flex items-center gap-1.5">
                      <Bell className="w-4 h-4" /> Caixa de Notificações ({unreadNotifs} não lidas)
                    </div>
                    {unreadNotifs > 0 && (
                      <button
                        type="button"
                        onClick={onMarkNotificationsRead}
                        className="text-[11px] font-bold text-cyan-400 hover:text-cyan-300 uppercase"
                      >
                        Marcar como lidas
                      </button>
                    )}
                  </div>
                  {(save.notifications || []).length === 0 ? (
                    <div className="text-xs text-slate-400">Nenhum aviso pendente no momento.</div>
                  ) : (
                    <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                      {(save.notifications || []).slice(0, 10).map((n) => (
                        <div
                          key={n.id}
                          className={`p-2.5 rounded-xl border text-xs ${
                            n.read
                              ? 'bg-[#060912]/70 border-white/10 text-slate-400'
                              : 'bg-cyan-950/30 border-cyan-500/40 text-white'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold">{n.title}</span>
                            <span className="text-[10px] font-mono text-slate-500">
                              T{n.season}·E{n.round}
                            </span>
                          </div>
                          <div className="text-[11px] opacity-90 mt-0.5">{n.message}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Permanent Career Totals & Personal Bests */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 tabular-nums">
                  {[
                    { label: 'Corridas', val: save.stats.races },
                    { label: 'Vitórias', val: save.stats.wins },
                    { label: 'Pódios', val: save.stats.podiums },
                    { label: 'Poles', val: save.stats.poles },
                    { label: 'Volta Rápida', val: save.stats.fastestLaps },
                    { label: 'Piloto do Dia', val: save.stats.driverOfTheDay ?? 0 },
                    { label: 'Melhor Pos.', val: save.stats.bestFinish < 99 ? `P${save.stats.bestFinish}` : '--' },
                    { label: 'Títulos', val: save.stats.championships },
                  ].map((st) => (
                    <div
                      key={st.label}
                      className="bg-[#090e1a]/90 border border-white/10 rounded-xl p-2.5 text-center"
                    >
                      <div className="text-[10px] font-mono text-slate-400 uppercase">{st.label}</div>
                      <div className="text-base font-black font-mono text-white mt-0.5">{st.val}</div>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="bg-[#090e1a]/90 border border-white/12 rounded-2xl p-3">
                    <div className="text-[10px] font-mono font-bold text-cyan-400 uppercase mb-1 flex items-center gap-1">
                      <Award className="w-3.5 h-3.5" /> Recorde &amp; Equipes Defendidas
                    </div>
                    <div className="text-slate-300 font-mono text-[11px] mb-1">
                      Melhor Volta Carreira: {formatBestLap(save.stats.bestLapSeconds)}
                    </div>
                    <div className="text-slate-200 font-semibold">
                      {save.stats.teamsDefended.join(' · ')}
                    </div>
                  </div>
                  <div className="bg-[#090e1a]/90 border border-white/12 rounded-2xl p-3">
                    <div className="text-[10px] font-mono font-bold text-amber-400 uppercase mb-1 flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" /> Companheiros de Equipe
                    </div>
                    <div className="text-slate-200 font-semibold">
                      {save.stats.teammates.join(' · ')}
                    </div>
                  </div>
                </div>

                {/* Past Seasons Archive */}
                {save.seasonHistory.length > 0 && (
                  <div>
                    <div className="font-mono text-xs font-bold text-white uppercase mb-2">
                      Histórico de Temporadas
                    </div>
                    <div className="space-y-1.5 tabular-nums">
                      {save.seasonHistory.map((h) => (
                        <div
                          key={h.season}
                          className="bg-[#090e1a]/90 border border-white/10 rounded-xl p-2.5 flex items-center justify-between text-xs"
                        >
                          <div>
                            <span className="font-bold text-amber-400">Temp. {h.season}</span>{' '}
                            <span className="text-white font-semibold">
                              · {CAREER_TIERS[h.tier].shortName} ({h.teamName})
                            </span>
                          </div>
                          <div className="font-mono text-slate-300">
                            {h.isChampion ? 'CAMPEÃO · ' : `P${h.finalPos} · `}
                            {h.points} pts · {h.wins}V
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Best Moments Photo Gallery */}
                <div>
                  <div className="font-mono text-xs font-bold text-amber-400 uppercase mb-2 flex items-center gap-1.5">
                    <Camera className="w-4 h-4" /> Galeria de Melhores Momentos
                  </div>
                  {save.gallery.length === 0 ? (
                    <div className="bg-[#090e1a]/90 border border-white/10 rounded-2xl p-4 text-xs text-slate-400">
                      Seus registros históricos (estreia, primeira pole, primeiro pódio, vitórias e
                      títulos) aparecerão aqui automaticamente!
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {save.gallery.map((snap) => (
                        <div
                          key={snap.id}
                          className="bg-[#090e1a]/90 border border-white/12 rounded-2xl overflow-hidden"
                        >
                          {snap.imageDataUrl ? (
                            <img
                              src={snap.imageDataUrl}
                              alt={snap.title}
                              className="w-full h-28 object-cover border-b border-white/10"
                            />
                          ) : (
                            <div
                              className="w-full h-16 flex items-center px-4 font-editorial font-bold text-white text-sm"
                              style={{ backgroundColor: snap.accentColor }}
                            >
                              {snap.title}
                            </div>
                          )}
                          <div className="p-3">
                            <div className="text-xs font-bold text-white">{snap.title}</div>
                            <div className="text-[11px] text-slate-400 mt-0.5">{snap.subtitle}</div>
                            <div className="text-[10px] font-mono text-cyan-400 mt-1">
                              {snap.dateLabel} · {snap.trackName}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* News Feed */}
                <div>
                  <div className="font-mono text-xs font-bold text-cyan-400 uppercase mb-2">
                    Manchetes da Imprensa &amp; Bastidores
                  </div>
                  <div className="space-y-2">
                    {save.newsFeed.map((n) => (
                      <div
                        key={n.id}
                        className="bg-[#090e1a]/90 border border-white/10 rounded-xl p-3"
                      >
                        <div className="text-[10px] font-mono text-slate-400 uppercase">
                          Temp. {n.season} · Etapa {n.round} · {n.category}
                        </div>
                        <div className="text-xs font-bold text-white mt-0.5">{n.headline}</div>
                        <div className="text-[11px] text-slate-300 mt-0.5">{n.body}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Side Open Viewport Info over Live 3D Team Showroom */}
        <div className="doc-stagger-2 hidden lg:flex mobile-land:flex flex-1 flex-col justify-end items-end pointer-events-none">
          <div className="bg-[#070b14]/82 backdrop-blur-xl border border-white/12 rounded-2xl px-4 py-3 mobile-land:px-3 mobile-land:py-2 text-right shadow-2xl">
            <div className="font-mono text-[10px] mobile-land:text-[9px] uppercase tracking-widest text-emerald-400">
              Showroom 3D da Equipe
            </div>
            <div className="font-editorial text-base mobile-land:text-xs font-bold text-white mt-0.5">
              {team.name} · {tierInfo.shortName}
            </div>
            <div className="text-[11px] mobile-land:text-[10px] text-cyan-300/90">
              {team.manufacturer || 'Chassi Oficial'} · Motor {team.engineSupplier || 'Oficial'}
            </div>
            <div className="text-[11px] mobile-land:text-[10px] text-slate-400">
              {activeSponsor.name} · {levelTitle} (Nível {level})
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Contract Negotiation Modal */}
      {negotiatingDraft && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 mobile-land:p-2 pointer-events-auto">
          <div className="doc-panel-enter w-full max-w-lg max-h-[94dvh] overflow-y-auto bg-[#080c15] border border-white/15 rounded-2xl p-5 mobile-land:p-3.5 space-y-4 mobile-land:space-y-2.5 shadow-2xl tabular-nums">
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3 mobile-land:pb-2">
              <div>
                <div className="text-[10px] font-mono uppercase tracking-widest text-cyan-400">
                  {negotiatingDraft.isMidSeasonRenewal
                    ? 'Renovação de Contrato'
                    : `Proposta de Contrato · ${CAREER_TIERS[negotiatingDraft.offer.tier].shortName}`}
                </div>
                <h3 className="font-editorial text-xl mobile-land:text-base font-bold text-white mt-0.5">
                  {negotiatingDraft.offer.teamName}
                </h3>
                {(negotiatingDraft.offer.manufacturer || negotiatingDraft.offer.engineSupplier) && (
                  <div className="text-[11px] font-semibold text-cyan-300 mt-0.5">
                    Fabricante: {negotiatingDraft.offer.manufacturer || 'Oficial'} · Motor: {negotiatingDraft.offer.engineSupplier || 'Oficial'}
                  </div>
                )}
              </div>
              <div className="text-right">
                <div className="text-[10px] font-mono text-slate-400 uppercase">Paciência Equipe</div>
                <div
                  className={`text-sm font-mono font-black ${
                    negotiatingDraft.patience >= 50
                      ? 'text-emerald-400'
                      : negotiatingDraft.patience >= 20
                      ? 'text-amber-300'
                      : 'text-rose-400'
                  }`}
                >
                  {negotiatingDraft.patience}%
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 mobile-land:grid-cols-3 gap-2 mobile-land:gap-1.5 text-xs">
              <div className="bg-[#0b101b] border border-white/10 rounded-xl p-2.5 mobile-land:p-2">
                <div className="text-[10px] text-slate-400 uppercase font-mono">Cargo</div>
                <div className="font-bold text-white mt-0.5">{negotiatingDraft.offer.role}</div>
              </div>
              <div className="bg-[#0b101b] border border-white/10 rounded-xl p-2.5 mobile-land:p-2">
                <div className="text-[10px] text-slate-400 uppercase font-mono">Duração</div>
                <div className="font-bold text-cyan-300 mt-0.5">
                  {negotiatingDraft.offer.seasons} temporada(s)
                </div>
              </div>
              <div className="bg-[#0b101b] border border-white/10 rounded-xl p-2.5 mobile-land:p-2">
                <div className="text-[10px] text-slate-400 uppercase font-mono">Meta Exigida</div>
                <div className="font-bold text-amber-300 mt-0.5">
                  P{negotiatingDraft.offer.targetPosition} ou melhor
                </div>
              </div>
              <div className="bg-[#0b101b] border border-white/10 rounded-xl p-2.5 mobile-land:p-2">
                <div className="text-[10px] text-slate-400 uppercase font-mono">Luvas Assinatura</div>
                <div className="font-mono font-bold text-emerald-400 mt-0.5">
                  +{formatCredits(negotiatingDraft.offer.signingBonusCredits || 0)}
                </div>
              </div>
              <div className="bg-[#0b101b] border border-white/10 rounded-xl p-2.5 mobile-land:p-2">
                <div className="text-[10px] text-slate-400 uppercase font-mono">Bônus Vitória</div>
                <div className="font-mono font-bold text-amber-300 mt-0.5">
                  +{formatCredits(negotiatingDraft.offer.raceWinBonusCredits || 0)}
                </div>
              </div>
              <div className="bg-[#0b101b] border border-white/10 rounded-xl p-2.5 mobile-land:p-2">
                <div className="text-[10px] text-slate-400 uppercase font-mono">Bônus Pódio</div>
                <div className="font-mono font-bold text-white mt-0.5">
                  +{formatCredits(negotiatingDraft.offer.podiumBonusCredits || 0)}
                </div>
              </div>
            </div>

            <div className="bg-[#0b101b] border border-white/10 rounded-xl p-3 mobile-land:p-2 text-xs text-slate-200 italic">
              &ldquo;{negotiatingDraft.message}&rdquo;
            </div>

            <div className="grid grid-cols-2 gap-2 mobile-land:gap-1.5 text-xs">
              <button
                type="button"
                disabled={negotiatingDraft.patience < 15 || negotiatingDraft.offer.role === 'Líder da Equipe'}
                onClick={() => handleDemand('promote_role')}
                className="min-h-[40px] mobile-land:min-h-[34px] px-3 py-2 mobile-land:py-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 border border-white/10 text-white font-bold rounded-xl"
              >
                Exigir Cargo Maior
              </button>
              <button
                type="button"
                disabled={negotiatingDraft.patience < 15 || negotiatingDraft.offer.seasons >= 3}
                onClick={() => handleDemand('longer_contract')}
                className="min-h-[40px] mobile-land:min-h-[34px] px-3 py-2 mobile-land:py-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 border border-white/10 text-white font-bold rounded-xl"
              >
                Estender Duração (+1 Temp.)
              </button>
              <button
                type="button"
                disabled={negotiatingDraft.patience < 15}
                onClick={() => handleDemand('higher_bonus')}
                className="min-h-[40px] mobile-land:min-h-[34px] px-3 py-2 mobile-land:py-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 border border-white/10 text-white font-bold rounded-xl"
              >
                Pedir +25% Bônus Vitória
              </button>
              <button
                type="button"
                disabled={negotiatingDraft.patience < 15 || negotiatingDraft.offer.targetPosition >= 6}
                onClick={() => handleDemand('ease_target')}
                className="min-h-[40px] mobile-land:min-h-[34px] px-3 py-2 mobile-land:py-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 border border-white/10 text-white font-bold rounded-xl"
              >
                Aliviar Meta (-1 Posição)
              </button>
            </div>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setNegotiatingDraft(null)}
                className="min-h-[44px] mobile-land:min-h-[36px] px-4 py-2.5 mobile-land:py-1.5 bg-slate-900 hover:bg-slate-800 border border-white/15 text-slate-200 font-bold text-xs uppercase rounded-xl"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  const finalOffer = negotiatingDraft.offer;
                  const isRenewal = Boolean(negotiatingDraft.isMidSeasonRenewal);
                  setNegotiatingDraft(null);
                  if (isRenewal && onRenewCurrentContract) {
                    onRenewCurrentContract(finalOffer);
                  } else {
                    onAcceptContractOffer(finalOffer);
                  }
                }}
                className="flex-1 min-h-[44px] mobile-land:min-h-[36px] px-4 py-2.5 mobile-land:py-1.5 bg-gradient-to-r from-cyan-400 to-emerald-400 hover:brightness-110 text-slate-950 font-black text-xs uppercase rounded-xl flex items-center justify-center gap-1.5"
              >
                <Check className="w-4 h-4 stroke-[3]" />{' '}
                {negotiatingDraft.isMidSeasonRenewal ? 'Confirmar Renovação' : 'Assinar Termos'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
