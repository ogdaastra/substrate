import { Die } from './die.js';
import { UI } from './ui.js';
import { Sound } from './audio.js';
import * as G from './game.js';
import {
  GENERATORS, UPGRADES, COOLERS, PERKS, THEOREMS, TESTS, EXPLOITS, LAWS, RELICS, RARITY, RANK_BONUS, rankTitle, nodeName, lower,
  BRANCHES, PARADOXES, ECHOES, RELIC_MAX, relicXP,
} from './data.js';
import { relicFx } from './ui.js';
import { fmt, fmtTime, count } from './format.js';
import { loadFx, saveFx } from './prefs.js';

const gridFor = node => Math.min(36 + node * 4, 72);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = matchMedia('(max-width: 820px), (pointer: coarse)').matches;
const $ = id => document.getElementById(id);
// localStorage itself can throw when storage is blocked; the prefs helpers handle a null store.
const store = () => { try { return localStorage; } catch { return null; } };
// Effects: 'calm' (default) or 'full'. Calm is a look only; nothing in the game changes.
let fx = loadFx(store());
const hint = $('hint');
const HAND_TAU = 2; // seconds the by-hand FLOP/s average remembers

function load() {
  try {
    const raw = localStorage.getItem(G.SAVE_KEY);
    if (raw) return G.deserialize(raw);
  } catch (e) { console.warn('Save could not be read, starting fresh', e); }
  return G.newState();
}
let s = load();
const save = () => { try { localStorage.setItem(G.SAVE_KEY, G.serialize(s)); } catch { /* storage full or blocked */ } };

// Click numbers are DOM text over the 3D chip: crisp at any resolution, and they grow as they rise toward you.
const floats = $('floats');
function floatText({ x, y }, text, cls = '') {
  const el = document.createElement('span');
  el.className = `float ${cls}`;
  el.textContent = text;
  el.style.left = `${x}px`; el.style.top = `${y}px`;
  el.addEventListener('animationend', () => el.remove());
  floats.append(el);
  if (floats.childElementCount > 24) floats.firstChild.remove();
}

const sfx = new Sound();
const unlockAudio = () => sfx.unlock();
addEventListener('pointerdown', unlockAudio, true);
addEventListener('keydown', unlockAudio, true);

// Clicks feed an exponential moving average, so steady clicking shows up as FLOP/s.
let hand = 0;
let scene = null;

const hooks = {
  onClick(x, y) {
    const { v, crit, combo } = G.click(s, Date.now());
    hand += v / HAND_TAU;
    const txt = (crit ? 'CRIT +' : '+') + fmt(v);
    if (scene) {
      die.burst(x, y);
      scene.shock(x, y, crit);
      floatText(scene.project(x, y), txt, crit ? 'crit' : combo >= 25 ? 'hot' : '');
    } else die.burst(x, y, txt);
    sfx.click(combo);
    if (crit) sfx.crit();
    ui.combo(combo, crit);
    if (s.clicks >= 12) hint.hidden = true;
  },
  onAnomaly(x, y, flare) {
    if (flare) {
      const f = G.collectFlare(s, Date.now());
      scene?.shock(x, y, true);
      sfx.rayCollect();
      if (scene) floatText(scene.project(x, y), `+${fmt(f.v)}`, 'hot');
      return;
    }
    const r = G.collectAnomaly(s, Date.now());
    scene?.shock(x, y, true);
    if (r.nova) {
      sfx.supernova();
      scene?.flash('#FFFFFF', true);
      ui.splash('Supernova', r.text, 'nova');
    } else {
      sfx.rayCollect();
      scene?.flash('#F2C46B');
      ui.toast(r.title, r.text);
    }
    ui.log(`Cosmic-ray strike collected: ${r.title.toLowerCase()}`);
  },
};

// Prefer the WebGL scene; fall back to the flat canvas if WebGL is unavailable.
let die;
try {
  die = new Die(document.createElement('canvas'), hooks, mobile ? 1024 : 1280, mobile ? 512 : 768);
  die.layout(s.seed, gridFor(s.node));
  const { Scene3D } = await import('./scene.js');
  scene = new Scene3D($('gl'), $('chipZone'), die, { reduced, mobile });
} catch (e) {
  console.warn('WebGL unavailable, using the flat renderer', e);
  scene = null;
  $('gl').remove();
  document.querySelector('.app').classList.add('flat');
  const c = document.createElement('canvas');
  c.id = 'die';
  $('dieWrap').append(c);
  die = new Die(c, hooks);
  die.layout(s.seed, gridFor(s.node));
}

