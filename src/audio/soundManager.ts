import { CharacterDef } from '../types/game';
import { ProceduralMusicEngine } from './musicEngine';

/**
 * Synthesizer audio engine using Web Audio API
 * 100% procedural F1 engine voices per era, gear pops, tire screech, crowd cheers, and studio-processed music.
 */

class SoundManager {
  private ctx: AudioContext | null = null;
  private musicEngine = new ProceduralMusicEngine();
  private masterCompressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private engineMasterGain: GainNode | null = null;
  private crowdGain: GainNode | null = null;
  private radioGain: GainNode | null = null;

  // F1 Multi-oscillator Engine audio nodes
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc1b: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineOsc3: OscillatorNode | null = null;
  private engineOscSub: OscillatorNode | null = null;
  private engineOsc2Gain: GainNode | null = null;
  private engineOsc3Gain: GainNode | null = null;
  private engineSubGain: GainNode | null = null;
  private engineIntakeNoise: AudioBufferSourceNode | null = null;
  private engineIntakeFilter: BiquadFilterNode | null = null;
  private engineIntakeGain: GainNode | null = null;
  private engineShaper: WaveShaperNode | null = null;
  private engineBodyShelf: BiquadFilterNode | null = null;
  private engineFormantFilter: BiquadFilterNode | null = null;
  private enginePresenceDip: BiquadFilterNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private idleLfoOsc: OscillatorNode | null = null;
  private idleLfoGain: GainNode | null = null;
  private turboOsc: OscillatorNode | null = null;
  private turboFilter: BiquadFilterNode | null = null;
  private turboGain: GainNode | null = null;
  private gearboxOsc: OscillatorNode | null = null;
  private gearboxFilter: BiquadFilterNode | null = null;
  private gearboxGain: GainNode | null = null;
  private engineWaves: Record<string, PeriodicWave> = {};
  private packVoices: Array<{
    osc1: OscillatorNode;
    osc2: OscillatorNode;
    filter: BiquadFilterNode;
    panner: StereoPannerNode;
    gain: GainNode;
  }> = [];
  private engineProfile: CharacterDef['carModelType'] = 'mp4';
  private engineTierHint: 'kart' | 'f4' | 'f3' | 'f2' | 'f1' = 'f1';
  private wasAccelerating = false;
  private lastEffectiveRpm = 0.1;
  private lastOverrunTime = 0;

  // Drift / Tire skid + Continuous Aero Wind & Road Surface nodes
  private driftNoiseNode: AudioBufferSourceNode | null = null;
  private driftGain: GainNode | null = null;
  private driftFilter: BiquadFilterNode | null = null;
  private windNoiseNode: AudioBufferSourceNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private surfaceNoiseNode: AudioBufferSourceNode | null = null;
  private surfaceFilter: BiquadFilterNode | null = null;
  private surfaceGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  // Music state (precision lookahead scheduler + custom menu audio file player)
  private isMusicPlaying = false;
  private musicInterval: number | null = null;
  private currentTrackTheme: string = 'interlagos';
  private pendingMusicTheme: string | null = null;
  private musicStep = 0;
  private nextMusicNoteTime = 0;
  private menuAudioEl: HTMLAudioElement | null = null;
  private menuAudioSourceNode: MediaElementAudioSourceNode | null = null;
  private menuAudioConnectedToWebAudio = false;
  private menuAudioUrl: string | null = null;
  private menuAudioBlobUrl: string | null = null;
  private menuAudioSourceType: 'custom_upload' | 'public_audio' | 'synth_tribute' = 'synth_tribute';
  private menuAudioFileName: string | undefined = undefined;
  private menuAudioDiscoveryPromise: Promise<void> | null = null;
  private menuMusicListeners = new Set<() => void>();
  private openingSyncTargetSec = 0;

  // Volume state
  private sfxVol = 0.7;
  private musicVol = 0.45;
  private engineVol = 0.8;
  private crowdVol = 0.75;
  private radioVol = 0.85;
  private isMuted = false;
  private lastGearShiftTime = 0;
  private lastCurbRumbleTime = 0;
  private lastSplashTime = 0;
  private lastBrakeSquealTime = 0;
  private lastAbsPulseTime = 0;

