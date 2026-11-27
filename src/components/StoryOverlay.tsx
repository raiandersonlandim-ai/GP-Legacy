import React, { useEffect, useMemo, useState } from 'react';
import {
  CarCustomization,
  PaddockNpcDef,
  PaddockZoneId,
  StoryChapter,
  StoryCutsceneBeat,
  StoryEraId,
} from '../types/game';
import {
  STORY_CHAPTERS,
  STORY_ERA_IMAGES,
  StoryPrologueAct,
} from '../data/storyChapters';
import { TRACK_THEMES } from '../game/trackBuilder';
import { NarratorCaption } from '../audio/narrator';
import { GameLogo } from './GameLogo';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Film,
  Flag,
  Lock,
  MapPin,
  MessageSquare,
  Play,
  Radio,
  SkipForward,
  Sliders,
  Star,
  Trophy,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { StoryChapterProgress } from '../types/game';

export type StoryCinematicPhase = 'prologue' | 'chapter_intro' | 'chapter_conclusion';

interface StoryOverlayProps {
  mode: 'cinematic' | 'paddock';
  cinematicPhase?: StoryCinematicPhase;
  prologueAct?: StoryPrologueAct;
  prologueActIndex?: number;
  totalPrologueActs?: number;
  chapterBeat?: StoryCutsceneBeat;
  chapterBeatIndex?: number;
  totalChapterBeats?: number;
  onPrevCinematicBeat?: () => void;
  onNextCinematicBeat?: () => void;
  onSkipCinematic?: () => void;
  narratorMuted?: boolean;
  onToggleNarratorMute?: () => void;
  narratorCaption?: NarratorCaption | null;
  filmFilterEnabled?: boolean;
  onToggleFilmFilter?: () => void;
  chapter?: StoryChapter;
  totalChapters?: number;
  currentZone?: PaddockZoneId;
  nearestNpc?: PaddockNpcDef | null;
  activeDialogueNpc?: PaddockNpcDef | null;
  customization?: CarCustomization;
  unlockedTrophies?: string[];
  onTeleportZone?: (zone: PaddockZoneId) => void;
  onTalkNpc?: (npc: PaddockNpcDef) => void;
  onCloseDialogue?: () => void;
  onSelectSetup?: (preset: CarCustomization['setupPreset']) => void;
  onLaunchRace?: () => void;
  onSelectChapterIndex?: (idx: number) => void;
  onReplayChapterCutscene?: (idx: number, phase: 'intro' | 'conclusion') => void;
  onStartChapterRace?: (idx: number) => void;
  unlockedChapterIndex?: number;
  storyChaptersProgress?: Record<string, StoryChapterProgress>;
  onBackMenu?: () => void;
  onMobileWalkInput?: (dir: { forward: boolean; backward: boolean; left: boolean; right: boolean }) => void;
}

const ZONE_BUTTONS: { id: PaddockZoneId; label: string }[] = [
  { id: 'garagem', label: 'Garagem' },
  { id: 'boxes', label: 'Boxes' },
  { id: 'paddock', label: 'Paddock' },
  { id: 'briefing', label: 'Briefing' },
  { id: 'podio', label: 'Pódio' },
];

const ERA_ACCENT_TEXT: Record<StoryEraId, string> = {
  kart_inicio: 'text-emerald-300',
  kart_mundial: 'text-emerald-300',
  formula_ford: 'text-amber-300',
  formula_3: 'text-rose-300',
  f1_toleman: 'text-sky-300',
  f1_lotus: 'text-yellow-300',
  f1_mclaren: 'text-red-300',
  f1_mundiais: 'text-amber-300',
  f1_ultimas: 'text-cyan-300',
};

const getChapterTeam = (chap: StoryChapter): string =>
  chap.seasonSummary.teamAndChassis.split('·')[0].trim();

const getChapterLocation = (chap: StoryChapter): string => {
  const theme = TRACK_THEMES[chap.trackId];
  return theme ? `${theme.name}, ${theme.country}` : chap.subtitle;
};

