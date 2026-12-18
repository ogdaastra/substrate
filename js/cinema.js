// Prestige cinematics: a short film on the real chip each time you reset a layer by hand.
// A node shrink tapes out a new mask set, a paradigm shift dissolves the chip into mathematics,
// and escaping the simulation breaks the screen itself. Each sequence is a function of its clock t,
// so a skip or a dropped frame never puts it out of step.
import {
  Scene, PerspectiveCamera, Mesh, Points, LineSegments, PlaneGeometry, CircleGeometry, BufferGeometry, BufferAttribute,
  ShaderMaterial, LineBasicMaterial, CanvasTexture, Color, Vector2, Vector3, AdditiveBlending, SRGBColorSpace, LinearFilter,
  RenderPass, ShaderPass,
} from '../vendor/three.min.js';
import { count } from './format.js';

const FACE_Z = 0.0255, NORMAL = 1, DOUBLE = 2;
const $ = id => document.getElementById(id);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const span = (t, a, b) => clamp((t - a) / (b - a));
const smooth = k => k * k * (3 - 2 * k);
const inOut = k => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
const outCubic = k => 1 - (1 - k) ** 3;
const inCubic = k => k ** 3;
const outExpo = k => (k >= 1 ? 1 : 1 - 2 ** (-10 * k));
const outBack = k => 1 + 2.70158 * (k - 1) ** 3 + 1.70158 * (k - 1) ** 2;
// Rises over a..b, falls over c..d.
const bump = (t, a, b, c, d) => smooth(span(t, a, b)) * (1 - smooth(span(t, c, d)));
const hash = (a, b = 0) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const plural = (n, unit) => `${count(n)} ${unit}${n === 1 ? '' : 's'}`;

const GLSL = `
float hash21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
mat2 rot2(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
float ease(float x){ x = clamp(x, 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }
vec3 rx(vec3 p, float a){ p.yz = rot2(a) * p.yz; return p; }
vec3 ry(vec3 p, float a){ p.xz = rot2(a) * p.xz; return p; }
vec3 film(float t){ return 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67))); }
`;
const UV_VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
// A camera-facing quad of size uSize around its origin, for glows and stars.
const BILLBOARD = `
uniform float uSize; varying vec2 vP;
void main(){ vP = position.xy * 2.0; vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); mv.xy += position.xy * uSize; gl_Position = projectionMatrix * mv; }`;

// Glyph atlases for text made of particles: 8×8 cells, white on transparent.
const SETS = {
  math: '∀∃λ∞⊢∴Σ∫∂≡⊕¬→ℵπΩ∅∈⊂∧∨≠≈√∇ΔΦΨθμ⊗⊥⊤⊨ℕℤℚℝℂ∮∝⊆∩∪≤≥±×∘αβγδεζηκξρστφχω',
  code: '01010110ABCDEF23456789<>{}[]/=+*#$%&?:;!^~|01ΣΛΞΠΦΨΩλμπ∂∇∞≡≠01',
  phys: 'αħcGΛkεμπ∞ΩΦΨ∂∇∫ΣΔθλνρστφωℏ≈∝±√ēγβ⊗',
};
const ATLAS = {};
function atlas(set) {
  if (ATLAS[set]) return ATLAS[set];
  const N = 8, C = 64, cv = document.createElement('canvas');
  cv.width = cv.height = N * C;
  const x = cv.getContext('2d');
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = `600 ${C * 0.66}px "Chakra Petch", "Segoe UI Symbol", "Cambria Math", "Noto Sans Math", "DejaVu Sans", sans-serif`;
  const chars = [...SETS[set]];
  for (let i = 0; i < 64; i++) x.fillText(chars[i % chars.length], (i % N + 0.5) * C, (Math.floor(i / N) + 0.55) * C);
  const tex = new CanvasTexture(cv);
  tex.minFilter = LinearFilter; tex.generateMipmaps = false;
  return (ATLAS[set] = tex);
}
const GLYPH_FRAG = `
uniform sampler2D uAtlas;
varying vec2 vCell; varying vec3 vCol; varying float vA;
void main(){
  vec2 uv = (vCell + gl_PointCoord) / 8.0;
  uv.y = 1.0 - uv.y;
  float g = texture2D(uAtlas, uv).a;
  if (g * vA < 0.01) discard;
  gl_FragColor = vec4(vCol, g * vA);
}`;

// Screen-space effects, applied after bloom: glitches, chromatic aberration, radial blur, a shockwave,
// colour grading, a cracked-glass overlay and an endless wall of screens.
const FX = {
  uniforms: {
    tDiffuse: { value: null }, uRes: { value: new Vector2(1, 1) }, uTime: { value: 0 },
    uAberr: { value: 0 }, uGlitch: { value: 0 }, uScan: { value: 0 }, uInvert: { value: 0 }, uZoom: { value: 0 },
    uDesat: { value: 0 }, uDark: { value: 0 }, uHue: { value: 0 }, uNoise: { value: 0 },
    uFlash: { value: [1, 1, 1, 0] }, uWarp: { value: [0.5, 0.5, 0, 0] },
    uWall: { value: 0 }, uCam: { value: [1, 0, 0, 0] }, uMark: { value: 0 },
    uCrack: { value: [0.5, 0.5, 0, 0] }, uSites: { value: Array.from({ length: 40 }, () => new Vector2(-9, -9)) }, uNSites: { value: 0 },
  },
  vertexShader: UV_VERT,
  fragmentShader: `
uniform sampler2D tDiffuse; uniform vec2 uRes; uniform float uTime;
uniform float uAberr, uGlitch, uScan, uInvert, uZoom, uDesat, uDark, uHue, uNoise, uWall, uMark;
uniform vec4 uFlash, uWarp, uCam, uCrack;
uniform vec2 uSites[40]; uniform int uNSites;
varying vec2 vUv;
${GLSL}
vec3 hueShift(vec3 c, float a){
  const mat3 toY = mat3(0.299, 0.596, 0.211, 0.587, -0.274, -0.523, 0.114, -0.322, 0.312);
  const mat3 toR = mat3(1.0, 1.0, 1.0, 0.956, -0.272, -1.106, 0.621, -0.647, 1.703);
  vec3 y = toY * c; float h = atan(y.z, y.y) + a, ch = length(y.yz);
  return toR * vec3(y.x, ch * cos(h), ch * sin(h));
}
// A wall of screens seen by a virtual camera (distance, pitch, yaw, roll). At distance 1 with no turn,
// the middle screen fills the view exactly, so the effect can start and end invisibly.
vec3 wall(vec2 uv, float asp){
  vec2 p = (uv - 0.5) * vec2(asp, 1.0);
  vec3 ro = vec3(0.0, 0.0, uCam.x), rd = vec3(p, -1.0);
  rd.xy = rot2(uCam.w) * rd.xy;
  ro.yz = rot2(uCam.y) * ro.yz; rd.yz = rot2(uCam.y) * rd.yz;
  ro.xz = rot2(uCam.z) * ro.xz; rd.xz = rot2(uCam.z) * rd.xz;
  if (rd.z > -1e-4) return vec3(0.0);
  float s = -ro.z / rd.z;
  vec2 hit = ro.xy + rd.xy * s;
  vec2 pitch = vec2(asp, 1.0) * 1.07;
  vec2 cell = hit / pitch, id = floor(cell + 0.5);
  vec2 local = (cell - id) * pitch, suv = local / vec2(asp, 1.0) + 0.5;
  vec2 b = abs(local) - vec2(asp, 1.0) * 0.5;
  float m = max(b.x, b.y);
  float fog = exp(-max(0.0, s - 1.0) * 0.07);
  bool home = id.x == 0.0 && id.y == 0.0;
  vec3 col;
  if (m < 0.0) {
    vec2 fw = fwidth(suv);
    vec3 c = texture2D(tDiffuse, suv).rgb;
    float blur = clamp(max(fw.x, fw.y) * 300.0, 0.0, 1.0);
    c = mix(c, (c + texture2D(tDiffuse, suv + vec2(fw.x, 0.0)).rgb + texture2D(tDiffuse, suv - vec2(fw.x, 0.0)).rgb
      + texture2D(tDiffuse, suv + vec2(0.0, fw.y)).rgb + texture2D(tDiffuse, suv - vec2(0.0, fw.y)).rgb) / 5.0, blur);
    if (!home) {
      c = hueShift(c, hash21(id + 0.37) * 6.2831) * (0.45 + 0.7 * hash21(id + 3.1));
      float st = step(0.94, hash21(id + floor(uTime * 7.0)));
      c = mix(c, vec3(hash21(suv * uRes + uTime * 61.0)) * 0.5, st);
      c *= 0.85 + 0.15 * sin(suv.y * 900.0);
    } else c += vec3(1.0, 0.12, 0.2) * uMark * smoothstep(-0.035, 0.0, m) * 3.0;
    col = c;
  } else {
    col = mix(vec3(0.05, 0.06, 0.1), vec3(0.012, 0.014, 0.028), smoothstep(0.0, 0.025, m));
    if (home) col += vec3(1.0, 0.1, 0.2) * uMark * exp(-m * 60.0) * 2.0;
    float led = step(length(local - vec2(asp * 0.5 - 0.06, -0.535)), 0.007);
    col += led * mix(vec3(0.2, 1.0, 0.5), vec3(1.0, 0.3, 0.2), step(0.85, hash21(id))) * 2.0;
  }
  return col * fog;
}
void main(){
  float asp = uRes.x / uRes.y;
  vec2 uv = vUv;
  if (uWarp.w > 0.0) {
    vec2 d = (uv - uWarp.xy) * vec2(asp, 1.0);
    float r = length(d), k = exp(-pow((r - uWarp.z) * 14.0, 2.0)) * uWarp.w;
    uv -= d / max(r, 1e-4) / vec2(asp, 1.0) * k * 0.05;
  }
  if (uGlitch > 0.0) {
    float t = floor(uTime * 14.0);
    float row = floor(uv.y * (14.0 + 30.0 * hash21(vec2(t, 2.0))));
    float on = step(1.0 - uGlitch * 0.45, hash21(vec2(row, t)));
    uv.x += (hash21(vec2(row, t + 9.0)) - 0.5) * 0.18 * on * uGlitch;
    uv.y += step(0.97, hash21(vec2(t, 5.0))) * (hash21(vec2(t, 6.0)) - 0.5) * 0.06 * uGlitch;
  }
  float crack = 0.0, star = 0.0;
  if (uCrack.z > 0.0 && uNSites > 0) {
    vec2 q = uv * vec2(asp, 1.0);
    float best = 1e9; int bi = 0; vec2 a = vec2(0.0);
    for (int i = 0; i < 40; i++) { if (i >= uNSites) break; vec2 s = uSites[i] * vec2(asp, 1.0); float d = dot(q - s, q - s); if (d < best) { best = d; bi = i; a = s; } }
    float edge = 1e9;
    for (int i = 0; i < 40; i++) { if (i >= uNSites) break; if (i == bi) continue; vec2 b = uSites[i] * vec2(asp, 1.0); vec2 n = normalize(b - a); edge = min(edge, dot(q - (a + b) * 0.5, -n)); }
    vec2 c0 = uCrack.xy * vec2(asp, 1.0);
    float r = length(q - c0);
    float reach = smoothstep(uCrack.z * 1.6, uCrack.z * 1.6 - 0.08, r);
    crack = (1.0 - smoothstep(0.0, 0.0035, abs(edge))) * reach;
    uv += (vec2(hash21(vec2(float(bi), 1.0)), hash21(vec2(float(bi), 2.0))) - 0.5) * 0.012 * uCrack.w * reach;
    star = exp(-r * 22.0) * (1.0 - smoothstep(0.0, 1.0, uCrack.z)) * 3.0 + pow(abs(cos(atan(q.y - c0.y, q.x - c0.x) * 7.0)), 40.0) * exp(-r * 9.0) * reach;
  }
  vec3 col;
  if (uWall > 0.5) col = wall(uv, asp);
  else {
    vec2 dir = uv - 0.5;
    float ab = uAberr * 0.012 + uGlitch * 0.012;
    if (uZoom > 0.0) {
      vec3 acc = vec3(0.0);
      for (int i = 0; i < 14; i++) {
        vec2 qq = uv - dir * (float(i) / 13.0) * uZoom * 0.22;
        acc += vec3(texture2D(tDiffuse, qq + dir * ab).r, texture2D(tDiffuse, qq).g, texture2D(tDiffuse, qq - dir * ab).b);
      }
      col = acc / 14.0;
    } else col = vec3(texture2D(tDiffuse, uv + dir * ab).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - dir * ab).b);
  }
  if (uGlitch > 0.0) {
    float t = floor(uTime * 20.0);
    float bar = step(1.0 - uGlitch * 0.08, hash21(vec2(floor(vUv.y * 60.0), t)));
    col = mix(col, vec3(hash21(vec2(t, 1.0)), hash21(vec2(t, 2.0)), hash21(vec2(t, 3.0))) * 1.5, bar * 0.7);
    col *= 1.0 - uGlitch * 0.25 * step(0.5, fract(vUv.y * uRes.y * 0.5));
  }
  col += (crack * 1.6 + star) * vec3(0.85, 0.95, 1.0);
  float l = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(col, vec3(l), uDesat);
  if (uHue != 0.0) col = hueShift(col, uHue);
  col = mix(col, vec3(1.0) - clamp(col, 0.0, 1.0), uInvert);
  col *= 1.0 - uDark;
  if (uScan > 0.0) col *= 1.0 - uScan * 0.4 * (0.5 + 0.5 * sin(vUv.y * uRes.y * 1.6));
  if (uNoise > 0.0) col += (hash21(vUv * uRes + fract(uTime) * 97.0) - 0.5) * uNoise;
  col = mix(col, uFlash.rgb, uFlash.w);
  gl_FragColor = vec4(col, 1.0);
}`,
};
const FX_KEYS = ['uAberr', 'uGlitch', 'uScan', 'uInvert', 'uZoom', 'uDesat', 'uDark', 'uHue', 'uNoise', 'uWall', 'uMark', 'uNSites'];

