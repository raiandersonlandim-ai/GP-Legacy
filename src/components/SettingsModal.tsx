import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  PlayerSettings,
  GraphicsQuality,
  AIDifficulty,
  RacingLineMode,
  RealismLevel,
  ResolutionPreset,
  CustomGraphicsSettings,
  DynamicResolutionMode,
  GraphicsDetailTier,
  RenderResolutionMetrics,
  GridSizePreference,
  AdvertisingLevel,
  RainDropsSetting,
} from '../types/game';
import {
  getPresetCustomGraphics,
  normalizeGraphicsQuality,
} from '../game/graphicsProfile';
import { isMobileTouchDevice } from '../utils/mobileViewport';
import { soundManager } from '../audio/soundManager';
import { raceNarrator, NarratorTestResult } from '../audio/narrator';
import {
  Volume2,
  VolumeX,
  Monitor,
  Cpu,
  Sparkles,
  X,
  Check,
  Gauge,
  Mic,
  Radio,
  Route,
  Sliders,
  Wind,
  RotateCcw,
  Film,
  Music,
  Upload,
} from 'lucide-react';

interface SettingsModalProps {
  settings: PlayerSettings;
  renderMetrics?: RenderResolutionMetrics | null;
  recommendedGridSize?: 8 | 12 | 16 | 20;
  onUpdateSettings: (newSettings: Partial<PlayerSettings>) => void;
  onResetProgress?: () => void;
  onWatchOpening?: () => void;
  onClose: () => void;
}