const EraArchivePhoto: React.FC<{
  eraId: StoryEraId;
  alt: string;
  className?: string;
}> = ({ eraId, alt, className = '' }) => {
  const [failed, setFailed] = useState(false);
  const src = STORY_ERA_IMAGES[eraId] || STORY_ERA_IMAGES.kart_inicio;

  if (failed || !src) {
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-amber-950/60 border border-white/10 ${className}`}
      >
        <div className="flex flex-col items-center gap-1 text-amber-400/80">
          <Film className="w-6 h-6" />
          <span className="font-mono text-[10px] uppercase tracking-widest">Acervo Senna</span>
        </div>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
};

export const StoryOverlay: React.FC<StoryOverlayProps> = ({
  mode,
  cinematicPhase = 'prologue',
  prologueAct,
  prologueActIndex = 0,
  totalPrologueActs = 3,
  chapterBeat,
  chapterBeatIndex = 0,
  totalChapterBeats = 1,
  onPrevCinematicBeat,
  onNextCinematicBeat,
  onSkipCinematic,
  narratorMuted = false,
  onToggleNarratorMute,
  narratorCaption,
  filmFilterEnabled = true,
  onToggleFilmFilter,
  chapter,
  totalChapters = STORY_CHAPTERS.length,
  currentZone = 'garagem',
  nearestNpc,
  activeDialogueNpc,
  customization,
  unlockedTrophies = [],
  onTeleportZone,
  onTalkNpc,
  onCloseDialogue,
  onSelectSetup,
  onLaunchRace,
  onSelectChapterIndex,
  onReplayChapterCutscene,
  onStartChapterRace,
  unlockedChapterIndex = 0,
  storyChaptersProgress = {},
  onBackMenu,
  onMobileWalkInput,
}) => {
  const [lineIndex, setLineIndex] = useState(0);
  const [showTimeline, setShowTimeline] = useState(false);
  const [dossierOpen, setDossierOpen] = useState(false);
  const [timelineScope, setTimelineScope] = useState<'all' | 'f1' | 'base'>('all');
  const [inspectedChapterIdx, setInspectedChapterIdx] = useState<number>(
    chapter ? Math.max(0, chapter.chapterNumber - 1) : 0
  );

  useEffect(() => {
    if (chapter) {
      setInspectedChapterIdx(Math.max(0, chapter.chapterNumber - 1));
    }
  }, [chapter?.chapterNumber]);

  useEffect(() => {
    setLineIndex(0);
  }, [activeDialogueNpc?.id]);

  const timelineChapters = useMemo(() => {
    return STORY_CHAPTERS.map((chap, idx) => ({ chap, idx })).filter(({ chap }) => {
      if (timelineScope === 'f1') return chap.categoryTier === 'f1';
      if (timelineScope === 'base') return chap.categoryTier !== 'f1';
      return true;
    });
  }, [timelineScope]);

  // === CINEMATIC MODE (PROLOGUE / CHAPTER INTRO / CHAPTER CONCLUSION) ===
  if (mode === 'cinematic') {
    const isPrologue = cinematicPhase === 'prologue' && prologueAct;
    const activeIndex = isPrologue ? prologueActIndex : chapterBeatIndex;
    const totalBeats = isPrologue ? totalPrologueActs : totalChapterBeats;

    const yearText = isPrologue
      ? prologueAct.yearLabel
      : `${chapter?.year || ''} · ${chapter?.eraLabel || 'Campanha Senna'}`;
    const headlineText = isPrologue
      ? prologueAct.headline
      : chapterBeat?.headline || chapter?.title || '';
    const trackTheme = chapter ? TRACK_THEMES[chapter.trackId] : undefined;
    const locationText = isPrologue
      ? prologueAct.location
      : trackTheme
      ? `${trackTheme.name}, ${trackTheme.country}`
      : chapter?.subtitle || '';
    const subtitleText = isPrologue
      ? prologueAct.location
      : `${locationText} · ${chapter?.carDisplayLabel || ''}`;
    const speakerLabel = isPrologue
      ? prologueAct.speaker
      : chapterBeat?.speaker || 'NARRADOR HISTÓRICO';
    const dialogueText = isPrologue
      ? prologueAct.narration
      : chapterBeat?.dialogue || '';
    const narrationSub = isPrologue ? null : chapterBeat?.narration;
    const phaseLabel =
      cinematicPhase === 'prologue'
        ? 'PRÓLOGO HISTÓRICO'
        : cinematicPhase === 'chapter_conclusion'
        ? `ENCERRAMENTO · CAPÍTULO ${chapter?.chapterNumber || 1}/${totalChapters}`
        : `ABERTURA · CAPÍTULO ${chapter?.chapterNumber || 1}/${totalChapters}`;
    const isSlowMoBeat =
      Boolean(chapterBeat?.slowMo) ||
      chapterBeat?.cameraCue === 'rival_faceoff' ||
      chapterBeat?.cameraCue === 'victory_lap' ||
      chapterBeat?.cameraCue === 'grid_sweep' ||
      (isPrologue && activeIndex === 1);
    const transitionKey = `${cinematicPhase}-${chapter?.id || 'prologue'}-${activeIndex}`;

    const isLastBeat = activeIndex >= totalBeats - 1;
    const nextButtonLabel =
      cinematicPhase === 'prologue'
        ? isLastBeat
          ? 'Iniciar Capítulos'
          : 'Próxima Cena'
        : cinematicPhase === 'chapter_conclusion'
        ? isLastBeat
          ? chapter && chapter.chapterNumber >= totalChapters
            ? 'Finalizar O Legado'
            : 'Próxima Temporada'
          : 'Continuar Epílogo'
        : isLastBeat
        ? 'Entrar no Paddock'
        : 'Próxima Cena';

    const eraForImage: StoryEraId = isPrologue
      ? activeIndex === 0
        ? 'kart_inicio'
        : activeIndex === 1
        ? 'formula_3'
        : 'f1_toleman'
      : chapter?.eraId || 'f1_mclaren';

    return (
      <div className="absolute inset-0 z-40 flex flex-col justify-between pointer-events-none select-none">
        {/* Smooth film dissolve curtain on scene change */}
        <div
          key={`curtain-${transitionKey}`}
          aria-hidden="true"
          className="story-curtain-dissolve pointer-events-none absolute inset-0 bg-[#03050a] z-10"
        />

        {/* Top Letterbox Cinema Bar */}
        <div className="relative z-20 w-full h-9 sm:h-11 mobile-land:h-4 bg-[#04060c]/95 border-b border-white/10 shrink-0 flex items-center justify-between gap-3 px-4 sm:px-8 text-[10px] font-mono uppercase tracking-[0.2em] text-amber-300/80">
          <span className="truncate">
            {isPrologue
              ? `PRÓLOGO · ${prologueAct.yearLabel}`
              : `CAPÍTULO ${chapter?.chapterNumber || 1} · ${chapter?.year || ''} · ${locationText}`}
          </span>
          <div className="flex items-center gap-3 shrink-0">
            {isSlowMoBeat && (
              <span className="hidden sm:inline text-cyan-300 font-bold">
                CÂMERA LENTA
              </span>
            )}
            <GameLogo size="small" animated={Boolean(isPrologue)} className="hidden sm:inline-flex mobile-land:hidden" />
          </div>
        </div>

        <div
          key={transitionKey}
          className="story-beat-enter relative z-20 flex-1 flex flex-col justify-between p-4 sm:p-6 md:p-8 mobile-land:px-[max(14px,env(safe-area-inset-left))] mobile-land:py-2 max-w-6xl w-full mx-auto min-h-0"
        >
          {/* Top Documentary Card & Skip/Audio Controls */}
          <div className="flex flex-wrap justify-between items-start gap-3 mobile-land:gap-2">
            <div className="bg-[#070b14]/86 backdrop-blur-xl border border-amber-400/35 rounded-2xl p-3.5 sm:p-4 mobile-land:p-2 shadow-2xl max-w-xl mobile-land:max-w-md flex items-center gap-3.5 mobile-land:gap-2.5 pointer-events-auto">
              <div className="hidden sm:block mobile-land:w-16 mobile-land:h-11 w-24 h-16 rounded-xl overflow-hidden border border-white/15 shrink-0">
                <EraArchivePhoto
                  eraId={eraForImage}
                  alt={headlineText}
                  className="w-full h-full"
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[11px] mobile-land:text-[9px] font-mono uppercase tracking-wider text-amber-400 font-bold">
                  <span>{phaseLabel}</span>
                  <span className="text-slate-500">·</span>
                  <span className="text-emerald-400 tabular-nums">
                    Cena {activeIndex + 1}/{totalBeats}
                  </span>
                </div>
                <h2 className="font-editorial text-lg sm:text-2xl mobile-land:text-sm font-bold text-white leading-tight mt-0.5 truncate">
                  {headlineText}
                </h2>
                <div className="text-[11px] sm:text-xs mobile-land:text-[10px] text-slate-300 mt-0.5 truncate">
                  {yearText} — {subtitleText}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 pointer-events-auto">
              {onToggleFilmFilter && (
                <button
                  type="button"
                  onClick={onToggleFilmFilter}
                  aria-label={filmFilterEnabled ? 'Desativar filme de época' : 'Ativar filme de época'}
                  className={`min-h-[44px] min-w-[44px] mobile-land:min-h-[36px] mobile-land:min-w-[36px] px-3 py-2 mobile-land:px-2.5 mobile-land:py-1.5 border rounded-xl flex items-center justify-center gap-1.5 text-xs font-bold shadow-xl backdrop-blur-md transition-colors ${
                    filmFilterEnabled
                      ? 'bg-[#070b14]/88 border-amber-400/50 text-amber-300 hover:bg-slate-800'
                      : 'bg-[#070b14]/88 border-white/15 text-slate-400 hover:bg-slate-800'
                  }`}
                >
                  <Film className="w-4 h-4" />
                  <span className="hidden md:inline mobile-land:hidden">
                    {filmFilterEnabled ? 'Película' : 'Sem Filtro'}
                  </span>
                </button>
              )}

              {onToggleNarratorMute && (
                <button
                  type="button"
                  onClick={onToggleNarratorMute}
                  aria-label={narratorMuted ? 'Ativar narração' : 'Silenciar narração'}
                  className="min-h-[44px] min-w-[44px] mobile-land:min-h-[36px] mobile-land:min-w-[36px] px-3 py-2 mobile-land:px-2.5 mobile-land:py-1.5 bg-[#070b14]/88 hover:bg-slate-800 backdrop-blur-md border border-white/15 text-slate-200 rounded-xl flex items-center justify-center gap-1.5 text-xs font-bold shadow-xl transition-colors"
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
                onClick={onSkipCinematic}
                className="min-h-[44px] mobile-land:min-h-[36px] px-4 py-2.5 mobile-land:px-3 mobile-land:py-1.5 bg-[#070b14]/88 hover:bg-slate-800 backdrop-blur-md border border-amber-400/55 text-amber-300 font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-xl transition-colors"
              >
                <SkipForward className="w-4 h-4" />
                <span>
                  {cinematicPhase === 'chapter_conclusion' ? 'Avançar' : 'Pular Cena'}
                </span>
              </button>
            </div>
          </div>

          {/* Bottom Narrative Dock & Beat Scrubber */}
          <div className="max-w-4xl w-full mx-auto bg-[#070b14]/86 backdrop-blur-xl border border-white/15 rounded-2xl p-4 sm:p-5 mobile-land:p-2.5 shadow-2xl pointer-events-auto">
            <div className="flex gap-2 mb-3 mobile-land:mb-1.5">
              {Array.from({ length: totalBeats }).map((_, idx) => (
                <div
                  key={idx}
                  className={`h-1.5 mobile-land:h-1 flex-1 rounded-sm transition-all duration-300 ${
                    idx <= activeIndex ? 'bg-amber-400' : 'bg-slate-800'
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-2 mb-1.5 mobile-land:mb-0.5">
              <Radio className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="font-mono text-[11px] mobile-land:text-[10px] font-bold uppercase tracking-widest text-amber-300">
                {speakerLabel}
              </span>
            </div>

            <p className="text-sm sm:text-base md:text-lg mobile-land:text-xs text-white leading-relaxed font-medium">
              {dialogueText}
            </p>

            {narrationSub && narrationSub !== dialogueText && (
              <p className="mt-2 pt-2 mobile-land:mt-1 mobile-land:pt-1 border-t border-white/10 text-xs sm:text-sm mobile-land:text-[11px] text-slate-300 leading-relaxed">
                {narrationSub}
              </p>
            )}

            <div className="flex justify-between items-center gap-3 mt-4 mobile-land:mt-2">
              {activeIndex > 0 && onPrevCinematicBeat ? (
                <button
                  type="button"
                  onClick={onPrevCinematicBeat}
                  className="min-h-[44px] mobile-land:min-h-[34px] px-4 py-2 mobile-land:px-3 mobile-land:py-1 bg-slate-900 hover:bg-slate-800 border border-white/15 text-slate-200 font-bold text-xs rounded-xl flex items-center gap-1.5 transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" /> Anterior
                </button>
              ) : (
                <div className="text-[11px] font-mono text-slate-400 hidden sm:block">
                  Arquivo Histórico · Ayrton Senna
                </div>
              )}

              <button
                type="button"
                onClick={onNextCinematicBeat}
                className="min-h-[44px] mobile-land:min-h-[34px] px-5 py-2.5 mobile-land:px-4 mobile-land:py-1 bg-gradient-to-r from-amber-400 to-emerald-400 hover:brightness-110 text-slate-950 font-display font-black text-xs sm:text-sm rounded-xl flex items-center gap-1.5 transition-all shadow-lg"
              >
                <span>{nextButtonLabel}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Letterbox Cinema Bar */}
        <div className="relative z-20 w-full h-7 sm:h-10 mobile-land:h-3 bg-[#04060c]/95 border-t border-white/10 shrink-0" />
      </div>
    );
  }

  if (!chapter) return null;

  const currentLine = activeDialogueNpc?.lines[lineIndex];
  const weatherLabel =
    chapter.weather === 'rain'
      ? 'Chuva'
      : chapter.weather === 'fog'
      ? 'Neblina'
      : chapter.weather === 'sunset'
      ? 'Entardecer'
      : 'Tempo Bom';

  const inspectedChapter = STORY_CHAPTERS[inspectedChapterIdx] || chapter;
  const inspectedSaved = storyChaptersProgress[inspectedChapter.id];
  const inspectedLocked = inspectedChapterIdx > unlockedChapterIndex;
  const inspectedCompleted =
    Boolean(inspectedSaved?.completed) ||
    inspectedChapterIdx < unlockedChapterIndex ||
    unlockedTrophies.includes(inspectedChapter.trophyId);
  const inspectedStars: 0 | 1 | 2 | 3 =
    inspectedSaved?.stars && inspectedSaved.stars > 0
      ? inspectedSaved.stars
      : inspectedCompleted
      ? 3
      : 0;
  const inspectedTeam = getChapterTeam(inspectedChapter);
  const inspectedLocation = getChapterLocation(inspectedChapter);
  const activeTeam = getChapterTeam(chapter);
  const activeLocation = getChapterLocation(chapter);

  const activeZoneLabel =
    ZONE_BUTTONS.find((z) => z.id === currentZone)?.label || 'Garagem';

  return (
    <div className="absolute inset-0 z-30 flex flex-col justify-between p-3 sm:p-5 md:p-6 mobile-land:px-[max(12px,env(safe-area-inset-left))] mobile-land:py-2 pointer-events-none select-none">
      {/* Top Bar: Slim Chapter Anchor (Left) + Single-Row Primary Actions (Right) */}
      <div className="flex flex-wrap justify-between items-start gap-3 mobile-land:gap-2">
        {/* Left: Compact Editorial Chapter Anchor + Expandable Dossier Drawer */}
        <div className="doc-panel-enter bg-[#060912]/78 backdrop-blur-xl border border-white/12 rounded-2xl p-3 sm:p-3.5 mobile-land:p-2 max-w-md mobile-land:max-w-xs w-full sm:w-auto shadow-2xl pointer-events-auto">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 mobile-land:gap-2 min-w-0">
              <div className="w-12 h-9 mobile-land:w-10 mobile-land:h-8 rounded-lg overflow-hidden border border-white/15 shrink-0">
                <EraArchivePhoto
                  eraId={chapter.eraId}
                  alt={chapter.title}
                  className="w-full h-full"
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] mobile-land:text-[9px] font-mono tabular-nums">
                  <span className="font-bold text-amber-400">
                    Cap. {chapter.chapterNumber}/{totalChapters} · {chapter.year}
                  </span>
                  <span className="text-slate-600" aria-hidden="true">·</span>
                  <span className="text-emerald-400 font-semibold">{weatherLabel}</span>
                  <span className="text-slate-600 hidden sm:inline" aria-hidden="true">·</span>
                  <span className="text-slate-300 hidden sm:inline truncate">{activeZoneLabel}</span>
                </div>
                <h1 className="font-editorial text-sm sm:text-base mobile-land:text-xs font-bold text-white leading-tight truncate">
                  {chapter.title}
                </h1>
                <p className="text-[11px] mobile-land:text-[9px] text-cyan-300/90 truncate">
                  {activeTeam} · {activeLocation}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setDossierOpen((v) => !v)}
              aria-expanded={dossierOpen}
              aria-label={dossierOpen ? 'Recolher dossiê do capítulo' : 'Abrir dossiê do capítulo'}
              className={`min-h-[36px] mobile-land:min-h-[30px] px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold flex items-center gap-1 shrink-0 transition-colors whitespace-nowrap ${
                dossierOpen
                  ? 'bg-amber-400/20 border-amber-400/60 text-amber-300'
                  : 'bg-slate-900/80 hover:bg-slate-800 border-white/12 text-slate-200'
              }`}
            >
              <span>Dossiê</span>
              {dossierOpen ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          {/* Always-visible 1-line Objective + Quick Actions */}
          <div className="mt-2 pt-2 border-t border-white/10 flex items-center justify-between gap-2 text-[11px] mobile-land:text-[10px]">
            <p className="text-slate-200 truncate flex-1">
              <span className="text-amber-300 font-semibold">Objetivo:</span>{' '}
              {chapter.storyTexts?.objetivo ?? chapter.objectiveText}
            </p>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setInspectedChapterIdx(Math.max(0, chapter.chapterNumber - 1));
                  setShowTimeline(true);
                }}
                className="min-h-[30px] px-2.5 py-1 bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 text-amber-300 text-[10px] font-semibold rounded-lg flex items-center gap-1 whitespace-nowrap transition-colors"
              >
                <Calendar className="w-3 h-3" /> Capítulos ({totalChapters})
              </button>
              {onReplayChapterCutscene && (
                <button
                  type="button"
                  onClick={() => onReplayChapterCutscene(chapter.chapterNumber - 1, 'intro')}
                  title="Rever Cena Intro"
                  aria-label="Rever Cena Intro"
                  className="min-h-[30px] px-2 py-1 bg-slate-900/85 hover:bg-slate-800 border border-white/12 text-cyan-300 text-[10px] font-semibold rounded-lg flex items-center gap-1 whitespace-nowrap transition-colors"
                >
                  <Film className="w-3 h-3" />
                  <span className="hidden md:inline mobile-land:hidden">Intro</span>
                </button>
              )}
            </div>
          </div>

          {/* Expandable Full Chapter Dossier Drawer */}
          {dossierOpen && (
            <div className="mt-2.5 pt-2.5 border-t border-white/10 space-y-2">
              <div className="text-[11px] font-mono text-amber-200/90 truncate">
                {chapter.carDisplayLabel}
              </div>

              <p className="text-[11px] mobile-land:hidden text-slate-300 leading-snug">
                <strong className="text-amber-300">Abertura ({chapter.year}):</strong>{' '}
                {chapter.storyTexts?.abertura ?? chapter.historicalContext}
              </p>

              <div className="flex flex-wrap gap-x-2 gap-y-1 text-[10px] text-slate-400">
                {chapter.challengesList.map((ch, idx) => (
                  <span key={idx}>
                    {idx > 0 && <span className="mr-2 text-slate-600">·</span>}
                    {ch}
                  </span>
                ))}
              </div>

              <div className="text-[10px] text-emerald-300/90 leading-snug">
                Resultado: {chapter.storyTexts?.resultado ?? chapter.historicalReferenceResult}
              </div>

              {onSelectChapterIndex && (
                <div className="grid grid-cols-6 gap-1 pt-1">
                  {Array.from({ length: totalChapters }).map((_, i) => {
                    const locked = i > unlockedChapterIndex;
                    const completed =
                      i < unlockedChapterIndex ||
                      unlockedTrophies.includes(STORY_CHAPTERS[i]?.trophyId || '');
                    const active = i + 1 === chapter.chapterNumber;
                    return (
                      <button
                        key={i}
                        type="button"
                        disabled={locked}
                        onClick={() => {
                          setDossierOpen(false);
                          onSelectChapterIndex(i);
                        }}
                        className={`min-h-[30px] py-1 text-[10px] font-mono font-bold rounded-md border flex items-center justify-center gap-1 transition-colors ${
                          active
                            ? 'bg-amber-400 text-slate-950 border-amber-300'
                            : locked
                            ? 'bg-slate-900/80 text-slate-600 border-white/5 cursor-not-allowed'
                            : completed
                            ? 'bg-emerald-950/50 hover:bg-emerald-900/60 text-emerald-300 border-emerald-500/40'
                            : 'bg-slate-900/90 hover:bg-slate-800 text-slate-300 border-white/15'
                        }`}
                      >
                        {locked ? <Lock className="w-2.5 h-2.5" /> : null}
                        <span>C{i + 1}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Controls: Single-Row Action Bar + Radio Caption */}
        <div className="flex flex-col items-end gap-2 pointer-events-auto ml-auto">
          <div className="flex items-center gap-2">
            {onToggleNarratorMute && (
              <button
                type="button"
                onClick={onToggleNarratorMute}
                aria-label={narratorMuted ? 'Ativar narração' : 'Desligar narração'}
                title={narratorMuted ? 'Ativar narração' : 'Desligar narração'}
                className="min-h-[42px] mobile-land:min-h-[36px] min-w-[42px] mobile-land:min-w-[36px] px-3 py-2 mobile-land:py-1.5 bg-[#060912]/82 hover:bg-slate-800 backdrop-blur-xl border border-white/14 text-slate-200 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 shadow-lg transition-colors whitespace-nowrap shrink-0"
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
              onClick={onBackMenu}
              className="min-h-[42px] mobile-land:min-h-[36px] px-3.5 py-2 mobile-land:py-1.5 bg-[#060912]/82 hover:bg-slate-800 backdrop-blur-xl border border-white/14 text-slate-200 text-xs font-semibold rounded-xl flex items-center gap-1.5 shadow-lg transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4 text-slate-400" /> Menu
            </button>

            <button
              type="button"
              onClick={onLaunchRace}
              className="min-h-[42px] mobile-land:min-h-[36px] px-5 py-2 mobile-land:px-4 mobile-land:py-1.5 bg-gradient-to-r from-amber-400 to-emerald-400 hover:brightness-110 text-slate-950 font-display font-black text-xs sm:text-sm mobile-land:text-xs rounded-xl flex items-center gap-2 shadow-xl transition-transform active:scale-95 whitespace-nowrap shrink-0"
            >
              <Flag className="w-4 h-4" /> Ir para a Pista
            </button>
          </div>

          {narratorCaption && (
            <div className="bg-[#060912]/88 backdrop-blur-xl border border-amber-400/45 px-3.5 py-2 rounded-xl max-w-md shadow-xl flex items-center gap-2 text-xs text-slate-100">
              <Radio className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="font-bold text-amber-300 shrink-0">{narratorCaption.speaker}:</span>
              <span className="line-clamp-2">{narratorCaption.text}</span>
            </div>
          )}
        </div>
      </div>

      {/* Bottom: Dialogue Modal OR Compact Zone Navigator & Interaction Prompt */}
      <div className="w-full max-w-5xl mx-auto flex flex-col items-center gap-2.5">
        {activeDialogueNpc && currentLine ? (
          <div className="w-full max-w-3xl bg-[#060912]/90 backdrop-blur-xl border border-amber-400/55 rounded-2xl p-4 sm:p-5 shadow-2xl pointer-events-auto">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-amber-400" />
                <span className="text-sm font-bold text-amber-400">
                  {currentLine.speaker}
                </span>
                <span className="text-xs text-slate-400 font-medium">
                  · {currentLine.role}
                </span>
              </div>
              <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                {lineIndex + 1}/{activeDialogueNpc.lines.length}
              </span>
            </div>

            <p className="text-sm md:text-base text-slate-100 leading-relaxed">
              &ldquo;{currentLine.text}&rdquo;
            </p>

            {activeDialogueNpc.id === 'npc_engineer' && (
              <div className="mt-4 pt-3 border-t border-white/10 flex flex-wrap gap-2">
                {(['balanced', 'downforce', 'top_speed'] as const).map((preset) => {
                  const selected = customization?.setupPreset === preset;
                  const label =
                    preset === 'balanced'
                      ? 'Acerto Equilibrado'
                      : preset === 'downforce'
                      ? '+ Downforce (Curva)'
                      : '+ Baixo Arrasto (Reta)';
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => onSelectSetup?.(preset)}
                      className={`min-h-[38px] px-3.5 py-1.5 text-xs font-bold rounded-lg border transition-colors whitespace-nowrap ${
                        selected
                          ? 'bg-emerald-400 text-slate-950 border-emerald-300'
                          : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-white/15'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex justify-between items-center mt-4">
              <button
                type="button"
                onClick={() => {
                  setLineIndex(0);
                  onCloseDialogue?.();
                }}
                className="min-h-[42px] px-4 py-2 bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs font-semibold rounded-xl border border-white/15 whitespace-nowrap"
              >
                Fechar Conversa
              </button>

              <button
                type="button"
                onClick={() => {
                  if (lineIndex < activeDialogueNpc.lines.length - 1) {
                    setLineIndex((n) => n + 1);
                  } else {
                    setLineIndex(0);
                    onCloseDialogue?.();
                  }
                }}
                className="min-h-[42px] px-5 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-black text-xs rounded-xl flex items-center gap-1.5 whitespace-nowrap"
              >
                {lineIndex < activeDialogueNpc.lines.length - 1 ? 'Continuar' : 'Entendido'}
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2 w-full">
            <div className="flex items-end justify-between w-full gap-3">
              {/* Mobile/Touch Walk Pad */}
              {onMobileWalkInput && (
                <div className="lg:hidden mobile-land:!grid pointer-events-auto grid grid-cols-3 gap-1 bg-[#060912]/82 border border-white/12 p-1.5 rounded-xl">
                  <div />
                  <button
                    type="button"
                    aria-label="Andar para frente"
                    onPointerDown={() =>
                      onMobileWalkInput({ forward: true, backward: false, left: false, right: false })
                    }
                    onPointerUp={() =>
                      onMobileWalkInput({ forward: false, backward: false, left: false, right: false })
                    }
                    onPointerCancel={() =>
                      onMobileWalkInput({ forward: false, backward: false, left: false, right: false })
                    }
                    className="w-11 h-11 rounded-lg bg-slate-800/90 active:bg-amber-400 active:text-slate-950 text-white flex items-center justify-center"
                  >
                    <ChevronUp className="w-5 h-5" />
                  </button>
                  <div />
                  <button
                    type="button"
                    aria-label="Andar para esquerda"
                    onPointerDown={() =>
                      onMobileWalkInput({ forward: false, backward: false, left: true, right: false })
                    }
                    onPointerUp={() =>
                      onMobileWalkInput({ forward: false, backward: false, left: false, right: false })
                    }
                    onPointerCancel={() =>
                      onMobileWalkInput({ forward: false, backward: false, left: false, right: false })
                    }
                    className="w-11 h-11 rounded-lg bg-slate-800/90 active:bg-amber-400 active:text-slate-950 text-white flex items-center justify-center"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Andar para trás"
                    onPointerDown={() =>
                      onMobileWalkInput({ forward: false, backward: true, left: false, right: false })
                    }
                    onPointerUp={() =>
                      onMobileWalkInput({ forward: false, backward: false, left: false, right: false })
                    }
                    onPointerCancel={() =>
                      onMobileWalkInput({ forward: false, backward: false, left: false, right: false })
                    }
                    className="w-11 h-11 rounded-lg bg-slate-800/90 active:bg-amber-400 active:text-slate-950 text-white flex items-center justify-center"
                  >
                    <ChevronDown className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Andar para direita"
                    onPointerDown={() =>
                      onMobileWalkInput({ forward: false, backward: false, left: false, right: true })
                    }
                    onPointerUp={() =>
                      onMobileWalkInput({ forward: false, backward: false, left: false, right: false })
                    }
                    onPointerCancel={() =>
                      onMobileWalkInput({ forward: false, backward: false, left: false, right: false })
                    }
                    className="w-11 h-11 rounded-lg bg-slate-800/90 active:bg-amber-400 active:text-slate-950 text-white flex items-center justify-center"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>
              )}

              <div className="flex-1 flex justify-center">
                {nearestNpc && (
                  <button
                    type="button"
                    onClick={() => {
                      setLineIndex(0);
                      onTalkNpc?.(nearestNpc);
                    }}
                    className="min-h-[46px] mobile-land:min-h-[38px] pointer-events-auto px-5 py-2.5 mobile-land:px-3.5 mobile-land:py-1.5 bg-[#060912]/88 hover:bg-slate-900 backdrop-blur-xl border border-emerald-400/75 text-white rounded-2xl shadow-2xl flex items-center gap-3 transition-transform hover:scale-[1.02]"
                  >
                    <MessageSquare className="w-4 h-4 text-emerald-400 shrink-0" />
                    <div className="text-left">
                      <div className="text-xs font-bold text-emerald-400">
                        [E] Conversar com {nearestNpc.name}
                      </div>
                      <div className="text-[11px] text-slate-300">{nearestNpc.role}</div>
                    </div>
                  </button>
                )}
              </div>
            </div>

            {/* Unified Slim Bottom Zone Dock + Setup + Race Info */}
            <div className="pointer-events-auto bg-[#060912]/80 backdrop-blur-xl border border-white/12 px-3 py-2 mobile-land:py-1 rounded-2xl flex flex-wrap items-center justify-between gap-2.5 w-full shadow-xl">
              <div className="flex items-center gap-1 overflow-x-auto">
                {ZONE_BUTTONS.map((z) => (
                  <button
                    key={z.id}
                    type="button"
                    onClick={() => onTeleportZone?.(z.id)}
                    className={`min-h-[34px] mobile-land:min-h-[28px] px-3 py-1.5 mobile-land:py-1 text-[11px] font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      currentZone === z.id
                        ? 'bg-amber-400 text-slate-950 font-bold'
                        : 'bg-slate-900/75 hover:bg-slate-800 text-slate-300'
                    }`}
                  >
                    {z.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-3 text-[11px] text-slate-300 tabular-nums ml-auto">
                {customization && (
                  <span className="hidden md:inline-flex items-center gap-1.5 text-slate-300">
                    <Sliders className="w-3.5 h-3.5 text-cyan-400" />
                    <span>
                      Setup:{' '}
                      <strong className="text-amber-300">
                        {customization.setupPreset === 'downforce'
                          ? 'Alto Downforce'
                          : customization.setupPreset === 'top_speed'
                          ? 'Vel. Final'
                          : 'Equilibrado'}
                      </strong>
                    </span>
                  </span>
                )}
                <span className="hidden lg:inline text-slate-500" aria-hidden="true">·</span>
                <span className="hidden lg:inline text-slate-400">
                  <strong className="text-slate-200">WASD</strong> caminhar ·{' '}
                  <strong className="text-emerald-400">E</strong> falar
                </span>
                <span className="hidden sm:inline text-slate-500" aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-amber-300 font-bold whitespace-nowrap">
                  <Trophy className="w-3.5 h-3.5" /> {chapter.laps} voltas · Grid P{chapter.startPosition}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* === SPORTS DOCUMENTARY TIMELINE ARCHIVE MODAL (1984 - 1994 & 1973 - 1994) === */}
      {showTimeline && (
        <div className="fixed inset-0 z-50 flex flex-col p-4 sm:p-6 md:p-8 mobile-land:p-2.5 pointer-events-auto overflow-y-auto">
          {/* Blurred Archival Documentary Photo Backdrop */}
          <div className="fixed inset-0 -z-10 pointer-events-none overflow-hidden bg-[#04060d]">
            <img
              src={STORY_ERA_IMAGES[inspectedChapter.eraId] || STORY_ERA_IMAGES.f1_mclaren}
              alt=""
              aria-hidden="true"
              className="doc-backdrop-drift w-full h-full object-cover opacity-30 blur-2xl transition-all duration-700"
            />
            <div className="absolute inset-0 bg-[#040710]/74 backdrop-blur-md" />
            <div className="absolute inset-0 story-film-warmth" />
            <div className="absolute inset-0 story-film-vignette" />
            <div className="absolute inset-0 story-film-grain opacity-30" />
          </div>

          <div className="doc-panel-enter max-w-6xl w-full mx-auto flex flex-col gap-4 mobile-land:gap-2 my-auto">
            {/* Header + Era Filter + Close */}
            <div className="flex flex-wrap items-center justify-between border-b border-white/12 pb-3.5 mobile-land:pb-2 gap-3">
              <div>
                <div className="font-mono text-[10px] sm:text-xs font-bold uppercase tracking-[0.22em] text-amber-400">
                  Documentário Interativo · Capítulos 1984 – 1994
                </div>
                <h2 className="font-editorial text-2xl sm:text-3xl mobile-land:text-lg font-bold text-white mt-0.5">
                  Linha do Tempo — Ayrton Senna
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex items-center bg-[#060912]/90 border border-white/12 rounded-xl p-1 gap-0.5">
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

                <button
                  type="button"
                  onClick={() => setShowTimeline(false)}
                  aria-label="Fechar linha do tempo"
                  className="min-h-[40px] mobile-land:min-h-[34px] px-3.5 mobile-land:px-3 py-2 mobile-land:py-1 bg-slate-900/90 hover:bg-slate-800 border border-white/15 rounded-xl text-slate-200 font-bold text-xs flex items-center gap-1.5 transition-colors"
                >
                  <X className="w-4 h-4" /> Fechar
                </button>
              </div>
            </div>

            {/* Horizontal Chronological Scrubber Rail */}
            <div className="flex gap-2.5 mobile-land:gap-1.5 overflow-x-auto pb-1.5 mobile-land:pb-1">
              {timelineChapters.map(({ chap, idx }) => {
                const saved = storyChaptersProgress[chap.id];
                const locked = idx > unlockedChapterIndex;
                const completed =
                  Boolean(saved?.completed) ||
                  idx < unlockedChapterIndex ||
                  unlockedTrophies.includes(chap.trophyId);
                const stars: 0 | 1 | 2 | 3 =
                  saved?.stars && saved.stars > 0 ? saved.stars : completed ? 3 : 0;
                const isCurrent = idx === unlockedChapterIndex;
                const selected = idx === inspectedChapterIdx;
                const teamName = getChapterTeam(chap);
                const locationName = getChapterLocation(chap);

                return (
                  <button
                    key={chap.id}
                    type="button"
                    onClick={() => setInspectedChapterIdx(idx)}
                    className={`min-w-[196px] mobile-land:min-w-[155px] shrink-0 text-left p-3 mobile-land:p-2 rounded-xl border backdrop-blur-md transition-all tabular-nums ${
                      selected
                        ? 'bg-amber-400/18 border-amber-400 text-white shadow-xl'
                        : isCurrent
                        ? 'bg-amber-500/10 border-amber-400/60 text-white'
                        : locked
                        ? 'bg-[#070b14]/72 border-white/8 text-slate-500 opacity-80 hover:opacity-100'
                        : 'bg-[#090e1a]/86 hover:bg-slate-900 border-white/15 text-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                      <span className={selected || isCurrent ? 'text-amber-300 font-bold' : 'text-slate-400'}>
                        {chap.year} · Cap. {chap.chapterNumber}
                      </span>
                      {locked ? (
                        <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      ) : completed ? (
                        <span className="inline-flex items-center gap-1 text-emerald-400 font-bold">
                          <Award className="w-3.5 h-3.5" />
                          <span className="inline-flex items-center gap-0.5">
                            {[1, 2, 3].map((n) => (
                              <Star
                                key={n}
                                className={`w-2.5 h-2.5 ${
                                  n <= stars ? 'text-amber-400 fill-amber-400' : 'text-slate-600'
                                }`}
                              />
                            ))}
                          </span>
                        </span>
                      ) : isCurrent ? (
                        <span className="text-amber-300 font-bold uppercase">Atual</span>
                      ) : null}
                    </div>
                    <div className="font-editorial text-sm mobile-land:text-xs font-bold text-white mt-1 truncate">
                      {teamName}
                    </div>
                    <div className="text-[10px] text-cyan-300/90 truncate mt-0.5">
                      {locationName}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate mt-0.5">
                      {chap.carDisplayLabel}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Selected Chapter Editorial Documentary Detail Card */}
            <div className="grid grid-cols-1 lg:grid-cols-12 mobile-land:grid-cols-12 gap-5 mobile-land:gap-3 bg-[#080d18]/86 backdrop-blur-xl border border-white/14 rounded-2xl p-4 sm:p-6 mobile-land:p-3 shadow-2xl">
              {/* Left Column: Framed Archival Photo + Specs */}
              <div className="lg:col-span-5 mobile-land:col-span-5 flex flex-col gap-3 mobile-land:gap-2">
                <div className="aspect-video w-full rounded-xl overflow-hidden border border-white/15 relative bg-[#050811]">
                  <EraArchivePhoto
                    eraId={inspectedChapter.eraId}
                    alt={inspectedChapter.title}
                    className={`w-full h-full transition-all duration-500 ${
                      inspectedLocked ? 'grayscale opacity-70' : ''
                    }`}
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/92 via-black/55 to-transparent p-3.5 mobile-land:p-2">
                    <div className="font-mono text-[11px] font-bold text-amber-300 tabular-nums">
                      {inspectedChapter.year} · {inspectedTeam}
                    </div>
                    <div className="text-xs text-slate-200 truncate">
                      {inspectedChapter.carDisplayLabel}
                    </div>
                  </div>
                </div>

                {/* Archival Fact Sheet */}
                <div className="bg-[#060912]/90 border border-white/10 rounded-xl p-3.5 mobile-land:p-2.5 grid grid-cols-2 gap-3 mobile-land:gap-2 text-xs mobile-land:text-[11px] tabular-nums">
                  <div>
                    <div className="text-[10px] font-mono uppercase text-slate-400">
                      Equipe &amp; Chassi
                    </div>
                    <div className="font-bold text-white mt-0.5">
                      {inspectedChapter.seasonSummary.teamAndChassis}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-mono uppercase text-slate-400">
                      Local / Circuito
                    </div>
                    <div className="font-bold text-cyan-300 mt-0.5 flex items-center gap-1">
                      <MapPin className="w-3 h-3 shrink-0" />
                      <span className="truncate">{inspectedLocation}</span>
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-mono uppercase text-slate-400">
                      Vitórias na Época
                    </div>
                    <div className="font-bold text-amber-300 mt-0.5">
                      {inspectedChapter.seasonSummary.wins}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-mono uppercase text-slate-400">
                      Resultado Real
                    </div>
                    <div className="font-bold text-emerald-400 mt-0.5">
                      {inspectedChapter.seasonSummary.result}
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Narrative Summary & Actions */}
              <div className="lg:col-span-7 mobile-land:col-span-7 flex flex-col justify-between gap-4 mobile-land:gap-2.5">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2 mobile-land:mb-1 font-mono text-[11px] tabular-nums">
                    <div className="flex items-center gap-2">
                      <span className={`font-bold uppercase ${ERA_ACCENT_TEXT[inspectedChapter.eraId]}`}>
                        Cap. {inspectedChapter.chapterNumber} · {inspectedChapter.year}
                      </span>
                      <span className="text-slate-600">·</span>
                      <span className="text-slate-300">{inspectedTeam}</span>
                    </div>

                    {inspectedLocked ? (
                      <span className="inline-flex items-center gap-1 text-slate-400 uppercase font-bold">
                        <Lock className="w-3.5 h-3.5" /> Bloqueado
                      </span>
                    ) : inspectedCompleted ? (
                      <span className="inline-flex items-center gap-1.5 text-emerald-300 bg-emerald-950/50 border border-emerald-500/40 px-2.5 py-0.5 rounded-lg uppercase font-bold">
                        <Award className="w-3.5 h-3.5 text-emerald-400" /> Selo
                        <span className="inline-flex items-center gap-0.5 ml-0.5">
                          {[1, 2, 3].map((n) => (
                            <Star
                              key={n}
                              className={`w-3 h-3 ${
                                n <= inspectedStars
                                  ? 'text-amber-400 fill-amber-400'
                                  : 'text-slate-600'
                              }`}
                            />
                          ))}
                        </span>
                      </span>
                    ) : (
                      <span className="text-amber-300 uppercase font-bold">
                        Atual · {inspectedChapter.laps} Voltas · Grid P{inspectedChapter.startPosition}
                      </span>
                    )}
                  </div>

                  <h3 className="font-editorial text-2xl sm:text-3xl mobile-land:text-lg font-bold text-white leading-tight">
                    {inspectedChapter.title}
                  </h3>
                  <p className="text-xs sm:text-sm mobile-land:text-xs font-mono text-cyan-300 mt-1">
                    {inspectedChapter.carDisplayLabel} · {inspectedLocation}
                  </p>

                  <div className="mt-3 pt-3 border-t border-white/10 space-y-2 text-xs text-slate-200 leading-relaxed">
                    <p>
                      <span className="font-mono text-[10px] uppercase text-amber-300 mr-2">
                        Abertura · {inspectedChapter.year}:
                      </span>
                      {inspectedChapter.storyTexts?.abertura ?? inspectedChapter.historicalContext}
                    </p>
                    <p>
                      <span className="font-mono text-[10px] uppercase text-cyan-300 mr-2">
                        Objetivo:
                      </span>
                      {inspectedChapter.storyTexts?.objetivo ?? inspectedChapter.objectiveText}
                    </p>
                    <p>
                      <span className="font-mono text-[10px] uppercase text-emerald-300 mr-2">
                        Resultado:
                      </span>
                      {inspectedChapter.storyTexts?.resultado ?? inspectedChapter.historicalReferenceResult}
                    </p>
                    {inspectedChapter.storyTexts?.encerramento && (
                      <p className="text-slate-300 italic">
                        <span className="font-mono not-italic text-[10px] uppercase text-slate-400 mr-2">
                          Encerramento:
                        </span>
                        {inspectedChapter.storyTexts.encerramento}
                      </p>
                    )}
                  </div>

                  <div className="bg-[#060912]/90 border border-white/10 rounded-xl p-3 mt-3">
                    <div className="text-[10px] font-mono uppercase text-slate-400 mb-1">
                      Especificação &amp; Regulamento da Época
                    </div>
                    <p className="text-xs text-slate-300 leading-snug">
                      {inspectedChapter.eraRegulations}
                    </p>
                  </div>

                  <div className="mt-2.5 text-[11px] text-amber-200/90 flex flex-wrap gap-x-2 gap-y-1">
                    {inspectedChapter.challengesList.map((ch, idx) => (
                      <span key={idx}>
                        {idx > 0 && <span className="mr-2 text-slate-600">·</span>}
                        {ch}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Action Row */}
                {inspectedLocked ? (
                  <div className="p-3.5 bg-[#060912]/90 border border-white/10 rounded-xl flex items-center gap-3 text-xs text-slate-300">
                    <Lock className="w-5 h-5 text-amber-400 shrink-0" />
                    <span>
                      Conclua o <strong>Capítulo {inspectedChapter.chapterNumber - 1}</strong>{' '}
                      para desbloquear cronologicamente esta fase da carreira de Ayrton Senna.
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2.5 pt-3 border-t border-white/10">
                    <button
                      type="button"
                      onClick={() => {
                        setShowTimeline(false);
                        onSelectChapterIndex?.(inspectedChapterIdx);
                      }}
                      className="min-h-[44px] px-4 py-2 bg-[#060912] hover:bg-slate-800 border border-white/15 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 transition-colors"
                    >
                      <User className="w-4 h-4 text-amber-400" /> Paddock 3D
                    </button>

                    {onReplayChapterCutscene && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowTimeline(false);
                          onReplayChapterCutscene(inspectedChapterIdx, 'intro');
                        }}
                        className="min-h-[44px] px-4 py-2 bg-[#060912] hover:bg-slate-800 border border-white/15 text-cyan-300 font-bold text-xs rounded-xl flex items-center gap-1.5 transition-colors"
                      >
                        <Film className="w-4 h-4" /> Ver Cena Intro
                      </button>
                    )}

                    {inspectedCompleted && onReplayChapterCutscene && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowTimeline(false);
                          onReplayChapterCutscene(inspectedChapterIdx, 'conclusion');
                        }}
                        className="min-h-[44px] px-4 py-2 bg-[#060912] hover:bg-slate-800 border border-emerald-500/40 text-emerald-300 font-bold text-xs rounded-xl flex items-center gap-1.5 transition-colors"
                      >
                        <Trophy className="w-4 h-4" /> Ver Conclusão
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setShowTimeline(false);
                        if (onStartChapterRace) {
                          onStartChapterRace(inspectedChapterIdx);
                        } else {
                          onSelectChapterIndex?.(inspectedChapterIdx);
                        }
                      }}
                      className="min-h-[44px] flex-1 min-w-[170px] px-5 py-2.5 bg-gradient-to-r from-amber-400 to-emerald-400 hover:brightness-110 text-slate-950 font-display font-black text-xs sm:text-sm rounded-xl flex items-center justify-center gap-2 shadow-lg transition-transform active:scale-95"
                    >
                      <Play className="w-4 h-4 fill-current" /> Continuar
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
