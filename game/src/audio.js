// Emberfist — sound. Every effect is synthesised with WebAudio: no audio
// files, no network. The context is created on the first user gesture
// (browsers block audio before one), and every call is a no-op until then.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.35;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  _tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  _noise(dur, vol, filterFreq, type = 'bandpass') {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = filterFreq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(t);
  }

  jab() { this._noise(0.06, 0.5, 1800); this._tone(220, 0.06, 'square', 0.18, 140); }
  kick() { this._noise(0.1, 0.6, 900); this._tone(140, 0.1, 'square', 0.25, 60); }
  block() { this._tone(520, 0.05, 'triangle', 0.25, 380); }
  special() { this._tone(180, 0.25, 'sawtooth', 0.3, 720); this._noise(0.2, 0.4, 2400); }
  slam() { this._noise(0.25, 0.7, 300, 'lowpass'); this._tone(70, 0.25, 'sine', 0.5, 35); }
  ko() { this._tone(392, 0.12, 'square', 0.3); this._tone(311, 0.12, 'square', 0.3); this._tone(233, 0.3, 'square', 0.3); }
  round() { this._tone(440, 0.09, 'square', 0.25); this._tone(587, 0.14, 'square', 0.25); }
  win() { this._tone(523, 0.12, 'triangle', 0.3); this._tone(659, 0.12, 'triangle', 0.3); this._tone(784, 0.25, 'triangle', 0.3); }
}
