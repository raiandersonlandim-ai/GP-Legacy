import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Trophy,
  HelpCircle,
  Settings,
  Flag,
  Map,
  Wrench,
  Star,
  Award,
  UserCheck,
  LogOut,
  ChevronRight,
  Music,
  VolumeX,
  Users,
  TrendingUp,
  Upload,
  RotateCcw,
} from 'lucide-react';
import { AIDifficulty, UserAccount } from '../types/game';
import { STORY_CHAPTERS } from '../data/storyChapters';
import { GameLogo } from './GameLogo';
import { soundManager } from '../audio/soundManager';

interface MainMenuProps {
  currentUser: UserAccount;
  onOpenAccount: () => void;
  onLogout: () => void;
  onCareerModes: () => void;
  onMyCareer: () => void;
  onStoryMode: () => void;
  storyChapterIndex?: number;
  myCareerLabel?: string;
  selectedCarName?: string;
  playerLevelLabel?: string;
  isLowSpecOrMobile?: boolean;
  appVersion?: string;
  onQuickRace: () => void;
  onGarage: () => void;
  onSelectTracks: () => void;
  onChampionship: () => void;
  onContinueChampionship?: () => void;
  championshipResumeInfo?: {
    stageNumber: number;
    totalStages: 3 | 6 | 16;
  } | null;
  onLegendary: () => void;
  onTrophies: () => void;
  onHowToPlay: () => void;
  onOptions: () => void;
  onCredits: () => void;
  musicVolume: number;
  isMuted: boolean;
  onToggleMute: () => void;
  onChangeMusicVolume: (vol: number) => void;
  unlockedCount: number;
  totalTracks: number;
  trophyCount: number;
  totalTrophies: number;
  difficulty?: AIDifficulty;
  onSelectDifficulty?: (difficulty: AIDifficulty) => void;
}