function detectGpuSummary(): string {
  if (typeof document === 'undefined') return 'WebGL Padrão';
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return 'WebGL Indisponível';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const renderer = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
      if (typeof renderer === 'string' && renderer.trim()) {
        return renderer.replace(/ANGLE \(|\)|Direct3D.*|vs_.*|ps_.*/g, '').trim().slice(0, 48);
      }
    }
    return `WebGL Ativo · DPR ${Math.min(2, window.devicePixelRatio || 1).toFixed(1)}x`;
  } catch {
    return 'WebGL Hardware';
  }
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  renderMetrics,
  recommendedGridSize = 12,
  onUpdateSettings,
  onResetProgress,
  onWatchOpening,
  onClose,
}) => {
  const [confirmResetProgress, setConfirmResetProgress] = useState(false);
  const [resetDone, setResetDone] = useState(false);
  const menuMusicFileRef = useRef<HTMLInputElement | null>(null);
  const [menuMusicStatus, setMenuMusicStatus] = useState(() => soundManager.getMenuMusicStatus());
  const [voiceSummary, setVoiceSummary] = useState(() => raceNarrator.getResolvedVoiceSummary());
  const [testingVoice, setTestingVoice] = useState(false);
  const [voiceTestResult, setVoiceTestResult] = useState<NarratorTestResult | null>(null);

  useEffect(() => {
    const unsubMusic = soundManager.subscribeMenuMusicStatus(() => {
      setMenuMusicStatus(soundManager.getMenuMusicStatus());
    });
    const unsubVoices = raceNarrator.subscribeVoicesChanged(() => {
      setVoiceSummary(raceNarrator.getResolvedVoiceSummary());
    });
    return () => {
      unsubMusic();
      unsubVoices();
    };
  }, []);

  const handleTestNarrator = async () => {
    if (testingVoice) return;
    setTestingVoice(true);
    setVoiceTestResult(null);
    if (settings.muted || settings.narratorMuted) {
      onUpdateSettings({ muted: false, narratorMuted: false });
      raceNarrator.setSettings(false, Math.max(0.5, settings.narratorVolume), settings.radioVolume ?? 0.85);
    }
    try {
      const res = await raceNarrator.testVoice();
      setVoiceTestResult(res);
      setVoiceSummary(raceNarrator.getResolvedVoiceSummary());
    } finally {
      setTestingVoice(false);
    }
  };

  const handleMenuMusicFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    soundManager.userGesture();
    await soundManager.loadCustomMenuAudioFromFile(file);
  };

  const gpuFallback = useMemo(() => detectGpuSummary(), []);
  const gpuName = renderMetrics?.gpuRendererName || gpuFallback;
  const isMobileEnv = Boolean(renderMetrics?.isMobile || isMobileTouchDevice());
  const rawNormalizedQuality = normalizeGraphicsQuality(settings.graphicsQuality, 'auto');
  const normalizedQuality: GraphicsQuality =
    isMobileEnv && rawNormalizedQuality === 'ultra' ? 'high' : rawNormalizedQuality;
  const activePresetDefaults = useMemo(
    () => getPresetCustomGraphics(normalizedQuality),
    [normalizedQuality]
  );
  const customCfg: CustomGraphicsSettings = {
    ...activePresetDefaults,
    ...(settings.graphicsQuality === 'custom' && settings.customGraphics ? settings.customGraphics : {}),
  };

  const updateCustom = (patch: Partial<CustomGraphicsSettings>) => {
    onUpdateSettings({
      graphicsQuality: 'custom',
      customGraphics: { ...customCfg, ...patch },
    });
  };

  const applyQualityPreset = (q: GraphicsQuality) => {
    if (q === 'ultra' && isMobileEnv) return;
    if (q === 'custom') {
      onUpdateSettings({
        graphicsQuality: 'custom',
        customGraphics: customCfg,
      });
      return;
    }
    onUpdateSettings({
      graphicsQuality: q,
      customGraphics: getPresetCustomGraphics(q),
    });
  };

  const resPreset: ResolutionPreset = settings.resolutionPreset ?? 'auto';
  const dynMode: DynamicResolutionMode =
    settings.dynamicResolution === false
      ? 'off'
      : settings.dynamicResolutionMode ?? 'balanced';

  const tierLabels: Record<GraphicsDetailTier, string> = {
    very_low: 'M.Bx',
    low: 'Bx',
    medium: 'Md',
    high: 'Al',
    ultra: 'Ult',
    extreme: 'Ext',
  };

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center p-3 sm:p-5 mobile-land:p-2 bg-[#04070f]/94 pointer-events-auto select-none">
      <div className="gt-enter bg-[#0b101b] border border-white/15 rounded-2xl p-4 sm:p-7 mobile-land:p-4 max-w-2xl mobile-land:max-w-4xl w-full max-h-[92vh] mobile-land:max-h-[95dvh] overflow-y-auto shadow-2xl flex flex-col gap-5 mobile-land:gap-3">
        {/* Header */}
        <div className="flex justify-between items-start border-b border-white/10 pb-4 mobile-land:pb-2.5 gap-3">
          <div>
            <h2 className="font-display text-lg sm:text-2xl mobile-land:text-base font-black text-white tracking-wide flex items-center gap-2.5">
              <Monitor className="w-5 h-5 sm:w-6 sm:h-6 text-amber-400 shrink-0" />
              <span>Configurações Gerais</span>
            </h2>
            <p className="text-xs mobile-land:text-[11px] text-slate-400 mt-1 mobile-land:mt-0.5 font-mono tabular-nums">
              GPU: {gpuName}
              {renderMetrics?.activeProfileLabel ? ` · ${renderMetrics.activeProfileLabel}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar configurações"
            className="min-h-[44px] min-w-[44px] mobile-land:min-h-[36px] mobile-land:min-w-[36px] flex items-center justify-center bg-slate-900 hover:bg-slate-800 border border-white/10 rounded-xl text-slate-300 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Graphics Quality & Resolution */}
        <div className="flex flex-col gap-3.5 mobile-land:gap-2.5 bg-[#080c15] border border-white/10 rounded-xl p-4 mobile-land:p-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs sm:text-sm font-bold text-amber-300 flex items-center gap-2">
              <Sparkles className="w-4 h-4" /> Motor Gráfico 3D &amp; Desempenho
            </span>
            <span className="text-[11px] font-mono text-slate-400 tabular-nums">
              {renderMetrics
                ? `${renderMetrics.drawingWidth}×${renderMetrics.drawingHeight} px · ${renderMetrics.fps} FPS`
                : `Resolução: ${resPreset === 'auto' ? 'Automática' : resPreset.toUpperCase()}`}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(
              [
                ['auto', 'Automática'],
                ['very_low', 'Muito Baixo'],
                ['low', 'Baixo'],
                ['medium', 'Médio'],
                ['high', 'Alto'],
                ['ultra', 'Ultra (PC)'],
                ['custom', 'Manual'],
              ] as [GraphicsQuality, string][]
            ).map(([q, label]) => {
              const blockedOnMobile = q === 'ultra' && isMobileEnv;
              return (
                <button
                  key={q}
                  type="button"
                  disabled={blockedOnMobile}
                  title={
                    blockedOnMobile
                      ? 'Perfil Ultra disponível apenas no computador para manter o celular leve'
                      : undefined
                  }
                  onClick={() => applyQualityPreset(q)}
                  className={`min-h-[44px] py-2 px-1.5 text-[11px] sm:text-xs font-bold rounded-xl border transition-colors whitespace-nowrap ${
                    blockedOnMobile
                      ? 'bg-slate-950 text-slate-600 border-white/5 cursor-not-allowed opacity-60'
                      : normalizedQuality === q
                      ? q === 'ultra'
                        ? 'bg-gradient-to-r from-amber-400 to-emerald-400 text-slate-950 border-amber-200 font-extrabold'
                        : 'bg-amber-400 text-slate-950 border-amber-300 font-extrabold'
                      : 'bg-slate-900 text-slate-300 border-white/10 hover:border-white/25 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="text-[11px] text-slate-400 leading-relaxed bg-[#0b101b]/70 border border-white/5 rounded-lg px-3 py-2">
            {isMobileEnv && rawNormalizedQuality === 'ultra' && (
              <span className="block text-amber-300 font-semibold mb-1">
                Ultra é exclusivo para computador — no celular o jogo mantém o perfil Alto leve automaticamente.
              </span>
            )}
            {normalizedQuality === 'auto' &&
              `Automática${renderMetrics?.activeProfileLabel ? ` (${renderMetrics.activeProfileLabel})` : ''}: detecta celular, tablet, GPU integrada ou dedicada, memória e núcleos da CPU para equilibrar fluidez e qualidade visual.`}
            {normalizedQuality === 'very_low' &&
              'Muito Baixo: foco máximo em FPS para Android e PCs leves. Sem sombras dinâmicas, texturas enxutas e escala otimizada.'}
            {normalizedQuality === 'low' &&
              'Baixo: leve e estável sem sombras ou pós-processamento, mantendo leitura nítida da pista e dos carros.'}
            {normalizedQuality === 'medium' &&
              'Médio: equilíbrio ideal para PC e celular com sombras 1024px, normal maps, IBL calibrado e excelente fluidez.'}
            {normalizedQuality === 'high' &&
              'Alto: sombras 1024px seguindo o carro, texturas 1024px aniso 8x, IBL natural e alta densidade de pista sem SSAO.'}
            {normalizedQuality === 'ultra' &&
              'Ultra (PC): sombras suaves 2048px seguindo o carro, bloom em meia resolução, SSAO (GTAO) em meia resolução, antialiasing MSAA, tone mapping ACES calibrado e verniz no carro do jogador.'}
            {normalizedQuality === 'custom' &&
              'Manual: personalize individualmente sombras seguindo o carro, bloom, SSAO, antialiasing, tone mapping, verniz, carbono acetinado e sombra de contato.'}
          </div>

          {/* Quick Sombras & Reflexos Controls (always accessible) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-[#0b101b] border border-white/10 rounded-xl p-3">
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-slate-200">Sombras</span>
              <div className="grid grid-cols-5 gap-1">
                {(
                  [
                    ['off', 'Off'],
                    ['low', 'Bx'],
                    ['medium', 'Md'],
                    ['high', 'Al'],
                    ['ultra', 'Ult'],
                  ] as const
                ).map(([lvl, label]) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => updateCustom({ shadowQuality: lvl })}
                    className={`min-h-[34px] px-1.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                      customCfg.shadowQuality === lvl
                        ? 'bg-amber-400 text-slate-950 border-amber-300'
                        : 'bg-slate-900 text-slate-400 border-white/10 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-slate-200">Reflexos &amp; IBL</span>
              <div className="grid grid-cols-5 gap-1">
                {(
                  [
                    ['off', 'Off'],
                    ['low', 'Bx'],
                    ['medium', 'Md'],
                    ['high', 'Al'],
                    ['ultra', 'Ult'],
                  ] as const
                ).map(([lvl, label]) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => updateCustom({ reflections: lvl })}
                    className={`min-h-[34px] px-1.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                      customCfg.reflections === lvl
                        ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                        : 'bg-slate-900 text-slate-400 border-white/10 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-200">Partículas</span>
                <span className="text-[10px] font-mono text-slate-400">
                  {customCfg.particles === 'off'
                    ? 'Desligado (0%)'
                    : customCfg.particles === 'low'
                    ? 'Baixo (Simples)'
                    : customCfg.particles === 'medium'
                    ? 'Médio (30% sem névoa)'
                    : customCfg.particles === 'ultra' || customCfg.particles === 'extreme'
                    ? isMobileEnv
                      ? 'Alto Mobile (Simples)'
                      : 'Ultra (100% todos)'
                    : isMobileEnv
                    ? 'Alto Mobile (Simples)'
                    : 'Alto (60%)'}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    ['off', 'Desligado'],
                    ['low', 'Baixo'],
                    ['medium', 'Médio'],
                    ['high', 'Alto'],
                  ] as const
                ).map(([lvl, label]) => {
                  const isActive =
                    customCfg.particles === lvl ||
                    (lvl === 'high' &&
                      (customCfg.particles === 'ultra' || customCfg.particles === 'extreme'));
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => updateCustom({ particles: lvl })}
                      className={`min-h-[34px] px-2 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                        isActive
                          ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                          : 'bg-slate-900 text-slate-400 border-white/10 hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Custom Advanced Graphics Panel */}
          {normalizedQuality === 'custom' && (
            <div className="bg-[#0b101b] border border-white/10 rounded-xl p-3 flex flex-col gap-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
                <Sliders className="w-3.5 h-3.5 text-amber-400" />
                <span>Ajuste Fino de Renderização</span>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <span className="text-slate-300 font-medium">Texturas &amp; Normal Maps</span>
                <div className="grid grid-cols-5 gap-1">
                  {(['low', 'medium', 'high', 'ultra', 'extreme'] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => updateCustom({ textureQuality: lvl })}
                      className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border ${
                        (customCfg.textureQuality ?? 'high') === lvl
                          ? 'bg-amber-400 text-slate-950 border-amber-300'
                          : 'bg-slate-900 text-slate-400 border-white/10'
                      }`}
                    >
                      {tierLabels[lvl]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <span className="text-slate-300 font-medium">Cenário &amp; Vegetação</span>
                <div className="grid grid-cols-5 gap-1">
                  {(['very_low', 'low', 'medium', 'high', 'ultra'] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => updateCustom({ sceneryDetail: lvl })}
                      className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border ${
                        (customCfg.sceneryDetail ?? 'high') === lvl
                          ? 'bg-emerald-400 text-slate-950 border-emerald-300'
                          : 'bg-slate-900 text-slate-400 border-white/10'
                      }`}
                    >
                      {tierLabels[lvl]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <span className="text-slate-300 font-medium">Partículas (Fumaça, Chuva &amp; Faíscas)</span>
                <div className="grid grid-cols-5 gap-1">
                  {(
                    [
                      ['off', 'Off'],
                      ['low', 'Baixo'],
                      ['medium', 'Médio'],
                      ['high', 'Alto'],
                      ['ultra', 'Ultra'],
                    ] as const
                  ).map(([lvl, label]) => (
                    <button
                      key={lvl}
                      type="button"
                      disabled={lvl === 'ultra' && isMobileEnv}
                      onClick={() => updateCustom({ particles: lvl })}
                      className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border ${
                        lvl === 'ultra' && isMobileEnv
                          ? 'bg-slate-950 text-slate-600 border-white/5 cursor-not-allowed opacity-50'
                          : customCfg.particles === lvl ||
                            (lvl === 'ultra' && customCfg.particles === 'extreme')
                          ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                          : 'bg-slate-900 text-slate-400 border-white/10'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <span className="text-slate-300 font-medium">Distância de Visão &amp; LOD</span>
                <div className="grid grid-cols-5 gap-1">
                  {(['near', 'medium', 'far', 'ultra', 'extreme'] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => updateCustom({ drawDistance: lvl })}
                      className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border ${
                        customCfg.drawDistance === lvl
                          ? 'bg-emerald-400 text-slate-950 border-emerald-300'
                          : 'bg-slate-900 text-slate-400 border-white/10'
                      }`}
                    >
                      {lvl === 'near' ? 'Curta' : lvl === 'medium' ? 'Méd' : lvl === 'far' ? 'Longa' : lvl === 'ultra' ? 'Ult' : 'Ext'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="h-px bg-white/10 my-0.5" />
            </div>
          )}

          {/* Per-Effect Individual Toggles (Ultra / Custom / Quick Customize) */}
          <div className="bg-[#0b101b] border border-white/10 rounded-xl p-3 flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
                <Sliders className="w-3.5 h-3.5 text-cyan-400" />
                <span>Efeitos Visuais (Ligar / Desligar Individualmente)</span>
              </div>
              {isMobileEnv && (
                <span className="text-[10px] font-mono text-slate-400">
                  Celular mantém efeitos pesados desligados
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(
                [
                  {
                    key: 'followCarShadows' as const,
                    label: 'Sombras Suaves Seguindo Carro',
                    active: (customCfg.followCarShadows ?? true) && customCfg.shadowQuality !== 'off',
                    pcOnly: false,
                    disabled: customCfg.shadowQuality === 'off',
                    onToggle: () =>
                      updateCustom({ followCarShadows: !(customCfg.followCarShadows ?? true) }),
                  },
                  {
                    key: 'bloom' as const,
                    label: 'Bloom Suave (Só nas Luzes)',
                    active: !isMobileEnv && (customCfg.bloom ?? false),
                    pcOnly: true,
                    disabled: isMobileEnv,
                    onToggle: () => updateCustom({ bloom: !(customCfg.bloom ?? false) }),
                  },
                  {
                    key: 'ssao' as const,
                    label: 'SSAO (Oclusão de Ambiente)',
                    active: !isMobileEnv && (customCfg.ssao ?? false),
                    pcOnly: true,
                    disabled: isMobileEnv,
                    onToggle: () => updateCustom({ ssao: !(customCfg.ssao ?? false) }),
                  },
                  {
                    key: 'antialias' as const,
                    label: 'Antialiasing (MSAA / FXAA)',
                    active: customCfg.antialias,
                    pcOnly: false,
                    disabled: false,
                    onToggle: () => updateCustom({ antialias: !customCfg.antialias }),
                  },
                  {
                    key: 'toneMappingCalibrated' as const,
                    label: 'Tone Mapping Calibrado (ACES)',
                    active: customCfg.toneMappingCalibrated ?? true,
                    pcOnly: false,
                    disabled: false,
                    onToggle: () =>
                      updateCustom({
                        toneMappingCalibrated: !(customCfg.toneMappingCalibrated ?? true),
                      }),
                  },
                  {
                    key: 'carClearcoat' as const,
                    label: 'Verniz nos Carros (Clearcoat)',
                    active: !isMobileEnv && (customCfg.carClearcoat ?? true),
                    pcOnly: true,
                    disabled: isMobileEnv,
                    onToggle: () =>
                      updateCustom({ carClearcoat: !(customCfg.carClearcoat ?? true) }),
                  },
                  {
                    key: 'satinCarbon' as const,
                    label: 'Carbono Acetinado',
                    active: customCfg.satinCarbon ?? true,
                    pcOnly: false,
                    disabled: false,
                    onToggle: () =>
                      updateCustom({ satinCarbon: !(customCfg.satinCarbon ?? true) }),
                  },
                  {
                    key: 'contactShadow' as const,
                    label: 'Sombra de Contato Recortada',
                    active: customCfg.contactShadow ?? true,
                    pcOnly: false,
                    disabled: false,
                    onToggle: () =>
                      updateCustom({ contactShadow: !(customCfg.contactShadow ?? true) }),
                  },
                ] as const
              ).map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-2 text-xs bg-slate-950/70 border border-white/5 rounded-lg px-2.5 py-1.5"
                >
                  <div className="flex flex-col leading-tight">
                    <span className="text-slate-200 font-medium text-[11px]">{item.label}</span>
                    {item.pcOnly && isMobileEnv && (
                      <span className="text-[10px] text-slate-500">Exclusivo PC</span>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={item.disabled}
                    onClick={item.onToggle}
                    className={`min-h-[30px] px-2.5 py-1 rounded-md text-[11px] font-bold border transition-colors shrink-0 ${
                      item.disabled
                        ? 'bg-slate-900/50 text-slate-600 border-white/5 cursor-not-allowed'
                        : item.active
                        ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                        : 'bg-slate-900 text-slate-400 border-white/10 hover:text-white'
                    }`}
                  >
                    {item.disabled && item.pcOnly ? 'PC' : item.active ? 'Ligado' : 'Off'}
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Resolution Presets */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-slate-300">
              Resolução Interna de Renderização
            </span>
            <div className="grid grid-cols-5 gap-1.5">
              {(
                [
                  ['auto', 'Auto'],
                  ['720p', '720p'],
                  ['1080p', '1080p'],
                  ['1440p', '1440p'],
                  ['4k', '4K UHD'],
                ] as [ResolutionPreset, string][]
              ).map(([preset, label]) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onUpdateSettings({ resolutionPreset: preset })}
                  className={`min-h-[40px] py-1.5 px-1 text-[11px] font-mono font-bold rounded-lg border transition-colors whitespace-nowrap ${
                    resPreset === preset
                      ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                      : 'bg-slate-900 text-slate-400 border-white/10 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* 3-Mode Dynamic Resolution Control */}
          <div className="flex flex-col gap-1.5 pt-1">
            <div className="flex items-center justify-between text-xs text-slate-200">
              <span className="font-bold">Resolução Dinâmica (Alvo 60 FPS)</span>
              <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                Escala atual: {Math.round((renderMetrics?.dynamicScale ?? 1) * 100)}%
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ['off', 'Fixa (100%)'],
                  ['balanced', 'Balanceada'],
                  ['performance', '60 FPS Ultra'],
                ] as [DynamicResolutionMode, string][]
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      dynamicResolutionMode: mode,
                      dynamicResolution: mode !== 'off',
                    })
                  }
                  className={`min-h-[38px] px-2 py-1.5 rounded-lg text-[11px] font-bold border transition-colors ${
                    dynMode === mode
                      ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                      : 'bg-slate-900 text-slate-400 border-white/10 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <p className="text-[10.5px] text-slate-400 leading-snug">
              Se o FPS cair abaixo de 40 por 2s, reduz a escala em passos de 5% (mínimo 60%) e sobe devagar acima de 58 FPS.
            </p>
          </div>

          {/* FPS Limit (30 / 60) */}
          <div className="flex flex-col gap-1.5 pt-1">
            <div className="flex items-center justify-between text-xs text-slate-200">
              <span className="font-bold">Limite de FPS</span>
              <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                {(settings.fpsLimit === 30 ? 30 : 60)} FPS
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  [60, '60 FPS (Padrão)'],
                  [30, '30 FPS (Estável / Economia)'],
                ] as const
              ).map(([limit, label]) => {
                const activeLimit = (settings.fpsLimit === 30 ? 30 : 60) === limit;
                return (
                  <button
                    key={limit}
                    type="button"
                    onClick={() => onUpdateSettings({ fpsLimit: limit })}
                    className={`min-h-[38px] px-2 py-1.5 rounded-lg text-[11px] font-bold border transition-colors ${
                      activeLimit
                        ? 'bg-amber-400 text-slate-950 border-amber-300 font-extrabold'
                        : 'bg-slate-900 text-slate-400 border-white/10 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            <p className="text-[10.5px] text-slate-400 leading-snug">
              Trava a taxa máxima em 30 ou 60 FPS para evitar aquecimento e quedas bruscas em celulares ou notebooks.
            </p>
          </div>

          {/* Real-Time Resolution & Hardware Telemetry */}
          {renderMetrics && (
            <div className="bg-[#05080f] border border-white/10 rounded-xl p-3 flex flex-col gap-2 text-[11px] font-mono">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-slate-300 font-bold uppercase tracking-wider">
                  Saída Real do Renderizador
                </span>
                {renderMetrics.is4kRequested ? (
                  renderMetrics.is4kAchieved ? (
                    <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 font-bold">
                      4K UHD REAL ATIVO
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/40 font-bold">
                      LIMITADO PELO HARDWARE/JANELA
                    </span>
                  )
                ) : (
                  <span className="text-cyan-300 font-bold">
                    {renderMetrics.activeProfileLabel}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-slate-300 tabular-nums">
                <div className="bg-slate-900/70 rounded-lg px-2.5 py-1.5">
                  <div className="text-[10px] text-slate-400">Buffer Real</div>
                  <div className="font-bold text-white">
                    {renderMetrics.drawingWidth}×{renderMetrics.drawingHeight}
                  </div>
                </div>
                <div className="bg-slate-900/70 rounded-lg px-2.5 py-1.5">
                  <div className="text-[10px] text-slate-400">Janela CSS</div>
                  <div className="font-bold">
                    {renderMetrics.cssWidth}×{renderMetrics.cssHeight}
                  </div>
                </div>
                <div className="bg-slate-900/70 rounded-lg px-2.5 py-1.5">
                  <div className="text-[10px] text-slate-400">DPR Aplicado</div>
                  <div className="font-bold">
                    {renderMetrics.effectiveDpr}x (tela {renderMetrics.nativeDpr}x)
                  </div>
                </div>
                <div className="bg-slate-900/70 rounded-lg px-2.5 py-1.5">
                  <div className="text-[10px] text-slate-400">Limites WebGL</div>
                  <div className="font-bold">
                    {renderMetrics.maxRenderbufferSize}px · {renderMetrics.maxSamples}x
                  </div>
                </div>
              </div>

              {renderMetrics.limitReason && (
                <div className="text-[11px] font-sans text-amber-300/95 leading-snug">
                  {renderMetrics.limitReason}
                </div>
              )}
            </div>
          )}
        </div>

        {/* AI Difficulty & Realism */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="flex flex-col gap-2.5 bg-[#080c15] border border-white/10 rounded-xl p-4">
            <span className="text-xs sm:text-sm font-bold text-emerald-300 flex items-center gap-2">
              <Cpu className="w-4 h-4" /> Nível dos Rivais (IA)
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ['easy', 'Fácil (85%)'],
                  ['medium', 'Normal (93%)'],
                  ['hard', 'Difícil (100%)'],
                ] as [AIDifficulty, string][]
              ).map(([d, label]) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => onUpdateSettings({ difficulty: d })}
                  className={`min-h-[44px] py-2 px-1.5 text-[11px] sm:text-xs font-bold rounded-xl border transition-colors whitespace-nowrap ${
                    settings.difficulty === d
                      ? 'bg-emerald-400 text-slate-950 border-emerald-300 font-extrabold'
                      : 'bg-slate-900 text-slate-300 border-white/10 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2.5 bg-[#080c15] border border-white/10 rounded-xl p-4">
            <span className="text-xs sm:text-sm font-bold text-cyan-300 flex items-center gap-2">
              <Gauge className="w-4 h-4" /> Modelo de Física
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ['arcade', 'Arcade'],
                  ['balanced', 'Híbrido'],
                  ['simulator', 'Simulador'],
                ] as [RealismLevel, string][]
              ).map(([lvl, label]) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => onUpdateSettings({ realismLevel: lvl })}
                  className={`min-h-[44px] py-2 px-1.5 text-xs font-bold rounded-xl border transition-colors whitespace-nowrap ${
                    settings.realismLevel === lvl
                      ? 'bg-cyan-400 text-slate-950 border-cyan-300 font-extrabold'
                      : 'bg-slate-900 text-slate-300 border-white/10 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Grid Size Selection */}
        <div className="flex flex-col gap-2.5 bg-[#080c15] border border-white/10 rounded-xl p-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs sm:text-sm font-bold text-amber-300">
              Participantes na Corrida (Tamanho do Grid)
            </span>
            <span className="text-[11px] font-mono text-slate-400 tabular-nums">
              Recomendado p/ dispositivo: {recommendedGridSize} pilotos
            </span>
          </div>
          <div className="grid grid-cols-5 gap-2">
            {(
              [
                ['auto', `Auto (${recommendedGridSize})`],
                [8, '8 Pilotos'],
                [12, '12 Pilotos'],
                [16, '16 Pilotos'],
                [20, '20 Pilotos'],
              ] as [GridSizePreference, string][]
            ).map(([gVal, label]) => (
              <button
                key={String(gVal)}
                type="button"
                onClick={() => onUpdateSettings({ gridSize: gVal })}
                className={`min-h-[42px] py-2 px-1.5 text-[11px] sm:text-xs font-bold rounded-xl border transition-colors whitespace-nowrap tabular-nums ${
                  (settings.gridSize ?? 'auto') === gVal
                    ? 'bg-amber-400 text-slate-950 border-amber-300 font-extrabold'
                    : 'bg-slate-900 text-slate-300 border-white/10 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-slate-400 leading-snug">
            Auto ajusta o grid entre 8, 12, 16 ou 20 carros conforme o hardware. Grids maiores usam LOD e sombras otimizados para manter FPS estável.
          </p>
        </div>

        {/* Camera & High-Speed Visual Effects */}
        <div className="flex flex-col gap-2.5 bg-[#080c15] border border-white/10 rounded-xl p-4">
          <div className="flex justify-between items-center gap-3 text-xs text-slate-200">
            <div className="flex flex-col gap-0.5">
              <span className="text-xs sm:text-sm font-bold text-cyan-300 flex items-center gap-2">
                <Wind className="w-4 h-4" /> Motion Vignette &amp; Speed Lines
              </span>
              <span className="text-[11px] text-slate-400">
                Vinheta sutil e linhas de velocidade nas bordas da tela acima de alta rotação.
              </span>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({
                  cameraSpeedEffects: !(settings.cameraSpeedEffects ?? true),
                })
              }
              className={`min-h-[38px] px-3.5 py-1 rounded-lg text-xs font-bold border transition-colors shrink-0 ${
                (settings.cameraSpeedEffects ?? true)
                  ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                  : 'bg-slate-900 text-slate-400 border-white/10'
              }`}
            >
              {(settings.cameraSpeedEffects ?? true) ? 'Ligado' : 'Desligado'}
            </button>
          </div>

          <div className="h-px bg-white/10 my-0.5" />

          <div className="flex justify-between items-center gap-3 text-xs text-slate-200">
            <div className="flex flex-col gap-0.5">
              <span className="text-xs sm:text-sm font-bold text-amber-300">
                Filme de Época (Modo História)
              </span>
              <span className="text-[11px] text-slate-400">
                Tom quente de película, contraste suave, granulação leve e vinheta nas cenas dos anos 70–90.
              </span>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({
                  storyFilmFilter: !(settings.storyFilmFilter ?? true),
                })
              }
              className={`min-h-[38px] px-3.5 py-1 rounded-lg text-xs font-bold border transition-colors shrink-0 ${
                (settings.storyFilmFilter ?? true)
                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                  : 'bg-slate-900 text-slate-400 border-white/10'
              }`}
            >
              {(settings.storyFilmFilter ?? true) ? 'Ligado' : 'Desligado'}
            </button>
          </div>

          <div className="h-px bg-white/10 my-0.5" />

          <div className="flex flex-col gap-2 text-xs text-slate-200">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs sm:text-sm font-bold text-emerald-300">
                Publicidade na Pista (Placas &amp; Patrocínios)
              </span>
              <span className="text-[10.5px] font-mono text-slate-400">
                {(settings.advertisingLevel ?? 'high') === 'off'
                  ? 'Desligada (0%)'
                  : (settings.advertisingLevel ?? 'high') === 'low'
                  ? 'Baixa (leve)'
                  : isMobileEnv
                  ? 'Alta (Pit & Reta)'
                  : 'Alta (por perfil)'}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ['off', 'Desligada'],
                  ['low', 'Baixa'],
                  ['high', 'Alta'],
                ] as [AdvertisingLevel, string][]
              ).map(([lvl, label]) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => onUpdateSettings({ advertisingLevel: lvl })}
                  className={`min-h-[38px] px-2 py-1 rounded-lg text-xs font-bold border transition-colors ${
                    (settings.advertisingLevel ?? 'high') === lvl
                      ? 'bg-emerald-400 text-slate-950 border-emerald-300 font-extrabold'
                      : 'bg-slate-900 text-slate-300 border-white/10 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="h-px bg-white/10 my-0.5" />

          <div className="flex flex-col gap-2 text-xs text-slate-200">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-col gap-0.5">
                <span className="text-xs sm:text-sm font-bold text-sky-300">
                  Gotas na tela (Chuva na Lente / Viseira)
                </span>
                <span className="text-[11px] text-slate-400">
                  Gotas dinâmicas com vento na viseira do capacete e câmera em corridas com chuva.
                </span>
              </div>
              <span className="text-[10.5px] font-mono text-slate-400 shrink-0">
                {(settings.rainDropsOnScreen ?? 'high') === 'off'
                  ? 'Desligado'
                  : (settings.rainDropsOnScreen ?? 'high') === 'low'
                  ? 'Baixo'
                  : 'Alto'}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ['off', 'Desligado'],
                  ['low', 'Baixo'],
                  ['high', 'Alto'],
                ] as [RainDropsSetting, string][]
              ).map(([lvl, label]) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => onUpdateSettings({ rainDropsOnScreen: lvl })}
                  className={`min-h-[38px] px-2 py-1 rounded-lg text-xs font-bold border transition-colors ${
                    (settings.rainDropsOnScreen ?? 'high') === lvl
                      ? 'bg-sky-400 text-slate-950 border-sky-300 font-extrabold'
                      : 'bg-slate-900 text-slate-300 border-white/10 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Racing Line & Driving Assists */}
        <div className="flex flex-col gap-3 bg-[#080c15] border border-white/10 rounded-xl p-4">
          <span className="text-xs sm:text-sm font-bold text-amber-300 flex items-center gap-2">
            <Route className="w-4 h-4" /> Traçado Ideal &amp; Assistências de Pilotagem
          </span>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(
              [
                ['off', 'Desligada'],
                ['corners', 'Só Curvas'],
                ['visual', 'Completa (F1)'],
                ['braking_assist', 'Frenagem Auto'],
              ] as [RacingLineMode, string][]
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() =>
                  onUpdateSettings({
                    racingLineMode: mode,
                    brakingAssist: mode === 'braking_assist' ? true : settings.brakingAssist,
                  })
                }
                className={`min-h-[44px] py-2 px-1.5 text-xs font-bold rounded-xl border transition-colors ${
                  settings.racingLineMode === mode
                    ? 'bg-emerald-500 text-slate-950 border-emerald-300 font-extrabold'
                    : 'bg-slate-900 text-slate-300 border-white/10 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex justify-between items-center text-xs text-slate-200 pt-1">
            <span className="font-semibold">Frenagem Assistida Antes das Curvas (Iniciantes)</span>
            <button
              type="button"
              onClick={() => onUpdateSettings({ brakingAssist: !settings.brakingAssist })}
              className={`min-h-[38px] px-3.5 py-1 rounded-lg text-xs font-bold border transition-colors ${
                settings.brakingAssist
                  ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                  : 'bg-slate-900 text-slate-400 border-white/10'
              }`}
            >
              {settings.brakingAssist ? 'Ativa' : 'Desligada'}
            </button>
          </div>

          <div className="flex justify-between items-center text-xs text-slate-200">
            <span className="font-semibold">Auxílio de Direção (Iniciantes)</span>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({
                  steeringAssistEnabled: !(settings.steeringAssistEnabled ?? true),
                })
              }
              className={`min-h-[38px] px-3.5 py-1 rounded-lg text-xs font-bold border transition-colors ${
                settings.steeringAssistEnabled ?? true
                  ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                  : 'bg-slate-900 text-slate-400 border-white/10'
              }`}
            >
              {settings.steeringAssistEnabled ?? true ? 'Ativo' : 'Desligado'}
            </button>
          </div>

          <div className="flex justify-between items-center text-xs text-slate-200">
            <span className="font-semibold">Controle de Tração (TC) na Saída de Curva</span>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ tractionControl: !(settings.tractionControl ?? true) })
              }
              className={`min-h-[38px] px-3.5 py-1 rounded-lg text-xs font-bold border transition-colors ${
                settings.tractionControl ?? true
                  ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                  : 'bg-slate-900 text-slate-400 border-white/10'
              }`}
            >
              {settings.tractionControl ?? true ? 'Ativo' : 'Desligado'}
            </button>
          </div>

          <div
            className={`flex justify-between items-center text-xs gap-3 transition-opacity ${
              settings.steeringAssistEnabled ?? true
                ? 'text-slate-300'
                : 'text-slate-500 opacity-50'
            }`}
          >
            <span className="font-mono tabular-nums">
              Nível do Auxílio de Direção ({Math.round(settings.steeringAssist * 100)}%)
            </span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              disabled={!(settings.steeringAssistEnabled ?? true)}
              value={settings.steeringAssist}
              onChange={(e) => onUpdateSettings({ steeringAssist: parseFloat(e.target.value) })}
              className="w-36 sm:w-44 accent-emerald-400 cursor-pointer disabled:cursor-not-allowed"
            />
          </div>

          <div className="flex justify-between items-center text-xs text-slate-300 gap-3">
            <span className="font-mono tabular-nums">
              Sensibilidade da Direção ({Math.round(settings.steeringSensitivity * 100)}%)
            </span>
            <input
              type="range"
              min="0.6"
              max="1.4"
              step="0.05"
              value={settings.steeringSensitivity}
              onChange={(e) =>
                onUpdateSettings({ steeringSensitivity: parseFloat(e.target.value) })
              }
              className="w-36 sm:w-44 accent-amber-400 cursor-pointer"
            />
          </div>

          <div className="flex justify-between items-center text-xs text-slate-300 gap-3">
            <span className="font-mono tabular-nums">
              Resposta do Volante ({Math.round((settings.steeringResponse ?? 1.0) * 100)}%)
            </span>
            <input
              type="range"
              min="0.6"
              max="1.4"
              step="0.05"
              value={settings.steeringResponse ?? 1.0}
              onChange={(e) =>
                onUpdateSettings({ steeringResponse: parseFloat(e.target.value) })
              }
              className="w-36 sm:w-44 accent-emerald-400 cursor-pointer"
            />
          </div>

          <div className="flex justify-between items-center text-xs text-slate-300 gap-3">
            <span className="font-mono tabular-nums">
              Intensidade das Assistências ({Math.round(settings.assistIntensity * 100)}%)
            </span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={settings.assistIntensity}
              onChange={(e) => onUpdateSettings({ assistIntensity: parseFloat(e.target.value) })}
              className="w-36 sm:w-44 accent-cyan-400 cursor-pointer"
            />
          </div>
        </div>

        {/* Audio & Broadcast Narrator */}
        <div className="flex flex-col gap-3 bg-[#080c15] border border-white/10 rounded-xl p-4">
          <div className="flex justify-between items-center">
            <span className="text-xs sm:text-sm font-bold text-slate-200 flex items-center gap-2">
              {settings.muted ? (
                <VolumeX className="w-4 h-4 text-red-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-amber-400" />
              )}
              Áudio Geral
            </span>
            <button
              type="button"
              onClick={() => onUpdateSettings({ muted: !settings.muted })}
              className={`min-h-[38px] px-3.5 py-1 rounded-lg text-xs font-bold transition-colors border ${
                settings.muted
                  ? 'bg-red-950 text-red-200 border-red-500/60'
                  : 'bg-emerald-950 text-emerald-200 border-emerald-500/60'
              }`}
            >
              {settings.muted ? 'Mutado' : 'Ativo'}
            </button>
          </div>

          <div className="flex flex-col gap-2 text-xs text-slate-200">
            <div className="flex justify-between items-center gap-2">
              <div className="flex flex-col">
                <span className="flex items-center gap-1.5 font-semibold">
                  <Mic className="w-3.5 h-3.5 text-amber-400" /> Narração por Voz &amp; Rádio
                </span>
                <span className="text-[10px] text-slate-400">
                  {voiceSummary.label}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleTestNarrator()}
                  disabled={testingVoice}
                  className="min-h-[38px] px-3 py-1 rounded-lg text-xs font-bold border bg-slate-900 hover:bg-slate-800 text-cyan-300 border-white/15 disabled:opacity-60"
                >
                  {testingVoice ? 'Testando...' : 'Testar Voz'}
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ narratorMuted: !settings.narratorMuted })}
                  className={`min-h-[38px] px-3 py-1 rounded-lg text-xs font-bold border ${
                    settings.narratorMuted
                      ? 'bg-slate-900 text-slate-400 border-white/10'
                      : 'bg-amber-400 text-slate-950 border-amber-300'
                  }`}
                >
                  {settings.narratorMuted ? 'Desligada' : 'Ligada'}
                </button>
              </div>
            </div>

            {voiceTestResult && (
              <div
                className={`text-[10px] px-2.5 py-1.5 rounded-lg border ${
                  voiceTestResult.mode === 'captions_only'
                    ? 'bg-amber-950/50 border-amber-500/40 text-amber-200'
                    : 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
                }`}
              >
                {voiceTestResult.message}
              </div>
            )}
          </div>

          <div className="flex justify-between items-center text-xs text-slate-200">
            <span className="flex items-center gap-1.5 font-semibold">
              <Radio className="w-3.5 h-3.5 text-cyan-400" /> Engenheiro de Corrida (Telemetria no Rádio)
            </span>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ raceEngineerEnabled: !(settings.raceEngineerEnabled ?? true) })
              }
              className={`min-h-[38px] px-3 py-1 rounded-lg text-xs font-bold border ${
                (settings.raceEngineerEnabled ?? true)
                  ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                  : 'bg-slate-900 text-slate-400 border-white/10'
              }`}
            >
              {(settings.raceEngineerEnabled ?? true) ? 'Ligado' : 'Desligado'}
            </button>
          </div>

          {(
            [
              ['narratorVolume', 'Volume da Narração', settings.narratorVolume, 'accent-amber-400'],
              ['engineVolume', 'Volume do Motor & Escape', settings.engineVolume, 'accent-amber-400'],
              ['sfxVolume', 'Pneus & Impactos (SFX)', settings.sfxVolume, 'accent-amber-400'],
              ['crowdVolume', 'Público (Torcida)', settings.crowdVolume ?? 0.75, 'accent-emerald-400'],
              ['radioVolume', 'Rádio da Equipe', settings.radioVolume ?? 0.85, 'accent-cyan-400'],
              ['musicVolume', 'Trilha Sonora', settings.musicVolume, 'accent-amber-400'],
            ] as const
          ).map(([key, label, value, accent]) => (
            <div key={key} className="flex justify-between items-center text-xs text-slate-300 gap-3">
              <span>{label}</span>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={value}
                onChange={(e) => onUpdateSettings({ [key]: parseFloat(e.target.value) })}
                className={`w-36 sm:w-44 ${accent} cursor-pointer`}
              />
            </div>
          ))}

          <div className="h-px bg-white/10 my-0.5" />

          <div className="flex justify-between items-center text-xs text-slate-200 gap-2 flex-wrap">
            <div className="flex flex-col">
              <span className="flex items-center gap-1.5 font-semibold">
                <Music className="w-3.5 h-3.5 text-amber-400" /> Música do Menu
              </span>
              <span className="text-[10px] text-slate-400">
                {menuMusicStatus.sourceType === 'custom_upload'
                  ? `Arquivo carregado: ${menuMusicStatus.fileName}`
                  : menuMusicStatus.sourceType === 'public_audio'
                  ? `Arquivo local: ${menuMusicStatus.fileName}`
                  : 'Trilha sonora padrão embutida (ou selecione seu .mp3/.wav)'}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <input
                ref={menuMusicFileRef}
                type="file"
                accept="audio/*,.mp3,.wav,.ogg,.m4a,.webm,.aac,.flac"
                onChange={handleMenuMusicFilePick}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => menuMusicFileRef.current?.click()}
                className="min-h-[36px] px-3 py-1 rounded-lg text-xs font-bold border bg-slate-900 hover:bg-slate-800 text-amber-300 border-white/15 flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Escolher MP3</span>
              </button>
              {menuMusicStatus.sourceType === 'custom_upload' && (
                <button
                  type="button"
                  onClick={() => void soundManager.clearCustomMenuAudio()}
                  className="min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-bold border bg-slate-900 hover:bg-rose-950/70 text-slate-300 hover:text-rose-200 border-white/15"
                >
                  Restaurar
                </button>
              )}
            </div>
          </div>
        </div>

        {/* 3D Transparent Pedals & Steering Arrows Customization (Mobile only) */}
        {isMobileTouchDevice() && (
          <div className="flex flex-col gap-2.5 bg-[#080c15] border border-white/10 rounded-xl p-4">
            <div className="flex justify-between items-center gap-2">
              <span className="text-xs sm:text-sm font-bold text-slate-200">
                Controles na Tela (Setas &amp; Pedais 3D)
              </span>
              <button
                type="button"
                onClick={() => onUpdateSettings({ showPedalsAlways: !settings.showPedalsAlways })}
                className={`min-h-[38px] px-3 py-1 rounded-lg text-xs font-bold border transition-colors whitespace-nowrap ${
                  settings.showPedalsAlways
                    ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                    : 'bg-slate-900 text-slate-300 border-white/10'
                }`}
              >
                {settings.showPedalsAlways ? 'Sempre Visíveis' : 'Somente Toque'}
              </button>
            </div>

            <div className="flex justify-between items-center text-xs text-slate-200 gap-2">
              <span>Controles Touch Rápidos</span>
              <button
                type="button"
                onClick={() => onUpdateSettings({ touchControls: !settings.touchControls })}
                className={`min-h-[38px] px-3 py-1 rounded-lg text-xs font-bold border transition-colors ${
                  settings.touchControls
                    ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                    : 'bg-slate-900 text-slate-400 border-white/10'
                }`}
              >
                {settings.touchControls ? 'Ativados' : 'Automático'}
              </button>
            </div>

            <div className="flex justify-between items-center text-xs text-slate-300 gap-3">
              <span className="font-mono tabular-nums">
                Tamanho ({Math.round((settings.pedalSize ?? 1) * 100)}%)
              </span>
              <input
                type="range"
                min="0.75"
                max="1.35"
                step="0.05"
                value={settings.pedalSize ?? 1}
                onChange={(e) => onUpdateSettings({ pedalSize: parseFloat(e.target.value) })}
                className="w-36 sm:w-44 accent-emerald-400 cursor-pointer"
              />
            </div>

            <div className="flex justify-between items-center text-xs text-slate-300 gap-3">
              <span className="font-mono tabular-nums">
                Transparência ({Math.round((settings.pedalOpacity ?? 0.72) * 100)}%)
              </span>
              <input
                type="range"
                min="0.25"
                max="0.9"
                step="0.05"
                value={settings.pedalOpacity ?? 0.72}
                onChange={(e) => onUpdateSettings({ pedalOpacity: parseFloat(e.target.value) })}
                className="w-36 sm:w-44 accent-cyan-400 cursor-pointer"
              />
            </div>

            <div className="flex justify-between items-center text-xs text-slate-300 gap-3">
              <span className="font-mono tabular-nums">
                Altura da Base ({Math.round(settings.pedalBottomOffset ?? 22)}px)
              </span>
              <input
                type="range"
                min="12"
                max="84"
                step="4"
                value={settings.pedalBottomOffset ?? 22}
                onChange={(e) => onUpdateSettings({ pedalBottomOffset: parseInt(e.target.value, 10) })}
                className="w-36 sm:w-44 accent-amber-400 cursor-pointer"
              />
            </div>
          </div>
        )}

        {onResetProgress && (
          <div className="bg-[#0b101b] border border-rose-500/25 rounded-2xl p-4 flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <div className="text-xs font-bold text-slate-200">Progresso do Jogo</div>
                <div className="text-[11px] text-slate-400">
                  Zera o Modo História, carros desbloqueados e troféus salvos.
                </div>
              </div>
              {!confirmResetProgress ? (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmResetProgress(true);
                    setResetDone(false);
                  }}
                  className="min-h-[38px] px-3.5 py-2 bg-rose-950/70 hover:bg-rose-900/80 border border-rose-500/40 text-rose-200 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-colors shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Resetar progresso</span>
                </button>
              ) : (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmResetProgress(false)}
                    className="min-h-[36px] px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-white/10 text-slate-200 text-xs font-bold rounded-xl"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onResetProgress();
                      setConfirmResetProgress(false);
                      setResetDone(true);
                    }}
                    className="min-h-[36px] px-3.5 py-1.5 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-xl"
                  >
                    Confirmar Reset
                  </button>
                </div>
              )}
            </div>
            {resetDone && (
              <div className="text-[11px] font-semibold text-emerald-400">
                Progresso resetado com sucesso.
              </div>
            )}
          </div>
        )}

        {onWatchOpening && (
          <div className="bg-[#0b101b] border border-white/10 rounded-2xl p-4 flex items-center justify-between gap-3 flex-wrap">
            <div>
              <div className="text-xs font-bold text-slate-200">Cinemática de Abertura</div>
              <div className="text-[11px] text-slate-400">
                Reproduz novamente a abertura cinematográfica na chuva.
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onWatchOpening();
              }}
              className="min-h-[38px] px-3.5 py-2 bg-slate-800 hover:bg-slate-700 border border-white/15 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 transition-colors shrink-0"
            >
              <Film className="w-3.5 h-3.5 text-red-400" />
              <span>Ver abertura</span>
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="min-h-[48px] mobile-land:min-h-[38px] w-full py-3.5 mobile-land:py-2 bg-gradient-to-r from-amber-400 via-yellow-400 to-emerald-400 hover:brightness-110 text-slate-950 font-display font-black text-sm sm:text-base mobile-land:text-xs tracking-wide rounded-xl shadow-lg transition-transform active:scale-[0.99] flex items-center justify-center gap-2 shrink-0"
        >
          <Check className="w-5 h-5 mobile-land:w-4 mobile-land:h-4 stroke-[3]" /> Salvar e Voltar
        </button>
      </div>
    </div>
  );
};
