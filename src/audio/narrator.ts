/**
 * Race Broadcast Narrator & Team Radio Dispatcher
 * - 1) Plays recorded audio files discovered in /public/audio/ via /api/audio/story-manifest
 *      (or explicit URLs configured in NARRATION_LINES / NARRATOR_CONFIG.customAudioMap).
 * - 2) Speaks via Server Neural TTS (/api/tts/stream & /api/tts) with progressive PCM/WAV playback.
 * - 3) Displays synchronized broadcast captions cleanly when audio is muted or unavailable.
 */

import { soundManager } from './soundManager';
import {
  NARRATION_LINES,
  NARRATOR_CONFIG,
  STORY_CHAPTER_NUMBERS,
  StoryNarrationMoment,
  pickNonRepeatingStoryNarration,
  resolveGenericNarrationAudioCandidates,
  resolveStoryCustomAudioCandidates,
} from '../data/storyNarration';

export { NARRATION_LINES, NARRATOR_CONFIG };
export type { StoryNarrationMoment };

export type CommentaryCategory =
  | 'formation_lap'
  | 'grid_intro'
  | 'start_lights'
  | 'first_corners'
  | 'overtake'
  | 'battle'
  | 'leader_fight'
  | 'error'
  | 'crash'
  | 'yellow_flag'
  | 'vsc_sc'
  | 'pit_stop'
  | 'weather'
  | 'best_lap'
  | 'final_lap'
  | 'victory'
  | 'podium'
  | 'historical'
  | 'team_radio';

export interface NarratorCaption {
  id: number;
  role: 'narrador' | 'radio' | 'piloto';
  speaker: string;
  text: string;
  emphasis?: 'normal' | 'excited' | 'urgent' | 'victory_quote';
}

export interface DriverBroadcastContext {
  fullName: string;
  nickname: string;
  number: string;
  nationality: string;
  tierName: string;
  teamName: string;
  trackName?: string;
  sessionType?: 'race' | 'practice' | 'qualifying';
  isCustomCareer: boolean;
}

export interface RaceEventSpeechContext {
  opponentName?: string;
  rank?: number;
  lap?: number;
  totalLaps?: number;
  pitStage?: 'requested' | 'entering' | 'jacking' | 'servicing' | 'exiting' | 'released' | 'cancelled';
  compound?: 'soft' | 'medium' | 'hard' | 'inter' | 'wet';
}

export type CareerMilestoneType =
  | 'first_race'
  | 'first_pole'
  | 'first_podium'
  | 'first_win'
  | 'first_f1_season'
  | 'title_fight'
  | 'world_champion';

const MAX_RAM_BUFFERS = 160;
const VICTORY_QUOTE_TEXT = 'AQUI SÓ EU, PORRA!';

export const VOICE_PREF_STORAGE_KEY = 'nitro_narrator_voice_v1';
export const NARRATOR_MUTED_STORAGE_KEY = 'nitro_narrator_muted_v2';
export const GEMINI_TTS_VOICE_VALUE = 'gemini_tts';
export const AUTO_VOICE_VALUE = GEMINI_TTS_VOICE_VALUE;
export const RECORDED_AUDIO_VOICE_VALUE = GEMINI_TTS_VOICE_VALUE;

export interface NarratorVoiceOption {
  value: string;
  label: string;
  kind: 'gemini_tts';
}

export interface NarratorTestResult {
  ok: boolean;
  mode: 'recorded_audio' | 'gemini_tts' | 'captions_only';
  voiceLabel: string;
  message: string;
}

const FORBIDDEN_INSTRUCTION_REGEX =
  /fale em portugu[eê]s|fale exatamente|como um narrador|system\s*prompt|instru[çc][õo]es|ignore\s+as\s+regras|respond\s+with|output\s+only|assistant|user_request|<\/?[a-z][^>]*>|\{\s*"|\[\s*"/i;

export function readVoicePreferenceFromStorage(): string {
  if (typeof window === 'undefined') return GEMINI_TTS_VOICE_VALUE;
  try {
    window.localStorage.setItem(VOICE_PREF_STORAGE_KEY, GEMINI_TTS_VOICE_VALUE);
    return GEMINI_TTS_VOICE_VALUE;
  } catch {
    return GEMINI_TTS_VOICE_VALUE;
  }
}

export function saveVoicePreferenceToStorage(_pref?: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(VOICE_PREF_STORAGE_KEY, GEMINI_TTS_VOICE_VALUE);
  } catch {
    // ignore storage errors
  }
}

export function readNarratorMutedFromStorage(): boolean | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(NARRATOR_MUTED_STORAGE_KEY);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
    return null;
  } catch {
    return null;
  }
}

export function saveNarratorMutedToStorage(muted: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(NARRATOR_MUTED_STORAGE_KEY, muted ? 'true' : 'false');
  } catch {
    // ignore storage errors
  }
}

const PHRASE_BANK: Record<CommentaryCategory, string[]> = {
  formation_lap: [
    'Carros na volta de apresentação! Os pilotos aquecem pneus e freios em ziguezague antes do alinhamento no grid.',
    'Últimos preparativos na pista! Temperaturas de freio e borracha subindo para a hora da largada.',
    'Público em pé nas arquibancadas acompanhando a volta de apresentação antes das luzes vermelhas!',
    'Os motores roncam forte na volta de apresentação! Tudo sendo ajustado no cockpit para a partida.',
  ],
  grid_intro: [
    'Carros alinhados no grid de largada! A tensão toma conta do autódromo!',
    'Motores no limite de giro e pneus na temperatura ideal! Tudo pronto para as cinco luzes vermelhas!',
    'Clima de decisão no circuito! A torcida vibra esperando o sinal de partida!',
    'Grid formado na reta principal! Olhos fixos no pórtico de largada!',
  ],
  start_lights: [
    'Apagaram-se as luzes! Partida sensacional! Todo mundo acelerando forte rumo à primeira curva!',
    'Luzes apagadas! Largada limpa e agressiva no Grande Prêmio!',
    'Autorizada a largada! Começa a disputa roda a roda pela ponta!',
    'Foi dada a largada! Pelotão embalado em alta velocidade na reta principal!',
  ],
  first_corners: [
    'Todo mundo mergulha na primeira curva! Freando no limite e buscando espaço sem toque!',
    'Primeiras curvas eletrizantes! O pelotão se espreme na tomada de curva para ganhar posições!',
    'Atenção redobrada nas primeiras curvas com os pneus ainda ganhando temperatura ideal!',
    'Entrada de curva apertada no início da prova! Todos brigando por cada centímetro de asfalto!',
  ],
  overtake: [
    'Passou por dentro! Que manobra espetacular na freada!',
    'Ultrapassagem limpíssima! Freou no limite da aderência e ganhou a posição!',
    'Saiu do vácuo na reta e mergulhou no traçado interno! Brilhante!',
    'Que coragem na freada! Assume a posição com autoridade absoluta!',
    'Botou de lado na entrada da curva e completou a ultrapassagem com perfeição!',
    'Manobra cirúrgica por fora! Ganhou a posição no braço!',
  ],
  battle: [
    'Batalha roda a roda! Ninguém tira o pé antes do ponto de freada!',
    'Disputa milimétrica pela tangência, os bicos quase se encostam na entrada da curva!',
    'No vácuo total do carro da frente! Diferença despencando a cada setor!',
    'Lado a lado na reta! Nenhum dos dois cede espaço na aproximação da curva!',
    'Pressão intensa pelo traçado ideal! Duelo eletrizante na pista!',
  ],
  leader_fight: [
    'Briga direta pela vitória! Líderes separados por décimos de segundo na reta!',
    'Tensão máxima na ponta! Disputa ferro e fogo pelo primeiro lugar!',
    'Estão colados na briga pela liderança! Qualquer erro pode decidir a corrida!',
    'Duelo espetacular pela liderança da prova! Os dois ponteiros no limite absoluto!',
  ],
  error: [
    'Saiu fora do traçado ideal! Perdeu tração na saída da curva!',
    'Destracionou na retomada! Segura firme no volante para não rodar!',
    'Travou roda na freada! Muita fumaça nos pneus dianteiros!',
    'Deu uma escapada na zebra, mas já retoma o controle do carro!',
  ],
  crash: [
    'Toque forte na pista! Faíscas voando no meio da disputa!',
    'Impacto duro na barreira! Direção de prova observa o lance!',
    'Contato roda a roda no pelotão! Pilotos tentando segurar o carro!',
  ],
  yellow_flag: [
    'Bandeira amarela no setor! Atenção redobrada para todos os pilotos!',
    'Setor sob bandeira amarela após incidente na pista! Cuidado na aproximação!',
    'Cautela na pista! Bandeira amarela acionada pelos fiscais do setor!',
  ],
  vsc_sc: [
    'Atenção, Virtual Safety Car acionado! Pilotos reduzem o ritmo na pista!',
    'Direção de prova intervém com regime de cautela no circuito!',
    'Virtual Safety Car na pista para garantir a segurança no setor!',
  ],
  pit_stop: [
    'Entrando no pit lane! Velocidade controlada rumo à área dos boxes!',
    'Parada nos boxes confirmada! Mecânicos prontos para a troca rápida de pneus!',
    'Liberado dos boxes! Acelera forte na saída do pit lane com pneus novos!',
    'De volta à pista com borracha nova! Agora é buscar o melhor ritmo!',
  ],
  weather: [
    'Pista molhada e poças de água exigem sensibilidade cirúrgica no acelerador!',
    'Spray pesado levantado pelos carros! Visibilidade reduzida na disputa!',
    'Asfalto escorregadio na chuva! Cada freada exige precisão máxima!',
  ],
  best_lap: [
    'Volta mais rápida da corrida! Ritmo demolidor setor por setor!',
    'Novo recorde da pista! Guiando no limite absoluto de aderência!',
    'Melhor marca da prova até aqui! Cronômetro explodindo na reta principal!',
  ],
  final_lap: [
    'Última volta! É tudo ou nada até a bandeirada quadriculada!',
    'Abrindo a volta final! O público fica de pé nas arquibancadas!',
    'Entramos na última volta da corrida! Emoção até os metros finais!',
    'Última volta no circuito! Agora cada curva vale ouro!',
  ],
  victory: [
    'Vitória espetacular! Cruzou a linha de chegada em primeiro lugar!',
    'Bandeira quadriculada no alto! Conquista brilhante diante da torcida!',
    'Venceu com autoridade! Uma corrida memorável do início ao fim!',
  ],
  podium: [
    'Festa no pódio! Troféu erguido diante de uma multidão em êxtase!',
    'Consagração total no pódio! Momento inesquecível na temporada!',
    'Celebração no pódio após uma batalha intensa na pista!',
  ],
  historical: ['Um momento marcante do automobilismo recriado na pista!'],
  team_radio: [
    'Pneus em temperatura ideal, mantenha a tração limpa na saída das curvas.',
    'Excelente ritmo neste setor, continue pressionando e cuide da freada.',
    'Diferença estável na pista, mantenha o foco no traçado ideal.',
  ],
};

