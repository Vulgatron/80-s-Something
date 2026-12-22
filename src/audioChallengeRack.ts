import type { AudioClipId } from './types';

export interface VisualizerData {
  bars: number[];
  peaks: number[];
}

interface ActiveRackClip {
  id: AudioClipId;
  startTime: number;
  duration: number;
  clipGain: GainNode;
  reverbSend: GainNode;
  delaySend: GainNode;
  sources: Array<{ stop: (when?: number) => void }>;
  nodes: AudioNode[];
  timers: number[];
}

interface VoiceSendOpts {
  pan?: number;
  reverb?: number;
  delay?: number;
  destination?: AudioNode;
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function createReverbImpulse(ctx: AudioContext, durationSec = 2.1, decay = 2.8): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * durationSec);
  const buffer = ctx.createBuffer(2, length, rate);

  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      // Early reflection cluster in first 45ms + smooth damped tail
      const env = Math.pow(1 - t, decay);
      const white = Math.random() * 2 - 1;
      // Simple one-pole lowpass to warm the reverb tail
      const damp = 0.24 + (1 - t) * 0.35;
      lp = lp + damp * (white - lp);
      let sample = lp * env * 0.55;
      if (i < rate * 0.045 && i % (ch === 0 ? 431 : 509) < 8) {
        sample += white * 0.22;
      }
      data[i] = sample;
    }
  }
  return buffer;
}

function createOverdriveCurve(drive: number): Float32Array<ArrayBuffer> {
  const samples = 2048;
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  const k = Math.max(1, drive);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    // Smooth asymmetric tube-like soft clipping
    curve[i] = Math.tanh(x * k) * (1 + 0.08 * x);
  }
  return curve;
}

function createWhiteNoiseBuffer(ctx: AudioContext, seconds = 2.0): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

function createPinkNoiseBuffer(ctx: AudioContext, seconds = 2.0): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
    b6 = white * 0.115926;
  }
  return buffer;
}

export class AudioChallengeRack {
  private boundCtx: AudioContext | null = null;
  private busInput: GainNode | null = null;
  private reverbInput: GainNode | null = null;
  private delayInput: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private freqBins: Uint8Array<ArrayBuffer> | null = null;

  private whiteNoise: AudioBuffer | null = null;
  private pinkNoise: AudioBuffer | null = null;
  private overdriveCurve: Float32Array<ArrayBuffer> | null = null;
  private fuzzCurve: Float32Array<ArrayBuffer> | null = null;

  private activeClip: ActiveRackClip | null = null;
  private smoothBars: number[] = [];
  private peakCaps: number[] = [];

  private ensureRack(ctx: AudioContext, destination: AudioNode): void {
    if (this.boundCtx === ctx && this.busInput) return;

    this.boundCtx = ctx;
    this.whiteNoise = createWhiteNoiseBuffer(ctx, 2.2);
    this.pinkNoise = createPinkNoiseBuffer(ctx, 2.2);
    this.overdriveCurve = createOverdriveCurve(11);
    this.fuzzCurve = createOverdriveCurve(26);

    // Master Challenge Bus: Bus Input -> Warm Shelf EQ -> Studio Compressor -> Analyser -> sfxGain
    const busInput = ctx.createGain();
    busInput.gain.setValueAtTime(0.95, ctx.currentTime);

    const lowShelf = ctx.createBiquadFilter();
    lowShelf.type = 'lowshelf';
    lowShelf.frequency.setValueAtTime(120, ctx.currentTime);
    lowShelf.gain.setValueAtTime(2.6, ctx.currentTime);

    const highShelf = ctx.createBiquadFilter();
    highShelf.type = 'highshelf';
    highShelf.frequency.setValueAtTime(6200, ctx.currentTime);
    highShelf.gain.setValueAtTime(1.8, ctx.currentTime);

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-16, ctx.currentTime);
    compressor.knee.setValueAtTime(14, ctx.currentTime);
    compressor.ratio.setValueAtTime(4.2, ctx.currentTime);
    compressor.attack.setValueAtTime(0.004, ctx.currentTime);
    compressor.release.setValueAtTime(0.14, ctx.currentTime);

    const makeup = ctx.createGain();
    makeup.gain.setValueAtTime(1.18, ctx.currentTime);

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.72;
    analyser.minDecibels = -88;
    analyser.maxDecibels = -18;

    busInput.connect(lowShelf);
    lowShelf.connect(highShelf);
    highShelf.connect(compressor);
    compressor.connect(makeup);
    makeup.connect(analyser);
    analyser.connect(destination);

    // Shared Stereo Algorithmic Reverb Return
    const reverbInput = ctx.createGain();
    reverbInput.gain.setValueAtTime(1.0, ctx.currentTime);
    const convolver = ctx.createConvolver();
    convolver.buffer = createReverbImpulse(ctx, 2.1, 2.7);
    const reverbTone = ctx.createBiquadFilter();
    reverbTone.type = 'lowpass';
    reverbTone.frequency.setValueAtTime(4800, ctx.currentTime);
    const reverbReturn = ctx.createGain();
    reverbReturn.gain.setValueAtTime(0.65, ctx.currentTime);

    reverbInput.connect(convolver);
    convolver.connect(reverbTone);
    reverbTone.connect(reverbReturn);
    reverbReturn.connect(busInput);

    // Shared Stereo Ping-Pong Tape Delay Return
    const delayInput = ctx.createGain();
    delayInput.gain.setValueAtTime(1.0, ctx.currentTime);
    const delayL = ctx.createDelay(1.5);
    const delayR = ctx.createDelay(1.5);
    delayL.delayTime.setValueAtTime(0.28, ctx.currentTime);
    delayR.delayTime.setValueAtTime(0.42, ctx.currentTime);

    const delayFilter = ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.setValueAtTime(2800, ctx.currentTime);

    const fbL = ctx.createGain();
    const fbR = ctx.createGain();
    fbL.gain.setValueAtTime(0.36, ctx.currentTime);
    fbR.gain.setValueAtTime(0.32, ctx.currentTime);

    const delayReturnL = ctx.createGain();
    const delayReturnR = ctx.createGain();
    delayReturnL.gain.setValueAtTime(0.5, ctx.currentTime);
    delayReturnR.gain.setValueAtTime(0.5, ctx.currentTime);

    delayInput.connect(delayFilter);
    delayFilter.connect(delayL);
    delayL.connect(fbL);
    fbL.connect(delayR);
    delayR.connect(fbR);
    fbR.connect(delayL);

    if (typeof ctx.createStereoPanner === 'function') {
      const panL = ctx.createStereoPanner();
      const panR = ctx.createStereoPanner();
      panL.pan.setValueAtTime(-0.68, ctx.currentTime);
      panR.pan.setValueAtTime(0.68, ctx.currentTime);
      delayL.connect(delayReturnL);
      delayReturnL.connect(panL);
      panL.connect(busInput);
      delayR.connect(delayReturnR);
      delayReturnR.connect(panR);
      panR.connect(busInput);
    } else {
      delayL.connect(delayReturnL);
      delayReturnL.connect(busInput);
      delayR.connect(delayReturnR);
      delayReturnR.connect(busInput);
    }

