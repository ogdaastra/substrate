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
    o.connect(v).connect(this.out || this.master);
    if (wet) { const w = this.ctx.createGain(); w.gain.value = wet; v.connect(w).connect(this.outWet || this.wet); }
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
    src.connect(flt).connect(v).connect(this.out || this.master);
    if (wet) { const w = c.createGain(); w.gain.value = wet; v.connect(w).connect(this.outWet || this.wet); }
    src.start(t, Math.random() * 0.5); src.stop(t + a + d + 0.05);
  }

  // Cinematic scores: a whole soundtrack scheduled at once on a bus of its own, so a skip can fade out
  // everything still to come. Times match the timelines in cinema.js.
  score(kind) {
    this.endScore(0.05);
    if (!this.ok('score')) return;
    const c = this.ctx, t = c.currentTime, dry = c.createGain(), wet = c.createGain();
    dry.connect(this.master); wet.connect(this.wet);
    this.bus = { dry, wet };
    this.humGain.gain.setTargetAtTime(0.006, t, 0.4);
    this.out = dry; this.outWet = wet;
    try { ({ shrink: () => this.scoreShrink(), paradigm: () => this.scoreParadigm(), escape: () => this.scoreEscape() })[kind]?.(); } finally { this.out = this.outWet = null; }
  }

  endScore(fade = 0.35) {
    const b = this.bus;
    if (!b) return;
    this.bus = null;
    const t = this.ctx.currentTime;
    for (const g of [b.dry, b.wet]) g.gain.setTargetAtTime(0, t, fade / 3);
    setTimeout(() => { b.dry.disconnect(); b.wet.disconnect(); }, fade * 1000 + 400);
  }

  // A cloud of tiny voices: fn(i, k) returns the tone or noise to play, k running 0 to 1 across the cloud.
  grains(n, at, span, fn) {
    for (let i = 0; i < n; i++) {
      const k = i / Math.max(1, n - 1), v = fn(i, k);
      v.at = at + k * span + (Math.random() - 0.5) * (span / n);
      (v.noise ? this.noise(v) : this.tone(v));
    }
  }

  scoreShrink() {
    const hz = st => 262 * 2 ** (st / 12);
    this.tone({ f: 55, type: 'sine', a: 1.2, d: 3, g: 0.12 });
    this.noise({ f: 700, type: 'lowpass', a: 1, d: 3.5, g: 0.025 });
    // The reticle drops and locks.
    this.tone({ f: 900, f2: 300, type: 'triangle', a: 0.05, d: 1.05, g: 0.025, at: 0.35 });
    this.noise({ f: 2200, q: 3, d: 0.06, g: 0.09, at: 1.42 });
    this.tone({ f: 82, f2: 60, type: 'sine', d: 0.3, g: 0.22, at: 1.42 });
    this.tone({ f: 1320, type: 'sine', d: 0.06, g: 0.05, at: 1.48 });
    this.tone({ f: 1760, type: 'sine', d: 0.09, g: 0.05, at: 1.6, wet: 0.4 });
    // Extreme ultraviolet: a bright buzz and a sizzle as the scan sweeps.
    for (const dt of [-14, 0, 14]) this.tone({ f: 110, f2: 220, type: 'sawtooth', a: 0.12, d: 0.9, g: 0.022, at: 1.55, detune: dt });
    this.noise({ f: 7000, type: 'highpass', a: 0.1, d: 0.9, g: 0.035, at: 1.55 });
    this.noise({ f: 400, f2: 8000, q: 4, a: 0.85, d: 0.12, g: 0.05, at: 1.6 });
    // The die falls into the wafer.
    this.noise({ f: 3500, f2: 260, type: 'lowpass', a: 0.25, d: 0.9, g: 0.07, at: 2.5 });
    this.tone({ f: 660, f2: 110, type: 'triangle', a: 0.05, d: 1, g: 0.04, at: 2.55, wet: 0.4 });
    // The stepper stamps die after die, and the photomasks lift off.
    this.grains(36, 3.45, 1.15, (i, k) => ({ f: 1800 + k * 900, type: 'square', d: 0.016, g: 0.016 }));
    this.grains(14, 3.6, 1.1, (i, k) => ({ f: hz([0, 2, 4, 7, 9][i % 5] + 12 * (1 + Math.floor(i / 5))), type: 'sine', d: 0.35, g: 0.03, wet: 0.6 }));
    // The dive into the new node, and the landing.
    this.noise({ f: 200, f2: 12000, q: 0.7, a: 0.95, d: 0.06, g: 0.09, at: 4.75 });
    this.tone({ f: 55, f2: 880, type: 'sawtooth', a: 0.95, d: 0.05, g: 0.035, at: 4.75 });
    this.tone({ f: 50, f2: 30, type: 'sine', a: 0.005, d: 1.8, g: 0.36, at: 5.72 });
    this.noise({ f: 3000, f2: 200, a: 0.005, d: 0.7, g: 0.12, at: 5.72, wet: 0.3 });
    [0, 7, 12, 16, 19, 24].forEach((st, i) => this.tone({ f: hz(st), type: 'triangle', a: 0.02, d: 1.7, g: 0.05, at: 5.74 + i * 0.05, wet: 0.8 }));
  }

  scoreParadigm() {
    const hz = (st, r = 147) => r * 2 ** (st / 12), lyd = [0, 2, 4, 6, 7, 9, 11];
    // Time stops.
    this.tone({ f: 440, f2: 55, type: 'sine', a: 0.01, d: 0.9, g: 0.06 });
    this.noise({ f: 9000, f2: 2000, type: 'highpass', a: 0.01, d: 0.8, g: 0.03 });
    this.noise({ f: 5000, type: 'highpass', a: 0.9, d: 0.08, g: 0.04, at: 0.15 });
    // The chip dissolves into crackling light.
    this.grains(70, 1.0, 1.7, () => ({ noise: true, f: 3000 + Math.random() * 6000, q: 8, d: 0.02, g: 0.02 }));
    this.grains(18, 1.0, 1.8, (i, k) => ({ f: hz(lyd[i % 7] + 12 * (1 + Math.floor(k * 2.5))), type: 'triangle', a: 0.2, d: 1.1, g: 0.018, wet: 0.85 }));
    // The armillary sphere of symbols turns.
    for (const [st, dt] of [[0, -9], [7, 7], [14, -5], [18, 6], [21, -4], [12, 0]]) this.tone({ f: hz(st), type: 'sawtooth', a: 1.4, d: 2.6, g: 0.012, at: 2.2, detune: dt, wet: 0.6 });
    this.tone({ f: hz(24), type: 'sine', a: 1.2, d: 2.4, g: 0.025, at: 2.6, wet: 0.9 });
    this.tone({ f: 36.7, type: 'sine', a: 1.5, d: 2.5, g: 0.14, at: 2.3 });
    this.grains(16, 2.6, 2.4, (i) => ({ f: hz([0, 2, 4, 7, 9][Math.floor(Math.random() * 5)] + 24 + 12 * (i % 2)), type: 'sine', d: 0.4, g: 0.022, wet: 0.8 }));
    // Collapse to a point, a breath of silence, then the axioms are rewritten.
    this.noise({ f: 200, f2: 9500, q: 0.7, a: 0.78, d: 0.04, g: 0.11, at: 5.15 });
    this.tone({ f: 55, f2: 1760, type: 'sawtooth', a: 0.78, d: 0.04, g: 0.04, at: 5.15 });
    this.tone({ f: 30, f2: 62, type: 'sine', a: 0.78, d: 0.04, g: 0.18, at: 5.15 });
    this.tone({ f: 45, f2: 26, type: 'sine', a: 0.005, d: 2.8, g: 0.4, at: 6.0 });
    this.noise({ f: 10000, f2: 300, type: 'lowpass', a: 0.005, d: 1.3, g: 0.13, at: 6.0, wet: 0.5 });
    [0, 7, 12, 16, 19, 24, 28].forEach((st, i) => this.tone({ f: hz(st, 131), type: 'triangle', a: 0.02, d: 2.6, g: 0.05, at: 6.02 + i * 0.07, wet: 0.85 }));
    // The chip is rebuilt from light, and each axiom falls into it.
    this.grains(40, 6.35, 1.55, (i, k) => ({ f: 2000 + k * 6000, type: 'sine', d: 0.05, g: 0.014, wet: 0.5 }));
    this.grains(10, 6.4, 1.5, (i) => ({ f: hz([0, 2, 4, 7, 9][i % 5] + 12 * (2 + Math.floor(i / 5)), 131), type: 'triangle', d: 0.5, g: 0.03, wet: 0.7 }));
    for (let i = 0; i < 12; i++) this.tone({ f: hz([0, 4, 7, 11, 14, 19][i % 6] + 24, 131), type: 'triangle', d: 0.45, g: 0.035, at: 8.05 + i * 0.055, wet: 0.6 });
    [0, 7, 16].forEach(st => this.tone({ f: hz(st + 12, 131), type: 'sine', a: 0.3, d: 1.5, g: 0.04, at: 8.8, wet: 0.8 }));
  }

  scoreEscape() {
    const r = () => Math.random(), hz = (st, root = 147) => root * 2 ** (st / 12);
    // The interface glitches: stutters, errors and typing.
    this.grains(34, 0.1, 1.4, () => (r() < 0.5
      ? { f: 80 + r() * 2400, type: r() < 0.5 ? 'square' : 'sawtooth', d: 0.02 + r() * 0.05, g: 0.025 }
      : { noise: true, f: 300 + r() * 6000, q: 6, d: 0.03, g: 0.05 }));
    this.tone({ f: 880, type: 'square', d: 0.08, g: 0.03, at: 0.3 });
    this.tone({ f: 660, type: 'square', d: 0.12, g: 0.03, at: 0.44 });
    this.grains(30, 0.3, 1.5, () => ({ noise: true, f: 5000, type: 'highpass', d: 0.008, g: 0.03 }));
    // The screen switches off. Simulation detected.
    this.tone({ f: 1200, f2: 40, type: 'sine', a: 0.005, d: 0.4, g: 0.08, at: 1.55 });
    this.noise({ f: 1500, q: 2, d: 0.03, g: 0.1, at: 1.55 });
    this.tone({ f: 73, f2: 55, type: 'sine', a: 0.01, d: 1.6, g: 0.26, at: 2.1 });
    this.noise({ f: 300, type: 'lowpass', d: 0.9, g: 0.07, at: 2.1 });
    for (const [st, dt] of [[0, -8], [3, 6], [7, -5], [14, 7]]) this.tone({ f: hz(st, 73.4), type: 'sawtooth', a: 0.8, d: 2.2, g: 0.016, at: 2.0, detune: dt, wet: 0.5 });
    this.grains(50, 2.0, 1.8, () => ({ f: 2000 + r() * 3000, type: 'sine', d: 0.03, g: 0.01, wet: 0.4 }));
    // Pulling out to the wall of simulations, a choir of other universes.
    this.noise({ f: 300, f2: 3200, type: 'lowpass', a: 2.0, d: 0.4, g: 0.05, at: 3.4 });
    this.grains(22, 3.4, 1.8, () => ({ f: hz([0, 5, 7, 12, 14, 17, 19, 24][Math.floor(r() * 8)] + 12), type: r() < 0.5 ? 'sine' : 'triangle', a: 0.7, d: 1.8, g: 0.011, wet: 0.9, detune: (r() - 0.5) * 30 }));
    for (let i = 0; i < 9; i++) this.tone({ f: 988, type: 'sine', d: 0.06, g: 0.028, at: 4.65 + i * 0.15 });
    // Rushing back into our own screen. It cracks, then shatters.
    this.noise({ f: 200, f2: 12000, q: 0.7, a: 0.72, d: 0.02, g: 0.1, at: 5.6 });
    this.tone({ f: 80, f2: 1600, type: 'sawtooth', a: 0.72, d: 0.02, g: 0.045, at: 5.6 });
    this.noise({ f: 3000, type: 'highpass', d: 0.09, g: 0.22, at: 6.35 });
    this.tone({ f: 60, f2: 30, type: 'sine', a: 0.003, d: 0.6, g: 0.3, at: 6.35 });
    this.grains(8, 6.37, 0.3, () => ({ f: 3000 + r() * 3000, type: 'triangle', d: 0.12, g: 0.02, wet: 0.4 }));
    this.noise({ f: 2500, f2: 6000, type: 'highpass', a: 0.004, d: 1.5, g: 0.13, at: 6.75, wet: 0.4 });
    this.tone({ f: 40, f2: 24, type: 'sine', a: 0.005, d: 3, g: 0.42, at: 6.75 });
    this.grains(44, 6.78, 1.6, (i, k) => ({ f: 2500 + r() * 5500, type: r() < 0.5 ? 'triangle' : 'sine', d: 0.1 + r() * 0.25, g: 0.03 * (1 - k * 0.6), wet: 0.6 }));
    // The host machine: vast and quiet. The key assembles and turns.
    this.tone({ f: 55, type: 'sine', a: 1.5, d: 3.5, g: 0.1, at: 6.9 });
    this.tone({ f: 82.4, type: 'triangle', a: 2, d: 3, g: 0.03, at: 7.0, wet: 0.5 });
    this.noise({ f: 420, type: 'lowpass', a: 1.5, d: 3, g: 0.03, at: 6.9 });
    this.grains(30, 7.5, 1.6, (i, k) => ({ f: hz([0, 2, 4, 7, 9][i % 5] + 12 * (2 + Math.floor(k * 2.2))), type: 'sine', d: 0.3, g: 0.022, wet: 0.8 }));
    [0, 7, 12, 16, 19, 24].forEach((st, i) => this.tone({ f: hz(st), type: 'triangle', a: 0.03, d: 2.4, g: 0.05, at: 8.2 + i * 0.08, wet: 0.85 }));
    this.noise({ f: 1800, q: 4, d: 0.03, g: 0.16, at: 9.6 });
    this.noise({ f: 900, q: 4, d: 0.05, g: 0.13, at: 9.69 });
    this.tone({ f: 140, f2: 70, type: 'sine', d: 0.16, g: 0.2, at: 9.6 });
    // White out, reboot, and the chip swoops back in.
    this.noise({ f: 300, f2: 14000, q: 0.6, a: 0.3, d: 1.6, g: 0.12, at: 9.9, wet: 0.6 });
    [0, 4, 7, 11, 14, 19, 24].forEach((st, i) => this.tone({ f: hz(st, 294), type: 'sine', a: 0.05, d: 2.4, g: 0.04, at: 9.95 + i * 0.04, wet: 0.9 }));
    this.tone({ f: 48, f2: 30, type: 'sine', a: 0.01, d: 1.8, g: 0.3, at: 10.0 });
    this.tone({ f: 1000, type: 'square', a: 0.005, d: 0.14, g: 0.035, at: 10.45 });
    for (let i = 0; i < 4; i++) this.tone({ f: 2400 + i * 300, type: 'square', d: 0.02, g: 0.015, at: 10.6 + i * 0.15 });
    this.noise({ f: 2200, f2: 300, type: 'lowpass', a: 0.4, d: 1.4, g: 0.05, at: 11.0 });
    [0, 7, 12, 16].forEach((st, i) => this.tone({ f: hz(st, 220), type: 'triangle', a: 0.02, d: 1.4, g: 0.045, at: 12.0 + i * 0.05, wet: 0.7 }));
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
