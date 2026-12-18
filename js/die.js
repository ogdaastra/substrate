import { GENERATORS } from './data.js';

const TIERS = GENERATORS.length;
const FILM = ['#9B7BFF', '#5EE0D6', '#F2C46B', '#FF7EB6', '#9B7BFF'];
const COPPER = '#E8A25C';

function rng(a) {
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };

export const litFraction = owned => owned <= 0 ? 0 : Math.min(1, 0.06 + 0.94 * Math.log10(owned + 1) / Math.log10(150));

function glyph(x, p, cx, cy, r, k) {
  x.beginPath();
  switch (p) {
    case 'dots': x.arc(cx, cy, r * 0.45, 0, 7); x.fill(); return;
    case 'stripes': x.fillRect(cx - r * 0.6, cy - r, r * 0.38, r * 2); x.fillRect(cx + r * 0.22, cy - r, r * 0.38, r * 2); return;
    case 'grid': x.strokeRect(cx - r * 0.8, cy - r * 0.8, r * 1.6, r * 1.6); x.fillRect(cx - r * 0.25, cy - r * 0.25, r * 0.5, r * 0.5); return;
    case 'waves': x.moveTo(cx - r, cy); x.bezierCurveTo(cx - r * 0.4, cy - r * 1.3, cx + r * 0.4, cy + r * 1.3, cx + r, cy); break;
    case 'hex':
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6; x.lineTo(cx + r * 0.9 * Math.cos(a), cy + r * 0.9 * Math.sin(a)); }
      x.closePath(); break;
    case 'rings': x.arc(cx, cy, r * 0.85, 0, 7); x.moveTo(cx + r * 0.38, cy); x.arc(cx, cy, r * 0.38, 0, 7); break;
    case 'braid':
      x.moveTo(cx - r, cy - r); x.quadraticCurveTo(cx + r, cy, cx - r, cy + r);
      x.moveTo(cx + r, cy - r); x.quadraticCurveTo(cx - r, cy, cx + r, cy + r); break;
    case 'cross': x.fillRect(cx - r, cy - r * 0.18, r * 2, r * 0.36); x.fillRect(cx - r * 0.18, cy - r, r * 0.36, r * 2); return;
    case 'chevron': x.moveTo(cx - r * 0.6, cy - r * 0.8); x.lineTo(cx + r * 0.5, cy); x.lineTo(cx - r * 0.6, cy + r * 0.8); break;
    case 'orbit': {
      x.arc(cx, cy, r * 0.8, 0, 7); x.stroke(); x.beginPath();
      const a = k * 2.4; x.arc(cx + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.8, r * 0.28, 0, 7); x.fill(); return;
    }
    case 'shells':
      x.strokeRect(cx - r, cy - r, 2 * r, 2 * r); x.strokeRect(cx - r * 0.55, cy - r * 0.55, r * 1.1, r * 1.1);
      x.fillRect(cx - r * 0.18, cy - r * 0.18, r * 0.36, r * 0.36); return;
    case 'loop': // a figure of eight: a closed timelike curve
      x.moveTo(cx, cy);
      x.bezierCurveTo(cx + r * 0.6, cy - r * 0.9, cx + r * 1.1, cy + r * 0.6, cx, cy);
      x.bezierCurveTo(cx - r * 0.6, cy + r * 0.9, cx - r * 1.1, cy - r * 0.6, cx, cy); break;
    case 'bubbles':
      x.arc(cx - r * 0.35, cy - r * 0.3, r * 0.45, 0, 7);
      x.moveTo(cx + r * 0.75, cy + r * 0.35); x.arc(cx + r * 0.45, cy + r * 0.35, r * 0.3, 0, 7);
      x.moveTo(cx - r * 0.1, cy + r * 0.7); x.arc(cx - r * 0.3, cy + r * 0.7, r * 0.2, 0, 7); break;
    case 'spiral':
      for (let i = 0; i <= 24; i++) { const a = i * 0.5 + k, d = r * (0.1 + i / 24 * 0.85); x.lineTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d); }
      break;
    case 'star':
      for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, d = i % 2 ? r * 0.38 : r * 0.95; x.lineTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d); }
      x.closePath(); x.fill(); return;
    case 'tree': // branching multiway paths
      x.moveTo(cx, cy + r); x.lineTo(cx, cy);
      x.lineTo(cx - r * 0.7, cy - r * 0.7); x.moveTo(cx, cy); x.lineTo(cx + r * 0.7, cy - r * 0.7);
      x.moveTo(cx - r * 0.35, cy - r * 0.35); x.lineTo(cx - r * 0.1, cy - r * 0.95); x.moveTo(cx + r * 0.35, cy - r * 0.35); x.lineTo(cx + r * 0.1, cy - r * 0.95); break;
    case 'brain':
      x.arc(cx - r * 0.3, cy, r * 0.55, Math.PI * 0.5, Math.PI * 1.5); x.arc(cx + r * 0.3, cy, r * 0.55, -Math.PI * 0.5, Math.PI * 0.5);
      x.closePath(); x.moveTo(cx, cy - r * 0.55); x.lineTo(cx, cy + r * 0.55); break;
    case 'nest': // a box inside a rotated box inside a box
      x.strokeRect(cx - r * 0.95, cy - r * 0.95, r * 1.9, r * 1.9);
      x.moveTo(cx, cy - r * 0.8); x.lineTo(cx + r * 0.8, cy); x.lineTo(cx, cy + r * 0.8); x.lineTo(cx - r * 0.8, cy); x.closePath();
      x.stroke(); x.fillRect(cx - r * 0.22, cy - r * 0.22, r * 0.44, r * 0.44); return;
    case 'zero':
      x.ellipse(cx, cy, r * 0.6, r * 0.9, 0, 0, 7); x.moveTo(cx + r * 0.55, cy - r * 0.8); x.lineTo(cx - r * 0.55, cy + r * 0.8); break;
    case 'membrane': // two branes bowing toward a collision
      x.moveTo(cx - r, cy - r * 0.75); x.quadraticCurveTo(cx, cy + r * 0.05, cx + r, cy - r * 0.75);
      x.moveTo(cx - r, cy + r * 0.75); x.quadraticCurveTo(cx, cy - r * 0.05, cx + r, cy + r * 0.75);
      x.stroke(); x.beginPath(); x.arc(cx, cy, r * 0.16, 0, 7); x.fill(); return;
    case 'weave': // over-under threads
      for (let i = -1; i <= 1; i++) {
        x.moveTo(cx - r, cy + i * r * 0.55); x.bezierCurveTo(cx - r * 0.3, cy + i * r * 0.55 - r * 0.35, cx + r * 0.3, cy + i * r * 0.55 + r * 0.35, cx + r, cy + i * r * 0.55);
        x.moveTo(cx + i * r * 0.55, cy - r); x.lineTo(cx + i * r * 0.55, cy + r);
      }
      break;
    case 'omega':
      x.arc(cx, cy - r * 0.05, r * 0.62, Math.PI * 0.75, Math.PI * 2.25);
      x.moveTo(cx - r * 0.85, cy + r * 0.75); x.lineTo(cx - r * 0.3, cy + r * 0.75); x.lineTo(cx - r * 0.44, cy + r * 0.4);
      x.moveTo(cx + r * 0.85, cy + r * 0.75); x.lineTo(cx + r * 0.3, cy + r * 0.75); x.lineTo(cx + r * 0.44, cy + r * 0.4); break;
    case 'aleph': // ℵ: a diagonal with two hooks
      x.moveTo(cx - r * 0.7, cy - r * 0.85); x.lineTo(cx + r * 0.7, cy + r * 0.85);
      x.moveTo(cx + r * 0.6, cy - r * 0.85); x.quadraticCurveTo(cx + r * 0.65, cy - r * 0.1, cx + r * 0.1, cy - r * 0.05);
      x.moveTo(cx - r * 0.1, cy + r * 0.05); x.quadraticCurveTo(cx - r * 0.65, cy + r * 0.1, cx - r * 0.6, cy + r * 0.85); break;
    default: x.arc(cx, cy, r * 0.5, 0, 7); x.fill(); x.beginPath(); x.arc(cx, cy, r * 0.95, 0, 7);
  }
  x.stroke();
}

