// GTA-inspired Procedural City Radio Wheel + Vehicle/Firework SFX (100% Web Audio API, zero dead external URLs).

export type RadioStationId = 'off' | 'chanson' | 'lofi' | 'classical' | 'shanghai' | 'synth';

export interface RadioStationInfo {
  id: RadioStationId;
  name: string;
  subtitle: string;
  freq: string;
  accent: string;
}

export const RADIO_STATIONS: RadioStationInfo[] = [
  { id: 'off', name: '关闭电台', subtitle: '仅保留环境声', freq: 'OFF', accent: '#94a3b8' },
  { id: 'chanson', name: '蒙马特香颂', subtitle: 'Radio Montmartre · 手风琴华尔兹', freq: '91.4 FM', accent: '#f59e0b' },
  { id: 'lofi', name: '塞纳咖啡 Lo-Fi', subtitle: 'Café Chill · 慵懒电钢节拍', freq: '96.8 FM', accent: '#38bdf8' },
  { id: 'classical', name: '卢浮宫交响', subtitle: 'Classique Louvre · 弦乐柔板', freq: '101.2 FM', accent: '#e2c07d' },
  { id: 'shanghai', name: '百乐门爵士', subtitle: 'Bund Jazz 1930 · 外滩摇摆', freq: '104.6 FM', accent: '#fb7185' },
  { id: 'synth', name: '午夜兜风电音', subtitle: 'Midnight Drive · 复古合成波', freq: '107.9 FM', accent: '#a855f7' },
];

// Frequency helper (MIDI note -> Hz)
const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

interface PatternSpec {
  bpm: number;
  stepsPerBar: number;
  chords: number[][];
  bass: number[];
  melody: (number | null)[];
  wave: OscillatorType;
  cutoff: number;
  swing?: boolean;
  kick?: boolean;
}

const PATTERNS: Record<Exclude<RadioStationId, 'off'>, PatternSpec> = {
  // 3/4 Parisian Musette Waltz in Am -> Dm -> E7 -> Am
  chanson: {
    bpm: 132,
    stepsPerBar: 6,
    chords: [
      [57, 60, 64],
      [62, 65, 69],
      [59, 64, 68],
      [57, 60, 64],
    ],
    bass: [45, 50, 40, 45],
    melody: [76, null, 72, 71, 69, null, 74, null, 72, 69, 65, null, 71, null, 72, 76, 74, null, 72, null, 69, 64, 69, null],
    wave: 'sawtooth',
    cutoff: 1350,
  },
  // Mellow Lo-Fi Maj7 progression in Fmaj7 -> Em7 -> Dm7 -> Cmaj7
  lofi: {
    bpm: 82,
    stepsPerBar: 8,
    chords: [
      [53, 57, 60, 64],
      [52, 55, 59, 62],
      [50, 53, 57, 60],
      [48, 52, 55, 59],
    ],
    bass: [41, 40, 38, 36],
    melody: [72, null, 69, null, 67, null, 64, null, 71, null, 67, null, 64, null, 62, null, 69, null, 65, null, 64, null, 60, null, 67, null, 64, null, 62, 64, 67, null],
    wave: 'triangle',
    cutoff: 1050,
    kick: true,
  },
  // Lush Classical arpeggio in D -> Bm -> G -> A
  classical: {
    bpm: 74,
    stepsPerBar: 8,
    chords: [
      [50, 54, 57, 62],
      [47, 50, 54, 59],
      [43, 47, 50, 55],
      [45, 49, 52, 57],
    ],
    bass: [38, 35, 43, 45],
    melody: [74, 78, 81, 78, 74, 73, 74, null, 71, 74, 78, 74, 71, 69, 71, null, 74, 79, 83, 79, 78, 74, 71, null, 73, 76, 81, 76, 74, 73, 69, null],
    wave: 'sine',
    cutoff: 1800,
  },
  // Shanghai 1930s Bund Jazz (Cm9 -> Fm9 -> G13 -> Cm9)
  shanghai: {
    bpm: 112,
    stepsPerBar: 8,
    chords: [
      [51, 55, 58, 62],
      [53, 56, 60, 63],
      [53, 57, 59, 64],
      [51, 55, 58, 62],
    ],
    bass: [36, 41, 43, 36],
    melody: [72, null, 75, 74, 70, null, 67, null, 72, null, 77, 75, 72, null, 68, null, 74, null, 71, 67, 65, null, 67, null, 70, 72, 75, null, 72, null, null, null],
    wave: 'triangle',
    cutoff: 1450,
    swing: true,
    kick: true,
  },
  // Outrun Midnight Synthwave (Am -> F -> C -> G)
  synth: {
    bpm: 118,
    stepsPerBar: 8,
    chords: [
      [57, 60, 64],
      [53, 57, 60],
      [48, 52, 55],
      [55, 59, 62],
    ],
    bass: [45, 41, 36, 43],
    melody: [69, 72, 76, 72, 69, 72, 76, 81, 65, 69, 72, 69, 65, 69, 72, 77, 60, 64, 67, 64, 60, 64, 67, 72, 67, 71, 74, 71, 67, 71, 74, 79],
    wave: 'sawtooth',
    cutoff: 1650,
    kick: true,
  },
};

