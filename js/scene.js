import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, BoxGeometry, PlaneGeometry, CircleGeometry, RingGeometry,
  MeshBasicMaterial, MeshStandardMaterial, ShaderMaterial, LineBasicMaterial, PointsMaterial, CanvasTexture,
  SRGBColorSpace, Color, Vector2, Vector3, Raycaster, AmbientLight, DirectionalLight, PointLight, BufferGeometry,
  BufferAttribute, Points, LineSegments, AdditiveBlending, QuadraticBezierCurve3,
  EffectComposer, RenderPass, UnrealBloomPass, ShaderPass, OutputPass,
} from '../vendor/three.min.js';

const PALETTE = ['#9B7BFF', '#5EE0D6', '#F2C46B', '#FF7EB6', '#6FB7FF', '#E8A25C'];
const FACE_Z = 0.0255, PKG = 1.3, PKG_TOP = -0.01;

const WAFER_VERT = `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const WAFER_FRAG = `
uniform float uTime, uPitch, uShift, uR;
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
  vec3 c = film(r * 1.5 + 0.09 * sin(ang * 2.0 + uTime * 0.12) + uShift * 0.4 + h * 0.07);
  float edge = smoothstep(0.955, 1.0, r);
  vec3 col = c * (0.004 + inside * (0.006 + lane * 0.045)) + c * edge * 0.09;
  col += c * inside * (1.0 - lane) * step(0.965, h) * (0.03 + 0.03 * sin(uTime * 1.7 + h * 60.0));
  col *= 1.0 - 0.5 * r * r;
  gl_FragColor = vec4(col, 1.0);
}`;

const FINISH = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uRes: { value: new Vector2(1, 1) } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
uniform sampler2D tDiffuse; uniform float uTime; uniform vec2 uRes; varying vec2 vUv;
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec2 d = vUv - 0.5; float r2 = dot(d, d);
  vec2 off = d * r2 * 0.014;
  vec3 c = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
  c *= 1.0 - smoothstep(0.08, 0.55, r2) * 0.6;
  c += (hash(vUv * uRes + fract(uTime) * 91.0) - 0.5) * 0.012;
  gl_FragColor = vec4(c, 1.0);
}`,
};

function dotTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
}

