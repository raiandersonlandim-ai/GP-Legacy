import React, { useMemo, useState } from 'react';
import {
  CHARACTERS,
  MANUFACTURERS,
  QUICK_RACE_PILOTS,
  STORY_ERA_CARS,
  getDriverShortCode,
} from '../game/carBuilder';
import {
  CarCustomization,
  LiveryPattern,
  QuickHelmetPattern,
  TireCompound,
  VehicleCategory,
  WeatherPreference,
  WingStyle,
} from '../types/game';
import {
  ArrowLeft,
  ArrowRight,
  Car,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Compass,
  Gauge,
  Hash,
  Lock,
  Maximize2,
  Minimize2,
  Palette,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Shield,
  User,
  Wrench,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { SafeTextInput } from './SafeTextInput';

export type CarCameraAngle = 'overview' | 'front' | 'side' | 'rear' | 'wheels';
type PrimaryChoice = 'car' | 'pilot';
type CarSubTab = 'chassis' | 'paint' | 'aero' | 'setup';

interface CharacterSelectProps {
  selectedCharId: string;
  customization: CarCustomization;
  cameraAngle: CarCameraAngle;
  zoomScale: number;
  autoRotate: boolean;
  panelCollapsed: boolean;
  isQuickRace?: boolean;
  isChampionship?: boolean;
  championshipLength?: 3 | 6 | 16;
  onChangeChampionshipLength?: (len: 3 | 6 | 16) => void;
  championshipLaps?: number;
  onChangeChampionshipLaps?: (laps: number) => void;
  championshipWeather?: WeatherPreference;
  onChangeChampionshipWeather?: (weather: WeatherPreference) => void;
  storyCompleted?: boolean;
  unlockedCarIds?: string[];
  onSelectChar: (id: string) => void;
  onUpdateCustomization: (patch: Partial<CarCustomization>) => void;
  onChangeCameraAngle: (angle: CarCameraAngle) => void;
  onChangeZoomScale: (scale: number) => void;
  onRotateYaw: (deltaRad: number) => void;
  onToggleAutoRotate: () => void;
  onResetCamera: () => void;
  onTogglePanelCollapsed: () => void;
  onConfirm: () => void;
  onBack: () => void;
}

const CATEGORY_TABS: { id: 'all' | VehicleCategory; label: string }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'formula', label: 'Fórmula 1' },
  { id: 'gt3', label: 'GT3' },
  { id: 'gt4', label: 'GT4' },
  { id: 'prototype', label: 'Protótipos' },
  { id: 'endurance', label: 'Endurance' },
  { id: 'supercar', label: 'Supercar' },
  { id: 'touring', label: 'Turismo' },
];

const CATEGORY_LABEL_MAP: Record<VehicleCategory, string> = {
  formula: 'Fórmula 1',
  gt3: 'GT3',
  gt4: 'GT4',
  prototype: 'Protótipo LMP',
  endurance: 'Endurance LMH',
  supercar: 'Supercar V12',
  touring: 'Turismo Spec',
};

const PAINT_SWATCHES = [
  { label: 'McLaren Vermelho', hex: '#dc2626' },
  { label: 'Lotus Preto', hex: '#0f172a' },
  { label: 'Brasil Verde', hex: '#16a34a' },
  { label: 'Williams Azul', hex: '#1d4ed8' },
  { label: 'Senna Ouro', hex: '#eab308' },
  { label: 'Branco Puro', hex: '#f8fafc' },
  { label: 'Laranja Papaya', hex: '#ea580c' },
  { label: 'Ciano Racing', hex: '#0284c7' },
];

const ACCENT_SWATCHES = [
  { label: 'Branco', hex: '#f8fafc' },
  { label: 'Amarelo Senna', hex: '#facc15' },
  { label: 'Carbono', hex: '#1e293b' },
  { label: 'Vermelho', hex: '#dc2626' },
  { label: 'Azul', hex: '#2563eb' },
  { label: 'Verde', hex: '#16a34a' },
];

const HELMET_SWATCHES = [
  { label: 'Amarelo Senna', hex: '#facc15' },
  { label: 'Ciano Racing', hex: '#38bdf8' },
  { label: 'Vermelho Corsa', hex: '#dc2626' },
  { label: 'Branco Puro', hex: '#f8fafc' },
  { label: 'Verde Lima', hex: '#84cc16' },
  { label: 'Laranja Papaya', hex: '#f97316' },
  { label: 'Azul Royal', hex: '#2563eb' },
  { label: 'Preto Carbono', hex: '#111827' },
  { label: 'Roxo Neon', hex: '#a855f7' },
  { label: 'Esmeralda', hex: '#10b981' },
];

const HELMET_PATTERNS: { id: QuickHelmetPattern; label: string }[] = [
  { id: 'chevron', label: 'Chevron' },
  { id: 'stripes', label: 'Faixas' },
  { id: 'split', label: 'Bicolor' },
  { id: 'solid', label: 'Liso' },
];

const RIM_SWATCHES = [
  { label: 'Prata', hex: '#e2e8f0' },
  { label: 'Ouro Lotus', hex: '#eab308' },
  { label: 'Grafite', hex: '#334155' },
  { label: 'Branco', hex: '#ffffff' },
  { label: 'Cobre', hex: '#ea580c' },
  { label: 'Ciano', hex: '#38bdf8' },
];

const TIRE_WALLS: { id: TireCompound; label: string; color: string }[] = [
  { id: 'soft', label: 'Macio', color: '#ef4444' },
  { id: 'medium', label: 'Médio', color: '#facc15' },
  { id: 'hard', label: 'Duro', color: '#f8fafc' },
  { id: 'inter', label: 'Inter', color: '#22c55e' },
  { id: 'wet', label: 'Chuva', color: '#38bdf8' },
];

const NUMBERS = ['1', '4', '7', '10', '12', '16', '23', '27', '33', '44', '63', '77'];