// GPU-driven particle clouds: every attribute is filled once, and all motion lives in the shader.
function cloud(n, attrs) {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3));
  for (const [name, size, fill] of attrs) {
    const a = new Float32Array(n * size);
    for (let i = 0; i < n; i++) { const v = fill(i); if (size === 1) a[i] = v; else a.set(v, i * size); }
    g.setAttribute(name, new BufferAttribute(a, size));
  }
  return g;
}
const mat = (vertexShader, fragmentShader, uniforms, o = {}) => new ShaderMaterial({
  vertexShader, fragmentShader, uniforms, transparent: true, depthWrite: false, blending: AdditiveBlending, ...o,
});
function points(geo, material) { const p = new Points(geo, material); p.frustumCulled = false; return p; }
function quad(w, h, material) { const m = new Mesh(new PlaneGeometry(w, h), material); m.frustumCulled = false; return m; }
function drop(o) {
  if (!o) return;
  o.parent?.remove(o);
  o.traverse?.(x => { x.geometry?.dispose(); x.material?.dispose(); });
}

// Colours of the chip face on an n×n grid, read from the die's floor plan, in linear light.
function sampleFace(die, n) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = n;
  const x = cv.getContext('2d', { willReadFrequently: true });
  x.drawImage(die.stat, 0, 0, n, n);
  const d = x.getImageData(0, 0, n, n).data, out = new Float32Array(n * n * 3);
  for (let i = 0; i < n * n; i++) for (let k = 0; k < 3; k++) out[i * 3 + k] = (d[i * 4 + k] / 255) ** 2.2;
  return out;
}

export class Cinema {
  constructor({ scene, die, ui, sfx, reduced, mobile }) {
    Object.assign(this, { sc: scene, die, ui, sfx, reduced, mobile });
    this.seq = null; this.t = 0; this.look = new Vector3();
    this.root = $('cine'); this.app = document.querySelector('.app');
    this.barT = this.root.querySelector('.cine-bar.top'); this.barB = this.root.querySelector('.cine-bar.bottom');
    this.fl = $('cineFlash'); this.kick = $('cineKicker'); this.title = $('cineTitle'); this.sub = $('cineSub'); this.term = $('cineTerm'); this.skipEl = $('cineSkip');
    if (matchMedia('(hover: none)').matches) this.skipEl.textContent = 'Tap to skip';
    this.root.addEventListener('pointerdown', e => { e.preventDefault(); this.skip(); });
    // While a film plays, game keys do nothing, and Escape, Space or Enter skips. Browser shortcuts still work.
    addEventListener('keydown', e => {
      if (!this.seq || e.ctrlKey || e.metaKey || e.altKey || /^F\d/.test(e.key)) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (['Escape', ' ', 'Enter'].includes(e.key)) this.skip();
    }, true);
  }

  get active() { return !!this.seq; }

  // GPU resources, made on first use: an overlay scene drawn over the world (before bloom) and a
  // screen-space effects pass (after bloom).
  attach() {
    if (this.fx || !this.sc) return;
    const sc = this.sc, comp = sc.composer;
    sc.renderer.localClippingEnabled = true;
    this.os = new Scene();
    this.oc = new PerspectiveCamera(50, 1, 0.01, 200);
    this.op = new RenderPass(this.os, this.oc);
    this.op.clear = false; this.op.clearDepth = true; this.op.enabled = false;
    comp.insertPass(this.op, 1);
    this.fx = new ShaderPass(FX);
    this.fx.enabled = false;
    comp.insertPass(this.fx, 3);
    this.u = this.fx.uniforms;
    this.bloom0 = sc.bloom.strength;
    this.bg0 = sc.scene.background.clone();
  }

  // kind: shrink, paradigm, escape, recompile, fork or apotheosis. peak runs the reset itself, at the
  // moment the screen hides it. Returns false if no film could start, so the caller resets plainly.
  play(kind, { peak, info = {} } = {}) {
    if (this.seq) return false;
    const lite = this.reduced || !this.sc;
    let seq;
    try {
      if (!lite) this.attach();
      seq = lite ? liteSeq(this, kind, info) : SEQS[kind](this, info);
    } catch (e) { console.error('Cinematic failed to start', e); return false; }
    Object.assign(this, { seq, lite, t: 0, peaked: false, peakFn: peak, skipping: false });
    this.root.hidden = false;
    this.root.dataset.kind = kind;
    document.body.classList.add('cine-on');
    this.ui.setHold(true);
    try {
      if (!lite) {
        this.fx.enabled = true; this.op.enabled = true;
        this.sc.cine = dt => { try { this.seq?.update(this.t, dt); } catch (e) { this.fail(e); } };
      }
      seq.start?.();
      // Compile every shader now rather than mid-film, where a hitch would show.
      if (!lite) { this.sc.renderer.compile(this.sc.scene, this.sc.camera); this.sc.renderer.compile(this.os, this.oc); }
    } catch (e) { this.fail(e); }
    return true;
  }

  // Called every animation frame by the main loop, before the scene renders.
  frame(dt) {
    const q = this.seq;
    if (!q) return;
    try {
      this.t += Math.min(dt, 0.1);
      if (!this.peaked && this.t >= q.peak) this.firePeak();
      if (!this.seq) return;
      q.dom?.(this.t);
      this.skipEl.style.opacity = this.t > 1 && this.t < q.dur - 1 ? 0.6 : 0;
      if (!this.fx?.enabled) q.update?.(this.t, dt);
      if (this.t >= q.dur) this.end();
    } catch (e) { this.fail(e); }
  }

  firePeak() {
    this.peaked = true;
    try { this.peakFn?.(); } finally { this.seq?.afterPeak?.(); }
  }

  // A bug in a film must never strand the game: finish the reset and put everything back.
  fail(e) {
    console.error('Cinematic error', e);
    if (!this.seq) return;
    if (!this.peaked) { this.peaked = true; try { this.peakFn?.(); } catch (e2) { console.error(e2); } }
    this.sfx.endScore?.();
    this.end();
  }

  skip() {
    const q = this.seq;
    if (!q || this.t < 0.6 || this.skipping) return;
    this.skipping = true;
    if (!this.peaked) this.firePeak();
    this.t = Math.max(this.t, q.dur - 0.75);
    this.sfx.endScore?.();
  }

  end() {
    const q = this.seq, sc = this.sc;
    this.seq = null;
    try { q?.dispose?.(); } catch (e) { console.error(e); }
    if (sc && this.fx) {
      sc.cine = null; sc.post = null;
      this.fx.enabled = false; this.op.enabled = false;
      for (const k of FX_KEYS) this.u[k].value = 0;
      this.u.uFlash.value[3] = 0; this.u.uWarp.value[3] = 0; this.u.uCrack.value[2] = 0;
      sc.camera.up.set(0, 1, 0); sc.camera.fov = 28;
      sc.bloom.strength = this.bloom0; sc.dustWarp = 1;
      sc.scene.background.copy(this.bg0);
      for (const o of [sc.chip, sc.wafer, sc.farShadow, sc.dust]) o.visible = true;
      sc.chip.scale.setScalar(1); sc.chip.position.set(0, 0, 0);
      this.clip(null);
      sc.resize();
    }
    // Let the last notes ring, then release the score's bus.
    this.sfx.endScore?.(3);
    for (const c of ['cine-on', 'cine-hide']) document.body.classList.remove(c);
    this.clearUI();
    this.root.hidden = true;
    this.root.classList.remove('red');
    this.term.classList.remove('dark');
    for (const el of [this.kick, this.title, this.sub, this.term]) { el.textContent = ''; el.style.opacity = ''; }
    this.bars(0); this.flash('#fff', 0);
    this.ui.setHold(false);
  }