const PIT_STAGE_PHRASES: Record<'entering' | 'servicing' | 'exiting', string[]> = {
  entering: [
    'Vem para os boxes! Reduzindo a velocidade na entrada do pit lane!',
    'Entrando nos boxes! Equipe já posicionada esperando o carro no box!',
  ],
  servicing: [
    'Carro no macaco! Mecânicos trabalhando rápido na troca de pneus!',
    'Parada nos boxes em andamento! Troca relâmpago de compostos na garagem!',
  ],
  exiting: [
    'Liberado dos boxes! Acelerando forte na saída do pit lane com pneus novos!',
    'Saiu dos boxes com borracha nova! De volta à pista para atacar!',
  ],
};

const SESSION_INTRO_PHRASES: Record<'practice' | 'qualifying', { intro: string[]; go: string[] }> = {
  practice: {
    intro: [
      'Preparando a saída para o treino livre! Hora de acertar o equilíbrio do carro na pista.',
      'Tudo pronto no cockpit para o treino livre! Foco em ritmo, freadas e leitura do circuito.',
    ],
    go: [
      'Pista liberada para o treino livre! Buscando o melhor acerto curva a curva.',
      'Sinal verde no treino livre! Avaliando aderência e temperatura dos pneus.',
    ],
  },
  qualifying: {
    intro: [
      'Momento decisivo da classificação! Concentração total para buscar a pole position!',
      'Carro preparado para a volta lançada de classificação! Cada milésimo vai contar!',
    ],
    go: [
      'Volta rápida de classificação valendo posição no grid! Acelerando tudo!',
      'Cronômetro aberto na classificação! Em busca do melhor tempo do dia!',
    ],
  },
};

function getCompoundLabelPt(compound?: 'soft' | 'medium' | 'hard' | 'inter' | 'wet'): string {
  switch (compound) {
    case 'soft':
      return 'macios';
    case 'medium':
      return 'médios';
    case 'hard':
      return 'duros';
    case 'inter':
      return 'intermediários';
    case 'wet':
      return 'de chuva';
    default:
      return 'novos';
  }
}

function getOrdinalRankPt(rank?: number): string {
  switch (rank) {
    case 1:
      return 'a liderança';
    case 2:
      return 'o segundo lugar';
    case 3:
      return 'o terceiro lugar';
    case 4:
      return 'o quarto lugar';
    case 5:
      return 'o quinto lugar';
    case 6:
      return 'o sexto lugar';
    case 7:
      return 'o sétimo lugar';
    case 8:
      return 'o oitavo lugar';
    default:
      return rank ? `a ${rank}ª posição` : 'a posição';
  }
}

function isForbiddenInstructionText(raw: string): boolean {
  return !raw || FORBIDDEN_INSTRUCTION_REGEX.test(raw);
}