export const CharacterSelect: React.FC<CharacterSelectProps> = ({
  selectedCharId,
  customization,
  cameraAngle,
  zoomScale,
  autoRotate,
  panelCollapsed,
  isQuickRace = true,
  isChampionship = false,
  championshipLength = 6,
  onChangeChampionshipLength,
  championshipLaps = 3,
  onChangeChampionshipLaps,
  championshipWeather = 'auto',
  onChangeChampionshipWeather,
  storyCompleted = false,
  unlockedCarIds,
  onSelectChar,
  onUpdateCustomization,
  onChangeCameraAngle,
  onChangeZoomScale,
  onRotateYaw,
  onToggleAutoRotate,
  onResetCamera,
  onTogglePanelCollapsed,
  onConfirm,
  onBack,
}) => {
  const [primaryChoice, setPrimaryChoice] = useState<PrimaryChoice>('car');
  const [activeCarTab, setActiveCarTab] = useState<CarSubTab>('chassis');
  const [categoryFilter, setCategoryFilter] = useState<'all' | VehicleCategory>('formula');
  const [brandFilter, setBrandFilter] = useState<string>('all');

  const allGarageCars = useMemo(() => {
    const base = [...CHARACTERS, ...STORY_ERA_CARS];
    if (!isChampionship) return base;
    return base.filter(
      (c) =>
        (c.category || 'formula') === 'formula' &&
        c.carModelType !== 'kart' &&
        c.storyTier !== 'kart' &&
        c.storyTier !== 'f4' &&
        c.storyTier !== 'f3'
    );
  }, [isChampionship]);
  const storyEraCarIds = useMemo(() => new Set(STORY_ERA_CARS.map((c) => c.id)), []);
  const explicitUnlockedSet = useMemo(
    () => (Array.isArray(unlockedCarIds) ? new Set(unlockedCarIds) : null),
    [unlockedCarIds]
  );
  const isCarLocked = (carId: string) => {
    if (!storyEraCarIds.has(carId)) return false;
    if (storyCompleted) return false;
    if (explicitUnlockedSet && explicitUnlockedSet.has(carId)) return false;
    return true;
  };

  const effectiveCategoryFilter: 'all' | VehicleCategory = isChampionship
    ? 'formula'
    : categoryFilter;

  const availableManufacturers = useMemo(() => {
    const brandIds = new Set(allGarageCars.map((c) => c.manufacturerId || 'apex_motorsport'));
    return MANUFACTURERS.filter((m) => brandIds.has(m.id));
  }, [allGarageCars]);

  const filteredCharacters = useMemo(() => {
    const list = allGarageCars.filter((c) => {
      const cat = c.category || 'formula';
      const brand = c.manufacturerId || 'apex_motorsport';
      const matchCat = effectiveCategoryFilter === 'all' || cat === effectiveCategoryFilter;
      const matchBrand = brandFilter === 'all' || brand === brandFilter;
      return matchCat && matchBrand;
    });
    return list.length > 0 ? list : allGarageCars;
  }, [allGarageCars, effectiveCategoryFilter, brandFilter]);

  const currentIndex = filteredCharacters.findIndex((c) => c.id === selectedCharId);
  const current =
    currentIndex !== -1
      ? filteredCharacters[currentIndex]
      : allGarageCars.find((c) => c.id === selectedCharId) || allGarageCars[0] || CHARACTERS[0];
  const currentIsLocked = isCarLocked(current.id);

  const currentBrand = MANUFACTURERS.find(
    (m) => m.id === (current.manufacturerId || 'apex_motorsport')
  );
  const currentCategoryLabel = CATEGORY_LABEL_MAP[current.category || 'formula'];

  const activePilotName = customization.driverName?.trim() || 'Piloto Nitro';
  const activePilotCode = getDriverShortCode(activePilotName);
  const activeCarNumber = customization.carNumber || current.carNumber || '12';
  const activeHelmetColor = customization.helmetColor || current.helmetColor || '#38bdf8';
  const activeHelmetSecondary =
    customization.helmetSecondaryColor || current.secondaryColor || '#f8fafc';
  const activeHelmetPattern: QuickHelmetPattern = customization.helmetPattern || 'chevron';

  const selectCharacterPreset = (char: (typeof allGarageCars)[number]) => {
    const hasCustomPilotName =
      Boolean(customization.driverName?.trim()) &&
      customization.driverName?.trim() !== 'Piloto Nitro';
    const isUsingDefaultCarNumber =
      !customization.carNumber || customization.carNumber === current.carNumber;
    onSelectChar(char.id);
    onUpdateCustomization({
      primaryColor: char.color,
      secondaryColor: char.secondaryColor,
      wingColor: char.secondaryColor,
      liveryPattern: char.liveryPattern || 'classic',
      sponsorText: char.sponsorText || 'NITRO F1',
      rimColor: char.carModelType === 'lotus' ? '#eab308' : '#e2e8f0',
      ...(isUsingDefaultCarNumber && !hasCustomPilotName ? { carNumber: char.carNumber } : {}),
    });
  };

  const handleSelectPilotPreset = (preset: (typeof QUICK_RACE_PILOTS)[number]) => {
    onUpdateCustomization({
      driverName: preset.name,
      carNumber: preset.carNumber,
      helmetColor: preset.helmetColor,
      helmetSecondaryColor: preset.helmetSecondaryColor,
      helmetPattern: preset.helmetPattern,
    });
  };

  const handleSwitchPrimaryChoice = (choice: PrimaryChoice) => {
    setPrimaryChoice(choice);
    if (choice === 'pilot') {
      onChangeCameraAngle('front');
    } else if (cameraAngle === 'front') {
      onChangeCameraAngle('overview');
    }
  };

  const handleCategoryChange = (cat: 'all' | VehicleCategory) => {
    setCategoryFilter(cat);
    const matching = allGarageCars.filter(
      (c) =>
        (cat === 'all' || (c.category || 'formula') === cat) &&
        (brandFilter === 'all' || (c.manufacturerId || 'apex_motorsport') === brandFilter)
    );
    if (matching.length > 0 && !matching.some((c) => c.id === selectedCharId)) {
      selectCharacterPreset(matching[0]);
    }
  };

  const handleBrandChange = (brandId: string) => {
    setBrandFilter(brandId);
    const matching = allGarageCars.filter(
      (c) =>
        (effectiveCategoryFilter === 'all' || (c.category || 'formula') === effectiveCategoryFilter) &&
        (brandId === 'all' || (c.manufacturerId || 'apex_motorsport') === brandId)
    );
    if (matching.length > 0 && !matching.some((c) => c.id === selectedCharId)) {
      selectCharacterPreset(matching[0]);
    }
  };

  const handlePrev = () => {
    const safeIdx = currentIndex !== -1 ? currentIndex : 0;
    const nextIdx = (safeIdx - 1 + filteredCharacters.length) % filteredCharacters.length;
    selectCharacterPreset(filteredCharacters[nextIdx]);
  };

  const handleNext = () => {
    const safeIdx = currentIndex !== -1 ? currentIndex : 0;
    const nextIdx = (safeIdx + 1) % filteredCharacters.length;
    selectCharacterPreset(filteredCharacters[nextIdx]);
  };

  const effSpeed =
    current.stats.topSpeed +
    (customization.setupPreset === 'top_speed'
      ? 14
      : customization.setupPreset === 'downforce'
      ? -8
      : 0);
  const effAccel =
    current.stats.acceleration +
    (customization.setupPreset === 'top_speed'
      ? 4
      : customization.setupPreset === 'downforce'
      ? 6
      : 0);
  const effHandling =
    current.stats.handling +
    (customization.setupPreset === 'top_speed'
      ? -6
      : customization.setupPreset === 'downforce'
      ? 12
      : 0);

  const renderStatBar = (label: string, value: number, icon: React.ReactNode, max: number) => {
    const pct = Math.min(100, Math.round((value / max) * 100));
    return (
      <div className="flex flex-col gap-1 w-full">
        <div className="flex justify-between items-center text-[11px] font-semibold text-slate-300">
          <span className="flex items-center gap-1.5">
            {icon} {label}
          </span>
          <span className="text-amber-400 font-mono tabular-nums font-bold">{value}</span>
        </div>
        <div className="w-full h-1.5 bg-slate-950 border border-white/10 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-200"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    );
  };

  return (
    <div className="absolute inset-0 z-30 flex flex-col justify-between p-3 sm:p-4 md:p-5 mobile-land:px-[max(10px,env(safe-area-inset-left))] mobile-land:py-2 pointer-events-none select-none bg-gradient-to-b from-[#04070f]/45 via-transparent to-[#04070f]/55">
      {/* Clean 3-Zone Header Bar */}
      <div className="flex items-center justify-between gap-4 pointer-events-auto bg-[#080c15]/88 backdrop-blur-md border border-white/12 rounded-2xl px-3 sm:px-5 mobile-land:px-3 py-2.5 mobile-land:py-1.5 shadow-2xl">
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] sm:min-h-[38px] mobile-land:min-h-[34px] px-3.5 py-2 mobile-land:px-2.5 mobile-land:py-1 bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-200 text-xs font-bold rounded-xl flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Voltar</span>
          </button>

          <button
            type="button"
            onClick={onTogglePanelCollapsed}
            className="min-h-[44px] sm:min-h-[38px] mobile-land:min-h-[34px] px-3.5 py-2 mobile-land:px-2.5 mobile-land:py-1 bg-slate-900 hover:bg-slate-800 border border-white/10 text-amber-300 text-xs font-bold rounded-xl flex items-center gap-1.5 whitespace-nowrap transition-colors"
            title={panelCollapsed ? 'Mostrar painel de seleção' : 'Recolher painel para ver carro 3D'}
          >
            {panelCollapsed ? (
              <>
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Mostrar Seleção</span>
              </>
            ) : (
              <>
                <Minimize2 className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Ver Em Tela Cheia</span>
                <span className="md:hidden">Ocultar</span>
              </>
            )}
          </button>
        </div>

        <div className="text-center min-w-0 px-2 hidden sm:block">
          <div className="text-[11px] mobile-land:text-[10px] font-semibold uppercase tracking-wider text-slate-400 truncate">
            {isChampionship
              ? `Campeonato Mundial · ${championshipLength} Etapas`
              : isQuickRace
              ? 'Corrida Rápida'
              : 'Garagem Oficial'}
            <span aria-hidden="true" className="mx-1.5 text-slate-600">·</span>
            {currentCategoryLabel}
            <span aria-hidden="true" className="mx-1.5 text-slate-600">·</span>
            <span>{currentBrand?.name || 'Apex Motorsport'}</span>
            <span aria-hidden="true" className="mx-1.5 text-slate-600">·</span>
            <span className="font-mono text-emerald-400">#{activeCarNumber}</span>
          </div>
          <div className="font-display text-sm sm:text-base md:text-lg mobile-land:text-xs font-black text-white truncate tracking-wide flex items-center justify-center gap-2">
            <span className="truncate">{current.name}</span>
            <span aria-hidden="true" className="text-slate-500 font-normal">·</span>
            <span className="inline-flex items-center gap-1.5 text-amber-300 truncate">
              <span
                className="w-2.5 h-2.5 rounded-full border border-white/40 shrink-0"
                style={{ backgroundColor: activeHelmetColor }}
              />
              {activePilotName}
            </span>
          </div>
        </div>

        <button
          type="button"
          disabled={currentIsLocked}
          onClick={() => {
            if (!currentIsLocked) onConfirm();
          }}
          title={currentIsLocked ? 'Complete o Modo História para desbloquear' : undefined}
          className={`min-h-[44px] sm:min-h-[40px] mobile-land:min-h-[34px] px-4 sm:px-5 mobile-land:px-3 py-2 mobile-land:py-1 font-display font-black text-xs tracking-wide rounded-xl flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-lg ${
            currentIsLocked
              ? 'bg-slate-800 border border-amber-400/40 text-amber-300 cursor-not-allowed opacity-85'
              : 'bg-gradient-to-r from-amber-400 via-yellow-400 to-emerald-400 hover:brightness-110 text-slate-950'
          }`}
        >
          {currentIsLocked ? (
            <>
              <Lock className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Carro Bloqueado</span>
              <span className="sm:hidden">Bloqueado</span>
            </>
          ) : (
            <>
              <Check className="w-4 h-4 stroke-[3]" />
              <span className="hidden sm:inline">
                {isChampionship
                  ? 'Iniciar Campeonato'
                  : isQuickRace
                  ? 'Escolher Pista'
                  : 'Confirmar Seleção'}
              </span>
              <span className="sm:hidden">Avançar</span>
            </>
          )}
        </button>
      </div>

      {/* Middle Area: Two-Choice Panel (Carro + Piloto) + Open 3D Center + Camera Dock */}
      <div className="flex-1 flex flex-col-reverse lg:flex-row mobile-land:flex-row justify-between items-stretch gap-2.5 sm:gap-3 mobile-land:gap-2 my-2 sm:my-2.5 mobile-land:my-1.5 min-h-0">
        {!panelCollapsed && (
          <div className="pointer-events-auto w-full lg:w-[408px] xl:w-[432px] mobile-land:w-[316px] bg-[#080c15]/95 border border-white/10 rounded-2xl p-3 sm:p-4 mobile-land:p-2.5 flex flex-col gap-2.5 mobile-land:gap-1.5 shadow-2xl max-h-[46vh] lg:max-h-full mobile-land:max-h-full overflow-hidden shrink-0">
            <div className="flex lg:hidden mobile-land:hidden items-center justify-between border-b border-white/10 pb-1.5">
              <span className="text-xs font-bold text-slate-200">
                Seleção: Carro &amp; Piloto
              </span>
              <button
                type="button"
                onClick={onTogglePanelCollapsed}
                className="text-xs font-bold text-amber-400 flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900"
              >
                <ChevronDown className="w-3.5 h-3.5" /> Recolher
              </button>
            </div>

            {/* Primary 2-Choice Switcher: 1. Carro (Prévia 3D) | 2. Piloto (Nome, Número, Capacete) */}
            <div className="grid grid-cols-2 gap-1.5 bg-[#0b101b] p-1 rounded-xl border border-white/12 shrink-0">
              <button
                type="button"
                onClick={() => handleSwitchPrimaryChoice('car')}
                className={`min-h-[44px] mobile-land:min-h-[34px] px-2.5 py-1.5 rounded-lg text-left flex items-center gap-2 transition-colors ${
                  primaryChoice === 'car'
                    ? 'bg-amber-400 text-slate-950 shadow'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Car className="w-4 h-4 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[10px] font-mono uppercase tracking-wider opacity-80 leading-none">
                    Escolha 1
                  </div>
                  <div className="text-xs font-display font-black truncate leading-tight mt-0.5">
                    Carro · 3D
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleSwitchPrimaryChoice('pilot')}
                className={`min-h-[44px] mobile-land:min-h-[34px] px-2.5 py-1.5 rounded-lg text-left flex items-center gap-2 transition-colors ${
                  primaryChoice === 'pilot'
                    ? 'bg-emerald-400 text-slate-950 shadow'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <User className="w-4 h-4 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-mono uppercase tracking-wider opacity-80 leading-none">
                    Escolha 2
                  </div>
                  <div className="text-xs font-display font-black truncate leading-tight mt-0.5">
                    Piloto · #{activeCarNumber}
                  </div>
                </div>
                <span
                  className="w-3 h-3 rounded-full border border-black/30 shrink-0"
                  style={{ backgroundColor: activeHelmetColor }}
                />
              </button>
            </div>

            {/* Sub-tabs when Choice 1 (Carro) is active */}
            {primaryChoice === 'car' && (
              <div className="grid grid-cols-4 gap-1 bg-[#0b101b] p-1 rounded-xl border border-white/10 shrink-0">
                {[
                  { id: 'chassis' as const, label: 'Equipes', icon: Gauge },
                  { id: 'paint' as const, label: 'Pintura', icon: Palette },
                  { id: 'aero' as const, label: 'Asas', icon: Shield },
                  { id: 'setup' as const, label: 'Acerto', icon: Wrench },
                ].map((t) => {
                  const Icon = t.icon;
                  const active = activeCarTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setActiveCarTab(t.id);
                        if (t.id === 'aero') onChangeCameraAngle('wheels');
                        else if (t.id === 'setup') onChangeCameraAngle('front');
                      }}
                      className={`min-h-[36px] mobile-land:min-h-[30px] py-1.5 px-1 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 whitespace-nowrap transition-colors ${
                        active
                          ? 'bg-slate-700 text-amber-300 font-extrabold border border-amber-400/40'
                          : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{t.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex-1 overflow-y-auto pr-1 space-y-3">
              {isChampionship && (
                <div className="bg-[#0b101b] border border-amber-400/35 rounded-xl p-2.5 space-y-2">
                  <div>
                    <span className="text-[11px] font-semibold text-amber-300 block mb-1">
                      Duração do Campeonato
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { len: 3 as const, label: 'Curto (3)' },
                          { len: 6 as const, label: 'Médio (6)' },
                          { len: 16 as const, label: 'Completo (16)' },
                        ]
                      ).map((opt) => (
                        <button
                          key={opt.len}
                          type="button"
                          onClick={() => onChangeChampionshipLength?.(opt.len)}
                          className={`min-h-[34px] px-2 py-1 rounded-lg text-[11px] font-bold border transition-colors whitespace-nowrap ${
                            championshipLength === opt.len
                              ? 'bg-amber-400 text-slate-950 border-amber-300'
                              : 'bg-slate-900 text-slate-300 border-white/10 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="text-[11px] font-semibold text-cyan-300 block mb-1">
                      Voltas por Etapa
                    </span>
                    <div className="grid grid-cols-5 gap-1">
                      {[1, 3, 5, 10, 15].map((lapCount) => (
                        <button
                          key={lapCount}
                          type="button"
                          onClick={() => onChangeChampionshipLaps?.(lapCount)}
                          className={`min-h-[32px] px-1.5 py-1 rounded-lg text-[11px] font-mono font-bold border transition-colors tabular-nums ${
                            championshipLaps === lapCount
                              ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                              : 'bg-slate-900 text-slate-300 border-white/10 hover:text-white'
                          }`}
                        >
                          {lapCount}
                        </button>
                      ))}
                    </div>
                  </div>

                  {onChangeChampionshipWeather && (
                    <div>
                      <span className="text-[11px] font-semibold text-amber-300 block mb-1">
                        Clima das Etapas
                      </span>
                      <div className="grid grid-cols-4 gap-1">
                        {(
                          [
                            ['auto', 'Padrão'],
                            ['clear', 'Limpo'],
                            ['monaco_sun', 'Sol'],
                            ['sunset', 'Tarde'],
                            ['fog', 'Neblina'],
                            ['rain', 'Chuva'],
                            ['night', 'Noite'],
                          ] as [WeatherPreference, string][]
                        ).map(([wId, label]) => (
                          <button
                            key={wId}
                            type="button"
                            onClick={() => onChangeChampionshipWeather(wId)}
                            className={`min-h-[30px] px-1.5 py-1 rounded-lg text-[10px] font-bold border transition-colors whitespace-nowrap ${
                              championshipWeather === wId
                                ? 'bg-amber-400 text-slate-950 border-amber-300'
                                : 'bg-slate-900 text-slate-300 border-white/10 hover:text-white'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {primaryChoice === 'car' && activeCarTab === 'chassis' && (
                <>
                  {/* Category Filter Tabs */}
                  {isChampionship ? (
                    <div className="flex items-center justify-between text-[11px] font-semibold text-slate-300 bg-[#0b101b] border border-white/10 rounded-xl px-3 py-1.5">
                      <span>Categoria do Campeonato</span>
                      <span className="text-amber-400 font-bold">
                        Fórmula 1 ({filteredCharacters.length} carros)
                      </span>
                    </div>
                  ) : (
                    <div>
                      <span className="text-[11px] font-semibold text-slate-400 block mb-1.5">
                        Categoria ({filteredCharacters.length} carros)
                      </span>
                      <div className="flex gap-1.5 overflow-x-auto pb-1">
                        {CATEGORY_TABS.map((cat) => (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => handleCategoryChange(cat.id)}
                            className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 border transition-colors ${
                              categoryFilter === cat.id
                                ? 'bg-amber-400 text-slate-950 border-amber-300'
                                : 'bg-slate-900 text-slate-300 border-white/10 hover:text-white'
                            }`}
                          >
                            {cat.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Brand Central Filter Tabs */}
                  <div>
                    <span className="text-[11px] font-semibold text-slate-400 block mb-1.5">
                      Equipe / Construtor
                    </span>
                    <div className="flex gap-1.5 overflow-x-auto pb-1">
                      <button
                        type="button"
                        onClick={() => handleBrandChange('all')}
                        className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 border transition-colors ${
                          brandFilter === 'all'
                            ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                            : 'bg-slate-900 text-slate-300 border-white/10 hover:text-white'
                        }`}
                      >
                        Todas as Equipes
                      </button>
                      {availableManufacturers.map((brand) => (
                        <button
                          key={brand.id}
                          type="button"
                          onClick={() => handleBrandChange(brand.id)}
                          className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 border transition-colors ${
                            brandFilter === brand.id
                              ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                              : 'bg-slate-900 text-slate-300 border-white/10 hover:text-white'
                          }`}
                        >
                          {brand.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Current Vehicle Switcher */}
                  <div className="flex items-center justify-between gap-2 bg-[#0b101b] border border-white/10 rounded-xl p-2.5">
                    <button
                      type="button"
                      onClick={handlePrev}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg bg-slate-800 hover:bg-amber-400 hover:text-slate-950 text-white transition-colors shrink-0"
                      title="Carro anterior"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <div className="text-center min-w-0">
                      <div className="text-[11px] text-amber-400 font-semibold truncate">
                        {current.teamName.split(' #')[0]}
                      </div>
                      <div className="font-display text-sm font-black text-white truncate flex items-center justify-center gap-1.5">
                        {currentIsLocked && <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                        <span className="truncate">{current.name}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleNext}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg bg-slate-800 hover:bg-amber-400 hover:text-slate-950 text-white transition-colors shrink-0"
                      title="Próximo carro"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  {currentIsLocked && (
                    <div className="bg-amber-500/15 border border-amber-400/50 rounded-xl px-3 py-2 flex items-center gap-2 text-amber-200 text-xs font-bold">
                      <Lock className="w-4 h-4 text-amber-400 shrink-0" />
                      <span>Complete o Modo História para desbloquear</span>
                    </div>
                  )}

                  {/* Filtered Vehicles List */}
                  <div className="grid grid-cols-1 gap-1.5">
                    {filteredCharacters.map((char) => {
                      const selected = char.id === current.id;
                      const locked = isCarLocked(char.id);
                      const catLabel = CATEGORY_LABEL_MAP[char.category || 'formula'];
                      return (
                        <button
                          key={char.id}
                          type="button"
                          onClick={() => selectCharacterPreset(char)}
                          className={`min-h-[44px] px-3 py-2 rounded-xl border text-left text-xs flex items-center justify-between gap-2 transition-colors ${
                            selected
                              ? locked
                                ? 'bg-amber-500/10 border-amber-400/70 text-amber-100'
                                : 'bg-amber-400/15 border-amber-400 text-white'
                              : locked
                              ? 'bg-[#0b101b]/75 border-amber-500/25 text-slate-400 hover:border-amber-400/50'
                              : 'bg-[#0b101b] border-white/10 text-slate-300 hover:border-white/25'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="font-bold truncate flex items-center gap-1.5">
                              {locked && <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                              <span className="truncate">{char.name}</span>
                            </div>
                            <div className="text-[10px] text-slate-400 truncate">
                              {locked
                                ? 'Complete o Modo História para desbloquear'
                                : `${catLabel} · ${char.teamName.split(' #')[0]} · #${char.carNumber}`}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-[11px] font-mono tabular-nums text-slate-400">
                              {char.stats.topSpeed} km/h
                            </span>
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-white/40"
                              style={{ backgroundColor: char.color }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <p className="text-xs text-slate-300/90 leading-relaxed px-1">
                    {current.quote}
                  </p>

                  {/* Telemetry Bars */}
                  <div className="flex flex-col gap-2 bg-[#0b101b] p-3 rounded-xl border border-white/10">
                    {renderStatBar(
                      'Velocidade Máx. (km/h)',
                      effSpeed,
                      <Gauge className="w-3.5 h-3.5 text-cyan-400" />,
                      355
                    )}
                    {renderStatBar(
                      'Aceleração',
                      effAccel,
                      <Zap className="w-3.5 h-3.5 text-amber-400" />,
                      105
                    )}
                    {renderStatBar(
                      'Aderência em Curva',
                      effHandling,
                      <Compass className="w-3.5 h-3.5 text-emerald-400" />,
                      112
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSwitchPrimaryChoice('pilot')}
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-emerald-400/15 hover:bg-emerald-400/25 border border-emerald-400/50 text-emerald-300 text-xs font-bold flex items-center justify-between transition-colors"
                  >
                    <span>Passo 2: Escolher Piloto ({activePilotName} #{activeCarNumber})</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                </>
              )}

              {primaryChoice === 'car' && activeCarTab === 'paint' && (
                <>
                  <div>
                    <span className="text-xs font-semibold text-slate-300 block mb-1.5">
                      Cor Principal da Carroceria
                    </span>
                    <div className="flex gap-2 flex-wrap">
                      {PAINT_SWATCHES.map((s) => (
                        <button
                          key={s.hex}
                          type="button"
                          onClick={() => onUpdateCustomization({ primaryColor: s.hex })}
                          className={`w-9 h-9 rounded-full border-2 transition-transform ${
                            customization.primaryColor === s.hex
                              ? 'border-amber-400 scale-110 shadow-lg'
                              : 'border-white/20 hover:scale-105'
                          }`}
                          style={{ backgroundColor: s.hex }}
                          title={s.label}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="text-xs font-semibold text-slate-300 block mb-1.5">
                      Cor Secundária / Faixas
                    </span>
                    <div className="flex gap-2 flex-wrap">
                      {ACCENT_SWATCHES.map((s) => (
                        <button
                          key={s.hex}
                          type="button"
                          onClick={() => onUpdateCustomization({ secondaryColor: s.hex })}
                          className={`w-8 h-8 rounded-lg border-2 transition-transform ${
                            customization.secondaryColor === s.hex
                              ? 'border-cyan-400 scale-110'
                              : 'border-white/20 hover:scale-105'
                          }`}
                          style={{ backgroundColor: s.hex }}
                          title={s.label}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="text-xs font-semibold text-slate-300 block mb-1.5">
                      Grafismo da Pintura
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          { id: 'classic', label: 'Clássica' },
                          { id: 'racing_stripes', label: 'Faixas Duplas' },
                          { id: 'arrow', label: 'Seta Racing' },
                          { id: 'split', label: 'Bicolor' },
                        ] as { id: LiveryPattern; label: string }[]
                      ).map((pat) => (
                        <button
                          key={pat.id}
                          type="button"
                          onClick={() => onUpdateCustomization({ liveryPattern: pat.id })}
                          className={`min-h-[42px] py-2 px-2.5 rounded-xl text-xs font-bold border transition-colors ${
                            (customization.liveryPattern || 'classic') === pat.id
                              ? 'bg-amber-400 text-slate-950 border-amber-300'
                              : 'bg-slate-900 text-slate-300 border-white/10 hover:border-white/25'
                          }`}
                        >
                          {pat.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {primaryChoice === 'car' && activeCarTab === 'aero' && (
                <>
                  <div>
                    <span className="text-xs font-semibold text-slate-300 block mb-1.5">
                      Cor dos Aerofólios
                    </span>
                    <div className="flex gap-2 flex-wrap">
                      {ACCENT_SWATCHES.map((s) => (
                        <button
                          key={s.hex}
                          type="button"
                          onClick={() => onUpdateCustomization({ wingColor: s.hex })}
                          className={`w-8 h-8 rounded-lg border-2 transition-transform ${
                            customization.wingColor === s.hex
                              ? 'border-cyan-400 scale-110'
                              : 'border-white/20 hover:scale-105'
                          }`}
                          style={{ backgroundColor: s.hex }}
                          title={s.label}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="text-xs font-semibold text-slate-300 block mb-1.5">
                      Perfil Aerodinâmico
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'standard', label: 'Padrão' },
                          { id: 'high_downforce', label: 'Alta Carga' },
                          { id: 'low_drag', label: 'Baixo Arrasto' },
                        ] as { id: WingStyle; label: string }[]
                      ).map((ws) => (
                        <button
                          key={ws.id}
                          type="button"
                          onClick={() => onUpdateCustomization({ wingStyle: ws.id })}
                          className={`min-h-[42px] py-2 px-1.5 rounded-xl text-[11px] font-bold border transition-colors ${
                            (customization.wingStyle || 'standard') === ws.id
                              ? 'bg-amber-400 text-slate-950 border-amber-300'
                              : 'bg-slate-900 text-slate-300 border-white/10 hover:border-white/25'
                          }`}
                        >
                          {ws.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="text-xs font-semibold text-slate-300 block mb-1.5">
                      Acabamento das Rodas
                    </span>
                    <div className="flex gap-2 flex-wrap">
                      {RIM_SWATCHES.map((r) => (
                        <button
                          key={r.hex}
                          type="button"
                          onClick={() => onUpdateCustomization({ rimColor: r.hex })}
                          className={`w-8 h-8 rounded-full border-2 transition-transform ${
                            (customization.rimColor || '#e2e8f0') === r.hex
                              ? 'border-amber-400 scale-110'
                              : 'border-white/20 hover:scale-105'
                          }`}
                          style={{ backgroundColor: r.hex }}
                          title={r.label}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="text-xs font-semibold text-slate-300 block mb-1.5">
                      Composto Inicial de Pneus
                    </span>
                    <div className="grid grid-cols-5 gap-1">
                      {TIRE_WALLS.map((tw) => (
                        <button
                          key={tw.id}
                          type="button"
                          onClick={() => onUpdateCustomization({ tireWallColor: tw.id })}
                          className={`min-h-[44px] py-1.5 px-1 rounded-xl border text-[10px] font-bold flex flex-col items-center justify-center gap-1 ${
                            (customization.tireWallColor || 'soft') === tw.id
                              ? 'bg-slate-800 border-amber-400 text-white'
                              : 'bg-slate-900 border-white/10 text-slate-400 hover:text-white'
                          }`}
                        >
                          <span
                            className="w-3 h-3 rounded-full"
                            style={{ backgroundColor: tw.color }}
                          />
                          <span>{tw.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {primaryChoice === 'car' && activeCarTab === 'setup' && (
                <>
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1">
                      Texto do Patrocinador
                    </label>
                    <SafeTextInput
                      type="text"
                      maxLength={14}
                      autoComplete="off"
                      value={customization.sponsorText ?? 'NITRO F1'}
                      onValueChange={(val) => onUpdateCustomization({ sponsorText: val })}
                      placeholder="Ex: NITRO F1"
                      className="w-full min-h-[42px] bg-slate-900 border border-white/15 focus:border-amber-400 rounded-xl px-3 py-2 text-sm font-semibold text-white outline-none"
                    />
                  </div>

                  <div>
                    <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5 mb-1.5">
                      <Wrench className="w-3.5 h-3.5 text-emerald-400" /> Acerto Mecânico &amp; Relação de Câmbio
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'balanced', label: 'Equilibrado' },
                          { id: 'top_speed', label: 'Reta (+Vel)' },
                          { id: 'downforce', label: 'Asa (+Curva)' },
                        ] as const
                      ).map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => onUpdateCustomization({ setupPreset: preset.id })}
                          className={`min-h-[42px] py-2 px-1 rounded-xl text-[11px] font-bold border transition-colors ${
                            customization.setupPreset === preset.id
                              ? 'bg-emerald-400 text-slate-950 border-emerald-300'
                              : 'bg-slate-900 text-slate-300 border-white/10 hover:border-white/25'
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {primaryChoice === 'pilot' && (
                <>
                  {/* Active Pilot Summary Card */}
                  <div className="bg-[#0b101b] border border-emerald-400/30 rounded-xl p-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-10 h-10 rounded-full border-2 border-white/30 shrink-0 relative overflow-hidden shadow-inner"
                        style={{ backgroundColor: activeHelmetColor }}
                        title="Prévia do Capacete"
                      >
                        {activeHelmetPattern === 'stripes' && (
                          <div
                            className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-2.5"
                            style={{ backgroundColor: activeHelmetSecondary }}
                          />
                        )}
                        {activeHelmetPattern === 'split' && (
                          <div
                            className="absolute inset-y-0 left-0 w-1/2"
                            style={{ backgroundColor: activeHelmetSecondary }}
                          />
                        )}
                        {activeHelmetPattern === 'chevron' && (
                          <div
                            className="absolute inset-x-1 bottom-1 h-2 rounded-full"
                            style={{ backgroundColor: activeHelmetSecondary }}
                          />
                        )}
                        <div className="absolute inset-x-1.5 top-2.5 h-2 rounded-sm bg-slate-950/90 border border-white/25" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-400">
                          Piloto Selecionado · {activePilotCode}
                        </div>
                        <div className="font-display text-sm font-black text-white truncate">
                          {activePilotName}
                        </div>
                      </div>
                    </div>
                    <div className="px-2.5 py-1 rounded-lg bg-slate-900 border border-white/15 font-mono text-sm font-black text-amber-300 shrink-0">
                      #{activeCarNumber}
                    </div>
                  </div>

                  {/* Driver Name */}
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1">
                      Nome do Piloto
                    </label>
                    <SafeTextInput
                      type="text"
                      maxLength={24}
                      autoComplete="off"
                      fallbackOnBlur="Piloto Nitro"
                      value={customization.driverName ?? 'Piloto Nitro'}
                      onValueChange={(val) => onUpdateCustomization({ driverName: val })}
                      placeholder="Ex: Gabriel Silva"
                      className="w-full min-h-[42px] bg-slate-900 border border-white/15 focus:border-emerald-400 rounded-xl px-3 py-2 text-sm font-semibold text-white outline-none"
                    />
                  </div>

                  {/* Car Number */}
                  <div>
                    <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5 mb-1.5">
                      <Hash className="w-3.5 h-3.5 text-amber-400" /> Número do Piloto
                    </span>
                    <div className="flex gap-1.5 flex-wrap items-center">
                      {NUMBERS.map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => onUpdateCustomization({ carNumber: n })}
                          className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-mono font-bold border transition-colors ${
                            activeCarNumber === n
                              ? 'bg-amber-400 text-slate-950 border-amber-300'
                              : 'bg-slate-900 text-slate-300 border-white/10 hover:border-white/25'
                          }`}
                        >
                          #{n}
                        </button>
                      ))}
                      <SafeTextInput
                        type="text"
                        numericOnly
                        maxLength={2}
                        fallbackOnBlur="12"
                        inputMode="numeric"
                        value={customization.carNumber}
                        onValueChange={(val) => onUpdateCustomization({ carNumber: val })}
                        placeholder="Nº"
                        className="w-16 min-h-[34px] bg-slate-900 border border-white/15 focus:border-emerald-400 rounded-lg px-2.5 py-1 text-xs font-mono font-bold text-amber-300 outline-none"
                      />
                    </div>
                  </div>

                  {/* Helmet Color & Design */}
                  <div>
                    <span className="text-xs font-semibold text-slate-300 block mb-1.5">
                      Capacete · Cor Principal
                    </span>
                    <div className="flex gap-2 flex-wrap">
                      {HELMET_SWATCHES.map((s) => (
                        <button
                          key={s.hex}
                          type="button"
                          onClick={() => onUpdateCustomization({ helmetColor: s.hex })}
                          className={`w-8 h-8 rounded-full border-2 transition-transform ${
                            activeHelmetColor === s.hex
                              ? 'border-emerald-400 scale-110 shadow-lg'
                              : 'border-white/20 hover:scale-105'
                          }`}
                          style={{ backgroundColor: s.hex }}
                          title={s.label}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="text-xs font-semibold text-slate-300 block mb-1.5">
                      Capacete · Cor da Faixa / Detalhe
                    </span>
                    <div className="flex gap-2 flex-wrap">
                      {ACCENT_SWATCHES.map((s) => (
                        <button
                          key={s.hex}
                          type="button"
                          onClick={() => onUpdateCustomization({ helmetSecondaryColor: s.hex })}
                          className={`w-7 h-7 rounded-lg border-2 transition-transform ${
                            activeHelmetSecondary === s.hex
                              ? 'border-cyan-400 scale-110'
                              : 'border-white/20 hover:scale-105'
                          }`}
                          style={{ backgroundColor: s.hex }}
                          title={s.label}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="text-xs font-semibold text-slate-300 block mb-1.5">
                      Capacete · Grafismo
                    </span>
                    <div className="grid grid-cols-4 gap-1.5">
                      {HELMET_PATTERNS.map((pat) => (
                        <button
                          key={pat.id}
                          type="button"
                          onClick={() => onUpdateCustomization({ helmetPattern: pat.id })}
                          className={`min-h-[36px] py-1.5 px-1 rounded-xl text-[11px] font-bold border transition-colors ${
                            activeHelmetPattern === pat.id
                              ? 'bg-emerald-400 text-slate-950 border-emerald-300'
                              : 'bg-slate-900 text-slate-300 border-white/10 hover:border-white/25'
                          }`}
                        >
                          {pat.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Quick Pilot Presets */}
                  <div>
                    <span className="text-xs font-semibold text-slate-300 block mb-1.5">
                      Pilotos Pré-definidos (Opcional)
                    </span>
                    <div className="grid grid-cols-1 gap-1.5">
                      {QUICK_RACE_PILOTS.map((preset) => {
                        const isMatch =
                          activePilotName.toLowerCase() === preset.name.toLowerCase() &&
                          activeCarNumber === preset.carNumber;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => handleSelectPilotPreset(preset)}
                            className={`min-h-[40px] px-2.5 py-1.5 rounded-xl border text-left text-xs flex items-center justify-between gap-2 transition-colors ${
                              isMatch
                                ? 'bg-emerald-400/15 border-emerald-400 text-white'
                                : 'bg-[#0b101b] border-white/10 text-slate-300 hover:border-white/25'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="w-3.5 h-3.5 rounded-full border border-white/40 shrink-0"
                                style={{ backgroundColor: preset.helmetColor }}
                              />
                              <div className="min-w-0">
                                <div className="font-bold truncate">{preset.name}</div>
                                <div className="text-[10px] text-slate-400 truncate">
                                  {preset.tagline}
                                </div>
                              </div>
                            </div>
                            <span className="font-mono text-[11px] font-bold text-amber-300 shrink-0">
                              #{preset.carNumber}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* Open Center + Bottom-Right Compact 360° & Angle Camera Dock */}
        <div className="flex-1 flex flex-col justify-end items-end pointer-events-none min-h-0">
          <div className="pointer-events-auto bg-[#080c15]/92 border border-white/10 rounded-2xl p-2.5 mobile-land:p-2 shadow-2xl flex flex-col gap-2 mobile-land:gap-1.5 w-full sm:w-[308px] mobile-land:w-[238px]">
            {panelCollapsed && (
              <button
                type="button"
                onClick={onTogglePanelCollapsed}
                className="min-h-[40px] mobile-land:min-h-[32px] w-full py-1.5 px-3 bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <ChevronDown className="w-3.5 h-3.5 rotate-180" /> Abrir Seleção Carro/Piloto
              </button>
            )}

            {/* Angle Quick Presets */}
            <div className="grid grid-cols-5 gap-1">
              {(
                [
                  { id: 'overview', label: 'Geral' },
                  { id: 'front', label: 'Frente' },
                  { id: 'side', label: 'Lateral' },
                  { id: 'rear', label: 'Traseira' },
                  { id: 'wheels', label: 'Rodas' },
                ] as { id: CarCameraAngle; label: string }[]
              ).map((ang) => (
                <button
                  key={ang.id}
                  type="button"
                  onClick={() => onChangeCameraAngle(ang.id)}
                  className={`min-h-[36px] mobile-land:min-h-[28px] py-1 mobile-land:py-0.5 px-1 rounded-lg border text-[10px] mobile-land:text-[9px] font-bold whitespace-nowrap transition-colors ${
                    cameraAngle === ang.id
                      ? 'bg-amber-400 text-slate-950 border-amber-300'
                      : 'bg-slate-900 text-slate-300 border-white/10 hover:text-white'
                  }`}
                >
                  {ang.label}
                </button>
              ))}
            </div>

            {/* Rotate 360 & Auto Spin */}
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onRotateYaw(-0.52)}
                  className="min-h-[38px] min-w-[38px] mobile-land:min-h-[30px] mobile-land:min-w-[30px] flex items-center justify-center bg-slate-900 hover:bg-slate-800 border border-white/10 rounded-xl text-white"
                  title="Girar Esquerda"
                >
                  <RotateCcw className="w-4 h-4 mobile-land:w-3.5 mobile-land:h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onResetCamera}
                  className="min-h-[38px] mobile-land:min-h-[30px] px-2.5 py-1.5 mobile-land:px-2 mobile-land:py-1 bg-slate-900 hover:bg-slate-800 border border-white/10 rounded-xl text-[11px] mobile-land:text-[10px] font-bold text-slate-200 whitespace-nowrap"
                >
                  Resetar
                </button>
                <button
                  type="button"
                  onClick={() => onRotateYaw(0.52)}
                  className="min-h-[38px] min-w-[38px] mobile-land:min-h-[30px] mobile-land:min-w-[30px] flex items-center justify-center bg-slate-900 hover:bg-slate-800 border border-white/10 rounded-xl text-white"
                  title="Girar Direita"
                >
                  <RotateCw className="w-4 h-4 mobile-land:w-3.5 mobile-land:h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={onToggleAutoRotate}
                className={`min-h-[38px] mobile-land:min-h-[30px] px-3 py-1.5 mobile-land:px-2 mobile-land:py-1 rounded-xl border text-[11px] mobile-land:text-[10px] font-bold flex items-center gap-1 whitespace-nowrap ${
                  autoRotate
                    ? 'bg-amber-400 text-slate-950 border-amber-300'
                    : 'bg-slate-900 text-slate-300 border-white/10'
                }`}
              >
                {autoRotate ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>360°</span>
              </button>
            </div>

            {/* Zoom Slider */}
            <div className="flex items-center gap-2 px-1">
              <button
                type="button"
                onClick={() =>
                  onChangeZoomScale(Math.max(0.65, Number((zoomScale - 0.15).toFixed(2))))
                }
                className="p-1 text-slate-300 hover:text-white"
                title="Afastar zoom"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <input
                type="range"
                min={0.65}
                max={1.65}
                step={0.05}
                value={zoomScale}
                onChange={(e) => onChangeZoomScale(Number(e.target.value))}
                className="flex-1 accent-amber-400 h-1.5"
                aria-label="Zoom do carro"
              />
              <button
                type="button"
                onClick={() =>
                  onChangeZoomScale(Math.min(1.65, Number((zoomScale + 0.15).toFixed(2))))
                }
                className="p-1 text-slate-300 hover:text-white"
                title="Aproximar zoom"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="hidden sm:block mobile-land:hidden text-[10px] text-slate-400 text-center">
              Arraste no showroom 3D para inspecionar · Scroll para zoom
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