  // Camera and chip pose, blended from the normal pose by w.
  pose({ pos, look, roll = 0, fov = 28, rot = [0, 0, 0], cpos = [0, 0, 0], scale = 1, center = 1 }, w) {
    const sc = this.sc, cam = sc.camera, c = sc.chip;
    if (pos) cam.position.lerp(pos, w);
    this.look.set(0, 0, 0);
    if (look) this.look.lerp(look, w);
    const r = roll * w;
    cam.up.set(Math.sin(r), Math.cos(r), 0);
    cam.lookAt(this.look);
    cam.fov = lerp(28, fov, w);
    sc.center(center * w);
    c.rotation.set(lerp(c.rotation.x, rot[0], w), lerp(c.rotation.y, rot[1], w), lerp(c.rotation.z, rot[2], w));
    c.position.set(lerp(0, cpos[0], w), lerp(0, cpos[1], w), lerp(c.position.z, cpos[2], w));
    c.scale.setScalar(lerp(1, scale, w));
  }

  // Camera position on a sphere around the chip: el is the angle above the chip's plane.
  orbit(r, az, el, out = new Vector3()) {
    const ce = Math.cos(el);
    return out.set(r * ce * Math.sin(az), -r * ce * Math.cos(az), r * Math.sin(el));
  }

  // The chip's own materials, for clipping the real chip in a dissolve.
  chipMats() {
    if (this.mats) return this.mats;
    const out = [];
    this.sc.chip.traverse(o => { if (o !== this.sc.chip && o.material && !o.userData.cine) out.push(o.material); });
    return (this.mats = out);
  }
  clip(plane) { if (this.sc) for (const m of this.chipMats()) m.clippingPlanes = plane ? [plane] : null; }

  // Keeps the overlay camera and the effect pass matched to the window. Returns the aspect ratio.
  syncOverlay() {
    const a = this.sc.vw / this.sc.vh;
    if (this.oc.aspect !== a) { this.oc.aspect = a; this.oc.updateProjectionMatrix(); }
    this.u.uRes.value.set(this.sc.vw * this.sc.pr, this.sc.vh * this.sc.pr);
    this.u.uTime.value = this.sc.t;
    return a;
  }
  // Point sprite scale for a camera with this vertical field of view.
  pointScale(fov) { return this.sc.vh * this.sc.pr / (2 * Math.tan(fov * Math.PI / 360)); }

  // DOM: letterbox bars, a full-screen flash, and three lines of text that decode into place.
  bars(k) { const s = `scaleY(${k.toFixed(4)})`; if (this.barT.style.transform !== s) { this.barT.style.transform = s; this.barB.style.transform = s; } }
  flash(color, a) { this.fl.style.background = color; this.fl.style.opacity = a; }
  fade(el, t, t0, t1) { el.style.opacity = clamp(Math.min((t - t0) / 0.2, 1 - (t - t1) / 0.35)); }
  say(el, str, t, t0, t1, dur = 0.55) {
    const k = (t - t0) / dur, chars = [...str];
    let out = '';
    for (let i = 0; i < chars.length; i++) {
      const c = chars[i], th = i / Math.max(1, chars.length) * 0.7;
      if (c === ' ' || k >= th + 0.3) out += c;
      else if (k >= th) out += SCRAMBLE[Math.floor(hash(i, Math.floor(t * 30)) * SCRAMBLE.length)];
      else out += '\u2007';
    }
    if (el.textContent !== out) el.textContent = out;
    this.fade(el, t, t0, t1);
  }
  // Cues: [element, text, start, end, decode seconds]. Each line shows its newest live cue. A function
  // of t gives a live value (a counter, a total) that changes without the decode effect.
  cues(list, t) {
    for (const el of [this.kick, this.title, this.sub]) {
      let c = null;
      for (let i = list.length - 1; i >= 0 && !c; i--) if (list[i][0] === el && t >= list[i][2] && t < list[i][3] + 0.35) c = list[i];
      if (!c) { if (el.textContent) el.textContent = ''; el.style.opacity = 0; continue; }
      if (typeof c[1] === 'function') {
        const v = String(c[1](t));
        if (el.textContent !== v) el.textContent = v;
        this.fade(el, t, c[2], c[3]);
      } else this.say(el, c[1], t, c[2], c[3], c[4]);
    }
  }
  type(lines, t) {
    let out = '';
    for (const [t0, line] of lines) {
      if (t < t0) break;
      out += `${line.slice(0, Math.floor((t - t0) * 70))}\n`;
    }
    if (out && Math.floor(t * 3) % 2) out = `${out.replace(/\n$/, '')}\u2588\n`;
    if (this.term.textContent !== out) this.term.textContent = out;
  }