export class Scene3D {
  constructor(canvas, stage, die, { reduced, mobile }) {
    Object.assign(this, { canvas, stage, die, reduced, mobile, t: 0, intro: reduced ? 1 : 0, kick: 0, glow: 0, px: 0, py: 0, tx: 0, ty: 0 });
    const r = this.renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio || 1, mobile ? 1.5 : 2));
    this.scene = new Scene();
    this.scene.background = new Color('#070B24');
    this.camera = new PerspectiveCamera(28, 1, 0.1, 100);

    this.scene.add(new AmbientLight('#8C9BFF', 0.6));
    const key = new DirectionalLight('#ffffff', 1.4); key.position.set(-2, 3, 4); this.scene.add(key);
    this.light = new PointLight('#5EE0D6', 3, 0, 2); this.scene.add(this.light);
    this.lightBase = new Color('#5EE0D6'); this.lightFlash = new Color('#ffffff');

    this.buildWafer();
    this.buildChip();
    this.buildParticles();
    this.rings = [];

    this.composer = new EffectComposer(r);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new Vector2(256, 256), mobile ? 0.65 : 0.8, 0.55, 0.6);
    this.composer.addPass(this.bloom);
    this.finish = new ShaderPass(FINISH);
    this.composer.addPass(this.finish);
    this.composer.addPass(new OutputPass());

    this.ray = new Raycaster(); this.ndc = new Vector2();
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
      uniforms: { uTime: { value: 0 }, uPitch: { value: 0.62 }, uShift: { value: 0 }, uR: { value: 2.7 } },
    });
    this.wafer = new Mesh(new CircleGeometry(2.7, 160), this.waferMat);
    this.wafer.position.z = -2.6;
    this.scene.add(this.wafer);
  }

  buildChip() {
    this.chip = new Group();
    this.scene.add(this.chip);
    const edge = new MeshStandardMaterial({ color: '#141A40', roughness: 0.5, metalness: 0.5 });
    this.pkgCanvas = document.createElement('canvas');
    this.pkgCanvas.width = this.pkgCanvas.height = 1024;
    this.pkgTex = new CanvasTexture(this.pkgCanvas);
    this.pkgTex.colorSpace = SRGBColorSpace;
    const top = new MeshStandardMaterial({ map: this.pkgTex, roughness: 0.45, metalness: 0.45 });
    const pkg = new Mesh(new BoxGeometry(PKG, PKG, 0.07), [edge, edge, edge, edge, top, edge]);
    pkg.position.z = PKG_TOP - 0.035;
    this.chip.add(pkg);

    const body = new Mesh(new BoxGeometry(1, 1, 0.035), new MeshStandardMaterial({ color: '#232A5C', roughness: 0.25, metalness: 0.8 }));
    body.position.z = PKG_TOP + 0.0175;
    this.chip.add(body);

    this.tex = new CanvasTexture(this.die.c);
    this.tex.colorSpace = SRGBColorSpace;
    this.tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    const faceMat = new MeshBasicMaterial({ map: this.tex });
    faceMat.color.setScalar(1.25);
    this.face = new Mesh(new PlaneGeometry(1, 1), faceMat);
    this.face.position.z = FACE_Z;
    this.chip.add(this.face);

    this.wireMat = new LineBasicMaterial({ color: new Color('#F2C46B').multiplyScalar(1.3), transparent: true, opacity: 0.75 });
    this.wires = new LineSegments(new BufferGeometry(), this.wireMat);
    this.chip.add(this.wires);
  }

  buildParticles() {
    const N = this.N = this.mobile ? 700 : 1600;
    this.pR = new Float32Array(N); this.pA = new Float32Array(N); this.pZ = new Float32Array(N); this.pV = new Float32Array(N);
    this.pPos = new Float32Array(N * 3); this.pCol = new Float32Array(N * 3); this.pBase = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      this.pR[i] = 0.8 + Math.random() * 5.2; this.pA[i] = Math.random() * 6.283;
      this.pZ[i] = -1.9 + Math.random() * 1.6; this.pV[i] = Math.random();
      const c = new Color(PALETTE[(Math.random() * PALETTE.length) | 0]).multiplyScalar(1.2 + Math.random() * 0.9);
      this.pBase.set([c.r, c.g, c.b], i * 3);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(this.pPos, 3));
    g.setAttribute('color', new BufferAttribute(this.pCol, 3));
    this.points = new Points(g, new PointsMaterial({
      size: 0.045, map: dotTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending,
    }));
    this.points.frustumCulled = false;
    this.scene.add(this.points);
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
    const c = this.pkgCanvas, S = c.width, x = c.getContext('2d'), toPx = v => (v / PKG + 0.5) * S;
    const g = x.createLinearGradient(0, 0, S, S);
    g.addColorStop(0, '#1B2358'); g.addColorStop(1, '#0B1030');
    x.fillStyle = g; x.fillRect(0, 0, S, S);
    x.lineWidth = 2;
    for (const [fx, fy, side] of fingers) {
      const px = toPx(fx), py = toPx(-fy), horiz = side < 2;
      // escape trace from the finger out to the package edge, with a 45° jog
      x.strokeStyle = 'rgba(232,162,92,0.28)';
      x.beginPath(); x.moveTo(px, py);
      const dir = side === 0 ? -1 : side === 1 ? 1 : side === 2 ? -1 : 1;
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

  resize() {
    const w = innerWidth, h = innerHeight, st = this.stage.getBoundingClientRect();
    if (!w || !h || !st.width) return;
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.finish.uniforms.uRes.value.set(w, h);
    const cam = this.camera, target = Math.max(120, Math.min(st.width, st.height) * 0.9);
    cam.aspect = w / h;
    this.dist = (1.45 * h / target) / (2 * Math.tan(cam.fov * Math.PI / 360));
    cam.setViewOffset(w, h, w / 2 - (st.left + st.width / 2), h / 2 - (st.top + st.height / 2), w, h);
    cam.updateProjectionMatrix();
  }

  cellToLocal(cx, cy) {
    const d = this.die;
    return [(d.o + cx * d.cs) / d.S - 0.5, 0.5 - (d.o + cy * d.cs) / d.S];
  }

  shock(cx, cy, big = false) {
    const [x, y] = this.cellToLocal(cx, cy);
    const m = new Mesh(new RingGeometry(0.86, 1, 64), new MeshBasicMaterial({
      color: new Color(big ? '#F2C46B' : '#5EE0D6').multiplyScalar(big ? 1.8 : 1.1), transparent: true, blending: AdditiveBlending, depthWrite: false,
    }));
    m.position.set(x, y, FACE_Z + 0.004);
    m.userData = { t: 0, life: big ? 1.1 : 0.5, max: big ? 0.6 : 0.16 };
    this.chip.add(m);
    this.rings.push(m);
    if (this.rings.length > 16) this.dropRing(this.rings.shift());
    this.kick = Math.min(1.6, this.kick + (big ? 1.2 : 0.35));
  }

  dropRing(m) { this.chip.remove(m); m.geometry.dispose(); m.material.dispose(); }

  flash(hex) { this.lightFlash.set(hex); this.glow = 1; }

  render(dt, rate) {
    this.t += dt;
    const t = this.t, ease = 1 - (1 - this.intro) ** 3;
    if (this.intro < 1) this.intro = Math.min(1, this.intro + dt / 2.6);
    this.tex.needsUpdate = true;

    const k = Math.min(1, dt * 3);
    this.tx += (this.px - this.tx) * k; this.ty += (this.py - this.ty) * k;
    const sway = this.reduced ? 0 : Math.sin(t * 0.35) * 0.05;
    this.kick *= Math.exp(-dt * 5);
    this.chip.rotation.set(-0.3 + this.ty * 0.14 + (1 - ease) * 0.5, this.tx * 0.22 + sway, (1 - ease) * -0.6);
    this.chip.position.z = -0.06 * this.kick;
    this.camera.position.set(0, 0, this.dist * (1 + 2.2 * (1 - ease)));
    this.camera.lookAt(0, 0, 0);

    this.glow *= Math.exp(-dt * 2.5);
    this.light.position.set(this.tx * 1.5, -this.ty * 1.5, 1.2);
    this.light.color.copy(this.lightBase).lerp(this.lightFlash, this.glow);
    this.light.intensity = 3 + this.glow * 10;

    this.wafer.rotation.z += dt * 0.01;
    const wu = this.waferMat.uniforms;
    wu.uTime.value = t; wu.uShift.value = this.tx;

    this.stepParticles(dt, rate);

    this.rings = this.rings.filter(m => {
      const u = m.userData; u.t += dt;
      const p = u.t / u.life;
      if (p >= 1) { this.dropRing(m); return false; }
      m.scale.setScalar(0.02 + u.max * (1 - (1 - p) ** 2));
      m.material.opacity = 1 - p;
      return true;
    });

    this.finish.uniforms.uTime.value = t;
    this.composer.render(dt);
  }

  stepParticles(dt, rate) {
    const sp = (this.reduced ? 0.3 : 1) * (0.18 + Math.min(1.3, Math.log10(rate + 1) * 0.065)) * (1 + this.kick * 2.5);
    const { pR: R, pA: A, pZ: Z, pV: V, pPos: P, pCol: C, pBase: B } = this;
    for (let i = 0; i < this.N; i++) {
      let r = R[i] - dt * sp * (0.35 + V[i]);
      A[i] += dt * sp * (0.5 + V[i]) / Math.max(r, 0.6);
      if (r < 0.78) { r = 5 + Math.random() * 1.2; A[i] = Math.random() * 6.283; Z[i] = -1.9 + Math.random() * 1.6; }
      R[i] = r;
      const j = i * 3, z = Z[i] * Math.min(1, r / 3.5);
      P[j] = r * Math.cos(A[i]); P[j + 1] = r * Math.sin(A[i]); P[j + 2] = z;
      const f = Math.min(1, (6.1 - r) / 1.2) * Math.min(1, (r - 0.78) / 0.5);
      C[j] = B[j] * f; C[j + 1] = B[j + 1] * f; C[j + 2] = B[j + 2] * f;
    }
    const a = this.points.geometry.attributes;
    a.position.needsUpdate = true; a.color.needsUpdate = true;
  }
}
