// audio.js — every sound is synthesized with WebAudio. No audio files,
// no network, nothing to download: oscillators and filtered noise, shaped
// into thwacks, blocks, whooshes, a parry chime and a KO gong, plus a low
// crowd murmur that makes the pasar malam feel full.
//
// Audio starts only after a first user gesture (browser policy); the game
// calls ensure() from every input handler, and every play method is a
// no-op until the context exists.

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.murmur = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    } catch (err) {
      this.ctx = null;
    }
  }

  get ready() { return !!this.ctx; }

  // A short burst of noise through a low-pass filter: the body of a hit.
  noiseBurst(duration, filterFreq, gainValue, when = 0) {
    if (!this.ready) return;
    const t = this.ctx.currentTime + when;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainValue, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    source.connect(filter).connect(gain).connect(this.master);
    source.start(t);
    source.stop(t + duration);
  }

  // A sine that falls in pitch: the thump under a hit or a jump.
  thump(freqFrom, freqTo, duration, gainValue, when = 0) {
    if (!this.ready) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freqFrom, t);
    osc.frequency.exponentialRampToValueAtTime(freqTo, t + duration);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainValue, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + duration);
  }

  // A clear tone that rings: parry chimes and round bells.
  tone(freq, duration, gainValue, type = 'sine', when = 0) {
    if (!this.ready) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainValue, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + duration);
  }

  hit(heavy = false) {
    this.noiseBurst(heavy ? 0.16 : 0.09, heavy ? 900 : 1600, heavy ? 0.9 : 0.55);
    this.thump(heavy ? 160 : 220, 55, heavy ? 0.18 : 0.1, heavy ? 0.8 : 0.45);
  }

  block() {
    this.noiseBurst(0.05, 3200, 0.3);
    this.tone(1180, 0.06, 0.12, 'square');
  }

  parry() {
    this.tone(880, 0.35, 0.25);
    this.tone(1318, 0.5, 0.2, 'sine', 0.06);
    this.noiseBurst(0.12, 5200, 0.2);
  }

  whoosh() {
    this.noiseBurst(0.18, 700, 0.22);
  }

  jump() {
    this.thump(320, 520, 0.12, 0.12);
  }

  sweep() {
    this.noiseBurst(0.22, 500, 0.3);
  }

  roundBell() {
    this.tone(659, 0.5, 0.3, 'triangle');
    this.tone(988, 0.7, 0.22, 'triangle', 0.12);
  }

  // A gong: several inharmonic partials decaying at different rates.
  gong() {
    if (!this.ready) return;
    const partials = [
      [98, 1.0, 2.4], [147, 0.7, 1.9], [196, 0.55, 1.5],
      [261, 0.4, 1.1], [329, 0.28, 0.8], [415, 0.18, 0.6],
    ];
    for (const [freq, gainValue, duration] of partials) {
      this.tone(freq, duration, gainValue * 0.5, 'sine');
    }
    this.noiseBurst(0.3, 400, 0.25);
  }

  // The night market, murmuring: looped brown-ish noise, very low, with a
  // slow swell so it never sounds like a loop.
  startMurmur() {
    if (!this.ready || this.murmur) return;
    const length = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 2.2;
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.05;
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 0.02;
    lfo.connect(lfoGain).connect(gain.gain);
    source.connect(filter).connect(gain).connect(this.master);
    source.start();
    lfo.start();
    this.murmur = { source, lfo };
  }
}
