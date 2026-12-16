import { Die } from './die.js';
import { UI } from './ui.js';
import * as G from './game.js';
import { GENERATORS, UPGRADES, nodeName } from './data.js';
import { fmt, fmtTime } from './format.js';

const gridFor = node => Math.min(36 + node * 4, 72);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const hint = document.getElementById('hint');
const wrap = document.getElementById('dieWrap');

function load() {
  try {
    const raw = localStorage.getItem(G.SAVE_KEY);
    if (raw) return G.deserialize(raw);
  } catch (e) { console.warn('Save could not be read, starting fresh', e); }
  return G.newState();
}
let s = load();
const save = () => { try { localStorage.setItem(G.SAVE_KEY, G.serialize(s)); } catch { /* storage full or blocked */ } };

const die = new Die(document.getElementById('die'), {
  onClick(x, y) {
    const v = G.click(s, Date.now());
    die.burst(x, y, '+' + fmt(v));
    if (!reduced) { wrap.style.setProperty('--s', '0.985'); setTimeout(() => wrap.style.setProperty('--s', '1'), 70); }
    if (s.clicks >= 12) hint.hidden = true;
  },
  onAnomaly() {
    const r = G.collectAnomaly(s, Date.now());
    ui.toast(r.title, r.text);
    ui.log(`Cosmic-ray strike collected: ${r.title.toLowerCase()}`);
  },
});

function restart(msg) {
  die.layout(s.seed, gridFor(s.node));
  die.update(s.owned);
  hint.hidden = s.clicks >= 12;
  save();
  ui.update(Date.now());
  ui.log(msg);
}

const ui = new UI(s, {
  buyGen(id, amt) {
    const g = GENERATORS.find(x => x.id === id), owned = s.owned[id];
    const n = amt === 'max' ? G.maxAffordable(g.base, owned, s.bank) : amt;
    if (!G.buyGen(s, id, n)) return;
    if (owned === 0) ui.log(`First ${g.name.toLowerCase()} fabricated`);
    die.update(s.owned);
    ui.update(Date.now());
  },
  buyUp(id) {
    if (!G.buyUp(s, id)) return;
    ui.log(`Researched ${UPGRADES.find(u => u.id === id).name.toLowerCase()}`);
    ui.update(Date.now());
  },
  shrink() {
    const p = G.pendingMasks(s);
    if (p < 1 || !confirm(`Shrink to ${nodeName(s.node + 1)}? Your fab and research reset, and you gain ${p} photomask${p > 1 ? 's' : ''}.`)) return;
    G.shrink(s);
    restart(`Retooled at ${nodeName(s.node)} with ${s.masks} photomasks`);
  },
  exportSave: () => btoa(unescape(encodeURIComponent(G.serialize(s)))),
  importSave(str) {
    try {
      s = G.deserialize(decodeURIComponent(escape(atob(str))));
    } catch {
      ui.toast('Import failed', 'That text is not a Substrate save. Paste the full exported string.');
      return;
    }
    ui.setState(s);
    document.getElementById('stats').close();
    restart('Save imported');
  },
  reset() {
    if (!confirm('Wipe your save and start again from relay logic? This cannot be undone.')) return;
    s = G.newState();
    ui.setState(s);
    document.getElementById('stats').close();
    restart('Save wiped. Back to relays.');
  },
});

const off = G.offline(s, Date.now());
die.layout(s.seed, gridFor(s.node));
die.update(s.owned);
hint.hidden = s.clicks >= 12;
ui.update(Date.now());
ui.log(s.all > 0 ? `Fab online at ${nodeName(s.node)}` : 'Clean room ready. Execute by hand until you can afford a relay.');
if (off.dt > 60 && off.v > 0) ui.toast('Welcome back', `Your fab computed ${fmt(off.v, 'FLOP')} in ${fmtTime(off.dt)}.`);

die.c.addEventListener('keydown', e => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); die.keyPress(); }
});

if (!reduced) {
  wrap.addEventListener('pointermove', e => {
    const r = wrap.getBoundingClientRect();
    const nx = (e.clientX - r.left) / r.width * 2 - 1, ny = (e.clientY - r.top) / r.height * 2 - 1;
    wrap.style.setProperty('--ry', `${nx * 5}deg`);
    wrap.style.setProperty('--rx', `${-ny * 5}deg`);
    die.sheen = nx;
  });
  wrap.addEventListener('pointerleave', () => {
    wrap.style.setProperty('--ry', '0deg');
    wrap.style.setProperty('--rx', '0deg');
    die.sheen = 0;
  });
}

let last = performance.now(), uiAcc = 0, titleAcc = 0;
function loop(t) {
  const dt = Math.max(0, Math.min((t - last) / 1000, 86400)), now = Date.now();
  last = t;
  G.tick(s, dt, now);
  if (s.nextAnomaly <= 0) {
    if (!die.anomaly) { die.spawnAnomaly(); ui.log('Cosmic-ray strike on the die. Click it before it decays.'); }
    s.nextAnomaly = G.anomalyInterval(s);
  }
  die.frame(Math.min(dt, 0.05), G.totalRate(s, now));
  if ((uiAcc += dt) > 0.1) { uiAcc = 0; ui.update(now); }
  if ((titleAcc += dt) > 1) { titleAcc = 0; document.title = `${fmt(s.bank, 'FLOP')} | Substrate`; }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

setInterval(save, 10000);
addEventListener('visibilitychange', () => { if (document.hidden) save(); });
addEventListener('pagehide', save);