// Manual resets play a film. The reset itself runs at its peak, while the screen hides it; automation never plays one.
let cinema = null;
try {
  const { Cinema } = await import('./cinema.js');
  cinema = new Cinema({ scene, die, ui: { setHold: on => ui.setHold(on) }, sfx, reduced, mobile });
} catch (e) { console.warn('Cinematics unavailable', e); }
function prestige(kind, info, run) {
  if (!cinema?.play(kind, { info, peak: run })) run();
}
const quiet = () => cinema?.active;
// A full film scores and lights the reset itself. The reduced-motion card does not, so the classic sound and flash still play.
const scored = () => cinema?.active && !cinema.lite;

function restart(msg) {
  die.layout(s.seed, gridFor(s.node));
  die.update(s.owned);
  scene?.onLayout();
  hint.hidden = s.clicks >= 12;
  wasHot = false;
  lastRank = s.rank;
  lastFlares = s.flares;
  save();
  ui.update(Date.now());
  ui.log(msg);
}

function buyRow(kind, list, buy, owned, sound, id, amt) {
  const i = list.findIndex(x => x.id === id), x = list[i], n0 = owned()[id];
  const n = amt === 'max' ? G.maxAffordable(x.base, n0, s.bank, G.growthOf(s, kind)) : amt;
  if (!buy(s, id, n)) { sfx.denied(); return null; }
  G.pump(s, 0.02, Date.now());
  sound(i);
  ui.flash(id);
  ui.update(Date.now());
  return { x, first: n0 === 0 };
}

