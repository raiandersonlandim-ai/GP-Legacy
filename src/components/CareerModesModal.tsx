import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  CloudFog,
  CloudRain,
  Compass,
  Flag,
  Lock,
  MapPin,
  Play,
  Plus,
  RotateCcw,
  Star,
  Sun,
  Sunset,
  Trophy,
  User,
} from 'lucide-react';
import { MyCareerSave, StoryChapter, StoryChapterProgress } from '../types/game';
import { CAREER_SPONSORS, CAREER_TIERS, getDriverFullName } from '../data/myCareerData';
import { STORY_CHAPTERS, STORY_ERA_IMAGES } from '../data/storyChapters';
import { TRACK_THEMES } from '../game/trackBuilder';

interface CareerModesModalProps {
  storyUnlockedIndex: number;
  storyChaptersProgress?: Record<string, StoryChapterProgress>;
  myCareerSave: MyCareerSave | null;
  unlockedTrophies?: string[];
  onContinueSennaStory: (chapterIndex?: number) => void;
  onRestartSennaStory: () => void;
  onContinueMyCareer: () => void;
  onNewMyCareer: () => void;
  onBack: () => void;
}

const getTeamShortName = (chap: StoryChapter): string =>
  chap.seasonSummary.teamAndChassis.split('·')[0].trim();

const getLocationLabel = (chap: StoryChapter): string => {
  const theme = TRACK_THEMES[chap.trackId];
  return theme ? `${theme.name}, ${theme.country}` : chap.subtitle;
};

const getCategoryBadgeLabel = (chap: StoryChapter): string => {
  if (chap.categoryTier === 'kart') return 'KART';
  if (chap.categoryTier === 'f4') return 'F-FORD';
  if (chap.categoryTier === 'f3') return 'F3';
  return 'F1';
};

const getChapterShortSummary = (chap: StoryChapter): string => {
  const raw = chap.historicalContext || chap.subtitle || '';
  const firstSentence = raw.split(/(?<=[.!?])\s+/)[0] || raw;
  return firstSentence.length > 135 ? `${firstSentence.slice(0, 132).trim()}...` : firstSentence;
};