interface MenuActionItem {
  id: string;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  onSelect: () => void;
  isDanger?: boolean;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  currentUser,
  onOpenAccount,
  onLogout,
  onMyCareer,
  onStoryMode,
  storyChapterIndex = 0,
  myCareerLabel,
  selectedCarName = 'Fórmula 1',
  playerLevelLabel = 'Nível 1',
  isLowSpecOrMobile = false,
  appVersion = '1.0.0',
  onQuickRace,
  onGarage,
  onSelectTracks,
  onChampionship,
  onContinueChampionship,
  championshipResumeInfo = null,
  onLegendary,
  onTrophies,
  onHowToPlay,
  onOptions,
  onCredits,
  musicVolume,
  isMuted,
  onToggleMute,
  onChangeMusicVolume,
  unlockedCount,
  totalTracks,
  trophyCount,
  totalTrophies,
  difficulty = 'medium',
  onSelectDifficulty,
}) => {
  const [confirmNewChampionship, setConfirmNewChampionship] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const audioFileInputRef = useRef<HTMLInputElement | null>(null);
  const [menuMusicStatus, setMenuMusicStatus] = useState(() => soundManager.getMenuMusicStatus());

  useEffect(() => {
    return soundManager.subscribeMenuMusicStatus(() => {
      setMenuMusicStatus(soundManager.getMenuMusicStatus());
    });
  }, []);

  const handleSelectMenuAudioFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    soundManager.userGesture();
    await soundManager.loadCustomMenuAudioFromFile(file);
  };

  const totalChapters = STORY_CHAPTERS.length;
  const activeChapterNum = Math.min(totalChapters, storyChapterIndex + 1);

  const menuItems: MenuActionItem[] = useMemo(
    () => [
      {
        id: 'quick_race',
        label: 'Corrida Rápida',
        subtitle: `${unlockedCount}/${totalTracks} pistas · Escolha carro, grid e voltas`,
        icon: Play,
        onSelect: onQuickRace,
      },
      {
        id: 'my_career',
        label: 'Minha Carreira',
        subtitle:
          myCareerLabel && myCareerLabel !== 'NOVO PILOTO'
            ? `${myCareerLabel} · Temporada e contratos`
            : 'Crie seu piloto e suba do Kart à Fórmula 1',
        icon: TrendingUp,
        onSelect: onMyCareer,
      },
      {
        id: 'story_mode',
        label: 'Modo História',
        subtitle: `Ayrton Senna · Capítulo ${activeChapterNum}/${totalChapters}`,
        icon: Flag,
        onSelect: onStoryMode,
      },
      {
        id: 'championship',
        label:
          championshipResumeInfo && onContinueChampionship
            ? 'Continuar Campeonato'
            : 'Campeonato Mundial',
        subtitle:
          championshipResumeInfo && onContinueChampionship
            ? `Etapa ${championshipResumeInfo.stageNumber} de ${championshipResumeInfo.totalStages} em andamento`
            : 'Temporada oficial de F1 · 3, 6 ou 16 etapas',
        icon: Trophy,
        onSelect:
          championshipResumeInfo && onContinueChampionship
            ? onContinueChampionship
            : onChampionship,
      },
      {
        id: 'legendary',
        label: 'Desafios Lendários',
        subtitle: 'Missões históricas com metas especiais',
        icon: Star,
        onSelect: onLegendary,
      },
      {
        id: 'settings',
        label: 'Configurações',
        subtitle: 'Gráficos, áudio, câmeras e assistência',
        icon: Settings,
        onSelect: onOptions,
      },
      {
        id: 'logout',
        label: 'Sair',
        subtitle: currentUser.isGuest ? 'Voltar ao login / entrar com conta' : 'Encerrar sessão atual',
        icon: LogOut,
        onSelect: onLogout,
        isDanger: true,
      },
    ],
    [
      unlockedCount,
      totalTracks,
      onQuickRace,
      myCareerLabel,
      onMyCareer,
      activeChapterNum,
      totalChapters,
      onStoryMode,
      championshipResumeInfo,
      onContinueChampionship,
      onChampionship,
      onLegendary,
      onOptions,
      currentUser.isGuest,
      onLogout,
    ]
  );

  const handleActivateIndex = useCallback(
    (idx: number) => {
      const item = menuItems[idx];
      if (item) item.onSelect();
    },
    [menuItems]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (confirmNewChampionship) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setConfirmNewChampionship(false);
        }
        return;
      }

      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        setSelectedIndex((prev) => {
          const next = (prev + 1) % menuItems.length;
          buttonRefs.current[next]?.focus({ preventScroll: true });
          return next;
        });
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        setSelectedIndex((prev) => {
          const next = (prev - 1 + menuItems.length) % menuItems.length;
          buttonRefs.current[next]?.focus({ preventScroll: true });
          return next;
        });
      } else if (e.key === 'Enter' || e.key === ' ') {
        const activeEl = document.activeElement as HTMLElement | null;
        if (activeEl && activeEl.tagName === 'BUTTON' && !buttonRefs.current.includes(activeEl as HTMLButtonElement)) {
          return;
        }
        e.preventDefault();
        handleActivateIndex(selectedIndex);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmNewChampionship, handleActivateIndex, menuItems.length, selectedIndex]);

  return (
    <div
      className={`screen-fade-enter absolute inset-0 z-30 flex flex-col justify-between p-4 sm:p-6 md:p-8 mobile-land:px-[max(14px,env(safe-area-inset-left))] mobile-land:py-2.5 pointer-events-auto select-none overflow-y-auto ${
        isLowSpecOrMobile
          ? 'bg-[#05070c]'
          : 'bg-gradient-to-r from-[#05070c]/95 via-[#05070c]/58 to-[#05070c]/75'
      }`}
    >
      {/* Background Dark Racing Gradient + Diagonal Speed Stripes */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 -z-10 ${
          isLowSpecOrMobile
            ? 'bg-[radial-gradient(ellipse_at_80%_30%,rgba(239,30,40,0.22)_0%,rgba(10,13,22,0.94)_50%,#05070c_100%)]'
            : 'bg-[radial-gradient(ellipse_at_72%_48%,rgba(239,30,40,0.08)_0%,transparent_55%)]'
        }`}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 f1-speed-stripes opacity-80"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-0 right-0 h-1 bg-gradient-to-r from-red-600 via-white/80 to-red-600/40"
      />

      {/* Top Bar: Logo + Quick Utility Nav + Corner Player Panel */}
      <header className="relative z-10 flex items-start sm:items-center justify-between gap-3 sm:gap-6 w-full max-w-7xl mx-auto border-b border-white/10 pb-3 mobile-land:pb-2">
        <div className="flex items-center gap-3 xl:gap-5 min-w-0">
          <GameLogo
            size={isLowSpecOrMobile ? 'small' : 'medium'}
            animated={!isLowSpecOrMobile}
            className="mobile-land:scale-90 origin-left shrink-0"
          />

          <nav
            aria-label="Acesso rápido"
            className="hidden lg:flex mobile-land:!hidden items-center gap-4 xl:gap-6 text-xs font-bold uppercase tracking-wider text-slate-300"
          >
            <button
              type="button"
              onClick={onGarage}
              className="hover:text-white border-b-2 border-transparent hover:border-red-500 py-1 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
            >
              <Wrench className="w-3.5 h-3.5 text-red-500" />
              Garagem
            </button>
            <button
              type="button"
              onClick={onSelectTracks}
              className="hover:text-white border-b-2 border-transparent hover:border-red-500 py-1 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 tabular-nums"
            >
              <Map className="w-3.5 h-3.5 text-red-500" />
              Circuitos ({unlockedCount}/{totalTracks})
            </button>
            <button
              type="button"
              onClick={onTrophies}
              className="hover:text-white border-b-2 border-transparent hover:border-red-500 py-1 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 tabular-nums"
            >
              <Award className="w-3.5 h-3.5 text-red-500" />
              Troféus ({trophyCount}/{totalTrophies})
            </button>
            <button
              type="button"
              onClick={onHowToPlay}
              className="hover:text-white border-b-2 border-transparent hover:border-red-500 py-1 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
            >
              <HelpCircle className="w-3.5 h-3.5 text-red-500" />
              Controles
            </button>
          </nav>
        </div>

        {/* Right Corner: Audio + Player Telemetry Panel */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0 ml-auto">
          <div className="flex items-center gap-1.5 bg-[#0a0d16]/92 border border-white/15 rounded-lg px-2 py-1 min-h-[44px] mobile-land:min-h-[36px]">
            <button
              type="button"
              onClick={onToggleMute}
              title={isMuted ? 'Ativar música e som' : 'Silenciar áudio'}
              aria-label={isMuted ? 'Ativar música e som' : 'Silenciar áudio'}
              className={`p-1 rounded transition-colors ${
                isMuted || musicVolume <= 0
                  ? 'text-red-400 hover:text-red-300'
                  : 'text-white hover:text-red-400'
              }`}
            >
              {isMuted || musicVolume <= 0 ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Music className="w-4 h-4" />
              )}
            </button>
            {menuMusicStatus.sourceType === 'custom_upload' && menuMusicStatus.fileName && (
              <span
                title={menuMusicStatus.fileName}
                className="hidden xl:inline-block mobile-land:hidden text-[10px] font-semibold text-slate-300 truncate max-w-[110px] pr-0.5"
              >
                {menuMusicStatus.trackTitle}
              </span>
            )}
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={isMuted ? 0 : musicVolume}
              onChange={(e) => onChangeMusicVolume(parseFloat(e.target.value))}
              aria-label="Volume da música"
              className="hidden sm:block mobile-land:hidden w-14 accent-red-600 cursor-pointer h-1"
            />
            <input
              ref={audioFileInputRef}
              type="file"
              accept="audio/*,.mp3,.wav,.ogg,.m4a,.webm,.aac,.flac"
              onChange={handleSelectMenuAudioFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => audioFileInputRef.current?.click()}
              title={
                menuMusicStatus.sourceType === 'custom_upload' && menuMusicStatus.fileName
                  ? `Música atual: ${menuMusicStatus.fileName} (clique para trocar)`
                  : 'Carregar música personalizada (.mp3, .wav, .ogg)'
              }
              aria-label="Carregar arquivo de áudio da música do menu"
              className="p-1 rounded text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
            </button>
            {menuMusicStatus.sourceType === 'custom_upload' && (
              <button
                type="button"
                onClick={() => void soundManager.clearCustomMenuAudio()}
                title="Voltar ao arranjo padrão do jogo"
                aria-label="Remover áudio carregado"
                className="p-1 rounded text-slate-400 hover:text-red-400 hover:bg-white/10 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenAccount}
            className="min-h-[44px] mobile-land:min-h-[36px] px-3 sm:px-3.5 py-1.5 mobile-land:py-1 bg-[#0a0d16]/92 hover:bg-[#131826] border border-white/15 hover:border-red-500/70 rounded-lg flex items-center gap-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-red-500"
          >
            <div className="w-7 h-7 mobile-land:w-6 mobile-land:h-6 rounded bg-red-600/20 border border-red-500/50 flex items-center justify-center shrink-0">
              <UserCheck className="w-4 h-4 mobile-land:w-3.5 mobile-land:h-3.5 text-red-400" />
            </div>
            <div className="min-w-0 leading-tight">
              <div className="flex items-center gap-1.5 text-xs mobile-land:text-[11px] font-display font-bold italic uppercase text-white truncate max-w-[140px] sm:max-w-[180px]">
                <span className="truncate">
                  {currentUser.isGuest ? 'Convidado' : currentUser.username}
                </span>
                <span aria-hidden="true" className="text-red-500">·</span>
                <span className="font-mono not-italic text-[10px] text-red-400 shrink-0 tabular-nums">
                  {playerLevelLabel}
                </span>
              </div>
              <div className="text-[10px] mobile-land:hidden text-slate-400 truncate max-w-[190px] font-medium">
                {selectedCarName}
              </div>
            </div>
          </button>
        </div>
      </header>

      {/* Center Stage: Slanted F1 Menu Column Left + Open 3D Car Showcase Right */}
      <main className="relative z-10 w-full max-w-7xl mx-auto my-auto py-3 mobile-land:py-1.5 grid grid-cols-1 lg:grid-cols-12 mobile-land:grid-cols-12 gap-4 items-center">
        {/* Left Inclined Navigation Stack */}
        <div className="lg:col-span-6 xl:col-span-5 mobile-land:col-span-12 flex flex-col gap-2 mobile-land:gap-1.5">
          <div className="hidden sm:flex mobile-land:hidden items-center gap-2 text-[11px] font-bold uppercase tracking-[0.22em] text-slate-300 mb-0.5 pl-1">
            <span className="inline-block w-5 h-0.5 bg-red-600 -skew-x-12" />
            <span>Temporada Oficial</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="text-red-400">Grid F1</span>
          </div>

          <div
            role="menu"
            aria-label="Menu principal"
            className="flex flex-col mobile-land:grid mobile-land:grid-cols-2 gap-2 mobile-land:gap-1.5"
          >
            {menuItems.map((item, index) => {
              const Icon = item.icon;
              const isSelected = selectedIndex === index;
              const isResumeChamp =
                item.id === 'championship' && Boolean(championshipResumeInfo && onContinueChampionship);

              return (
                <div
                  key={item.id}
                  className={`flex items-stretch gap-1.5 ${
                    item.id === 'logout' ? 'mobile-land:col-span-2' : ''
                  }`}
                >
                  <button
                    ref={(el) => {
                      buttonRefs.current[index] = el;
                    }}
                    type="button"
                    role="menuitem"
                    onMouseEnter={() => setSelectedIndex(index)}
                    onFocus={() => setSelectedIndex(index)}
                    onClick={item.onSelect}
                    className={`group relative flex-1 min-h-[50px] mobile-land:min-h-[38px] px-4 sm:px-5 mobile-land:px-3 py-2.5 mobile-land:py-1.5 -skew-x-12 rounded-md border transition-all duration-150 ease-out focus-visible:outline-2 focus-visible:outline-white text-left overflow-hidden ${
                      isSelected
                        ? item.isDanger
                          ? 'bg-red-700 border-white text-white translate-x-1.5 shadow-[0_8px_28px_rgba(239,30,40,0.42)]'
                          : 'bg-gradient-to-r from-red-600 via-red-600 to-red-700 border-white text-white translate-x-2 shadow-[0_8px_28px_rgba(239,30,40,0.45)]'
                        : item.isDanger
                        ? 'bg-[#090c14]/90 hover:bg-red-950/75 border-white/15 hover:border-red-500/70 text-slate-200 hover:text-white'
                        : 'bg-[#0a0d16]/90 hover:bg-[#131927] border-white/15 hover:border-red-500/80 text-white hover:translate-x-1'
                    }`}
                  >
                    {/* Subtle diagonal highlight sweep on selected/hover */}
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-y-0 left-0 w-1.5 transition-colors duration-150 ${
                        isSelected
                          ? 'bg-white'
                          : 'bg-red-600/80 group-hover:bg-red-500'
                      }`}
                    />

                    {/* Counter-skew inner content for crisp typography */}
                    <span className="skew-x-12 flex items-center justify-between gap-3 pl-1.5">
                      <span className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-8 h-8 mobile-land:w-6 mobile-land:h-6 rounded flex items-center justify-center shrink-0 transition-colors ${
                            isSelected
                              ? 'bg-black/25 text-white'
                              : 'bg-white/5 text-red-500 group-hover:bg-red-600 group-hover:text-white'
                          }`}
                        >
                          <Icon className="w-4 h-4 mobile-land:w-3.5 mobile-land:h-3.5" />
                        </span>
                        <span className="min-w-0">
                          <span className="block font-display italic font-black uppercase tracking-wide text-sm sm:text-base mobile-land:text-xs leading-tight whitespace-nowrap truncate">
                            {item.label}
                          </span>
                          <span
                            className={`block text-[11px] mobile-land:hidden truncate mt-0.5 ${
                              isSelected ? 'text-white/90 font-medium' : 'text-slate-400'
                            }`}
                          >
                            {item.subtitle}
                          </span>
                        </span>
                      </span>

                      <ChevronRight
                        className={`w-4 h-4 mobile-land:w-3.5 mobile-land:h-3.5 shrink-0 transition-transform duration-150 ${
                          isSelected
                            ? 'translate-x-0.5 text-white'
                            : 'text-slate-500 group-hover:translate-x-0.5 group-hover:text-white'
                        }`}
                      />
                    </span>
                  </button>

                  {isResumeChamp && (
                    <button
                      type="button"
                      onClick={() => setConfirmNewChampionship(true)}
                      title="Iniciar um novo campeonato do zero"
                      className="min-h-[50px] mobile-land:min-h-[38px] px-3 mobile-land:px-2.5 -skew-x-12 rounded-md bg-[#0a0d16]/95 hover:bg-white hover:text-black border border-white/20 hover:border-white text-slate-200 transition-colors shrink-0 flex items-center justify-center focus-visible:outline-2 focus-visible:outline-red-500"
                    >
                      <span className="skew-x-12 font-display italic font-black uppercase text-[11px] mobile-land:text-[10px] whitespace-nowrap">
                        Novo
                      </span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Mobile / Compact Quick Access Row for Garage, Tracks, Trophies, Controls */}
          <div className="grid grid-cols-4 gap-1.5 lg:hidden mobile-land:grid pt-1">
            <button
              type="button"
              onClick={onGarage}
              className="min-h-[40px] mobile-land:min-h-[32px] px-2 py-1 bg-[#0a0d16]/90 hover:bg-[#141a29] border border-white/15 hover:border-red-500/70 rounded text-[11px] mobile-land:text-[10px] font-bold text-slate-200 flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
            >
              <Wrench className="w-3.5 h-3.5 text-red-500 shrink-0" />
              <span>Garagem</span>
            </button>
            <button
              type="button"
              onClick={onSelectTracks}
              className="min-h-[40px] mobile-land:min-h-[32px] px-2 py-1 bg-[#0a0d16]/90 hover:bg-[#141a29] border border-white/15 hover:border-red-500/70 rounded text-[11px] mobile-land:text-[10px] font-bold text-slate-200 flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
            >
              <Map className="w-3.5 h-3.5 text-red-500 shrink-0" />
              <span>Pistas</span>
            </button>
            <button
              type="button"
              onClick={onTrophies}
              className="min-h-[40px] mobile-land:min-h-[32px] px-2 py-1 bg-[#0a0d16]/90 hover:bg-[#141a29] border border-white/15 hover:border-red-500/70 rounded text-[11px] mobile-land:text-[10px] font-bold text-slate-200 flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
            >
              <Award className="w-3.5 h-3.5 text-red-500 shrink-0" />
              <span>Troféus</span>
            </button>
            <button
              type="button"
              onClick={onHowToPlay}
              className="min-h-[40px] mobile-land:min-h-[32px] px-2 py-1 bg-[#0a0d16]/90 hover:bg-[#141a29] border border-white/15 hover:border-red-500/70 rounded text-[11px] mobile-land:text-[10px] font-bold text-slate-200 flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
            >
              <HelpCircle className="w-3.5 h-3.5 text-red-500 shrink-0" />
              <span>Controles</span>
            </button>
          </div>
        </div>

        {/* Right Showcase Space: Leaves 3D Car unobstructed on Desktop; subtle info card bottom-right */}
        <div className="hidden lg:flex mobile-land:!hidden lg:col-span-6 xl:col-span-7 flex-col items-end justify-end self-end pb-2 pointer-events-none">
          <div className="bg-[#080b12]/82 backdrop-blur-sm border border-white/12 rounded-lg px-4 py-3 text-right max-w-xs pointer-events-auto">
            <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-red-400 font-bold">
              Box Oficial · Grid Selecionado
            </div>
            <div className="font-display italic font-black text-base text-white uppercase mt-0.5 truncate">
              {selectedCarName}
            </div>
            <div className="text-[11px] text-slate-300 mt-1 font-mono tabular-nums">
              {unlockedCount}/{totalTracks} Circuitos · {trophyCount}/{totalTrophies} Troféus
            </div>
          </div>
        </div>
      </main>

      {/* Footer: Version + AI Difficulty + Credits */}
      <footer className="relative z-10 w-full max-w-7xl mx-auto pt-2.5 mobile-land:pt-1.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2.5 text-[11px] mobile-land:text-[10px] text-slate-300">
        <div className="flex items-center gap-2.5 font-mono tabular-nums">
          <span className="font-display italic font-bold text-white uppercase tracking-wider">
            GP Legacy
          </span>
          <span aria-hidden="true" className="text-red-500">·</span>
          <span>v{appVersion}</span>
          <span className="hidden md:inline mobile-land:hidden text-slate-500">
            · Setas ↑↓ / Mouse / Toque · Enter para confirmar
          </span>
        </div>

        <div className="flex items-center gap-3">
          {onSelectDifficulty && (
            <div className="hidden sm:flex mobile-land:hidden items-center gap-1 bg-[#0a0d16]/90 border border-white/12 rounded-md p-0.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2">
                IA
              </span>
              {(
                [
                  ['easy', 'Fácil'],
                  ['medium', 'Normal'],
                  ['hard', 'Difícil'],
                ] as [AIDifficulty, string][]
              ).map(([lvl, label]) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => onSelectDifficulty(lvl)}
                  className={`min-h-[28px] px-2.5 py-0.5 text-[11px] font-display italic font-bold uppercase rounded transition-colors whitespace-nowrap ${
                    difficulty === lvl
                      ? 'bg-red-600 text-white'
                      : 'text-slate-300 hover:text-white hover:bg-white/5'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={onCredits}
            className="min-h-[36px] mobile-land:min-h-[28px] px-3 py-1 bg-[#0a0d16]/90 hover:bg-red-600 border border-white/15 hover:border-red-500 text-slate-200 hover:text-white font-display italic font-bold uppercase text-xs mobile-land:text-[10px] rounded-md flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Users className="w-3.5 h-3.5 shrink-0" />
            <span>Créditos</span>
          </button>
        </div>
      </footer>

      {confirmNewChampionship && championshipResumeInfo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-[#0a0d16] border border-red-500/60 rounded-xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center gap-2.5">
              <Trophy className="w-5 h-5 text-red-500 shrink-0" />
              <h2 className="font-display italic text-lg font-black uppercase text-white">
                Iniciar Novo Campeonato?
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Você tem um Campeonato Mundial em andamento na{' '}
              <strong className="text-white">
                Etapa {championshipResumeInfo.stageNumber} de {championshipResumeInfo.totalStages}
              </strong>
              . Iniciar um novo campeonato apagará o progresso salvo atual.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setConfirmNewChampionship(false)}
                className="min-h-[40px] px-4 py-2 bg-[#141926] hover:bg-[#1e2638] text-slate-200 text-xs sm:text-sm font-bold rounded-lg border border-white/15 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmNewChampionship(false);
                  onChampionship();
                }}
                className="min-h-[40px] px-4 py-2 bg-red-600 hover:bg-red-500 text-white font-display italic uppercase text-xs sm:text-sm font-black rounded-lg transition-colors"
              >
                Confirmar Novo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