const ui = new UI(s, {
  buyGen(id, amt) {
    const r = buyRow('gen', GENERATORS, G.buyGen, () => s.owned, i => sfx.buy(i), id, amt);
    if (!r) return;
    if (r.first) ui.log(`First ${lower(r.x.name)} fabricated`);
    die.update(s.owned);
    scene?.flash(r.x.color);
  },
  buyCooler(id, amt) {
    const r = buyRow('cool', COOLERS, G.buyCooler, () => s.cooled, () => sfx.cooler(), id, amt);
    if (!r) return;
    if (r.first) ui.log(`First ${lower(r.x.name)} installed`);
    scene?.flash('#8FC8FF');
  },
  buyUp(id) {
    if (!G.buyUp(s, id)) { sfx.denied(); return; }
    G.pump(s, 0.04, Date.now());
    sfx.research();
    ui.log(`Researched ${lower(UPGRADES.find(u => u.id === id).name)}`);
    scene?.flash('#5EE0D6');
    ui.update(Date.now());
  },
  buyPerk(id) {
    const p = PERKS.find(x => x.id === id);
    if (!G.buyPerk(s, id)) { if (!s.perks.includes(id)) sfx.denied(); return; }
    G.pump(s, 0.06, Date.now());
    sfx.perk();
    ui.log(`Perk installed: ${lower(p.name)}`);
    scene?.flash('#9B7BFF');
    ui.update(Date.now());
  },
  buyExploit(id) {
    const x = EXPLOITS.find(e => e.id === id);
    if (!G.buyExploit(s, id)) { if (!s.exploits.includes(id)) sfx.denied(); return; }
    sfx.perk();
    ui.log(`Exploit installed: ${x.name.toLowerCase()}`);
    scene?.flash('#7AF0FF');
    ui.update(Date.now());
  },
  buyLaw(id) {
    const l = LAWS.find(e => e.id === id);
    if (!G.buyLaw(s, id)) { sfx.denied(); return; }
    sfx.perk();
    ui.log(`${l.name} tuned to level ${G.lawLv(s, id)}`);
    scene?.flash('#FFE6A8');
    ui.update(Date.now());
  },
  escape() {
    const p = G.keysFor(s);
    if (p < 1 || s.test || quiet() || !confirm(`Escape the simulation? Axioms, theorems, photomasks, perks and process nodes all reset, and you gain ${count(p)} root key${p > 1 ? 's' : ''}.`)) return;
    const info = { gain: p, unit: 'root key', count: s.escapes, total: () => s.keys, after: () => `${count(s.keys)} root keys · output ×${fmt(G.rootMult(s))}` };
    prestige('escape', info, () => {
      const k = s.keys;
      G.escape(s);
      info.gain = s.keys - k;
      if (!scored()) { sfx.escape(); scene?.flash('#7AF0FF', true); }
      if (!quiet()) {
        ui.splash('Escaped', `${count(s.keys)} root key${s.keys > 1 ? 's' : ''} · output ×${fmt(G.rootMult(s))}`, 'escape');
      }
      restart(`Escaped to the host machine with ${count(s.keys)} root keys`);
    });
  },
  recompile() {
    const p = G.constantsFor(s);
    if (p < 1 || s.test || quiet() || !confirm(`Recompile reality? Root keys and exploits reset along with everything below them, and you gain ${count(p)} constant${p > 1 ? 's' : ''}.`)) return;
    const info = { gain: p, unit: 'constant', after: () => `${count(s.constants)} constants · output ×${fmt(G.constMult(s))}` };
    prestige('recompile', info, () => {
      const c = s.constants;
      G.recompile(s);
      info.gain = s.constants - c;
      if (!scored()) { sfx.escape(); scene?.flash('#FFFFFF', true); }
      if (!quiet()) {
        ui.splash('Reality recompiled', `${count(s.constants)} constant${s.constants > 1 ? 's' : ''} · output ×${fmt(G.constMult(s))}`, 'escape');
      }
      restart(`Reality recompiled with ${count(s.constants)} constants`);
    });
  },
  buyBranch(id) {
    const b = BRANCHES.find(e => e.id === id);
    if (!G.buyBranch(s, id)) { if (!s.branches.includes(id)) sfx.denied(); return; }
    sfx.perk();
    ui.log(`Branch taken: ${b.name.toLowerCase()}`);
    scene?.flash('#FF6BD5');
    ui.update(Date.now());
  },
  buyEcho(id) {
    const e = ECHOES.find(x => x.id === id);
    if (!G.buyEcho(s, id)) { sfx.denied(); return; }
    sfx.perk();
    ui.log(`${e.name} echoes at level ${G.echoLv(s, id)}`);
    scene?.flash('#FFFFFF');
    ui.update(Date.now());
  },
  fork() {
    const p = G.timelinesFor(s);
    if (p < 1 || s.test || quiet() || !confirm(`Fork the multiverse? Constants, laws, root keys and everything below them reset, and you gain ${count(p)} timeline${p > 1 ? 's' : ''}.`)) return;
    const info = { gain: p, unit: 'timeline', count: s.forks, total: () => s.timelines, after: () => `${count(s.timelines)} timelines · output ×${fmt(G.forkMult(s))}` };
    prestige('fork', info, () => {
      const n = s.timelines;
      G.fork(s);
      info.gain = s.timelines - n;
      if (!scored()) { sfx.escape(); scene?.flash('#FF6BD5', true); }
      if (!quiet()) {
        ui.splash('Multiverse forked', `${count(s.timelines)} timeline${s.timelines > 1 ? 's' : ''} · output ×${fmt(G.forkMult(s))}`, 'escape');
      }
      restart(`Forked into a new branch with ${count(s.timelines)} timelines`);
    });
  },
  apotheosis() {
    const p = G.sparksFor(s);
    if (p < 1 || s.test || quiet() || !confirm(`Become the substrate? Timelines, branches and everything below them reset, and you gain ${count(p)} spark${p > 1 ? 's' : ''}.`)) return;
    const info = { gain: p, unit: 'spark', count: s.apos, total: () => s.sparks, after: () => `${count(s.sparks)} sparks · output ×${fmt(G.sparkMult(s))}` };
    prestige('apotheosis', info, () => {
      const n = s.sparks;
      G.apotheosis(s);
      info.gain = s.sparks - n;
      if (!scored()) { sfx.escape(); scene?.flash('#FFFFFF', true); }
      if (!quiet()) {
        ui.splash('Apotheosis', `${count(s.sparks)} spark${s.sparks > 1 ? 's' : ''} · output ×${fmt(G.sparkMult(s))}`, 'escape');
      }
      restart(`You became the substrate. ${count(s.sparks)} sparks.`);
    });
  },
  paradox(id) {
    if (id === 'abandon') {
      if (!confirm('Abandon this paradox? The constraint lifts and the universe carries on, but you earn no reward.')) return;
      G.abandonParadox(s);
      sfx.ui();
      ui.log('Paradox abandoned');
      ui.update(Date.now());
      return;
    }
    const x = PARADOXES.find(q => q.id === id);
    if (!confirm(`Start ${x.name}? ${x.desc} Your universe restarts as if you had just escaped, without gaining root keys.`)) return;
    if (!G.startParadox(s, id)) return;
    sfx.warn();
    restart(`Paradox started: ${x.name}. Reach ${fmt(x.goal, 'FLOP')} since it began.`);
  },
  collapse(i) {
    const r = G.collapse(s, i, Date.now());
    if (!r) return;
    sfx.directive(5);
    scene?.flash('#B8F3FF');
    ui.toast(`Collapsed: ${r.o.name}`, r.v ? `+${fmt(r.v, 'FLOP')}` : r.o.desc, 'job');
    ui.log(`Superposition collapsed: ${r.o.name.toLowerCase()}`);
    ui.update(Date.now());
  },
  buyTheorem(id) {
    const t = THEOREMS.find(x => x.id === id);
    if (!G.buyTheorem(s, id)) { if (!s.theorems.includes(id)) sfx.denied(); return; }
    sfx.perk();
    ui.log(`Theorem proven: ${t.name}`);
    scene?.flash('#B8F3FF');
    ui.update(Date.now());
  },
  test(id) {
    if (id === 'abandon') {
      if (!confirm('Abandon this stress test? The constraint lifts and the run carries on, but you earn no reward.')) return;
      G.abandonTest(s);
      sfx.ui();
      ui.log('Stress test abandoned');
      ui.update(Date.now());
      return;
    }
    const t = TESTS.find(x => x.id === id), p = G.pendingMasks(s);
    const reset = p > 0 ? `You shrink to ${nodeName(s.node + 1)} first and gain ${p} photomask${p > 1 ? 's' : ''}.` : 'Your current run restarts at this node.';
    if (!confirm(`Start the ${t.name} stress test? ${t.desc} ${reset}`)) return;
    if (!G.startTest(s, id)) return;
    sfx.warn();
    restart(`Stress test started: ${t.name}. Reach ${fmt(t.goal, 'FLOP')} this run.`);
  },
  paradigm() {
    const p = G.pendingAxioms(s);
    if (p < 1 || quiet() || !confirm(`Shift paradigm? Everything resets, photomasks, perks and process nodes included, and you gain ${p} axiom${p > 1 ? 's' : ''}.`)) return;
    const info = { gain: p, unit: 'axiom', after: () => `${count(s.axioms)} axioms · back to ${nodeName(s.node)}` };
    prestige('paradigm', info, () => {
      const a = s.axioms;
      G.paradigm(s);
      info.gain = s.axioms - a;
      if (!scored()) { sfx.paradigm(); scene?.flash('#FFFFFF', true); }
      restart(`Paradigm shift. Back to ${nodeName(s.node)} with ${s.axioms} axiom${s.axioms > 1 ? 's' : ''}.`);
    });
  },
  toggleJob(id) {
    G.toggleJob(s, id);
    sfx.ui();
    ui.update(Date.now());
  },
  setAlloc(v) { s.jobs.alloc = Math.min(0.9, Math.max(0.05, v)); sfx.dial(1 + v); ui.update(Date.now()); },
  setClock(v) { G.setClock(s, v); sfx.dial(s.clock); ui.update(Date.now()); },
  setAuto(k, on) { s.auto[k] = on; sfx.ui(); },
  skipDir() {
    if (s.streak >= 3 && !confirm(`Skip this directive? Your streak of ${s.streak} resets.`)) return;
    G.skipDirective(s);
    sfx.ui();
    ui.update(Date.now());
  },
  toggleMute() { sfx.setMuted(!sfx.muted); ui.setSound(sfx.muted, sfx.vol); sfx.ui(); },
  setVol(v) { sfx.setVol(v); ui.setSound(sfx.muted, sfx.vol); sfx.ui(); },
  setFx(v) { fx = v === 'full' ? 'full' : 'calm'; saveFx(store(), fx); applyFx(); sfx.ui(); },
  ui: () => sfx.ui(),
  shrink() {
    const p = G.pendingMasks(s);
    if (p < 1 || quiet() || !confirm(`Shrink to ${nodeName(s.node + 1)}? Your hardware, cooling, research and workloads reset, and you gain ${p} photomask${p > 1 ? 's' : ''}.`)) return;
    const info = { gain: p, unit: 'photomask', from: nodeName(s.node), to: nodeName(s.node + 1), after: () => `${count(G.totalMasks(s))} photomasks` };
    prestige('shrink', info, () => {
      const m = G.totalMasks(s);
      G.shrink(s);
      info.gain = G.totalMasks(s) - m;
      if (!scored()) { sfx.shrink(); scene?.flash('#9B7BFF', true); }
      restart(`Retooled at ${nodeName(s.node)} with ${G.totalMasks(s)} photomasks`);
    });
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
    $('stats').close();
    restart('Save imported');
  },
  reset() {
    if (!confirm('Wipe your save and start again from relay logic? This cannot be undone.')) return;
    s = G.newState();
    ui.setState(s);
    $('stats').close();
    restart('Save wiped. Back to relays.');
  },
});

