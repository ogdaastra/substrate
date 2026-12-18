import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, PlaneGeometry, CircleGeometry, RingGeometry, RoundedBoxGeometry,
  MeshBasicMaterial, MeshStandardMaterial, ShaderMaterial, LineBasicMaterial, CanvasTexture,
  SRGBColorSpace, LinearFilter, Color, Vector2, Vector3, Raycaster, AmbientLight, DirectionalLight, PointLight,
  BufferGeometry, BufferAttribute, Points, LineSegments, AdditiveBlending, QuadraticBezierCurve3,
  EffectComposer, RenderPass, UnrealBloomPass, ShaderPass, OutputPass,
} from '../vendor/three.min.js';

const PALETTE = ['#9B7BFF', '#5EE0D6', '#F2C46B', '#FF7EB6', '#6FB7FF', '#E8A25C'];
const FACE_Z = 0.0255, PKG = 1.3, PKG_TOP = -0.01, WAFER_Z = -2.6, R_MIN = 0.78, R_MAX = 6.2;

const WAFER_VERT = `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const WAFER_FRAG = `
uniform float uTime, uPitch, uShift, uR, uCalm;
varying vec2 vP;
vec3 film(float t){ return 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67))); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  float r = length(vP) / uR;
  if (r > 1.0) discard;
  if (abs(vP.x) < 0.08 && vP.y < -uR + 0.09 - abs(vP.x)) discard;
  vec2 cell = vP / uPitch;
  vec2 f = abs(fract(cell) - 0.5);
  float lane = smoothstep(0.455, 0.5, max(f.x, f.y));
  vec2 id = floor(cell);
  float h = hash(id);
  float inside = step(length((id + 0.5) * uPitch) + uPitch * 0.75, uR * 0.965);
  float ang = atan(vP.y, vP.x);
  // Calm blends the rainbow film toward one cool tint.
  vec3 c = mix(film(r * 1.5 + 0.09 * sin(ang * 2.0 + uTime * 0.12) + uShift * 0.4 + h * 0.07), vec3(0.60, 0.65, 0.90), uCalm);
  float edge = smoothstep(0.955, 1.0, r);
  vec3 col = c * (0.004 + inside * (0.006 + lane * 0.04)) + c * edge * 0.08;
  col += c * inside * (1.0 - lane) * step(0.965, h) * (0.025 + 0.025 * sin(uTime * 1.7 + h * 60.0)) * (1.0 - 0.7 * uCalm);
  col *= 1.0 - 0.5 * r * r;
  gl_FragColor = vec4(col, 1.0);
}`;

// Particles run entirely on the GPU: each follows a logarithmic spiral into the chip.
// uFlow is integrated on the CPU so speed changes never make particles jump.
const DUST_VERT = `
attribute vec4 aSeed;
attribute vec3 color;
uniform float uFlow, uScale, uCalm;
varying vec3 vColor; varying float vFade, vBokeh;
void main(){
  float span = ${(R_MAX - R_MIN).toFixed(2)};
  float p = fract(aSeed.x + uFlow * (0.35 + aSeed.w) / span);
  float r = ${R_MAX.toFixed(2)} - p * span;
  float a = aSeed.y + 1.6 * log(${R_MAX.toFixed(2)} / r);
  float z = aSeed.z * min(1.0, r / 3.0);
  vec4 mv = modelViewMatrix * vec4(r * cos(a), r * sin(a) * 0.9, z, 1.0);
  gl_Position = projectionMatrix * mv;
  vBokeh = smoothstep(0.25, 1.3, aSeed.z);
  gl_PointSize = uScale * (0.013 + vBokeh * 0.055) / -mv.z;
  vFade = smoothstep(0.0, 0.12, p) * smoothstep(1.0, 0.82, p) * mix(1.0, 0.13, vBokeh);
  // Calm fades half the particles (by a fixed pick, so none pop) and tints the rest.
  float pick = fract(sin(dot(aSeed.xy, vec2(12.9898, 78.233))) * 43758.5453);
  vFade *= 1.0 - uCalm * (1.0 - smoothstep(0.46, 0.54, pick));
  vColor = mix(color, vec3(0.66, 0.70, 0.92) * (0.55 + 0.45 * max(color.r, max(color.g, color.b))), uCalm);
}`;
const DUST_FRAG = `
varying vec3 vColor; varying float vFade, vBokeh;
void main(){
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0) discard;
  float core = exp(-d * d * 5.0);
  float disc = smoothstep(1.0, 0.86, d) * (0.5 + 0.5 * smoothstep(0.55, 0.95, d));
  gl_FragColor = vec4(vColor, mix(core, disc, vBokeh) * vFade);
}`;

const FINISH = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uRes: { value: new Vector2(1, 1) } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
uniform sampler2D tDiffuse; uniform float uTime; uniform vec2 uRes; varying vec2 vUv;
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec2 d = vUv - 0.5; float r2 = dot(d, d);
  vec2 off = d * r2 * 0.01;
  vec3 c = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
  c *= 1.0 - smoothstep(0.08, 0.55, r2) * 0.6;
  c += (hash(vUv * uRes + fract(uTime) * 91.0) - 0.5) * 0.01;
  gl_FragColor = vec4(c, 1.0);
}`,
};

function shadowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  x.shadowColor = 'rgba(0,0,0,1)'; x.shadowBlur = 36; x.shadowOffsetX = 256;
  x.fillStyle = '#000'; x.fillRect(-256 + 58, 58, 140, 140);
  return new CanvasTexture(c);
}

export class Scene3D {
  constructor(canvas, stage, die, { reduced, mobile }) {
    Object.assign(this, { canvas, stage, die, reduced, mobile, t: 0, intro: reduced ? 1 : 0, kick: 0, glow: 0, flow: 0, px: 0, py: 0, tx: 0, ty: 0 });
    // Cinematics: cine(dt) runs after the normal camera and chip pose, before rendering; post() runs once after a frame is drawn.
    this.cine = null; this.post = null; this.dustWarp = 1;
    const r = this.renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    this.prMax = Math.min(devicePixelRatio || 1, mobile ? 1.5 : 1.75);
    this.pr = this.prMax; this.ft = 1 / 60; this.qT = 0; this.calm = 0;
    r.setPixelRatio(this.pr);
    this.scene = new Scene();
    this.scene.background = new Color('#070B24');
    this.camera = new PerspectiveCamera(28, 1, 0.1, 100);

    this.scene.add(new AmbientLight('#8C9BFF', 0.5));
    const key = new DirectionalLight('#ffffff', 1.3); key.position.set(-2, 3, 4); this.scene.add(key);
    this.light = new PointLight('#5EE0D6', 3, 0, 2); this.scene.add(this.light);
    this.lightBase = new Color('#5EE0D6'); this.lightFlash = new Color('#ffffff'); this.lightHot = new Color('#FF6A3D'); this.lightOver = new Color('#FFB86B'); this.lightNow = new Color(); this.heat = 0; this.hot = 0; this.over = false; this.od = 0;

    this.buildWafer();
    this.buildChip();
    this.buildDust();
    this.rings = [];

    this.composer = new EffectComposer(r);
    this.composer.setPixelRatio(this.pr);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    // Effects: calmFx is the setting, calmK eases toward it (and to 0 while a film plays). this.calm counts quality frames.
    this.bloomFull = mobile ? 0.4 : 0.5; this.calmFx = false; this.calmK = 0;
    this.bloom = new UnrealBloomPass(new Vector2(256, 256), this.bloomFull, 0.45, 0.72);
    this.composer.addPass(this.bloom);
    this.finish = new ShaderPass(FINISH);
    this.composer.addPass(this.finish);
    this.composer.addPass(new OutputPass());

    this.ray = new Raycaster(); this.ndc = new Vector2(); this.v3 = new Vector3();
    canvas.addEventListener('pointerdown', e => { const uv = this.pick(e); if (uv) die.hitUV(uv.x, uv.y); });
    addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      this.px = e.clientX / innerWidth * 2 - 1; this.py = e.clientY / innerHeight * 2 - 1;
      canvas.style.cursor = this.pick(e) ? 'pointer' : 'default';
    });
    addEventListener('resize', () => this.resize());
    new ResizeObserver(() => this.resize()).observe(stage);
    this.onLayout();
    this.resize();
  }

  buildWafer() {
    this.waferMat = new ShaderMaterial({
      vertexShader: WAFER_VERT, fragmentShader: WAFER_FRAG,
      uniforms: { uTime: { value: 0 }, uPitch: { value: 0.2 }, uShift: { value: 0 }, uR: { value: 2.7 }, uCalm: { value: 0 } },
    });
    this.wafer = new Mesh(new CircleGeometry(2.7, 160), this.waferMat);
    this.wafer.position.z = WAFER_Z;
    this.scene.add(this.wafer);
    // The chip's shadow on the wafer slides with the camera, which sells the gap between them.
    this.farShadow = new Mesh(new PlaneGeometry(2.3, 2.3), new MeshBasicMaterial({ map: shadowTexture(), transparent: true, opacity: 0.75, depthWrite: false }));
    this.farShadow.position.z = WAFER_Z + 0.01;
    this.scene.add(this.farShadow);
  }

  buildChip() {
    this.chip = new Group();
    this.scene.add(this.chip);

    const contact = new Mesh(new PlaneGeometry(PKG * 1.45, PKG * 1.45), new MeshBasicMaterial({ map: shadowTexture(), transparent: true, opacity: 0.85, depthWrite: false }));
    contact.position.z = PKG_TOP - 0.075;
    this.chip.add(contact);

    const pkg = new Mesh(new RoundedBoxGeometry(PKG, PKG, 0.07, 3, 0.02), new MeshStandardMaterial({ color: '#141A40', roughness: 0.5, metalness: 0.5 }));
    pkg.position.z = PKG_TOP - 0.035;
    this.chip.add(pkg);
    this.pkgCanvas = document.createElement('canvas');
    this.pkgCanvas.width = this.pkgCanvas.height = 1024;
    this.pkgTex = new CanvasTexture(this.pkgCanvas);
    this.pkgTex.colorSpace = SRGBColorSpace;
    const pkgTop = new Mesh(new PlaneGeometry(PKG - 0.04, PKG - 0.04), new MeshStandardMaterial({ map: this.pkgTex, roughness: 0.42, metalness: 0.45 }));
    pkgTop.position.z = PKG_TOP + 0.0005;
    this.chip.add(pkgTop);

    const body = new Mesh(new RoundedBoxGeometry(1, 1, 0.035, 2, 0.006), new MeshStandardMaterial({ color: '#232A5C', roughness: 0.25, metalness: 0.8 }));
    body.position.z = PKG_TOP + 0.0175;
    this.chip.add(body);

    // Static floor plan: lit by the scene (bump-mapped, so the moving light rakes across it) and self-lit.
    const aniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.statTex = new CanvasTexture(this.die.stat);
    this.statTex.colorSpace = SRGBColorSpace;
    this.statTex.anisotropy = aniso;
    this.statVer = -1;
    const faceMat = new MeshStandardMaterial({
      map: this.statTex, emissiveMap: this.statTex, emissive: new Color('#ffffff'), emissiveIntensity: 0.85,
      bumpMap: this.statTex, bumpScale: 2, roughness: 0.32, metalness: 0.55,
    });
    faceMat.color.setScalar(0.5);
    this.face = new Mesh(new PlaneGeometry(1, 1), faceMat);
    this.face.position.z = FACE_Z;
    this.chip.add(this.face);

    // Moving parts: a small transparent canvas, re-uploaded each frame, added on top.
    this.dynTex = new CanvasTexture(this.die.c);
    this.dynTex.colorSpace = SRGBColorSpace;
    this.dynTex.generateMipmaps = false;
    this.dynTex.minFilter = LinearFilter;
    const over = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: this.dynTex, transparent: true, blending: AdditiveBlending, depthWrite: false }));
    over.position.z = FACE_Z + 0.0008;
    this.chip.add(over);

    this.wires = new LineSegments(new BufferGeometry(), new LineBasicMaterial({ color: new Color('#F2C46B').multiplyScalar(1.1), transparent: true, opacity: 0.8 }));
    this.chip.add(this.wires);
  }

  buildDust() {
    const N = this.mobile ? 800 : 1800, seed = new Float32Array(N * 4), col = new Float32Array(N * 3), pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const front = Math.random() < 0.06;
      seed.set([Math.random(), Math.random() * 6.283, front ? 0.35 + Math.random() * 1.5 : -2.2 + Math.random() * 2, Math.random()], i * 4);
      const c = new Color(PALETTE[(Math.random() * PALETTE.length) | 0]).multiplyScalar(0.9 + Math.random() * 0.8);
      col.set([c.r, c.g, c.b], i * 3);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new BufferAttribute(seed, 4));
    g.setAttribute('color', new BufferAttribute(col, 3));
    this.dustMat = new ShaderMaterial({
      vertexShader: DUST_VERT, fragmentShader: DUST_FRAG,
      uniforms: { uFlow: { value: 0 }, uScale: { value: 800 }, uCalm: { value: 0 } },
      transparent: true, depthWrite: false, blending: AdditiveBlending,
    });
    this.dust = new Points(g, this.dustMat);
    this.dust.frustumCulled = false;
    this.scene.add(this.dust);
  }

  // Called after the die gets a new layout: rebuild bond wires and package fingers to match its pads.
  onLayout() {
    const d = this.die, S = d.S, wires = [], fingers = [];
    const along = i => (d.o + (i + 0.5) * d.cs) / S - 0.5;
    const out = 0.5 - (d.o + 0.75 * d.cs) / S;
    const map = (side, a, b) => [[a, b], [a, -b], [-b, a], [b, a]][side];
    for (let side = 0; side < 4; side++) for (const i of d.pads || []) {
      const a = along(i);
      const [sx, sy] = map(side, a, out), [ex, ey] = map(side, a * 1.1, 0.57), [mx, my] = map(side, a * 1.05, 0.535);
      const curve = new QuadraticBezierCurve3(new Vector3(sx, sy, FACE_Z + 0.001), new Vector3(mx, my, FACE_Z + 0.1), new Vector3(ex, ey, PKG_TOP + 0.001));
      const pts = curve.getPoints(10);
      for (let k = 0; k < pts.length - 1; k++) wires.push(pts[k].x, pts[k].y, pts[k].z, pts[k + 1].x, pts[k + 1].y, pts[k + 1].z);
      fingers.push([ex, ey, side]);
    }
    this.wires.geometry.dispose();
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(wires), 3));
    this.wires.geometry = g;
    this.drawPackage(fingers);
    this.waferMat.uniforms.uPitch.value = 0.2 * 36 / d.n;
  }

  drawPackage(fingers) {
    const c = this.pkgCanvas, S = c.width, x = c.getContext('2d'), toPx = v => (v / (PKG - 0.04) + 0.5) * S;
    const g = x.createLinearGradient(0, 0, S, S);
    g.addColorStop(0, '#1B2358'); g.addColorStop(1, '#0B1030');
    x.fillStyle = g; x.fillRect(0, 0, S, S);
    x.lineWidth = 2;
    for (const [fx, fy, side] of fingers) {
      const px = toPx(fx), py = toPx(-fy), horiz = side < 2;
      x.strokeStyle = 'rgba(232,162,92,0.28)';
      x.beginPath(); x.moveTo(px, py);
      const dir = side === 0 || side === 2 ? -1 : 1;
      const jog = (horiz ? px - S / 2 : py - S / 2) * 0.35;
      if (horiz) { x.lineTo(px, py + dir * 40); x.lineTo(px + jog, py + dir * 40 + Math.abs(jog)); x.lineTo(px + jog, dir < 0 ? 0 : S); }
      else { x.lineTo(px + dir * 40, py); x.lineTo(px + dir * 40 + Math.abs(jog), py + jog); x.lineTo(dir < 0 ? 0 : S, py + jog); }
      x.stroke();
      x.fillStyle = '#F2C46B';
      if (horiz) x.fillRect(px - 5, py - 9, 10, 18); else x.fillRect(px - 9, py - 5, 18, 10);
    }
    x.fillStyle = 'rgba(242,196,107,0.8)';
    x.beginPath(); x.moveTo(26, 26); x.lineTo(70, 26); x.lineTo(26, 70); x.fill();
    this.pkgTex.needsUpdate = true;
  }

  pick(e) {
    const r = this.canvas.getBoundingClientRect();
    this.ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(this.ndc, this.camera);
    return this.ray.intersectObject(this.face, false)[0]?.uv || null;
  }

  // Screen position (CSS px) of a die cell, for DOM effects that should sit on the chip.
  project(cx, cy) {
    const [x, y] = this.cellToLocal(cx, cy);
    const v = this.chip.localToWorld(this.v3.set(x, y, FACE_Z)).project(this.camera);
    return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight };
  }

  resize() {
    const w = innerWidth, h = innerHeight, st = this.stage.getBoundingClientRect();
    if (!w || !h || !st.width) return;
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.finish.uniforms.uRes.value.set(w * this.pr, h * this.pr);
    const cam = this.camera, target = Math.max(120, Math.min(st.width, st.height) * 0.9), tanH = Math.tan(cam.fov * Math.PI / 360);
    cam.aspect = w / h;
    this.dist = (1.45 * h / target) / (2 * tanH);
    this.dustMat.uniforms.uScale.value = h * this.pr / (2 * tanH);
    Object.assign(this, { vw: w, vh: h, offX: w / 2 - (st.left + st.width / 2), offY: h / 2 - (st.top + st.height / 2) });
    this.center(0);
  }

  // Slide the chip from the centre of the stage (k = 0) to the centre of the whole window (k = 1).
  center(k) {
    const cam = this.camera;
    cam.setViewOffset(this.vw, this.vh, this.offX * (1 - k), this.offY * (1 - k), this.vw, this.vh);
    cam.updateProjectionMatrix();
  }

  // Adaptive resolution: drop the pixel ratio when frames run slow, creep back up when there is headroom.
  quality(dt) {
    if (dt <= 0 || dt > 0.1) return;
    this.ft += (dt - this.ft) * 0.05;
    if ((this.qT += dt) < 2) return;
    this.qT = 0;
    let next = this.pr;
    if (this.ft > 1 / 42 && this.pr > 0.75) { next = Math.max(0.75, this.pr - 0.25); this.calm = 0; }
    else if (this.ft < 1 / 56 && this.pr < this.prMax) { if (++this.calm >= 4) { next = Math.min(this.prMax, this.pr + 0.25); this.calm = 0; } }
    else this.calm = 0;
    if (next === this.pr) return;
    this.pr = next;
    this.renderer.setPixelRatio(next);
    this.composer.setPixelRatio(next);
    this.resize();
    document.body.classList.toggle('lowfx', next < Math.min(1, this.prMax));
  }

  cellToLocal(cx, cy) {
    const d = this.die;
    return [(d.o + cx * d.cs) / d.S - 0.5, 0.5 - (d.o + cy * d.cs) / d.S];
  }

  // Calm: only big hits (crits, rays) get a ring, and a smaller one. The chip still kicks.
  shock(cx, cy, big = false) {
    const calm = this.calmFx && !this.cine;
    this.kick = Math.min(1.6, this.kick + (big ? 1.2 : 0.35));
    if (calm && !big) return;
    const [x, y] = this.cellToLocal(cx, cy);
    const m = new Mesh(new RingGeometry(0.86, 1, 64), new MeshBasicMaterial({
      color: new Color(big ? '#F2C46B' : '#5EE0D6').multiplyScalar(big ? 1.3 : 0.7), transparent: true, blending: AdditiveBlending, depthWrite: false,
    }));
    m.position.set(x, y, FACE_Z + 0.004);
    m.userData = { t: 0, life: big ? 1.1 : 0.5, max: big ? (calm ? 0.3 : 0.6) : 0.16 };
    this.chip.add(m);
    this.rings.push(m);
    if (this.rings.length > 16) this.dropRing(this.rings.shift());
  }

  dropRing(m) { this.chip.remove(m); m.geometry.dispose(); m.material.dispose(); }

  // Calm keeps only big moments (supernovas, manual resets, discoveries), at 60%. Films always flash fully.
  flash(hex, big = false) {
    const calm = this.calmFx && !this.cine;
    if (calm && !big) return;
    this.lightFlash.set(hex); this.glow = calm ? 0.6 : 1;
  }

  // The first call, before any frame, snaps to the setting so the page never opens on the wrong look.
  setCalm(on) { this.calmFx = on; if (this.t === 0) this.calmK = on ? 1 : 0; }

  render(dt, rate) {
    this.t += dt;
    this.quality(dt);
    const t = this.t, ease = 1 - (1 - this.intro) ** 3;
    if (this.intro < 1) this.intro = Math.min(1, this.intro + dt / 2.6);
    if (this.die.version !== this.statVer) { this.statVer = this.die.version; this.statTex.needsUpdate = true; }
    this.dynTex.needsUpdate = true;

    const k = Math.min(1, dt * 3);
    this.tx += (this.px - this.tx) * k; this.ty += (this.py - this.ty) * k;
    const sway = this.reduced ? 0 : Math.sin(t * 0.35);
    this.kick *= Math.exp(-dt * 5);
    // Camera parallax (not just chip rotation), so the wafer and dust shift behind the chip.
    const camX = (this.tx * 0.5 + sway * 0.12) * this.dist * 0.12, camY = -this.ty * this.dist * 0.07;
    this.chip.rotation.set(-0.26 + this.ty * 0.08 + (1 - ease) * 0.5, this.tx * 0.1 + sway * 0.03, (1 - ease) * -0.6);
    this.chip.position.z = -0.06 * this.kick;
    this.camera.position.set(camX, camY, this.dist * (1 + 2.2 * (1 - ease)));
    this.camera.lookAt(0, 0, 0);

    this.glow *= Math.exp(-dt * 2.5);
    this.light.position.set(this.tx * 1.5, -this.ty * 1.5, 1.2);
    // Running hot tints the key light toward orange and makes it flicker.
    this.hot += (Math.min(1, Math.max(0, (this.heat - 0.8) / 0.5)) - this.hot) * Math.min(1, dt * 2);
    this.lightNow.copy(this.lightBase).lerp(this.lightHot, this.hot * (0.85 + 0.15 * Math.sin(t * 9)));
    // Overdrive: a warm, pulsing key light and the data vortex at full tilt.
    this.od += ((this.over ? 1 : 0) - this.od) * Math.min(1, dt * 3);
    this.lightNow.lerp(this.lightOver, this.od * (0.55 + 0.25 * Math.sin(t * 6)));
    this.light.color.copy(this.lightNow).lerp(this.lightFlash, this.glow);
    this.light.intensity = 3 + this.glow * 9 + this.hot * 2 + this.od * 2.5;
    this.farShadow.position.set(0.18 - camX * 0.25, -0.22 - camY * 0.25, WAFER_Z + 0.01);

    this.wafer.rotation.z += dt * 0.01;
    const wu = this.waferMat.uniforms;
    wu.uTime.value = t; wu.uShift.value = this.tx;

    const sp = (this.reduced ? 0.3 : 1) * (0.18 + Math.min(1.3, Math.log10(rate + 1) * 0.065)) * (1 + this.kick * 2.5) * (1 + this.od * 1.4) * this.dustWarp;
    this.flow += dt * sp;
    this.dustMat.uniforms.uFlow.value = this.flow;

    this.rings = this.rings.filter(m => {
      const u = m.userData; u.t += dt;
      const p = u.t / u.life;
      if (p >= 1) { this.dropRing(m); return false; }
      m.scale.setScalar(0.02 + u.max * (1 - (1 - p) ** 2));
      m.material.opacity = 1 - p;
      return true;
    });

    this.finish.uniforms.uTime.value = t;
    // A film always plays at full strength: calmK eases out while it runs and back in after. Films set bloom themselves.
    this.calmK += ((this.calmFx && !this.cine ? 1 : 0) - this.calmK) * Math.min(1, dt * 4);
    wu.uCalm.value = this.dustMat.uniforms.uCalm.value = this.calmK;
    if (!this.cine) this.bloom.strength = this.bloomFull * (1 - 0.5 * this.calmK);
    if (this.cine) this.cine(dt);
    this.composer.render(dt);
    if (this.post) { const f = this.post; this.post = null; f(); }
  }
}