const StarRow: React.FC<{ stars: 0 | 1 | 2 | 3; size?: 'sm' | 'md' }> = ({
  stars,
  size = 'sm',
}) => {
  const cls = size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5';
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${stars} de 3 estrelas`}>
      {[1, 2, 3].map((n) => (
        <Star
          key={n}
          className={`${cls} ${
            n <= stars ? 'text-amber-400 fill-amber-400' : 'text-slate-600'
          }`}
        />
      ))}
    </span>
  );
};

export const CareerModesModal: React.FC<CareerModesModalProps> = ({
  storyUnlockedIndex,
  storyChaptersProgress = {},
  myCareerSave,
  unlockedTrophies = [],
  onContinueSennaStory,
  onRestartSennaStory,
  onContinueMyCareer,
  onNewMyCareer,
  onBack,
}) => {
  const [timelineScope, setTimelineScope] = useState<'all' | 'f1' | 'base'>('all');

  const visibleChapters = useMemo(() => {
    return STORY_CHAPTERS.map((chap, index) => ({ chap, index })).filter(({ chap }) => {
      if (timelineScope === 'f1') return chap.categoryTier === 'f1';
      if (timelineScope === 'base') return chap.categoryTier !== 'f1';
      return true;
    });
  }, [timelineScope]);

  const defaultSelectedIdx = useMemo(() => {
    if (timelineScope === 'f1') {
      return Math.max(4, Math.min(STORY_CHAPTERS.length - 1, storyUnlockedIndex));
    }
    if (timelineScope === 'base') {
      return Math.min(3, storyUnlockedIndex);
    }
    return Math.max(0, Math.min(STORY_CHAPTERS.length - 1, storyUnlockedIndex));
  }, [storyUnlockedIndex, timelineScope]);

  const [selectedChapterIdx, setSelectedChapterIdx] = useState<number>(defaultSelectedIdx);

  const inspectedIdx = useMemo(() => {
    const existsInScope = visibleChapters.some((item) => item.index === selectedChapterIdx);
    return existsInScope ? selectedChapterIdx : defaultSelectedIdx;
  }, [visibleChapters, selectedChapterIdx, defaultSelectedIdx]);

  const getChapterStatus = (chap: StoryChapter, index: number) => {
    const saved = storyChaptersProgress[chap.id];
    const locked = index > storyUnlockedIndex;
    const completed =
      Boolean(saved?.completed) ||
      index < storyUnlockedIndex ||
      unlockedTrophies.includes(chap.trophyId);
    const stars: 0 | 1 | 2 | 3 =
      saved?.stars && saved.stars > 0 ? saved.stars : completed ? 3 : 0;
    const isCurrent = index === storyUnlockedIndex;
    return { locked, completed, stars, isCurrent };
  };

  const inspectedChapter = STORY_CHAPTERS[inspectedIdx] || STORY_CHAPTERS[0];
  const inspectedStatus = getChapterStatus(inspectedChapter, inspectedIdx);
  const inspectedTeam = getTeamShortName(inspectedChapter);
  const inspectedLocation = getLocationLabel(inspectedChapter);
  const inspectedShortSummary = getChapterShortSummary(inspectedChapter);

  const activeChapter = STORY_CHAPTERS[storyUnlockedIndex] || STORY_CHAPTERS[0];
  const continueTargetIdx = !inspectedStatus.locked ? inspectedIdx : storyUnlockedIndex;
  const continueTargetChapter = STORY_CHAPTERS[continueTargetIdx] || activeChapter;
  const tierInfo = myCareerSave ? CAREER_TIERS[myCareerSave.tier] : null;
  const careerStandings = myCareerSave
    ? [...myCareerSave.driverStandings].sort((a, b) => b.points - a.points)
    : [];
  const careerRank = careerStandings.findIndex((r) => r.isPlayer) + 1 || 1;
  const careerPoints = careerStandings.find((r) => r.isPlayer)?.points || 0;
  const careerNextTrack = myCareerSave
    ? TRACK_THEMES[myCareerSave.calendarTrackIds[myCareerSave.currentRoundIndex] || 'interlagos'] ||
      TRACK_THEMES.interlagos
    : null;
  const careerSponsor = myCareerSave?.activeSponsor || CAREER_SPONSORS[0];

  const completedCount = STORY_CHAPTERS.filter((c, i) => getChapterStatus(c, i).completed).length;

  return (
    <div className="absolute inset-0 z-30 flex flex-col justify-between p-4 sm:p-6 md:p-8 mobile-land:px-[max(14px,env(safe-area-inset-left))] mobile-land:py-2.5 pointer-events-auto select-none overflow-y-auto">
      {/* Layered Sports Documentary Backdrop: Blurred Archival Photo + Live 3D Showroom Through Scrim */}
      <div className="fixed inset-0 -z-10 pointer-events-none overflow-hidden">
        <img
          src={STORY_ERA_IMAGES[inspectedChapter.eraId] || STORY_ERA_IMAGES.f1_mclaren}
          alt=""
          aria-hidden="true"
          className="doc-backdrop-drift w-full h-full object-cover opacity-25 blur-2xl transition-opacity duration-700"
        />
        <div className="absolute inset-0 bg-[#050811]/68 backdrop-blur-md" />
        <div className="absolute inset-0 story-film-warmth" />
        <div className="absolute inset-0 story-film-vignette" />
        <div className="absolute inset-0 story-film-grain opacity-30" />
      </div>

      {/* Editorial Top Header */}
      <header className="doc-panel-enter flex items-center justify-between max-w-7xl w-full mx-auto border-b border-white/12 pb-3.5 mobile-land:pb-2 gap-4 shrink-0">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[42px] mobile-land:min-h-[34px] px-4 py-2 mobile-land:py-1 bg-[#0b101b]/85 hover:bg-slate-800/90 border border-white/15 text-slate-200 font-semibold text-xs rounded-xl flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 text-amber-400" /> Voltar ao Menu
        </button>

        <div className="text-right min-w-0">
          <div className="font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.22em] text-amber-300/90 truncate">
            Documentário Esportivo · Arquivo Cronológico
          </div>
          <h1 className="font-editorial text-xl sm:text-3xl mobile-land:text-lg font-bold tracking-tight text-white">
            Modos de Carreira
          </h1>
        </div>
      </header>

      {/* Main Split Documentary Showcase */}
      <div className="grid grid-cols-1 lg:grid-cols-12 mobile-land:grid-cols-12 gap-5 mobile-land:gap-3 max-w-7xl w-full mx-auto my-auto py-4 mobile-land:py-2 items-stretch min-h-0">
        {/* LEFT (7 cols): Modo História — Ayrton Senna (Kart, Base e F1 1984-1994) */}
        <section className="doc-stagger-1 lg:col-span-7 mobile-land:col-span-7 bg-[#080d18]/84 backdrop-blur-xl border border-amber-400/25 rounded-2xl p-5 sm:p-6 mobile-land:p-3 flex flex-col justify-between shadow-2xl overflow-hidden">
          <div className="flex flex-col gap-3.5 mobile-land:gap-2 min-h-0">
            {/* Documentary Masthead */}
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-3.5 mobile-land:pb-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-emerald-400">
                  <span>Documentário Esportivo</span>
                  <span className="text-slate-600">·</span>
                  <span className="text-amber-300">Kart, Base &amp; F1 (1984–1994)</span>
                  <span className="text-slate-600">·</span>
                  <span className="text-slate-400 tabular-nums">
                    {completedCount}/{STORY_CHAPTERS.length} Selos
                  </span>
                </div>
                <h2 className="font-editorial text-2xl sm:text-3xl mobile-land:text-lg font-bold text-white mt-0.5 leading-tight">
                  Modo História — Ayrton Senna
                </h2>
              </div>

              {/* Scope Switcher: Full Career vs F1 1984-1994 vs Kart & Base */}
              <div className="flex items-center bg-[#050811]/85 border border-white/10 rounded-xl p-1 shrink-0 gap-0.5">
                <button
                  type="button"
                  onClick={() => setTimelineScope('all')}
                  className={`px-2.5 py-1.5 mobile-land:py-1 text-[10px] font-mono uppercase tracking-wider rounded-lg transition-colors whitespace-nowrap ${
                    timelineScope === 'all'
                      ? 'bg-amber-400 text-slate-950 font-bold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Kart à F1
                </button>
                <button
                  type="button"
                  onClick={() => setTimelineScope('f1')}
                  className={`px-2.5 py-1.5 mobile-land:py-1 text-[10px] font-mono uppercase tracking-wider rounded-lg transition-colors whitespace-nowrap ${
                    timelineScope === 'f1'
                      ? 'bg-amber-400 text-slate-950 font-bold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  F1 1984–1994
                </button>
                <button
                  type="button"
                  onClick={() => setTimelineScope('base')}
                  className={`px-2.5 py-1.5 mobile-land:py-1 text-[10px] font-mono uppercase tracking-wider rounded-lg transition-colors whitespace-nowrap ${
                    timelineScope === 'base'
                      ? 'bg-amber-400 text-slate-950 font-bold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Kart &amp; Base
                </button>
              </div>
            </div>

            {/* Selected Chapter Documentary Card */}
            <div
              className={`relative rounded-xl overflow-hidden border bg-[#060912] ${
                inspectedStatus.isCurrent && !inspectedStatus.completed
                  ? 'border-amber-400/75 shadow-[0_0_24px_rgba(251,191,36,0.12)]'
                  : 'border-white/12'
              }`}
            >
              <img
                src={STORY_ERA_IMAGES[inspectedChapter.eraId] || STORY_ERA_IMAGES.f1_mclaren}
                alt={inspectedChapter.title}
                className={`absolute inset-0 w-full h-full object-cover opacity-35 blur-[2px] scale-105 transition-all duration-500 ${
                  inspectedStatus.locked ? 'grayscale opacity-20' : ''
                }`}
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#050811]/95 via-[#050811]/86 to-[#050811]/65" />

              <div className="relative z-10 p-4 mobile-land:p-2.5 flex flex-col sm:flex-row gap-3.5 mobile-land:gap-2.5 items-start justify-between">
                <div className="min-w-0 flex-1 space-y-1.5 mobile-land:space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] mobile-land:text-[10px] tabular-nums">
                    <span className="px-1.5 py-0.5 rounded bg-white/10 text-slate-200 font-bold text-[9px] tracking-wider">
                      {getCategoryBadgeLabel(inspectedChapter)}
                    </span>
                    <span className="font-bold text-amber-300">{inspectedChapter.year}</span>
                    <span className="text-slate-600">·</span>
                    <span className="text-slate-200 font-semibold">{inspectedTeam}</span>
                    <span className="text-slate-600">·</span>
                    <span className="text-cyan-300 flex items-center gap-1">
                      <MapPin className="w-3 h-3 shrink-0" />
                      {inspectedLocation}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-editorial text-lg sm:text-xl mobile-land:text-sm font-bold text-white leading-snug">
                      {inspectedChapter.title}
                    </h3>
                    {inspectedStatus.locked ? (
                      <span
                        title="Capítulo bloqueado"
                        className="inline-flex items-center gap-1 text-[10px] font-mono uppercase text-slate-400 bg-slate-900/90 border border-white/10 px-2 py-0.5 rounded-lg shrink-0"
                      >
                        <Lock className="w-3 h-3 text-slate-400" /> Bloqueado
                      </span>
                    ) : inspectedStatus.completed ? (
                      <span
                        title="Capítulo concluído com selo e estrelas"
                        className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase text-emerald-300 bg-emerald-950/65 border border-emerald-500/45 px-2 py-0.5 rounded-lg shrink-0"
                      >
                        <Award className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Selo</span>
                        <StarRow stars={inspectedStatus.stars} size="sm" />
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase text-amber-300 bg-amber-400/15 border border-amber-400/50 px-2 py-0.5 rounded-lg shrink-0 font-bold">
                        <Compass className="w-3 h-3 text-amber-400" /> Em Destaque
                      </span>
                    )}
                  </div>

                  <div className="text-xs mobile-land:text-[10px] font-mono text-amber-200/90 truncate">
                    {inspectedChapter.carDisplayLabel}
                  </div>

                  <p className="text-xs mobile-land:text-[11px] text-slate-300 leading-relaxed line-clamp-2">
                    {inspectedShortSummary}
                  </p>
                </div>

                {/* Archival Frame Thumbnail */}
                <div className="hidden sm:block mobile-land:hidden w-32 aspect-[16/10] rounded-lg overflow-hidden border border-white/15 shrink-0 shadow-lg relative">
                  <img
                    src={STORY_ERA_IMAGES[inspectedChapter.eraId] || STORY_ERA_IMAGES.f1_mclaren}
                    alt={inspectedChapter.title}
                    className={`w-full h-full object-cover transition-all duration-500 ${
                      inspectedStatus.locked ? 'grayscale opacity-50' : ''
                    }`}
                  />
                  {inspectedStatus.locked && (
                    <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                      <Lock className="w-5 h-5 text-slate-200" />
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Chronological Chapters Timeline (Kart, Base & F1 1984 to 1994) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.18em] text-slate-400 px-0.5">
                <span>Linha do Tempo · Selecione um capítulo</span>
                <span className="tabular-nums text-slate-300">
                  {visibleChapters.length} de {STORY_CHAPTERS.length} Capítulos
                </span>
              </div>

              <div className="max-h-[218px] sm:max-h-[246px] mobile-land:max-h-[126px] overflow-y-auto pr-1 space-y-1.5">
                {visibleChapters.map(({ chap, index }) => {
                  const { locked, completed, stars, isCurrent } = getChapterStatus(chap, index);
                  const selected = index === inspectedIdx;
                  const teamName = getTeamShortName(chap);
                  const locationName = getLocationLabel(chap);
                  const shortDesc = getChapterShortSummary(chap);

                  return (
                    <button
                      key={chap.id}
                      type="button"
                      onClick={() => setSelectedChapterIdx(index)}
                      className={`w-full text-left px-3 py-2.5 mobile-land:px-2.5 mobile-land:py-1.5 rounded-xl border transition-all flex items-center justify-between gap-3 tabular-nums ${
                        selected
                          ? 'bg-amber-400/16 border-amber-400 text-white shadow-lg'
                          : isCurrent
                          ? 'bg-amber-500/10 border-amber-400/60 text-white hover:border-amber-300'
                          : locked
                          ? 'bg-[#060911]/70 border-white/5 text-slate-400 hover:border-white/15'
                          : 'bg-[#060911]/90 border-white/10 text-slate-200 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        {/* Year & Tier Marker */}
                        <div className="w-20 sm:w-24 shrink-0 font-mono text-xs mobile-land:text-[10px] font-bold pt-0.5">
                          <span className={locked ? 'text-slate-500' : 'text-amber-300'}>
                            {chap.year}
                          </span>
                          <div className="text-[10px] text-slate-400 font-normal">
                            Cap. {chap.chapterNumber} · {getCategoryBadgeLabel(chap)}
                          </div>
                        </div>

                        {/* Team · Car · Track · Short Summary */}
                        <div className="min-w-0 flex-1">
                          <div className="text-xs mobile-land:text-[11px] font-bold text-white truncate flex items-center gap-1.5">
                            <span className={locked ? 'text-slate-400' : 'text-white'}>
                              {teamName}
                            </span>
                            <span className="text-slate-600">·</span>
                            <span className="text-cyan-300/90 font-medium truncate">
                              {locationName}
                            </span>
                          </div>
                          <div className="text-[11px] mobile-land:text-[10px] text-amber-200/85 truncate mt-0.5">
                            {chap.carDisplayLabel}
                          </div>
                          <div className="text-[10px] mobile-land:hidden text-slate-400 truncate mt-0.5">
                            {shortDesc}
                          </div>
                        </div>
                      </div>

                      {/* Right Status Indicator: Lock, Seal + Stars, or Current Highlight */}
                      <div className="shrink-0 flex flex-col items-end gap-1">
                        {locked ? (
                          <div
                            title="Bloqueado"
                            className="w-7 h-7 mobile-land:w-6 mobile-land:h-6 rounded-lg bg-slate-900/90 border border-white/10 flex items-center justify-center text-slate-500"
                          >
                            <Lock className="w-3.5 h-3.5" />
                          </div>
                        ) : completed ? (
                          <div className="flex flex-col items-end gap-0.5">
                            <div
                              title="Capítulo Concluído"
                              className="flex items-center gap-1 text-[10px] font-mono uppercase text-emerald-300 bg-emerald-950/60 border border-emerald-500/45 px-2 py-0.5 rounded-lg"
                            >
                              <Award className="w-3 h-3 text-emerald-400" />
                              <span className="hidden sm:inline mobile-land:hidden">Selo</span>
                            </div>
                            <StarRow stars={stars} size="sm" />
                          </div>
                        ) : isCurrent ? (
                          <span className="px-2 py-1 rounded-lg bg-amber-400/20 border border-amber-400/70 text-[10px] font-mono uppercase text-amber-300 font-bold">
                            Atual
                          </span>
                        ) : null}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Primary Actions Footer */}
          <div className="pt-3.5 mobile-land:pt-2 mt-3 mobile-land:mt-1.5 border-t border-white/10 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
            <div className="text-[11px] mobile-land:text-[10px] text-slate-400 truncate">
              Em destaque:{' '}
              <strong className="text-slate-200">
                {continueTargetChapter.year} · {continueTargetChapter.title}
              </strong>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {storyUnlockedIndex > 0 && (
                <button
                  type="button"
                  onClick={onRestartSennaStory}
                  className="min-h-[44px] mobile-land:min-h-[36px] py-2.5 px-3.5 mobile-land:py-1.5 mobile-land:px-3 bg-[#060911] hover:bg-slate-800 border border-white/15 text-slate-200 font-semibold text-xs rounded-xl flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-amber-400" /> Ver Prólogo
                </button>
              )}

              <button
                type="button"
                onClick={() => onContinueSennaStory(continueTargetIdx)}
                className="min-h-[46px] mobile-land:min-h-[38px] flex-1 sm:flex-initial px-6 py-2.5 mobile-land:py-1.5 mobile-land:px-4 bg-gradient-to-r from-emerald-400 via-amber-400 to-yellow-400 hover:brightness-110 text-slate-950 font-display font-black text-sm mobile-land:text-xs rounded-xl flex items-center justify-center gap-2 shadow-xl whitespace-nowrap transition-transform active:scale-95"
              >
                <Play className="w-4 h-4 fill-current" />
                Continuar
              </button>
            </div>
          </div>
        </section>

        {/* RIGHT (5 cols): Minha Carreira — Editorial Dossier Card */}
        <section className="doc-stagger-2 lg:col-span-5 mobile-land:col-span-5 bg-[#080d18]/82 backdrop-blur-xl border border-cyan-400/25 rounded-2xl p-5 sm:p-6 mobile-land:p-3 flex flex-col justify-between shadow-2xl">
          <div className="space-y-4 mobile-land:space-y-2">
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3.5 mobile-land:pb-2">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-cyan-400">
                  Carreira Personalizada · Kart à Fórmula 1
                </div>
                <h2 className="font-editorial text-2xl sm:text-3xl mobile-land:text-lg font-bold text-white mt-0.5 leading-tight">
                  Minha Carreira
                </h2>
              </div>
              <div className="w-10 h-10 mobile-land:w-8 mobile-land:h-8 rounded-xl bg-cyan-400/15 border border-cyan-400/40 text-cyan-300 flex items-center justify-center shrink-0">
                <User className="w-5 h-5 mobile-land:w-4 mobile-land:h-4" />
              </div>
            </div>

            {myCareerSave ? (
              <div className="space-y-3 mobile-land:space-y-2 tabular-nums">
                {/* Driver & Team */}
                <div className="bg-[#060912]/90 border border-white/10 rounded-xl p-3.5 mobile-land:p-2.5">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-wider text-slate-400">
                    <span>
                      {tierInfo?.shortName} · Temporada {myCareerSave.seasonNumber}
                    </span>
                    <span className="text-cyan-300">{myCareerSave.currentAge} anos</span>
                  </div>
                  <div
                    dir="ltr"
                    className="font-editorial text-lg mobile-land:text-sm font-bold text-white mt-1 truncate"
                  >
                    {getDriverFullName(myCareerSave.driver)}{' '}
                    <span className="font-mono text-amber-300">
                      #{myCareerSave.driver.carNumber}
                    </span>
                  </div>
                  <div className="text-xs mobile-land:text-[11px] text-slate-300 mt-0.5 truncate">
                    {myCareerSave.contract.teamName} · {myCareerSave.contract.role}
                  </div>
                </div>

                {/* Standings & Next Race */}
                <div className="grid grid-cols-2 gap-2.5 mobile-land:gap-1.5">
                  <div className="bg-[#060912]/90 border border-white/10 rounded-xl p-3 mobile-land:p-2">
                    <div className="text-[10px] font-mono uppercase text-slate-400">
                      Campeonato
                    </div>
                    <div className="text-lg mobile-land:text-sm font-mono font-bold text-amber-300 mt-0.5">
                      P{careerRank}{' '}
                      <span className="text-xs text-slate-300 font-normal">
                        ({careerPoints} pts)
                      </span>
                    </div>
                    <div className="text-[11px] mobile-land:text-[10px] text-slate-400 mt-0.5">
                      {myCareerSave.stats.wins}V · {myCareerSave.stats.podiums} Pódios
                    </div>
                  </div>

                  <div className="bg-[#060912]/90 border border-white/10 rounded-xl p-3 mobile-land:p-2">
                    <div className="text-[10px] font-mono uppercase text-slate-400">
                      Próxima Etapa
                    </div>
                    <div className="text-sm mobile-land:text-xs font-bold text-white mt-0.5 truncate">
                      {careerNextTrack?.name}
                    </div>
                    <div className="text-[11px] mobile-land:text-[10px] text-cyan-300 mt-0.5 flex items-center gap-1">
                      {careerNextTrack?.weather === 'rain' ? (
                        <CloudRain className="w-3 h-3 text-sky-400 shrink-0" />
                      ) : careerNextTrack?.weather === 'fog' ? (
                        <CloudFog className="w-3 h-3 text-slate-300 shrink-0" />
                      ) : careerNextTrack?.weather === 'sunset' ? (
                        <Sunset className="w-3 h-3 text-amber-400 shrink-0" />
                      ) : (
                        <Sun className="w-3 h-3 text-amber-300 shrink-0" />
                      )}
                      <span>
                        {careerNextTrack?.weather === 'rain'
                          ? 'Chuva'
                          : careerNextTrack?.weather === 'fog'
                          ? 'Neblina'
                          : careerNextTrack?.weather === 'sunset'
                          ? 'Entardecer'
                          : 'Tempo Bom'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Sponsor & Contract */}
                <div className="bg-[#060912]/90 border border-white/10 rounded-xl p-3 mobile-land:p-2 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="text-[10px] font-mono uppercase text-slate-400">
                      Patrocínio · Contrato
                    </div>
                    <div className="font-semibold text-white truncate mt-0.5 flex items-center gap-1.5">
                      <span
                        className="w-2 h-2 rounded-xs shrink-0"
                        style={{ backgroundColor: careerSponsor.accentColor }}
                      />
                      <span className="truncate">{careerSponsor.name}</span>
                    </div>
                  </div>
                  <div className="text-right font-mono text-[11px] text-emerald-400 shrink-0">
                    Meta P{myCareerSave.contract.targetPosition}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3 mobile-land:space-y-2">
                <p className="text-sm mobile-land:text-xs text-slate-300 leading-relaxed">
                  Construa sua trajetória do zero: crie seu piloto em 3D, assine contratos de
                  equipe, gerencie patrocinadores e upgrades aerodinâmicos do Kart até o título na
                  Fórmula 1.
                </p>
                <div className="bg-[#060912]/90 border border-white/10 rounded-xl p-4 mobile-land:p-2.5 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Estúdio 3D com capacete, macacão e número próprios</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Contratos, upgrades do carro, imprensa e rivais dinâmicos</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 mobile-land:gap-2 pt-3.5 mobile-land:pt-2 mt-4 mobile-land:mt-2 border-t border-white/10">
            {myCareerSave ? (
              <>
                <button
                  type="button"
                  onClick={onContinueMyCareer}
                  className="min-h-[46px] mobile-land:min-h-[38px] flex-1 py-2.5 px-4 mobile-land:py-1.5 mobile-land:px-3 bg-gradient-to-r from-cyan-400 to-emerald-400 hover:brightness-110 text-slate-950 font-display font-black text-sm mobile-land:text-xs rounded-xl flex items-center justify-center gap-2 shadow-xl whitespace-nowrap transition-transform active:scale-95"
                >
                  <Trophy className="w-4 h-4" /> Continuar Carreira
                </button>
                <button
                  type="button"
                  onClick={onNewMyCareer}
                  className="min-h-[46px] mobile-land:min-h-[38px] py-2.5 px-3.5 mobile-land:py-1.5 mobile-land:px-3 bg-[#060911] hover:bg-slate-800 border border-white/15 text-slate-200 font-semibold text-xs rounded-xl flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                >
                  <Plus className="w-4 h-4 text-cyan-400" /> Nova Carreira
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onNewMyCareer}
                className="min-h-[46px] mobile-land:min-h-[38px] w-full py-2.5 px-4 mobile-land:py-1.5 mobile-land:px-3 bg-gradient-to-r from-cyan-400 to-emerald-400 hover:brightness-110 text-slate-950 font-display font-black text-sm mobile-land:text-xs rounded-xl flex items-center justify-center gap-2 shadow-xl whitespace-nowrap transition-transform active:scale-95"
              >
                <Flag className="w-4 h-4" /> Criar Piloto e Iniciar Carreira
              </button>
            )}
          </div>
        </section>
      </div>

      <footer className="max-w-7xl w-full mx-auto text-center font-mono text-[10px] uppercase tracking-[0.18em] text-slate-400 border-t border-white/10 pt-2.5 mobile-land:pt-1 shrink-0">
        Progresso independente salvo automaticamente na sua conta
      </footer>
    </div>
  );
};
