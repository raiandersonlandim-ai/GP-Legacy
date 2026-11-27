import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  Flag,
  Maximize2,
  Minimize2,
  Palette,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Shield,
  Shuffle,
  Sparkles,
  User,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  BodyType,
  CustomDriverProfile,
  FaceShape,
  HairStyle,
  HelmetPattern,
  SleeveStyle,
  VisorTint,
} from '../types/game';
import { CAREER_COUNTRIES } from '../data/myCareerData';
import { SafeTextInput } from './SafeTextInput';

export type PilotViewPreset = 'full' | 'torso' | 'face';
export type PilotPoseView = 'standing' | 'f1_seated';

interface MyCareerCreatorProps {
  driver: CustomDriverProfile;
  helmetOn: boolean;
  poseMode: PilotPoseView;
  cameraZoom: PilotViewPreset;
  zoomScale: number;
  autoRotate: boolean;
  panelCollapsed: boolean;
  isEditingExisting: boolean;
  onChangeDriver: React.Dispatch<React.SetStateAction<CustomDriverProfile>>;
  onToggleHelmet: (helmetOn: boolean) => void;
  onChangePoseMode: (pose: PilotPoseView) => void;
  onChangeZoom: (zoom: PilotViewPreset) => void;
  onChangeZoomScale: (scale: number) => void;
  onToggleAutoRotate: () => void;
  onTogglePanelCollapsed: () => void;
  onRotateYaw: (deltaRad: number) => void;
  onResetCamera: () => void;
  onConfirm: () => void;
  onCancel: () => void;
}

type CreatorTab = 'identity' | 'appearance' | 'helmet' | 'suit';

const SKIN_TONES = [
  { label: 'Claro', hex: '#f2ccb0' },
  { label: 'Dourado', hex: '#e6b894' },
  { label: 'Médio', hex: '#dfa378' },
  { label: 'Bronzeado', hex: '#c68356' },
  { label: 'Escuro', hex: '#8c5332' },
  { label: 'Retinto', hex: '#54301d' },
];

const HAIR_COLORS = ['#1c1917', '#451a03', '#854d0e', '#ca8a04', '#991b1b', '#e2e8f0'];
const EYE_COLORS = [
  { label: 'Castanho', hex: '#451a03' },
  { label: 'Mel', hex: '#a16207' },
  { label: 'Verde', hex: '#15803d' },
  { label: 'Azul', hex: '#0284c7' },
  { label: 'Escuro', hex: '#0f172a' },
];

const PALETTE_COLORS = [
  '#facc15',
  '#dc2626',
  '#16a34a',
  '#1d4ed8',
  '#0ea5e9',
  '#f97316',
  '#f8fafc',
  '#0f172a',
  '#7c3aed',
];