    this.busInput = busInput;
    this.reverbInput = reverbInput;
    this.delayInput = delayInput;
    this.analyser = analyser;
    this.freqBins = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
  }

  public isPlaying(ctx: AudioContext | null): boolean {
    if (!this.activeClip || !ctx) return false;
    return ctx.currentTime < this.activeClip.startTime + this.activeClip.duration;
  }

  public getProgress(ctx: AudioContext | null): number {
    if (!this.activeClip || !ctx) return 0;
    const elapsed = ctx.currentTime - this.activeClip.startTime;
    return Math.max(0, Math.min(1, elapsed / this.activeClip.duration));
  }

  public getVisualizerData(
    barCount: number,
    timeSec: number,
    ctx: AudioContext | null,
    muted: boolean,
  ): VisualizerData {
    if (this.smoothBars.length !== barCount) {
      this.smoothBars = new Array<number>(barCount).fill(0.08);
      this.peakCaps = new Array<number>(barCount).fill(0.1);
    }

    const playing = this.isPlaying(ctx);
    if (playing && !muted && this.analyser && this.freqBins) {
      this.analyser.getByteFrequencyData(this.freqBins);
      const binCount = this.freqBins.length;
      const minBin = 1;
      const maxBin = Math.min(binCount - 1, 96);

      for (let i = 0; i < barCount; i++) {
        const ratio0 = i / barCount;
        const ratio1 = (i + 1) / barCount;
        // Logarithmic frequency distribution across the 18 neon bars
        const lo = Math.floor(minBin * Math.pow(maxBin / minBin, ratio0));
        const hi = Math.max(lo + 1, Math.floor(minBin * Math.pow(maxBin / minBin, ratio1)));

        let sum = 0;
        let peak = 0;
        for (let b = lo; b < hi && b < binCount; b++) {
          const v = this.freqBins[b] / 255;
          sum += v;
          if (v > peak) peak = v;
        }
        const avg = sum / Math.max(1, hi - lo);
        const target = Math.min(1, Math.max(0.06, avg * 0.55 + peak * 0.62));

        // Fast attack, smooth musical release
        const prev = this.smoothBars[i];
        const next = target > prev ? prev + (target - prev) * 0.65 : prev + (target - prev) * 0.24;
        this.smoothBars[i] = next;

        if (next >= this.peakCaps[i]) {
          this.peakCaps[i] = next;
        } else {
          this.peakCaps[i] = Math.max(next, this.peakCaps[i] - 0.018);
        }
      }
    } else {
      for (let i = 0; i < barCount; i++) {
        const idle = 0.08 + 0.045 * Math.sin(timeSec * 3.2 + i * 0.55);
        this.smoothBars[i] = this.smoothBars[i] * 0.86 + idle * 0.14;
        this.peakCaps[i] = Math.max(this.smoothBars[i], this.peakCaps[i] - 0.016);
      }
    }

    return {
      bars: this.smoothBars,
      peaks: this.peakCaps,
    };
  }

  public stop(ctx: AudioContext | null): void {
    const clip = this.activeClip;
    if (!clip) return;
    this.activeClip = null;

    for (const timer of clip.timers) {
      window.clearTimeout(timer);
    }

    const fadeMs = 28;
    if (ctx) {
      const now = ctx.currentTime;
      for (const g of [clip.clipGain, clip.reverbSend, clip.delaySend]) {
        try {
          g.gain.cancelScheduledValues(now);
          g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), now);
          g.gain.linearRampToValueAtTime(0.0001, now + fadeMs / 1000);
        } catch {
          // Ignore already disconnected gain nodes
        }
      }
    }

    window.setTimeout(() => {
      for (const src of clip.sources) {
        try {
          src.stop();
        } catch {
          // Ignore already-stopped nodes
        }
      }
      for (const node of clip.nodes) {
        try {
          node.disconnect();
        } catch {
          // Ignore already-disconnected nodes
        }
      }
    }, fadeMs + 14);
  }

  public play(
    clipId: AudioClipId,
    ctx: AudioContext,
    destination: AudioNode,
    onEnded: () => void,
  ): void {
    this.stop(ctx);
    this.ensureRack(ctx, destination);

    const now = ctx.currentTime + 0.04;
    const sources: Array<{ stop: (when?: number) => void }> = [];
    const nodes: AudioNode[] = [];
    const timers: number[] = [];

    const clipGain = ctx.createGain();
    clipGain.gain.setValueAtTime(0.0001, now);
    clipGain.gain.linearRampToValueAtTime(1.0, now + 0.015);
    clipGain.connect(this.busInput!);

    const reverbSend = ctx.createGain();
    reverbSend.gain.setValueAtTime(1.0, now);
    reverbSend.connect(this.reverbInput!);

    const delaySend = ctx.createGain();
    delaySend.gain.setValueAtTime(1.0, now);
    delaySend.connect(this.delayInput!);

    nodes.push(clipGain, reverbSend, delaySend);

    const routeVoice = (voiceOut: AudioNode, opts: VoiceSendOpts = {}): void => {
      const target = opts.destination ?? clipGain;
      let tail: AudioNode = voiceOut;

      if (opts.pan !== undefined && opts.pan !== 0 && typeof ctx.createStereoPanner === 'function') {
        const panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(Math.max(-1, Math.min(1, opts.pan)), now);
        voiceOut.connect(panner);
        nodes.push(panner);
        tail = panner;
      }

      tail.connect(target);

      if (opts.reverb && opts.reverb > 0) {
        const rGain = ctx.createGain();
        rGain.gain.setValueAtTime(opts.reverb, now);
        tail.connect(rGain);
        rGain.connect(reverbSend);
        nodes.push(rGain);
      }

      if (opts.delay && opts.delay > 0) {
        const dGain = ctx.createGain();
        dGain.gain.setValueAtTime(opts.delay, now);
        tail.connect(dGain);
        dGain.connect(delaySend);
        nodes.push(dGain);
      }
    };

    // ==================== STUDIO INSTRUMENT BUILDERS ====================

    const playFmVoice = (params: {
      freq: number;
      start: number;
      dur: number;
      vol: number;
      carrierType?: OscillatorType;
      modType?: OscillatorType;
      modRatio: number;
      modIndex: number;
      modDecay?: number;
      attack?: number;
      cutoff?: number;
      cutoffPeak?: number;
      pitchSlideFrom?: number;
      pitchSlideSec?: number;
      vibratoHz?: number;
      vibratoCents?: number;
      pan?: number;
      reverb?: number;
      delay?: number;
      destination?: AudioNode;
    }) => {
      const t0 = now + params.start;
      const tEnd = t0 + params.dur;
      const carrier = ctx.createOscillator();
      const mod = ctx.createOscillator();
      const modGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const env = ctx.createGain();

      carrier.type = params.carrierType ?? 'sine';
      mod.type = params.modType ?? 'sine';

      const baseFreq = params.freq;
      if (params.pitchSlideFrom !== undefined) {
        carrier.frequency.setValueAtTime(params.pitchSlideFrom, t0);
        carrier.frequency.exponentialRampToValueAtTime(
          baseFreq,
          t0 + (params.pitchSlideSec ?? 0.045),
        );
      } else {
        carrier.frequency.setValueAtTime(baseFreq, t0);
      }

      mod.frequency.setValueAtTime(baseFreq * params.modRatio, t0);
      const peakMod = baseFreq * params.modIndex;
      modGain.gain.setValueAtTime(Math.max(0.01, peakMod), t0);
      modGain.gain.exponentialRampToValueAtTime(
        Math.max(0.01, peakMod * 0.08),
        t0 + (params.modDecay ?? Math.min(0.25, params.dur * 0.7)),
      );

      if (params.vibratoHz && params.vibratoCents) {
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.frequency.setValueAtTime(params.vibratoHz, t0);
        lfoGain.gain.setValueAtTime(params.vibratoCents, t0);
        lfo.connect(lfoGain);
        lfoGain.connect(carrier.detune);
        lfo.start(t0);
        lfo.stop(tEnd + 0.06);
        sources.push(lfo);
        nodes.push(lfo, lfoGain);
      }

      filter.type = 'lowpass';
      const cutBase = params.cutoff ?? 4200;
      const cutPeak = params.cutoffPeak ?? cutBase;
      filter.frequency.setValueAtTime(cutPeak, t0);
      if (cutPeak !== cutBase) {
        filter.frequency.exponentialRampToValueAtTime(
          Math.max(120, cutBase),
          t0 + Math.min(0.28, params.dur * 0.65),
        );
      }

      const atk = params.attack ?? 0.008;
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(params.vol, t0 + Math.min(atk, params.dur * 0.35));
      env.gain.exponentialRampToValueAtTime(0.0008, tEnd);

      mod.connect(modGain);
      modGain.connect(carrier.frequency);
      carrier.connect(filter);
      filter.connect(env);
      routeVoice(env, params);

      carrier.start(t0);
      mod.start(t0);
      carrier.stop(tEnd + 0.05);
      mod.stop(tEnd + 0.05);
      sources.push(carrier, mod);
      nodes.push(carrier, mod, modGain, filter, env);
    };

    const playSupersaw = (params: {
      freq: number;
      start: number;
      dur: number;
      vol: number;
      wave?: OscillatorType;
      detuneCents?: number;
      attack?: number;
      release?: number;
      cutoffStart?: number;
      cutoffPeak?: number;
      cutoffEnd?: number;
      q?: number;
      pan?: number;
      reverb?: number;
      delay?: number;
      destination?: AudioNode;
    }) => {
      const t0 = now + params.start;
      const rel = params.release ?? 0.08;
      const tEnd = t0 + params.dur + rel;
      const spread = params.detuneCents ?? 12;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.setValueAtTime(params.q ?? 2.2, t0);
      const cStart = params.cutoffStart ?? 1200;
      const cPeak = params.cutoffPeak ?? 4200;
      const cEnd = params.cutoffEnd ?? 1600;
      filter.frequency.setValueAtTime(cStart, t0);
      filter.frequency.exponentialRampToValueAtTime(cPeak, t0 + Math.min(0.14, params.dur * 0.35));
      filter.frequency.exponentialRampToValueAtTime(Math.max(150, cEnd), tEnd);

      const env = ctx.createGain();
      const atk = params.attack ?? 0.015;
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(params.vol, t0 + Math.min(atk, params.dur * 0.45));
      env.gain.setValueAtTime(params.vol * 0.85, Math.max(t0 + atk, t0 + params.dur - 0.03));
      env.gain.exponentialRampToValueAtTime(0.0008, tEnd);

      const detunes = [-spread, 0, spread];
      const pans = [-0.45, 0, 0.45];

      detunes.forEach((dt, idx) => {
        const osc = ctx.createOscillator();
        osc.type = params.wave ?? 'sawtooth';
        osc.frequency.setValueAtTime(params.freq, t0);
        osc.detune.setValueAtTime(dt, t0);

        if (typeof ctx.createStereoPanner === 'function') {
          const p = ctx.createStereoPanner();
          p.pan.setValueAtTime(Math.max(-1, Math.min(1, pans[idx] + (params.pan ?? 0) * 0.5)), t0);
          osc.connect(p);
          p.connect(filter);
          nodes.push(p);
        } else {
          osc.connect(filter);
        }
        osc.start(t0);
        osc.stop(tEnd + 0.04);
        sources.push(osc);
        nodes.push(osc);
      });

      filter.connect(env);
      routeVoice(env, { reverb: params.reverb, delay: params.delay, destination: params.destination });
      nodes.push(filter, env);
    };

    const playGuitarPowerChord = (params: {
      rootFreq: number;
      start: number;
      dur: number;
      vol: number;
      fuzzy?: boolean;
      reverb?: number;
      palmMute?: boolean;
    }) => {
      const t0 = now + params.start;
      const tEnd = t0 + params.dur;
      const notes = [params.rootFreq, params.rootFreq * 1.4983, params.rootFreq * 2];

      // Double-tracked L and R guitar channels
      const sides: Array<{ pan: number; detune: number; delayOffset: number }> = [
        { pan: -0.62, detune: -6, delayOffset: 0 },
        { pan: 0.62, detune: 7, delayOffset: 0.011 },
      ];

      for (const side of sides) {
        const st = t0 + side.delayOffset;
        const preGain = ctx.createGain();
        preGain.gain.setValueAtTime(params.fuzzy ? 1.55 : 1.1, st);

        const shaper = ctx.createWaveShaper();
        shaper.curve = params.fuzzy ? this.fuzzCurve : this.overdriveCurve;
        shaper.oversample = '2x';

        // 4x12 Guitar Cabinet EQ (warm lows + midrange crunch + rolloff above 3.6kHz)
        const cabHp = ctx.createBiquadFilter();
        cabHp.type = 'highpass';
        cabHp.frequency.setValueAtTime(110, st);

        const cabMid = ctx.createBiquadFilter();
        cabMid.type = 'peaking';
        cabMid.frequency.setValueAtTime(params.fuzzy ? 950 : 1450, st);
        cabMid.Q.setValueAtTime(1.2, st);
        cabMid.gain.setValueAtTime(params.fuzzy ? 5.5 : 4.2, st);

        const cabLp = ctx.createBiquadFilter();
        cabLp.type = 'lowpass';
        cabLp.frequency.setValueAtTime(params.palmMute ? 1350 : params.fuzzy ? 3100 : 3800, st);

        const env = ctx.createGain();
        env.gain.setValueAtTime(0.0001, st);
        env.gain.linearRampToValueAtTime(params.vol * 0.42, st + 0.012);
        env.gain.exponentialRampToValueAtTime(
          Math.max(0.001, params.vol * (params.palmMute ? 0.02 : 0.2)),
          tEnd,
        );
        env.gain.exponentialRampToValueAtTime(0.0006, tEnd + 0.06);

        for (const f of notes) {
          const osc = ctx.createOscillator();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(f, st);
          osc.detune.setValueAtTime(side.detune, st);
          osc.connect(preGain);
          osc.start(st);
          osc.stop(tEnd + 0.08);
          sources.push(osc);
          nodes.push(osc);
        }

        preGain.connect(shaper);
        shaper.connect(cabHp);
        cabHp.connect(cabMid);
        cabMid.connect(cabLp);
        cabLp.connect(env);
        routeVoice(env, { pan: side.pan, reverb: params.reverb ?? 0.24 });
        nodes.push(preGain, shaper, cabHp, cabMid, cabLp, env);
      }
    };

    const playCleanChorusGuitar = (params: {
      freq: number;
      start: number;
      dur: number;
      vol: number;
      pan?: number;
      reverb?: number;
    }) => {
      const t0 = now + params.start;
      const tEnd = t0 + params.dur;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(4200, t0);
      filter.frequency.exponentialRampToValueAtTime(1150, tEnd);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(params.vol, t0 + 0.007);
      env.gain.exponentialRampToValueAtTime(0.0008, tEnd);

      // Two slightly detuned voices with gentle chorus LFO
      const chorusLfo = ctx.createOscillator();
      const chorusDepth = ctx.createGain();
      chorusLfo.frequency.setValueAtTime(1.8, t0);
      chorusDepth.gain.setValueAtTime(9, t0);
      chorusLfo.connect(chorusDepth);
      chorusLfo.start(t0);
      chorusLfo.stop(tEnd + 0.04);
      sources.push(chorusLfo);
      nodes.push(chorusLfo, chorusDepth);

      [-7, 7].forEach((dt, idx) => {
        const osc = ctx.createOscillator();
        osc.type = idx === 0 ? 'triangle' : 'sawtooth';
        osc.frequency.setValueAtTime(params.freq, t0);
        osc.detune.setValueAtTime(dt, t0);
        if (idx === 1) {
          chorusDepth.connect(osc.detune);
        }
        const g = ctx.createGain();
        g.gain.setValueAtTime(idx === 0 ? 0.72 : 0.38, t0);
        osc.connect(g);
        g.connect(filter);
        osc.start(t0);
        osc.stop(tEnd + 0.04);
        sources.push(osc);
        nodes.push(osc, g);
      });

      filter.connect(env);
      routeVoice(env, { pan: params.pan ?? 0, reverb: params.reverb ?? 0.38, delay: 0.14 });
      nodes.push(filter, env);
    };

    const playKick = (start: number, vol = 0.42, punchHz = 155, tailSec = 0.24) => {
      const t0 = now + start;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(punchHz, t0);
      osc.frequency.exponentialRampToValueAtTime(46, t0 + 0.065);
      osc.frequency.exponentialRampToValueAtTime(34, t0 + tailSec);

      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(vol, t0 + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0008, t0 + tailSec);

      // Subtle beater click
      const click = ctx.createOscillator();
      const cGain = ctx.createGain();
      click.type = 'triangle';
      click.frequency.setValueAtTime(1600, t0);
      click.frequency.exponentialRampToValueAtTime(220, t0 + 0.018);
      cGain.gain.setValueAtTime(vol * 0.22, t0);
      cGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.02);

      osc.connect(gain);
      click.connect(cGain);
      cGain.connect(gain);
      routeVoice(gain);

      osc.start(t0);
      click.start(t0);
      osc.stop(t0 + tailSec + 0.02);
      click.stop(t0 + 0.025);
      sources.push(osc, click);
      nodes.push(osc, gain, click, cGain);
    };

    const playSnare = (start: number, vol = 0.28, reverb = 0.22, tight = false) => {
      const t0 = now + start;
      const dur = tight ? 0.13 : 0.22;

      // Snare drum body tone
      const body = ctx.createOscillator();
      const bGain = ctx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(215, t0);
      body.frequency.exponentialRampToValueAtTime(122, t0 + 0.08);
      bGain.gain.setValueAtTime(vol * 0.65, t0);
      bGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.11);
      body.connect(bGain);
      routeVoice(bGain, { reverb: reverb * 0.5 });

      // Crisp snare wires noise
      const noise = ctx.createBufferSource();
      noise.buffer = this.whiteNoise;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(1100, t0);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(3400, t0);
      bp.Q.setValueAtTime(0.75, t0);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(vol * 0.9, t0);
      nGain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);

      noise.connect(hp);
      hp.connect(bp);
      bp.connect(nGain);
      routeVoice(nGain, { reverb });

      body.start(t0);
      noise.start(t0);
      body.stop(t0 + 0.13);
      noise.stop(t0 + dur + 0.02);
      sources.push(body, noise);
      nodes.push(body, bGain, noise, hp, bp, nGain);
    };

    const playHat = (start: number, vol = 0.11, open = false, pan = 0.22) => {
      const t0 = now + start;
      const dur = open ? 0.24 : 0.055;
      const noise = ctx.createBufferSource();
      noise.buffer = this.whiteNoise;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(open ? 6400 : 7600, t0);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);

      noise.connect(hp);
      hp.connect(gain);
      routeVoice(gain, { pan, reverb: open ? 0.16 : 0.04 });

      noise.start(t0);
      noise.stop(t0 + dur + 0.02);
      sources.push(noise);
      nodes.push(noise, hp, gain);
    };

    const playClap = (start: number, vol = 0.22, reverb = 0.28) => {
      const t0 = now + start;
      // 3 micro-flammed bursts for authentic 909 clap
      [0, 0.011, 0.023].forEach((offset, idx) => {
        const noise = ctx.createBufferSource();
        noise.buffer = this.whiteNoise;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1650, t0 + offset);
        bp.Q.setValueAtTime(1.1, t0 + offset);
        const gain = ctx.createGain();
        const d = idx === 2 ? 0.16 : 0.025;
        gain.gain.setValueAtTime(vol * (idx === 2 ? 0.9 : 0.6), t0 + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + offset + d);
        noise.connect(bp);
        bp.connect(gain);
        routeVoice(gain, { pan: idx === 0 ? -0.18 : 0.18, reverb });
        noise.start(t0 + offset);
        noise.stop(t0 + offset + d + 0.02);
        sources.push(noise);
        nodes.push(noise, bp, gain);
      });
    };

    const playTom = (start: number, freq: number, vol = 0.28, pan = 0) => {
      const t0 = now + start;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * 1.45, t0);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.72, t0 + 0.18);
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
      osc.connect(gain);
      routeVoice(gain, { pan, reverb: 0.24 });
      osc.start(t0);
      osc.stop(t0 + 0.24);
      sources.push(osc);
      nodes.push(osc, gain);
    };

    const playCrash = (start: number, vol = 0.18, dur = 1.15) => {
      const t0 = now + start;
      const noise = ctx.createBufferSource();
      noise.buffer = this.whiteNoise;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(4200, t0);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      noise.connect(hp);
      hp.connect(gain);
      routeVoice(gain, { pan: -0.25, reverb: 0.45 });
      noise.start(t0);
      noise.stop(t0 + dur + 0.04);
      sources.push(noise);
      nodes.push(noise, hp, gain);
    };

    const playCowbell = (start: number, vol = 0.16, pan = -0.18) => {
      const t0 = now + start;
      // Classic TR-808 dual square-wave cowbell (540 Hz + 800 Hz through resonant bandpass)
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      o1.type = 'square';
      o2.type = 'square';
      o1.frequency.setValueAtTime(540, t0);
      o2.frequency.setValueAtTime(800, t0);

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(980, t0);
      bp.Q.setValueAtTime(2.6, t0);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(vol, t0 + 0.004);
      gain.gain.exponentialRampToValueAtTime(vol * 0.25, t0 + 0.045);
      gain.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.22);

      o1.connect(bp);
      o2.connect(bp);
      bp.connect(gain);
      routeVoice(gain, { pan, reverb: 0.2 });

      o1.start(t0);
      o2.start(t0);
      o1.stop(t0 + 0.24);
      o2.stop(t0 + 0.24);
      sources.push(o1, o2);
      nodes.push(o1, o2, bp, gain);
    };

    // ==================== 10 STUDIO 80s ARRANGEMENTS ====================

    let duration = 5.5;

    switch (clipId) {
      case 'synthpop_new_wave': {
        // 122 BPM 1980s New Wave Synthpop — Juno 16th Arp Bass + Gated-Reverb Snare + Sparkling Chorus Lead & Pads
        duration = 5.6;
        const step = 60 / 122 / 4; // ~0.123s

        // Driving 16th-note Juno/Roland octave synth bassline (Am -> F -> C -> G)
        const bassProg = [
          { root: 45, bars: 1 }, // A2
          { root: 41, bars: 1 }, // F2
          { root: 48, bars: 0.5 }, // C3
          { root: 43, bars: 0.5 }, // G2
        ];
        let stepCursor = 0;
        for (const seg of bassProg) {
          const count = Math.round(seg.bars * 16);
          for (let i = 0; i < count; i++) {
            const s = stepCursor + i;
            if (s >= 44) break;
            const octaveJump = i % 2 === 1 ? 12 : 0;
            playFmVoice({
              freq: midiToFreq(seg.root + octaveJump),
              start: s * step,
              dur: step * 0.86,
              vol: octaveJump ? 0.22 : 0.27,
              carrierType: 'sawtooth',
              modType: 'sine',
              modRatio: 1,
              modIndex: 0.9,
              cutoff: octaveJump ? 2100 : 1450,
              cutoffPeak: 3600,
              reverb: 0.12,
            });
          }
          stepCursor += count;
        }

        // Lush wide 80s chorus synth pads
        const padChords: Array<[number, number[], number]> = [
          [0, [57, 60, 64, 69], 1.9],
          [16, [53, 57, 60, 65], 1.9],
          [32, [60, 64, 67, 72], 0.95],
          [40, [55, 59, 62, 67], 0.95],
        ];
        for (const [s, chord, d] of padChords) {
          chord.forEach((m, i) => {
            playSupersaw({
              freq: midiToFreq(m),
              start: s * step,
              dur: d,
              vol: 0.068,
              detuneCents: 15,
              attack: 0.14,
              release: 0.28,
              cutoffStart: 850,
              cutoffPeak: 2800,
              cutoffEnd: 1300,
              pan: (i - 1.5) * 0.34,
              reverb: 0.48,
            });
          });
        }

        // Bright catchy new-wave synth hook
        const hook: Array<[number, number, number]> = [
          [0, 76, 2], [2, 79, 2], [4, 81, 3], [8, 79, 2], [10, 76, 2], [12, 74, 3.5],
          [16, 72, 2], [18, 76, 2], [20, 77, 3], [24, 76, 2], [26, 72, 2], [28, 74, 3.5],
          [32, 76, 2], [34, 79, 2], [36, 84, 3.5], [40, 83, 2], [42, 79, 4.5],
        ];
        for (const [s, m, len] of hook) {
          playSupersaw({
            freq: midiToFreq(m),
            start: s * step,
            dur: len * step * 0.92,
            vol: 0.145,
            detuneCents: 12,
            attack: 0.012,
            cutoffStart: 1900,
            cutoffPeak: 5800,
            cutoffEnd: 2800,
            reverb: 0.38,
            delay: 0.24,
          });
        }

        // Classic 80s LinnDrum / gated-reverb snare groove
        for (let s = 0; s < 44; s++) {
          const m16 = s % 16;
          if (m16 === 0 || m16 === 8 || m16 === 10) playKick(s * step, 0.42, 155, 0.2);
          if (m16 === 4 || m16 === 12) {
            playSnare(s * step, 0.34, 0.52, false);
            playClap(s * step, 0.16, 0.36);
          }
          if (s % 2 === 0) playHat(s * step, m16 % 4 === 2 ? 0.11 : 0.075, m16 === 14, 0.26);
        }
        playCrash(0, 0.16, 0.95);
        playCrash(32 * step, 0.16, 0.95);
        break;
      }

      case 'arcade_8bit_chiptune': {
        // 148 BPM Authentic 1980s 8-Bit NES/Arcade Chiptune — Square Pulse Lead + Fast Chord Arps + Triangle Bass + Noise Drums
        duration = 5.6;
        const step = 60 / 148 / 4; // ~0.101s

        // Bright heroic C-major 8-bit adventure melody
        const lead: Array<[number, number, number]> = [
          [0, 72, 2], [2, 76, 2], [4, 79, 2], [6, 84, 3],
          [9, 83, 1.5], [10.5, 79, 1.5], [12, 76, 2], [14, 74, 2],
          [16, 76, 2], [18, 79, 2], [20, 81, 2], [22, 84, 2],
          [24, 86, 3], [27, 84, 1.5], [28.5, 79, 2], [31, 76, 1.5],
          [32, 79, 2], [34, 81, 2], [36, 83, 2], [38, 84, 2.5],
          [41, 86, 1.5], [42.5, 88, 2], [45, 86, 1.5], [47, 84, 5],
        ];
        for (const [s, m, len] of lead) {
          const f = midiToFreq(m);
          playFmVoice({
            freq: f,
            start: s * step,
            dur: len * step * 0.92,
            vol: 0.17,
            carrierType: 'square',
            modType: 'sine',
            modRatio: 2,
            modIndex: 0.45,
            modDecay: 0.08,
            cutoff: 5200,
            vibratoHz: len >= 2.5 ? 6.5 : 0,
            vibratoCents: len >= 2.5 ? 18 : 0,
            pan: -0.14,
            reverb: 0.14,
            delay: 0.1,
          });
          // Classic 8-bit companion pulse harmony a fifth/octave below
          playFmVoice({
            freq: f * 0.5,
            start: s * step,
            dur: len * step * 0.88,
            vol: 0.075,
            carrierType: 'square',
            modRatio: 1,
            modIndex: 0.15,
            cutoff: 3000,
            pan: 0.2,
            reverb: 0.1,
          });
        }

        // Bouncy NES triangle bass + shimmering 8-bit 16th-note arpeggio chords
        const prog = [
          { root: 48, arp: [60, 64, 67, 72] }, // C
          { root: 43, arp: [59, 62, 67, 71] }, // G
          { root: 45, arp: [60, 64, 69, 72] }, // Am
          { root: 41, arp: [60, 65, 69, 72] }, // F
          { root: 43, arp: [59, 62, 67, 74] }, // G
          { root: 48, arp: [60, 64, 67, 72] }, // C
        ];
        for (let bar = 0; bar < 6; bar++) {
          const p = prog[bar];
          const bStep = bar * 8;
          for (let sub = 0; sub < 8; sub++) {
            const gs = bStep + sub;
            if (gs > 50) break;
            const arpNote = p.arp[sub % p.arp.length];
            playFmVoice({
              freq: midiToFreq(arpNote),
              start: gs * step,
              dur: step * 0.82,
              vol: 0.075,
              carrierType: 'square',
              modRatio: 2,
              modIndex: 0.25,
              cutoff: 3600,
              pan: sub % 2 === 0 ? -0.52 : 0.52,
              reverb: 0.12,
            });
            if (sub % 2 === 0) {
              const bassMidi = sub === 2 ? p.root + 7 : sub === 6 ? p.root + 12 : p.root;
              playFmVoice({
                freq: midiToFreq(bassMidi),
                start: gs * step,
                dur: step * 1.65,
                vol: 0.27,
                carrierType: 'triangle',
                modRatio: 1,
                modIndex: 0.2,
                cutoff: 1400,
              });
            }
          }
        }

        // Crisp 8-bit noise percussion + classic arcade tom cascade
        for (let s = 0; s < 48; s++) {
          const m8 = s % 8;
          if (s >= 42 && s <= 46) {
            const tomFreqs = [340, 290, 240, 195, 155];
            playTom(s * step, tomFreqs[s - 42], 0.25, ((s - 44) / 2) * 0.55);
            continue;
          }
          if (m8 === 0 || m8 === 5) playKick(s * step, 0.34, 150, 0.16);
          if (m8 === 4) playSnare(s * step, 0.22, 0.14, true);
          if (s % 2 === 1) playHat(s * step, 0.08, false, 0.28);
        }
        playKick(47 * step, 0.4, 155, 0.24);
        playCrash(47 * step, 0.16, 0.85);
        break;
      }

      case 'miami_synth_cop': {
        // 114 BPM 1980s Neon Detective Synthwave — Driving Synth Bass + Dramatic FM Brass Stabs + Chorused Electric Guitar + Gated Toms
        duration = 5.6;
        const step = 60 / 114 / 4; // ~0.1316s

        // Driving palm-muted analog synth bass pulse in D minor (Dm -> Bb -> C -> Dm)
        const bassRoots = [38, 38, 34, 36, 38];
        for (let s = 0; s < 40; s++) {
          const root = bassRoots[Math.min(bassRoots.length - 1, Math.floor(s / 8))];
          const accent = s % 4 === 0;
          playFmVoice({
            freq: midiToFreq(s % 2 === 1 ? root + 12 : root),
            start: s * step,
            dur: step * 0.88,
            vol: accent ? 0.28 : 0.21,
            carrierType: 'sawtooth',
            modRatio: 1,
            modIndex: 1.1,
            cutoff: accent ? 2200 : 1400,
            cutoffPeak: 3200,
            reverb: 0.14,
          });
        }

        // Dramatic stereo 80s FM brass stabs
        const brassHits: Array<[number, number[], number]> = [
          [0, [50, 57, 62, 65], 0.48],
          [6, [50, 57, 62, 65], 0.28],
          [16, [46, 53, 58, 62], 0.48],
          [24, [48, 55, 60, 64], 0.48],
          [32, [50, 57, 62, 65], 0.65],
        ];
        for (const [s, chord, d] of brassHits) {
          chord.forEach((m, i) => {
            playFmVoice({
              freq: midiToFreq(m),
              start: s * step,
              dur: d,
              vol: 0.105,
              carrierType: 'sawtooth',
              modType: 'sine',
              modRatio: 2,
              modIndex: 2.6,
              modDecay: 0.11,
              attack: 0.018,
              cutoff: 3000,
              cutoffPeak: 5400,
              pan: (i - 1.5) * 0.3,
              reverb: 0.45,
              delay: 0.22,
            });
          });
        }

        // Shimmering chorused electric guitar detective motif
        const guitarLead: Array<[number, number, number]> = [
          [2, 69, 0.34], [4, 72, 0.32], [8, 74, 0.48], [12, 72, 0.36],
          [14, 69, 0.36], [18, 65, 0.36], [20, 69, 0.38], [22, 70, 0.36],
          [26, 72, 0.42], [29, 74, 0.45], [34, 76, 0.44], [36, 74, 0.72],
        ];
        for (const [s, m, d] of guitarLead) {
          playCleanChorusGuitar({
            freq: midiToFreq(m),
            start: s * step,
            dur: d,
            vol: 0.23,
            pan: 0.16,
            reverb: 0.48,
          });
        }

        // Punchy Simmons-style gated drums + iconic descending neon tom fill!
        for (let s = 0; s < 40; s++) {
          if (s >= 28 && s <= 31) {
            playTom(s * step, 310 - (s - 28) * 48, 0.3, ((s - 29.5) / 2) * 0.65);
            continue;
          }
          const m16 = s % 16;
          if (m16 === 0 || m16 === 6 || m16 === 10) playKick(s * step, 0.42, 150, 0.22);
          if (m16 === 4 || m16 === 12) playSnare(s * step, 0.34, 0.56, false);
          if (s % 2 === 0) playHat(s * step, 0.095, m16 === 14, -0.25);
        }
        playCrash(0, 0.18, 1.0);
        playCrash(32 * step, 0.2, 1.05);
        break;
      }

      case 'hair_metal_arena': {
        // 132 BPM 1980s Glam / Arena Hair Metal — Overdriven Power Chords + Soaring Synth/Guitar Anthem Hook + Huge Stadium Drums
        duration = 5.6;
        const step = 60 / 132 / 4; // ~0.1136s

        // Driving arena rock palm-muted + open power chords (E5 -> C5 -> D5 -> E5)
        const riff: Array<[number, number, number, boolean]> = [
          [0, 40, 0.42, false],
          [4, 40, 0.2, true],
          [6, 40, 0.2, true],
          [8, 43, 0.34, false],
          [12, 45, 0.38, false],
          [16, 48, 0.46, false],
          [20, 48, 0.22, true],
          [22, 48, 0.22, true],
          [24, 50, 0.48, false],
          [28, 47, 0.36, false],
          [32, 40, 0.46, false],
          [36, 43, 0.36, false],
          [40, 45, 0.38, false],
          [44, 40, 0.85, false],
        ];
        for (const [s, m, d, mute] of riff) {
          playGuitarPowerChord({
            rootFreq: midiToFreq(m),
            start: s * step,
            dur: d,
            vol: 0.31,
            fuzzy: false,
            palmMute: mute,
            reverb: 0.34,
          });
          // Driving arena rock bass doubling root
          playFmVoice({
            freq: midiToFreq(m - 12),
            start: s * step,
            dur: d,
            vol: 0.24,
            carrierType: 'sawtooth',
            modRatio: 1,
            modIndex: 1.4,
            cutoff: 1050,
          });
        }

        // Soaring high glam-metal synth/lead harmonic hook
        const arenaHook: Array<[number, number, number]> = [
          [0, 76, 2.5], [3, 79, 2.5], [6, 81, 2.5], [9, 79, 2], [12, 76, 3.5],
          [16, 72, 2.5], [19, 76, 2.5], [22, 79, 3], [26, 74, 4.5],
          [32, 76, 2], [34, 79, 2], [36, 81, 2], [38, 83, 2.5], [41, 86, 2.5], [44, 88, 6.5],
        ];
        for (const [s, m, len] of arenaHook) {
          playSupersaw({
            freq: midiToFreq(m),
            start: s * step,
            dur: len * step * 0.94,
            vol: 0.145,
            detuneCents: 13,
            attack: 0.012,
            cutoffStart: 1800,
            cutoffPeak: 6200,
            cutoffEnd: 3000,
            reverb: 0.42,
            delay: 0.2,
          });
        }

        // Big hair-metal stadium drums + crashing arena tom fill
        for (let s = 0; s < 44; s++) {
          if (s >= 40) {
            playTom(s * step, 330 - (s - 40) * 48, 0.3, ((s - 41.5) / 2) * 0.65);
            continue;
          }
          const m8 = s % 8;
          if (m8 === 0 || m8 === 3 || m8 === 6) playKick(s * step, 0.45, 160, 0.22);
          if (m8 === 4) playSnare(s * step, 0.36, 0.48, false);
          if (s % 2 === 0) playHat(s * step, 0.12, true, 0.25);
        }
        playCrash(0, 0.22, 1.15);
        playCrash(16 * step, 0.18, 1.0);
        playCrash(32 * step, 0.2, 1.05);
        playKick(44 * step, 0.48, 165, 0.3);
        playCrash(44 * step, 0.25, 1.2);
        break;
      }

      case 'sitcom_synth_funk': {
        // 116 BPM Prime-Time 1980s Family Sitcom — Shimmering DX7 Electric Piano + Slapped FM Synth Bass + Warm Synth Brass
        duration = 5.5;
        const step = 60 / 116 / 4; // ~0.1293s

        // Funky 80s DX7 slapped FM synth bass in E Dorian/Mixolydian
        const bassLine: Array<[number, number, number, boolean]> = [
          [0, 40, 2, false], [3, 40, 1, false], [4, 52, 1.5, true], [6, 47, 1.5, false],
          [8, 50, 1.5, true], [10, 45, 2, false], [13, 47, 1.5, false], [15, 50, 1, true],
          [16, 40, 2, false], [19, 43, 1.2, false], [20, 55, 1.5, true], [22, 52, 1.5, true],
          [24, 47, 2, false], [27, 45, 1.5, false], [29, 43, 1.5, false], [31, 47, 1, true],
          [32, 40, 2, false], [35, 52, 1.5, true], [37, 50, 1.5, true], [39, 47, 1.8, false],
        ];
        for (const [s, midi, len, isPop] of bassLine) {
          playFmVoice({
            freq: midiToFreq(midi),
            start: s * step,
            dur: len * step * 0.94,
            vol: isPop ? 0.29 : 0.33,
            carrierType: 'triangle',
            modType: 'sine',
            modRatio: isPop ? 3.0 : 2.0,
            modIndex: isPop ? 5.4 : 3.4,
            modDecay: isPop ? 0.08 : 0.12,
            cutoff: isPop ? 4200 : 2400,
            cutoffPeak: isPop ? 6000 : 3800,
            pitchSlideFrom: isPop ? midiToFreq(midi + 1.4) : midiToFreq(midi - 0.8),
            pitchSlideSec: 0.025,
            reverb: 0.14,
          });
        }

        // Shimmering 1980s Yamaha DX7 bell-tine electric piano chords
        const dxChords: Array<[number, number[], number]> = [
          [0, [59, 62, 66, 69], 0.85],
          [8, [59, 62, 67, 71], 0.72],
          [16, [61, 64, 67, 71], 0.85],
          [24, [59, 62, 66, 69], 0.72],
          [32, [61, 64, 69, 73], 0.78],
          [38, [64, 68, 71, 76], 0.95],
        ];
        for (const [s, chord, d] of dxChords) {
          chord.forEach((m, i) => {
            playFmVoice({
              freq: midiToFreq(m),
              start: s * step,
              dur: d,
              vol: 0.088,
              carrierType: 'sine',
              modType: 'sine',
              modRatio: 14,
              modIndex: 0.72,
              modDecay: 0.12,
              attack: 0.008,
              cutoff: 4800,
              pan: (i - 1.5) * 0.28,
              reverb: 0.34,
            });
          });
        }

        // Warm cheerful 80s sitcom synth brass stabs
        const brassChords: Array<[number, number[], number]> = [
          [6, [64, 67, 71, 76], 0.32],
          [22, [61, 64, 67, 71], 0.34],
          [30, [62, 66, 69, 74], 0.28],
          [38, [64, 68, 71, 76], 0.62],
        ];
        for (const [s, chord, d] of brassChords) {
          chord.forEach((m, i) => {
            playSupersaw({
              freq: midiToFreq(m),
              start: s * step,
              dur: d,
              vol: 0.085,
              detuneCents: 10,
              attack: 0.022,
              cutoffStart: 750,
              cutoffPeak: 3800,
              cutoffEnd: 1800,
              pan: (i - 1.5) * 0.28,
              reverb: 0.36,
            });
          });
        }

        // Upbeat 80s prime-time sitcom drum groove
        for (let s = 0; s < 40; s++) {
          const swing = s % 2 === 1 ? 0.011 : 0;
          const t = s * step + swing;
          const m16 = s % 16;
          if (m16 === 0 || m16 === 6 || m16 === 10) playKick(t, 0.38, 145, 0.2);
          if (m16 === 4 || m16 === 12) {
            playSnare(t, 0.26, 0.24, true);
            if (m16 === 12) playClap(t, 0.14, 0.24);
          }
          if (s % 2 === 0 || m16 === 15) playHat(t, m16 === 14 ? 0.11 : 0.075, m16 === 14, 0.24);
        }
        playCrash(38 * step, 0.15, 0.9);
        break;
      }

      case 'saturday_80s_cartoon': {
        // 152 BPM 1980s Saturday Morning Action Cartoon — Electric Guitar Power Chords + Heroic Synth-Brass Lead + Cascading Stadium Toms
        duration = 5.6;
        const step = 60 / 152 / 4; // ~0.0987s

        // Driving heroic rock guitar power chords (Dm -> Bb -> C -> Dm -> Bb -> C -> A5 -> D5!)
        const guitarHits: Array<[number, number, number, boolean]> = [
          [0, 50, 0.36, false],
          [4, 50, 0.22, true],
          [6, 50, 0.22, true],
          [8, 46, 0.42, false],
          [12, 48, 0.38, false],
          [16, 50, 0.42, false],
          [20, 50, 0.22, true],
          [22, 50, 0.22, true],
          [24, 46, 0.42, false],
          [28, 48, 0.42, false],
          [32, 46, 0.38, false],
          [36, 48, 0.38, false],
          [40, 45, 0.52, false],
          [46, 50, 0.92, false],
        ];
        for (const [s, midi, d, mute] of guitarHits) {
          playGuitarPowerChord({
            rootFreq: midiToFreq(midi),
            start: s * step,
            dur: d,
            vol: 0.26,
            fuzzy: false,
            palmMute: mute,
            reverb: 0.28,
          });
        }

        // Soaring 80s action-hero synth/brass theme melody
        const heroLead: Array<[number, number, number]> = [
          [0, 62, 2], [2, 62, 1.8], [4, 65, 2], [6, 67, 2],
          [8, 69, 3.5], [12, 67, 2], [14, 65, 2],
          [16, 69, 2], [18, 72, 2.5], [21, 74, 3.5],
          [25, 72, 2], [27, 74, 2.5], [30, 72, 2],
          [32, 70, 2.5], [35, 72, 2.5], [38, 74, 2.5],
          [41, 76, 4.5], [46, 74, 8.5],
        ];
        for (const [s, m, len] of heroLead) {
          playSupersaw({
            freq: midiToFreq(m),
            start: s * step,
            dur: len * step * 0.94,
            vol: 0.16,
            detuneCents: 11,
            attack: 0.015,
            cutoffStart: 1600,
            cutoffPeak: 5400,
            cutoffEnd: 2600,
            reverb: 0.36,
            delay: 0.16,
          });
        }

        // Driving 80s cartoon action drums + cascading tom fill into finale crash!
        for (let s = 0; s < 46; s++) {
          if (s >= 42) {
            playTom(s * step, 320 - (s - 42) * 45, 0.28, ((s - 43.5) / 2) * 0.6);
            continue;
          }
          const m8 = s % 8;
          if (m8 === 0 || m8 === 3 || m8 === 6) playKick(s * step, 0.42, 160, 0.2);
          if (m8 === 4) playSnare(s * step, 0.32, 0.36, false);
          if (s % 2 === 0) playHat(s * step, 0.1, m8 === 6, 0.28);
        }
        playCrash(0, 0.18, 1.0);
        playCrash(16 * step, 0.16, 0.9);
        playKick(46 * step, 0.46, 165, 0.3);
        playCrash(46 * step, 0.24, 1.1);
        break;
      }

      case 'electro_breakdance': {
        // 118 BPM 1980s TR-808 Electro-Funk Breakdance — Booming 808 Sub-Kicks + Metallic 808 Cowbell + Claps + Robotic Synth Stabs
        duration = 5.6;
        const step = 60 / 118 / 4; // ~0.1271s

        // Authentic TR-808 electro breakbeat pattern (42 steps)
        const cowbellPattern = new Set([0, 2, 3, 6, 8, 10, 11, 14]);
        for (let s = 0; s < 42; s++) {
          const m16 = s % 16;
          // Long booming TR-808 sub-kick on syncopated electro hits!
          if (m16 === 0 || m16 === 6 || m16 === 10 || (s >= 16 && m16 === 14)) {
            playKick(s * step, 0.5, 118, 0.42);
          }
          if (m16 === 4 || m16 === 12) {
            playClap(s * step, 0.26, 0.32);
            playSnare(s * step, 0.22, 0.18, true);
          }
          if (cowbellPattern.has(m16)) {
            playCowbell(s * step, m16 === 0 || m16 === 8 ? 0.18 : 0.13, m16 % 2 === 0 ? -0.22 : 0.22);
          }
          playHat(s * step, s % 2 === 0 ? 0.085 : 0.055, m16 === 14, 0.3);
        }

        // Bouncy robotic Minimoog/electro funk bassline in F minor
        const electroBass: Array<[number, number, number]> = [
          [0, 41, 1.8], [3, 41, 1], [6, 44, 1.6], [8, 46, 1.6], [10, 48, 1.8], [13, 46, 1.5],
          [16, 41, 1.8], [19, 44, 1.2], [22, 46, 1.6], [24, 48, 1.8], [26, 51, 1.8], [30, 48, 1.5],
          [32, 41, 1.8], [35, 44, 1.2], [38, 46, 1.6], [40, 41, 3.0],
        ];
        for (const [s, m, len] of electroBass) {
          playFmVoice({
            freq: midiToFreq(m),
            start: s * step,
            dur: len * step * 0.9,
            vol: 0.28,
            carrierType: 'sawtooth',
            modType: 'sine',
            modRatio: 2,
            modIndex: 2.2,
            modDecay: 0.08,
            cutoff: 2200,
            cutoffPeak: 4400,
            reverb: 0.14,
          });
        }

        // Robotic vocoder-style FM synth chord stabs + laser zap accents
        const roboStabs: Array<[number, number[], number]> = [
          [0, [65, 68, 72, 75], 0.24],
          [8, [65, 68, 72, 77], 0.28],
          [16, [63, 67, 70, 75], 0.24],
          [24, [65, 68, 72, 77], 0.3],
          [32, [65, 68, 72, 77], 0.26],
          [38, [67, 70, 74, 79], 0.24],
          [40, [65, 68, 72, 77], 0.56],
        ];
        for (const [s, chord, d] of roboStabs) {
          chord.forEach((m, i) => {
            playFmVoice({
              freq: midiToFreq(m),
              start: s * step,
              dur: d,
              vol: 0.095,
              carrierType: 'square',
              modType: 'sawtooth',
              modRatio: 3,
              modIndex: 2.4,
              modDecay: 0.09,
              cutoff: 3600,
              pan: (i - 1.5) * 0.3,
              reverb: 0.28,
              delay: 0.16,
            });
          });
        }
        // Classic 80s electro synth laser pitch-drop zap!
        [14, 30].forEach((s) => {
          playFmVoice({
            freq: 260,
            start: s * step,
            dur: 0.22,
            vol: 0.2,
            carrierType: 'sine',
            modRatio: 2,
            modIndex: 1.5,
            pitchSlideFrom: 2200,
            pitchSlideSec: 0.18,
            reverb: 0.24,
            delay: 0.2,
          });
        });
        break;
      }

      case 'home_computer_load': {
        // 5.5s Authentic 1980s Home Computer Boot & Cassette Loader — BIOS Beep + Floppy Seek Ticks + FSK Cassette Data Warbles + READY Chime!
        duration = 5.5;

        // Lo-fi 80s internal piezo/CRT monitor speaker filter
        const spkHp = ctx.createBiquadFilter();
        spkHp.type = 'highpass';
        spkHp.frequency.setValueAtTime(340, now);
        const spkLp = ctx.createBiquadFilter();
        spkLp.type = 'lowpass';
        spkLp.frequency.setValueAtTime(4200, now);
        const spkPeak = ctx.createBiquadFilter();
        spkPeak.type = 'peaking';
        spkPeak.frequency.setValueAtTime(1950, now);
        spkPeak.Q.setValueAtTime(1.5, now);
        spkPeak.gain.setValueAtTime(4.0, now);

        spkHp.connect(spkLp);
        spkLp.connect(spkPeak);
        routeVoice(spkPeak, { reverb: 0.12 });
        nodes.push(spkHp, spkLp, spkPeak);

        const addBeep = (type: OscillatorType, freq: number, st: number, d: number, vol: number) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = type;
          osc.frequency.setValueAtTime(freq, now + st);
          g.gain.setValueAtTime(0.0001, now + st);
          g.gain.linearRampToValueAtTime(vol, now + st + 0.004);
          g.gain.setValueAtTime(vol, now + st + Math.max(0.006, d - 0.006));
          g.gain.linearRampToValueAtTime(0.0001, now + st + d);
          osc.connect(g);
          g.connect(spkHp);
          osc.start(now + st);
          osc.stop(now + st + d + 0.02);
          sources.push(osc);
          nodes.push(osc, g);
        };

        // 1. Crisp 1980s BIOS Power-On Self-Test (POST) Beep (1000 Hz square wave)
        addBeep('square', 1000, 0.08, 0.24, 0.22);

        // 2. Mechanical 5.25" floppy drive stepper-motor seek clicks ("GRR-KAK-KAK!")
        const seekTimes = [0.46, 0.54, 0.62, 0.72, 0.8, 0.88, 0.98, 1.06];
        seekTimes.forEach((st, idx) => {
          addBeep('sawtooth', idx % 2 === 0 ? 185 : 240, st, 0.045, 0.24);
          playHat(st, 0.07, false, idx % 2 === 0 ? -0.15 : 0.15);
        });

        // 3. Cassette tape leader pilot tone (2000 Hz steady whistle)
        addBeep('square', 2000, 1.28, 0.72, 0.14);

        // 4. Iconic 80s Datasette / Spectrum / C64 FSK alternating dual-tone data stream!
        const fskBlocks: Array<[number, number, number, number]> = [
          [2.04, 1200, 2400, 0.42],
          [2.5, 2400, 1200, 0.36],
          [2.9, 1450, 2900, 0.48],
          [3.42, 1200, 2400, 0.44],
          [3.9, 1750, 2600, 0.38],
        ];
        for (const [st, fA, fB, blockDur] of fskBlocks) {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'square';
          const stepCount = Math.floor(blockDur / 0.024);
          for (let i = 0; i < stepCount; i++) {
            const bitFreq = (i * 7 + Math.floor(st * 10)) % 3 === 0 ? fA : fB;
            osc.frequency.setValueAtTime(bitFreq, now + st + i * 0.024);
          }
          g.gain.setValueAtTime(0.0001, now + st);
          g.gain.linearRampToValueAtTime(0.16, now + st + 0.01);
          g.gain.setValueAtTime(0.16, now + st + blockDur - 0.012);
          g.gain.linearRampToValueAtTime(0.0001, now + st + blockDur);
          osc.connect(g);
          g.connect(spkHp);
          osc.start(now + st);
          osc.stop(now + st + blockDur + 0.02);
          sources.push(osc);
          nodes.push(osc, g);
        }

        // Subtle cassette tape hiss bed under data stream
        const hiss = ctx.createBufferSource();
        hiss.buffer = this.pinkNoise;
        const hissGain = ctx.createGain();
        hissGain.gain.setValueAtTime(0.0001, now + 1.25);
        hissGain.gain.linearRampToValueAtTime(0.12, now + 1.35);
        hissGain.gain.setValueAtTime(0.11, now + 4.25);
        hissGain.gain.exponentialRampToValueAtTime(0.0008, now + 4.4);
        hiss.connect(hissGain);
        hissGain.connect(spkHp);
        hiss.start(now + 1.25);
        hiss.stop(now + 4.45);
        sources.push(hiss);
        nodes.push(hiss, hissGain);

        // 5. Triumphant 8-bit "READY." chime arpeggio!
        const readyNotes = [523.25, 659.25, 783.99, 1046.5];
        readyNotes.forEach((f, i) => {
          playFmVoice({
            freq: f,
            start: 4.48 + i * 0.11,
            dur: i === readyNotes.length - 1 ? 0.56 : 0.18,
            vol: 0.18,
            carrierType: 'square',
            modRatio: 2,
            modIndex: 0.5,
            cutoff: 4800,
            reverb: 0.25,
            delay: 0.14,
          });
        });
        break;
      }

      case 'scifi_analog_mystery': {
        // 5.7s 1980s Analog Sci-Fi Horror / Mystery — Pulsing 16th-Note Moog Bass Arpeggio + Dark Sweeping Pads + Haunting Vibrato Synth Lead
        duration = 5.7;
        const step = 0.145; // Hypnotic ~103 BPM 16th pulse

        // Iconic pulsing analog Moog 16th-note minor-7th arpeggio (C2 - E2 - G2 - B2 - C3 - B2 - G2 - E2)
        const arpPattern = [36, 40, 43, 47, 48, 47, 43, 40];
        for (let s = 0; s < 36; s++) {
          const midi = arpPattern[s % arpPattern.length];
          // Slowly open and close the analog resonant filter across the clip
          const sweepPhase = Math.sin((s / 36) * Math.PI);
          const cutoff = 520 + sweepPhase * 1950;
          playFmVoice({
            freq: midiToFreq(midi),
            start: s * step,
            dur: step * 0.92,
            vol: 0.23,
            carrierType: 'sawtooth',
            modRatio: 1,
            modIndex: 0.7,
            cutoff,
            cutoffPeak: cutoff * 1.45,
            pan: (s % 2 === 0 ? -1 : 1) * 0.14,
            reverb: 0.34,
            delay: 0.18,
          });
        }

        // Lush ominous dark analog synth pads (Cmaj7/Am suspense swell)
        const pads: Array<[number, number[], number]> = [
          [0.0, [48, 55, 59, 64], 2.85],
          [2.7, [45, 52, 57, 60, 64], 2.9],
        ];
        for (const [st, chord, d] of pads) {
          chord.forEach((m, idx) => {
            playSupersaw({
              freq: midiToFreq(m),
              start: st,
              dur: d,
              vol: 0.064,
              wave: idx === 0 ? 'triangle' : 'sawtooth',
              detuneCents: 15,
              attack: 0.48,
              release: 0.45,
              cutoffStart: 380,
              cutoffPeak: 1480,
              cutoffEnd: 460,
              q: 3.6,
              pan: (idx - 2) * 0.32,
              reverb: 0.75,
            });
          });
        }

        // Haunting eerie analog vibrato lead into stereo ping-pong tape delay
        const eerieLead: Array<[number, number, number]> = [
          [0.55, 76, 0.75],
          [1.42, 79, 0.65],
          [2.18, 75, 0.72],
          [3.02, 72, 0.85],
          [4.0, 71, 1.35],
        ];
        for (const [st, m, d] of eerieLead) {
          playFmVoice({
            freq: midiToFreq(m),
            start: st,
            dur: d,
            vol: 0.18,
            carrierType: 'triangle',
            modType: 'sine',
            modRatio: 2,
            modIndex: 0.35,
            attack: 0.06,
            vibratoHz: 5.5,
            vibratoCents: 24,
            cutoff: 3800,
            pan: -0.08,
            reverb: 0.66,
            delay: 0.54,
          });
        }

        // Deep heartbeat sub-kick pulse
        for (let b = 0; b < 9; b++) {
          playKick(b * step * 4, 0.28, 92, 0.4);
        }
        break;
      }

      case 'power_ballad_prom': {
        // 84 BPM 1980s Slow-Dance Prom Power Ballad — Crystalline DX7 Electric Piano + Lush Chorus Strings + Dramatic Gated Snare + Soaring Lead
        duration = 5.6;
        const beat = 60 / 84; // ~0.714s
        const step = beat / 4; // ~0.1786s

        // Lush wide 80s chorus string pad (G -> D/F# -> Em -> C)
        const balladPads: Array<[number, number[], number]> = [
          [0, [43, 55, 59, 62, 67], beat * 2.1],
          [8, [42, 54, 57, 62, 66], beat * 2.1],
          [16, [40, 52, 55, 59, 64], beat * 2.1],
          [24, [36, 48, 55, 60, 64], beat * 2.4],
        ];
        for (const [s, chord, d] of balladPads) {
          chord.forEach((m, i) => {
            playSupersaw({
              freq: midiToFreq(m),
              start: s * step,
              dur: d,
              vol: 0.062,
              wave: i === 0 ? 'triangle' : 'sawtooth',
              detuneCents: 16,
              attack: 0.24,
              release: 0.42,
              cutoffStart: 700,
              cutoffPeak: 2400,
              cutoffEnd: 1100,
              pan: (i - 2) * 0.34,
              reverb: 0.72,
            });
          });
        }

        // Iconic crystalline Yamaha DX7 electric piano broken-chord ballad arpeggios
        const dxArps: Array<[number, number]> = [
          [0, 55], [1, 59], [2, 62], [3, 67], [4, 71], [5, 67], [6, 62], [7, 59],
          [8, 54], [9, 57], [10, 62], [11, 66], [12, 69], [13, 66], [14, 62], [15, 57],
          [16, 52], [17, 55], [18, 59], [19, 64], [20, 67], [21, 64], [22, 59], [23, 55],
          [24, 48], [25, 55], [26, 60], [27, 64], [28, 67], [29, 72], [30, 67],
        ];
        for (const [s, m] of dxArps) {
          playFmVoice({
            freq: midiToFreq(m),
            start: s * step,
            dur: step * 3.4,
            vol: 0.135,
            carrierType: 'sine',
            modType: 'sine',
            modRatio: 14,
            modIndex: 0.78,
            modDecay: 0.14,
            attack: 0.008,
            cutoff: 5200,
            pan: ((s % 4) - 1.5) * 0.24,
            reverb: 0.58,
            delay: 0.26,
          });
        }

        // Soaring sentimental prom ballad lead melody
        const balladLead: Array<[number, number, number]> = [
          [2, 74, 3.5], [6, 76, 2], [8, 78, 4.5], [13, 76, 2.5],
          [16, 74, 3.5], [20, 71, 3.5], [24, 72, 6.5],
        ];
        for (const [s, m, len] of balladLead) {
          playFmVoice({
            freq: midiToFreq(m),
            start: s * step,
            dur: len * step * 0.95,
            vol: 0.16,
            carrierType: 'triangle',
            modType: 'sine',
            modRatio: 2,
            modIndex: 0.5,
            attack: 0.04,
            vibratoHz: 5.4,
            vibratoCents: 20,
            cutoff: 4400,
            reverb: 0.65,
            delay: 0.3,
          });
        }

        // Dramatic slow 80s power-ballad drums: big stadium kick + HUGE gated-reverb snare & tom swell!
        playKick(0, 0.42, 130, 0.34);
        playCrash(0, 0.16, 1.25);
        playSnare(4 * step, 0.34, 0.68, false);
        playKick(8 * step, 0.42, 130, 0.34);
        playSnare(12 * step, 0.34, 0.68, false);
        playKick(16 * step, 0.42, 130, 0.34);
        playSnare(20 * step, 0.36, 0.72, false);
        // Emotional 3-tom power ballad turnaround into final crash!
        playTom(21.5 * step, 250, 0.28, -0.45);
        playTom(22.5 * step, 195, 0.3, 0);
        playTom(23.5 * step, 145, 0.32, 0.45);
        playKick(24 * step, 0.46, 135, 0.38);
        playCrash(24 * step, 0.22, 1.35);
        break;
      }
    }

    const endTimer = window.setTimeout(() => {
      if (this.activeClip && this.activeClip.id === clipId) {
        this.activeClip = null;
        onEnded();
      }
    }, Math.ceil(duration * 1000) + 120);
    timers.push(endTimer);

    this.activeClip = {
      id: clipId,
      startTime: now,
      duration,
      clipGain,
      reverbSend,
      delaySend,
      sources,
      nodes,
      timers,
    };
  }
}