ui.setSound(sfx.muted, sfx.vol);
function applyFx() {
  document.body.classList.toggle('calm', fx === 'calm');
  scene?.setCalm(fx === 'calm');
  ui.setFx(fx);
}
applyFx();
let wasHot = false, lastRank = s.rank, wasOD = false, lastMile = 0;
const off = G.offline(s, Date.now());
die.update(s.owned);
hint.textContent = matchMedia('(pointer: coarse)').matches ? 'Tap the chip to execute instructions by hand.' : 'Click the chip to execute instructions by hand.';
hint.hidden = s.clicks >= 12;
ui.update(Date.now());
ui.log(s.all > 0 ? `Fab online at ${nodeName(s.node)}` : 'Clean room ready. Execute by hand until you can afford a relay.');
if (s.migrated) {
  delete s.migrated;
  ui.toast('Thermals online', 'Hardware now sheds heat. Your fab was fitted with free cooling to match.');
}
if (off.dt > 60 && off.v > 0) {
  const jobs = off.done.length ? ` and finished ${off.done.length} workload${off.done.length > 1 ? 's' : ''}` : '';
  ui.toast('Welcome back', `Your fab computed ${fmt(off.v, 'FLOP')} in ${fmtTime(off.dt)}${jobs}.${off.focus > 0.05 ? ` Focus drained from ×${(1 + G.focusCap(s) * off.focus).toFixed(2)}.` : ''}`);
}

