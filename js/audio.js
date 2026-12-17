// Synthesised sound: no audio files. Every effect is built from oscillators, filtered noise and a shared echo.
const KEY = 'substrate.audio';
const PENTA = [0, 2, 4, 7, 9];
const note = (i, root = 220) => root * 2 ** ((PENTA[i % 5] + 12 * Math.floor(i / 5)) / 12);

export class Sound {
  constructor() {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { /* ignore */ }
    this.muted = !!saved.muted;
    this.vol = typeof saved.vol === 'number' ? saved.vol : 0.6;
    this.ctx = null; this.last = {};
  }

  persist() { try { localStorage.setItem(KEY, JSON.stringify({ muted: this.muted, vol: this.vol })); } catch { /* ignore */ } }

  // Browsers only allow audio after a user gesture, so this runs on the first pointer or key press.
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const c = this.ctx = new AC();
      this.master = c.createGain();
      const comp = c.createDynamicsCompressor();
      comp.threshold.value = -18; comp.ratio.value = 4;
      this.master.connect(comp).connect(c.destination);
      // A filtered feedback delay gives chimes a little space.
      this.wet = c.createGain();
      const dl = c.createDelay(1), fb = c.createGain(), lp = c.createBiquadFilter();
      dl.delayTime.value = 0.19; fb.gain.value = 0.38; lp.type = 'lowpass'; lp.frequency.value = 2600;
      this.wet.connect(dl).connect(lp).connect(fb).connect(dl);
      lp.connect(this.master);
      const buf = c.createBuffer(1, c.sampleRate, c.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
      this.buildHum();
      this.apply();
    }
    if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume();
  }

  apply() { if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : this.vol * 0.55, this.ctx.currentTime, 0.03); }
  setMuted(m) { this.muted = m; this.persist(); this.apply(); }
  setVol(v) { this.vol = v; this.persist(); this.apply(); }
  pause(hidden) { if (this.ctx) hidden ? this.ctx.suspend() : this.ctx.resume(); }

  ok(name, gap = 0) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return false;
    const t = this.ctx.currentTime;
    if (gap && t - (this.last[name] ?? -1) < gap) return false;
    this.last[name] = t;
    return true;
  }

  tone({ f, f2, type = 'sine', a = 0.004, d = 0.2, g = 0.15, at = 0, wet = 0, detune = 0 }) {
    const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), v = c.createGain();
    o.type = type; o.detune.value = detune;
    o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + a + d);
    v.gain.setValueAtTime(0.0001, t);
    v.gain.exponentialRampToValueAtTime(g, t + a);
    v.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    o.connect(v).connect(this.master);
    if (wet) { const w = this.ctx.createGain(); w.gain.value = wet; v.connect(w).connect(this.wet); }
    o.start(t); o.stop(t + a + d + 0.05);
  }

  noise({ f = 2000, f2, q = 1, type = 'bandpass', a = 0.004, d = 0.1, g = 0.1, at = 0, wet = 0 }) {
    const c = this.ctx, t = c.currentTime + at, src = c.createBufferSource(), flt = c.createBiquadFilter(), v = c.createGain();
    src.buffer = this.noiseBuf; src.loop = true;
    flt.type = type; flt.Q.value = q; flt.frequency.setValueAtTime(f, t);
    if (f2) flt.frequency.exponentialRampToValueAtTime(f2, t + a + d);
    v.gain.setValueAtTime(0.0001, t);
    v.gain.exponentialRampToValueAtTime(g, t + a);
    v.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    src.connect(flt).connect(v).connect(this.master);
    if (wet) { const w = c.createGain(); w.gain.value = wet; v.connect(w).connect(this.wet); }
    src.start(t, Math.random() * 0.5); src.stop(t + a + d + 0.05);
  }

  // Low drone under everything: louder as the fab grows, brighter and rougher as it runs hot.
  buildHum() {
    const c = this.ctx;
    this.humGain = c.createGain(); this.humGain.gain.value = 0;
    this.humLp = c.createBiquadFilter(); this.humLp.type = 'lowpass'; this.humLp.frequency.value = 160; this.humLp.Q.value = 4;
    this.humGain.connect(this.master);
    this.humLp.connect(this.humGain);
    for (const [f, type, g] of [[55, 'sawtooth', 0.5], [55.4, 'sawtooth', 0.5], [110.2, 'sine', 0.6]]) {
      const o = c.createOscillator(), v = c.createGain();
      o.type = type; o.frequency.value = f; v.gain.value = g;
      o.connect(v).connect(this.humLp); o.start();
    }
  }

  hum(rate, load) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime, size = Math.min(1, Math.log10(rate + 1) / 14);
    this.humGain.gain.setTargetAtTime(rate > 0 ? 0.035 + 0.05 * size : 0, t, 0.8);
    this.humLp.frequency.setTargetAtTime(140 + 260 * size + 900 * Math.max(0, Math.min(1, load - 0.75)), t, 0.6);
  }

  // Combos climb a pentatonic scale, so a long chain sounds like it is going somewhere.
  click(combo = 0) {
    if (!this.ok('click', 0.025)) return;
    const j = (Math.random() - 0.5) * 120;
    this.tone({ f: 1900, f2: 950, type: 'triangle', d: 0.045, g: 0.09, detune: j });
    this.noise({ f: 6000, type: 'highpass', d: 0.025, g: 0.04 });
    if (combo >= 3) this.tone({ f: note(5 + Math.min(Math.floor(combo / 3), 12)), type: 'sine', d: 0.09, g: 0.04, wet: 0.25 });
  }

  crit() {
    if (!this.ok('crit', 0.06)) return;
    this.tone({ f: 2637, f2: 3520, type: 'square', d: 0.06, g: 0.03 });
    this.tone({ f: 1760, type: 'triangle', a: 0.002, d: 0.35, g: 0.08, wet: 0.5 });
    this.noise({ f: 9000, type: 'highpass', d: 0.12, g: 0.05 });
  }

  overdrive() {
    if (!this.ok('od', 1)) return;
    this.noise({ f: 300, f2: 6000, q: 1.2, a: 0.45, d: 0.15, g: 0.09 });
    this.tone({ f: 110, f2: 440, type: 'sawtooth', a: 0.45, d: 0.2, g: 0.05 });
    [0, 7, 12, 19, 24].forEach((st, i) => this.tone({ f: 220 * 2 ** (st / 12), type: 'sawtooth', a: 0.01, d: 0.7, g: 0.035, at: 0.5 + i * 0.02, wet: 0.5 }));
    this.tone({ f: 55, f2: 45, type: 'sine', a: 0.01, d: 0.9, g: 0.25, at: 0.5 });
  }

  directive(streak = 1) {
    if (!this.ok('dir', 0.3)) return;
    const r = Math.min(streak, 12);
    [0, 2, 4].forEach((k, i) => this.tone({ f: note(8 + r + k), type: 'triangle', d: 0.16, g: 0.07, at: i * 0.06, wet: 0.4 }));
    this.noise({ f: 4000, f2: 9000, q: 2, a: 0.01, d: 0.18, g: 0.03, at: 0.12 });
  }

  rankUp() {
    if (!this.ok('rank', 1)) return;
    [0, 4, 7, 12].forEach((st, i) => this.tone({ f: 262 * 2 ** (st / 12), type: 'square', d: 0.12, g: 0.03, at: i * 0.1 }));
    [12, 16, 19, 24].forEach(st => this.tone({ f: 262 * 2 ** (st / 12), type: 'triangle', a: 0.02, d: 1.2, g: 0.05, at: 0.42, wet: 0.6 }));
    this.tone({ f: 65, type: 'sine', a: 0.01, d: 0.8, g: 0.18, at: 0.42 });
  }

  milestone(record) {
    if (!this.ok('mile', 1)) return;
    const root = record ? 330 : 294;
    [0, 7, 12, 16, 19].forEach((st, i) => this.tone({ f: root * 2 ** (st / 12), type: 'sine', a: 0.04, d: 1.1, g: 0.045, at: i * 0.05, wet: 0.7 }));
    this.noise({ f: 2000, f2: 8000, q: 3, a: 0.2, d: 0.6, g: 0.03, wet: 0.4 });
  }

  discovery() {
    if (!this.ok('disc', 1)) return;
    [0, 3, 7, 10, 14, 17].forEach((st, i) => this.tone({ f: 196 * 2 ** (st / 12), type: 'triangle', a: 0.01, d: 1.4, g: 0.05, at: i * 0.07, wet: 0.8 }));
    this.tone({ f: 49, f2: 98, type: 'sine', a: 0.3, d: 1.2, g: 0.15 });
  }

  supernova() {
    if (!this.ok('nova', 1)) return;
    this.tone({ f: 35, f2: 25, type: 'sine', a: 0.005, d: 2, g: 0.35 });
    this.noise({ f: 120, f2: 9000, q: 0.6, a: 0.01, d: 1.6, g: 0.14, wet: 0.5 });
    [0, 4, 7, 11, 14, 19, 23].forEach((st, i) => this.tone({ f: 262 * 2 ** (st / 12), type: 'triangle', a: 0.02, d: 1.5, g: 0.05, at: 0.1 + i * 0.05, wet: 0.8 }));
  }

  buy(tier) {
    if (!this.ok('buy', 0.04)) return;
    const f = note(tier + 3);
    this.tone({ f, type: 'triangle', d: 0.28, g: 0.12, wet: 0.25 });
    this.tone({ f: f * 2, type: 'sine', d: 0.18, g: 0.05, at: 0.03, wet: 0.3 });
  }

  cooler() {
    if (!this.ok('cool', 0.05)) return;
    this.noise({ f: 300, f2: 2200, q: 2, a: 0.02, d: 0.3, g: 0.09 });
    this.tone({ f: 330, f2: 220, type: 'sine', d: 0.25, g: 0.07, wet: 0.2 });
  }

  research() {
    if (!this.ok('research', 0.08)) return;
    [0, 2, 4, 7].forEach((k, i) => this.tone({ f: note(k + 8), type: 'triangle', d: 0.22, g: 0.08, at: i * 0.055, wet: 0.45 }));
  }

  denied() {
    if (!this.ok('denied', 0.15)) return;
    this.tone({ f: 150, f2: 110, type: 'square', d: 0.1, g: 0.035 });
  }

  ui() {
    if (!this.ok('ui', 0.03)) return;
    this.tone({ f: 1250, type: 'sine', d: 0.035, g: 0.05 });
  }

  dial(v) {
    if (!this.ok('dial', 0.045)) return;
    this.tone({ f: 260 * v, type: 'triangle', d: 0.05, g: 0.07 });
  }

  auto() {
    if (!this.ok('auto', 0.3)) return;
    this.tone({ f: note(12), type: 'sine', d: 0.08, g: 0.03, wet: 0.3 });
  }

  raySpawn() {
    if (!this.ok('raySpawn', 1)) return;
    for (let i = 0; i < 7; i++) this.tone({ f: note(14 + Math.floor(Math.random() * 6)), type: 'sine', d: 0.3, g: 0.035, at: i * 0.045, wet: 0.7 });
  }

  rayCollect() {
    if (!this.ok('ray', 0.2)) return;
    this.noise({ f: 500, f2: 7000, q: 1.5, a: 0.01, d: 0.35, g: 0.08, wet: 0.4 });
    [0, 4, 7, 11, 14].forEach((s, i) => this.tone({ f: 330 * 2 ** (s / 12), type: 'triangle', d: 0.7, g: 0.06, at: 0.05 + i * 0.03, wet: 0.5 }));
  }

  achievement() {
    if (!this.ok('ach', 0.6)) return;
    [0, 5, 7, 12].forEach((s, i) => this.tone({ f: 392 * 2 ** (s / 12), type: 'triangle', d: 0.18, g: 0.09, at: i * 0.08, wet: 0.4 }));
    [12, 16, 19].forEach(s => this.tone({ f: 392 * 2 ** (s / 12), type: 'sine', a: 0.02, d: 0.9, g: 0.05, at: 0.32, wet: 0.6 }));
  }

  job() {
    if (!this.ok('job', 0.3)) return;
    this.tone({ f: 660, type: 'square', d: 0.05, g: 0.03 });
    this.tone({ f: 990, type: 'square', d: 0.05, g: 0.03, at: 0.07 });
    [0, 4, 7].forEach(s => this.tone({ f: 523 * 2 ** (s / 12), type: 'triangle', a: 0.01, d: 0.6, g: 0.05, at: 0.15, wet: 0.5 }));
  }

  perk() {
    if (!this.ok('perk', 0.2)) return;
    this.tone({ f: 220, f2: 880, type: 'sawtooth', a: 0.01, d: 0.25, g: 0.04 });
    [0, 7, 12, 19].forEach((s, i) => this.tone({ f: 440 * 2 ** (s / 12), type: 'sine', d: 0.5, g: 0.06, at: 0.1 + i * 0.04, wet: 0.6 }));
  }

  warn() {
    if (!this.ok('warn', 4)) return;
    this.tone({ f: 880, type: 'square', d: 0.08, g: 0.035 });
    this.tone({ f: 660, type: 'square', d: 0.12, g: 0.035, at: 0.14 });
  }

  paradigm() {
    if (!this.ok('paradigm', 2)) return;
    this.noise({ f: 200, f2: 9000, q: 0.7, a: 0.6, d: 0.4, g: 0.1, wet: 0.5 });
    this.tone({ f: 40, f2: 30, type: 'sine', a: 0.02, d: 2.2, g: 0.3, at: 1 });
    [0, 7, 12, 16, 19, 24].forEach((st, i) => this.tone({ f: 131 * 2 ** (st / 12), type: 'triangle', a: 0.03, d: 1.6, g: 0.06, at: 1 + i * 0.09, wet: 0.8 }));
  }

  // Rarer relics ring longer and higher.
  relic(rarity = 0) {
    if (!this.ok('relic', 0.25)) return;
    const steps = [[0, 7], [0, 4, 7, 12], [0, 4, 7, 11, 14], [0, 4, 7, 12, 16, 19, 24], [0, 3, 7, 10, 14, 17, 21, 24, 28]][rarity];
    steps.forEach((st, i) => this.tone({ f: 523 * 2 ** (st / 12), type: rarity >= 3 ? 'triangle' : 'sine', a: 0.005, d: 0.5 + rarity * 0.3, g: 0.05, at: i * 0.055, wet: 0.6 }));
    if (rarity >= 3) {
      this.noise({ f: 3000, f2: 12000, q: 2, a: 0.05, d: 1.2, g: 0.05, wet: 0.6 });
      this.tone({ f: 65, f2: 98, type: 'sine', a: 0.02, d: 1.4, g: 0.2 });
    }
  }

  flare() {
    if (!this.ok('flare', 2)) return;
    this.noise({ f: 400, f2: 5000, q: 0.8, a: 0.3, d: 0.8, g: 0.1, wet: 0.4 });
    for (let i = 0; i < 10; i++) this.tone({ f: note(10 + Math.floor(Math.random() * 10)), type: 'triangle', d: 0.25, g: 0.04, at: 0.1 + i * 0.05, wet: 0.6 });
  }

  escape() {
    if (!this.ok('escape', 2)) return;
    this.tone({ f: 60, f2: 2400, type: 'sawtooth', a: 0.8, d: 0.3, g: 0.05, wet: 0.4 });
    this.noise({ f: 100, f2: 12000, q: 0.6, a: 0.9, d: 0.6, g: 0.1, wet: 0.6 });
    this.tone({ f: 32, f2: 24, type: 'sine', a: 0.01, d: 2.5, g: 0.35, at: 1.1 });
    [0, 5, 7, 12, 17, 19, 24, 29].forEach((st, i) => this.tone({ f: 147 * 2 ** (st / 12), type: 'triangle', a: 0.03, d: 1.8, g: 0.055, at: 1.1 + i * 0.08, wet: 0.85 }));
  }

  shrink() {
    if (!this.ok('shrink', 1)) return;
    this.tone({ f: 1400, f2: 45, type: 'sawtooth', a: 0.02, d: 1.3, g: 0.06, wet: 0.3 });
    this.noise({ f: 8000, f2: 200, q: 0.8, a: 0.05, d: 1.2, g: 0.08, wet: 0.3 });
    this.tone({ f: 55, f2: 40, type: 'sine', a: 0.01, d: 1.4, g: 0.25, at: 1.2 });
    [0, 7, 12, 16].forEach((s, i) => this.tone({ f: 262 * 2 ** (s / 12), type: 'triangle', d: 1, g: 0.06, at: 1.25 + i * 0.06, wet: 0.7 }));
  }
}