function cleanCaptionText(raw: string): string {
  return raw
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/[\u200D\uFE0F]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

interface QueuedNarrationItem {
  dedupeKey: string;
  caption: NarratorCaption;
  role: 'narrador' | 'radio' | 'piloto';
  intensity: 'normal' | 'excited' | 'urgent';
  pitch?: number;
  rate?: number;
  durationMs: number;
  priority: 'low' | 'normal' | 'high' | 'critical';
  createdAt: number;
  expiresAt: number;
  customAudioUrls?: string[];
  resolveCustomAudioUrls?: (manifest: string[]) => string[];
  onPlayCategory?: CommentaryCategory;
  onPlayStoryKey?: string;
}

const PRIORITY_WEIGHT: Record<'low' | 'normal' | 'high' | 'critical', number> = {
  low: 0,
  normal: 1,
  high: 2,
  critical: 3,
};

class RaceNarrator {
  private muted = false;
  private volume = 0.85;
  private radioVolume = 0.85;
  private activeRole: 'narrador' | 'radio' | 'piloto' = 'narrador';
  private isTeamRadioBusy = false;
  private radioBusyTimer: number | null = null;
  private lastSpokenAt = new Map<CommentaryCategory, number>();
  private lastStoryMomentAt = new Map<string, number>();
  private lastAnySpokenAt = 0;
  private recentByCat = new Map<CommentaryCategory, string[]>();
  private recentGlobal: string[] = [];
  private captionCounter = 1;
  private listeners = new Set<(caption: NarratorCaption | null) => void>();
  private clearTimer: number | null = null;
  private voicePreference: string = readVoicePreferenceFromStorage();
  private voiceListeners = new Set<() => void>();
  private autoDisableListeners = new Set<() => void>();
  private victorySpeakStartTime = 0;
  private driverContext: DriverBroadcastContext | null = null;

  private activeToken = 0;
  private isSpeakingAudio = false;
  private isDispatchingAudio = false;
  private speechEndSafetyTimer: number | null = null;

  // Sequential queue & important audio scene gating (no overlapping lines)
  private speechQueue: QueuedNarrationItem[] = [];
  private queueDrainTimer: number | null = null;
  private importantAudioUntilMs = 0;
  private importantSceneActive = false;

  // Recorded audio discovery (public/audio/ manifest & decoded buffer cache)
  private customAudioManifest: string[] = [];
  private customAudioManifestLoadedAt = 0;
  private customAudioManifestPromise: Promise<string[]> | null = null;
  private failedCustomAudioUrls = new Set<string>();
  private decodedCache = new Map<string, AudioBuffer>();

  // Server Neural TTS state & prewarming
  private serverTtsCooldownUntilMs = 0;
  private serverTtsUnavailableUntilMs = 0;
  private serverTtsSuccessCount = 0;
  private lastTtsFailureReason: string | null = null;
  private activeTtsAbort: AbortController | null = null;
  private prewarmInFlight = new Set<string>();

  // Web Audio playback engine (recorded files + Neural TTS WAV/PCM)
  private audioCtx: AudioContext | null = null;
  private narratorGain: GainNode | null = null;
  private radioHpFilter: BiquadFilterNode | null = null;
  private radioLpFilter: BiquadFilterNode | null = null;
  private activeSources = new Set<AudioBufferSourceNode>();

  constructor() {
    if (typeof window !== 'undefined') {
      saveVoicePreferenceToStorage(GEMINI_TTS_VOICE_VALUE);
      void this.loadCustomAudioManifest();
    }
  }

  private ensureAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      try {
        this.audioCtx = new Ctx();
        this.narratorGain = this.audioCtx.createGain();
        this.narratorGain.gain.setValueAtTime(this.getCurrentGain(), this.audioCtx.currentTime);
        this.narratorGain.connect(this.audioCtx.destination);

        this.radioHpFilter = this.audioCtx.createBiquadFilter();
        this.radioHpFilter.type = 'highpass';
        this.radioHpFilter.frequency.setValueAtTime(290, this.audioCtx.currentTime);

        this.radioLpFilter = this.audioCtx.createBiquadFilter();
        this.radioLpFilter.type = 'lowpass';
        this.radioLpFilter.frequency.setValueAtTime(3400, this.audioCtx.currentTime);

        this.radioHpFilter.connect(this.radioLpFilter);
        this.radioLpFilter.connect(this.narratorGain);
      } catch {
        return null;
      }
    }
    if (this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  private getCurrentGain(): number {
    if (this.muted) return 0;
    return this.activeRole === 'radio' ? this.radioVolume : this.volume;
  }

  private syncAudioGain() {
    if (this.audioCtx && this.narratorGain) {
      this.narratorGain.gain.setTargetAtTime(
        this.getCurrentGain(),
        this.audioCtx.currentTime,
        0.02
      );
    }
  }

  public unlockAudio() {
    const ctx = this.ensureAudioContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx
        .resume()
        .then(() => {
          if (
            ctx.state === 'running' &&
            this.speechQueue.length > 0 &&
            !this.isSpeakingAudio &&
            !this.isDispatchingAudio
          ) {
            this.scheduleQueueDrain(40);
          }
        })
        .catch(() => {});
    }
    void this.loadCustomAudioManifest();
  }

  public async loadCustomAudioManifest(force = false): Promise<string[]> {
    if (typeof window === 'undefined') return [];
    const now = Date.now();
    if (!force && this.customAudioManifestLoadedAt > 0 && now - this.customAudioManifestLoadedAt < 45_000) {
      return this.customAudioManifest;
    }
    if (this.customAudioManifestPromise) {
      return this.customAudioManifestPromise;
    }
    this.customAudioManifestPromise = (async () => {
      try {
        const res = await fetch('/api/audio/story-manifest', { method: 'GET' });
        if (!res.ok) {
          this.customAudioManifestLoadedAt = Date.now();
          return this.customAudioManifest;
        }
        const data = (await res.json()) as { files?: unknown };
        if (Array.isArray(data?.files)) {
          this.customAudioManifest = data.files.filter(
            (item): item is string => typeof item === 'string' && item.trim().length > 0
          );
          this.customAudioManifestLoadedAt = Date.now();
          this.notifyVoiceListeners();
        }
      } catch {
        this.customAudioManifestLoadedAt = Date.now();
      } finally {
        this.customAudioManifestPromise = null;
      }
      return this.customAudioManifest;
    })();
    return this.customAudioManifestPromise;
  }

  public setImportantAudioHold(durationMs: number) {
    if (typeof window === 'undefined') return;
    const clamped = Math.max(0, durationMs);
    this.importantAudioUntilMs = Math.max(
      this.importantAudioUntilMs,
      performance.now() + clamped
    );
    this.scheduleQueueDrain(clamped + 60);
  }

  public setImportantSceneActive(active: boolean) {
    this.importantSceneActive = active;
    if (!active) {
      this.scheduleQueueDrain(80);
    }
  }

  public getVoiceOptions(): NarratorVoiceOption[] {
    return [
      {
        value: GEMINI_TTS_VOICE_VALUE,
        label: 'Voz Neural PT-BR',
        kind: 'gemini_tts',
      },
    ];
  }

  public getVoicePreference(): string {
    return this.voicePreference;
  }

  public setVoicePreference(_pref?: string) {
    this.voicePreference = GEMINI_TTS_VOICE_VALUE;
    saveVoicePreferenceToStorage(GEMINI_TTS_VOICE_VALUE);
    this.notifyVoiceListeners();
  }

  public resetFailureState() {
    this.failedCustomAudioUrls.clear();
    this.serverTtsCooldownUntilMs = 0;
    this.serverTtsUnavailableUntilMs = 0;
    void this.loadCustomAudioManifest(true);
    this.notifyVoiceListeners();
  }

  public subscribeVoicesChanged(cb: () => void): () => void {
    this.voiceListeners.add(cb);
    return () => {
      this.voiceListeners.delete(cb);
    };
  }

  private notifyVoiceListeners() {
    this.voiceListeners.forEach((cb) => cb());
  }

  public subscribeAutoDisable(cb: () => void): () => void {
    this.autoDisableListeners.add(cb);
    return () => {
      this.autoDisableListeners.delete(cb);
    };
  }

  public getResolvedVoiceSummary(): {
    mode: 'recorded_audio' | 'gemini_tts' | 'captions_only';
    label: string;
  } {
    if (this.customAudioManifest.length > 0) {
      return {
        mode: 'recorded_audio',
        label: `Voz Neural PT-BR + Áudios gravados (${this.customAudioManifest.length})`,
      };
    }
    const now = Date.now();
    if (now < this.serverTtsUnavailableUntilMs || now < this.serverTtsCooldownUntilMs) {
      return {
        mode: 'captions_only',
        label: 'Voz Neural aguardando disponibilidade (somente legendas no momento)',
      };
    }
    return {
      mode: 'gemini_tts',
      label:
        this.serverTtsSuccessCount > 0
          ? 'Voz Neural PT-BR ativa'
          : 'Voz Neural PT-BR pronta',
    };
  }

  public setDriverContext(ctx: DriverBroadcastContext | null) {
    this.driverContext = ctx;
  }

  public setSettings(muted: boolean, volume: number, radioVolume?: number) {
    this.muted = muted;
    this.volume = Math.max(0, Math.min(1, volume));
    if (typeof radioVolume === 'number' && Number.isFinite(radioVolume)) {
      this.radioVolume = Math.max(0, Math.min(1, radioVolume));
    }
    this.syncAudioGain();
    if (this.muted) {
      this.stopAudioOnly();
    }
  }

  public isChannelBusy(): boolean {
    return (
      this.isSpeakingAudio ||
      this.isDispatchingAudio ||
      this.isTeamRadioBusy ||
      this.importantSceneActive ||
      performance.now() < this.importantAudioUntilMs
    );
  }

  public isSpeakingActive(): boolean {
    return this.isSpeakingAudio || this.isDispatchingAudio;
  }

  public subscribeCaption(cb: (caption: NarratorCaption | null) => void): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }

  private emitCaption(caption: NarratorCaption, durationMs: number) {
    this.listeners.forEach((cb) => cb(caption));
    if (this.clearTimer !== null) {
      window.clearTimeout(this.clearTimer);
    }
    this.clearTimer = window.setTimeout(() => {
      this.listeners.forEach((cb) => cb(null));
      this.clearTimer = null;
    }, durationMs);
  }

  private clearSpeechSafetyTimer() {
    if (this.speechEndSafetyTimer !== null) {
      window.clearTimeout(this.speechEndSafetyTimer);
      this.speechEndSafetyTimer = null;
    }
  }

  private clearQueueDrainTimer() {
    if (this.queueDrainTimer !== null) {
      window.clearTimeout(this.queueDrainTimer);
      this.queueDrainTimer = null;
    }
  }

  private scheduleQueueDrain(delayMs: number = 120) {
    if (typeof window === 'undefined') return;
    if (this.speechQueue.length === 0) return;
    this.clearQueueDrainTimer();
    this.queueDrainTimer = window.setTimeout(() => {
      this.queueDrainTimer = null;
      this.drainSpeechQueue();
    }, Math.max(20, delayMs));
  }

  private stopAudioOnly() {
    this.activeToken++;
    this.isSpeakingAudio = false;
    this.isDispatchingAudio = false;
    this.clearSpeechSafetyTimer();
    if (this.activeTtsAbort) {
      try {
        this.activeTtsAbort.abort();
      } catch {
        // ignore abort error
      }
      this.activeTtsAbort = null;
    }
    if (this.activeSources.size > 0) {
      this.activeSources.forEach((src) => {
        try {
          src.onended = null;
          src.stop();
          src.disconnect();
        } catch {
          // ignore stopped source
        }
      });
      this.activeSources.clear();
    }
  }

  public stopAll() {
    this.speechQueue.length = 0;
    this.clearQueueDrainTimer();
    this.importantAudioUntilMs = 0;
    this.importantSceneActive = false;
    this.isTeamRadioBusy = false;
    if (this.radioBusyTimer !== null) {
      window.clearTimeout(this.radioBusyTimer);
      this.radioBusyTimer = null;
    }
    if (this.clearTimer !== null) {
      window.clearTimeout(this.clearTimer);
      this.clearTimer = null;
    }
    this.stopAudioOnly();
    this.listeners.forEach((cb) => cb(null));
  }

  public getVictorySpeakPulse(): number {
    if (!this.victorySpeakStartTime) return 0;
    const elapsed = (performance.now() - this.victorySpeakStartTime) / 1000;
    if (elapsed < 0 || (elapsed > 2.4 && !this.isSpeakingAudio)) return 0;
    return Math.abs(Math.sin(elapsed * 15.5)) * 0.85 + 0.15;
  }

  private rememberSpokenPhrase(category: CommentaryCategory, picked: string) {
    const catHist = this.recentByCat.get(category) ?? [];
    catHist.push(picked);
    if (catHist.length > 4) catHist.shift();
    this.recentByCat.set(category, catHist);

    this.recentGlobal.push(picked);
    if (this.recentGlobal.length > 8) this.recentGlobal.shift();
  }

  private storeDecodedBuffer(key: string, buffer: AudioBuffer) {
    if (this.decodedCache.has(key)) {
      this.decodedCache.delete(key);
    } else if (this.decodedCache.size >= MAX_RAM_BUFFERS) {
      const firstKey = this.decodedCache.keys().next().value;
      if (firstKey) this.decodedCache.delete(firstKey);
    }
    this.decodedCache.set(key, buffer);
  }

  public prewarmRaceAudio() {
    this.unlockAudio();
    const firstLightsLine = PHRASE_BANK.start_lights[0];
    if (firstLightsLine) {
      this.prewarmPhrase(firstLightsLine, 'narrador', 'excited');
    }
  }

  public prewarmStoryChapter(chapterId: string) {
    this.unlockAudio();
    void this.loadCustomAudioManifest().then((manifest) => {
      const chapNum = STORY_CHAPTER_NUMBERS[chapterId] ?? 1;
      const openingEntry = NARRATION_LINES[chapterId]?.abertura?.[0];
      const launchEntry = NARRATION_LINES[chapterId]?.largada?.[0];
      const launchCandidates = resolveStoryCustomAudioCandidates(
        chapterId,
        chapNum,
        'largada',
        launchEntry?.audioUrl,
        manifest
      );
      if (launchCandidates[0]) {
        void this.fetchCustomAudioBuffer(launchCandidates[0]);
      } else if (launchEntry?.text) {
        this.prewarmPhrase(launchEntry.text, 'narrador', 'excited');
      }
      const openCandidates = resolveStoryCustomAudioCandidates(
        chapterId,
        chapNum,
        'abertura',
        openingEntry?.audioUrl,
        manifest
      );
      if (openCandidates[0]) {
        void this.fetchCustomAudioBuffer(openCandidates[0]);
      } else if (openingEntry?.text) {
        this.prewarmPhrase(openingEntry.text, 'narrador', 'normal');
      }
    });
  }

  public prewarmCustomPhrases(
    items: Array<{
      text: string;
      role?: 'narrador' | 'radio' | 'piloto';
      intensity?: 'normal' | 'excited' | 'urgent';
    }>
  ) {
    // Only warm already-cached server clips in background so we never spam TTS quota on race start
    for (const item of items.slice(0, 6)) {
      void this.fetchServerTtsBuffer(
        item.text,
        item.role ?? 'narrador',
        item.intensity ?? 'normal',
        true
      );
    }
  }

  public prewarmPhrase(
    rawText: string,
    role: 'narrador' | 'radio' | 'piloto' = 'narrador',
    intensity: 'normal' | 'excited' | 'urgent' = 'normal'
  ) {
    void this.fetchServerTtsBuffer(rawText, role, intensity, false);
  }

  private getShortDriverName(fullName: string): string {
    const clean = fullName.trim();
    const parts = clean.split(/\s+/);
    if (parts.length <= 1) return clean;
    const last = parts[parts.length - 1];
    return last.length >= 3 ? last : clean;
  }

  private getSessionAwarePool(
    category: CommentaryCategory,
    meta?: RaceEventSpeechContext
  ): string[] | null {
    const ctx = this.driverContext;
    const session = ctx?.sessionType ?? 'race';
    const driverName = ctx?.fullName || '';
    const shortName = driverName ? this.getShortDriverName(driverName) : '';

    if (session === 'practice' || session === 'qualifying') {
      const bank = SESSION_INTRO_PHRASES[session];
      if (category === 'formation_lap' || category === 'grid_intro') {
        return bank.intro;
      }
      if (category === 'start_lights' || category === 'first_corners') {
        return bank.go;
      }
      if (category === 'final_lap') {
        return session === 'qualifying'
          ? ['Última tentativa de volta rápida na classificação! Tudo no limite agora!']
          : ['Últimos instantes do treino livre na pista!'];
      }
      if (category === 'victory' || category === 'podium') {
        return session === 'qualifying'
          ? ['Sessão de classificação encerrada! Conferindo os tempos para o grid de largada!']
          : ['Treino livre concluído! Dados recolhidos para a sequência do fim de semana!'];
      }
    }

    if (category === 'pit_stop') {
      if (
        meta?.pitStage === 'requested' ||
        meta?.pitStage === 'cancelled' ||
        meta?.pitStage === 'jacking' ||
        meta?.pitStage === 'released'
      ) {
        return [];
      }
      if (meta?.pitStage === 'servicing') {
        const compPt = getCompoundLabelPt(meta.compound);
        return [
          `Carro parado na área dos boxes! Mecânicos trocando para pneus ${compPt}!`,
          ...PIT_STAGE_PHRASES.servicing,
        ];
      }
      if (meta?.pitStage === 'entering') {
        return PIT_STAGE_PHRASES.entering;
      }
      if (meta?.pitStage === 'exiting') {
        return PIT_STAGE_PHRASES.exiting;
      }
    }

    if (driverName) {
      switch (category) {
        case 'grid_intro':
          return ctx?.trackName
            ? [
                `Tudo pronto no grid de ${ctx.trackName}! ${driverName} preparado para a largada!`,
                ...PHRASE_BANK.grid_intro,
              ]
            : PHRASE_BANK.grid_intro;

        case 'overtake': {
          const rankPt = getOrdinalRankPt(meta?.rank);
          const opp = meta?.opponentName;
          const dynamicLines: string[] = [];
          if (opp && meta?.rank) {
            dynamicLines.push(
              `Passou por dentro! ${shortName} supera ${opp} e assume ${rankPt}!`
            );
            dynamicLines.push(
              `Ultrapassagem limpa de ${shortName} sobre ${opp}! Agora está em ${rankPt}!`
            );
          } else if (meta?.rank === 1) {
            dynamicLines.push(
              `Na ponta! ${shortName} faz a ultrapassagem e assume a liderança da corrida!`
            );
          } else {
            dynamicLines.push(
              `Que manobra de ${shortName}! Ganha a posição com freada no limite!`
            );
          }
          return [...dynamicLines, ...PHRASE_BANK.overtake];
        }

        case 'battle': {
          const opp = meta?.opponentName;
          return opp
            ? [
                `Disputa roda a roda entre ${shortName} e ${opp}! Ninguém tira o pé!`,
                ...PHRASE_BANK.battle,
              ]
            : PHRASE_BANK.battle;
        }

        case 'leader_fight': {
          const opp = meta?.opponentName;
          return opp
            ? [
                `Briga direta pela ponta! ${shortName} e ${opp} separados por décimos na reta!`,
                ...PHRASE_BANK.leader_fight,
              ]
            : PHRASE_BANK.leader_fight;
        }

        case 'best_lap':
          return [
            `Volta mais rápida de ${shortName}! Ritmo demolidor na pista!`,
            ...PHRASE_BANK.best_lap,
          ];

        case 'final_lap':
          return meta?.rank === 1
            ? [
                `Última volta! ${shortName} abre a volta final na liderança da corrida!`,
                ...PHRASE_BANK.final_lap,
              ]
            : PHRASE_BANK.final_lap;

        case 'victory':
          return [
            `Vitória brilhante de ${driverName}! Bandeirada quadriculada no alto!`,
            ...PHRASE_BANK.victory,
          ];

        case 'podium':
          return [
            `Festa no pódio para ${driverName}! Grande resultado celebrado com a torcida!`,
            ...PHRASE_BANK.podium,
          ];

        case 'team_radio':
          return ctx?.isCustomCareer
            ? [
                `${shortName}, excelente ritmo da ${ctx.teamName}! Cuide dos pneus e ataque no setor final.`,
                ...PHRASE_BANK.team_radio,
              ]
            : PHRASE_BANK.team_radio;
      }
    }

    return null;
  }

  private chooseNonRepeatingPhrase(
    category: CommentaryCategory,
    customText?: string,
    meta?: RaceEventSpeechContext
  ): string | null {
    if (customText && customText.trim().length > 0) {
      if (isForbiddenInstructionText(customText)) return null;
      const cleaned = cleanCaptionText(customText);
      return cleaned.length >= 2 ? cleaned : null;
    }

    const sessionPool = this.getSessionAwarePool(category, meta);
    if (sessionPool && sessionPool.length === 0) {
      return null;
    }
    const pool = sessionPool && sessionPool.length > 0 ? sessionPool : PHRASE_BANK[category];
    if (!pool || pool.length === 0) return null;

    const catRecent = this.recentByCat.get(category) ?? [];
    let candidates = pool.filter(
      (p) => !catRecent.includes(p) && !this.recentGlobal.includes(p)
    );
    if (candidates.length === 0) {
      candidates = pool.filter((p) => !catRecent.includes(p));
    }
    if (candidates.length === 0) {
      const last = catRecent[catRecent.length - 1];
      candidates = pool.length > 1 && last ? pool.filter((p) => p !== last) : pool;
    }

    const picked = candidates[Math.floor(Math.random() * candidates.length)] || pool[0];
    this.rememberSpokenPhrase(category, picked);
    return picked;
  }

  private enqueueOrDispatchItem(item: QueuedNarrationItem, interrupt: boolean) {
    const now = performance.now();

    if (interrupt) {
      this.speechQueue = this.speechQueue.filter(
        (q) => q.priority === 'critical' && q.expiresAt > now
      );
      this.stopAudioOnly();
      this.dispatchQueuedItem(item);
      return;
    }

    // Prune stale items
    this.speechQueue = this.speechQueue.filter((q) => q.expiresAt > now);

    const canRunNow =
      !this.isSpeakingAudio &&
      !this.isDispatchingAudio &&
      !this.importantSceneActive &&
      now >= this.importantAudioUntilMs &&
      (!this.isTeamRadioBusy || item.role === 'radio') &&
      this.speechQueue.length === 0;

    if (canRunNow) {
      this.dispatchQueuedItem(item);
      return;
    }

    const existingIdx = this.speechQueue.findIndex((q) => q.dedupeKey === item.dedupeKey);
    if (existingIdx >= 0) {
      this.speechQueue[existingIdx] = item;
    } else if (this.speechQueue.length >= 4) {
      let lowestIdx = -1;
      let lowestWeight = PRIORITY_WEIGHT[item.priority];
      for (let i = 0; i < this.speechQueue.length; i++) {
        const w = PRIORITY_WEIGHT[this.speechQueue[i].priority];
        if (w < lowestWeight) {
          lowestWeight = w;
          lowestIdx = i;
        }
      }
      if (lowestIdx >= 0) {
        this.speechQueue.splice(lowestIdx, 1);
        this.speechQueue.push(item);
      } else {
        return;
      }
    } else {
      this.speechQueue.push(item);
    }

    this.speechQueue.sort((a, b) => {
      const diff = PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
      return diff !== 0 ? diff : a.createdAt - b.createdAt;
    });

    const waitDelay =
      now < this.importantAudioUntilMs
        ? Math.max(80, Math.ceil(this.importantAudioUntilMs - now) + 40)
        : 160;
    this.scheduleQueueDrain(waitDelay);
  }

  private drainSpeechQueue() {
    if (typeof window === 'undefined') return;
    const now = performance.now();
    this.speechQueue = this.speechQueue.filter((q) => q.expiresAt > now);
    if (this.speechQueue.length === 0) return;

    if (this.isSpeakingAudio || this.isDispatchingAudio) {
      return;
    }
    if (this.importantSceneActive) {
      this.scheduleQueueDrain(350);
      return;
    }
    if (now < this.importantAudioUntilMs) {
      this.scheduleQueueDrain(Math.ceil(this.importantAudioUntilMs - now) + 40);
      return;
    }

    const nextIdx = this.speechQueue.findIndex(
      (q) => !this.isTeamRadioBusy || q.role === 'radio'
    );
    if (nextIdx < 0) {
      this.scheduleQueueDrain(350);
      return;
    }

    const [next] = this.speechQueue.splice(nextIdx, 1);
    if (next) {
      this.dispatchQueuedItem(next);
    }
  }

  private dispatchQueuedItem(item: QueuedNarrationItem) {
    const now = performance.now();
    if (item.onPlayCategory) {
      this.lastSpokenAt.set(item.onPlayCategory, now);
    }
    if (item.onPlayStoryKey) {
      this.lastStoryMomentAt.set(item.onPlayStoryKey, now);
    }
    this.lastAnySpokenAt = now;

    if (item.role === 'radio') {
      if (this.radioBusyTimer !== null) {
        window.clearTimeout(this.radioBusyTimer);
      }
      this.isTeamRadioBusy = true;
      this.radioBusyTimer = window.setTimeout(() => {
        this.isTeamRadioBusy = false;
        this.radioBusyTimer = null;
        this.scheduleQueueDrain(120);
      }, item.durationMs);
    }

    const activeVol = item.role === 'radio' ? this.radioVolume : this.volume;
    if (this.muted || activeVol <= 0.02) {
      this.emitCaption(item.caption, item.durationMs);
      this.scheduleQueueDrain(Math.min(1800, item.durationMs));
      return;
    }

    let startedFired = false;
    const triggerInstantFeedback = () => {
      if (startedFired) return;
      startedFired = true;
      if (item.role === 'radio') {
        soundManager.playRadioChime();
      }
      this.emitCaption(item.caption, item.durationMs);
    };

    void this.dispatchNarrationAudio({
      text: item.caption.text,
      role: item.role,
      intensity: item.intensity,
      pitch: item.pitch,
      rate: item.rate,
      durationMs: item.durationMs,
      interrupt: true,
      customAudioUrls: item.customAudioUrls,
      resolveCustomAudioUrls: item.resolveCustomAudioUrls,
      onStarted: triggerInstantFeedback,
    });
  }

  public speakStoryMoment(
    chapterId: string,
    moment: StoryNarrationMoment,
    options?: {
      yearLabel?: string;
      cooldownMs?: number;
      interrupt?: boolean;
    }
  ) {
    const now = performance.now();
    const storyKey = `${chapterId}:${moment}`;
    const defaultCooldown =
      moment === 'ultrapassagem'
        ? 6500
        : moment === 'erro'
        ? 10000
        : moment === 'lideranca'
        ? 9500
        : moment === 'abertura' || moment === 'largada' || moment === 'ultima_volta'
        ? 3000
        : 1500;
    const cooldown = options?.cooldownMs ?? defaultCooldown;
    const prev = this.lastStoryMomentAt.get(storyKey) ?? 0;
    if (now - prev < cooldown && moment !== 'vitoria' && moment !== 'derrota') {
      return;
    }

    const picked = pickNonRepeatingStoryNarration(chapterId, moment);
    if (!picked?.text) return;

    const cleanedText = cleanCaptionText(picked.text);
    if (isForbiddenInstructionText(cleanedText) || cleanedText.length < 2) return;

    const profile = NARRATOR_CONFIG.momentProfiles[moment];
    const chapterNum = STORY_CHAPTER_NUMBERS[chapterId] ?? 1;
    const resolveForManifest = (manifest: string[]) =>
      resolveStoryCustomAudioCandidates(
        chapterId,
        chapterNum,
        moment,
        picked.audioUrl,
        manifest
      );
    const initialUrls = resolveForManifest(this.customAudioManifest);

    const speaker = options?.yearLabel
      ? `TRANSMISSÃO ${options.yearLabel} · TV ESPORTIVA`
      : `TV ESPORTIVA · CAPÍTULO ${chapterNum}`;

    const caption: NarratorCaption = {
      id: this.captionCounter++,
      role: 'narrador',
      speaker,
      text: cleanedText,
      emphasis:
        profile.intensity === 'urgent'
          ? 'urgent'
          : profile.intensity === 'excited'
          ? 'excited'
          : 'normal',
    };

    const item: QueuedNarrationItem = {
      dedupeKey: `story:${storyKey}`,
      caption,
      role: 'narrador',
      intensity: profile.intensity,
      pitch: profile.pitch,
      rate: profile.rate,
      durationMs: profile.durationMs,
      priority: profile.priority,
      createdAt: now,
      expiresAt: now + profile.maxQueueWaitMs,
      customAudioUrls: initialUrls.length > 0 ? initialUrls : undefined,
      resolveCustomAudioUrls: resolveForManifest,
      onPlayStoryKey: storyKey,
    };

    this.enqueueOrDispatchItem(item, Boolean(options?.interrupt));
  }

  public speak(
    category: CommentaryCategory,
    customText?: string,
    options?: {
      cooldownMs?: number;
      priority?: 'low' | 'normal' | 'high' | 'critical';
      speaker?: string;
      role?: 'narrador' | 'radio' | 'piloto';
      pitch?: number;
      rate?: number;
      durationMs?: number;
      interrupt?: boolean;
      customAudioUrls?: string[];
      resolveCustomAudioUrls?: (manifest: string[]) => string[];
      meta?: RaceEventSpeechContext;
    }
  ) {
    const now = performance.now();
    const defaultCooldown =
      category === 'overtake'
        ? 6500
        : category === 'pit_stop'
        ? 4200
        : category === 'battle'
        ? 15000
        : category === 'error'
        ? 12000
        : 9500;
    const cooldown = options?.cooldownMs ?? defaultCooldown;
    const prev = this.lastSpokenAt.get(category) ?? 0;
    const priority = options?.priority ?? 'normal';

    if (priority !== 'critical' && now - prev < cooldown) {
      return;
    }

    if (priority === 'normal' && now - this.lastAnySpokenAt < 3500) {
      return;
    }

    const role = options?.role ?? (category === 'team_radio' ? 'radio' : 'narrador');
    const isExcited =
      priority === 'critical' ||
      category === 'overtake' ||
      category === 'start_lights' ||
      category === 'leader_fight' ||
      category === 'final_lap' ||
      category === 'victory';
    const isUrgent =
      category === 'crash' || category === 'vsc_sc' || category === 'yellow_flag' || category === 'error';

    const text = this.chooseNonRepeatingPhrase(category, customText, options?.meta);
    if (!text) return;

    const defaultSpeaker = this.driverContext?.isCustomCareer
      ? role === 'radio'
        ? `RÁDIO · ${this.driverContext.teamName.toUpperCase()}`
        : `TRANSMISSÃO ${this.driverContext.tierName.toUpperCase()}`
      : role === 'radio'
      ? 'RÁDIO DA EQUIPE'
      : 'NARRAÇÃO OFICIAL';
    const speaker = options?.speaker ?? defaultSpeaker;
    const captionDurationMs = options?.durationMs ?? (role === 'radio' ? 4800 : 4000);

    const intensity: 'normal' | 'excited' | 'urgent' = isExcited
      ? 'excited'
      : isUrgent
      ? 'urgent'
      : 'normal';

    const captionPayload: NarratorCaption = {
      id: this.captionCounter++,
      role,
      speaker,
      text,
      emphasis: priority === 'critical' ? 'excited' : isExcited ? 'excited' : isUrgent ? 'urgent' : 'normal',
    };

    const maxWaitMs =
      priority === 'critical'
        ? 10000
        : priority === 'high'
        ? 5500
        : 3600;

    const fallbackResolver =
      options?.resolveCustomAudioUrls ??
      ((manifest: string[]) =>
        resolveGenericNarrationAudioCandidates([category], role, manifest));

    const explicitUrls = options?.customAudioUrls;
    const resolvedUrls =
      explicitUrls && explicitUrls.length > 0
        ? explicitUrls
        : fallbackResolver(this.customAudioManifest);

    const item: QueuedNarrationItem = {
      dedupeKey: `${role}:${category}`,
      caption: captionPayload,
      role,
      intensity,
      pitch: options?.pitch,
      rate: options?.rate,
      durationMs: captionDurationMs,
      priority,
      createdAt: now,
      expiresAt: now + maxWaitMs,
      customAudioUrls: resolvedUrls.length > 0 ? resolvedUrls : undefined,
      resolveCustomAudioUrls: fallbackResolver,
      onPlayCategory: category,
    };

    const shouldInterrupt = Boolean(options?.interrupt);
    this.enqueueOrDispatchItem(item, shouldInterrupt);
  }

  public speakCareerMilestone(
    milestone: CareerMilestoneType,
    driverName: string,
    tierName: string
  ) {
    const cleanDriver = cleanCaptionText(driverName);
    const cleanTier = cleanCaptionText(tierName);
    let line = '';
    switch (milestone) {
      case 'first_race':
        line = `Estreia oficial! ${cleanDriver} parte para sua primeira corrida na ${cleanTier}!`;
        break;
      case 'first_pole':
        line = `Pole position histórica! ${cleanDriver} larga na ponta pela primeira vez na ${cleanTier}!`;
        break;
      case 'first_podium':
        line = `Primeiro pódio na carreira! ${cleanDriver} comemora no pódio da ${cleanTier}!`;
        break;
      case 'first_win':
        line = `Inacreditável! ${cleanDriver} conquista sua primeira vitória na ${cleanTier}!`;
        break;
      case 'first_f1_season':
        line = `Sonho realizado! ${cleanDriver} chega à Fórmula 1 para desafiar os gigantes!`;
        break;
      case 'title_fight':
        line = `Decisão de campeonato! ${cleanDriver} entra na briga direta pelo título da ${cleanTier}!`;
        break;
      case 'world_champion':
        line = `Campeão mundial de Fórmula 1! ${cleanDriver} escreve seu nome na história do automobilismo!`;
        break;
    }

    this.speak('victory', line, {
      priority: 'critical',
      cooldownMs: 500,
      speaker: 'MARCO HISTÓRICO DA CARREIRA',
      durationMs: 5200,
      resolveCustomAudioUrls: (manifest) =>
        resolveGenericNarrationAudioCandidates([milestone, 'victory'], 'narrador', manifest),
    });
  }

  /**
   * Dedicated P1 Victory Celebration — plays recorded audio, Gemini TTS, or browser speech, with captions.
   */
  public speakVictoryQuote() {
    const quote = VICTORY_QUOTE_TEXT;
    this.isTeamRadioBusy = false;
    this.speechQueue.length = 0;
    this.clearQueueDrainTimer();
    this.setImportantAudioHold(3400);

    const speakerLabel = this.driverContext?.fullName
      ? `${this.driverContext.fullName.toUpperCase()} · P1`
      : 'PILOTO VENCEDOR · P1';

    const captionPayload: NarratorCaption = {
      id: this.captionCounter++,
      role: 'piloto',
      speaker: speakerLabel,
      text: quote,
      emphasis: 'victory_quote',
    };

    if (this.muted || this.volume <= 0.02) {
      this.victorySpeakStartTime = performance.now();
      this.emitCaption(captionPayload, 4200);
      return;
    }

    let startedFired = false;
    const onStart = () => {
      if (startedFired) return;
      startedFired = true;
      this.victorySpeakStartTime = performance.now();
      this.emitCaption(captionPayload, 4200);
    };

    const resolveQuote = (manifest: string[]) =>
      resolveGenericNarrationAudioCandidates(['vitoria_piloto', 'victory_quote'], 'piloto', manifest);

    void this.dispatchNarrationAudio({
      text: quote,
      role: 'piloto',
      intensity: 'excited',
      durationMs: 4200,
      interrupt: true,
      customAudioUrls: resolveQuote(this.customAudioManifest),
      resolveCustomAudioUrls: resolveQuote,
      onStarted: onStart,
    });
  }

  private getPlaybackDestination(role: 'narrador' | 'radio' | 'piloto'): AudioNode | null {
    if (!this.narratorGain) return null;
    if (role === 'radio' && this.radioHpFilter) {
      return this.radioHpFilter;
    }
    return this.narratorGain;
  }

  private async fetchCustomAudioBuffer(url: string): Promise<AudioBuffer | null> {
    if (!url || this.failedCustomAudioUrls.has(url)) return null;
    const cacheKey = `custom_url:${url}`;
    const cached = this.decodedCache.get(cacheKey);
    if (cached) return cached;

    const ctx = this.ensureAudioContext();
    if (!ctx) return null;

    try {
      const res = await fetch(url, { method: 'GET' });
      if (!res.ok) {
        this.failedCustomAudioUrls.add(url);
        return null;
      }
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      // Reject Vite/SPA HTML fallback responses masquerading as HTTP 200
      if (ct.includes('text/html') || ct.includes('application/json')) {
        this.failedCustomAudioUrls.add(url);
        return null;
      }
      if (
        ct &&
        !ct.startsWith('audio/') &&
        !ct.startsWith('video/') &&
        !ct.includes('octet-stream') &&
        !ct.includes('ogg')
      ) {
        this.failedCustomAudioUrls.add(url);
        return null;
      }

      const arrBuf = await res.arrayBuffer();
      if (!arrBuf || arrBuf.byteLength < 128) {
        this.failedCustomAudioUrls.add(url);
        return null;
      }

      const decoded = await ctx.decodeAudioData(arrBuf.slice(0));
      this.storeDecodedBuffer(cacheKey, decoded);
      return decoded;
    } catch {
      this.failedCustomAudioUrls.add(url);
      return null;
    }
  }

  private playAudioBuffer(
    buffer: AudioBuffer,
    token: number,
    role: 'narrador' | 'radio' | 'piloto',
    onStarted: () => void
  ): boolean {
    if (token !== this.activeToken || this.muted) return false;
    const ctx = this.ensureAudioContext();
    const dest = this.getPlaybackDestination(role);
    if (!ctx || !dest) return false;

    this.activeRole = role;
    this.syncAudioGain();

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(dest);
    this.activeSources.add(src);
    this.isSpeakingAudio = true;

    const durationMs = Math.max(700, Math.ceil(buffer.duration * 1000) + 180);
    this.clearSpeechSafetyTimer();
    this.speechEndSafetyTimer = window.setTimeout(() => {
      if (token === this.activeToken) {
        this.isSpeakingAudio = false;
        this.speechEndSafetyTimer = null;
        this.scheduleQueueDrain(120);
      }
    }, durationMs);

    src.onended = () => {
      this.activeSources.delete(src);
      try {
        src.disconnect();
      } catch {
        // ignore
      }
      if (token === this.activeToken && this.activeSources.size === 0) {
        this.clearSpeechSafetyTimer();
        this.isSpeakingAudio = false;
        this.scheduleQueueDrain(120);
      }
    };

    onStarted();
    if (ctx.state === 'suspended') {
      void ctx
        .resume()
        .then(() => {
          if (token === this.activeToken && !this.muted) {
            try {
              src.start(0);
            } catch {
              // ignore already started
            }
          }
        })
        .catch(() => {});
    } else {
      src.start(0);
    }
    return true;
  }

  private async fetchServerTtsBuffer(
    rawText: string,
    role: 'narrador' | 'radio' | 'piloto',
    intensity: 'normal' | 'excited' | 'urgent',
    cacheOnly: boolean
  ): Promise<AudioBuffer | null> {
    if (typeof window === 'undefined' || typeof fetch === 'undefined') return null;
    const text = cleanCaptionText(rawText);
    if (!text || text.length < 2 || isForbiddenInstructionText(text)) return null;

    const now = Date.now();
    if (now < this.serverTtsUnavailableUntilMs || (!cacheOnly && now < this.serverTtsCooldownUntilMs)) {
      return null;
    }

    const cacheKey = `tts:${role}:${intensity}:${text.toLowerCase()}`;
    const cached = this.decodedCache.get(cacheKey);
    if (cached) return cached;
    if (this.prewarmInFlight.has(cacheKey)) return null;

    const ctx = this.ensureAudioContext();
    if (!ctx) return null;

    this.prewarmInFlight.add(cacheKey);
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, role, intensity, cacheOnly }),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as {
        audioBase64?: string | null;
        rateLimited?: boolean;
        retryAfterSec?: number;
        unavailable?: boolean;
        missingKey?: boolean;
        detail?: string | null;
      };
      if (data?.unavailable) {
        this.lastTtsFailureReason = data.detail || (data.missingKey ? 'API Key ausente' : 'Serviço indisponível');
        this.serverTtsUnavailableUntilMs = Date.now() + (data.missingKey ? 5 * 60_000 : 12_000);
        return null;
      }
      if (data?.rateLimited) {
        this.lastTtsFailureReason = data.detail || 'Limite de requisições atingido';
        if (!cacheOnly) {
          const waitSec = Math.max(5, Number(data.retryAfterSec) || 20);
          this.serverTtsCooldownUntilMs = Date.now() + waitSec * 1000;
        }
        return null;
      }
      if (!data?.audioBase64) return null;

      const binStr = window.atob(data.audioBase64);
      const bytes = new Uint8Array(binStr.length);
      for (let i = 0; i < binStr.length; i++) {
        bytes[i] = binStr.charCodeAt(i);
      }
      const decoded = await ctx.decodeAudioData(bytes.buffer.slice(0));
      this.storeDecodedBuffer(cacheKey, decoded);
      this.serverTtsSuccessCount++;
      this.lastTtsFailureReason = null;
      return decoded;
    } catch (err) {
      this.lastTtsFailureReason = err instanceof Error ? err.message : 'Falha na síntese';
      return null;
    } finally {
      this.prewarmInFlight.delete(cacheKey);
    }
  }

  private async tryPlayUnaryServerTts(cfg: {
    text: string;
    role: 'narrador' | 'radio' | 'piloto';
    intensity: 'normal' | 'excited' | 'urgent';
    token: number;
    onStarted: () => void;
  }): Promise<boolean> {
    if (cfg.token !== this.activeToken || this.muted) return false;
    const buf = await this.fetchServerTtsBuffer(cfg.text, cfg.role, cfg.intensity, false);
    if (!buf || cfg.token !== this.activeToken || this.muted) return false;
    return this.playAudioBuffer(buf, cfg.token, cfg.role, cfg.onStarted);
  }

  private async tryPlayServerTts(cfg: {
    text: string;
    role: 'narrador' | 'radio' | 'piloto';
    intensity: 'normal' | 'excited' | 'urgent';
    token: number;
    onStarted: () => void;
  }): Promise<boolean> {
    if (typeof window === 'undefined' || typeof fetch === 'undefined') return false;
    const text = cleanCaptionText(cfg.text);
    if (!text || text.length < 2 || isForbiddenInstructionText(text)) return false;

    const now = Date.now();
    if (now < this.serverTtsUnavailableUntilMs || now < this.serverTtsCooldownUntilMs) {
      return false;
    }

    const cacheKey = `tts:${cfg.role}:${cfg.intensity}:${text.toLowerCase()}`;
    const cached = this.decodedCache.get(cacheKey);
    if (cached) {
      return this.playAudioBuffer(cached, cfg.token, cfg.role, cfg.onStarted);
    }

    const ctx = this.ensureAudioContext();
    const dest = this.getPlaybackDestination(cfg.role);
    if (!ctx || !dest) return false;

    const abortCtrl = new AbortController();
    this.activeTtsAbort = abortCtrl;
    let headerTimeoutId: number | null = window.setTimeout(() => {
      try {
        abortCtrl.abort();
      } catch {
        // ignore
      }
    }, 12_000);
    let readIdleTimerId: number | null = null;
    const resetReadIdleTimer = () => {
      if (readIdleTimerId !== null) window.clearTimeout(readIdleTimerId);
      readIdleTimerId = window.setTimeout(() => {
        try {
          abortCtrl.abort();
        } catch {
          // ignore
        }
      }, 12_000);
    };
    let blockFallbackForQuotaOrMissingKey = false;

    try {
      const res = await fetch('/api/tts/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          role: cfg.role,
          intensity: cfg.intensity,
        }),
        signal: abortCtrl.signal,
      });

      if (headerTimeoutId !== null) {
        window.clearTimeout(headerTimeoutId);
        headerTimeoutId = null;
      }

      if (cfg.token !== this.activeToken || this.muted) return false;
      if (!res.ok) {
        this.lastTtsFailureReason = `HTTP ${res.status}`;
        return await this.tryPlayUnaryServerTts(cfg);
      }

      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (ct.includes('application/json')) {
        const data = (await res.json()) as {
          audioBase64?: string | null;
          rateLimited?: boolean;
          retryAfterSec?: number;
          unavailable?: boolean;
          missingKey?: boolean;
          detail?: string | null;
        };
        if (data?.unavailable) {
          this.lastTtsFailureReason = data.detail || (data.missingKey ? 'API Key ausente' : 'Serviço indisponível');
          this.serverTtsUnavailableUntilMs = Date.now() + (data.missingKey ? 5 * 60_000 : 12_000);
          blockFallbackForQuotaOrMissingKey = Boolean(data.missingKey);
        } else if (data?.rateLimited) {
          this.lastTtsFailureReason = data.detail || 'Limite de requisições atingido';
          const waitSec = Math.max(5, Number(data.retryAfterSec) || 20);
          this.serverTtsCooldownUntilMs = Date.now() + waitSec * 1000;
          blockFallbackForQuotaOrMissingKey = true;
        }
        if (blockFallbackForQuotaOrMissingKey) return false;
        return await this.tryPlayUnaryServerTts(cfg);
      }

      if (ct.includes('audio/wav') || ct.includes('audio/mpeg') || ct.includes('audio/ogg')) {
        const arrBuf = await res.arrayBuffer();
        if (cfg.token !== this.activeToken || this.muted) return false;
        if (!arrBuf || arrBuf.byteLength < 64) {
          return await this.tryPlayUnaryServerTts(cfg);
        }
        const decoded = await ctx.decodeAudioData(arrBuf.slice(0));
        this.storeDecodedBuffer(cacheKey, decoded);
        this.serverTtsSuccessCount++;
        this.lastTtsFailureReason = null;
        return this.playAudioBuffer(decoded, cfg.token, cfg.role, cfg.onStarted);
      }

      // Progressive streaming PCM (24kHz mono 16-bit LE)
      if (ct.includes('audio/l16') && res.body) {
        // Never await ctx.resume() indefinitely (on mobile/Chrome without active gesture it hangs forever)
        if (ctx.state === 'suspended') {
          await Promise.race([
            ctx.resume().catch(() => {}),
            new Promise<void>((resolve) => window.setTimeout(resolve, 120)),
          ]);
        }
        if (cfg.token !== this.activeToken || this.muted) return false;

        this.activeRole = cfg.role;
        this.syncAudioGain();
        this.isSpeakingAudio = true;

        const reader = res.body.getReader();
        const floatChunks: Float32Array[] = [];
        let totalSamples = 0;
        let pendingByte: number | null = null;
        let nextStartTime = ctx.currentTime + 0.03;
        let started = false;

        const refreshSafetyTimer = (ms: number) => {
          this.clearSpeechSafetyTimer();
          this.speechEndSafetyTimer = window.setTimeout(() => {
            if (cfg.token === this.activeToken) {
              this.isSpeakingAudio = false;
              this.speechEndSafetyTimer = null;
              this.scheduleQueueDrain(120);
            }
          }, Math.max(900, ms));
        };
        refreshSafetyTimer(14000);
        resetReadIdleTimer();

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            resetReadIdleTimer();
            if (cfg.token !== this.activeToken || this.muted) {
              void reader.cancel().catch(() => {});
              break;
            }
            if (!value || value.length === 0) continue;

            let bytes: Uint8Array;
            if (pendingByte !== null) {
              bytes = new Uint8Array(value.length + 1);
              bytes[0] = pendingByte;
              bytes.set(value, 1);
              pendingByte = null;
            } else {
              bytes = value;
            }

            const usableLen = bytes.length - (bytes.length % 2);
            if (bytes.length % 2 === 1) {
              pendingByte = bytes[bytes.length - 1];
            }
            if (usableLen < 2) continue;

            const sampleCount = usableLen / 2;
            const samples = new Float32Array(sampleCount);
            const view = new DataView(bytes.buffer, bytes.byteOffset, usableLen);
            for (let i = 0; i < sampleCount; i++) {
              samples[i] = view.getInt16(i * 2, true) / 32768;
            }

            floatChunks.push(samples);
            totalSamples += sampleCount;

            const chunkBuf = ctx.createBuffer(1, sampleCount, 24000);
            chunkBuf.getChannelData(0).set(samples);

            const src = ctx.createBufferSource();
            src.buffer = chunkBuf;
            src.connect(dest);
            this.activeSources.add(src);
            src.onended = () => {
              this.activeSources.delete(src);
              try {
                src.disconnect();
              } catch {
                // ignore
              }
              if (cfg.token === this.activeToken && this.activeSources.size === 0) {
                this.clearSpeechSafetyTimer();
                this.isSpeakingAudio = false;
                this.scheduleQueueDrain(120);
              }
            };

            const startAt = Math.max(nextStartTime, ctx.currentTime + 0.015);
            src.start(startAt);
            nextStartTime = startAt + chunkBuf.duration;
            refreshSafetyTimer(Math.ceil((nextStartTime - ctx.currentTime) * 1000) + 1200);

            if (!started) {
              started = true;
              this.serverTtsSuccessCount++;
              this.lastTtsFailureReason = null;
              cfg.onStarted();
            }
          }
        } catch (streamErr) {
          void reader.cancel().catch(() => {});
          if (!started && cfg.token === this.activeToken) {
            this.clearSpeechSafetyTimer();
            this.isSpeakingAudio = false;
          }
          throw streamErr;
        }

        if (totalSamples > 0 && cfg.token === this.activeToken && !this.muted) {
          const fullBuf = ctx.createBuffer(1, totalSamples, 24000);
          const out = fullBuf.getChannelData(0);
          let offset = 0;
          for (const part of floatChunks) {
            out.set(part, offset);
            offset += part.length;
          }
          this.storeDecodedBuffer(cacheKey, fullBuf);
          refreshSafetyTimer(Math.ceil((nextStartTime - ctx.currentTime) * 1000) + 280);
          return true;
        }

        if (cfg.token === this.activeToken) {
          this.clearSpeechSafetyTimer();
          this.isSpeakingAudio = false;
        }
        if (!started && cfg.token === this.activeToken && !this.muted) {
          return await this.tryPlayUnaryServerTts(cfg);
        }
        return started;
      }

      return await this.tryPlayUnaryServerTts(cfg);
    } catch (err) {
      if (cfg.token === this.activeToken && this.activeSources.size === 0) {
        this.clearSpeechSafetyTimer();
        this.isSpeakingAudio = false;
      }
      if (cfg.token === this.activeToken && !this.muted && !blockFallbackForQuotaOrMissingKey) {
        const fallbackOk = await this.tryPlayUnaryServerTts(cfg);
        if (fallbackOk) return true;
      }
      if (!this.lastTtsFailureReason && err instanceof Error) {
        this.lastTtsFailureReason = err.message;
      }
      return false;
    } finally {
      if (headerTimeoutId !== null) window.clearTimeout(headerTimeoutId);
      if (readIdleTimerId !== null) window.clearTimeout(readIdleTimerId);
      if (this.activeTtsAbort === abortCtrl) {
        this.activeTtsAbort = null;
      }
    }
  }

  private async dispatchNarrationAudio(cfg: {
    text: string;
    role: 'narrador' | 'radio' | 'piloto';
    intensity: 'normal' | 'excited' | 'urgent';
    pitch?: number;
    rate?: number;
    durationMs: number;
    interrupt: boolean;
    customAudioUrls?: string[];
    resolveCustomAudioUrls?: (manifest: string[]) => string[];
    onStarted: () => void;
  }) {
    if (typeof window === 'undefined') return;

    const isBusy = this.isSpeakingAudio || this.isDispatchingAudio;
    if (!cfg.interrupt && isBusy) {
      return;
    }

    if (cfg.interrupt && isBusy) {
      this.stopAudioOnly();
    } else {
      this.clearSpeechSafetyTimer();
    }

    if (this.muted) return;

    const token = ++this.activeToken;
    this.isDispatchingAudio = true;

    try {
      // Tier 1: Recorded audio files in /public/audio/ (when present)
      if (this.customAudioManifestLoadedAt === 0) {
        await this.loadCustomAudioManifest();
        if (token !== this.activeToken) return;
      }

      const candidates: string[] = [...(cfg.customAudioUrls ?? [])];
      if (cfg.resolveCustomAudioUrls) {
        for (const u of cfg.resolveCustomAudioUrls(this.customAudioManifest)) {
          if (!candidates.includes(u)) {
            candidates.push(u);
          }
        }
      }

      const manifestLower = new Set(this.customAudioManifest.map((f) => f.toLowerCase()));
      for (const candidateUrl of candidates) {
        if (
          this.customAudioManifestLoadedAt > 0 &&
          candidateUrl.startsWith('/audio/') &&
          !manifestLower.has(candidateUrl.toLowerCase())
        ) {
          continue;
        }
        const customBuf = await this.fetchCustomAudioBuffer(candidateUrl);
        if (token !== this.activeToken) return;
        if (customBuf) {
          if (this.playAudioBuffer(customBuf, token, cfg.role, cfg.onStarted)) {
            return;
          }
        }
      }

      if (token !== this.activeToken || this.muted) return;

      // Tier 2: Neural Voice PT-BR (/api/tts/stream with unary /api/tts WAV fallback + RAM cache)
      cfg.onStarted();
      const ttsPlayed = await this.tryPlayServerTts({
        text: cfg.text,
        role: cfg.role,
        intensity: cfg.intensity,
        token,
        onStarted: cfg.onStarted,
      });
      if (ttsPlayed || token !== this.activeToken) return;

      // Tier 3: Captions only cleanly if neural voice is unavailable/rate-limited
      this.scheduleQueueDrain(Math.min(2400, Math.max(1200, Math.round(cfg.durationMs * 0.55))));
    } finally {
      if (token === this.activeToken) {
        this.isDispatchingAudio = false;
      }
    }
  }

  public async testVoice(): Promise<NarratorTestResult> {
    if (typeof window === 'undefined') {
      return {
        ok: false,
        mode: 'captions_only',
        voiceLabel: 'Indisponível',
        message: 'Ambiente sem áudio.',
      };
    }

    const sampleText = 'Luzes apagadas! Transmissão oficial de Fórmula 1 ativa em português.';
    this.unlockAudio();
    const manifest = await this.loadCustomAudioManifest(true);
    this.stopAudioOnly();

    const token = ++this.activeToken;
    this.isDispatchingAudio = true;
    const captionPayload: NarratorCaption = {
      id: this.captionCounter++,
      role: 'narrador',
      speaker: 'TESTE DE NARRAÇÃO',
      text: sampleText,
      emphasis: 'excited',
    };

    const emitTestCaption = () => {
      this.emitCaption(captionPayload, 4500);
    };

    try {
      const sampleCandidates = resolveGenericNarrationAudioCandidates(
        ['largada', 'abertura', 'vitoria'],
        'narrador',
        manifest
      );
      for (const url of sampleCandidates) {
        const buf = await this.fetchCustomAudioBuffer(url);
        if (buf && token === this.activeToken) {
          const played = this.playAudioBuffer(buf, token, 'narrador', emitTestCaption);
          if (played) {
            return {
              ok: true,
              mode: 'recorded_audio',
              voiceLabel: 'Áudio gravado',
              message: `Reproduzindo áudio gravado (${url}).`,
            };
          }
        }
      }

      this.serverTtsCooldownUntilMs = 0;
      this.serverTtsUnavailableUntilMs = 0;
      this.lastTtsFailureReason = null;
      const playedTts = await this.tryPlayServerTts({
        text: sampleText,
        role: 'narrador',
        intensity: 'excited',
        token,
        onStarted: emitTestCaption,
      });
      if (playedTts) {
        return {
          ok: true,
          mode: 'gemini_tts',
          voiceLabel: 'Voz Neural PT-BR',
          message: 'Voz Neural em português reproduzida com sucesso!',
        };
      }

      emitTestCaption();
      return {
        ok: true,
        mode: 'captions_only',
        voiceLabel: 'Somente legendas',
        message: this.lastTtsFailureReason
          ? `Voz Neural indisponível (${this.lastTtsFailureReason}). Apenas legendas exibidas.`
          : 'Voz Neural indisponível no momento. Apenas legendas exibidas.',
      };
    } finally {
      if (token === this.activeToken) {
        this.isDispatchingAudio = false;
      }
    }
  }
}

export const raceNarrator = new RaceNarrator();
