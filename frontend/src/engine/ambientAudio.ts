import type { OpenWorldController } from './OpenWorldScene';
import { DestinationConfig, SeasonId } from '../types';

/**
 * 纯 Web Audio API 空间环境白噪音与人文氛围音合成引擎（零外部音频死链）
 * 模拟：海浪拍岸潮汐、微风拂林、极地篝火噼啪、以及随地域变化的空灵泛音和弦
 */
export class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private surfGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private chimeTimer: number | null = null;
  private exterior?: GainNode;
  private voices?: GainNode;
  private spray?: GainNode;
  private drizzle?: GainNode;
  private fountainPan?: StereoPannerNode;
  private waves?: GainNode;
  private wet=false;
  private pan?: StereoPannerNode;
  private reflection?: GainNode;
  private tap?: AudioBuffer;
  private wood = false;
  private indoors = false;
  private nextMix = 0;
  private enabled = false;
  private currentBiome: DestinationConfig['biomeType'] = 'parisian_plaza';
  private parisZone: 'plaza' | 'seine' | 'notredame' | 'eiffel' | 'cafe' = 'plaza';
  private nextHornAt = 0;

  public isEnabled(): boolean {
    return this.enabled;
  }

  public toggle(): boolean {
    if (this.enabled) {
      this.stop();
      return false;
    }
    this.start();
    return true;
  }

  public start(): void {
    if (this.enabled) return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    const ctx = this.ctx;
    this.masterGain = ctx.createGain();
    this.masterGain.gain.setValueAtTime(0.001, ctx.currentTime);
    this.masterGain.gain.exponentialRampToValueAtTime(0.28, ctx.currentTime + 1.2);
    this.masterGain.connect(ctx.destination);

    // Generate 4-second pink-noise buffer for ocean surf & wind
    const bufferSize = ctx.sampleRate * 4;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const out = noiseBuffer.getChannelData(0);
    let b0 = 0,
      b1 = 0,
      b2 = 0,
      b3 = 0,
      b4 = 0,
      b5 = 0,
      b6 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.05;
      b6 = white * 0.115926;
    }

    this.exterior = ctx.createGain();
    this.exterior.connect(this.masterGain);
    this.voices = ctx.createGain();
    this.voices.gain.value = 0;
    this.pan = ctx.createStereoPanner();
    this.voices.connect(this.pan).connect(this.masterGain);
    // Staggered vowel resonances and syllable envelopes reuse the same noise buffer.
    for (const [pitch, rate, side] of [
      [330, 3.4, -0.5],
      [635, 4.3, 0.44],
      [1110, 3.75, 0.15],
      [1820, 2.8, -0.25],
    ]) {
      const tone = ctx.createBiquadFilter(),
        src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      src.loop = true;
      tone.type = 'bandpass';
      tone.Q.value = 5;
      tone.frequency.value = pitch;
      const syllables = ctx.createOscillator(),
        depth = ctx.createGain(),
        level = ctx.createGain();
      syllables.frequency.value = rate;
      depth.gain.value = 0.41;
      level.gain.value = 0.54;
      syllables.connect(depth).connect(level.gain);
      const width = ctx.createStereoPanner();
      width.pan.value = side;
      src.connect(tone).connect(level).connect(width).connect(this.voices);
      syllables.start();
      src.start(0, side + 1);
    }
    this.tap = noiseBuffer;
    this.reflection = ctx.createGain();
    this.reflection.gain.value=0;
    // Filter separate sections of the existing buffer. The fountain follows the
    // nearest basin. Rain stays diffuse and is muffled once inside.
    const bed=(frequency:number,rate:number)=>{
      const src=ctx.createBufferSource(), filter=ctx.createBiquadFilter(), gain=ctx.createGain();
      src.buffer=noiseBuffer;
      src.playbackRate.value=rate;
      src.loop=true;
      filter.type='bandpass';
      filter.frequency.value=frequency;
      filter.Q.value=.65;
      gain.gain.value=0;
      src.connect(filter).connect(gain);
      src.start(0,rate);
      return gain;
    };
    this.spray=bed(1520,1.25);
    this.fountainPan=ctx.createStereoPanner();
    this.spray.connect(this.fountainPan).connect(this.exterior);
    this.drizzle=bed(3590,1.73);
    this.drizzle.connect(this.masterGain);
    for (const [seconds, pan] of [
      [0.052, -0.65],
      [0.109, 0.7],
      [0.178, -0.26],
    ]) {
      const delay = ctx.createDelay(0.21),
        width = ctx.createStereoPanner(),
        gain = ctx.createGain();
      delay.delayTime.value = seconds;
      width.pan.value = pan;
      gain.gain.value = 0.42 - seconds * 1.9;
      this.reflection.connect(delay).connect(width).connect(gain).connect(this.masterGain);
    }
    // 1. Ocean surf wave LFO channel
    const surfSrc = ctx.createBufferSource();
    surfSrc.buffer = noiseBuffer;
    surfSrc.loop = true;

    const surfFilter = ctx.createBiquadFilter();
    surfFilter.type = 'lowpass';
    surfFilter.frequency.value = 420;

    this.surfGain = ctx.createGain();
    this.surfGain.gain.value = 0.35;

    // 0.12 Hz wave swell LFO (~8.3s per ocean wave washing ashore)
    const waveLfo = ctx.createOscillator();
    waveLfo.frequency.value = 0.12;
    const waveLfoGain = ctx.createGain();
    waveLfoGain.gain.value = 0.22;
    waveLfo.connect(waveLfoGain);
    waveLfoGain.connect(this.surfGain.gain);
    waveLfo.start();

    const filterLfo = ctx.createOscillator();
    filterLfo.frequency.value = 0.12;
    const filterLfoGain = ctx.createGain();
    filterLfoGain.gain.value = 260;
    filterLfo.connect(filterLfoGain);
    filterLfoGain.connect(surfFilter.frequency);
    filterLfo.start();

    surfSrc.connect(surfFilter);
    surfFilter.connect(this.surfGain);
    this.waves=ctx.createGain();
    this.surfGain.connect(this.waves).connect(this.exterior);
    surfSrc.start();

    // 2. Soft breeze channel
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = noiseBuffer;
    windSrc.loop = true;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 680;
    windFilter.Q.value = 1.8;

    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.14;

    windSrc.connect(windFilter);
    windFilter.connect(this.windGain);
    this.windGain.connect(this.exterior);
    windSrc.start();

    // 3. Delicate regional harmonic bell/pad notes every few seconds
    this.enabled = true;
    this.scheduleNextHarmonic();
  }

  private scheduleNextHarmonic(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const scales: Record<DestinationConfig['biomeType'], number[]> = {
      parisian_plaza: [261.63, 329.63, 392.0, 493.88, 587.33], // Impressionist Cmaj9
      shanghai_metropolis: [261.63, 293.66, 329.63, 392.0, 440.0], // Bund pentatonic jazz
      royal_garden: [293.66, 369.99, 440.0, 554.37, 659.25], // Baroque Dmaj7
      arctic_fjord: [220.0, 261.63, 329.63, 415.3, 493.88], // Ethereal Aurora shimmer
      aegean_cliff: [246.94, 293.66, 369.99, 440.0, 587.33], // Mediterranean warm modal
      fuji_lake: [261.63, 293.66, 349.23, 392.0, 523.25], // Japanese Yo/In pentatonic
      desert_oasis: [220.0, 277.18, 329.63, 415.3, 523.25], // Ancient desert starry mode
      wilderness_coast: [261.63, 329.63, 392.0, 523.25, 659.25], // Pure serene horizon
    };

    const notes = scales[this.currentBiome] || scales.parisian_plaza;
    const now = this.ctx.currentTime;

    if (this.currentBiome === 'parisian_plaza' && !this.indoors) {
      if (this.parisZone === 'notredame') {
        // Deep resonant Notre-Dame cathedral bronze bell overtones
        for (const [f, amp, dur] of [
          [130.81, 0.07, 6.2],
          [261.63, 0.032, 4.4],
          [311.13, 0.018, 3.2],
        ]) {
          const o = this.ctx.createOscillator();
          o.type = 'sine';
          o.frequency.setValueAtTime(f, now);
          const e = this.ctx.createGain();
          e.gain.setValueAtTime(0.0001, now);
          e.gain.exponentialRampToValueAtTime(amp, now + 0.08);
          e.gain.exponentialRampToValueAtTime(0.0001, now + dur);
          o.connect(e).connect(this.exterior!);
          o.start(now);
          o.stop(now + dur + 0.15);
        }
        this.chimeTimer = window.setTimeout(() => this.scheduleNextHarmonic(), 6500 + Math.random() * 4500);
        return;
      }
      if (this.parisZone === 'eiffel') {
        // Crystalline high-altitude sparkle triad on/near Eiffel Tower
        const spark = [783.99, 987.77, 1174.66, 1318.51, 1567.98];
        const f = spark[Math.floor(Math.random() * spark.length)];
        const o = this.ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.setValueAtTime(f, now);
        const e = this.ctx.createGain();
        e.gain.setValueAtTime(0.0001, now);
        e.gain.exponentialRampToValueAtTime(0.028, now + 0.06);
        e.gain.exponentialRampToValueAtTime(0.0001, now + 2.8);
        o.connect(e).connect(this.exterior!);
        o.start(now);
        o.stop(now + 2.9);
        this.chimeTimer = window.setTimeout(() => this.scheduleNextHarmonic(), 2600 + Math.random() * 2400);
        return;
      }
      if (this.parisZone === 'cafe') {
        // Warm nostalgic Parisian musette / accordion-like gentle dyad
        const pairs: [number, number][] = [
          [261.63, 329.63],
          [293.66, 349.23],
          [329.63, 392.0],
          [392.0, 493.88],
        ];
        const [f1, f2] = pairs[Math.floor(Math.random() * pairs.length)];
        for (const f of [f1, f2]) {
          const o = this.ctx.createOscillator();
          o.type = 'triangle';
          o.frequency.setValueAtTime(f, now);
          const flt = this.ctx.createBiquadFilter();
          flt.type = 'lowpass';
          flt.frequency.value = 920;
          const e = this.ctx.createGain();
          e.gain.setValueAtTime(0.0001, now);
          e.gain.exponentialRampToValueAtTime(0.026, now + 0.55);
          e.gain.exponentialRampToValueAtTime(0.0001, now + 3.8);
          o.connect(flt).connect(e).connect(this.exterior!);
          o.start(now);
          o.stop(now + 4.0);
        }
        this.chimeTimer = window.setTimeout(() => this.scheduleNextHarmonic(), 4600 + Math.random() * 3400);
        return;
      }
      if (this.parisZone === 'seine' && now > this.nextHornAt) {
        // Occasional gentle distant Bateau-Mouche ferry horn along the Seine
        this.nextHornAt = now + 22 + Math.random() * 18;
        const o = this.ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(146.83, now);
        const flt = this.ctx.createBiquadFilter();
        flt.type = 'lowpass';
        flt.frequency.value = 340;
        const e = this.ctx.createGain();
        e.gain.setValueAtTime(0.0001, now);
        e.gain.exponentialRampToValueAtTime(0.032, now + 0.35);
        e.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);
        o.connect(flt).connect(e).connect(this.exterior!);
        o.start(now);
        o.stop(now + 2.6);
      }
    }

    const freq = notes[Math.floor(Math.random() * notes.length)];

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(0.065, now + 0.9);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 5.2);

    osc.connect(env);
    env.connect(this.exterior!);
    osc.start(now);
    osc.stop(now + 5.4);

    this.chimeTimer = window.setTimeout(() => this.scheduleNextHarmonic(), 4200 + Math.random() * 3200);
  }

  public updateSpatialMix(
    biome: DestinationConfig['biomeType'],
    distanceToWater: number,
    _season: SeasonId,
    isEarthFlight: boolean,
    paris?: OpenWorldController,
    inside=false
  ): void {
    this.currentBiome = biome;
    if (!this.enabled || !this.ctx || !this.surfGain || !this.windGain) return;

    const now = this.ctx.currentTime;
    const museum = inside ? paris : undefined;
    if (now < this.nextMix && this.indoors === !!museum) return;
    this.nextMix = now + 0.12;
    this.indoors = !!museum;
    this.wet = paris?.weather==='rain';
    this.waves!.gain.setTargetAtTime(paris ? (this.parisZone === 'seine' ? 0.42 : 0) : 1, now, 0.19);
    this.drizzle!.gain.setTargetAtTime(this.wet ? (museum ? .044:.92):0,now,.38);
    let plaza=0;
    if(paris && !museum){
      const {x,y,z,yaw}=paris.viewpoint;
      if (Math.hypot(x - 1278, z - 476) < 280) this.parisZone = 'notredame';
      else if (Math.hypot(x + 2735, z - 1349) < 260 || y > 45) this.parisZone = 'eiffel';
      else if (y < -1.5 || (z > 130 && z < 430 && x > -2800 && x < 1500)) this.parisZone = 'seine';
      else if (x < -400 && x > -3400 && z > -420 && z < 150) this.parisZone = 'cafe';
      else this.parisZone = 'plaza';
      const r=Math.hypot(x,z);
      plaza=1-Math.min(1,Math.max(0,r-40)/32);
      this.fountainPan!.pan.setTargetAtTime(
        Math.max(-1,Math.min(1,(-x*Math.cos(yaw)+z*Math.sin(yaw))/Math.max(5,r))),now,.17);
      this.pan!.pan.setTargetAtTime(0,now,.23);
    }
    this.spray!.gain.setTargetAtTime(plaza*.94*Math.exp(-distanceToWater*.087),now,.27);
    this.exterior!.gain.setTargetAtTime(museum ? 0 : 1, now, 0.18);
    if (museum) {
      const { x, y, z, yaw } = museum.viewpoint;
      const distance = Math.hypot(x, z - 99);
      const crowd = Math.abs(y - 8) < 2 ? Math.max(0, 1 - distance / 19) : 0;
      this.wood = y > 6 && !(x >= 50 && x < 89 && z < 85);
      const pan = (-x * Math.cos(yaw) - (99 - z) * Math.sin(yaw)) / Math.max(3, distance);
      this.pan!.pan.setTargetAtTime(pan * crowd * 0.72, now, 0.2);
      const lobby=y<0 && Math.abs(x)<16 ? Math.max(0,1-Math.abs(z-42)/22):0;
      this.voices!.gain.setTargetAtTime(.28+crowd*.86+lobby*.51,now,.27);
      this.reflection!.gain.setTargetAtTime(this.wood ? 0.48 : y < 0 ? 0.94 : 0.81, now, 0.13);
      return;
    }
    this.reflection!.gain.setTargetAtTime(0,now,.15);
    this.voices!.gain.setTargetAtTime(.39*plaza, now, 0.2);
    if (isEarthFlight) {
      this.surfGain.gain.setTargetAtTime(0.04, now, 0.4);
      this.windGain.gain.setTargetAtTime(0.24, now, 0.4);
    } else {
      const proximity = Math.max(0.12, Math.min(0.65, 1 - distanceToWater / 55));
      this.surfGain.gain.setTargetAtTime(proximity, now, 0.3);
      this.windGain.gain.setTargetAtTime(0.12, now, 0.3);
    }
  }

  public playFootstep(running = false): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // Subtle organic shoe-sole tap on stone/earth
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(running ? 145 : 115, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.055);

    const g = ctx.createGain();
    g.gain.setValueAtTime(running ? 0.11 : 0.065, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.07);
    if ((this.indoors || this.currentBiome==='parisian_plaza') && this.tap) {
      const src = ctx.createBufferSource(),
        filter = ctx.createBiquadFilter(),
        click = ctx.createGain();
      src.buffer = this.tap;
      filter.type = 'bandpass';
      filter.frequency.value = this.indoors ? (this.wood?715:1510) : (this.wet?2570:1070);
      click.gain.setValueAtTime(running ? 0.86 : 0.61, now);
      click.gain.exponentialRampToValueAtTime(0.001, now + 0.073);
      src.connect(filter).connect(click).connect(this.masterGain);
      click.connect(this.reflection!);
      g.connect(this.reflection!);
      src.start(now, Math.random() * 3, 0.08);
    }
  }

  public playShutterClick(): void {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = this.ctx || new AudioCtx();
    if (ctx.state === 'suspended') ctx.resume();
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1400, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.06);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    if (ctx !== this.ctx) osc.onended = () => void ctx.close();
    osc.stop(now + 0.08);
  }

  public stop(): void {
    this.enabled = false;
    if (this.chimeTimer !== null) {
      clearTimeout(this.chimeTimer);
      this.chimeTimer = null;
    }
    const ctx = this.ctx;
    this.ctx = this.masterGain = this.surfGain = this.windGain = null;
    this.voices = this.exterior = this.reflection = this.pan = this.tap = undefined;
    this.waves=this.drizzle=this.spray=this.fountainPan=undefined;
    this.indoors = false;
    this.nextMix = 0;
    if (ctx && ctx.state !== 'closed') void ctx.close();
  }
}
