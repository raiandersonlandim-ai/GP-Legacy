/**
 * Procedural Studio Music Engine (Web Audio API)
 * Generates stereo-processed, reverb/delay-drenched soundtracks for:
 *  - 'menu_garage': "Horizon Paddock" (106 BPM, 16-bar Smooth Motorsport Fusion)
 *  - 'opening_cinematic': "Rain at Donington" (120 BPM, 28s Heroic Rainy F1 Overture synced to opening phases)
 */

export class ProceduralMusicEngine {
  private ctx: AudioContext | null = null;
  private outputDest: AudioNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private musicComp: DynamicsCompressorNode | null = null;
  private musicDryBus: GainNode | null = null;
  private reverbSend: GainNode | null = null;
  private delaySend: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;

  public attach(ctx: AudioContext, destination: AudioNode, noiseBuffer: AudioBuffer | null) {
    if (this.ctx === ctx && this.outputDest === destination) return;
    this.ctx = ctx;
    this.outputDest = destination;
    this.noiseBuffer = noiseBuffer;
    this.buildMasterFxBus();
  }

  public setNoiseBuffer(noiseBuffer: AudioBuffer | null) {
    this.noiseBuffer = noiseBuffer;
  }

  private buildMasterFxBus() {
    if (!this.ctx || !this.outputDest) return;
    const ctx = this.ctx;

    // Gentle warmth EQ + glue compressor to avoid harsh digital peaks
    const lowWarmth = ctx.createBiquadFilter();
    lowWarmth.type = 'lowshelf';
    lowWarmth.frequency.value = 115;
    lowWarmth.gain.value = 2.4;

    const airCut = ctx.createBiquadFilter();
    airCut.type = 'highshelf';
    airCut.frequency.value = 9200;
    airCut.gain.value = -2.0;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -15;
    comp.knee.value = 18;
    comp.ratio.value = 3.2;
    comp.attack.value = 0.012;
    comp.release.value = 0.22;

    lowWarmth.connect(airCut);
    airCut.connect(comp);
    comp.connect(this.outputDest);
    this.musicComp = comp;

    const dryBus = ctx.createGain();
    dryBus.gain.value = 0.88;
    dryBus.connect(lowWarmth);
    this.musicDryBus = dryBus;

    // Lush 2.3s stereo hall reverb
    const reverbSend = ctx.createGain();
    reverbSend.gain.value = 0.42;
    const convolver = ctx.createConvolver();
    convolver.buffer = this.createHallImpulseResponse(ctx, 2.3, 2.7);
    const reverbLp = ctx.createBiquadFilter();
    reverbLp.type = 'lowpass';
    reverbLp.frequency.value = 3600;
    const reverbReturn = ctx.createGain();
    reverbReturn.gain.value = 0.56;

    reverbSend.connect(convolver);
    convolver.connect(reverbLp);
    reverbLp.connect(reverbReturn);
    reverbReturn.connect(lowWarmth);
    this.reverbSend = reverbSend;
    this.reverbNode = convolver;

    // Stereo tape ping-pong delay (L: 280ms, R: 420ms)
    const delaySend = ctx.createGain();
    delaySend.gain.value = 0.26;
    const delayL = ctx.createDelay(1.0);
    const delayR = ctx.createDelay(1.0);
    delayL.delayTime.value = 0.283;
    delayR.delayTime.value = 0.424;

    const fbL = ctx.createGain();
    const fbR = ctx.createGain();
    fbL.gain.value = 0.28;
    fbR.gain.value = 0.26;

    const dampL = ctx.createBiquadFilter();
    const dampR = ctx.createBiquadFilter();
    dampL.type = 'lowpass';
    dampR.type = 'lowpass';
    dampL.frequency.value = 2100;
    dampR.frequency.value = 1900;

    const panL = ctx.createStereoPanner();
    const panR = ctx.createStereoPanner();
    panL.pan.value = -0.45;
    panR.pan.value = 0.45;

    const delayReturn = ctx.createGain();
    delayReturn.gain.value = 0.46;

    delaySend.connect(delayL);
    delayL.connect(dampL);
    dampL.connect(panL);
    panL.connect(delayReturn);
    dampL.connect(fbL);
    fbL.connect(delayR);

    delayR.connect(dampR);
    dampR.connect(panR);
    panR.connect(delayReturn);
    dampR.connect(fbR);
    fbR.connect(delayL);

    delayReturn.connect(lowWarmth);
    this.delaySend = delaySend;
  }