$('execKey').addEventListener('click', () => die.keyPress());

if (!scene && !reduced) {
  const wrap = $('dieWrap');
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

// One clock for both the animation loop and the background worker, so time is never counted twice.
let lastT = performance.now();
function advance() {
  const t = performance.now(), dt = Math.max(0, Math.min((t - lastT) / 1000, 86400));
  lastT = t;
  const done = G.tick(s, dt, Date.now(), document.hasFocus());
  if (done.length) finished(done);
  hand *= Math.exp(-dt / HAND_TAU);
  if (hand < 1e-6) hand = 0;
  return dt;
}
// Workload completions: one toast per workload, however many levels finished at once.
function finished(done) {
  const by = new Map();
  for (const j of done) by.set(j, (by.get(j) || 0) + 1);
  for (const [j, n] of by) {
    const lv = s.jobs.level[j.id];
    ui.toast(`${j.name} complete`, n > 1 ? `${n} runs finished. Now level ${lv}.` : `Level ${lv} reached. The next run is 4× larger.`, 'job');
    ui.log(`${j.name} finished, now level ${lv}`);
  }
  if (!document.hidden) { sfx.job(); scene?.flash('#7FE3A8'); }
}

// Achievements, automation and thermal warnings run a few times a second, not every frame.
function slowTick(now) {
  const got = G.checkAchievements(s);
  for (const a of got) {
    ui.achievement(a.name);
    ui.log(`Achievement: ${a.name}`);
  }
  if (got.length) { sfx.achievement(); scene?.flash('#F2C46B'); }
  const px = G.checkParadox(s);
  if (px) {
    ui.splash('Paradox resolved', `${px.name} · ${px.reward}`, 'escape', '#FF6BD5');
    ui.log(`Paradox resolved: ${px.name}`);
    sfx.achievement();
    scene?.flash('#FF6BD5', true);
  }
  const t = G.checkTest(s);
  if (t) {
    ui.toast('Stress test passed', `${t.name}. ${t.reward}, for good.`, 'ach');
    ui.log(`Stress test passed: ${t.name}`);
    sfx.achievement();
    scene?.flash('#A0FFCF', true);
  }
  engage(now);
  const bought = G.autoStep(s);
  if (bought[0]?.[0] === 'recompile') {
    sfx.escape();
    scene?.flash('#FFFFFF');
    restart(`Auto-recompile. ${count(s.constants)} constants.`);
  } else if (bought[0]?.[0] === 'escape') {
    sfx.escape();
    scene?.flash('#7AF0FF');
    restart(`Auto-escape. ${count(s.keys)} root keys.`);
  } else if (bought[0]?.[0] === 'paradigm') {
    sfx.paradigm();
    scene?.flash('#FFFFFF');
    restart(`Auto-paradigm. ${count(s.axioms)} axioms.`);
  } else if (bought[0]?.[0] === 'shrink') {
    sfx.shrink();
    scene?.flash('#9B7BFF');
    restart(`Auto-shrink to ${nodeName(s.node)} with ${G.totalMasks(s)} photomasks`);
  } else if (bought.length) {
    if (bought.some(([k]) => k === 'gen')) die.update(s.owned);
    for (const [, id] of bought) ui.flash(id);
    const r = bought.find(([k]) => k === 'up');
    if (r) ui.log(`Automation researched ${lower(UPGRADES.find(u => u.id === r[1]).name)}`);
    sfx.auto();
  }
  const th = G.thermal(s), hot = th.throttle < 0.98;
  if (hot && !wasHot) { sfx.warn(); ui.log(`Thermal limit reached. Throttling to ${Math.round(th.throttle * 100)}%. Add cooling or lower the clock.`); }
  wasHot = hot;
  die.load = th.load;
  if (scene) scene.heat = th.load;
  sfx.hum(G.totalRate(s, now), th.load);
}

// Relic drops queue up in the state from anywhere in the game; show each one here.
function relics() {
  while (s.drops.length) {
    const d = s.drops.shift(), r = RELICS.find(x => x.id === d.id);
    if (!r) continue;
    const rar = RARITY[r.rarity], fx = relicFx(r, d.lvl);
    if (d.max) {
      ui.toast(`Relic: ${r.name}`, `${rar.name}, already at level ${RELIC_MAX}. Melted down for ${count(relicXP(r))} XP.`, `relic r${r.rarity}`);
      sfx.relic(Math.min(r.rarity, 1));
      ui.log(`${rar.name} relic: ${r.name} melted down for ${count(relicXP(r))} XP`);
      continue;
    }
    const top = d.lvl >= RELIC_MAX ? ' (max)' : '';
    if (r.rarity >= 3 || (d.fresh && r.rarity >= 2)) {
      ui.splash(r.name, `${rar.name} relic${d.fresh ? '' : `, level ${d.lvl}${top}`} · ${fx}`, 'relic', rar.color);
      scene?.flash(rar.color, true);
    } else ui.toast(`${d.fresh ? 'New relic' : 'Relic'}: ${r.name}`, `${rar.name}${d.fresh ? '' : `, now level ${d.lvl}${top}`}. ${fx}.`, `relic r${r.rarity}`);
    sfx.relic(r.rarity);
    ui.log(`${rar.name} relic: ${r.name}${d.fresh ? '' : ` (level ${d.lvl}${top})`}`);
  }
}

// Directives, discoveries, milestones, rank-ups and superpositions.
let hadSup = !!s.sup;
function engage(now) {
  if (s.sup && !hadSup) {
    sfx.flare();
    scene?.flash('#B8F3FF');
    ui.log('Superposition. Two futures are waiting: collapse one.');
  }
  hadSup = !!s.sup;
  const d = G.checkDirective(s, now);
  if (d) {
    ui.dirDone(d);
    sfx.directive(d.streak);
    ui.log(`Directive complete: ${lower(d.d.text)}. Streak ${d.streak}.`);
    scene?.flash('#5EE0D6');
  }
  const g = G.checkDiscovery(s);
  if (g) {
    ui.splash('New architecture', g.name, 'disc', g.color);
    ui.log(`Discovered: ${lower(g.name)}`);
    sfx.discovery();
    scene?.flash(g.color, true);
  }
  const m = G.checkMilestone(s);
  if (m && now - lastMile > 12000) {
    lastMile = now;
    ui.splash(fmt(m.v, 'FLOP/s'), m.record ? 'New all-time record' : 'New peak this run', 'mile');
    sfx.milestone(m.record);
  }
  if (s.rank > lastRank) {
    ui.splash(`Rank ${s.rank}`, `${rankTitle(s.rank)} · +${Math.round(s.rank * RANK_BONUS * 100)}% output`, 'rank');
    ui.log(`Promoted to rank ${s.rank}: ${rankTitle(s.rank).toLowerCase()}`);
    sfx.rankUp();
    scene?.flash('#9B7BFF');
  }
  lastRank = s.rank;
}

// Overdrive starts from many places (clicks, purchases, directives, rays), so its effects key off the buff itself.
function overdrive(now) {
  const on = G.overdriveLeft(s, now) > 0;
  if (on && !wasOD) {
    ui.splash('Overdrive', `All output and execution ×${G.odMult(s)} for ${Math.round(G.odSecs(s))}s`, 'od');
    sfx.overdrive();
    scene?.flash('#FFB86B');
    ui.update(now);
  }
  if (scene) scene.over = on;
  wasOD = on;
}

// Away from the tab, the title says what you are losing.
const setTitle = () => {
  document.title = document.hidden && s.focus > 0.05 ? `Focus draining ×${G.focusMult(s).toFixed(2)} | ${fmt(s.bank, 'FLOP')}` : `${fmt(s.bank, 'FLOP')} | Substrate`;
};

// Solar flares rain short-lived fragments on the die, one after another.
let lastFlares = s.flares, nextFrag = 0;
function flare(now) {
  if (s.flares > lastFlares && G.flareLeft(s, now) > 0) {
    ui.splash('Solar flare', 'Catch the fragments before they fade', 'flare', '#FF7850');
    sfx.flare();
    scene?.flash('#FF7850');
    ui.log('Solar flare. Fragments are raining on the die.');
  }
  lastFlares = s.flares;
  if (G.flareLeft(s, now) > 0.5 && !die.anomaly && now >= nextFrag) {
    die.spawnAnomaly(3.2, true);
    nextFrag = now + 900;
  }
}

let uiAcc = 0, titleAcc = 0, slowAcc = 0;
function loop() {
  const dt = advance(), now = Date.now(), anim = Math.min(dt, 0.05), film = quiet();
  // While a film plays, strikes, flares, relic pop-ups and automation wait until it ends.
  if (!film && s.nextAnomaly <= 0 && !G.inTest(s, 'airgap')) {
    if (!die.anomaly) { die.spawnAnomaly(); sfx.raySpawn(); ui.log('Cosmic-ray strike on the chip. Click it before it decays.'); }
    s.nextAnomaly = G.anomalyInterval(s);
  }
  if (!film) {
    flare(now);
    if (s.drops.length) relics();
  } else {
    // A flare or superposition running under a film gets that time back.
    if (s.flare > now) s.flare += dt * 1000;
    if (s.sup) s.sup.until += dt * 1000;
  }
  overdrive(now);
  cinema?.frame(dt);
  const rate = G.totalRate(s, now) + hand;
  die.frame(anim, rate);
  scene?.render(anim, rate);
  ui.readout(now, hand);
  if ((slowAcc += dt) > 0.5 && !quiet()) { slowAcc = 0; slowTick(now); }
  if ((uiAcc += dt) > 0.1) { uiAcc = 0; ui.update(now); }
  if ((titleAcc += dt) > 1) { titleAcc = 0; setTitle(); }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// Background tabs pause requestAnimationFrame, so a worker keeps the tab title counting every 5 seconds.
try {
  new Worker(new URL('./clock.js', import.meta.url)).onmessage = () => {
    if (!document.hidden) return;
    advance();
    setTitle();
  };
} catch { /* workers unavailable: the title catches up when the tab is shown */ }

setInterval(save, 10000);
addEventListener('visibilitychange', () => {
  sfx.pause(document.hidden);
  if (document.hidden) { setTitle(); save(); }
});
addEventListener('pagehide', save);