export class Die {
  // fixed > 0: render at a fixed size into an offscreen canvas (used as a WebGL texture).
  // fixed > 0 (WebGL mode): the floor plan is a static texture of that size, and the moving parts
  // (pulses, flashes, ripples) go on a separate, smaller transparent canvas of size overlay.
  constructor(canvas, { onClick, onAnomaly }, fixed = 0, overlay = 768) {
    Object.assign(this, { c: canvas, ctx: canvas.getContext('2d'), onClick, onAnomaly });
    this.stat = document.createElement('canvas');
    this.glow = document.createElement('canvas');
    this.bloom = document.createElement('canvas');
    this.pulses = []; this.fx = []; this.anomaly = null; this.t = 0; this.sheen = 0; this.sheenNow = 0;
    this.lit = new Array(TIERS).fill(0); this.palette = [];
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.version = 0;
    if (fixed) { this.opaque = true; this.overlayS = overlay; this.setSize(fixed, 1); return; }
    new ResizeObserver(() => this.resize()).observe(canvas);
    canvas.addEventListener('pointerdown', e => this.pointer(e));
  }

  layout(seed, n) {
    const r = rng(seed), P = 2, macros = [], chans = [];
    const split = (b, d) => {
      const vert = b.w === b.h ? r() < 0.5 : b.w > b.h, len = vert ? b.w : b.h;
      if (len < 6 || (d > 1 && b.w * b.h < 14 + r() * 40)) { macros.push(b); return; }
      const k = Math.max(2, Math.min(len - 3, Math.round(len * (0.3 + r() * 0.4))));
      if (vert) {
        chans.push([b.x + k + 0.5, b.y, b.x + k + 0.5, b.y + b.h, d]);
        split({ x: b.x, y: b.y, w: k, h: b.h }, d + 1);
        split({ x: b.x + k + 1, y: b.y, w: b.w - k - 1, h: b.h }, d + 1);
      } else {
        chans.push([b.x, b.y + k + 0.5, b.x + b.w, b.y + k + 0.5, d]);
        split({ x: b.x, y: b.y, w: b.w, h: k }, d + 1);
        split({ x: b.x, y: b.y + k + 1, w: b.w, h: b.h - k - 1 }, d + 1);
      }
    };
    split({ x: P, y: P, w: n - 2 * P, h: n - 2 * P }, 0);
    const a = P - 0.5, z = n - P + 0.5;
    chans.push([a, a, z, a, 0], [z, a, z, z, 0], [z, z, a, z, 0], [a, z, a, a, 0]);

    // Outer macros get early tiers, the core is reserved for the exotic ones.
    const c = n / 2, total = macros.reduce((t, m) => t + m.w * m.h, 0);
    macros.forEach(m => { m.dist = Math.hypot(m.x + m.w / 2 - c, m.y + m.h / 2 - c); });
    macros.sort((p, q) => q.dist - p.dist);
    let acc = 0;
    this.cells = Array.from({ length: TIERS }, () => []);
    for (const m of macros) {
      m.tier = Math.min(TIERS - 1, Math.floor(acc / total * TIERS));
      acc += m.w * m.h;
      for (let y = m.y; y < m.y + m.h; y++) for (let x = m.x; x < m.x + m.w; x++) this.cells[m.tier].push([x, y]);
    }
    Object.assign(this, { n, macros, chans, anomaly: null, pulses: [], fx: [] });
    this.lit.fill(0);
    this.drawStatic();
  }

