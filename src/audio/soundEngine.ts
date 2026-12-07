import { loadMutedPreference, saveMutedPreference } from '../utils/storage';

/**
 * Monopoli Nusantara — Edisi Kolektor
 * Procedural Studio Foley & Acoustic Physical-Modeling Audio Engine
 *
 * Crafted around physical tabletop materials:
 *  - Ivory dice tumbling on cushioned saddle leather
 *  - Weighted pewter & ceramic pawns tapping solid walnut wood
 *  - Heavy 400gsm cotton cardstock & Rupiah banknotes
 *  - Rosewood auctioneer gavel & iron jail bolt
 *  - Subtle Indonesian bronze Gamelan (Saron / Gender / Gong Ageng) harmonic resonance
 *  - Shared stereo warm wood-gallery room convolution reverb + master studio compressor
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryBus: GainNode | null = null;
  private wetBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted: boolean = loadMutedPreference();

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      // Master Studio Bus: DynamicsCompressor -> Master Gain -> Destination
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-14, ctx.currentTime);
      compressor.knee.setValueAtTime(18, ctx.currentTime);
      compressor.ratio.setValueAtTime(4, ctx.currentTime);
      compressor.attack.setValueAtTime(0.004, ctx.currentTime);
      compressor.release.setValueAtTime(0.16, ctx.currentTime);

      const master = ctx.createGain();
      master.gain.setValueAtTime(0.88, ctx.currentTime);

      const dry = ctx.createGain();
      dry.gain.setValueAtTime(0.86, ctx.currentTime);

      const wet = ctx.createGain();
      wet.gain.setValueAtTime(0.28, ctx.currentTime);

      const convolver = ctx.createConvolver();
      convolver.buffer = this.createWarmRoomIR(ctx, 0.92, 2.8);

      const reverbTone = ctx.createBiquadFilter();
      reverbTone.type = 'lowpass';
      reverbTone.frequency.setValueAtTime(3900, ctx.currentTime);

      dry.connect(compressor);
      wet.connect(convolver);
      convolver.connect(reverbTone);
      reverbTone.connect(compressor);

      compressor.connect(master);
      master.connect(ctx.destination);

      this.dryBus = dry;
      this.wetBus = wet;
      this.masterGain = master;
      this.noiseBuffer = this.createNoiseBuffer(ctx, 1.5);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  /** Synthesizes a warm architectural teak-and-limestone gallery stereo room impulse response */
  private createWarmRoomIR(ctx: AudioContext, durationSec: number, decay: number): AudioBuffer {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * durationSec);
    const ir = ctx.createBuffer(2, length, rate);

    const earlyReflections = [
      { ms: 11, amp: 0.42 },
      { ms: 23, amp: 0.28 },
      { ms: 37, amp: 0.2 },
      { ms: 54, amp: 0.14 },
    ];

    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      let prev = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const white = Math.random() * 2 - 1;
        // Gentle one-pole lowpass damping for warm wood acoustics
        prev = prev * 0.62 + white * 0.38;
        const env = Math.pow(1 - t, decay) * (1 - Math.exp(-i / (rate * 0.008)));
        data[i] = prev * env * 0.45;
      }
      // Stamp crisp early room reflections slightly offset L/R for spatial depth
      for (const ref of earlyReflections) {
        const idx = Math.floor(((ref.ms + ch * 2.3) / 1000) * rate);
        if (idx < length) {
          data[idx] += (Math.random() > 0.5 ? 1 : -1) * ref.amp;
        }
      }
    }
    return ir;
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  /** Route a node cleanly into stereo panner -> dry + wet studio room buses */
  private routeOut(ctx: AudioContext, source: AudioNode, pan = 0, wetSend = 0.35) {
    if (!this.dryBus || !this.wetBus) return;
    let output: AudioNode = source;

    if (typeof ctx.createStereoPanner === 'function' && pan !== 0) {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.9, Math.min(0.9, pan)), ctx.currentTime);
      source.connect(panner);
      output = panner;
    }

    output.connect(this.dryBus);
    if (wetSend > 0) {
      const send = ctx.createGain();
      send.gain.setValueAtTime(wetSend, ctx.currentTime);
      output.connect(send);
      send.connect(this.wetBus);
    }
  }

  /** Filtered noise burst for foley (paper slide, leather impact, wood transient, dice click) */
  private playNoiseBurst(opts: {
    delay?: number;
    duration: number;
    filterType?: BiquadFilterType;
    freqStart: number;
    freqEnd?: number;
    q?: number;
    volume: number;
    attack?: number;
    pan?: number;
    wet?: number;
  }) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime + (opts.delay ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const randomOffset = Math.random() * 0.8;

    const filter = ctx.createBiquadFilter();
    filter.type = opts.filterType ?? 'bandpass';
    filter.frequency.setValueAtTime(opts.freqStart, now);
    if (opts.freqEnd && opts.freqEnd !== opts.freqStart) {
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(40, opts.freqEnd),
        now + opts.duration
      );
    }
    filter.Q.setValueAtTime(opts.q ?? 2.2, now);

    const gain = ctx.createGain();
    const atk = opts.attack ?? 0.004;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(opts.volume, now + atk);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);

    src.connect(filter);
    filter.connect(gain);
    this.routeOut(ctx, gain, opts.pan ?? 0, opts.wet ?? 0.28);

    src.start(now, randomOffset, opts.duration + 0.03);
  }

  /** Resonant woody/leather body knock (pitched modal cavity + soft transient) */
  private playWoodKnock(opts: {
    delay?: number;
    bodyFreq: number;
    dropFreq?: number;
    duration?: number;
    volume?: number;
    pan?: number;
    wet?: number;
    crispness?: number;
  }) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + (opts.delay ?? 0);
    const dur = opts.duration ?? 0.085;
    const vol = opts.volume ?? 0.22;

    // Resonant wood cavity fundamental
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(opts.bodyFreq, now);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(45, opts.dropFreq ?? opts.bodyFreq * 0.62),
      now + dur
    );

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(opts.bodyFreq * 3.2, now);
    lp.frequency.exponentialRampToValueAtTime(opts.bodyFreq * 1.1, now + dur);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.0025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(lp);
    lp.connect(gain);
    this.routeOut(ctx, gain, opts.pan ?? 0, opts.wet ?? 0.32);

    osc.start(now);
    osc.stop(now + dur + 0.02);

    // Contact click transient
    this.playNoiseBurst({
      delay: opts.delay ?? 0,
      duration: 0.018,
      filterType: 'bandpass',
      freqStart: opts.bodyFreq * 4.2,
      q: 2.6,
      volume: vol * (opts.crispness ?? 0.55),
      attack: 0.001,
      pan: opts.pan ?? 0,
      wet: (opts.wet ?? 0.32) * 0.7,
    });
  }

  /**
   * Physically-modeled Indonesian Bronze Metallophone (Saron / Gender / Bonang)
   * Uses authentic inharmonic bronze bar overtones + subtle paired-detune "ombak" shimmer.
   */
  private playBronzeNote(opts: {
    freq: number;
    delay?: number;
    duration?: number;
    volume?: number;
    pan?: number;
    wet?: number;
    brightness?: number;
  }) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + (opts.delay ?? 0);
    const dur = opts.duration ?? 0.75;
    const vol = opts.volume ?? 0.14;
    const bright = opts.brightness ?? 1.0;

    // Bronze metallophone partials: paired fundamental (pengisep/pengumbang ombak) + 2.756x + 5.404x
    const partials: Array<{ ratio: number; detuneHz: number; amp: number; decayMul: number }> = [
      { ratio: 1.0, detuneHz: -0.9, amp: 0.55, decayMul: 1.0 },
      { ratio: 1.0, detuneHz: 0.9, amp: 0.52, decayMul: 0.96 },
      { ratio: 2.0, detuneHz: 0, amp: 0.16 * bright, decayMul: 0.55 },
      { ratio: 2.756, detuneHz: 1.4, amp: 0.14 * bright, decayMul: 0.36 },
      { ratio: 5.404, detuneHz: -1.8, amp: 0.05 * bright, decayMul: 0.16 },
    ];

    const masterNote = ctx.createGain();
    masterNote.gain.setValueAtTime(1, now);
    this.routeOut(ctx, masterNote, opts.pan ?? 0, opts.wet ?? 0.48);

    for (const p of partials) {
      const f = opts.freq * p.ratio + p.detuneHz;
      if (f > 11000) continue;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);

      const pDur = Math.max(0.05, dur * p.decayMul);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(vol * p.amp, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, now + pDur);

      osc.connect(g);
      g.connect(masterNote);

      osc.start(now);
      osc.stop(now + pDur + 0.03);
    }

    // Soft padded mallet strike transient
    this.playNoiseBurst({
      delay: opts.delay ?? 0,
      duration: 0.016,
      filterType: 'bandpass',
      freqStart: Math.min(4800, opts.freq * 3.1),
      q: 3.0,
      volume: vol * 0.28,
      attack: 0.001,
      pan: opts.pan ?? 0,
      wet: 0.22,
    });
  }

  /** Deep resonant Indonesian Gong (Kempul / Gong Ageng) with characteristic slow ombak swell */
  private playGong(opts: { freq: number; delay?: number; duration?: number; volume?: number }) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + (opts.delay ?? 0);
    const dur = opts.duration ?? 2.0;
    const vol = opts.volume ?? 0.18;

    const masterGong = ctx.createGain();
    masterGong.gain.setValueAtTime(1, now);
    this.routeOut(ctx, masterGong, 0, 0.58);

    // Paired low fundamental creates authentic Indonesian gong acoustic pulsation ("ombak")
    const tones = [
      { f: opts.freq, amp: 0.62, d: dur },
      { f: opts.freq + 1.65, amp: 0.55, d: dur * 0.95 },
      { f: opts.freq * 1.498, amp: 0.22, d: dur * 0.65 },
      { f: opts.freq * 2.12, amp: 0.12, d: dur * 0.42 },
      { f: opts.freq * 3.18, amp: 0.06, d: dur * 0.22 },
    ];

    for (const t of tones) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(t.f * 1.012, now);
      osc.frequency.exponentialRampToValueAtTime(t.f, now + 0.18);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(vol * t.amp, now + 0.032);
      g.gain.exponentialRampToValueAtTime(0.0001, now + t.d);

      osc.connect(g);
      g.connect(masterGong);
      osc.start(now);
      osc.stop(now + t.d + 0.05);
    }

    // Soft felt-mallet thump on bronze boss
    this.playNoiseBurst({
      delay: opts.delay ?? 0,
      duration: 0.075,
      filterType: 'lowpass',
      freqStart: 420,
      q: 1.0,
      volume: vol * 0.55,
      attack: 0.008,
      wet: 0.4,
    });
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    saveMutedPreference(mute);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.88, this.ctx.currentTime, 0.02);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    if (!this.muted) {
      this.playUiClick();
    }
    return this.muted;
  }

  // ============================================================================
  // PUBLIC GAMEPLAY & TACTILE UI SOUND EFFECTS
  // ============================================================================

  /** Subtle mechanical Leica/wooden-bead click for refined UI interactions */
  public playUiClick(): void {
    this.playWoodKnock({
      bodyFreq: 680 + (Math.random() - 0.5) * 40,
      dropFreq: 420,
      duration: 0.028,
      volume: 0.065,
      wet: 0.12,
      crispness: 0.45,
    });
  }

  /** Soft cardstock & porcelain tap when inspecting a 3D city tile */
  public playTileSelect(): void {
    this.playWoodKnock({
      bodyFreq: 520,
      dropFreq: 340,
      duration: 0.042,
      volume: 0.09,
      wet: 0.2,
      crispness: 0.4,
    });
    this.playNoiseBurst({
      delay: 0.006,
      duration: 0.038,
      filterType: 'bandpass',
      freqStart: 2400,
      freqEnd: 3400,
      q: 1.6,
      volume: 0.035,
      wet: 0.16,
    });
  }

  /** Ivory dice shaking in hand & tumbling across the cushioned saddle-leather tray */
  public playDiceRoll(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    // 1. Subtle leather/hand release swoosh
    this.playNoiseBurst({
      delay: 0,
      duration: 0.065,
      filterType: 'bandpass',
      freqStart: 950,
      freqEnd: 2100,
      q: 1.4,
      volume: 0.065,
      attack: 0.01,
      wet: 0.2,
    });

    // 2. Realistic decelerating dual-die bounces (ivory click + damped leather thud)
    const schedule = [
      { t: 0.045, v: 0.95, pan: -0.24 },
      { t: 0.072, v: 0.85, pan: 0.22 },
      { t: 0.135, v: 0.82, pan: -0.18 },
      { t: 0.178, v: 0.72, pan: 0.25 },
      { t: 0.245, v: 0.62, pan: -0.2 },
      { t: 0.298, v: 0.52, pan: 0.18 },
      { t: 0.372, v: 0.42, pan: -0.15 },
      { t: 0.445, v: 0.32, pan: 0.15 },
      { t: 0.535, v: 0.22, pan: -0.12 },
      { t: 0.605, v: 0.16, pan: 0.12 },
    ];

    for (const hit of schedule) {
      const jitter = (Math.random() - 0.5) * 0.012;
      const d = Math.max(0.01, hit.t + jitter);

      // Damped saddle-leather tray cushion thud
      this.playWoodKnock({
        delay: d,
        bodyFreq: 165 + Math.random() * 55,
        dropFreq: 95,
        duration: 0.048,
        volume: 0.14 * hit.v,
        pan: hit.pan,
        wet: 0.24,
        crispness: 0.35,
      });

      // Crisp ivory-on-ivory / bone modal clack
      const ivoryFreq = 2250 + Math.random() * 950;
      this.playNoiseBurst({
        delay: d,
        duration: 0.016,
        filterType: 'bandpass',
        freqStart: ivoryFreq,
        q: 5.5,
        volume: 0.16 * hit.v,
        attack: 0.001,
        pan: hit.pan,
        wet: 0.26,
      });
    }
  }

  /** Weighted pewter & enameled ceramic pawn tapping onto the solid walnut board */
  public playPawnHop(stepIndex = 0): void {
    const pelogSteps = [1.0, 1.06, 1.12, 1.19, 1.26, 1.33];
    const ratio = pelogSteps[stepIndex % pelogSteps.length];
    const jitter = 0.97 + Math.random() * 0.06;
    const pan = ((stepIndex % 5) - 2) * 0.08;

    // Solid walnut wood table resonance
    this.playWoodKnock({
      bodyFreq: 275 * ratio * jitter,
      dropFreq: 145 * ratio,
      duration: 0.065,
      volume: 0.19,
      pan,
      wet: 0.34,
      crispness: 0.45,
    });

    // Subtle weighted pewter/ceramic ring overtone
    this.playBronzeNote({
      freq: 1320 * ratio * jitter,
      duration: 0.075,
      volume: 0.022,
      pan,
      wet: 0.25,
      brightness: 0.45,
    });
  }

  /** Crisp Rupiah banknote rustle + warm shimmering Javanese bronze chime */
  public playCashGain(): void {
    // Banknote crisp paper flick
    this.playNoiseBurst({
      delay: 0,
      duration: 0.055,
      filterType: 'bandpass',
      freqStart: 3200,
      freqEnd: 5400,
      q: 1.5,
      volume: 0.055,
      attack: 0.006,
      pan: -0.15,
      wet: 0.18,
    });

    // Warm resonant Pelog/Major bronze triad (D5 -> A5 -> D6)
    this.playBronzeNote({ freq: 587.33, delay: 0.02, duration: 0.42, volume: 0.11, pan: -0.14 });
    this.playBronzeNote({ freq: 880.0, delay: 0.095, duration: 0.52, volume: 0.12, pan: 0.05 });
    this.playBronzeNote({ freq: 1174.66, delay: 0.175, duration: 0.72, volume: 0.11, pan: 0.18 });
  }

  /** Soft paper payment slide + dignified muted marimba/wood cadence */
  public playCashPay(): void {
    this.playNoiseBurst({
      delay: 0,
      duration: 0.07,
      filterType: 'bandpass',
      freqStart: 2800,
      freqEnd: 1700,
      q: 1.3,
      volume: 0.055,
      attack: 0.008,
      pan: 0.15,
      wet: 0.18,
    });
    this.playWoodKnock({
      delay: 0.02,
      bodyFreq: 310,
      dropFreq: 210,
      duration: 0.075,
      volume: 0.13,
      pan: 0.1,
    });
    this.playBronzeNote({
      freq: 440.0,
      delay: 0.03,
      duration: 0.34,
      volume: 0.085,
      brightness: 0.55,
      pan: 0.12,
    });
    this.playBronzeNote({
      freq: 329.63,
      delay: 0.12,
      duration: 0.46,
      volume: 0.085,
      brightness: 0.45,
      pan: -0.08,
    });
  }

  /** Brass wax-seal deed stamp + noble Collector's Bonang acquisition chord */
  public playPropertyBuy(): void {
    // Crisp deed stamp thump
    this.playWoodKnock({
      delay: 0,
      bodyFreq: 190,
      dropFreq: 95,
      duration: 0.09,
      volume: 0.22,
      wet: 0.3,
      crispness: 0.65,
    });

    // Prestigious bronze arpeggio (D5 · F#5 · A5 · D6)
    const chord = [
      { f: 587.33, d: 0.04, pan: -0.22 },
      { f: 739.99, d: 0.105, pan: -0.07 },
      { f: 880.0, d: 0.17, pan: 0.08 },
      { f: 1174.66, d: 0.24, pan: 0.22 },
    ];
    for (const n of chord) {
      this.playBronzeNote({
        freq: n.f,
        delay: n.d,
        duration: 0.85,
        volume: 0.125,
        pan: n.pan,
        wet: 0.52,
      });
    }
  }

  /** Heavy 400gsm cotton tarot card sliding off brass tray & snapping face-up */
  public playCardFlip(): void {
    // Card sliding off stack
    this.playNoiseBurst({
      delay: 0,
      duration: 0.13,
      filterType: 'bandpass',
      freqStart: 1200,
      freqEnd: 3800,
      q: 1.5,
      volume: 0.1,
      attack: 0.018,
      pan: -0.2,
      wet: 0.25,
    });
    // Crisp heavyweight cardstock snap
    this.playNoiseBurst({
      delay: 0.12,
      duration: 0.032,
      filterType: 'bandpass',
      freqStart: 2700,
      freqEnd: 1900,
      q: 2.2,
      volume: 0.13,
      attack: 0.002,
      pan: 0.18,
      wet: 0.24,
    });
    // Subtle mysterious shimmer note
    this.playBronzeNote({
      freq: 783.99,
      delay: 0.13,
      duration: 0.48,
      volume: 0.07,
      pan: 0.12,
      brightness: 0.7,
    });
  }

  /** Master teakwood placement of Rumah Joglo / Grand Hotel + warm harmonic settle */
  public playBuild(): void {
    this.playWoodKnock({
      delay: 0,
      bodyFreq: 250,
      dropFreq: 165,
      duration: 0.085,
      volume: 0.24,
      pan: -0.1,
      wet: 0.35,
      crispness: 0.6,
    });
    this.playWoodKnock({
      delay: 0.095,
      bodyFreq: 350,
      dropFreq: 230,
      duration: 0.08,
      volume: 0.2,
      pan: 0.1,
      wet: 0.35,
      crispness: 0.55,
    });
    this.playBronzeNote({
      freq: 523.25,
      delay: 0.13,
      duration: 0.48,
      volume: 0.1,
      pan: -0.08,
    });
    this.playBronzeNote({
      freq: 783.99,
      delay: 0.2,
      duration: 0.62,
      volume: 0.11,
      pan: 0.1,
    });
  }

  /** Weighted brass mortgage seal stamp onto deed paper */
  public playStamp(): void {
    this.playWoodKnock({
      delay: 0,
      bodyFreq: 135,
      dropFreq: 64,
      duration: 0.13,
      volume: 0.28,
      wet: 0.38,
      crispness: 0.75,
    });
    this.playNoiseBurst({
      delay: 0.008,
      duration: 0.045,
      filterType: 'lowpass',
      freqStart: 1200,
      volume: 0.14,
      attack: 0.002,
      wet: 0.3,
    });
  }

  /** Heavy iron latch bolt + solemn Indonesian Gong Kempul (zero cartoon sirens!) */
  public playJail(): void {
    // Iron bolt sliding & latching shut
    this.playNoiseBurst({
      delay: 0,
      duration: 0.12,
      filterType: 'bandpass',
      freqStart: 2200,
      freqEnd: 950,
      q: 4.5,
      volume: 0.14,
      attack: 0.005,
      wet: 0.35,
    });
    this.playWoodKnock({
      delay: 0.11,
      bodyFreq: 185,
      dropFreq: 88,
      duration: 0.12,
      volume: 0.26,
      wet: 0.42,
      crispness: 0.85,
    });
    // Resonant low Kempul bronze strike
    this.playGong({ freq: 110.0, delay: 0.14, duration: 1.65, volume: 0.17 });
  }

  /** Authentic carved rosewood auctioneer gavel double-strike on wooden soundblock */
  public playGavel(): void {
    // Primary crisp hardwood strike
    this.playWoodKnock({
      delay: 0,
      bodyFreq: 410,
      dropFreq: 215,
      duration: 0.075,
      volume: 0.25,
      pan: -0.06,
      wet: 0.42,
      crispness: 0.9,
    });
    // Resonant second tap
    this.playWoodKnock({
      delay: 0.135,
      bodyFreq: 375,
      dropFreq: 195,
      duration: 0.09,
      volume: 0.28,
      pan: 0.06,
      wet: 0.46,
      crispness: 0.95,
    });
  }

  /** Two-way deed exchange across the walnut table + poised bronze resolution */
  public playTrade(): void {
    this.playNoiseBurst({
      delay: 0,
      duration: 0.09,
      filterType: 'bandpass',
      freqStart: 1600,
      freqEnd: 3100,
      q: 1.5,
      volume: 0.07,
      pan: -0.35,
      wet: 0.22,
    });
    this.playNoiseBurst({
      delay: 0.1,
      duration: 0.09,
      filterType: 'bandpass',
      freqStart: 1800,
      freqEnd: 3300,
      q: 1.5,
      volume: 0.07,
      pan: 0.35,
      wet: 0.22,
    });
    this.playBronzeNote({ freq: 523.25, delay: 0.12, duration: 0.55, volume: 0.1, pan: -0.15 });
    this.playBronzeNote({ freq: 659.25, delay: 0.2, duration: 0.65, volume: 0.11, pan: 0.0 });
    this.playBronzeNote({ freq: 783.99, delay: 0.28, duration: 0.8, volume: 0.11, pan: 0.15 });
  }

  /** Solemn Gong Ageng + muted descending heritage cadence */
  public playBankrupt(): void {
    this.playGong({ freq: 73.42, delay: 0, duration: 2.3, volume: 0.22 });
    this.playBronzeNote({
      freq: 349.23,
      delay: 0.08,
      duration: 0.55,
      volume: 0.1,
      brightness: 0.5,
      pan: -0.12,
    });
    this.playBronzeNote({
      freq: 329.63,
      delay: 0.3,
      duration: 0.6,
      volume: 0.095,
      brightness: 0.45,
      pan: 0,
    });
    this.playBronzeNote({
      freq: 293.66,
      delay: 0.54,
      duration: 1.15,
      volume: 0.1,
      brightness: 0.4,
      pan: 0.12,
    });
  }

  /** Regal Nusantara Gamelan-inspired Collector's Victory Fanfare */
  public playVictory(): void {
    // Deep ceremonial Gong Ageng foundation
    this.playGong({ freq: 146.83, delay: 0, duration: 2.8, volume: 0.19 });

    // Noble ascending Nusantara bronze motif (D5 · E5 · F#5 · A5 · B5 · D6)
    const melody = [
      { f: 587.33, t: 0.04, dur: 0.65, pan: -0.25 },
      { f: 659.25, t: 0.15, dur: 0.65, pan: -0.15 },
      { f: 739.99, t: 0.26, dur: 0.7, pan: -0.05 },
      { f: 880.0, t: 0.38, dur: 0.85, pan: 0.08 },
      { f: 987.77, t: 0.52, dur: 0.85, pan: 0.18 },
      { f: 1174.66, t: 0.68, dur: 1.85, pan: 0.0 },
    ];
    for (const n of melody) {
      this.playBronzeNote({
        freq: n.f,
        delay: n.t,
        duration: n.dur,
        volume: 0.125,
        pan: n.pan,
        wet: 0.56,
        brightness: 1.1,
      });
    }
    // Warm final harmony chord shimmer
    this.playBronzeNote({ freq: 587.33, delay: 0.68, duration: 1.75, volume: 0.09, pan: -0.28, wet: 0.58 });
    this.playBronzeNote({ freq: 880.0, delay: 0.72, duration: 1.75, volume: 0.09, pan: 0.28, wet: 0.58 });
  }
}

export const soundEngine = new SoundEngine();