  private createHallImpulseResponse(ctx: AudioContext, durationSec: number, decay: number): AudioBuffer {
    const rate = ctx.sampleRate;
    const length = Math.max(1, Math.floor(rate * durationSec));
    const buffer = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const progress = i / length;
        // Soft attack pre-delay fade-in over first ~18ms to avoid metallic slap
        const pre = Math.min(1, i / Math.max(1, rate * 0.018));
        const env = pre * Math.pow(1 - progress, decay);
        const white = Math.random() * 2 - 1;
        // One-pole lowpass darkening over tail
        const coeff = 0.28 - progress * 0.16;
        lp = lp + coeff * (white - lp);
        data[i] = lp * env;
      }
    }
    return buffer;
  }

  private routeVoice(
    node: AudioNode,
    pan: number = 0,
    reverbAmt: number = 0.35,
    delayAmt: number = 0.1
  ) {
    if (!this.ctx || !this.musicDryBus) return;
    if (Math.abs(pan) > 0.02 && typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      node.connect(panner);
      panner.connect(this.musicDryBus);
      if (this.reverbSend && reverbAmt > 0) {
        const rs = this.ctx.createGain();
        rs.gain.value = reverbAmt;
        panner.connect(rs);
        rs.connect(this.reverbSend);
      }
      if (this.delaySend && delayAmt > 0) {
        const ds = this.ctx.createGain();
        ds.gain.value = delayAmt;
        panner.connect(ds);
        ds.connect(this.delaySend);
      }
    } else {
      node.connect(this.musicDryBus);
      if (this.reverbSend && reverbAmt > 0) {
        const rs = this.ctx.createGain();
        rs.gain.value = reverbAmt;
        node.connect(rs);
        rs.connect(this.reverbSend);
      }
      if (this.delaySend && delayAmt > 0) {
        const ds = this.ctx.createGain();
        ds.gain.value = delayAmt;
        node.connect(ds);
        ds.connect(this.delaySend);
      }
    }
  }

  private midiToFreq(midi: number): number {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  // --- Studio Procedural Instruments ---

  private playWarmPad(
    t: number,
    midiNotes: number[],
    dur: number,
    peak: number,
    cutoffStart: number = 900,
    cutoffEnd: number = 520,
    reverbAmt: number = 0.72
  ) {
    if (!this.ctx || !this.musicDryBus) return;
    const ctx = this.ctx;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 0.9;
    lp.frequency.setValueAtTime(cutoffStart, t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(180, cutoffEnd), t + dur);

    const env = ctx.createGain();
    const attack = Math.min(0.32, dur * 0.25);
    env.gain.setValueAtTime(0.0005, t);
    env.gain.linearRampToValueAtTime(peak, t + attack);
    env.gain.setValueAtTime(peak * 0.85, Math.max(t + attack, t + dur - 0.35));
    env.gain.exponentialRampToValueAtTime(0.0005, t + dur);

    lp.connect(env);
    this.routeVoice(env, 0, reverbAmt, 0.08);

    midiNotes.forEach((midi, idx) => {
      const freq = this.midiToFreq(midi);
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      oscA.type = idx === 0 ? 'triangle' : 'sawtooth';
      oscB.type = 'sine';
      oscA.frequency.setValueAtTime(freq, t);
      oscB.frequency.setValueAtTime(freq, t);
      oscA.detune.setValueAtTime((idx % 2 === 0 ? -1 : 1) * (4 + idx * 1.4), t);
      oscB.detune.setValueAtTime((idx % 2 === 0 ? 1 : -1) * 3.5, t);
      const vGain = ctx.createGain();
      vGain.gain.value = idx === 0 ? 0.34 : 0.22;
      oscA.connect(vGain);
      oscB.connect(vGain);
      vGain.connect(lp);
      oscA.start(t);
      oscB.start(t);
      oscA.stop(t + dur + 0.03);
      oscB.stop(t + dur + 0.03);
    });
  }

  private playFmElectricPiano(
    t: number,
    midi: number,
    dur: number,
    peak: number,
    pan: number = 0,
    brightness: number = 1.0
  ) {
    if (!this.ctx || !this.musicDryBus) return;
    const ctx = this.ctx;
    const freq = this.midiToFreq(midi);

    // 2-Operator FM Rhodes / Electric Grand chime + mellow body
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();
    mod.type = 'sine';
    mod.frequency.setValueAtTime(freq * 2, t);
    modGain.gain.setValueAtTime(freq * 1.35 * brightness, t);
    modGain.gain.exponentialRampToValueAtTime(Math.max(1, freq * 0.08), t + Math.min(0.28, dur * 0.6));

    const carrier = ctx.createOscillator();
    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(freq, t);

    // Subtle warm tine harmonic
    const tine = ctx.createOscillator();
    const tineGain = ctx.createGain();
    tine.type = 'triangle';
    tine.frequency.setValueAtTime(freq, t);
    tineGain.gain.setValueAtTime(peak * 0.28, t);
    tineGain.gain.exponentialRampToValueAtTime(0.0005, t + Math.min(0.18, dur * 0.45));

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0008, t);
    env.gain.linearRampToValueAtTime(peak, t + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0006, t + dur);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(env);
    tine.connect(tineGain);
    tineGain.connect(env);

    this.routeVoice(env, pan, 0.48, 0.26);

    mod.start(t);
    carrier.start(t);
    tine.start(t);
    mod.stop(t + dur + 0.03);
    carrier.stop(t + dur + 0.03);
    tine.stop(t + dur + 0.03);
  }

  private playCinematicPianoNote(t: number, midi: number, dur: number, peak: number, pan: number = 0) {
    if (!this.ctx || !this.musicDryBus) return;
    const ctx = this.ctx;
    const freq = this.midiToFreq(midi);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(5200, freq * 6.5), t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(400, freq * 1.6), t + dur * 0.85);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0008, t);
    env.gain.linearRampToValueAtTime(peak, t + 0.008);
    env.gain.exponentialRampToValueAtTime(peak * 0.38, t + Math.min(0.28, dur * 0.35));
    env.gain.exponentialRampToValueAtTime(0.0005, t + dur);

    const o1 = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    const o3 = ctx.createOscillator();
    o1.type = 'triangle';
    o2.type = 'sine';
    o3.type = 'sine';
    o1.frequency.setValueAtTime(freq, t);
    o2.frequency.setValueAtTime(freq * 2, t);
    o3.frequency.setValueAtTime(freq * 0.998, t);

    const g2 = ctx.createGain();
    g2.gain.value = 0.22;
    o1.connect(lp);
    o3.connect(lp);
    o2.connect(g2);
    g2.connect(lp);
    lp.connect(env);

    this.routeVoice(env, pan, 0.78, 0.36);

    o1.start(t);
    o2.start(t);
    o3.start(t);
    o1.stop(t + dur + 0.04);
    o2.stop(t + dur + 0.04);
    o3.stop(t + dur + 0.04);
  }

  private playWarmBass(t: number, midi: number, dur: number, peak: number, cutoffTop: number = 420) {
    if (!this.ctx || !this.musicDryBus) return;
    const ctx = this.ctx;
    const freq = this.midiToFreq(midi);

    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(freq, t);

    const body = ctx.createOscillator();
    body.type = 'sawtooth';
    body.frequency.setValueAtTime(freq, t);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 1.6;
    lp.frequency.setValueAtTime(cutoffTop, t);
    lp.frequency.exponentialRampToValueAtTime(145, t + Math.min(0.22, dur * 0.85));

    const bodyMix = ctx.createGain();
    bodyMix.gain.value = 0.45;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.001, t);
    env.gain.linearRampToValueAtTime(peak, t + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0008, t + dur);

    sub.connect(env);
    body.connect(lp);
    lp.connect(bodyMix);
    bodyMix.connect(env);
    // Keep bass tight and centered with minimal reverb
    this.routeVoice(env, 0, 0.06, 0);

    sub.start(t);
    body.start(t);
    sub.stop(t + dur + 0.02);
    body.stop(t + dur + 0.02);
  }

  private playExpressiveLead(
    t: number,
    midi: number,
    dur: number,
    peak: number,
    pan: number = 0.12,
    heroicOctave: boolean = false
  ) {
    if (!this.ctx || !this.musicDryBus) return;
    const ctx = this.ctx;
    const freq = this.midiToFreq(midi);

    const o1 = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    o1.type = 'sawtooth';
    o2.type = 'triangle';
    o1.frequency.setValueAtTime(freq, t);
    o2.frequency.setValueAtTime(freq, t);
    o1.detune.setValueAtTime(-5, t);
    o2.detune.setValueAtTime(5, t);

    // Subtle singing vibrato
    const vib = ctx.createOscillator();
    const vibGain = ctx.createGain();
    vib.type = 'sine';
    vib.frequency.setValueAtTime(5.2, t);
    vibGain.gain.setValueAtTime(0, t);
    vibGain.gain.linearRampToValueAtTime(4.5, t + Math.min(0.18, dur * 0.4));
    vib.connect(vibGain);
    vibGain.connect(o1.detune);
    vibGain.connect(o2.detune);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 1.1;
    lp.frequency.setValueAtTime(720, t);
    lp.frequency.linearRampToValueAtTime(heroicOctave ? 2650 : 1950, t + Math.min(0.09, dur * 0.25));
    lp.frequency.exponentialRampToValueAtTime(880, t + dur);

    const env = ctx.createGain();
    const attack = Math.min(0.055, dur * 0.2);
    env.gain.setValueAtTime(0.0008, t);
    env.gain.linearRampToValueAtTime(peak, t + attack);
    env.gain.setValueAtTime(peak * 0.82, Math.max(t + attack, t + dur - 0.12));
    env.gain.exponentialRampToValueAtTime(0.0006, t + dur);

    o1.connect(lp);
    o2.connect(lp);

    let oOct: OscillatorNode | null = null;
    if (heroicOctave) {
      oOct = ctx.createOscillator();
      oOct.type = 'sawtooth';
      oOct.frequency.setValueAtTime(freq * 0.5, t);
      const octGain = ctx.createGain();
      octGain.gain.value = 0.48;
      oOct.connect(octGain);
      octGain.connect(lp);
    }

    lp.connect(env);
    this.routeVoice(env, pan, 0.56, 0.34);

    vib.start(t);
    o1.start(t);
    o2.start(t);
    vib.stop(t + dur + 0.03);
    o1.stop(t + dur + 0.03);
    o2.stop(t + dur + 0.03);
    if (oOct) {
      oOct.start(t);
      oOct.stop(t + dur + 0.03);
    }
  }

  private playStudioKick(t: number, peak: number = 0.22) {
    if (!this.ctx || !this.musicDryBus) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(118, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.11);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(peak, t + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.17);
    osc.connect(gain);
    this.routeVoice(gain, 0, 0.04, 0);
    osc.start(t);
    osc.stop(t + 0.19);
  }

  private playStudioSnare(t: number, peak: number = 0.095, rimOnly: boolean = false) {
    if (!this.ctx || !this.musicDryBus) return;
    const ctx = this.ctx;
    const body = ctx.createOscillator();
    const bGain = ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(rimOnly ? 320 : 195, t);
    body.frequency.exponentialRampToValueAtTime(rimOnly ? 160 : 92, t + 0.065);
    bGain.gain.setValueAtTime(0.001, t);
    bGain.gain.linearRampToValueAtTime(peak * (rimOnly ? 0.65 : 0.85), t + 0.004);
    bGain.gain.exponentialRampToValueAtTime(0.0006, t + 0.085);
    body.connect(bGain);
    this.routeVoice(bGain, 0.05, rimOnly ? 0.24 : 0.36, 0.06);
    body.start(t);
    body.stop(t + 0.095);

    if (this.noiseBuffer) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(rimOnly ? 2900 : 2100, t);
      bp.Q.value = 1.1;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(peak * (rimOnly ? 0.35 : 0.62), t);
      nGain.gain.exponentialRampToValueAtTime(0.0005, t + (rimOnly ? 0.05 : 0.13));
      n.connect(bp);
      bp.connect(nGain);
      this.routeVoice(nGain, -0.05, rimOnly ? 0.26 : 0.44, 0.06);
      n.start(t);
      n.stop(t + 0.15);
    }
  }

  private playBrushHat(t: number, open: boolean, peak: number, pan: number = 0.18) {
    if (!this.ctx || !this.noiseBuffer || !this.musicDryBus) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(open ? 6800 : 7800, t);
    const dur = open ? 0.14 : 0.032;
    const g = ctx.createGain();
    g.gain.setValueAtTime(peak, t);
    g.gain.exponentialRampToValueAtTime(0.0004, t + dur);
    src.connect(hp);
    hp.connect(g);
    this.routeVoice(g, pan, open ? 0.38 : 0.14, 0.05);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  private playCinematicBoomAndCrash(t: number, includeCrash: boolean = true) {
    if (!this.ctx || !this.musicDryBus) return;
    const ctx = this.ctx;
    const sub = ctx.createOscillator();
    const sGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(78, t);
    sub.frequency.exponentialRampToValueAtTime(28, t + 0.55);
    sGain.gain.setValueAtTime(0.002, t);
    sGain.gain.linearRampToValueAtTime(0.28, t + 0.015);
    sGain.gain.exponentialRampToValueAtTime(0.0008, t + 0.85);
    sub.connect(sGain);
    this.routeVoice(sGain, 0, 0.52, 0);
    sub.start(t);
    sub.stop(t + 0.9);

    if (includeCrash && this.noiseBuffer) {
      const crash = ctx.createBufferSource();
      crash.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(4200, t);
      bp.frequency.exponentialRampToValueAtTime(1600, t + 1.4);
      bp.Q.value = 0.6;
      const cGain = ctx.createGain();
      cGain.gain.setValueAtTime(0.001, t);
      cGain.gain.linearRampToValueAtTime(0.075, t + 0.03);
      cGain.gain.exponentialRampToValueAtTime(0.0005, t + 1.65);
      crash.connect(bp);
      bp.connect(cGain);
      this.routeVoice(cGain, 0, 0.82, 0.25);
      crash.start(t);
      crash.stop(t + 1.7);
    }
  }

  private playRainAmbienceBurst(t: number, dur: number, peak: number) {
    if (!this.ctx || !this.noiseBuffer || !this.musicDryBus) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(980, t);
    bp.Q.value = 0.55;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0005, t);
    g.gain.linearRampToValueAtTime(peak, t + dur * 0.45);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    src.connect(bp);
    bp.connect(g);
    this.routeVoice(g, (Math.random() - 0.5) * 0.4, 0.65, 0);
    src.start(t);
    src.stop(t + dur + 0.03);
  }

  // --- Track 1: Menu & Garage ("Horizon Paddock" - 106 BPM, 16-bar Smooth Motorsport Fusion) ---

  public playMenuTick(t: number, musicStep: number) {
    // 16 bars * 16 steps = 256 steps (~36.2s loop at 106 BPM)
    const step256 = musicStep % 256;
    const step = step256 % 16;
    const bar = Math.floor(step256 / 16);

    // 16-bar chord table (MIDI note arrays: [rootBass, ...upperVoicing])
    const chordProgression: { bass: number; pad: number[]; keys: number[] }[] = [
      // Section A (0..7)
      { bass: 38, pad: [50, 57, 60, 64], keys: [60, 64, 67, 69] }, // Dm9
      { bass: 34, pad: [46, 53, 57, 62], keys: [57, 60, 62, 65] }, // Bbmaj9
      { bass: 43, pad: [55, 58, 62, 65], keys: [58, 62, 65, 69] }, // Gm9
      { bass: 45, pad: [57, 62, 64, 67], keys: [60, 64, 67, 69] }, // A7sus4 -> A
      { bass: 38, pad: [50, 57, 60, 64], keys: [60, 64, 67, 69] }, // Dm9
      { bass: 41, pad: [53, 57, 60, 64], keys: [60, 64, 67, 69] }, // Fmaj9
      { bass: 43, pad: [55, 58, 62, 65], keys: [58, 62, 65, 69] }, // Gm9
      { bass: 36, pad: [48, 55, 58, 62], keys: [58, 62, 65, 67] }, // C9sus4
      // Section B (8..15)
      { bass: 34, pad: [46, 53, 57, 62], keys: [57, 60, 62, 65] }, // Bbmaj9
      { bass: 36, pad: [48, 55, 57, 62], keys: [57, 62, 64, 67] }, // C6/9
      { bass: 45, pad: [57, 60, 64, 67], keys: [60, 64, 67, 71] }, // Am7
      { bass: 38, pad: [50, 57, 60, 64], keys: [60, 64, 67, 69] }, // Dm9
      { bass: 43, pad: [55, 58, 62, 65], keys: [58, 62, 65, 69] }, // Gm9
      { bass: 45, pad: [57, 60, 64, 67], keys: [60, 64, 67, 72] }, // Am7
      { bass: 34, pad: [46, 53, 57, 62], keys: [57, 60, 62, 65] }, // Bbmaj9
      { bass: 36, pad: [48, 55, 58, 62], keys: [58, 62, 65, 69] }, // C13sus4
    ];

    const chord = chordProgression[bar];

    // Warm lush analog pad swelling smoothly on each bar
    if (step === 0) {
      this.playWarmPad(t, chord.pad, 2.24, 0.046, 980, 560, 0.72);
    }

    // Soulful FM Electric Piano broken voicings & shimmer fills
    if (step === 0) {
      chord.keys.forEach((n, idx) => {
        this.playFmElectricPiano(t + idx * 0.025, n, 0.95, 0.032, -0.22 + idx * 0.14, 0.85);
      });
    } else if (step === 6 || step === 10) {
      const kIdx = step === 6 ? 1 : 2;
      this.playFmElectricPiano(t, chord.keys[kIdx] + 12, 0.45, 0.024, step === 6 ? -0.28 : 0.28, 0.72);
      this.playFmElectricPiano(t + 0.018, chord.keys[(kIdx + 1) % 4] + 12, 0.42, 0.02, 0.15, 0.68);
    } else if ((bar % 4 === 3) && (step === 12 || step === 14 || step === 15)) {
      const note = chord.keys[(step - 12) % 4] + 12;
      this.playFmElectricPiano(t, note, 0.35, 0.022, 0.32, 0.95);
    }

    // Warm deep bass pocket
    if (step === 0) {
      this.playWarmBass(t, chord.bass, 0.42, 0.13, 380);
    } else if (step === 6) {
      this.playWarmBass(t, chord.bass + 12, 0.24, 0.095, 440);
    } else if (step === 8) {
      this.playWarmBass(t, chord.bass + 7, 0.26, 0.1, 360);
    } else if (step === 10) {
      this.playWarmBass(t, chord.bass, 0.32, 0.115, 360);
    } else if (step === 14 && bar % 2 === 1) {
      this.playWarmBass(t, chord.bass + 10, 0.22, 0.09, 410);
    }

    // Studio drums (kick, clean rim/snare from bar 2+, silky brushed hats)
    if (step === 0 || step === 10 || (bar % 2 === 1 && step === 6)) {
      this.playStudioKick(t, step === 0 ? 0.19 : 0.13);
    }
    if (bar >= 2 && (step === 4 || step === 12)) {
      this.playStudioSnare(t, 0.072, bar < 4);
    } else if (bar >= 4 && (step === 7 || step === 15) && bar % 2 === 1) {
      this.playStudioSnare(t, 0.025, true);
    }
    if (step % 2 === 0) {
      const isOpen = bar >= 4 && step === 14 && bar % 4 === 3;
      this.playBrushHat(t, isOpen, step % 4 === 2 ? 0.018 : 0.011, 0.2);
    }

    // Expressive Horizon Paddock Lead Melody (bars 4..15, leaves bars 0..3 open)
    const leadPhrases: Record<number, Record<number, { n: number; d: number }>> = {
      4: { 0: { n: 69, d: 0.42 }, 3: { n: 72, d: 0.35 }, 6: { n: 74, d: 0.55 }, 10: { n: 72, d: 0.48 }, 14: { n: 69, d: 0.3 } },
      5: { 0: { n: 67, d: 0.52 }, 4: { n: 69, d: 0.48 }, 8: { n: 65, d: 0.9 } },
      6: { 2: { n: 67, d: 0.36 }, 5: { n: 69, d: 0.36 }, 8: { n: 70, d: 0.5 }, 12: { n: 69, d: 0.45 } },
      7: { 0: { n: 67, d: 0.95 } },
      8: { 0: { n: 70, d: 0.42 }, 3: { n: 72, d: 0.36 }, 6: { n: 74, d: 0.55 }, 10: { n: 77, d: 0.52 }, 14: { n: 76, d: 0.3 } },
      9: { 0: { n: 74, d: 0.65 }, 6: { n: 72, d: 0.45 }, 10: { n: 69, d: 0.6 } },
      10: { 0: { n: 72, d: 0.52 }, 4: { n: 74, d: 0.44 }, 8: { n: 76, d: 0.72 } },
      11: { 0: { n: 74, d: 1.05 } },
      12: { 2: { n: 77, d: 0.38 }, 6: { n: 76, d: 0.38 }, 10: { n: 74, d: 0.45 }, 14: { n: 72, d: 0.3 } },
      13: { 0: { n: 72, d: 0.55 }, 6: { n: 69, d: 0.42 }, 10: { n: 67, d: 0.55 } },
      14: { 0: { n: 69, d: 0.48 }, 4: { n: 70, d: 0.44 }, 8: { n: 72, d: 0.55 }, 12: { n: 74, d: 0.48 } },
      15: { 0: { n: 72, d: 1.25 } },
    };
    const barPhrase = leadPhrases[bar];
    if (barPhrase && step in barPhrase) {
      const note = barPhrase[step];
      this.playExpressiveLead(t, note.n, note.d, 0.036, 0.14, false);
    }
  }

  // --- Track 2: Opening Cinematic ("Rain at Donington" - 120 BPM, 29s = 232 steps synced to phases) ---

  public playOpeningTick(t: number, musicStep: number) {
    // 232 steps = 29.0s at 120 BPM (0.125s per step)
    const s = musicStep % 232;
    const stepInBar = s % 16;
    const bar = Math.floor(s / 16);

    // Subtle rain atmosphere sweep during rain_pack & finale
    if (s < 76 || s >= 192) {
      if (stepInBar === 0) {
        this.playRainAmbienceBurst(t, 1.9, s < 42 ? 0.026 : 0.016);
      }
    }

    // PHASE 1 (0..5.25s => steps 0..41): Moody rain & lonely piano drops
    if (s < 42) {
      const chord = bar === 1 ? [46, 53, 57, 62] : [50, 57, 60, 65];
      if (stepInBar === 0) {
        this.playWarmPad(t, chord, 2.05, 0.055, 680, 400, 0.85);
        this.playWarmBass(t, bar === 1 ? 34 : 38, 1.8, 0.12, 220);
      }
      const drops: Record<number, number> = {
        0: 74, 4: 77, 8: 81, 12: 76,
        16: 74, 22: 77, 28: 72,
        32: 74, 36: 77, 40: 81,
      };
      if (s in drops) {
        this.playCinematicPianoNote(t, drops[s], 1.1, 0.048, (s % 8 === 0 ? -0.25 : 0.25));
      }
      if (s >= 24 && s % 4 === 0) {
        this.playStudioKick(t, 0.11);
      }
      return;
    }

    // PHASE 2 (5.25..9.5s => steps 42..75): Cockpit 1st-person tension build
    if (s < 76) {
      const local = s - 42;
      const isSecondHalf = local >= 18;
      if (local % 16 === 0) {
        const padNotes = isSecondHalf ? [45, 52, 57, 61] : [43, 50, 55, 58];
        this.playWarmPad(t, padNotes, 1.95, 0.062, isSecondHalf ? 1280 : 920, 640, 0.78);
      }
      const bassMidi = isSecondHalf ? 45 : 43;
      const cutoff = 280 + (local / 34) * 520;
      if (s % 2 === 0) {
        this.playWarmBass(t, s % 4 === 2 ? bassMidi + 12 : bassMidi, 0.19, 0.125, cutoff);
      }
      if (stepInBar % 4 === 0 || (isSecondHalf && stepInBar % 4 === 2)) {
        this.playStudioKick(t, 0.17);
      }
      if (isSecondHalf && s % 2 === 0) {
        this.playStudioSnare(t, 0.03 + ((local - 18) / 16) * 0.055, true);
      }
      if (local % 16 === 0 || local % 16 === 6 || local % 16 === 12) {
        this.playCinematicPianoNote(t, isSecondHalf ? 76 : 74, 0.65, 0.042, 0.15);
      }
      return;
    }

    // PHASE 3 (9.5..15s => steps 76..119): McLaren Overtakes pack! EPIC HEROIC SURGE
    if (s < 120) {
      if (s === 76) {
        this.playCinematicBoomAndCrash(t, true);
      }
      const subBar = Math.floor((s - 76) / 16);
      const chordMap = [
        { bass: 38, pad: [50, 57, 62, 65] }, // Dm
        { bass: 34, pad: [46, 53, 58, 62] }, // Bb
        { bass: 36, pad: [48, 55, 60, 64] }, // C
      ];
      const ch = chordMap[subBar % 3];
      if ((s - 76) % 16 === 0) {
        this.playWarmPad(t, ch.pad, 1.95, 0.075, 1650, 920, 0.76);
      }
      if (s % 2 === 0) {
        const oct = s % 4 === 2 ? 12 : 0;
        this.playWarmBass(t, ch.bass + oct, 0.2, 0.145, 580);
      }
      if (s % 4 === 0) this.playStudioKick(t, 0.24);
      if (s % 8 === 4) this.playStudioSnare(t, 0.105, false);
      if (s % 2 === 1) this.playBrushHat(t, s % 8 === 7, 0.022, -0.22);

      const overtakeMelody: Record<number, { n: number; d: number }> = {
        76: { n: 62, d: 0.45 }, 80: { n: 69, d: 0.45 }, 84: { n: 67, d: 0.45 }, 88: { n: 65, d: 0.45 },
        92: { n: 64, d: 0.45 }, 96: { n: 65, d: 0.45 }, 100: { n: 67, d: 0.45 }, 104: { n: 69, d: 0.45 },
        108: { n: 72, d: 0.45 }, 114: { n: 70, d: 0.45 },
      };
      if (s in overtakeMelody) {
        const m = overtakeMelody[s];
        this.playExpressiveLead(t, m.n, m.d, 0.056, 0.05, true);
      }
      const arpNote = ch.pad[s % ch.pad.length] + 12;
      this.playFmElectricPiano(t, arpNote, 0.22, 0.02, (s % 2 === 0 ? -0.35 : 0.35), 1.1);
      return;
    }

    // PHASE 4 (15..24s => steps 120..191): Side-by-side Pairing (17.5..21.1s) + Eye Contact + Explosive Launch (21.1s+)!
    if (s < 192) {
      if (s === 120) {
        this.playCinematicBoomAndCrash(t, false);
      }
      if (s === 169) {
        // 21.125s -> Senna launches hard! Impact boom
        this.playCinematicBoomAndCrash(t, true);
      }
      const local = s - 120;
      const barIdx = Math.floor(local / 16);
      const chordMap = [
        { bass: 38, pad: [50, 57, 62, 65] }, // Dm
        { bass: 34, pad: [46, 53, 58, 62] }, // Bbmaj7
        { bass: 36, pad: [48, 55, 60, 64] }, // C
        { bass: 33, pad: [45, 52, 57, 61] }, // A7 tension into launch
        { bass: 38, pad: [50, 57, 62, 65] }, // Dm launch surge
      ];
      const ch = chordMap[barIdx % chordMap.length];
      if (local % 16 === 0) {
        this.playWarmPad(t, ch.pad, 1.95, 0.082, 1850, 1020, 0.8);
      }
      // Pause heavy percussion subtly right during the close-up eye-contact stare (steps 152..166) before explosive drop at 169
      const inEyeHold = s >= 152 && s < 168;
      if (s % 2 === 0) {
        this.playWarmBass(t, ch.bass + (s % 4 === 2 ? 12 : 0), 0.19, inEyeHold ? 0.09 : 0.15, inEyeHold ? 380 : 660);
      }
      if (!inEyeHold) {
        if (s % 4 === 0) this.playStudioKick(t, s >= 169 ? 0.27 : 0.24);
        if (s % 8 === 4 || (s >= 164 && s < 169 && s % 2 === 0)) {
          this.playStudioSnare(t, s >= 164 ? 0.085 + ((s - 164) * 0.01) : 0.11, false);
        }
        this.playBrushHat(t, s % 8 === 7, s % 2 === 0 ? 0.015 : 0.024, 0.2);
      } else if (s % 8 === 0) {
        this.playStudioKick(t, 0.14);
      }

      const climaxMelody: Record<number, { n: number; d: number }> = {
        120: { n: 74, d: 0.55 }, 126: { n: 72, d: 0.35 }, 130: { n: 69, d: 0.55 },
        136: { n: 70, d: 0.45 }, 140: { n: 72, d: 0.45 }, 144: { n: 74, d: 0.55 },
        150: { n: 77, d: 0.85 }, 169: { n: 81, d: 0.75 }, 176: { n: 79, d: 0.5 },
        182: { n: 77, d: 0.5 }, 186: { n: 76, d: 0.7 },
      };
      if (s in climaxMelody) {
        const m = climaxMelody[s];
        this.playExpressiveLead(t, m.n, m.d, 0.064, -0.05, true);
      }
      return;
    }

    // PHASE 5 (24..29s => steps 192..231): Low lateral pull-away + GP Legacy Logo Reveal at 26.25s (step 210)
    if (s === 192) {
      this.playCinematicBoomAndCrash(t, true);
      this.playWarmPad(t, [46, 53, 57, 62], 2.2, 0.075, 1300, 720, 0.88);
      this.playWarmBass(t, 34, 2.0, 0.14, 340);
      this.playExpressiveLead(t, 74, 1.9, 0.052, 0, true);
    } else if (s === 210) {
      // 26.25s -> Logo reveal cadence (D major triumphant chord!)
      this.playCinematicBoomAndCrash(t, true);
      this.playWarmPad(t, [50, 57, 62, 66], 3.8, 0.082, 1450, 560, 0.92);
      this.playWarmBass(t, 38, 3.2, 0.145, 290);
      this.playExpressiveLead(t, 74, 2.4, 0.048, 0, false);
      this.playCinematicPianoNote(t, 74, 2.8, 0.055, -0.2);
      this.playCinematicPianoNote(t + 0.08, 78, 2.7, 0.048, 0.2);
      this.playCinematicPianoNote(t + 0.16, 81, 2.6, 0.045, 0);
    } else if (s === 220) {
      this.playCinematicPianoNote(t, 86, 2.2, 0.044, 0.18);
    }
  }
}
