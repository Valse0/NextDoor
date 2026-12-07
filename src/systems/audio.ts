// Tiny procedural audio: no sound files needed. Starts after the first tap/key (browser rule).
export type SfxName = 'hit' | 'crit' | 'kill' | 'dash' | 'hurt' | 'door' | 'card' | 'slam' | 'boss' | 'win' | 'lose' | 'ui';

const NOTES = [220, 261.63, 329.63, 392, 329.63, 261.63, 196, 246.94]; // A minor-ish arpeggio
const BASS = [110, 110, 87.31, 98];

class AudioSys {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicTimer: number | null = null;
  private step = 0;
  muted = false;
  musicOn = false;

  constructor() {
    try {
      this.muted = localStorage.getItem('nd_muted') === '1';
    } catch {
      /* storage can be blocked */
    }
  }

  /** Call from a user gesture. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    this.ctx = new Ctor();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
    if (this.musicOn) this.startMusic();
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    try {
      localStorage.setItem('nd_muted', this.muted ? '1' : '0');
    } catch {
      /* ignore */
    }
    return this.muted;
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, slideTo?: number, delay = 0): void {
    if (!this.ctx || !this.master) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  private noise(dur: number, vol: number, delay = 0): void {
    if (!this.ctx || !this.master) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.buffer = buf;
    src.connect(g).connect(this.master);
    src.start(t0);
  }

  sfx(name: SfxName): void {
    if (!this.ctx || this.muted) return;
    switch (name) {
      case 'hit': this.tone(260, 0.07, 'square', 0.12, 120); break;
      case 'crit': this.tone(420, 0.1, 'square', 0.16, 900); break;
      case 'kill': this.noise(0.12, 0.18); this.tone(150, 0.12, 'triangle', 0.18, 60); break;
      case 'dash': this.tone(300, 0.14, 'sine', 0.14, 900); break;
      case 'hurt': this.tone(170, 0.22, 'sawtooth', 0.2, 55); this.noise(0.1, 0.1); break;
      case 'door': this.tone(330, 0.09, 'square', 0.12); this.tone(495, 0.14, 'square', 0.12, undefined, 0.08); break;
      case 'card': [392, 494, 587, 784].forEach((f, i) => this.tone(f, 0.12, 'triangle', 0.14, undefined, i * 0.06)); break;
      case 'slam': this.noise(0.25, 0.25); this.tone(90, 0.25, 'sawtooth', 0.2, 40); break;
      case 'boss': this.tone(80, 0.6, 'sawtooth', 0.22, 50); this.tone(120, 0.6, 'square', 0.1, 70); break;
      case 'win': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.25, 'triangle', 0.18, undefined, i * 0.12)); break;
      case 'lose': [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.3, 'sawtooth', 0.14, undefined, i * 0.16)); break;
      case 'ui': this.tone(500, 0.05, 'square', 0.08); break;
    }
  }

  startMusic(): void {
    this.musicOn = true;
    if (!this.ctx || this.musicTimer !== null) return;
    this.musicTimer = window.setInterval(() => {
      if (this.muted || !this.ctx) return;
      const s = this.step++;
      this.tone(NOTES[s % NOTES.length], 0.22, 'triangle', 0.035);
      if (s % 4 === 0) this.tone(BASS[(s >> 2) % BASS.length], 0.5, 'sine', 0.06);
    }, 240);
  }

  stopMusic(): void {
    this.musicOn = false;
    if (this.musicTimer !== null) window.clearInterval(this.musicTimer);
    this.musicTimer = null;
  }
}

export const audio = new AudioSys();