  update(owned) {
    let changed = false;
    GENERATORS.forEach((g, i) => {
      const want = Math.ceil(litFraction(owned[g.id]) * this.cells[i].length);
      if (want === this.lit[i]) return;
      if (want > this.lit[i] && !this.reduced) {
        const fresh = this.cells[i].slice(this.lit[i], want).slice(-160);
        fresh.forEach(([x, y], j) => this.fx.push({ k: 'flash', x, y, t: -j * (0.45 / fresh.length), c: g.color }));
      }
      this.lit[i] = want; changed = true;
    });
    if (changed) { this.palette = GENERATORS.filter((g, i) => this.lit[i]).map(g => g.color); this.drawStatic(); }
  }

  resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2), w = this.c.clientWidth;
    if (w) this.setSize(Math.round(w * dpr), dpr);
  }

  setSize(S, dpr) {
    if (S === this.S) return;
    this.S = S; this.dpr = dpr;
    for (const cv of [this.stat, this.glow]) cv.width = cv.height = S;
    this.c.width = this.c.height = this.opaque ? this.overlayS : S;
    this.bloom.width = this.bloom.height = Math.max(1, Math.round(S / 6));
    this.drawStatic();
  }

  drawStatic() {
    if (!this.S || !this.n) return;
    const S = this.S, n = this.n, D = S * 0.9, o = (S - D) / 2, cs = D / n;
    Object.assign(this, { o, cs, D });
    const x = this.stat.getContext('2d');
    x.clearRect(0, 0, S, S);
    if (this.opaque) { x.fillStyle = '#0A0E2B'; x.fillRect(0, 0, S, S); }

    const sub = x.createLinearGradient(o, o, o + D, o + D);
    sub.addColorStop(0, '#1B2253'); sub.addColorStop(1, '#0E1332');
    x.fillStyle = sub; x.fillRect(o, o, D, D);

    x.fillStyle = 'rgba(170,185,255,0.08)';
    const dot = Math.max(1, cs * 0.12);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) x.fillRect(o + (i + 0.5) * cs - dot / 2, o + (j + 0.5) * cs - dot / 2, dot, dot);

    // Bond pads and their wires
    x.strokeStyle = rgba(COPPER, 0.25); x.lineWidth = Math.max(1, cs * 0.08);
    x.fillStyle = rgba(COPPER, 0.6);
    const padAt = [];
    for (let i = 3; i < n / 2; i += 2) padAt.push(i, n - 1 - i);
    this.pads = padAt;
    for (const i of padAt) {
      const p = o + i * cs, q = o + (i + 0.5) * cs;
      for (const [px, py, w, h, lx1, ly1, lx2, ly2] of [
        [p + cs * 0.15, o + cs * 0.3, cs * 0.7, cs * 0.9, q, o + cs * 1.2, q, o + cs * 1.5],
        [p + cs * 0.15, o + D - cs * 1.2, cs * 0.7, cs * 0.9, q, o + D - cs * 1.2, q, o + D - cs * 1.5],
        [o + cs * 0.3, p + cs * 0.15, cs * 0.9, cs * 0.7, o + cs * 1.2, q, o + cs * 1.5, q],
        [o + D - cs * 1.2, p + cs * 0.15, cs * 0.9, cs * 0.7, o + D - cs * 1.2, q, o + D - cs * 1.5, q],
      ]) {
        x.fillRect(px, py, w, h);
        x.beginPath(); x.moveTo(lx1, ly1); x.lineTo(lx2, ly2); x.stroke();
      }
    }

    x.lineCap = 'square';
    for (const [x1, y1, x2, y2, d] of this.chans) {
      x.strokeStyle = rgba(COPPER, d < 2 ? 0.5 : 0.26);
      x.lineWidth = Math.max(1, cs * (d < 2 ? 0.3 : 0.16));
      x.beginPath(); x.moveTo(o + x1 * cs, o + y1 * cs); x.lineTo(o + x2 * cs, o + y2 * cs); x.stroke();
    }

    const inset = cs * 0.12;
    for (const m of this.macros) {
      const col = GENERATORS[m.tier].color, on = this.lit[m.tier] > 0;
      const rx = o + m.x * cs + inset, ry = o + m.y * cs + inset, rw = m.w * cs - 2 * inset, rh = m.h * cs - 2 * inset;
      x.fillStyle = on ? rgba(col, 0.07) : 'rgba(8,11,34,0.55)';
      x.fillRect(rx, ry, rw, rh);
      x.strokeStyle = on ? rgba(col, 0.45) : 'rgba(150,170,255,0.12)';
      x.lineWidth = Math.max(1, cs * 0.06);
      x.strokeRect(rx, ry, rw, rh);
    }

    // Lit cells on their own layer, then a cheap downsampled bloom.
    const gx = this.glow.getContext('2d');
    gx.clearRect(0, 0, S, S);
    gx.lineWidth = Math.max(1, cs * 0.09);
    GENERATORS.forEach((g, t) => {
      gx.strokeStyle = gx.fillStyle = g.color;
      for (let k = 0; k < this.lit[t]; k++) {
        const [cx, cy] = this.cells[t][k];
        glyph(gx, g.pattern, o + (cx + 0.5) * cs, o + (cy + 0.5) * cs, cs * 0.34, k);
      }
    });
    const bx = this.bloom.getContext('2d'), B = this.bloom.width;
    bx.clearRect(0, 0, B, B);
    bx.imageSmoothingQuality = 'high';
    bx.drawImage(this.glow, 0, 0, B, B);
    x.save();
    x.globalCompositeOperation = 'lighter';
    x.imageSmoothingQuality = 'high';
    x.globalAlpha = this.opaque ? 0.4 : 0.9;
    x.drawImage(this.bloom, 0, 0, S, S);
    x.globalAlpha = 1;
    x.drawImage(this.glow, 0, 0);
    x.restore();
    this.version++;
  }

  // Solar-flare fragments are short-lived: life 3.5 seconds instead of 13.
  spawnAnomaly(life = 13, flare = false) {
    const n = this.n;
    this.anomaly = { x: 4 + Math.random() * (n - 8), y: 4 + Math.random() * (n - 8), t: 0, life, flare };
  }

  burst(cx, cy, text) {
    this.fx.push({ k: 'ripple', x: cx, y: cy, t: 0 });
    if (text) this.fx.push({ k: 'text', x: cx, y: cy, t: 0, s: text });
    if (this.fx.length > 700) this.fx.splice(0, this.fx.length - 700);
  }

  pointer(e) {
    if (!this.S) return;
    const k = this.S / this.c.clientWidth;
    this.hitCell((e.offsetX * k - this.o) / this.cs, (e.offsetY * k - this.o) / this.cs);
  }

  hitUV(u, v) { this.hitCell((u * this.S - this.o) / this.cs, ((1 - v) * this.S - this.o) / this.cs); }

  hitCell(cx, cy) {
    if (this.anomaly && Math.hypot(cx - this.anomaly.x, cy - this.anomaly.y) < 2.6) return this.collect();
    if (cx < -1 || cy < -1 || cx > this.n + 1 || cy > this.n + 1) return;
    this.onClick(cx, cy);
  }

  keyPress() {
    if (this.anomaly) return this.collect();
    const j = () => this.n * (0.25 + Math.random() * 0.5);
    this.onClick(j(), j());
  }

  collect() {
    const { x, y, flare } = this.anomaly;
    this.anomaly = null;
    for (let i = 0; i < 3; i++) this.fx.push({ k: 'ripple', x, y, t: -i * 0.12, big: true });
    this.onAnomaly(x, y, flare);
  }

  frame(dt, rate) {
    if (!this.S || !this.n) return;
    this.t += dt;
    const { ctx: x, o, cs, n, S, D } = this;
    if (this.opaque) {
      const k = this.overlayS / S;
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.clearRect(0, 0, this.overlayS, this.overlayS);
      x.setTransform(k, 0, 0, k, 0, 0);
    } else {
      x.clearRect(0, 0, S, S);
      x.drawImage(this.stat, 0, 0);
    }
    x.globalCompositeOperation = 'lighter';

    // Thin-film frame: the iridescence of a polished wafer edge.
    const cg = x.createConicGradient ? x.createConicGradient(this.t * 0.2, S / 2, S / 2) : x.createLinearGradient(o, o, o + D, o + D);
    FILM.forEach((c, i) => cg.addColorStop(i / (FILM.length - 1), c));
    const fo = o - cs * 0.55, fw = D + cs * 1.1;
    x.strokeStyle = cg;
    x.globalAlpha = 0.14; x.lineWidth = Math.min(cs * 1.1, o * 0.8); x.strokeRect(fo, fo, fw, fw);
    x.globalAlpha = 0.9; x.lineWidth = Math.max(1.5, cs * 0.22); x.strokeRect(fo, fo, fw, fw);
    x.globalAlpha = 1;

    // Sheen that follows the pointer tilt (the 3D scene lights the die itself).
    if (!this.opaque) this.drawSheen(x, dt);

    this.drawHeat(x);
    this.drawPulses(x, dt, rate);
    this.drawFx(x, dt);
    this.drawAnomaly(x, dt);
    x.globalCompositeOperation = 'source-over';
  }

  // Hot spots bloom on the die as thermal load passes 80%.
  drawHeat(x) {
    const hot = Math.min(1, Math.max(0, ((this.load || 0) - 0.8) / 0.5));
    if (!hot) return;
    const { o, D, t } = this;
    for (const [fx, fy, ph] of [[0.34, 0.4, 0], [0.64, 0.58, 2.1], [0.5, 0.27, 4.2], [0.3, 0.72, 1.3]]) {
      const cx = o + fx * D, cy = o + fy * D, r = D * (0.16 + 0.05 * Math.sin(t * 1.7 + ph));
      const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
      const a = hot * (0.28 + 0.1 * Math.sin(t * 6 + ph));
      g.addColorStop(0, `rgba(255, 120, 60, ${a})`);
      g.addColorStop(0.5, `rgba(255, 60, 40, ${a * 0.4})`);
      g.addColorStop(1, 'rgba(255, 40, 40, 0)');
      x.fillStyle = g;
      x.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
  }

  drawSheen(x, dt) {
    const { o, D } = this;
    this.sheenNow += (this.sheen - this.sheenNow) * Math.min(1, dt * 4);
    const sx = o + D * (0.5 + this.sheenNow * 0.55);
    const sg = x.createLinearGradient(sx - D * 0.5, o, sx + D * 0.5, o + D);
    sg.addColorStop(0.40, 'rgba(155,123,255,0)');
    sg.addColorStop(0.47, 'rgba(155,123,255,0.07)');
    sg.addColorStop(0.53, 'rgba(94,224,214,0.08)');
    sg.addColorStop(0.60, 'rgba(94,224,214,0)');
    x.fillStyle = sg; x.fillRect(o, o, D, D);
  }

  drawPulses(x, dt, rate) {
    const { o, cs } = this, pal = this.palette;
    const want = this.reduced ? 6 : Math.min(180, 5 + Math.log10(rate + 1) * 14);
    for (let i = 0; i < 4 && this.pulses.length < want; i++) {
      const ch = this.chans[(Math.random() * this.chans.length) | 0];
      const len = Math.hypot(ch[2] - ch[0], ch[3] - ch[1]);
      this.pulses.push({ ch, len, p: 0, fwd: Math.random() < 0.5, v: (6 + Math.random() * 16) * (1 + Math.log10(rate + 1) * 0.04), c: pal.length ? pal[(Math.random() * pal.length) | 0] : COPPER });
    }
    x.lineCap = 'round';
    this.pulses = this.pulses.filter(p => {
      p.p += p.v * dt / p.len;
      if (p.p >= 1) return false;
      const [x1, y1, x2, y2] = p.ch;
      const f = p.fwd ? p.p : 1 - p.p, tail = Math.max(0, Math.min(1, f + (p.fwd ? -1 : 1) * 2.6 / p.len));
      const hx = o + (x1 + (x2 - x1) * f) * cs, hy = o + (y1 + (y2 - y1) * f) * cs;
      x.strokeStyle = rgba(p.c, 0.45); x.lineWidth = cs * 0.22;
      x.beginPath(); x.moveTo(o + (x1 + (x2 - x1) * tail) * cs, o + (y1 + (y2 - y1) * tail) * cs); x.lineTo(hx, hy); x.stroke();
      x.fillStyle = rgba(p.c, 0.22); x.beginPath(); x.arc(hx, hy, cs * 0.55, 0, 7); x.fill();
      x.fillStyle = 'rgba(255,255,255,0.9)'; x.beginPath(); x.arc(hx, hy, cs * 0.15, 0, 7); x.fill();
      return true;
    });
  }

  drawFx(x, dt) {
    const { o, cs } = this;
    this.fx = this.fx.filter(f => {
      f.t += dt;
      if (f.t < 0) return true;
      const px = o + f.x * cs, py = o + f.y * cs;
      if (f.k === 'flash') {
        const a = 1 - f.t / 0.7;
        if (a <= 0) return false;
        const s = cs * (0.9 + (1 - a) * 0.8);
        x.fillStyle = rgba(f.c, a * 0.85);
        x.fillRect(px + cs / 2 - s / 2, py + cs / 2 - s / 2, s, s);
        return true;
      }
      if (f.k === 'ripple') {
        const life = f.big ? 0.9 : 0.55, a = 1 - f.t / life;
        if (a <= 0) return false;
        x.strokeStyle = f.big ? `rgba(242,196,107,${a * 0.8})` : `rgba(94,224,214,${a * 0.7})`;
        x.lineWidth = cs * (f.big ? 0.35 : 0.2);
        x.beginPath(); x.arc(px, py, cs * (0.8 + f.t * (f.big ? 26 : 16)), 0, 7); x.stroke();
        return true;
      }
      const a = 1 - f.t / 1.1;
      if (a <= 0) return false;
      x.font = `600 ${Math.max(12 * this.dpr, cs * 1.3)}px "Sup Display", "Chakra Petch", sans-serif`;
      x.textAlign = 'center';
      x.fillStyle = `rgba(235,240,255,${a})`;
      x.fillText(f.s, px, py - cs * (1 + f.t * 3.5));
      return true;
    });
  }

  drawAnomaly(x, dt) {
    const an = this.anomaly;
    if (!an) return;
    an.t += dt;
    if (an.t > an.life) { this.anomaly = null; return; }
    const { o, cs } = this, px = o + an.x * cs, py = o + an.y * cs;
    const fade = Math.min(1, an.t / (an.flare ? 0.2 : 0.6), (an.life - an.t) / (an.flare ? 0.8 : 1.5));
    const r = cs * (1.7 + 0.35 * Math.sin(an.t * 6));
    const halo = x.createRadialGradient(px, py, 0, px, py, r * 2.6);
    halo.addColorStop(0, `rgba(255,250,230,${0.9 * fade})`);
    halo.addColorStop(0.25, an.flare ? `rgba(255,120,80,${0.55 * fade})` : `rgba(242,196,107,${0.45 * fade})`);
    halo.addColorStop(1, 'rgba(255,126,182,0)');
    x.fillStyle = halo; x.beginPath(); x.arc(px, py, r * 2.6, 0, 7); x.fill();
    x.save();
    x.translate(px, py); x.rotate(an.t * 0.8);
    x.fillStyle = `rgba(255,255,255,${fade})`;
    x.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? r * 0.28 : r * 1.4; x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    x.closePath(); x.fill();
    x.strokeStyle = `rgba(242,196,107,${0.7 * fade})`; x.lineWidth = cs * 0.12;
    x.setLineDash([cs * 0.5, cs * 0.4]);
    x.beginPath(); x.arc(0, 0, r * 1.9, 0, 7); x.stroke();
    x.restore();
  }
}