export class CityRadioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private rotorOsc: OscillatorNode | null = null;
  private rotorGain: GainNode | null = null;
  private station: RadioStationId = 'off';
  private timer: number | null = null;
  private stepIdx = 0;

  private ensureContext(): AudioContext | null {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.24;
      this.filter = this.ctx.createBiquadFilter();
      this.filter.type = 'lowpass';
      this.filter.frequency.value = 1400;
      this.filter.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public getStation(): RadioStationId {
    return this.station;
  }

  public setStation(next: RadioStationId): RadioStationId {
    if (this.station === next) return this.station;
    this.station = next;
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
      this.timer = null;
    }
    if (next === 'off') return 'off';
    const ctx = this.ensureContext();
    if (!ctx || !this.filter) return next;
    this.stepIdx = 0;
    this.playStaticClick();
    const spec = PATTERNS[next];
    this.filter.frequency.setTargetAtTime(spec.cutoff, ctx.currentTime, 0.12);
    this.scheduleNext();
    return next;
  }

  public cycleStation(): RadioStationId {
    const idx = RADIO_STATIONS.findIndex((s) => s.id === this.station);
    const next = RADIO_STATIONS[(idx + 1) % RADIO_STATIONS.length].id;
    return this.setStation(next);
  }

  private playStaticClick(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.05);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
    osc.connect(g).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  private scheduleNext(): void {
    if (this.station === 'off' || !this.ctx || !this.filter) return;
    const spec = PATTERNS[this.station];
    const barIdx = Math.floor(this.stepIdx / spec.stepsPerBar) % spec.chords.length;
    const stepInBar = this.stepIdx % spec.stepsPerBar;
    const now = this.ctx.currentTime;
    const stepSec = (60 / spec.bpm) * (spec.stepsPerBar === 6 ? 0.5 : 0.5);

    // 1. Chord pad on downbeat (and waltz offbeats for chanson)
    const playChord =
      stepInBar === 0 || (this.station === 'chanson' && (stepInBar === 2 || stepInBar === 4));
    if (playChord) {
      const notes = spec.chords[barIdx];
      const dur = this.station === 'chanson' ? stepSec * 1.4 : stepSec * spec.stepsPerBar * 0.92;
      const amp = this.station === 'chanson' ? 0.045 : 0.05;
      for (const midi of notes) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = spec.wave;
        osc.frequency.setValueAtTime(mtof(midi), now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(amp, now + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        osc.connect(g).connect(this.filter);
        osc.start(now);
        osc.stop(now + dur + 0.03);
      }
    }

    // 2. Bass pulse
    if (stepInBar === 0 || (this.station === 'synth' && stepInBar % 2 === 0) || (this.station === 'shanghai' && stepInBar === 4)) {
      const bassMidi = spec.bass[barIdx] + (stepInBar === 4 && this.station === 'shanghai' ? 7 : 0);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = this.station === 'synth' ? 'sawtooth' : 'sine';
      osc.frequency.setValueAtTime(mtof(bassMidi), now);
      const dur = stepSec * (this.station === 'synth' ? 1.5 : 3.2);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.11, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(g).connect(this.filter);
      osc.start(now);
      osc.stop(now + dur + 0.03);
    }

    // 3. Lead melody note
    const melNote = spec.melody[this.stepIdx % spec.melody.length];
    if (melNote !== null) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = this.station === 'synth' ? 'square' : spec.wave;
      osc.frequency.setValueAtTime(mtof(melNote), now);
      const dur = stepSec * 1.45;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(this.station === 'classical' ? 0.065 : 0.055, now + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(g).connect(this.filter);
      osc.start(now);
      osc.stop(now + dur + 0.03);
    }

    // 4. Soft kick drum on beats 1 & 5 for groove stations
    if (spec.kick && (stepInBar === 0 || stepInBar === 4)) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(115, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
      g.gain.setValueAtTime(0.13, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      osc.connect(g).connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + 0.16);
    }

    this.stepIdx = (this.stepIdx + 1) % (spec.stepsPerBar * spec.chords.length);
    const swingMul = spec.swing ? (this.stepIdx % 2 === 1 ? 1.15 : 0.85) : 1;
    this.timer = window.setTimeout(() => this.scheduleNext(), Math.round(stepSec * swingMul * 1000));
  }

  /** Classic dual-tone Parisian/GT convertible horn */
  public playCarHorn(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    for (const freq of [392, 494]) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1450;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.02);
      g.gain.setValueAtTime(0.14, now + 0.22);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
      osc.connect(lp).connect(g).connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.36);
    }
  }

  /** Crisp celebratory chime when passing a timed checkpoint ring */
  public playRingChime(completed = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const freqs = completed ? [523.25, 659.25, 783.99, 1046.5] : [659.25, 987.77];
    freqs.forEach((f, idx) => {
      const t = now + idx * 0.075;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
      osc.connect(g).connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.45);
    });
  }

  /** Soft distant firework shell bloom sound */
  public playFireworkBurst(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110 + Math.random() * 40, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.32);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
    osc.connect(g).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  /** Subtle helicopter rotor thrum when flying */
  public setRotorLevel(level: number): void {
    if (level <= 0.01) {
      if (this.rotorGain && this.ctx) {
        this.rotorGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.15);
      }
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    if (!this.rotorOsc || !this.rotorGain) {
      this.rotorOsc = ctx.createOscillator();
      this.rotorOsc.type = 'sawtooth';
      this.rotorOsc.frequency.value = 26;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 140;
      this.rotorGain = ctx.createGain();
      this.rotorGain.gain.value = 0.0001;
      this.rotorOsc.connect(lp).connect(this.rotorGain).connect(this.masterGain);
      this.rotorOsc.start();
    }
    this.rotorOsc.frequency.setTargetAtTime(24 + level * 14, ctx.currentTime, 0.15);
    this.rotorGain.gain.setTargetAtTime(0.075 * Math.min(1, level), ctx.currentTime, 0.15);
  }

  public dispose(): void {
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
      this.timer = null;
    }
    try {
      this.rotorOsc?.stop();
    } catch {
      // ignore
    }
    this.rotorOsc = null;
    this.rotorGain = null;
    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close();
    }
    this.ctx = null;
    this.masterGain = null;
    this.filter = null;
    this.station = 'off';
  }
}