  private initContext() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      return;
    }

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.masterCompressor = this.ctx.createDynamicsCompressor();
      this.masterCompressor.threshold.setValueAtTime(-14, this.ctx.currentTime);
      this.masterCompressor.knee.setValueAtTime(16, this.ctx.currentTime);
      this.masterCompressor.ratio.setValueAtTime(3.5, this.ctx.currentTime);
      this.masterCompressor.attack.setValueAtTime(0.008, this.ctx.currentTime);
      this.masterCompressor.release.setValueAtTime(0.16, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : 1, this.ctx.currentTime);
      this.masterCompressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.setValueAtTime(this.sfxVol, this.ctx.currentTime);
      this.sfxGain.connect(this.masterCompressor);

      this.engineMasterGain = this.ctx.createGain();
      this.engineMasterGain.gain.setValueAtTime(this.engineVol, this.ctx.currentTime);
      this.engineMasterGain.connect(this.masterCompressor);

      this.crowdGain = this.ctx.createGain();
      this.crowdGain.gain.setValueAtTime(this.crowdVol, this.ctx.currentTime);
      this.crowdGain.connect(this.masterCompressor);

      this.radioGain = this.ctx.createGain();
      this.radioGain.gain.setValueAtTime(this.radioVol, this.ctx.currentTime);
      this.radioGain.connect(this.masterCompressor);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.setValueAtTime(this.musicVol, this.ctx.currentTime);
      this.musicGain.connect(this.masterCompressor);

      // Shared white noise buffer for tires & crowd cheers
      const bufferSize = this.ctx.sampleRate * 2;
      this.noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const output = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
      }

      this.setupEngineSynth();
      this.setupDriftSynth();
      this.musicEngine.attach(this.ctx, this.musicGain, this.noiseBuffer);
      this.ensureMenuAudioNodeRouting();
    } catch (e) {
      console.warn('Web Audio API not supported or blocked:', e);
    }
  }

  public userGesture() {
    this.initContext();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().then(() => {
        if (this.pendingMusicTheme) {
          if (!this.isMusicPlaying) {
            this.startMusic(this.pendingMusicTheme);
          } else if (this.isMenuTheme(this.pendingMusicTheme) && this.menuAudioUrl) {
            void this.tryPlayMenuAudioElement();
          }
        }
      });
    } else if (this.pendingMusicTheme) {
      if (!this.isMusicPlaying) {
        this.startMusic(this.pendingMusicTheme);
      } else if (this.isMenuTheme(this.pendingMusicTheme) && this.menuAudioUrl) {
        void this.tryPlayMenuAudioElement();
      }
    }
  }

  public setVolumes(
    masterMuted: boolean,
    sfx: number,
    music: number,
    engine: number = sfx,
    crowd: number = sfx,
    radio: number = sfx
  ) {
    this.isMuted = masterMuted;
    this.sfxVol = Math.max(0, Math.min(1, sfx));
    this.musicVol = Math.max(0, Math.min(1, music));
    this.engineVol = Math.max(0, Math.min(1, engine));
    this.crowdVol = Math.max(0, Math.min(1, crowd));
    this.radioVol = Math.max(0, Math.min(1, radio));

    if (this.menuAudioEl && !this.menuAudioConnectedToWebAudio) {
      this.menuAudioEl.volume = this.isMuted ? 0 : this.musicVol;
    }

    if (this.ctx && this.masterGain && this.sfxGain && this.musicGain) {
      const t = this.ctx.currentTime;
      this.masterGain.gain.setTargetAtTime(this.isMuted ? 0 : 1, t, 0.05);
      this.sfxGain.gain.setTargetAtTime(this.sfxVol, t, 0.05);
      this.musicGain.gain.setTargetAtTime(this.musicVol, t, 0.05);
      if (this.engineMasterGain) {
        this.engineMasterGain.gain.setTargetAtTime(this.engineVol, t, 0.05);
      }
      if (this.crowdGain) {
        this.crowdGain.gain.setTargetAtTime(this.crowdVol, t, 0.05);
      }
      if (this.radioGain) {
        this.radioGain.gain.setTargetAtTime(this.radioVol, t, 0.05);
      }
    }
  }

  private buildEnginePeriodicWave(
    family: 'v10_f1' | 'turbo_v6' | 'v8_gt' | 'kart_single' | 'pack_warm'
  ): PeriodicWave | null {
    if (!this.ctx) return null;
    if (this.engineWaves[family]) return this.engineWaves[family];

    // Band-limited harmonic profiles: rich firing-order warmth without upper-spectrum aliasing buzz
    const harmonicSpecs: Record<typeof family, number[]> = {
      v10_f1: [0, 1.0, 0.74, 0.48, 0.28, 0.16, 0.08, 0.035, 0.015],
      turbo_v6: [0, 1.0, 0.82, 0.44, 0.22, 0.11, 0.05, 0.02],
      v8_gt: [0, 1.0, 0.68, 0.56, 0.34, 0.16, 0.07, 0.025],
      kart_single: [0, 1.0, 0.52, 0.36, 0.18, 0.07, 0.025],
      pack_warm: [0, 1.0, 0.62, 0.32, 0.14, 0.05],
    };

    const amps = harmonicSpecs[family];
    const real = new Float32Array(amps.length);
    const imag = new Float32Array(amps.length);
    for (let i = 1; i < amps.length; i++) {
      imag[i] = amps[i];
      real[i] = i % 2 === 0 ? amps[i] * 0.18 : 0;
    }
    const wave = this.ctx.createPeriodicWave(real, imag, { disableNormalization: false });
    this.engineWaves[family] = wave;
    return wave;
  }

  public setEngineProfile(
    profile: CharacterDef['carModelType'],
    tierHint: 'kart' | 'f4' | 'f3' | 'f2' | 'f1' = 'f1'
  ) {
    this.engineProfile = profile;
    this.engineTierHint = tierHint;
    if (!this.engineOsc1 || !this.engineOsc2 || !this.engineOsc3 || !this.engineFilter) return;

    const t = this.ctx?.currentTime || 0;
    const applyWaveOrType = (osc: OscillatorNode | null, wave: PeriodicWave | null, fallback: OscillatorType) => {
      if (!osc) return;
      if (wave) osc.setPeriodicWave(wave);
      else osc.type = fallback;
    };

    const setVoiceShape = (
      family1: 'v10_f1' | 'turbo_v6' | 'v8_gt' | 'kart_single',
      family2: 'v10_f1' | 'turbo_v6' | 'v8_gt' | 'kart_single' | 'pack_warm',
      t3: OscillatorType,
      q: number,
      g2: number,
      g3: number,
      sub: number
    ) => {
      const w1 = this.buildEnginePeriodicWave(family1);
      const w2 = this.buildEnginePeriodicWave(family2);
      applyWaveOrType(this.engineOsc1, w1, 'triangle');
      applyWaveOrType(this.engineOsc1b, w1, 'triangle');
      applyWaveOrType(this.engineOsc2, w2, 'triangle');
      if (this.engineOsc3) this.engineOsc3.type = t3;
      this.engineFilter?.Q.setTargetAtTime(q, t, 0.04);
      this.engineOsc2Gain?.gain.setTargetAtTime(g2, t, 0.04);
      this.engineOsc3Gain?.gain.setTargetAtTime(g3, t, 0.04);
      this.engineSubGain?.gain.setTargetAtTime(sub, t, 0.04);
    };

    if (profile === 'kart' || tierHint === 'kart') {
      setVoiceShape('kart_single', 'pack_warm', 'sine', 0.95, 0.34, 0.16, 0.38);
    } else if (profile === 'gt3' || profile === 'gt4') {
      setVoiceShape('v8_gt', 'turbo_v6', 'triangle', 0.92, 0.44, 0.20, 0.68);
    } else if (profile === 'touring') {
      setVoiceShape('v8_gt', 'pack_warm', 'triangle', 0.95, 0.40, 0.18, 0.58);
    } else if (profile === 'prototype' || profile === 'endurance') {
      setVoiceShape('v10_f1', 'v8_gt', 'sine', 1.0, 0.48, 0.22, 0.56);
    } else if (profile === 'supercar') {
      setVoiceShape('v10_f1', 'v8_gt', 'triangle', 1.05, 0.50, 0.24, 0.52);
    } else if (tierHint === 'f4' || tierHint === 'f3') {
      setVoiceShape('turbo_v6', 'pack_warm', 'sine', 0.92, 0.40, 0.18, 0.54);
    } else if (profile === 'toleman' || profile === 'lotus') {
      // Deep 80s twin-turbo V6 growl
      setVoiceShape('turbo_v6', 'v8_gt', 'triangle', 0.88, 0.46, 0.20, 0.66);
    } else {
      // Smooth warm V10 / V12 / V6-Turbo F1 pitch
      setVoiceShape('v10_f1', 'turbo_v6', 'sine', 1.02, 0.50, 0.24, 0.56);
    }
  }

  private createSoftSaturationCurve(amount: number = 7.5): Float32Array<ArrayBuffer> {
    const samples = 512;
    const curve = new Float32Array(new ArrayBuffer(samples * 4));
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      // Gentle warm asymmetric tube/exhaust saturation without digital harshness
      const asym = x >= 0 ? x : x * 0.92;
      curve[i] = Math.tanh(asym * (1 + amount * 0.24));
    }
    return curve;
  }

  private isTurboProfile(): boolean {
    return (
      this.engineProfile === 'mp4' ||
      this.engineProfile === 'toleman' ||
      this.engineProfile === 'lotus' ||
      this.engineProfile === 'touring' ||
      this.engineProfile === 'gt3' ||
      this.engineProfile === 'prototype' ||
      this.engineProfile === 'endurance' ||
      (this.engineProfile === 'modern' && this.engineTierHint === 'f1')
    );
  }

  private setupEngineSynth() {
    if (!this.ctx || !this.engineMasterGain) return;

    try {
      const t = this.ctx.currentTime;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.setValueAtTime(0, t);

      this.engineShaper = this.ctx.createWaveShaper();
      this.engineShaper.curve = this.createSoftSaturationCurve(7.5);
      this.engineShaper.oversample = '2x';

      this.engineBodyShelf = this.ctx.createBiquadFilter();
      this.engineBodyShelf.type = 'lowshelf';
      this.engineBodyShelf.frequency.setValueAtTime(155, t);
      this.engineBodyShelf.gain.setValueAtTime(5.5, t);

      this.engineFormantFilter = this.ctx.createBiquadFilter();
      this.engineFormantFilter.type = 'peaking';
      this.engineFormantFilter.frequency.setValueAtTime(340, t);
      this.engineFormantFilter.Q.setValueAtTime(1.15, t);
      this.engineFormantFilter.gain.setValueAtTime(3.6, t);

      // Gentle ear-fatigue notch in the 2.4-3.2 kHz harshness region
      this.enginePresenceDip = this.ctx.createBiquadFilter();
      this.enginePresenceDip.type = 'peaking';
      this.enginePresenceDip.frequency.setValueAtTime(2650, t);
      this.enginePresenceDip.Q.setValueAtTime(0.95, t);
      this.enginePresenceDip.gain.setValueAtTime(-6.5, t);

      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.setValueAtTime(780, t);
      this.engineFilter.Q.setValueAtTime(0.95, t);

      this.engineOsc1 = this.ctx.createOscillator();
      this.engineOsc1.type = 'triangle';
      this.engineOsc1.frequency.setValueAtTime(100, t);

      // Twin-bank slightly detuned oscillator for multi-cylinder richness
      this.engineOsc1b = this.ctx.createOscillator();
      this.engineOsc1b.type = 'triangle';
      this.engineOsc1b.frequency.setValueAtTime(100, t);
      this.engineOsc1b.detune.setValueAtTime(6, t);

      this.engineOsc2 = this.ctx.createOscillator();
      this.engineOsc2.type = 'triangle';
      this.engineOsc2.frequency.setValueAtTime(200, t);
      this.engineOsc2Gain = this.ctx.createGain();
      this.engineOsc2Gain.gain.setValueAtTime(0.46, t);

      this.engineOsc3 = this.ctx.createOscillator();
      this.engineOsc3.type = 'sine';
      this.engineOsc3.frequency.setValueAtTime(300, t);
      this.engineOsc3Gain = this.ctx.createGain();
      this.engineOsc3Gain.gain.setValueAtTime(0.22, t);

      this.engineOscSub = this.ctx.createOscillator();
      this.engineOscSub.type = 'sine';
      this.engineOscSub.frequency.setValueAtTime(50, t);
      this.engineSubGain = this.ctx.createGain();
      this.engineSubGain.gain.setValueAtTime(0.56, t);

      this.engineOsc1.connect(this.engineShaper);
      this.engineOsc1b.connect(this.engineShaper);
      this.engineOsc2.connect(this.engineOsc2Gain);
      this.engineOsc2Gain.connect(this.engineShaper);
      this.engineOsc3.connect(this.engineOsc3Gain);
      this.engineOsc3Gain.connect(this.engineShaper);
      this.engineOscSub.connect(this.engineSubGain);
      this.engineSubGain.connect(this.engineShaper);

      // Warm filtered mechanical intake / exhaust air texture
      if (this.noiseBuffer) {
        this.engineIntakeFilter = this.ctx.createBiquadFilter();
        this.engineIntakeFilter.type = 'bandpass';
        this.engineIntakeFilter.frequency.setValueAtTime(520, t);
        this.engineIntakeFilter.Q.setValueAtTime(1.2, t);
        this.engineIntakeGain = this.ctx.createGain();
        this.engineIntakeGain.gain.setValueAtTime(0.035, t);
        this.engineIntakeNoise = this.ctx.createBufferSource();
        this.engineIntakeNoise.buffer = this.noiseBuffer;
        this.engineIntakeNoise.loop = true;
        this.engineIntakeNoise.connect(this.engineIntakeFilter);
        this.engineIntakeFilter.connect(this.engineIntakeGain);
        this.engineIntakeGain.connect(this.engineShaper);
        this.engineIntakeNoise.start();
      }

      this.engineShaper.connect(this.engineBodyShelf);
      this.engineBodyShelf.connect(this.engineFormantFilter);
      this.engineFormantFilter.connect(this.enginePresenceDip);
      this.enginePresenceDip.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.engineMasterGain);

      // Subtle idle cam-chop LFO modulates engine filter at low RPM for organic idle rumble
      this.idleLfoOsc = this.ctx.createOscillator();
      this.idleLfoOsc.type = 'sine';
      this.idleLfoOsc.frequency.setValueAtTime(9.5, t);
      this.idleLfoGain = this.ctx.createGain();
      this.idleLfoGain.gain.setValueAtTime(48, t);
      this.idleLfoOsc.connect(this.idleLfoGain);
      this.idleLfoGain.connect(this.engineFilter.frequency);
      this.idleLfoOsc.start();

      // Warm band-limited turbocharger spool (soft triangle through bandpass, never shrill sine)
      this.turboOsc = this.ctx.createOscillator();
      this.turboOsc.type = 'triangle';
      this.turboOsc.frequency.setValueAtTime(840, t);
      this.turboFilter = this.ctx.createBiquadFilter();
      this.turboFilter.type = 'bandpass';
      this.turboFilter.frequency.setValueAtTime(980, t);
      this.turboFilter.Q.setValueAtTime(1.15, t);
      this.turboGain = this.ctx.createGain();
      this.turboGain.gain.setValueAtTime(0, t);
      this.turboOsc.connect(this.turboFilter);
      this.turboFilter.connect(this.turboGain);
      this.turboGain.connect(this.engineMasterGain);
      this.turboOsc.start();

      // Subtle damped transmission texture (warm low-mid, no piercing high whine)
      this.gearboxOsc = this.ctx.createOscillator();
      this.gearboxOsc.type = 'sine';
      this.gearboxOsc.frequency.setValueAtTime(260, t);
      this.gearboxFilter = this.ctx.createBiquadFilter();
      this.gearboxFilter.type = 'bandpass';
      this.gearboxFilter.frequency.setValueAtTime(420, t);
      this.gearboxFilter.Q.setValueAtTime(1.1, t);
      this.gearboxGain = this.ctx.createGain();
      this.gearboxGain.gain.setValueAtTime(0, t);
      this.gearboxOsc.connect(this.gearboxFilter);
      this.gearboxFilter.connect(this.gearboxGain);
      this.gearboxGain.connect(this.engineMasterGain);
      this.gearboxOsc.start();

      // Spatial rival pack car voices (2 closest cars with warm PeriodicWave, stereo pan & Doppler)
      const packWave = this.buildEnginePeriodicWave('pack_warm');
      this.packVoices = [];
      for (let v = 0; v < 2; v++) {
        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const panner = this.ctx.createStereoPanner();
        const gain = this.ctx.createGain();
        if (packWave) {
          osc1.setPeriodicWave(packWave);
          osc2.setPeriodicWave(packWave);
        } else {
          osc1.type = 'triangle';
          osc2.type = 'triangle';
        }
        osc1.frequency.setValueAtTime(130, t);
        osc2.frequency.setValueAtTime(260, t);
        osc2.detune.setValueAtTime(v === 0 ? 5 : -6, t);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(760, t);
        filter.Q.setValueAtTime(0.85, t);
        panner.pan.setValueAtTime(0, t);
        gain.gain.setValueAtTime(0, t);
        osc1.connect(filter);
        osc2.connect(filter);
        filter.connect(panner);
        panner.connect(gain);
        gain.connect(this.engineMasterGain);
        osc1.start();
        osc2.start();
        this.packVoices.push({ osc1, osc2, filter, panner, gain });
      }

      this.engineOsc1.start();
      this.engineOsc1b.start();
      this.engineOsc2.start();
      this.engineOsc3.start();
      this.engineOscSub.start();
      this.setEngineProfile(this.engineProfile, this.engineTierHint);
    } catch (e) {
      console.warn('Engine synth init warning', e);
    }
  }

  private setupDriftSynth() {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;

    try {
      this.driftGain = this.ctx.createGain();
      this.driftGain.gain.setValueAtTime(0, this.ctx.currentTime);

      this.driftFilter = this.ctx.createBiquadFilter();
      this.driftFilter.type = 'bandpass';
      this.driftFilter.frequency.setValueAtTime(840, this.ctx.currentTime);
      this.driftFilter.Q.setValueAtTime(1.05, this.ctx.currentTime);

      this.driftNoiseNode = this.ctx.createBufferSource();
      this.driftNoiseNode.buffer = this.noiseBuffer;
      this.driftNoiseNode.loop = true;

      this.driftNoiseNode.connect(this.driftFilter);
      this.driftFilter.connect(this.driftGain);
      this.driftGain.connect(this.sfxGain);
      this.driftNoiseNode.start();

      // Continuous Aero Wind Rush loop
      this.windGain = this.ctx.createGain();
      this.windGain.gain.setValueAtTime(0, this.ctx.currentTime);
      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'lowpass';
      this.windFilter.frequency.setValueAtTime(380, this.ctx.currentTime);
      this.windFilter.Q.setValueAtTime(0.65, this.ctx.currentTime);
      this.windNoiseNode = this.ctx.createBufferSource();
      this.windNoiseNode.buffer = this.noiseBuffer;
      this.windNoiseNode.loop = true;
      this.windNoiseNode.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.sfxGain);
      this.windNoiseNode.start();

      // Continuous Road / Curb / Gravel Tire Texture loop
      this.surfaceGain = this.ctx.createGain();
      this.surfaceGain.gain.setValueAtTime(0, this.ctx.currentTime);
      this.surfaceFilter = this.ctx.createBiquadFilter();
      this.surfaceFilter.type = 'lowpass';
      this.surfaceFilter.frequency.setValueAtTime(200, this.ctx.currentTime);
      this.surfaceFilter.Q.setValueAtTime(0.9, this.ctx.currentTime);
      this.surfaceNoiseNode = this.ctx.createBufferSource();
      this.surfaceNoiseNode.buffer = this.noiseBuffer;
      this.surfaceNoiseNode.loop = true;
      this.surfaceNoiseNode.connect(this.surfaceFilter);
      this.surfaceFilter.connect(this.surfaceGain);
      this.surfaceGain.connect(this.sfxGain);
      this.surfaceNoiseNode.start();
    } catch (e) {
      console.warn('Drift synth init warning', e);
    }
  }

  /**
   * High-revving F1/GT/Kart engine pitch curve tailored to era & car profile using real RPM + gear
   */
  public updateEngineSound(
    normalizedSpeed: number,
    gear: number,
    isAccelerating: boolean,
    rpmNorm?: number,
    isBraking: boolean = false
  ) {
    if (
      !this.ctx ||
      !this.engineGain ||
      !this.engineOsc1 ||
      !this.engineOsc2 ||
      !this.engineOsc3 ||
      !this.engineFilter
    ) {
      return;
    }

    const t = this.ctx.currentTime;
    const speedRatio = Math.max(0, Math.min(1.35, normalizedSpeed));

    const g = Math.max(1, Math.min(6, gear));
    const gearMin = (g - 1) / 6;
    const gearSpan = 1 / 6;
    const fallbackRpm =
      speedRatio < 0.04
        ? 0.1
        : Math.max(0.24, Math.min(1.08, (speedRatio - gearMin * 0.85) / (gearSpan * 1.15)));
    const measuredRpm =
      typeof rpmNorm === 'number' && Number.isFinite(rpmNorm)
        ? Math.max(0.08, Math.min(1.12, (rpmNorm - 0.24) / 0.78))
        : fallbackRpm;

    let pitchBase = 86;
    let pitchSpan = 216;
    let harmonic2 = 1.995;
    let harmonic3 = 2.98;
    let filterSpan = 1020;

    if (this.engineProfile === 'kart' || this.engineTierHint === 'kart') {
      pitchBase = 112;
      pitchSpan = 210;
      harmonic2 = 1.5;
      harmonic3 = 2.01;
      filterSpan = 820;
    } else if (this.engineProfile === 'gt3') {
      pitchBase = 62;
      pitchSpan = 158;
      harmonic2 = 1.5;
      harmonic3 = 2.02;
      filterSpan = 880;
    } else if (this.engineProfile === 'gt4') {
      pitchBase = 60;
      pitchSpan = 144;
      harmonic2 = 1.75;
      harmonic3 = 2.25;
      filterSpan = 780;
    } else if (this.engineProfile === 'touring') {
      pitchBase = 74;
      pitchSpan = 155;
      harmonic2 = 2.0;
      harmonic3 = 2.98;
      filterSpan = 840;
    } else if (this.engineProfile === 'prototype' || this.engineProfile === 'endurance') {
      pitchBase = 82;
      pitchSpan = 198;
      harmonic2 = 2.0;
      harmonic3 = 2.96;
      filterSpan = 1040;
    } else if (this.engineProfile === 'supercar') {
      pitchBase = 78;
      pitchSpan = 205;
      harmonic2 = 2.0;
      harmonic3 = 2.98;
      filterSpan = 1080;
    } else if (this.engineTierHint === 'f4') {
      pitchBase = 78;
      pitchSpan = 178;
      harmonic2 = 1.75;
      harmonic3 = 2.4;
      filterSpan = 840;
    } else if (this.engineTierHint === 'f3') {
      pitchBase = 84;
      pitchSpan = 192;
      harmonic2 = 1.98;
      harmonic3 = 2.75;
      filterSpan = 920;
    } else if (this.engineTierHint === 'f2') {
      pitchBase = 74;
      pitchSpan = 198;
      harmonic2 = 2.0;
      harmonic3 = 2.92;
      filterSpan = 980;
    } else if (this.engineProfile === 'toleman' || this.engineProfile === 'lotus') {
      pitchBase = 68;
      pitchSpan = 172;
      harmonic2 = 1.98;
      harmonic3 = 2.52;
      filterSpan = 860;
    } else if (this.engineProfile === 'mp4') {
      pitchBase = 90;
      pitchSpan = 224;
      harmonic2 = 2.0;
      harmonic3 = 2.99;
      filterSpan = 1120;
    }

    // Revving on start line (low speed + throttle held) produces expressive high-RPM rev tone!
    const preStartRev = speedRatio < 0.05 && isAccelerating ? 0.62 : 0;
    const rawRpmNorm = Math.max(speedRatio < 0.04 ? 0.1 : measuredRpm, preStartRev);

    // Smooth, realistic soft-cut rev-limiter bounce at peak RPM under full throttle
    const onLimiter = isAccelerating && rawRpmNorm >= 0.96;
    const limiterPulse = onLimiter
      ? 0.85 + 0.15 * Math.sin(t * Math.PI * 2 * 16)
      : 1.0;
    const effectiveRpmNorm = onLimiter
      ? 0.955 + Math.sin(t * Math.PI * 2 * 16) * 0.02
      : rawRpmNorm;

    // Trigger warm throttle-lift exhaust overrun pops when lifting at high RPM
    if (this.wasAccelerating && !isAccelerating && this.lastEffectiveRpm > 0.48 && speedRatio > 0.14) {
      this.triggerOverrunCrackle(isBraking ? 1.05 : 0.8);
    }
    this.wasAccelerating = isAccelerating;
    this.lastEffectiveRpm = effectiveRpmNorm;

    const baseFreq = pitchBase + effectiveRpmNorm * pitchSpan;
    const filterFreq = 350 + effectiveRpmNorm * filterSpan + (isAccelerating ? 260 : isBraking ? 80 : 0);
    const baseTargetVol = isAccelerating
      ? 0.17 + Math.min(0.14, effectiveRpmNorm * 0.12)
      : 0.085 + speedRatio * 0.055 + (isBraking ? 0.015 : 0);
    const targetVol = baseTargetVol * limiterPulse;

    this.engineOsc1.frequency.setTargetAtTime(baseFreq, t, 0.042);
    if (this.engineOsc1b) {
      this.engineOsc1b.frequency.setTargetAtTime(baseFreq, t, 0.042);
    }
    this.engineOsc2.frequency.setTargetAtTime(baseFreq * harmonic2, t, 0.042);
    this.engineOsc3.frequency.setTargetAtTime(baseFreq * harmonic3, t, 0.042);
    if (this.engineOscSub) {
      this.engineOscSub.frequency.setTargetAtTime(baseFreq * 0.5, t, 0.042);
    }
    if (this.engineFormantFilter) {
      this.engineFormantFilter.frequency.setTargetAtTime(280 + effectiveRpmNorm * 340, t, 0.055);
    }
    if (this.engineIntakeFilter && this.engineIntakeGain) {
      this.engineIntakeFilter.frequency.setTargetAtTime(380 + effectiveRpmNorm * 820, t, 0.055);
      this.engineIntakeGain.gain.setTargetAtTime(
        isAccelerating ? 0.032 + effectiveRpmNorm * 0.042 : 0.016 + speedRatio * 0.022,
        t,
        0.055
      );
    }
    if (this.idleLfoGain && this.idleLfoOsc) {
      const idleFactor = speedRatio < 0.1 && !isAccelerating ? 1 : 0.12;
      this.idleLfoGain.gain.setTargetAtTime(52 * idleFactor, t, 0.08);
      this.idleLfoOsc.frequency.setTargetAtTime(9.2 + effectiveRpmNorm * 5.2, t, 0.08);
    }
    if (this.turboOsc && this.turboFilter && this.turboGain) {
      const hasTurbo = this.isTurboProfile();
      const turboTargetVol =
        hasTurbo && isAccelerating
          ? Math.max(0, effectiveRpmNorm - 0.3) * 0.015
          : hasTurbo && speedRatio > 0.28
          ? 0.004
          : 0;
      const turboFreq = 680 + effectiveRpmNorm * 980;
      this.turboOsc.frequency.setTargetAtTime(turboFreq, t, 0.09);
      this.turboFilter.frequency.setTargetAtTime(turboFreq * 1.1, t, 0.09);
      this.turboGain.gain.setTargetAtTime(turboTargetVol, t, 0.08);
    }
    if (this.gearboxOsc && this.gearboxFilter && this.gearboxGain) {
      const gbFreq = 220 + speedRatio * 520 + (g - 1) * 28;
      const gbVol =
        speedRatio > 0.1
          ? Math.min(0.015, 0.005 + speedRatio * 0.01 * (isAccelerating ? 1.1 : 0.85))
          : 0;
      this.gearboxOsc.frequency.setTargetAtTime(gbFreq, t, 0.05);
      this.gearboxFilter.frequency.setTargetAtTime(gbFreq * 1.05, t, 0.055);
      this.gearboxGain.gain.setTargetAtTime(gbVol, t, 0.055);
    }

    this.engineFilter.frequency.setTargetAtTime(filterFreq, t, 0.05);
    this.engineGain.gain.setTargetAtTime(targetVol, t, onLimiter ? 0.024 : 0.045);

    if (this.windGain && this.windFilter) {
      const windLevel = Math.pow(Math.min(1.08, speedRatio), 2.2) * 0.085;
      this.windGain.gain.setTargetAtTime(windLevel, t, 0.09);
      this.windFilter.frequency.setTargetAtTime(240 + speedRatio * 520, t, 0.09);
    }
  }

  /**
   * Spatialized nearby rival pack engines (stereo pan + distance attenuation + Doppler)
   */
  public updatePackCarsAudio(
    cars: Array<{ gain: number; pan: number; rpmNorm: number; speedNorm: number; dopplerRatio: number }>
  ) {
    if (!this.ctx || !this.packVoices.length) return;
    const t = this.ctx.currentTime;
    for (let i = 0; i < this.packVoices.length; i++) {
      const voice = this.packVoices[i];
      const info = cars[i];
      if (!info || info.gain <= 0.002) {
        voice.gain.gain.setTargetAtTime(0, t, 0.07);
        continue;
      }
      const rpmClamped = Math.max(0.15, Math.min(1.1, info.rpmNorm));
      const baseFreq = (82 + rpmClamped * 185) * Math.max(0.78, Math.min(1.22, info.dopplerRatio));
      voice.osc1.frequency.setTargetAtTime(baseFreq, t, 0.055);
      voice.osc2.frequency.setTargetAtTime(baseFreq * 1.99, t, 0.055);
      voice.filter.frequency.setTargetAtTime(
        380 + rpmClamped * 680 * Math.max(0.84, info.dopplerRatio),
        t,
        0.065
      );
      voice.panner.pan.setTargetAtTime(Math.max(-0.92, Math.min(0.92, info.pan)), t, 0.05);
      voice.gain.gain.setTargetAtTime(Math.min(0.085, info.gain * 0.085), t, 0.06);
    }
  }

  private triggerOverrunCrackle(intensity: number = 1) {
    if (!this.ctx || !this.engineMasterGain || !this.noiseBuffer) return;
    const now = performance.now();
    if (now - this.lastOverrunTime < 260) return;
    this.lastOverrunTime = now;

    const pops = intensity > 1.0 ? 3 : 2;
    for (let p = 0; p < pops; p++) {
      const offset = 0.02 + p * (0.045 + Math.random() * 0.035);
      const t = this.ctx.currentTime + offset;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(340 + Math.random() * 320, t);
      bp.Q.setValueAtTime(1.5, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(Math.min(0.14, 0.08 * intensity), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.engineMasterGain);
      src.start(t);
      src.stop(t + 0.06);
    }
  }

  public setSurfaceAudio(onCurb: boolean, offRoad: boolean, speedNorm: number) {
    if (!this.ctx || !this.surfaceGain || !this.surfaceFilter) return;
    const t = this.ctx.currentTime;
    const s = Math.max(0, Math.min(1, speedNorm));
    if (offRoad && s > 0.05) {
      this.surfaceGain.gain.setTargetAtTime(0.055 + s * 0.09, t, 0.05);
      this.surfaceFilter.frequency.setTargetAtTime(340 + s * 280, t, 0.05);
    } else if (onCurb && s > 0.08) {
      this.surfaceGain.gain.setTargetAtTime(0.065 + s * 0.08, t, 0.04);
      this.surfaceFilter.frequency.setTargetAtTime(160 + s * 140, t, 0.04);
    } else if (s > 0.1) {
      this.surfaceGain.gain.setTargetAtTime(s * 0.028, t, 0.08);
      this.surfaceFilter.frequency.setTargetAtTime(180 + s * 160, t, 0.08);
    } else {
      this.surfaceGain.gain.setTargetAtTime(0, t, 0.08);
    }
  }

  public stopEngineSound() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (this.engineGain) this.engineGain.gain.setTargetAtTime(0, t, 0.1);
    if (this.turboGain) this.turboGain.gain.setTargetAtTime(0, t, 0.08);
    if (this.gearboxGain) this.gearboxGain.gain.setTargetAtTime(0, t, 0.08);
    if (this.windGain) this.windGain.gain.setTargetAtTime(0, t, 0.1);
    if (this.surfaceGain) this.surfaceGain.gain.setTargetAtTime(0, t, 0.1);
    if (this.driftGain) this.driftGain.gain.setTargetAtTime(0, t, 0.08);
    for (let i = 0; i < this.packVoices.length; i++) {
      this.packVoices[i].gain.gain.setTargetAtTime(0, t, 0.08);
    }
  }

  public playGearShift(upshift: boolean = true) {
    if (!this.ctx || !this.engineMasterGain || !this.noiseBuffer) return;
    const now = performance.now();
    if (now - this.lastGearShiftTime < 120) return;
    this.lastGearShiftTime = now;

    const t = this.ctx.currentTime;
    // Brief ignition-cut torque dip on upshifts for seamless F1 snap
    if (upshift && this.engineGain) {
      this.engineGain.gain.setTargetAtTime(0.045, t, 0.008);
      this.engineGain.gain.setTargetAtTime(0.24, t + 0.038, 0.025);
    }

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(upshift ? 480 : 960, t);
    filter.Q.setValueAtTime(1.4, t);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(upshift ? 0.14 : 0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + (upshift ? 0.065 : 0.115));

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.engineMasterGain);
    src.start(t);
    src.stop(t + 0.125);

    // Pneumatic actuator thud on upshifts, rev-match bark + exhaust pop on downshifts
    const pop = this.ctx.createOscillator();
    const popGain = this.ctx.createGain();
    pop.type = 'triangle';
    if (upshift) {
      pop.frequency.setValueAtTime(128, t);
      pop.frequency.exponentialRampToValueAtTime(54, t + 0.055);
      popGain.gain.setValueAtTime(0.11, t);
      popGain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      pop.connect(popGain);
      popGain.connect(this.engineMasterGain);
      pop.start(t);
      pop.stop(t + 0.065);
    } else {
      pop.frequency.setValueAtTime(195, t + 0.015);
      pop.frequency.exponentialRampToValueAtTime(64, t + 0.095);
      popGain.gain.setValueAtTime(0.16, t + 0.015);
      popGain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      pop.connect(popGain);
      popGain.connect(this.engineMasterGain);
      pop.start(t + 0.015);
      pop.stop(t + 0.105);
      this.triggerOverrunCrackle(0.95);
    }
  }

  public setDriftSound(isDrifting: boolean, intensity: number = 1) {
    if (!this.ctx || !this.driftGain || !this.driftFilter) return;
    const t = this.ctx.currentTime;
    if (isDrifting) {
      const clamped = Math.max(0, Math.min(1.2, intensity));
      const vol = Math.min(0.15, 0.08 * clamped);
      this.driftGain.gain.setTargetAtTime(vol, t, 0.06);
      this.driftFilter.frequency.setTargetAtTime(660 + clamped * 360, t, 0.06);
    } else {
      this.driftGain.gain.setTargetAtTime(0, t, 0.08);
    }
  }

  public playRadioChime() {
    this.initContext();
    const bus = this.radioGain || this.sfxGain;
    if (!this.ctx || !bus) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1320, t);
    osc.frequency.setValueAtTime(1760, t + 0.06);
    gain.gain.setValueAtTime(0.13, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(gain);
    gain.connect(bus);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  // --- Sound Effects ---

  public playCrowdCheer(intensity: number = 1) {
    this.initContext();
    const bus = this.crowdGain || this.sfxGain;
    if (!this.ctx || !bus || !this.noiseBuffer) return;

    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(750, t);
    filter.frequency.linearRampToValueAtTime(1350, t + 0.7);
    filter.frequency.linearRampToValueAtTime(850, t + 2.0);
    filter.Q.setValueAtTime(0.9, t);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(Math.min(0.42, 0.3 * intensity), t + 0.35);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 2.1);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(bus);

    src.start(t);
    src.stop(t + 2.2);
  }

  public playStartLightBeep(step: number) {
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420 + step * 35, t);
    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  public playStartLightsOut() {
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc2.type = 'sine';
    osc.frequency.setValueAtTime(660, t);
    osc.frequency.exponentialRampToValueAtTime(990, t + 0.28);
    osc2.frequency.setValueAtTime(880, t);
    osc2.frequency.exponentialRampToValueAtTime(1320, t + 0.28);
    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.46);
    osc.connect(gain);
    osc2.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc2.start(t);
    osc.stop(t + 0.48);
    osc2.stop(t + 0.48);
  }

  public playCurbRumble() {
    if (!this.ctx || !this.sfxGain) return;
    const now = performance.now();
    if (now - this.lastCurbRumbleTime < 75) return;
    this.lastCurbRumbleTime = now;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(84 + Math.random() * 12, t);
    osc.frequency.exponentialRampToValueAtTime(46, t + 0.06);
    gain.gain.setValueAtTime(0.1, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.07);

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(240 + Math.random() * 70, t);
      bp.Q.setValueAtTime(1.8, t);
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.065, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      src.connect(bp);
      bp.connect(nGain);
      nGain.connect(this.sfxGain);
      src.start(t);
      src.stop(t + 0.06);
    }
  }

  public playWaterSplash(intensity: number = 1) {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = performance.now();
    if (now - this.lastSplashTime < 140) return;
    this.lastSplashTime = now;

    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, t);
    filter.frequency.exponentialRampToValueAtTime(520, t + 0.28);
    filter.Q.setValueAtTime(1.1, t);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(Math.min(0.28, 0.16 * intensity), t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.32);
  }

  public playBrakeSqueal(intensity: number = 0.7, brakeTemp: number = 480) {
    if (!this.ctx || !this.sfxGain) return;
    const now = performance.now();
    if (now - this.lastBrakeSquealTime < 170) return;
    this.lastBrakeSquealTime = now;

    const t = this.ctx.currentTime;
    // Warm carbon-brake pad scrub + damped low-mid caliper resonance (never shrill 3kHz whistle)
    if (this.noiseBuffer) {
      const nSrc = this.ctx.createBufferSource();
      nSrc.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(580 + Math.min(280, Math.max(-120, (brakeTemp - 420) * 0.35)), t);
      bp.Q.setValueAtTime(1.35, t);
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.002, t);
      nGain.gain.linearRampToValueAtTime(Math.min(0.036, 0.015 + 0.02 * intensity), t + 0.02);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      nSrc.connect(bp);
      bp.connect(nGain);
      nGain.connect(this.sfxGain);
      nSrc.start(t);
      nSrc.stop(t + 0.15);
    }

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const baseFreq = 440 + Math.min(180, Math.max(-80, (brakeTemp - 450) * 0.28)) + Math.random() * 55;
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq, t);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.9, t + 0.13);

    const vol = Math.min(0.022, 0.008 + 0.013 * intensity);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.14);
  }

  public playAbsPulse(intensity: number = 0.6) {
    if (!this.ctx || !this.sfxGain) return;
    const now = performance.now();
    if (now - this.lastAbsPulseTime < 72) return;
    this.lastAbsPulseTime = now;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(155 + Math.random() * 28, t);
    osc.frequency.exponentialRampToValueAtTime(88, t + 0.045);
    gain.gain.setValueAtTime(Math.min(0.045, 0.02 + 0.025 * intensity), t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.055);
  }

  public playCountdown(isGo: boolean = false) {
    if (isGo) {
      this.playStartLightsOut();
      return;
    }
    this.playStartLightBeep(1);
  }

  public playCollision(intensity: number = 1) {
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const t = this.ctx.currentTime;
    const clamped = Math.max(0.2, Math.min(1.2, intensity));
    const thud = this.ctx.createOscillator();
    const thudGain = this.ctx.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(98, t);
    thud.frequency.exponentialRampToValueAtTime(28, t + 0.16);
    thudGain.gain.setValueAtTime(Math.min(0.36, 0.2 * clamped), t);
    thudGain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    thud.connect(thudGain);
    thudGain.connect(this.sfxGain);
    thud.start(t);
    thud.stop(t + 0.19);

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(680 + clamped * 520, t);
      bp.frequency.exponentialRampToValueAtTime(220, t + 0.15);
      bp.Q.setValueAtTime(1.1, t);
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(Math.min(0.28, 0.16 * clamped), t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      src.connect(bp);
      bp.connect(nGain);
      nGain.connect(this.sfxGain);
      src.start(t);
      src.stop(t + 0.17);
    }
  }

  public playExplosion() {
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, t);
    osc.frequency.exponentialRampToValueAtTime(25, t + 0.38);

    gain.gain.setValueAtTime(0.35, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(t);
    osc.stop(t + 0.45);
  }

  public playVictoryFanfare() {
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    this.playCrowdCheer();

    const melody = [
      { f: 523.25, d: 0.14 },
      { f: 659.25, d: 0.14 },
      { f: 783.99, d: 0.14 },
      { f: 1046.5, d: 0.32 },
      { f: 880.0, d: 0.16 },
      { f: 1046.5, d: 0.65 },
    ];

    let offset = 0;
    melody.forEach((note) => {
      const t = this.ctx!.currentTime + offset;
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(note.f, t);

      gain.gain.setValueAtTime(0.28, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + note.d);

      osc.connect(gain);
      gain.connect(this.sfxGain!);

      osc.start(t);
      osc.stop(t + note.d);
      offset += note.d * 0.9;
    });
  }

  public playLapComplete() {
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, t);
    osc.frequency.exponentialRampToValueAtTime(880, t + 0.18);

    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(t);
    osc.stop(t + 0.32);
  }

  public playPitStopService() {
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    [0, 0.24].forEach((delay) => {
      const t = this.ctx!.currentTime + delay;
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(720, t);
      osc.frequency.linearRampToValueAtTime(1180, t + 0.08);
      osc.frequency.linearRampToValueAtTime(640, t + 0.17);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.19);
    });
  }

  public playPitStopRelease() {
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, t);
    osc.frequency.setValueAtTime(990, t + 0.1);
    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.3);
  }

  // --- Menu Music Discovery (Custom Upload + public/audio/lotus_72d) & Motorsport Synth ---

  private isMenuTheme(themeId: string): boolean {
    return themeId === 'menu_garage' || themeId === 'menu_lotus_72d';
  }

  public getMenuMusicStatus(): {
    trackTitle: string;
    sourceType: 'custom_upload' | 'public_audio' | 'synth_tribute';
    fileName?: string;
  } {
    const cleanFileTitle = this.menuAudioFileName
      ? this.menuAudioFileName.replace(/\.[^.]+$/, '')
      : undefined;
    return {
      trackTitle:
        this.menuAudioSourceType !== 'synth_tribute' && cleanFileTitle
          ? cleanFileTitle
          : 'Trilha Sonora Original',
      sourceType: this.menuAudioSourceType,
      fileName: this.menuAudioFileName,
    };
  }

  public subscribeMenuMusicStatus(listener: () => void): () => void {
    this.menuMusicListeners.add(listener);
    return () => {
      this.menuMusicListeners.delete(listener);
    };
  }

  private emitMenuMusicStatus() {
    this.menuMusicListeners.forEach((cb) => {
      try {
        cb();
      } catch {
        // ignore listener failure
      }
    });
  }

  private openMenuAudioDb(): Promise<IDBDatabase | null> {
    if (typeof window === 'undefined' || typeof indexedDB === 'undefined') {
      return Promise.resolve(null);
    }
    return new Promise((resolve) => {
      try {
        const req = indexedDB.open('nitro_arcade_menu_audio_v1', 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains('tracks')) {
            db.createObjectStore('tracks');
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  private async readStoredCustomMenuAudio(): Promise<{ blob: Blob; fileName: string } | null> {
    const db = await this.openMenuAudioDb();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction('tracks', 'readonly');
        const store = tx.objectStore('tracks');
        const req = store.get('lotus_72d_menu');
        req.onsuccess = () => {
          const val = req.result as { blob?: Blob; fileName?: string } | undefined;
          db.close();
          if (val && val.blob instanceof Blob) {
            resolve({ blob: val.blob, fileName: val.fileName || 'lotus_72d.mp3' });
          } else {
            resolve(null);
          }
        };
        req.onerror = () => {
          db.close();
          resolve(null);
        };
      } catch {
        try {
          db.close();
        } catch {
          // ignore
        }
        resolve(null);
      }
    });
  }

  private async writeStoredCustomMenuAudio(blob: Blob, fileName: string): Promise<void> {
    const db = await this.openMenuAudioDb();
    if (!db) return;
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction('tracks', 'readwrite');
        const store = tx.objectStore('tracks');
        store.put({ blob, fileName }, 'lotus_72d_menu');
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          resolve();
        };
      } catch {
        try {
          db.close();
        } catch {
          // ignore
        }
        resolve();
      }
    });
  }

  private async deleteStoredCustomMenuAudio(): Promise<void> {
    const db = await this.openMenuAudioDb();
    if (!db) return;
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction('tracks', 'readwrite');
        tx.objectStore('tracks').delete('lotus_72d_menu');
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          resolve();
        };
      } catch {
        try {
          db.close();
        } catch {
          // ignore
        }
        resolve();
      }
    });
  }

  private ensureMenuAudioNodeRouting() {
    if (typeof window === 'undefined' || !this.menuAudioEl) return;
    if (this.menuAudioConnectedToWebAudio || !this.ctx || !this.musicGain) return;
    try {
      if (!this.menuAudioSourceNode) {
        this.menuAudioSourceNode = this.ctx.createMediaElementSource(this.menuAudioEl);
      }
      this.menuAudioSourceNode.connect(this.musicGain);
      this.menuAudioConnectedToWebAudio = true;
      this.menuAudioEl.volume = 1;
    } catch {
      this.menuAudioConnectedToWebAudio = false;
      this.menuAudioEl.volume = this.isMuted ? 0 : this.musicVol;
    }
  }

  private setMenuAudioSource(
    url: string | null,
    sourceType: 'custom_upload' | 'public_audio' | 'synth_tribute',
    fileName?: string,
    isBlobUrl: boolean = false
  ) {
    if (this.menuAudioBlobUrl && this.menuAudioBlobUrl !== url) {
      try {
        URL.revokeObjectURL(this.menuAudioBlobUrl);
      } catch {
        // ignore
      }
      this.menuAudioBlobUrl = null;
    }
    if (isBlobUrl && url) {
      this.menuAudioBlobUrl = url;
    }
    this.menuAudioUrl = url;
    this.menuAudioSourceType = sourceType;
    this.menuAudioFileName = fileName;

    if (url && typeof Audio !== 'undefined') {
      if (!this.menuAudioEl) {
        this.menuAudioEl = new Audio();
        this.menuAudioEl.loop = true;
        this.menuAudioEl.preload = 'auto';
      }
      if (this.menuAudioEl.src !== url) {
        this.menuAudioEl.src = url;
      }
      this.ensureMenuAudioNodeRouting();
      if (!this.menuAudioConnectedToWebAudio) {
        this.menuAudioEl.volume = this.isMuted ? 0 : this.musicVol;
      }
    } else if (this.menuAudioEl) {
      this.menuAudioEl.pause();
      this.menuAudioEl.removeAttribute('src');
      this.menuAudioEl.load();
    }

    this.emitMenuMusicStatus();
  }

  private async tryPlayMenuAudioElement(): Promise<boolean> {
    if (!this.menuAudioEl || !this.menuAudioUrl) return false;
    this.ensureMenuAudioNodeRouting();
    if (!this.menuAudioConnectedToWebAudio) {
      this.menuAudioEl.volume = this.isMuted ? 0 : this.musicVol;
    }
    try {
      if (this.menuAudioEl.paused) {
        await this.menuAudioEl.play();
      }
      return true;
    } catch {
      return false;
    }
  }

  private pauseMenuAudioElement() {
    if (this.menuAudioEl && !this.menuAudioEl.paused) {
      this.menuAudioEl.pause();
    }
  }

  private async discoverPublicMenuAudioUrl(): Promise<{ url: string; fileName: string } | null> {
    if (typeof fetch === 'undefined') return null;
    try {
      const res = await fetch('/api/audio/story-manifest', { method: 'GET' });
      if (res.ok) {
        const data = (await res.json()) as { files?: unknown };
        const files = Array.isArray(data?.files)
          ? data.files.filter((f): f is string => typeof f === 'string')
          : [];
        const preferred =
          files.find((f) => /lotus|72d|ze_?roberto/i.test(f)) ||
          files.find((f) => /\/menu(_music|_garage)?\.(mp3|wav|ogg|m4a|webm)$/i.test(f));
        if (preferred) {
          return {
            url: preferred,
            fileName: preferred.split('/').pop() || 'lotus_72d.mp3',
          };
        }
        return null;
      }
    } catch {
      // Fallback probe for static / Capacitor offline bundles without Express manifest endpoint
    }

    const staticCandidates = [
      '/audio/lotus_72d.mp3',
      '/audio/ze_roberto_lotus_72d.mp3',
      '/audio/menu_lotus_72d.mp3',
      '/audio/lotus_72d.ogg',
      '/audio/lotus_72d.m4a',
      '/audio/lotus_72d.wav',
    ];
    for (const candidate of staticCandidates) {
      try {
        const head = await fetch(candidate, { method: 'HEAD' });
        const ct = head.headers.get('content-type') || '';
        if (head.ok && ct.startsWith('audio/')) {
          return {
            url: candidate,
            fileName: candidate.split('/').pop() || 'lotus_72d.mp3',
          };
        }
      } catch {
        // ignore missing candidate
      }
    }
    return null;
  }

  private ensureMenuAudioDiscovered(): Promise<void> {
    if (this.menuAudioDiscoveryPromise) return this.menuAudioDiscoveryPromise;
    this.menuAudioDiscoveryPromise = (async () => {
      const stored = await this.readStoredCustomMenuAudio();
      if (stored) {
        const blobUrl = URL.createObjectURL(stored.blob);
        this.setMenuAudioSource(blobUrl, 'custom_upload', stored.fileName, true);
      } else {
        const pub = await this.discoverPublicMenuAudioUrl();
        if (pub) {
          this.setMenuAudioSource(pub.url, 'public_audio', pub.fileName, false);
        } else {
          this.setMenuAudioSource(null, 'synth_tribute', undefined, false);
        }
      }

      if (this.isMusicPlaying && this.isMenuTheme(this.currentTrackTheme) && this.menuAudioUrl) {
        const played = await this.tryPlayMenuAudioElement();
        if (played) {
          this.clearMusicSchedulerInterval();
        }
      }
    })();
    return this.menuAudioDiscoveryPromise;
  }

  public async loadCustomMenuAudioFromFile(file: File): Promise<{ ok: boolean; trackName: string }> {
    if (!file || (!file.type.startsWith('audio/') && !/\.(mp3|wav|ogg|m4a|webm|aac|flac)$/i.test(file.name))) {
      return { ok: false, trackName: 'Trilha Sonora Original' };
    }
    this.initContext();
    await this.writeStoredCustomMenuAudio(file, file.name);
    const blobUrl = URL.createObjectURL(file);
    this.setMenuAudioSource(blobUrl, 'custom_upload', file.name, true);
    if (this.menuAudioEl) {
      this.menuAudioEl.currentTime = 0;
    }
    if (this.isMenuTheme(this.currentTrackTheme) || this.isMenuTheme(this.pendingMusicTheme || '')) {
      this.isMusicPlaying = true;
      this.clearMusicSchedulerInterval();
      await this.tryPlayMenuAudioElement();
    }
    return { ok: true, trackName: file.name };
  }

  public async clearCustomMenuAudio(): Promise<void> {
    await this.deleteStoredCustomMenuAudio();
    this.menuAudioDiscoveryPromise = null;
    this.setMenuAudioSource(null, 'synth_tribute', undefined, false);
    await this.ensureMenuAudioDiscovered();
    if (this.isMusicPlaying && this.isMenuTheme(this.currentTrackTheme)) {
      if (this.menuAudioUrl) {
        this.clearMusicSchedulerInterval();
        await this.tryPlayMenuAudioElement();
      } else {
        this.startMusicSchedulerLoop();
      }
    }
  }

  private clearMusicSchedulerInterval() {
    if (this.musicInterval !== null) {
      clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
  }

  public syncOpeningElapsed(elapsedSec: number) {
    const clamped = Math.max(0, Math.min(29, elapsedSec));
    this.openingSyncTargetSec = clamped;
    if (this.currentTrackTheme === 'opening_cinematic') {
      const targetStep = Math.floor(clamped / 0.125);
      if (Math.abs(targetStep - this.musicStep) > 6) {
        this.musicStep = targetStep;
      }
    }
  }

  private startMusicSchedulerLoop() {
    if (this.musicInterval !== null) return;
    this.nextMusicNoteTime = (this.ctx?.currentTime ?? 0) + 0.05;
    // Lookahead scheduler synced directly to AudioContext clock
    this.musicInterval = window.setInterval(() => {
      if (!this.ctx || !this.isMusicPlaying) return;
      if (this.ctx.state === 'suspended') {
        this.nextMusicNoteTime = this.ctx.currentTime + 0.05;
        return;
      }
      // 120 BPM for Opening Cinematic (0.125s), 106 BPM for Menu Fusion (~0.1415s), 134 BPM for Race (0.112s)
      const stepDur =
        this.currentTrackTheme === 'opening_cinematic'
          ? 0.125
          : this.isMenuTheme(this.currentTrackTheme)
          ? 60 / 106 / 4
          : 0.112;
      while (this.nextMusicNoteTime < this.ctx.currentTime + 0.14) {
        this.playMusicTick(this.nextMusicNoteTime);
        this.nextMusicNoteTime += stepDur;
      }
    }, 45);
  }

  public startMusic(themeId: string = 'interlagos') {
    this.pendingMusicTheme = themeId;
    this.initContext();
    const themeChanged = this.currentTrackTheme !== themeId;
    this.currentTrackTheme = themeId;
    if (themeChanged) {
      this.musicStep =
        themeId === 'opening_cinematic'
          ? Math.max(0, Math.floor(this.openingSyncTargetSec / 0.125))
          : 0;
    }

    if (this.isMenuTheme(themeId)) {
      this.isMusicPlaying = true;
      void this.ensureMenuAudioDiscovered();
      if (this.menuAudioUrl) {
        this.clearMusicSchedulerInterval();
        void this.tryPlayMenuAudioElement();
        return;
      }
      this.pauseMenuAudioElement();
      this.startMusicSchedulerLoop();
      return;
    }

    this.pauseMenuAudioElement();
    if (!themeChanged && this.isMusicPlaying && this.musicInterval !== null) return;
    this.isMusicPlaying = true;
    if (!themeChanged && themeId === 'opening_cinematic') {
      this.musicStep = Math.max(0, Math.floor(this.openingSyncTargetSec / 0.125));
    } else if (themeChanged) {
      this.musicStep =
        themeId === 'opening_cinematic'
          ? Math.max(0, Math.floor(this.openingSyncTargetSec / 0.125))
          : 0;
    }
    this.startMusicSchedulerLoop();
  }

  public stopMusic() {
    this.isMusicPlaying = false;
    this.pendingMusicTheme = null;
    this.pauseMenuAudioElement();
    this.clearMusicSchedulerInterval();
  }

  private playFilteredNoisePerc(
    t: number,
    filterType: BiquadFilterType,
    freq: number,
    q: number,
    dur: number,
    peakGain: number
  ) {
    if (!this.ctx || !this.musicGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const flt = this.ctx.createBiquadFilter();
    flt.type = filterType;
    flt.frequency.setValueAtTime(freq, t);
    flt.Q.setValueAtTime(q, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(peakGain, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.musicGain);
    src.start(t);
    src.stop(t + dur + 0.01);
  }

  private playPadChord(t: number, rootFreq: number, intervals: number[], dur: number, peak: number) {
    if (!this.ctx || !this.musicGain) return;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(920, t);
    lp.frequency.exponentialRampToValueAtTime(420, t + dur);
    const chordGain = this.ctx.createGain();
    chordGain.gain.setValueAtTime(0.001, t);
    chordGain.gain.linearRampToValueAtTime(peak, t + 0.08);
    chordGain.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    lp.connect(chordGain);
    chordGain.connect(this.musicGain);

    intervals.forEach((semi, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(rootFreq * Math.pow(2, semi / 12), t);
      osc.detune.setValueAtTime((idx - 1) * 4, t);
      osc.connect(lp);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    });
  }

  private playMusicTick(scheduledTime?: number) {
    if (!this.ctx || !this.musicGain || !this.isMusicPlaying) return;
    const t = scheduledTime ?? this.ctx.currentTime;

    if (this.currentTrackTheme === 'opening_cinematic') {
      this.musicEngine.playOpeningTick(t, this.musicStep);
      this.musicStep++;
      return;
    }

    if (this.isMenuTheme(this.currentTrackTheme)) {
      this.musicEngine.playMenuTick(t, this.musicStep);
      this.musicStep++;
      return;
    }

    const step64 = this.musicStep % 64;
    const step = step64 % 16;
    const bar = Math.floor(step64 / 16);
    this.musicStep++;

    // Driving Motorsport Race Anthem (134 BPM)
    let rootFreq = 130.81; // C3 default
    if (this.currentTrackTheme === 'monaco') rootFreq = 146.83;
    else if (this.currentTrackTheme === 'donington') rootFreq = 110.0;
    else if (this.currentTrackTheme === 'suzuka') rootFreq = 123.47;
    else if (this.currentTrackTheme === 'monza') rootFreq = 98.0;
    else if (this.currentTrackTheme === 'silverstone') rootFreq = 138.59;
    else if (this.currentTrackTheme === 'spa') rootFreq = 116.54;
    else if (this.currentTrackTheme === 'yas_marina') rootFreq = 155.56;
    else if (this.currentTrackTheme === 'red_bull_ring') rootFreq = 130.81;
    else if (this.currentTrackTheme === 'cota') rootFreq = 164.81;
    else if (this.currentTrackTheme === 'marina_bay') rootFreq = 174.61;
    else if (this.currentTrackTheme === 'hungaroring') rootFreq = 146.83;
    else if (this.currentTrackTheme === 'zandvoort') rootFreq = 123.47;
    else if (this.currentTrackTheme === 'imola') rootFreq = 103.83;
    else if (this.currentTrackTheme === 'montreal') rootFreq = 138.59;
    else if (this.currentTrackTheme === 'nurburgring') rootFreq = 110.0;

    // 4-bar minor epic progression: i -> bVI -> bVII -> v
    const barOffsets = [0, -4, -2, -5];
    const barRoot = rootFreq * Math.pow(2, barOffsets[bar] / 12);

    if (step === 0) {
      this.playPadChord(t, barRoot * 2, [0, 7, 12, 15], 1.5, 0.055);
    }

    // Punchy four-on-the-floor motorsport kick
    if (step % 4 === 0) {
      const kickOsc = this.ctx.createOscillator();
      const kickGain = this.ctx.createGain();
      kickOsc.type = 'sine';
      kickOsc.frequency.setValueAtTime(128, t);
      kickOsc.frequency.exponentialRampToValueAtTime(36, t + 0.09);
      kickGain.gain.setValueAtTime(0.24, t);
      kickGain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      kickOsc.connect(kickGain);
      kickGain.connect(this.musicGain);
      kickOsc.start(t);
      kickOsc.stop(t + 0.12);
    }

    // Tight hybrid drum-machine snare on beats 2 & 4
    if (step === 4 || step === 12) {
      const snareOsc = this.ctx.createOscillator();
      const snareGain = this.ctx.createGain();
      snareOsc.type = 'triangle';
      snareOsc.frequency.setValueAtTime(210, t);
      snareOsc.frequency.exponentialRampToValueAtTime(75, t + 0.08);
      snareGain.gain.setValueAtTime(0.11, t);
      snareGain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      snareOsc.connect(snareGain);
      snareGain.connect(this.musicGain);
      snareOsc.start(t);
      snareOsc.stop(t + 0.1);
      this.playFilteredNoisePerc(t, 'bandpass', 2400, 1.1, 0.11, 0.065);
    }

    // Crisp filtered noise hi-hats (no square wave hiss)
    if (step % 2 === 0) {
      this.playFilteredNoisePerc(
        t,
        'highpass',
        step % 4 === 2 ? 7200 : 6200,
        0.9,
        step % 4 === 2 ? 0.055 : 0.028,
        step % 4 === 2 ? 0.032 : 0.018
      );
    }

    // Filtered driving analog bass pulse
    const bassPatterns = [0, 0, 12, 0, 0, 0, 7, 0, 0, 0, 10, 7, 0, 3, 5, 7];
    const semitone = bassPatterns[step];
    const bassFreq = barRoot * 0.5 * Math.pow(2, semitone / 12);

    const bassOsc = this.ctx.createOscillator();
    const bassFilter = this.ctx.createBiquadFilter();
    const bassGain = this.ctx.createGain();
    bassOsc.type = 'sawtooth';
    bassOsc.frequency.setValueAtTime(bassFreq, t);
    bassFilter.type = 'lowpass';
    bassFilter.frequency.setValueAtTime(640, t);
    bassFilter.frequency.exponentialRampToValueAtTime(190, t + 0.095);
    bassGain.gain.setValueAtTime(0.095, t);
    bassGain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    bassOsc.connect(bassFilter);
    bassFilter.connect(bassGain);
    bassGain.connect(this.musicGain);
    bassOsc.start(t);
    bassOsc.stop(t + 0.11);

    // Soaring telemetry lead riff across 4-bar phrase
    const leadPattern: Record<number, number> = {
      0: 12,
      3: 15,
      6: 14,
      10: 19,
      14: 17,
    };
    if (step in leadPattern) {
      const leadSemi = leadPattern[step] + (bar === 3 ? 2 : 0);
      const leadFreq = barRoot * 2 * Math.pow(2, leadSemi / 12);
      const leadOsc = this.ctx.createOscillator();
      const leadFilter = this.ctx.createBiquadFilter();
      const leadGain = this.ctx.createGain();
      leadOsc.type = 'triangle';
      leadOsc.frequency.setValueAtTime(leadFreq, t);
      leadFilter.type = 'lowpass';
      leadFilter.frequency.setValueAtTime(2400, t);
      leadGain.gain.setValueAtTime(0.065, t);
      leadGain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      leadOsc.connect(leadFilter);
      leadFilter.connect(leadGain);
      leadGain.connect(this.musicGain);
      leadOsc.start(t);
      leadOsc.stop(t + 0.26);
    }
  }
}

export const soundManager = new SoundManager();