export const MyCareerCreator: React.FC<MyCareerCreatorProps> = ({
  driver,
  helmetOn,
  poseMode,
  cameraZoom,
  zoomScale,
  autoRotate,
  panelCollapsed,
  isEditingExisting,
  onChangeDriver,
  onToggleHelmet,
  onChangePoseMode,
  onChangeZoom,
  onChangeZoomScale,
  onToggleAutoRotate,
  onTogglePanelCollapsed,
  onRotateYaw,
  onResetCamera,
  onConfirm,
  onCancel,
}) => {
  const [activeTab, setActiveTab] = useState<CreatorTab>('identity');

  const updateField = <K extends keyof CustomDriverProfile>(
    key: K,
    val: CustomDriverProfile[K]
  ) => {
    onChangeDriver((prev) => ({ ...prev, [key]: val }));
  };

  const updateHelmet = (patch: Partial<CustomDriverProfile['helmet']>) => {
    onChangeDriver((prev) => ({ ...prev, helmet: { ...prev.helmet, ...patch } }));
  };

  const updateSuit = (patch: Partial<CustomDriverProfile['suit']>) => {
    onChangeDriver((prev) => ({ ...prev, suit: { ...prev.suit, ...patch } }));
  };

  const handleTabSwitch = (tab: CreatorTab) => {
    setActiveTab(tab);
    if (tab === 'appearance') {
      onToggleHelmet(false);
      onChangeZoom('face');
    } else if (tab === 'helmet') {
      onToggleHelmet(true);
      onChangeZoom('face');
    } else if (tab === 'suit') {
      onChangeZoom('torso');
    } else {
      onChangeZoom('full');
    }
  };

  const handleRandomizePilot = () => {
    const firstNames = ['Lucas', 'Gabriel', 'Mateus', 'Rafael', 'Arthur', 'Lando', 'Marco', 'Liam', 'Kaito', 'Diego'];
    const lastNames = ['Almeida', 'Silva', 'Moretti', 'Vance', 'Sato', 'Ribeiro', 'Laurent', 'Weber', 'Navarro', 'Costa'];
    const nicknames = ['Relâmpago', 'Cometa', 'Vortex', 'Águia', 'Trovão', 'Fênix', 'Flecha', 'Apex'];
    const patterns: HelmetPattern[] = ['bands', 'chevron', 'split', 'star', 'flames'];
    const visors: VisorTint[] = ['smoke', 'gold', 'blue', 'emerald', 'clear'];
    const sleeves: SleeveStyle[] = ['solid', 'striped', 'cuffed'];
    const hairs: HairStyle[] = ['short', 'parted', 'swept', 'curly', 'buzz', 'long'];
    const faces: FaceShape[] = ['oval', 'angular', 'broad'];
    const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
    const country = pick(CAREER_COUNTRIES);
    const num = String(Math.floor(Math.random() * 98) + 1);
    const helmetBase = pick(PALETTE_COLORS);
    const helmetA1 = pick(PALETTE_COLORS.filter((c) => c !== helmetBase));
    const helmetA2 = pick(PALETTE_COLORS.filter((c) => c !== helmetBase && c !== helmetA1));
    const suitPrimary = pick(PALETTE_COLORS);
    const suitSecondary = pick(PALETTE_COLORS.filter((c) => c !== suitPrimary));
    const skin = pick(SKIN_TONES).hex;
    const hairC = pick(HAIR_COLORS);
    const eyeC = pick(EYE_COLORS).hex;
    onChangeDriver((prev) => ({
      ...prev,
      firstName: pick(firstNames),
      lastName: pick(lastNames),
      nickname: pick(nicknames),
      nationality: country.name,
      countryCode: country.code,
      flagColors: country.flagColors,
      carNumber: num,
      faceShape: pick(faces),
      hairStyle: pick(hairs),
      hairColor: hairC,
      eyeColor: eyeC,
      skinTone: skin,
      helmet: {
        ...prev.helmet,
        baseColor: helmetBase,
        accentColor1: helmetA1,
        accentColor2: helmetA2,
        pattern: pick(patterns),
        visorTint: pick(visors),
        sponsorText: `${country.code} GP`,
      },
      suit: {
        ...prev.suit,
        primaryColor: suitPrimary,
        secondaryColor: suitSecondary,
        sleeveStyle: pick(sleeves),
        gloveColor: pick(['#f8fafc', '#0f172a', '#dc2626', '#facc15', '#16a34a']),
        bootColor: pick(['#0f172a', '#dc2626', '#f8fafc', '#1d4ed8', '#ca8a04']),
      },
    }));
  };

  const fullNameDisplay = `${driver.firstName || 'Piloto'} ${driver.lastName || ''}`.trim();

  return (
    <div className="absolute inset-0 z-30 flex flex-col justify-between p-3 sm:p-4 md:p-5 pointer-events-none select-none">
      {/* Compact Top Header Bar */}
      <div className="flex items-center justify-between gap-2 sm:gap-4 pointer-events-auto bg-[#080c15]/95 border border-white/10 rounded-2xl px-3 sm:px-5 py-2.5 shadow-2xl">
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] sm:min-h-[38px] px-3.5 py-2 bg-slate-900 hover:bg-slate-800 border border-white/15 text-slate-200 text-xs font-bold rounded-xl flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Voltar</span>
          </button>

          <button
            type="button"
            onClick={onTogglePanelCollapsed}
            className="min-h-[44px] sm:min-h-[38px] mobile-land:min-h-[34px] px-3.5 py-2 mobile-land:px-2.5 mobile-land:py-1 bg-slate-900 hover:bg-slate-800 border border-white/15 text-cyan-300 text-xs font-bold rounded-xl flex items-center gap-1.5 whitespace-nowrap transition-colors"
            title={panelCollapsed ? 'Mostrar painel de edição' : 'Recolher painel para ver piloto'}
          >
            {panelCollapsed ? (
              <>
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Mostrar Painel</span>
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
          <div className="text-[11px] mobile-land:text-[9px] font-semibold uppercase tracking-[0.14em] text-cyan-400 truncate">
            Estúdio de Piloto 3D · Prévia em Tempo Real
          </div>
          <div
            dir="ltr"
            className="font-display text-sm sm:text-base md:text-lg mobile-land:text-xs font-black text-white truncate"
          >
            {fullNameDisplay} · <span className="font-mono tabular-nums text-amber-400">#{driver.carNumber || '21'}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleRandomizePilot}
            title="Sortear estilo de piloto na prévia 3D"
            className="min-h-[44px] sm:min-h-[40px] mobile-land:min-h-[34px] px-3 py-2 mobile-land:px-2.5 mobile-land:py-1 bg-slate-900 hover:bg-slate-800 border border-white/15 text-amber-300 font-bold text-xs rounded-xl flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sortear</span>
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="min-h-[44px] sm:min-h-[40px] mobile-land:min-h-[34px] px-4 py-2 mobile-land:px-3 mobile-land:py-1 bg-gradient-to-r from-cyan-400 to-emerald-400 hover:brightness-110 text-slate-950 font-display font-black text-xs rounded-xl flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-lg"
          >
            <Check className="w-4 h-4 stroke-[3]" />
            <span>{isEditingExisting ? 'Salvar' : 'Avançar'}</span>
          </button>
        </div>
      </div>

      {/* Middle Area: Single Lateral Panel (Desktop/Landscape Left) + Center Open 3D Stage */}
      <div className="flex-1 flex flex-col-reverse lg:flex-row mobile-land:flex-row justify-between items-stretch gap-2 sm:gap-3 mobile-land:gap-2 my-2 sm:my-2.5 mobile-land:my-1.5 min-h-0">
        {/* Single Lateral Customization Panel */}
        {!panelCollapsed && (
          <div className="pointer-events-auto w-full lg:w-[388px] xl:w-[404px] mobile-land:w-[304px] bg-[#080c15]/95 border border-white/10 rounded-2xl p-3 sm:p-4 mobile-land:p-2.5 flex flex-col gap-2.5 sm:gap-3 mobile-land:gap-2 shadow-2xl max-h-[40vh] lg:max-h-full mobile-land:max-h-full overflow-hidden shrink-0">
            {/* Mobile collapse drag bar */}
            <div className="flex lg:hidden mobile-land:hidden items-center justify-between border-b border-white/10 pb-1.5">
              <span className="text-xs font-bold text-slate-200">
                Personalização do Piloto
              </span>
              <button
                type="button"
                onClick={onTogglePanelCollapsed}
                className="text-xs font-bold text-cyan-400 flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900"
              >
                <ChevronDown className="w-3.5 h-3.5" /> Recolher
              </button>
            </div>

            {/* Category Tabs */}
            <div className="grid grid-cols-4 gap-1 bg-[#0b101b] p-1 rounded-xl border border-white/10 shrink-0">
              {[
                { id: 'identity' as const, label: 'Identidade', icon: Flag },
                { id: 'appearance' as const, label: 'Aparência', icon: User },
                { id: 'helmet' as const, label: 'Capacete', icon: Shield },
                { id: 'suit' as const, label: 'Macacão', icon: Palette },
              ].map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleTabSwitch(t.id)}
                    className={`py-2 px-1.5 rounded-lg text-[11px] font-black flex items-center justify-center gap-1 whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-cyan-400 text-slate-950 shadow'
                        : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Scrollable Form Controls */}
            <div className="flex-1 overflow-y-auto pr-1 space-y-3.5">
              {activeTab === 'identity' && (
                <>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-[11px] font-bold text-slate-400">Nome</label>
                      <SafeTextInput
                        type="text"
                        maxLength={24}
                        autoComplete="off"
                        value={driver.firstName}
                        onValueChange={(val) => updateField('firstName', val)}
                        placeholder="Ex: João Pedro"
                        className="mt-1 w-full bg-slate-900 border border-slate-700 focus:border-cyan-400 rounded-xl px-3 py-2 text-sm font-bold text-white outline-none text-left"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-400">Sobrenome</label>
                      <SafeTextInput
                        type="text"
                        maxLength={24}
                        autoComplete="off"
                        value={driver.lastName}
                        onValueChange={(val) => updateField('lastName', val)}
                        placeholder="Ex: Silva Souza"
                        className="mt-1 w-full bg-slate-900 border border-slate-700 focus:border-cyan-400 rounded-xl px-3 py-2 text-sm font-bold text-white outline-none text-left"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-[11px] font-bold text-slate-400">
                        Apelido de Pista
                      </label>
                      <SafeTextInput
                        type="text"
                        maxLength={22}
                        autoComplete="off"
                        value={driver.nickname}
                        onValueChange={(val) => updateField('nickname', val)}
                        placeholder="Ex: Relâmpago"
                        className="mt-1 w-full bg-slate-900 border border-slate-700 focus:border-cyan-400 rounded-xl px-3 py-2 text-sm font-bold text-white outline-none text-left"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-400">
                        Número do Carro
                      </label>
                      <SafeTextInput
                        type="text"
                        numericOnly
                        fallbackOnBlur="1"
                        inputMode="numeric"
                        maxLength={2}
                        autoComplete="off"
                        value={driver.carNumber}
                        onValueChange={(val) => updateField('carNumber', val)}
                        className="mt-1 w-full bg-slate-900 border border-slate-700 focus:border-cyan-400 rounded-xl px-3 py-2 text-sm font-mono font-black text-yellow-300 outline-none"
                      />
                    </div>
                  </div>

                  {!isEditingExisting && (
                    <div>
                      <div className="flex justify-between text-[11px] font-bold text-slate-400">
                        <span>Idade Inicial no Kart</span>
                        <span className="text-cyan-400 font-mono tabular-nums">
                          {driver.startingAge} anos
                        </span>
                      </div>
                      <input
                        type="range"
                        min={15}
                        max={22}
                        value={driver.startingAge}
                        onChange={(e) => updateField('startingAge', Number(e.target.value))}
                        className="w-full accent-cyan-400 mt-1"
                      />
                    </div>
                  )}

                  <div>
                    <label className="text-[11px] font-bold text-slate-400">
                      Nacionalidade / País
                    </label>
                    <div className="grid grid-cols-2 gap-1.5 mt-1.5">
                      {CAREER_COUNTRIES.map((c) => {
                        const selected = driver.countryCode === c.code;
                        return (
                          <button
                            key={c.code}
                            type="button"
                            onClick={() =>
                              onChangeDriver((prev) => ({
                                ...prev,
                                nationality: c.name,
                                countryCode: c.code,
                                flagColors: c.flagColors,
                              }))
                            }
                            className={`px-3 py-2 rounded-xl border text-left text-xs font-bold flex items-center justify-between transition-colors ${
                              selected
                                ? 'bg-cyan-950/70 border-cyan-400 text-white'
                                : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                            }`}
                          >
                            <span className="truncate">{c.name}</span>
                            <span className="flex items-center gap-0.5 shrink-0">
                              {c.flagColors.map((fc, idx) => (
                                <span
                                  key={idx}
                                  className="w-2 h-3.5 rounded-xs"
                                  style={{ backgroundColor: fc }}
                                />
                              ))}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              {activeTab === 'appearance' && (
                <>
                  <div>
                    <label className="text-[11px] font-bold text-slate-400">Tom de Pele</label>
                    <div className="flex gap-2 mt-1.5">
                      {SKIN_TONES.map((s) => (
                        <button
                          key={s.hex}
                          type="button"
                          onClick={() => updateField('skinTone', s.hex)}
                          title={s.label}
                          className={`flex-1 h-8 rounded-xl border-2 transition-transform ${
                            driver.skinTone === s.hex
                              ? 'border-cyan-400 scale-105'
                              : 'border-slate-700'
                          }`}
                          style={{ backgroundColor: s.hex }}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-400">Formato do Rosto</label>
                    <div className="grid grid-cols-3 gap-2 mt-1.5">
                      {(
                        [
                          { id: 'oval', label: 'Oval' },
                          { id: 'angular', label: 'Angular' },
                          { id: 'broad', label: 'Forte' },
                        ] as { id: FaceShape; label: string }[]
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => updateField('faceShape', f.id)}
                          className={`py-2 rounded-xl border text-xs font-bold ${
                            driver.faceShape === f.id
                              ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                              : 'bg-slate-900 text-slate-300 border-slate-800'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-400">Cabelo &amp; Penteado</label>
                    <div className="grid grid-cols-3 gap-1.5 mt-1.5">
                      {(
                        [
                          { id: 'short', label: 'Clássico' },
                          { id: 'parted', label: 'Dividido' },
                          { id: 'swept', label: 'Topete' },
                          { id: 'curly', label: 'Cacheado' },
                          { id: 'buzz', label: 'Raspado' },
                          { id: 'long', label: 'Longo' },
                        ] as { id: HairStyle; label: string }[]
                      ).map((h) => (
                        <button
                          key={h.id}
                          type="button"
                          onClick={() => updateField('hairStyle', h.id)}
                          className={`py-2 rounded-xl border text-xs font-bold ${
                            driver.hairStyle === h.id
                              ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                              : 'bg-slate-900 text-slate-300 border-slate-800'
                          }`}
                        >
                          {h.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex gap-2 mt-2">
                      {HAIR_COLORS.map((hc) => (
                        <button
                          key={hc}
                          type="button"
                          onClick={() => updateField('hairColor', hc)}
                          className={`w-7 h-7 rounded-lg border-2 ${
                            driver.hairColor === hc
                              ? 'border-cyan-400 scale-110'
                              : 'border-slate-700'
                          }`}
                          style={{ backgroundColor: hc }}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-400">Cor dos Olhos</label>
                    <div className="grid grid-cols-5 gap-1.5 mt-1.5">
                      {EYE_COLORS.map((ec) => (
                        <button
                          key={ec.hex}
                          type="button"
                          onClick={() => updateField('eyeColor', ec.hex)}
                          className={`py-1.5 rounded-xl border text-[10px] font-bold flex flex-col items-center justify-center gap-1 ${
                            driver.eyeColor === ec.hex
                              ? 'bg-slate-800 border-cyan-400 text-white'
                              : 'bg-slate-900 border-slate-800 text-slate-400'
                          }`}
                        >
                          <span
                            className="w-3 h-3 rounded-full"
                            style={{ backgroundColor: ec.hex }}
                          />
                          <span className="truncate">{ec.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="flex justify-between text-[11px] font-bold text-slate-400">
                        <span>Altura</span>
                        <span className="text-cyan-400 font-mono tabular-nums">
                          {driver.heightCm} cm
                        </span>
                      </div>
                      <input
                        type="range"
                        min={165}
                        max={192}
                        value={driver.heightCm}
                        onChange={(e) => updateField('heightCm', Number(e.target.value))}
                        className="w-full accent-cyan-400 mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-400">Tipo Físico</label>
                      <div className="grid grid-cols-3 gap-1 mt-1">
                        {(
                          [
                            { id: 'lean', label: 'Leve' },
                            { id: 'athletic', label: 'Atlético' },
                            { id: 'muscular', label: 'Forte' },
                          ] as { id: BodyType; label: string }[]
                        ).map((bt) => (
                          <button
                            key={bt.id}
                            type="button"
                            onClick={() => updateField('bodyType', bt.id)}
                            className={`py-1.5 rounded-lg border text-[10px] font-bold ${
                              driver.bodyType === bt.id
                                ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                                : 'bg-slate-900 text-slate-300 border-slate-800'
                            }`}
                          >
                            {bt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </>
              )}

              {activeTab === 'helmet' && (
                <>
                  <div>
                    <label className="text-[11px] font-bold text-slate-400">
                      Cor Base do Capacete
                    </label>
                    <div className="flex flex-wrap gap-2 mt-1.5">
                      {PALETTE_COLORS.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => updateHelmet({ baseColor: hex })}
                          className={`w-7 h-7 rounded-lg border-2 ${
                            driver.helmet.baseColor === hex
                              ? 'border-white scale-110'
                              : 'border-slate-700'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-bold text-slate-400">Faixa Primária</label>
                      <div className="flex flex-wrap gap-1.5 mt-1">
                        {PALETTE_COLORS.slice(0, 6).map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => updateHelmet({ accentColor1: hex })}
                            className={`w-6 h-6 rounded-md border-2 ${
                              driver.helmet.accentColor1 === hex
                                ? 'border-white'
                                : 'border-slate-700'
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-400">Faixa Secundária</label>
                      <div className="flex flex-wrap gap-1.5 mt-1">
                        {PALETTE_COLORS.slice(2, 8).map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => updateHelmet({ accentColor2: hex })}
                            className={`w-6 h-6 rounded-md border-2 ${
                              driver.helmet.accentColor2 === hex
                                ? 'border-white'
                                : 'border-slate-700'
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-400">Desenho / Pintura</label>
                    <div className="grid grid-cols-3 gap-1.5 mt-1.5">
                      {(
                        [
                          { id: 'bands', label: 'Faixas' },
                          { id: 'chevron', label: 'Setas V' },
                          { id: 'split', label: 'Bicolor' },
                          { id: 'star', label: 'Estrela' },
                          { id: 'flames', label: 'Chamas' },
                        ] as { id: HelmetPattern; label: string }[]
                      ).map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => updateHelmet({ pattern: p.id })}
                          className={`py-2 px-2 rounded-xl border text-[11px] font-bold ${
                            driver.helmet.pattern === p.id
                              ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                              : 'bg-slate-900 text-slate-300 border-slate-800'
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-400">Viseira</label>
                    <div className="grid grid-cols-5 gap-1.5 mt-1.5">
                      {(
                        [
                          { id: 'smoke', label: 'Fumê' },
                          { id: 'gold', label: 'Ouro' },
                          { id: 'blue', label: 'Azul' },
                          { id: 'emerald', label: 'Verde' },
                          { id: 'clear', label: 'Clara' },
                        ] as { id: VisorTint; label: string }[]
                      ).map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => updateHelmet({ visorTint: v.id })}
                          className={`py-1.5 rounded-xl border text-[11px] font-bold ${
                            driver.helmet.visorTint === v.id
                              ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                              : 'bg-slate-900 text-slate-300 border-slate-800'
                          }`}
                        >
                          {v.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-[11px] font-bold text-slate-400">
                        Patrocinador Viseira
                      </label>
                      <SafeTextInput
                        type="text"
                        maxLength={16}
                        autoComplete="off"
                        value={driver.helmet.sponsorText}
                        onValueChange={(val) => updateHelmet({ sponsorText: val })}
                        placeholder="Ex: NITRO"
                        className="mt-1 w-full bg-slate-900 border border-slate-700 focus:border-cyan-400 rounded-xl px-3 py-1.5 text-xs font-bold text-white outline-none"
                      />
                    </div>
                    <div className="flex flex-col justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateHelmet({ showFlag: !driver.helmet.showFlag })}
                        className={`py-1.5 px-2.5 rounded-lg border text-[11px] font-bold ${
                          driver.helmet.showFlag
                            ? 'bg-emerald-950 border-emerald-400 text-emerald-300'
                            : 'bg-slate-900 border-slate-700 text-slate-400'
                        }`}
                      >
                        Bandeira: {driver.helmet.showFlag ? 'Sim' : 'Não'}
                      </button>
                      <button
                        type="button"
                        onClick={() => updateHelmet({ showNumber: !driver.helmet.showNumber })}
                        className={`py-1.5 px-2.5 rounded-lg border text-[11px] font-bold ${
                          driver.helmet.showNumber
                            ? 'bg-emerald-950 border-emerald-400 text-emerald-300'
                            : 'bg-slate-900 border-slate-700 text-slate-400'
                        }`}
                      >
                        Número #{driver.carNumber}: {driver.helmet.showNumber ? 'Sim' : 'Não'}
                      </button>
                    </div>
                  </div>
                </>
              )}

              {activeTab === 'suit' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-bold text-slate-400">
                        Cor Principal
                      </label>
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        {PALETTE_COLORS.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => updateSuit({ primaryColor: hex })}
                            className={`w-6 h-6 rounded-md border-2 ${
                              driver.suit.primaryColor === hex
                                ? 'border-white scale-110'
                                : 'border-slate-700'
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-400">
                        Cor Secundária
                      </label>
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        {PALETTE_COLORS.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => updateSuit({ secondaryColor: hex })}
                            className={`w-6 h-6 rounded-md border-2 ${
                              driver.suit.secondaryColor === hex
                                ? 'border-white scale-110'
                                : 'border-slate-700'
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-400">Estilo das Mangas</label>
                    <div className="grid grid-cols-3 gap-2 mt-1.5">
                      {(
                        [
                          { id: 'solid', label: 'Lisa' },
                          { id: 'striped', label: 'Listrada' },
                          { id: 'cuffed', label: 'Punho' },
                        ] as { id: SleeveStyle; label: string }[]
                      ).map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => updateSuit({ sleeveStyle: s.id })}
                          className={`py-2 rounded-xl border text-xs font-bold ${
                            driver.suit.sleeveStyle === s.id
                              ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                              : 'bg-slate-900 text-slate-300 border-slate-800'
                          }`}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-bold text-slate-400">Luvas</label>
                      <div className="flex flex-wrap gap-1.5 mt-1">
                        {['#f8fafc', '#0f172a', '#dc2626', '#facc15', '#16a34a'].map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => updateSuit({ gloveColor: hex })}
                            className={`w-6 h-6 rounded-md border-2 ${
                              driver.suit.gloveColor === hex
                                ? 'border-cyan-400'
                                : 'border-slate-700'
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-400">Botas</label>
                      <div className="flex flex-wrap gap-1.5 mt-1">
                        {['#0f172a', '#dc2626', '#f8fafc', '#1d4ed8', '#ca8a04'].map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => updateSuit({ bootColor: hex })}
                            className={`w-6 h-6 rounded-md border-2 ${
                              driver.suit.bootColor === hex
                                ? 'border-cyan-400'
                                : 'border-slate-700'
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-[11px] font-bold text-slate-400">
                        Patrocinador Peito
                      </label>
                      <SafeTextInput
                        type="text"
                        maxLength={18}
                        autoComplete="off"
                        value={driver.suit.sponsorText}
                        onValueChange={(val) => updateSuit({ sponsorText: val })}
                        placeholder="Ex: APEX F1"
                        className="mt-1 w-full bg-slate-900 border border-slate-700 focus:border-cyan-400 rounded-xl px-3 py-1.5 text-xs font-bold text-white outline-none"
                      />
                    </div>
                    <div className="flex flex-col justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateSuit({ showDriverName: !driver.suit.showDriverName })}
                        className={`py-1.5 px-2.5 rounded-lg border text-[11px] font-bold ${
                          driver.suit.showDriverName
                            ? 'bg-emerald-950 border-emerald-400 text-emerald-300'
                            : 'bg-slate-900 border-slate-700 text-slate-400'
                        }`}
                      >
                        Nome no Peito: {driver.suit.showDriverName ? 'Sim' : 'Não'}
                      </button>
                      <button
                        type="button"
                        onClick={() => updateSuit({ showFlag: !driver.suit.showFlag })}
                        className={`py-1.5 px-2.5 rounded-lg border text-[11px] font-bold ${
                          driver.suit.showFlag
                            ? 'bg-emerald-950 border-emerald-400 text-emerald-300'
                            : 'bg-slate-900 border-slate-700 text-slate-400'
                        }`}
                      >
                        Bandeira: {driver.suit.showFlag ? 'Sim' : 'Não'}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* Open Center + Bottom-Right Live Summary + Compact 360° & Zoom Camera Dock */}
        <div className="flex-1 flex flex-col justify-between items-end pointer-events-none min-h-0 gap-2">
          {/* Live 3D Pilot Identity Card */}
          <div className="pointer-events-auto flex items-center gap-2.5 sm:gap-3 bg-[#080c15]/88 backdrop-blur-md border border-white/12 rounded-2xl px-3 py-2 sm:px-3.5 sm:py-2.5 shadow-xl max-w-[260px] sm:max-w-[300px] tabular-nums">
            <div className="flex flex-col gap-1 shrink-0" title="Cores de Capacete e Macacão">
              <div className="flex items-center gap-1">
                <span
                  className="w-3.5 h-3.5 rounded-sm border border-white/25"
                  style={{ backgroundColor: driver.helmet.baseColor }}
                />
                <span
                  className="w-3.5 h-3.5 rounded-sm border border-white/25"
                  style={{ backgroundColor: driver.suit.primaryColor }}
                />
              </div>
              <div className="flex items-center gap-0.5">
                {driver.flagColors.map((fc, idx) => (
                  <span
                    key={idx}
                    className="w-2.5 h-1.5 rounded-xs"
                    style={{ backgroundColor: fc }}
                  />
                ))}
              </div>
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-mono uppercase tracking-wider text-cyan-300 truncate">
                {driver.nationality} · #{driver.carNumber || '21'}
              </div>
              <div dir="ltr" className="text-xs font-bold text-white truncate">
                {fullNameDisplay}
              </div>
              <div className="text-[10px] text-slate-400 truncate hidden sm:block">
                Capacete {driver.helmet.pattern} · {helmetOn ? 'Colocado' : 'Rosto visível'}
              </div>
            </div>
          </div>

          <div className="pointer-events-auto mt-auto bg-[#080c15]/92 border border-white/10 rounded-2xl p-2.5 mobile-land:p-2 shadow-2xl flex flex-col gap-2 mobile-land:gap-1.5 w-full sm:w-[280px] mobile-land:w-[228px]">
            {/* Collapsed panel quick reopen button */}
            {panelCollapsed && (
              <button
                type="button"
                onClick={onTogglePanelCollapsed}
                className="min-h-[40px] mobile-land:min-h-[32px] w-full py-1.5 px-3 bg-cyan-400 hover:bg-cyan-300 text-slate-950 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <ChevronUp className="w-3.5 h-3.5" /> Abrir Customização
              </button>
            )}

            {/* Rotation + AutoSpin + Helmet Quick Toggle */}
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onRotateYaw(-0.52)}
                  className="p-1.5 sm:p-2 mobile-land:p-1 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-xl text-white"
                  title="Girar Esquerda"
                >
                  <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>
                <button
                  type="button"
                  onClick={onResetCamera}
                  className="px-2 sm:px-2.5 py-1.5 sm:py-2 mobile-land:py-1 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-xl text-[11px] mobile-land:text-[10px] font-bold text-slate-200 whitespace-nowrap"
                >
                  Frente
                </button>
                <button
                  type="button"
                  onClick={() => onRotateYaw(0.52)}
                  className="p-1.5 sm:p-2 mobile-land:p-1 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-xl text-white"
                  title="Girar Direita"
                >
                  <RotateCw className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={onToggleAutoRotate}
                className={`px-2.5 py-1.5 sm:py-2 mobile-land:py-1 mobile-land:px-2 rounded-xl border text-[11px] mobile-land:text-[10px] font-bold flex items-center gap-1 whitespace-nowrap ${
                  autoRotate
                    ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                    : 'bg-slate-900 text-slate-300 border-slate-700'
                }`}
                title="Giro automático 360°"
              >
                {autoRotate ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>360°</span>
              </button>
            </div>

            {/* Focus Presets + Helmet Toggle */}
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  { id: 'full', label: 'Corpo' },
                  { id: 'torso', label: 'Macacão' },
                  { id: 'face', label: 'Rosto' },
                ] as { id: PilotViewPreset; label: string }[]
              ).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => onChangeZoom(v.id)}
                  className={`py-1 sm:py-1.5 mobile-land:py-0.5 rounded-lg border text-[11px] mobile-land:text-[10px] font-bold flex items-center justify-center gap-1 whitespace-nowrap ${
                    cameraZoom === v.id
                      ? 'bg-slate-800 border-cyan-400 text-cyan-300'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  <Eye className="w-3 h-3" />
                  <span>{v.label}</span>
                </button>
              ))}
            </div>

            {/* Smooth Zoom Controls */}
            <div className="flex items-center gap-2 px-1">
              <button
                type="button"
                onClick={() => onChangeZoomScale(Math.max(0.65, Number((zoomScale - 0.15).toFixed(2))))}
                className="p-0.5 sm:p-1 text-slate-300 hover:text-white"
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
                className="flex-1 accent-cyan-400 h-1.5"
                aria-label="Zoom do piloto"
              />
              <button
                type="button"
                onClick={() => onChangeZoomScale(Math.min(1.65, Number((zoomScale + 0.15).toFixed(2))))}
                className="p-0.5 sm:p-1 text-slate-300 hover:text-white"
                title="Aproximar zoom"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Pose Toggle: Standing vs Seated in F1 Monocoque */}
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => onChangePoseMode('standing')}
                className={`py-1.5 mobile-land:py-1 px-2 rounded-xl border text-[11px] mobile-land:text-[10px] font-bold flex items-center justify-center gap-1 whitespace-nowrap ${
                  poseMode === 'standing'
                    ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                    : 'bg-slate-900 text-slate-300 border-slate-700 hover:text-white'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>Em Pé</span>
              </button>
              <button
                type="button"
                onClick={() => onChangePoseMode('f1_seated')}
                className={`py-1.5 mobile-land:py-1 px-2 rounded-xl border text-[11px] mobile-land:text-[10px] font-bold flex items-center justify-center gap-1 whitespace-nowrap ${
                  poseMode === 'f1_seated'
                    ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                    : 'bg-slate-900 text-slate-300 border-slate-700 hover:text-white'
                }`}
              >
                <Flag className="w-3.5 h-3.5" />
                <span>No Carro F1</span>
              </button>
            </div>

            {/* Helmet Toggle */}
            <button
              type="button"
              onClick={() => onToggleHelmet(!helmetOn)}
              className={`w-full py-1.5 mobile-land:py-1 px-3 rounded-xl border text-xs mobile-land:text-[11px] font-black flex items-center justify-center gap-1.5 whitespace-nowrap ${
                helmetOn
                  ? 'bg-yellow-400 text-slate-950 border-yellow-300'
                  : 'bg-slate-900 text-slate-200 border-slate-700 hover:border-slate-500'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{helmetOn ? 'Tirar Capacete (Ver Rosto)' : 'Colocar Capacete'}</span>
            </button>

            <div className="hidden sm:block mobile-land:hidden text-[10px] text-slate-400 text-center">
              Arraste no 3D para girar · Scroll para zoom
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