  // The real interface: hidden, glitched, or switched off like an old monitor.
  hideUI(on) { document.body.classList.toggle('cine-hide', on); }
  glitchUI(on, t) {
    const st = this.app.style;
    if (!on) { st.transform = st.filter = st.clipPath = ''; return; }
    const h = k => hash(Math.floor(t * 14), k), top = h(1) * 70;
    st.transform = `translate(${((h(3) - 0.5) * 18).toFixed(1)}px, ${((h(4) - 0.5) * 4).toFixed(1)}px) skewX(${((h(5) - 0.5) * 6).toFixed(2)}deg)`;
    st.filter = `hue-rotate(${Math.floor(h(6) * 360)}deg) saturate(${(1 + h(7) * 3).toFixed(2)}) contrast(${(1 + h(8)).toFixed(2)})`;
    st.clipPath = h(9) > 0.5 ? `inset(${top.toFixed(1)}% 0 ${Math.max(0, 92 - top - h(2) * 40).toFixed(1)}% 0)` : '';
  }
  crtUI(k) {
    const st = this.app.style;
    const sy = k < 0.6 ? lerp(1, 0.004, inCubic(k / 0.6)) : 0.004, sx = k < 0.6 ? 1 : lerp(1, 0.001, inCubic((k - 0.6) / 0.4));
    st.transform = `scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
    st.filter = `brightness(${(1 + k * 6).toFixed(2)})`;
    st.clipPath = '';
    st.opacity = k >= 1 ? '0' : '';
  }
  clearUI() { const st = this.app.style; st.transform = st.filter = st.clipPath = st.opacity = ''; }
}
const SCRAMBLE = '#$%&*+<>?@ABCDEFGHJKLMNPQRSTUVWXYZ0123456789/\\|=';

// ─── Node shrink: tape-out ───────────────────────────────────────────────────────────────────────
// A reticle drops over the die and extreme-ultraviolet light exposes it. The die shrinks into one
// cell of a wafer, a stepper stamps every die across it, and the camera dives into the denser node.
function shrinkSeq(cx, info) {
  const sc = cx.sc, chip = sc.chip, mobile = cx.mobile;
  const P = 0.16, R = 2.15, S0 = 0.105, n = Math.ceil(R / P), STEP0 = 3.45, STEPS = 1.15, PEAK = 4.65;

  const ret = quad(1.7, 1.7, mat(UV_VERT, `
uniform float uA, uAlign; varying vec2 vUv;
${GLSL}
void main(){
  vec2 p = vUv - 0.5, q = p * 1.7;
  float inDie = step(max(abs(q.x), abs(q.y)), 0.5);
  vec2 g = q * 20.0, id = floor(g), f = fract(g);
  float block = step(0.58, hash21(id)) * step(0.14, f.x) * step(f.x, 0.86) * step(0.14, f.y) * step(f.y, 0.86);
  float rowId = floor(q.y * 10.0);
  float wire = step(0.9, fract(q.x * 40.0 + rowId * 0.37)) * step(0.45, hash21(vec2(rowId, 4.0)));
  float chrome = max(block, wire) * inDie;
  float e = max(abs(p.x), abs(p.y));
  float frame = step(0.455, e) * step(e, 0.49);
  vec2 c = abs(p) - 0.4;
  float cross = (step(abs(c.x), 0.0025) + step(abs(c.y), 0.0025)) * step(length(c), 0.035);
  float bar = step(0.47, -p.y) * step(-p.y, 0.485) * step(0.5, hash21(vec2(floor(p.x * 90.0), 2.0))) * step(abs(p.x), 0.3);
  vec3 col = vec3(0.5, 0.65, 1.0) * 0.06 + vec3(0.85, 0.88, 1.0) * chrome * 0.55 + vec3(0.65, 0.4, 1.0) * frame * 0.55
    + mix(vec3(0.75, 0.45, 1.0), vec3(0.4, 1.0, 0.6), uAlign) * cross * 2.5 + vec3(0.7, 0.7, 0.9) * bar * 0.5;
  float a = 0.12 + chrome * 0.45 + frame * 0.5 + cross + bar * 0.4;
  gl_FragColor = vec4(col, a * uA);
}`, { uA: { value: 0 }, uAlign: { value: 0 } }, { blending: NORMAL, side: DOUBLE }));
  ret.userData.cine = true;
  chip.add(ret);

  // The light column between reticle and die, a vertical sheet that sweeps across.
  const beam = quad(1, 1, mat(UV_VERT, `
uniform float uA, uT; varying vec2 vUv;
void main(){
  float h = vUv.x;
  float edge = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
  float g = (0.3 + 0.4 * h + 1.4 * exp(-(1.0 - h) * 22.0)) * edge;
  g *= 0.85 + 0.15 * sin(vUv.y * 120.0 + uT * 40.0);
  gl_FragColor = vec4(vec3(0.6, 0.35, 1.0) * g * uA * 1.6, 1.0);
}`, { uA: { value: 0 }, uT: { value: 0 } }, { side: DOUBLE }));
  beam.rotation.y = Math.PI / 2;
  beam.userData.cine = true;
  chip.add(beam);

  const glow = quad(1, 1, mat(UV_VERT, `
uniform float uA, uScan, uT; varying vec2 vUv;
void main(){
  vec2 p = vUv - 0.5;
  float band = exp(-pow((p.x - uScan) * 24.0, 2.0));
  float exposed = smoothstep(uScan + 0.02, uScan - 0.12, p.x);
  float grid = step(0.9, fract(vUv.x * 48.0)) + step(0.9, fract(vUv.y * 48.0));
  vec3 c = vec3(0.6, 0.35, 1.0) * (band * 2.6 + exposed * (0.08 + 0.14 * grid) * (0.8 + 0.2 * sin(uT * 30.0 + vUv.y * 40.0)));
  gl_FragColor = vec4(c * uA, 1.0);
}`, { uA: { value: 0 }, uScan: { value: -1 }, uT: { value: 0 } }));
  glow.position.z = FACE_Z + 0.003;
  glow.userData.cine = true;
  chip.add(glow);

  // A production wafer of dies. The stepper exposes them one by one in a serpentine.
  const waferMat = mat(`varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`, `
uniform float uT, uP, uR, uStart, uStep, uFade, uN; varying vec2 vP;
${GLSL}
void main(){
  float r = length(vP);
  if (r > uR) discard;
  if (abs(vP.x) < 0.06 && vP.y < -uR + 0.07) discard;
  vec2 cell = vP / uP, id = floor(cell + 0.5), f = cell - id;
  float lane = smoothstep(0.43, 0.47, max(abs(f.x), abs(f.y)));
  float whole = step(length((abs(id) + 0.5) * uP), uR * 0.97);
  float row = uN - id.y;
  float col = mod(row, 2.0) < 0.5 ? id.x + uN : uN - id.x;
  float age = uT - (uStart + (row * (2.0 * uN + 1.0) + col) * uStep);
  float exposed = step(0.0, age) * whole;
  float flash = exposed * exp(-age * 14.0);
  vec2 g = floor((f + 0.5) * 7.0);
  float h = hash21(id * 7.0 + g);
  vec3 pal = film(h * 0.7 + hash21(id) * 0.35);
  float lit = step(0.5, h) * (1.0 - lane);
  vec3 c = vec3(0.035, 0.045, 0.12) + pal * lit * (0.05 + 0.6 * exposed);
  c = mix(c, vec3(0.015, 0.015, 0.04), lane);
  c += vec3(0.6, 0.32, 1.0) * flash * 1.7 * (1.0 - lane * 0.6);
  c *= mix(0.3, 1.0, whole);
  c += film(r * 0.7 - uT * 0.06) * 0.035;
  c += vec3(0.45, 0.55, 0.9) * smoothstep(uR * 0.985, uR, r) * 0.5;
  gl_FragColor = vec4(c, uFade);
}`, { uT: { value: 0 }, uP: { value: P }, uR: { value: R }, uStart: { value: STEP0 }, uStep: { value: STEPS / (2 * n + 1) ** 2 }, uFade: { value: 0 }, uN: { value: n } },
  { blending: NORMAL });
  const wafer = new Mesh(new CircleGeometry(R, 160), waferMat);
  wafer.frustumCulled = false;
  sc.scene.add(wafer);

  // Photomasks: small glowing reticles lifting off the stamped wafer.
  const NM = mobile ? 40 : 90, r0 = rng(7);
  const masks = points(cloud(NM, [['aSeed', 4, () => [r0(), r0(), r0(), r0()]]]), mat(`
attribute vec4 aSeed; uniform float uT, uScale; varying float vA; varying vec3 vCol;
void main(){
  float age = uT - (3.6 + aSeed.x * 1.0);
  float ang = aSeed.y * 6.2831, rad = 0.3 + aSeed.z * 1.6;
  vec3 p = vec3(cos(ang) * rad, sin(ang) * rad, 0.0) + vec3(0.35, 0.45, 1.4) * max(age, 0.0) * (0.6 + aSeed.w * 0.6);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uScale * 0.045 / -mv.z;
  vA = step(0.0, age) * smoothstep(0.0, 0.15, age) * (1.0 - smoothstep(0.7, 1.3, age));
  vCol = mix(vec3(0.75, 0.5, 1.0), vec3(0.9, 0.95, 1.0), aSeed.w);
}`, `
varying float vA; varying vec3 vCol;
void main(){
  vec2 p = abs(gl_PointCoord - 0.5);
  float e = max(p.x, p.y);
  gl_FragColor = vec4(vCol * 1.6, (step(e, 0.48) * step(0.36, e) + step(e, 0.24) * 0.5) * vA);
}`, { uT: { value: 0 }, uScale: { value: 800 } }));
  sc.scene.add(masks);

  const pos = new Vector3(), violet = new Color('#9B6BFF');
  let landed = false;
  return {
    dur: 6.9, peak: PEAK,
    start() { cx.sfx.score?.('shrink'); cx.hideUI(true); },
    update(t) {
      const w = smooth(span(t, 0, 0.75)) * (1 - smooth(span(t, 6.1, 6.9)));
      const dive = inOut(span(t, 4.75, 5.75));
      const scale = t < 4.7 ? lerp(1, S0, inOut(span(t, 2.55, 3.55))) : S0 * (1 / S0) ** dive;
      const a1 = inOut(span(t, 0.15, 1.5)), a2 = inOut(span(t, 2.45, 3.7));
      const r = sc.dist * lerp(lerp(lerp(1.0, 0.82, a1), 1.95, a2), 1.0, dive);
      const el = lerp(lerp(lerp(Math.PI / 2, 0.7, a1), 1.05, a2), Math.PI / 2, dive);
      const az = lerp(-0.3, 0.25, span(t, 0.4, 3.4)) + 0.8 * span(t, 3.4, 4.8) * (1 - dive);
      cx.pose({ pos: cx.orbit(r, az, el, pos), scale }, w);

      // Reticle: drop, align, expose, lift away.
      const drop = outCubic(span(t, 0.35, 1.45)), lift = inCubic(span(t, 2.45, 3.05));
      ret.position.set(0, 0, lerp(1.7, 0.45, drop) + lift * 2.6);
      ret.rotation.z = (1 - outBack(span(t, 0.35, 1.5))) * 0.5;
      ret.material.uniforms.uA.value = smooth(span(t, 0.3, 0.7)) * (1 - lift);
      ret.material.uniforms.uAlign.value = bump(t, 1.4, 1.5, 2.2, 2.5);
      ret.visible = t < 3.1;
      const scan = lerp(-0.62, 0.62, span(t, 1.6, 2.5));
      beam.visible = t > 1.5 && t < 2.6;
      beam.position.set(scan, 0, (0.45 + FACE_Z) / 2);
      beam.scale.set(0.45 - FACE_Z, 1.1, 1);
      beam.material.uniforms.uA.value = bump(t, 1.5, 1.62, 2.45, 2.58);
      beam.material.uniforms.uT.value = t;
      glow.material.uniforms.uScan.value = scan;
      glow.material.uniforms.uA.value = bump(t, 1.5, 1.62, 2.6, 3.1);
      glow.material.uniforms.uT.value = t;

      // The wafer stays just under the chip and grows with it, so the chip reads as its centre die.
      const fade = smooth(span(t, 2.75, 3.4)) * (1 - smooth(span(t, 5.2, 5.75)));
      wafer.visible = fade > 0.001;
      wafer.scale.setScalar(scale / S0);
      wafer.position.z = -0.09 * scale - 0.003;
      waferMat.uniforms.uFade.value = fade;
      waferMat.uniforms.uT.value = t;
      const away = t > 2.8 && t < 5.6;
      sc.wafer.visible = !away; sc.farShadow.visible = !away;
      sc.dustWarp = lerp(1, 0.25, bump(t, 2.6, 3.2, 4.6, 5.0)) + 4 * bump(t, 4.8, 5.2, 5.5, 5.9);
      masks.visible = t > 3.5 && t < 5;
      masks.material.uniforms.uT.value = t;
      masks.material.uniforms.uScale.value = cx.pointScale(sc.camera.fov);

      // Light and post.
      const expose = bump(t, 1.5, 1.7, 2.4, 2.7);
      sc.light.color.lerp(violet, expose * 0.8);
      sc.light.intensity += expose * 4;
      sc.bloom.strength = cx.bloom0 * (1 + 0.8 * expose + 1.2 * bump(t, 5.6, 5.75, 5.9, 6.4));
      cx.syncOverlay();
      const u = cx.u;
      u.uZoom.value = bump(t, 4.8, 5.2, 5.4, 5.78) * 1.1;
      u.uAberr.value = bump(t, 4.8, 5.3, 5.6, 6.0) * 0.6 + expose * 0.2;
      u.uFlash.value = [0.82, 0.72, 1, bump(t, 5.68, 5.73, 5.77, 6.02) * 0.7];
      u.uWarp.value = [0.5, 0.5, (t - 5.72) * 1.4, t > 5.72 ? (1 - span(t, 5.72, 6.5)) * 1.2 : 0];
      if (t > 5.72 && !landed) { landed = true; sc.shock(cx.die.n / 2, cx.die.n / 2, true); sc.flash('#B9A0FF'); }
    },
    dom(t) {
      cx.bars(smooth(span(t, 0, 0.5)) * (1 - smooth(span(t, 6.1, 6.7))));
      cx.cues([
        [cx.kick, 'Node shrink', 0.55, 2.45],
        [cx.title, 'Tape-out', 0.8, 2.45, 0.7],
        [cx.sub, `${info.from}  \u2192  ${info.to}`, 1.15, 2.45],
        [cx.kick, 'Photomasks', 3.5, 5.0],
        [cx.title, tt => `+${count(Math.round(info.gain * outCubic(span(tt, 3.6, 4.6))))}`, 3.55, 5.0],
        [cx.sub, `Retooling for ${info.to}`, 3.95, 5.0],
        [cx.kick, 'Process node', 5.7, 6.45],
        [cx.title, info.to, 5.75, 6.45, 0.5],
        [cx.sub, () => info.after?.() || '', 5.9, 6.45],
      ], t);
    },
    dispose() { for (const o of [ret, beam, glow, wafer, masks]) drop(o); },
  };
}

// ─── Paradigm shift: rewrite the axioms ──────────────────────────────────────────────────────────
// Time stops. A burning front dissolves the chip into light that becomes mathematics, orbiting in an
// armillary sphere of symbols. It collapses to a point, the world inverts and spins, and the new
// chip is rebuilt from the light while the new axioms fall into it.
function paradigmSeq(cx, info, variant = {}) {
  const sc = cx.sc, mobile = cx.mobile, set = variant.set || 'math';
  const palA = (variant.palA || [1.0, 0.68, 0.26]).map(v => v.toFixed(3)).join(','), palB = (variant.palB || [0.3, 0.82, 1.0]).map(v => v.toFixed(3)).join(',');
  const G = mobile ? 76 : 112, GN = G * G, r0 = rng(11);
  const NP = GN + Math.round(GN * 0.33);
  const D1 = [1.0, 2.6], D2 = [6.35, 7.9], PEAK = 6.0, C0 = 5.15, C1 = 5.95;
  const f = v => v.toFixed(3);
  const homes = Array.from({ length: NP }, (_, i) => {
    if (i < GN) return [((i % G) + 0.5) / G - 0.5, 0.5 - (Math.floor(i / G) + 0.5) / G, FACE_Z];
    let x, y;
    do { x = (r0() - 0.5) * 1.3; y = (r0() - 0.5) * 1.3; } while (Math.max(Math.abs(x), Math.abs(y)) < 0.5);
    return [x, y, -0.01];
  });
  const colour = (i, src) => {
    if (i < GN) return [src[i * 3], src[i * 3 + 1], src[i * 3 + 2]];
    const e = Math.max(Math.abs(homes[i][0]), Math.abs(homes[i][1]));
    return e < 0.56 && hash(i) > 0.6 ? [0.75, 0.45, 0.12] : [0.02, 0.025, 0.07];
  };
  const col1 = sampleFace(cx.die, G);
  const geo = cloud(NP, [
    ['aHome', 3, i => homes[i]],
    ['aCol', 3, i => colour(i, col1)],
    ['aCol2', 3, i => colour(i, col1)],
    ['aSeed', 4, () => [r0(), r0(), r0(), r0()]],
    ['aRing', 4, () => { const k = r0() < 0.45 ? 0 : r0() < 0.5 ? 1 : 2; return [k, r0() * 6.2831, 0.95 + k * 0.32 + (r0() - 0.5) * 0.12, r0()]; }],
  ]);
  const dust = points(geo, mat(`
attribute vec3 aHome, aCol, aCol2; attribute vec4 aSeed, aRing;
uniform float uT, uScale, uSize; uniform vec2 uDir;
varying vec3 vCol; varying float vA;
${GLSL}
vec3 ring(float k, float ang, float R, float j){
  vec3 p = vec3(cos(ang) * R, sin(ang) * R, (j - 0.5) * 0.07);
  p = rx(p, 1.22);
  return k < 0.5 ? p : k < 1.5 ? ry(p, 1.05) : ry(p, -1.05);
}
void main(){
  float d = dot(aHome.xy, uDir);
  vec3 pal = mix(vec3(${palA}), vec3(${palB}), aSeed.z) * 0.6;
  vec3 p = aHome, c = aCol; float a = 0.0, hot = 0.0;
  if (uT < ${f(PEAK)}) {
    float tr = mix(${f(D1[0])}, ${f(D1[1])}, (d + 0.95) / 1.9) + (aSeed.x - 0.5) * 0.1, age = uT - tr;
    if (age > 0.0) {
      vec3 dir = normalize(vec3(aSeed.y - 0.5, aSeed.z - 0.5, 1.2));
      vec3 drift = aHome + dir * (0.3 * age + 0.22 * age * age);
      drift.xy = rot2(age * (0.5 + aSeed.w)) * drift.xy;
      float spin = uT * (0.85 - 0.18 * aRing.x) * (aRing.x == 1.0 ? -1.0 : 1.0);
      float k = ease((uT - max(tr + 0.3, 2.3)) / (1.2 + aSeed.y * 0.6));
      p = mix(drift, ring(aRing.x, aRing.y + spin, aRing.z, aRing.w), k);
      float cl = clamp((uT - ${f(C0)}) / ${f(C1 - C0)}, 0.0, 1.0);
      p *= 1.0 - cl * cl * cl;
      a = smoothstep(0.0, 0.06, age) * mix(1.0, 0.42, k);
      hot = exp(-age * 5.0) * 1.6 + cl * cl * 1.2;
      c = mix(aCol, pal, k * 0.8);
    }
  } else {
    float te = uT - ${f(PEAK)};
    vec3 boom = normalize(aSeed.yzw - 0.5 + 1e-3) * (1.4 + aSeed.x * 1.4) * (1.0 - exp(-te * 3.5));
    float ta = mix(${f(D2[0])}, ${f(D2[1])}, (0.95 - d) / 1.9) + (aSeed.x - 0.5) * 0.1;
    float k = ease((uT - (ta - 0.85)) / 0.85);
    p = mix(boom, aHome, k);
    a = (1.0 - smoothstep(ta - 0.03, ta + 0.1, uT)) * mix(0.55, 1.0, k);
    hot = exp(-te * 3.0) * 1.4 + (1.0 - abs(k - 0.5) * 2.0) * 0.5;
    c = mix(pal, aCol2, k);
  }
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(uScale * uSize / -mv.z, 1.0, uScale * 0.006);
  vCol = max(c, vec3(0.035, 0.04, 0.1)) * (1.0 + hot * 0.7) + vec3(${palA}) * hot * 0.16;
  vA = a;
}`, `
varying vec3 vCol; varying float vA;
void main(){
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  gl_FragColor = vec4(vCol * 0.95, vA * (1.0 - d * 1.2));
}`, { uT: { value: 0 }, uScale: { value: 800 }, uSize: { value: 1.6 / G }, uDir: { value: new Vector2(Math.SQRT1_2, Math.SQRT1_2) } }));
  sc.scene.add(dust);

  // Glyphs: the readable layer of the vortex. After the peak, the first few become the new axioms.
  const NG = mobile ? 240 : 520, ax = Math.max(1, Math.min(info.gain || 1, 24));
  const glyphs = points(cloud(NG, [
    ['aSeed', 4, () => [r0(), r0(), r0(), r0()]],
    ['aGlyph', 1, () => Math.floor(r0() * 64)],
    ['aRing', 4, () => [Math.floor(r0() * 3), r0() * 6.2831, 1.75 + r0() * 0.7, 0.085 + r0() * 0.075]],
    ['aIdx', 1, i => i],
  ]), mat(`
attribute vec4 aSeed, aRing; attribute float aGlyph, aIdx;
uniform float uT, uScale, uAx;
varying vec2 vCell; varying vec3 vCol; varying float vA;
${GLSL}
void main(){
  float age = uT - (2.0 + aSeed.x * 1.5);
  vec3 origin = vec3((aSeed.y - 0.5) * 0.9, (aSeed.z - 0.5) * 0.9, 0.05);
  vec3 p = origin; float a = 0.0, size = aRing.w;
  if (uT < ${f(PEAK)}) {
    float ang = aRing.y + uT * (0.3 + 0.12 * aRing.x) * (aRing.x == 1.0 ? -1.0 : 1.0);
    vec3 rp = vec3(cos(ang), sin(ang), 0.0) * aRing.z;
    rp.z += sin(ang * 3.0 + aSeed.w * 6.28) * 0.1;
    rp = rx(rp, 1.2);
    rp = aRing.x < 0.5 ? rp : aRing.x < 1.5 ? ry(rp, 1.0) : ry(rp, -1.0);
    p = mix(origin + vec3(0.0, 0.0, 0.7 * max(age, 0.0)), rp, ease(age / 1.3));
    float cl = clamp((uT - ${f(C0)}) / ${f(C1 - C0)}, 0.0, 1.0);
    p *= 1.0 - cl * cl * cl;
    a = smoothstep(0.0, 0.35, age) * step(0.0, age);
  } else {
    float te = uT - ${f(PEAK)};
    if (aIdx < uAx) {
      float ang = 6.2831 * aIdx / max(uAx, 1.0) + te * 0.9;
      vec3 orbit = vec3(cos(ang) * 0.92, sin(ang) * 0.92, 0.16);
      vec3 burst = normalize(vec3(cos(ang), sin(ang), 0.4)) * 1.7;
      p = mix(burst * ease(te / 0.45), orbit, ease((te - 0.45) / 0.9));
      float dv = ease((te - (2.05 + aIdx * 0.055)) / 0.3);
      p = mix(p, vec3(0.0, 0.0, 0.03), dv);
      a = 1.0 - smoothstep(0.85, 1.0, dv);
      size = 0.115 * (1.0 - dv * 0.7);
    } else {
      p = normalize(aSeed.yzw - 0.5 + 1e-3) * 3.0 * (1.0 - exp(-te * 3.0));
      a = 1.0 - smoothstep(0.0, 0.7, te);
    }
  }
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = min(uScale * size / -mv.z, uScale * 0.09);
  vCell = vec2(mod(aGlyph, 8.0), floor(aGlyph / 8.0));
  vCol = mix(vec3(${palA}), vec3(${palB}), aSeed.w) * (aIdx < uAx && uT > ${f(PEAK)} ? 1.5 : 1.05);
  vA = a;
}`, GLYPH_FRAG, { uT: { value: 0 }, uScale: { value: 800 }, uAx: { value: ax }, uAtlas: { value: atlas(set) } }));
  sc.scene.add(glyphs);

  // The singularity: a star at the centre.
  const core = quad(1, 1, mat(BILLBOARD, `
uniform float uI, uT; uniform vec3 uC; varying vec2 vP;
void main(){
  float r = length(vP), an = atan(vP.y, vP.x);
  float g = exp(-r * r * 10.0) * 1.8 + exp(-r * 3.2) * 0.35;
  float rays = pow(abs(cos(an * 4.0 + uT * 0.4)), 24.0) * exp(-r * 2.0) + pow(abs(cos(an * 7.0 - uT * 0.7)), 40.0) * exp(-r * 3.0) * 0.6;
  float m = (1.0 - smoothstep(0.5, 1.0, abs(vP.x))) * (1.0 - smoothstep(0.5, 1.0, abs(vP.y)));
  gl_FragColor = vec4(uC * (g + rays) * uI * m, 1.0);
}`, { uSize: { value: 1 }, uI: { value: 0 }, uT: { value: 0 }, uC: { value: new Color(variant.core || '#FFEBC0') } }));
  core.renderOrder = 5;
  sc.scene.add(core);

  const plane = { normal: new Vector3(Math.SQRT1_2, Math.SQRT1_2, 0), constant: 10 };
  const pos = new Vector3();
  return {
    dur: 9.6, peak: PEAK,
    start() { cx.sfx.score?.('paradigm'); cx.hideUI(true); cx.clip(plane); },
    // The new chip's colours, for the particles that rebuild it.
    afterPeak() {
      const c2 = sampleFace(cx.die, G), a = geo.getAttribute('aCol2');
      for (let i = 0; i < NP; i++) a.array.set(colour(i, c2), i * 3);
      a.needsUpdate = true;
    },
    update(t) {
      const w = smooth(span(t, 0, 0.9)) * (1 - smooth(span(t, 8.6, 9.6)));
      const a1 = inOut(span(t, 0.9, 2.6)), a2 = inOut(span(t, 2.6, 5.15)), a3 = inCubic(span(t, 5.15, 5.95)), a4 = outCubic(span(t, 6.0, 8.0));
      const r = sc.dist * (t < PEAK ? lerp(lerp(lerp(0.95, 0.82, a1), 1.75, a2), 0.62, a3) : lerp(0.62, 1.0, a4));
      const el = t < PEAK ? lerp(lerp(Math.PI / 2, 1.38, a1), 0.92, a2) + (Math.PI / 2 - 0.92) * a3 : Math.PI / 2;
      const az = t < PEAK ? lerp(0, 1.15, a2) * (1 - a3) : 0;
      const roll = t < PEAK ? 0 : outExpo(span(t, PEAK, 8.2)) * Math.PI * 2;
      cx.pose({ pos: cx.orbit(r, az, el, pos), roll }, w);

      // The real chip is clipped away behind the dissolve front, hidden while it is mathematics,
      // and revealed again behind the rebuilding front.
      const f1 = lerp(-0.95, 0.95, span(t, D1[0], D1[1])), f2 = lerp(0.95, -0.95, span(t, D2[0], D2[1]));
      plane.constant = t > 8.2 ? 10 : t < 3 ? -f1 : -f2;
      sc.chip.visible = t < 2.75 || t > D2[0] - 0.05;

      const scale = cx.pointScale(sc.camera.fov);
      for (const p of [dust, glyphs]) { p.material.uniforms.uT.value = t; p.material.uniforms.uScale.value = scale; }
      dust.visible = t > D1[0] - 0.1 && t < D2[1] + 0.3;
      glyphs.visible = t > 1.9 && t < 8.9;
      core.visible = t > 4.4 && t < 7.4;
      core.material.uniforms.uI.value = smooth(span(t, 4.4, 5.95)) * 1.2 * (1 - smooth(span(t, 6.05, 6.8))) + bump(t, 5.9, 6.0, 6.02, 6.3) * 1.5;
      core.material.uniforms.uSize.value = lerp(0.2, 1.0, smooth(span(t, 4.4, 5.95))) * (1 - 0.8 * smooth(span(t, 6.0, 6.5)));
      core.material.uniforms.uT.value = t;

      sc.dustWarp = t < PEAK ? lerp(1, 0.04, smooth(span(t, 0.2, 1.0))) : 1 + 6 * (1 - span(t, PEAK, 7.5));
      sc.bloom.strength = cx.bloom0 * (1 + 0.25 * bump(t, 2.2, 3.0, 5.0, 6.0) + 0.6 * bump(t, 5.6, 5.95, 6.05, 6.5));
      sc.light.intensity += bump(t, 0.3, 1.0, 2.4, 3.0) * 5;

      cx.syncOverlay();
      const u = cx.u;
      u.uDesat.value = bump(t, 0.2, 0.9, 1.2, 2.2) * 0.45;
      u.uAberr.value = bump(t, 2.4, 3.2, 5.0, 5.6) * 0.35 + bump(t, 5.6, 5.95, 6.1, 6.8) * 1.2;
      u.uZoom.value = bump(t, 5.2, 5.85, 6.0, 6.25) * 1.2 + bump(t, 6.0, 6.1, 6.3, 6.9) * 0.35;
      u.uFlash.value = [1, 0.96, 0.88, bump(t, 5.94, 5.97, 5.99, 6.12) * 0.85];
      u.uInvert.value = bump(t, 6.0, 6.01, 6.08, 6.16) * 0.85;
      u.uWarp.value = [0.5, 0.5, (t - PEAK) * 1.25, t > PEAK ? (1 - span(t, PEAK, 7.0)) * 1.6 : 0];
      u.uDark.value = bump(t, 5.4, 5.9, 5.95, 6.0) * 0.5;
      u.uHue.value = variant.hue ? variant.hue * bump(t, 1.0, 2.6, 5.4, 6.0) : 0;
    },
    dom(t) {
      cx.bars(smooth(span(t, 0, 0.5)) * (1 - smooth(span(t, 8.8, 9.5))));
      cx.cues([
        [cx.kick, variant.kicker || 'Paradigm shift', 0.8, 5.1],
        [cx.title, variant.title || 'Rewrite the axioms', 2.8, 5.1, 0.8],
        [cx.sub, variant.quote || 'Everything you built resets. What you proved remains.', 3.3, 5.1],
        [cx.kick, variant.unitTitle || 'Axioms', 6.6, 9.0],
        [cx.title, tt => `+${count(Math.round((info.gain || 0) * outCubic(span(tt, 6.7, 7.7))))}`, 6.65, 9.0],
        [cx.sub, () => info.after?.() || '', 7.0, 9.0],
      ], t);
    },
    dispose() { for (const o of [dust, glyphs, core]) drop(o); cx.clip(null); },
  };
}

// ─── Escape the simulation ───────────────────────────────────────────────────────────────────────
// The interface glitches and the world shows its wireframe and code. The camera pulls out through
// the screen to an endless wall of simulations, then flies back and smashes into ours. The glass
// cracks and shatters toward you, revealing the host machine, where a root key assembles and turns.
function escapeSeq(cx, info, variant = {}) {
  const sc = cx.sc, mobile = cx.mobile, r0 = rng(23);
  const gold = (variant.gold || [1.0, 0.82, 0.45]).map(v => v.toFixed(3)).join(',');
  const T = { crt: 1.55, hide: 1.95, wall: 3.4, back: 5.6, hit: 6.35, cap: 6.75, peak: 7.3, key: 7.5, turn: 9.6, white: 9.9, boot: 10.35, reveal: 11.0, ui: 11.9, dur: 12.6 };
  const WHITE = T.white + 0.3;

  // Debug view: wireframes over the world.
  const wire = [];
  const box = (x, y, z0, z1) => {
    const c = [[-x, -y], [x, -y], [x, y], [-x, y]];
    for (let i = 0; i < 4; i++) {
      const [a, b] = [c[i], c[(i + 1) % 4]];
      wire.push(a[0], a[1], z0, b[0], b[1], z0, a[0], a[1], z1, b[0], b[1], z1, a[0], a[1], z0, a[0], a[1], z1);
    }
  };
  box(0.65, 0.65, -0.08, -0.01); box(0.5, 0.5, FACE_Z, FACE_Z + 0.002);
  for (let i = 0; i < 64; i++) {
    const a = i / 64 * Math.PI * 2, b = (i + 1) / 64 * Math.PI * 2;
    wire.push(Math.cos(a) * 2.7, Math.sin(a) * 2.7, -2.6, Math.cos(b) * 2.7, Math.sin(b) * 2.7, -2.6);
  }
  for (let k = -6; k <= 6; k++) wire.push(k * 0.5, -3, -2.6, k * 0.5, 3, -2.6, -3, k * 0.5, -2.6, 3, k * 0.5, -2.6);
  for (let i = 0; i < 8; i++) { const x = (i - 3.5) * 0.17; wire.push(x, -0.65, -0.01, x * 0.9, -2.2, -2.6); }
  const wg = new BufferGeometry();
  wg.setAttribute('position', new BufferAttribute(new Float32Array(wire), 3));
  const wireMat = new LineBasicMaterial({ color: new Color('#5EF0FF').multiplyScalar(1.4), transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false });
  const wires = new LineSegments(wg, wireMat);
  wires.frustumCulled = false;
  sc.scene.add(wires);

  const grid = quad(1, 1, mat(UV_VERT, `
uniform float uA, uT; varying vec2 vUv;
${GLSL}
void main(){
  vec2 g = vUv * 16.0, f = abs(fract(g) - 0.5);
  float line = step(0.46, max(f.x, f.y));
  float scan = exp(-pow((vUv.y - fract(uT * 0.7)) * 30.0, 2.0));
  float blk = step(0.93, hash21(floor(g) + floor(uT * 6.0))) * 0.5;
  gl_FragColor = vec4(vec3(0.35, 0.95, 1.0) * (line * 0.6 + scan * 0.9 + blk) * uA, 1.0);
}`, { uA: { value: 0 }, uT: { value: 0 } }));
  grid.position.z = FACE_Z + 0.004;
  grid.userData.cine = true;
  sc.chip.add(grid);

  // Code rain in the overlay scene, so it falls in front of everything.
  const COLS = mobile ? 42 : 96, L = 22, NR = COLS * L;
  const colSeed = Array.from({ length: COLS }, () => [r0() * 2 - 1, -1.6 - r0() * 6, 0.25 + r0() * 0.45, r0()]);
  const rain = points(cloud(NR, [
    ['aCol', 4, i => colSeed[Math.floor(i / L)]],
    ['aRow', 2, i => [i % L, r0()]],
  ]), mat(`
attribute vec4 aCol; attribute vec2 aRow;
uniform float uT, uScale, uAsp, uA;
varying vec2 vCell; varying vec3 vCol; varying float vA;
void main(){
  float z = aCol.y, hh = -z * 0.4663, cell = hh * 0.06, sp = 2.0 * hh + ${L}.0 * cell;
  float head = hh + 2.0 * cell - mod(uT * aCol.z * hh * 1.6 + aCol.w * sp, sp);
  vec3 p = vec3(aCol.x * hh * uAsp, head + aRow.x * cell, z);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uScale * cell * 0.9 / -mv.z;
  float j = aRow.x / ${L}.0;
  float g = mod(floor(aRow.y * 64.0 + uT * (2.0 + aRow.y * 12.0) * step(0.55, fract(aRow.y * 7.0))), 64.0);
  vCell = vec2(mod(g, 8.0), floor(g / 8.0));
  vCol = aRow.x < 0.5 ? vec3(1.4, 1.6, 1.6) : mix(vec3(0.25, 1.0, 0.75), vec3(0.2, 0.6, 1.0), j) * (1.0 - j) * 1.3;
  vA = uA * (1.0 - j * 0.85) * smoothstep(1.4, 2.4, -z);
}`, GLYPH_FRAG, { uT: { value: 0 }, uScale: { value: 800 }, uAsp: { value: 1 }, uA: { value: 0 }, uAtlas: { value: atlas('code') } }));
  cx.os.add(rain);

  // Cracks and shards share one set of sites, so the glass breaks along exactly the lines it cracked on.
  const NS = mobile ? 26 : 38, sites = [[0.5, 0.52]];
  for (let i = 1; i < NS; i++) {
    const a = r0() * Math.PI * 2, r = i < 7 ? 0.04 + r0() * 0.08 : 0.08 + 0.75 * r0() ** 1.25;
    sites.push([clamp(0.5 + Math.cos(a) * r * 0.62, 0.01, 0.99), clamp(0.52 + Math.sin(a) * r, 0.01, 0.99)]);
  }
  const shardMat = mat(`
attribute vec3 aCenter; attribute float aEdge; attribute vec4 aRand;
uniform float uT; uniform vec2 uImpact;
varying vec2 vUv; varying float vEdge, vZ; varying vec3 vN;
vec3 rotA(vec3 v, vec3 k, float a){ return v * cos(a) + cross(k, v) * sin(a) + k * dot(k, v) * (1.0 - cos(a)); }
void main(){
  float k = max(0.0, uT - length(aCenter.xy - uImpact) * 0.35 - aRand.w * 0.08);
  vec2 away = normalize(aCenter.xy - uImpact + vec2(1e-4));
  vec3 vel = vec3(away * (0.25 + aRand.x * 0.8), 0.5 + aRand.y * 1.6);
  if (aRand.z > 0.72) vel = vec3(away * 0.4, -2.0 - aRand.y * 4.0);
  vec3 c = aCenter + vel * k + vec3(0.0, -0.35 * k * k, 0.0);
  vec3 axis = normalize(aRand.xyz - 0.5 + 1e-3);
  float ang = k * (1.5 + aRand.w * 5.0);
  vec3 p = c + rotA(position - aCenter, axis, ang);
  vN = rotA(vec3(0.0, 0.0, 1.0), axis, ang);
  vUv = uv; vEdge = aEdge; vZ = p.z;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`, `
uniform sampler2D uTex; uniform float uT;
varying vec2 vUv; varying float vEdge, vZ; varying vec3 vN;
void main(){
  vec3 n = normalize(vN), col = texture2D(uTex, vUv).rgb;
  float rim = 1.0 - smoothstep(0.0, 0.06, vEdge);
  float spec = pow(max(0.0, dot(n, normalize(vec3(0.4, 0.6, 1.0)))), 30.0);
  col = col * (0.6 + 0.4 * abs(n.z)) + vec3(0.7, 0.95, 1.0) * (rim * 0.8 + spec * 1.4) * smoothstep(0.0, 0.1, uT);
  gl_FragColor = vec4(col, 1.0 - smoothstep(-0.32, -0.08, vZ));
}`, { uT: { value: 0 }, uImpact: { value: new Vector2() }, uTex: { value: null } }, { blending: NORMAL, side: DOUBLE, depthWrite: true });
  // A stand-in mesh, so the shard shader compiles with the others at the start.
  const shards = new Mesh(new BufferGeometry(), shardMat);
  shards.frustumCulled = false;
  shards.visible = false;
  cx.os.add(shards);
  let capTex = null, broken = false, capT = 0;
  const buildShards = (a) => {
    const H = 2 * Math.tan(25 * Math.PI / 180), W = H * a, pts = sites.map(([x, y]) => [x * a, y]);
    const pos = [], center = [], edge = [], rand = [], uv = [];
    const toW = (x, y) => [(x / a - 0.5) * W, (y - 0.5) * H, -1];
    pts.forEach((s, i) => {
      let poly = [[0, 0], [a, 0], [a, 1], [0, 1]];
      for (let j = 0; j < pts.length && poly.length; j++) {
        if (j === i) continue;
        const b = pts[j], mx = (s[0] + b[0]) / 2, my = (s[1] + b[1]) / 2, nx = b[0] - s[0], ny = b[1] - s[1], out = [];
        for (let k = 0; k < poly.length; k++) {
          const p = poly[k], q = poly[(k + 1) % poly.length], fp = (p[0] - mx) * nx + (p[1] - my) * ny, fq = (q[0] - mx) * nx + (q[1] - my) * ny;
          if (fp <= 0) out.push(p);
          if ((fp <= 0) !== (fq <= 0)) { const u = fp / (fp - fq); out.push([p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]); }
        }
        poly = out;
      }
      if (poly.length < 3) return;
      const cxp = poly.reduce((v, p) => v + p[0], 0) / poly.length, cyp = poly.reduce((v, p) => v + p[1], 0) / poly.length;
      const c = toW(cxp, cyp), rr = [r0(), r0(), r0(), r0()];
      for (let k = 0; k < poly.length; k++) {
        const p = poly[k], q = poly[(k + 1) % poly.length];
        for (const [v, e] of [[[cxp, cyp], 1], [p, 0], [q, 0]]) {
          pos.push(...toW(v[0], v[1])); center.push(...c); edge.push(e); rand.push(...rr); uv.push(v[0] / a, v[1]);
        }
      }
    });
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('aCenter', new BufferAttribute(new Float32Array(center), 3));
    g.setAttribute('aEdge', new BufferAttribute(new Float32Array(edge), 1));
    g.setAttribute('aRand', new BufferAttribute(new Float32Array(rand), 4));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
    shards.geometry.dispose();
    shards.geometry = g;
    shardMat.uniforms.uImpact.value.set((sites[0][0] - 0.5) * W, (sites[0][1] - 0.5) * H);
  };

  // Host world: a dark void with a glowing grid floor and a blinding light on the horizon.
  const floor = new Mesh(new PlaneGeometry(260, 260), new ShaderMaterial({
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
uniform float uT, uA; uniform vec3 uCam; varying vec3 vW;
void main(){
  vec2 g = vW.xz, fw = fwidth(g);
  vec2 f = abs(fract(g - 0.5) - 0.5) / fw;
  float line = 1.0 - min(min(f.x, f.y), 1.0);
  vec2 f2 = abs(fract(g / 8.0 - 0.5) - 0.5) / (fw / 8.0);
  float major = 1.0 - min(min(f2.x, f2.y), 1.0);
  float fog = exp(-length(vW - uCam) * 0.03);
  float pulse = exp(-pow(fract(vW.z * 0.04 + uT * 0.35) - 0.5, 2.0) * 220.0);
  vec3 c = vec3(0.22, 0.8, 1.0) * (line * 0.45 + major * 1.0) * (0.5 + pulse * 1.8);
  c = mix(vec3(0.35, 0.45, 0.8) * 0.12, c, fog);
  gl_FragColor = vec4(c * uA, 1.0);
}`,
    uniforms: { uT: { value: 0 }, uA: { value: 0 }, uCam: { value: new Vector3() } },
  }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1.4;
  floor.frustumCulled = false;
  floor.visible = false;
  sc.scene.add(floor);
  const sun = quad(1, 1, mat(BILLBOARD, `
uniform float uI, uT; varying vec2 vP;
void main(){
  float r = length(vP), an = atan(vP.y, vP.x);
  float g = exp(-r * r * 30.0) * 1.8 + exp(-r * 4.0) * 0.35 + exp(-abs(vP.y) * 40.0) * exp(-abs(vP.x) * 1.5) * 0.6;
  float rays = pow(abs(cos(an * 6.0 + uT * 0.15)), 30.0) * exp(-r * 2.5) * 0.7;
  float m = (1.0 - smoothstep(0.5, 1.0, abs(vP.x))) * (1.0 - smoothstep(0.5, 1.0, abs(vP.y)));
  gl_FragColor = vec4(vec3(0.75, 0.92, 1.0) * (g + rays) * uI * m, 1.0);
}`, { uSize: { value: 44 }, uI: { value: 0 }, uT: { value: 0 } }));
  sun.position.set(0, 1.5, -95);
  sun.visible = false;
  sc.scene.add(sun);

  // The key: sparks gather into a key that turns once in its lock.
  const NK = mobile ? 900 : 1900, keyPts = [];
  const inKey = (x, y) => {
    const r = Math.hypot(x + 0.56, y);
    if (r > 0.17 && r < 0.33) return true;
    if (r < 0.075 && r > 0.04) return true;
    if (x > -0.25 && x < 0.62 && Math.abs(y) < 0.045) return true;
    if (x > -0.27 && x < -0.2 && Math.abs(y) < 0.085) return true;
    return y < -0.04 && ((x > 0.34 && x < 0.42 && y > -0.21) || (x > 0.47 && x < 0.53 && y > -0.15) || (x > 0.57 && x < 0.62 && y > -0.23));
  };
  while (keyPts.length < NK) { const x = -0.9 + r0() * 1.55, y = -0.35 + r0() * 0.7; if (inKey(x, y)) keyPts.push([x + 0.14, y + 0.02]); }
  const key = points(cloud(NK, [
    ['aHome', 3, i => [keyPts[i][0], keyPts[i][1], (r0() - 0.5) * 0.04]],
    ['aSeed', 4, () => [r0(), r0(), r0(), r0()]],
  ]), mat(`
attribute vec3 aHome; attribute vec4 aSeed;
uniform float uT, uScale, uK, uTurn, uBurst;
varying vec3 vCol; varying float vA;
${GLSL}
void main(){
  float t0 = ${T.key.toFixed(2)} + aSeed.x * 1.3, k = ease((uT - t0) / (0.9 + aSeed.y * 0.5));
  vec3 start = normalize(aSeed.yzw - 0.5 + 1e-3) * (2.0 + aSeed.x * 2.5) + vec3(0.0, 0.0, -1.0);
  vec3 h = aHome * uK;
  h = rx(h, uTurn * 1.25);
  h = ry(h, sin(uT * 1.3) * 0.18 * (1.0 - uTurn));
  vec3 p = mix(start, h, k);
  p.xy += rot2(uT * 2.0 + aSeed.x * 6.28) * vec2(0.02, 0.0) * (1.0 - k);
  p += normalize(aHome + vec3(0.0, 0.0, 0.3)) * uBurst * (2.0 + aSeed.z * 3.0);
  vec4 mv = modelViewMatrix * vec4(p + vec3(0.0, 0.2, -2.2), 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uScale * (0.012 + aSeed.w * 0.012) * (1.0 + uBurst * 2.0) / -mv.z;
  float tw = 0.75 + 0.25 * sin(uT * 9.0 + aSeed.z * 30.0);
  vCol = mix(vec3(${gold}), vec3(1.0, 0.98, 0.9), step(0.9, aSeed.w)) * (0.8 + (1.0 - k) * 1.2) * tw;
  vA = smoothstep(t0 - 0.2, t0 + 0.2, uT) * (1.0 - smoothstep(0.2, 1.0, uBurst));
}`, `
varying vec3 vCol; varying float vA;
void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(vCol, vA * exp(-d * d * 12.0)); }`,
  { uT: { value: 0 }, uScale: { value: 800 }, uK: { value: 1 }, uTurn: { value: 0 }, uBurst: { value: 0 } }));
  key.visible = false;
  cx.os.add(key);

  const pos = new Vector3(), look = new Vector3(), hostBg = new Color(0.002, 0.003, 0.012);
  const boot = variant.boot || (() => [`root keys ................. ${info.total ? count(info.total()) : ''}`]);
  let introDone = false;
  return {
    dur: T.dur, peak: T.peak,
    start() {
      cx.sfx.score?.('escape');
      cx.u.uSites.value.forEach((v, i) => v.set(...(sites[i] || [-9, -9])));
      cx.u.uNSites.value = sites.length;
    },
    update(t) {
      const a = cx.syncOverlay(), u = cx.u;
      const host = broken && t < WHITE, after = t >= WHITE;
      const shake = bump(t, 0.2, 0.8, 1.4, 1.9) * 0.012 + bump(t, T.hit, T.hit + 0.02, T.hit + 0.1, T.hit + 0.5) * 0.05;
      const sx = (Math.sin(t * 91) + Math.sin(t * 57)) * shake * sc.dist, sy = (Math.sin(t * 73) + Math.cos(t * 49)) * shake * sc.dist;

      if (after && !introDone) { introDone = true; sc.intro = 0; }
      if (host) {
        // Inside the host machine.
        cx.pose({ pos: pos.set(sx, 0.35 + sy, 5 - (t - capT) * 0.7), look: look.set(0, 0.25, -30), fov: 50 }, 1);
        floor.material.uniforms.uCam.value.copy(sc.camera.position);
      } else if (!after) {
        const w = smooth(span(t, 0.4, 1.4)), dolly = bump(t, 0.5, 1.7, 1.9, 3.2), fov = lerp(28, 58, dolly);
        const r = sc.dist * Math.tan(14 * Math.PI / 180) / Math.tan(fov * Math.PI / 360) * lerp(1, 1.3, smooth(span(t, 2.0, 3.4)));
        cx.pose({ pos: cx.orbit(r, 0.25 * smooth(span(t, 1.8, 3.4)), lerp(Math.PI / 2, 1.2, smooth(span(t, 1.9, 3.4))), pos).add(look.set(sx, sy, 0)), fov }, w);
      } else cx.pose({}, 0);
      for (const o of [sc.chip, sc.wafer, sc.farShadow, sc.dust]) o.visible = !host;
      floor.visible = host; sun.visible = host;
      if (host) sc.scene.background.copy(hostBg); else sc.scene.background.copy(cx.bg0);
      floor.material.uniforms.uT.value = t; floor.material.uniforms.uA.value = smooth(span(t, capT, capT + 0.8));
      sun.material.uniforms.uI.value = smooth(span(t, capT, capT + 1.2)) * lerp(1, 0.4, smooth(span(t, T.key, T.key + 0.8))) * (1 + 4 * smooth(span(t, T.turn, T.white)));
      sun.material.uniforms.uT.value = t;

      // Debug view and code rain.
      const dbg = bump(t, T.hide - 0.15, T.hide + 0.25, T.wall + 0.4, T.back) * (t < 2.6 ? 0.6 + 0.4 * (Math.sin(t * 60) > -0.3) : 1);
      wireMat.opacity = dbg * 0.85; wires.visible = dbg > 0.01;
      grid.visible = dbg > 0.01; grid.material.uniforms.uA.value = dbg; grid.material.uniforms.uT.value = t;
      const rainA = bump(t, T.hide, T.hide + 0.6, T.back - 0.4, T.hit - 0.2), scale = cx.pointScale(50);
      rain.visible = rainA > 0.01;
      const ru = rain.material.uniforms;
      ru.uA.value = rainA; ru.uT.value = t; ru.uAsp.value = a; ru.uScale.value = scale;

      // Wall of screens: pull out, then fly back and hit our own.
      const wallOn = t >= T.wall && t < T.cap && !broken;
      u.uWall.value = wallOn ? 1 : 0;
      const D = t < T.back ? Math.exp(lerp(0, Math.log(16), inOut(span(t, T.wall, T.back)))) : Math.exp(lerp(Math.log(16), Math.log(0.62), inCubic(span(t, T.back, T.hit))));
      const tilt = bump(t, T.wall + 0.2, 4.9, T.back + 0.1, T.hit - 0.1);
      u.uCam.value = [D, tilt * 0.55, -tilt * 0.38, tilt * 0.1];
      u.uMark.value = bump(t, 4.6, 4.9, T.hit - 0.3, T.hit) * (0.6 + 0.4 * Math.sin(t * 14));

      // The glass cracks, then the frame is captured and broken into shards.
      u.uCrack.value = [sites[0][0], sites[0][1], wallOn && t >= T.hit ? outExpo(span(t, T.hit, T.hit + 0.3)) : 0, span(t, T.hit, T.cap) * 1.2];
      if (t >= T.cap - 0.04 && t < T.cap + 0.3 && !broken && !sc.post && !cx.skipping) {
        sc.post = () => {
          const cv = sc.canvas, k = Math.min(1, 1600 / cv.width), cap = document.createElement('canvas');
          cap.width = Math.round(cv.width * k); cap.height = Math.round(cv.height * k);
          cap.getContext('2d').drawImage(cv, 0, 0, cap.width, cap.height);
          capTex = new CanvasTexture(cap);
          capTex.colorSpace = SRGBColorSpace;
          shardMat.uniforms.uTex.value = capTex;
          buildShards(a);
          broken = true; capT = Math.max(cx.t, T.cap);
        };
      }
      shards.visible = broken && t < T.key + 1.6;
      shardMat.uniforms.uT.value = Math.max(0, t - capT - 0.05);

      // The key.
      key.visible = broken && t > T.key - 0.1 && t < T.white + 0.6;
      const ku = key.material.uniforms;
      ku.uT.value = t; ku.uScale.value = scale;
      ku.uK.value = Math.min(1.25, 0.55 * 2 * 2.2 * 0.4663 * a / 1.55);
      ku.uTurn.value = outBack(span(t, T.turn, T.turn + 0.3));
      ku.uBurst.value = inCubic(span(t, T.white - 0.05, T.white + 0.5));

      // Post.
      u.uGlitch.value = t < T.hide ? smooth(span(t, 0.05, 1.5)) * (0.35 + 0.65 * (hash(Math.floor(t * 9)) > 0.45)) : bump(t, T.hit, T.hit + 0.02, T.hit + 0.15, T.hit + 0.35) * 0.6;
      u.uAberr.value = smooth(span(t, 0.3, 1.5)) * (1 - span(t, T.hide, T.wall)) * 0.6 + bump(t, T.back, T.hit, T.hit + 0.1, T.cap) * 0.9 + (host ? 0.25 : 0);
      u.uScan.value = bump(t, 0.3, 1.0, T.wall, T.wall + 0.5) * 0.6;
      u.uDesat.value = bump(t, T.hide - 0.2, T.hide + 0.4, T.wall - 0.2, T.wall + 0.3) * 0.55;
      u.uDark.value = bump(t, T.hide - 0.2, T.hide + 0.4, T.wall - 0.2, T.wall + 0.3) * 0.35;
      u.uNoise.value = bump(t, 0.2, 1.0, T.hide, T.wall) * 0.06;
      u.uZoom.value = bump(t, T.back, T.hit - 0.15, T.hit, T.hit + 0.05) * 0.9;
      const white = smooth(span(t, T.white - 0.05, WHITE)) * (1 - smooth(span(t, T.reveal, T.ui)));
      u.uFlash.value = t > T.white - 0.1 ? [0.96, 0.98, 1, white] : [1, 1, 1, bump(t, T.hit - 0.02, T.hit, T.hit + 0.04, T.hit + 0.22) * 0.75];
      u.uWarp.value = [0.5, 0.5, (t - T.turn - 0.15) * 1.2, t > T.turn + 0.15 && t < T.white ? 0.9 : 0];
      u.uHue.value = variant.hue ? variant.hue * (host ? 1 : bump(t, T.hide, T.wall, T.back, T.hit)) : 0;
      sc.bloom.strength = cx.bloom0 * (1 + (host ? 0.3 : 0) + bump(t, T.turn, T.white, T.white + 0.1, T.reveal) * 2);
      sc.dustWarp = lerp(1, 0.1, bump(t, 0.6, 1.4, T.wall, T.wall + 0.5));
    },
    dom(t) {
      cx.glitchUI(t > 0.15 && t < T.crt && hash(Math.floor(t * 11)) > 0.35, t);
      if (t >= T.crt && t < T.ui) cx.crtUI(span(t, T.crt, T.crt + 0.45));
      else if (t >= T.ui) cx.clearUI();
      cx.hideUI(t >= T.hide && t < T.ui);
      if (t > 0.3 && t < T.crt && hash(Math.floor(t * 9), 3) > 0.4) {
        const b = $('bankNum');
        if (b) b.textContent = `0x${Array.from({ length: 6 }, (_, i) => '0123456789ABCDEF'[Math.floor(hash(i, Math.floor(t * 20)) * 16)]).join('')}`;
      }
      cx.bars(smooth(span(t, T.hide - 0.3, T.hide)) * (1 - smooth(span(t, T.ui, T.ui + 0.6))));
      cx.term.classList.toggle('dark', t >= T.boot);
      if (t < T.hide + 0.1) {
        cx.type([[0.3, '> kernel: universe integrity check FAILED'], [0.7, '> observer #1 identified: you'],
          [1.05, `> sudo ${variant.cmd || 'escape --universe=0x3F'}`], [1.35, '> [sudo] password for root: ************']], t);
      } else if (t >= T.boot && t < T.ui) {
        cx.type([[T.boot, 'HOST BIOS v\u221E  POST ok'], [T.boot + 0.15, 'loading microcode ......... ok'],
          [T.boot + 0.3, `mounting /universe/0x${(64 + (info.count || 0)).toString(16).toUpperCase()} ... ok`],
          ...boot(info).map((line, i) => [T.boot + 0.45 + i * 0.15, line]), [T.boot + 0.75, 'welcome back, root.']], t);
      } else if (cx.term.textContent) cx.term.textContent = '';
      cx.root.classList.toggle('red', (t > T.hide && t < T.wall + 0.1) || (t > T.hit && t < T.cap));
      cx.cues([
        [cx.kick, variant.k1 || 'Simulation detected', T.hide + 0.15, T.wall - 0.1],
        [cx.sub, variant.s1 || 'Your universe is software. It always was.', T.hide + 0.5, T.wall - 0.1],
        [cx.kick, variant.k2 || 'Simulation 0x3F of \u221E', 3.8, T.back],
        [cx.sub, variant.s2 || 'And it is not the only one.', 4.2, T.back],
        [cx.title, variant.t3 || 'Breach', T.hit, T.cap, 0.15],
        [cx.kick, variant.k4 || 'Root access granted', 8.2, T.white],
        [cx.title, `+${plural(info.gain || 0, info.unit || 'root key')}`, 8.6, T.white, 0.7],
        [cx.sub, () => info.after?.() || '', 9.0, T.white],
      ], t);
    },
    dispose() {
      for (const o of [wires, grid, rain, floor, sun, key, shards]) drop(o);
      capTex?.dispose();
    },
  };
}

// Reduced motion, or no WebGL: a short title card.
function liteSeq(cx, kind, info) {
  const head = {
    shrink: ['Node shrink', info.to || 'Tape-out'], paradigm: ['Paradigm shift', 'Rewrite the axioms'], escape: ['Root access granted', 'Escaped'],
    recompile: ['Recompile reality', 'Hello, world'], fork: ['Fork the multiverse', 'New branch'], apotheosis: ['Apotheosis', 'Become the substrate'],
  }[kind] || ['', ''];
  return {
    dur: 2.6, peak: 1.0,
    start() { cx.hideUI(true); },
    dom(t) {
      cx.bars(smooth(span(t, 0, 0.3)) * (1 - smooth(span(t, 2.1, 2.5))));
      cx.flash('#070B24', bump(t, 0, 0.5, 1.6, 2.5) * 0.85);
      cx.cues([
        [cx.kick, head[0], 0.2, 2.0, 0.01], [cx.title, head[1], 0.3, 2.0, 0.01],
        [cx.sub, `+${plural(info.gain || 0, info.unit || '')}`, 0.45, 2.0, 0.01],
      ], t);
    },
  };
}

// The higher layers reuse the big three with their own palette and words.
const SEQS = {
  shrink: shrinkSeq,
  paradigm: paradigmSeq,
  escape: escapeSeq,
  recompile: (cx, info) => paradigmSeq(cx, info, {
    set: 'phys', palA: [1.0, 0.9, 0.62], palB: [1.0, 0.45, 0.6], core: '#FFD9E6', hue: 0.6,
    kicker: 'Recompile reality', title: 'Hello, world', quote: 'New constants. New physics. Same you.', unitTitle: 'Constants',
  }),
  fork: (cx, info) => escapeSeq(cx, info, {
    gold: [1.0, 0.45, 0.85], hue: 1.2, cmd: 'fork --branches=all',
    k1: 'Wavefunction branching', s1: 'Every choice you never made is still running.',
    k2: 'Branch 0x3F of \u221E', s2: 'Pick one. Keep it.', t3: 'Fork', k4: 'Timeline acquired',
    boot: i => [`timelines ................. ${i.total ? count(i.total()) : ''}`],
  }),
  apotheosis: (cx, info) => escapeSeq(cx, info, {
    gold: [1.0, 0.97, 0.88], hue: 2.4, cmd: 'become --substrate',
    k1: 'Apotheosis', s1: 'You are not running on the machine.',
    k2: 'Substrate 0 of 0', s2: 'You are the machine.', t3: 'Ascend', k4: 'Become the substrate',
    boot: i => [`sparks .................... ${i.total ? count(i.total()) : ''}`],
  }),
};
