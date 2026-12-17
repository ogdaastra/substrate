import {
  GENERATORS, UPGRADES, COOLERS, JOBS, PERKS, ACHIEVEMENTS, THEOREMS, TESTS, GROWTH, MASK_BASE, MASK_BONUS, ACH_BONUS,
  BASE_COOLING, CLOCK_MIN, CLOCK_MAX, JOB_GROWTH, AXIOM_BASE, AXIOM_BONUS, TEST_NODE, MASK_POW, AXIOM_POW,
} from './data.js';
import { fmt } from './format.js';

const UP = Object.fromEntries(UPGRADES.map(u => [u.id, u]));
const GEN = Object.fromEntries(GENERATORS.map(g => [g.id, g]));
const COOL = Object.fromEntries(COOLERS.map(c => [c.id, c]));
const JOB = Object.fromEntries(JOBS.map(j => [j.id, j]));
const PERK = Object.fromEntries(PERKS.map(p => [p.id, p]));
const THM = Object.fromEntries(THEOREMS.map(t => [t.id, t]));
const TEST = Object.fromEntries(TESTS.map(t => [t.id, t]));
export const SAVE_KEY = 'substrate.save.v1';
const zeros = list => Object.fromEntries(list.map(x => [x.id, 0]));

export function newState(carry = {}) {
  return {
    bank: 0, run: 0, all: 0, clicks: 0,
    owned: zeros(GENERATORS), cooled: zeros(COOLERS), clock: 1,
    ups: [], masks: 0, bonusMasks: 0, spent: 0, perks: [], node: 0, buffs: [],
    jobs: { active: [], alloc: 0.25, progress: zeros(JOBS), level: zeros(JOBS) },
    ach: [], rays: 0, jobsDone: 0, auto: { fab: true, res: true, shrink: false },
    ever: 0, axioms: 0, axSpent: 0, theorems: [], paradigms: 0, tests: [], test: null,
    seed: Math.floor(Math.random() * 2 ** 31),
    runStart: Date.now(), saved: Date.now(), nextAnomaly: 75,
    ...carry,
  };
}

export const has = (s, id) => s.ups.includes(id);
export const hasPerk = (s, id) => s.perks.includes(id);
export const hasThm = (s, id) => s.theorems.includes(id);
export const passed = (s, id) => s.tests.includes(id);
export const inTest = (s, id) => s.test === id;
export const costOf = (base, owned, n = 1, r = GROWTH) => base * r ** owned * (r ** n - 1) / (r - 1);

export function maxAffordable(base, owned, bank, r = GROWTH) {
  const c0 = base * r ** owned;
  if (bank < c0) return 0;
  let n = Math.floor(Math.log(bank * (r - 1) / c0 + 1) / Math.log(r));
  while (n > 0 && costOf(base, owned, n, r) > bank) n--;
  return n;
}
// Price growth per unit: hardware gets cheaper to stack with Moore's second law.
export const growthOf = (s, kind) => (kind === 'gen' && hasThm(s, 'moore') ? 1.13 : GROWTH);

function upMult(s, kind) {
  let m = 1;
  for (const id of s.ups) if (UP[id]?.kind === kind) m *= UP[id].mult;
  return m;
}

export function genMult(s, g) {
  let m = 1, syn = 0;
  for (const id of s.ups) {
    const u = UP[id];
    if (!u || u.target !== g.id) continue;
    if (u.kind === 'gen') m *= u.mult;
    else if (u.kind === 'syn') syn += u.per * (s.owned[u.source] || 0);
  }
  return m * (1 + syn);
}

export const totalMasks = s => s.masks + s.bonusMasks;
export const freeMasks = s => totalMasks(s) - s.spent;
export const freeAxioms = s => s.axioms - s.axSpent;
export const maskBonus = s => MASK_BONUS + (hasThm(s, 'church') ? 0.05 : 0);
export const achBonus = s => ACH_BONUS * (hasThm(s, 'godel') ? 2 : 1);
export const kinds = s => GENERATORS.reduce((n, g) => n + (s.owned[g.id] > 0), 0);
const jobBonus = (s, reward) => JOBS.filter(j => j.reward === reward).reduce((a, j) => a + j.amount * s.jobs.level[j.id], 0);

// Everything that scales all output, before heat: research, photomasks, achievements, workloads, buffs.
export function globalMult(s, now) {
  let m = upMult(s, 'global') * (1 + maskBonus(s) * freeMasks(s)) * (1 + achBonus(s) * s.ach.length) * (1 + jobBonus(s, 'mult'))
    * (1 + AXIOM_BONUS * s.axioms) * (passed(s, 'mono') ? 1 + 0.04 * kinds(s) : 1);
  for (const b of s.buffs) if (b.type === 'prod' && b.until > now) m *= b.mult;
  return m;
}

// Thermals: heat grows with the square of the clock. Over capacity, output is throttled.
export const heatMult = s => upMult(s, 'heat') * (hasPerk(s, 'litho') ? 0.75 : 1) * (hasThm(s, 'landauer') ? 0.5 : 1)
  * (passed(s, 'wall') ? 0.6 : 1) * (inTest(s, 'wall') ? 10 : 1);
export function heat(s) {
  let h = 0;
  for (const g of GENERATORS) h += s.owned[g.id] * g.heat;
  return h * heatMult(s) * s.clock ** 2;
}
export const coolMult = s => upMult(s, 'cool') * (1 + jobBonus(s, 'cool')) * (passed(s, 'fanless') ? 3 : 1);
export function cooling(s) {
  let c = BASE_COOLING;
  for (const k of COOLERS) c += s.cooled[k.id] * k.cool;
  return c * coolMult(s);
}
export function thermal(s) {
  const h = heat(s), c = cooling(s), throttle = h <= c ? 1 : (c / h) ** 0.8;
  return { heat: h, cooling: c, load: h / c, throttle, factor: s.clock * throttle };
}

const baseRate = s => GENERATORS.reduce((r, g) => r + (s.owned[g.id] ? g.rate * s.owned[g.id] * genMult(s, g) : 0), 0);
export const genRate = (s, g, now) => g.rate * s.owned[g.id] * genMult(s, g) * globalMult(s, now) * thermal(s).factor;
// Total compute, before any is diverted to workloads.
export const totalRate = (s, now) => baseRate(s) * globalMult(s, now) * thermal(s).factor;
export const jobShare = s => (s.jobs.active.length && !inTest(s, 'airgap') ? s.jobs.alloc : 0);

export function clickPower(s, now) {
  let pct = hasPerk(s, 'microcode') ? 0.02 : 0;
  for (const id of s.ups) if (UP[id]?.kind === 'clickpct') pct += UP[id].pct;
  let v = upMult(s, 'click') * (hasPerk(s, 'microcode') ? 3 : 1) * (1 + jobBonus(s, 'click')) + totalRate(s, now) * pct;
  for (const b of s.buffs) if (b.type === 'click' && b.until > now) v *= b.mult;
  return v;
}

function earn(s, v) { s.bank += v; s.run += v; s.all += v; s.ever += v; }

export const jobGrowth = s => (passed(s, 'airgap') ? 3 : JOB_GROWTH);
export const jobSize = (s, j) => j.size * jobGrowth(s) ** s.jobs.level[j.id];
export const jobVisible = (s, j) => s.run >= j.unlock || s.jobs.level[j.id] > 0;
export const jobSlots = s => 1 + hasPerk(s, 'parallel') + hasThm(s, 'amdahl');

function completeJob(s, j, done) {
  const size = jobSize(s, j);
  s.jobs.level[j.id]++;
  s.jobsDone++;
  if (j.reward === 'payout') earn(s, size * j.amount);
  if (j.reward === 'mask') s.bonusMasks += j.amount;
  done.push(j);
}

// Advances the game by dt seconds. Returns completed workloads.
export function tick(s, dt, now) {
  const done = [];
  // Long gaps (hidden tab, offline) are credited without temporary buffs.
  const total = totalRate(s, dt > 2 ? Infinity : now) * dt, share = jobShare(s);
  earn(s, total * (1 - share));
  if (share) {
    let pool = total * share / s.jobs.active.length;
    for (const id of s.jobs.active) {
      const j = JOB[id];
      let left = pool;
      while (left > 0 && done.length < 100) {
        const need = jobSize(s, j) - s.jobs.progress[id];
        if (left < need) { s.jobs.progress[id] += left; break; }
        left -= need; s.jobs.progress[id] = 0;
        completeJob(s, j, done);
      }
      s.all += pool; s.ever += pool; // diverted compute still counts as computed
    }
  }
  if (inTest(s, 'leaky')) s.bank *= Math.exp(-0.02 * dt);
  s.nextAnomaly -= dt;
  if (s.buffs.length) s.buffs = s.buffs.filter(b => b.until > now);
  return done;
}

export function toggleJob(s, id) {
  const a = s.jobs.active, i = a.indexOf(id);
  if (i >= 0) a.splice(i, 1);
  else if (JOB[id] && jobVisible(s, JOB[id]) && !inTest(s, 'airgap')) { a.push(id); while (a.length > jobSlots(s)) a.shift(); }
}

export const clockMax = s => (inTest(s, 'wall') ? 1 : hasThm(s, 'dennard') ? 3 : CLOCK_MAX);
export function setClock(s, c) { s.clock = Math.min(clockMax(s), Math.max(CLOCK_MIN, Math.round(c * 20) / 20)); }

export function click(s, now) {
  const v = clickPower(s, now);
  earn(s, v);
  s.clicks++;
  return v;
}

// Why a purchase is blocked by the active stress test, if it is.
export function blocked(s, kind, id) {
  if (kind === 'cool') return inTest(s, 'fanless');
  if (kind === 'up') return inTest(s, 'frozen');
  if (kind === 'gen') return inTest(s, 'mono') && !s.owned[id] && kinds(s) >= 4;
  return false;
}

export function buyGen(s, id, n) {
  const g = GEN[id];
  if (!g || n < 1 || blocked(s, 'gen', id)) return false;
  const c = costOf(g.base, s.owned[id], n, growthOf(s, 'gen'));
  if (c > s.bank) return false;
  s.bank -= c;
  s.owned[id] += n;
  return true;
}

export function buyCooler(s, id, n) {
  const k = COOL[id];
  if (!k || n < 1 || blocked(s, 'cool', id)) return false;
  const c = costOf(k.base, s.cooled[id], n);
  if (c > s.bank) return false;
  s.bank -= c;
  s.cooled[id] += n;
  return true;
}

export const coolerVisible = (s, k, i) => s.cooled[k.id] > 0 || i === 0 || s.run >= k.base * 0.3;

export function upVisible(s, u) {
  if (has(s, u.id)) return false;
  return u.kind === 'gen' ? s.owned[u.target] >= u.need : s.run >= u.cost * 0.25;
}

export const upCost = (s, u) => u.cost * (passed(s, 'frozen') ? 0.5 : 1);

export function buyUp(s, id) {
  const u = UP[id];
  if (!u || has(s, id) || s.bank < upCost(s, u) || blocked(s, 'up', id)) return false;
  s.bank -= upCost(s, u);
  s.ups.push(id);
  return true;
}

export function buyPerk(s, id) {
  const p = PERK[id];
  if (!p || hasPerk(s, id) || freeMasks(s) < p.cost) return false;
  s.spent += p.cost;
  s.perks.push(id);
  return true;
}

const maskSteps = all => Math.floor((all / MASK_BASE) ** (1 / MASK_POW) + 1e-9);
export const masksFor = (s, all = s.all) => maskSteps(all) * (hasThm(s, 'bremermann') ? 2 : 1);
export const pendingMasks = s => Math.max(0, masksFor(s) - s.masks);
export const nextMaskAt = s => MASK_BASE * (maskSteps(s.all) + 1) ** MASK_POW;

// What survives every reset: lifetime stats, achievements and everything from the paradigm layer.
const lasting = s => ({
  clicks: s.clicks, rays: s.rays, jobsDone: s.jobsDone, ach: s.ach, auto: s.auto, ever: s.ever,
  axioms: s.axioms, axSpent: s.axSpent, theorems: s.theorems, paradigms: s.paradigms, tests: s.tests, test: s.test,
});
function replace(s, next) {
  for (const k of Object.keys(s)) delete s[k];
  Object.assign(s, next);
}

// Starts a new run. With photomasks waiting it is a node shrink; otherwise it restarts at the same node.
function newRun(s) {
  const p = pendingMasks(s);
  const next = newState({
    ...lasting(s), all: s.all, masks: s.masks + p, bonusMasks: s.bonusMasks, spent: s.spent, perks: s.perks, node: s.node + (p > 0),
  });
  if (hasPerk(s, 'keepres')) next.ups = s.ups;
  if (hasPerk(s, 'keepjobs')) next.jobs.level = s.jobs.level;
  if (hasPerk(s, 'seed')) { next.owned.relay = 10; next.owned.cmos = 10; }
  replace(s, next);
  return p;
}

export function shrink(s) {
  return pendingMasks(s) < 1 ? 0 : newRun(s);
}

// Paradigm shift: the second prestige layer. Resets photomasks, perks and nodes for axioms.
export const axiomsFor = all => Math.floor((all / AXIOM_BASE) ** (1 / AXIOM_POW) + 1e-9);
export const pendingAxioms = s => axiomsFor(s.all);
export const nextAxiomAt = s => AXIOM_BASE * (axiomsFor(s.all) + 1) ** AXIOM_POW;

export function paradigm(s) {
  const p = pendingAxioms(s);
  if (p < 1) return 0;
  const next = newState({ ...lasting(s), axioms: s.axioms + p, paradigms: s.paradigms + 1, test: null });
  if (hasThm(s, 'bootstrap')) next.perks = ['autofab', 'autores'];
  replace(s, next);
  return p;
}

export function buyTheorem(s, id) {
  const t = THM[id];
  if (!t || hasThm(s, id) || freeAxioms(s) < t.cost) return false;
  s.axSpent += t.cost;
  s.theorems.push(id);
  return true;
}

// Stress tests
export const testsOpen = s => s.node >= TEST_NODE || s.paradigms > 0 || s.tests.length > 0;
export const theoryOpen = s => testsOpen(s) || s.axioms > 0 || s.ever >= AXIOM_BASE / 100;

export function startTest(s, id) {
  if (!TEST[id] || passed(s, id) || s.test || !testsOpen(s)) return false;
  newRun(s);
  s.test = id;
  if (id === 'airgap') { s.jobs.active = []; s.nextAnomaly = anomalyInterval(s); }
  setClock(s, s.clock);
  return true;
}

function endTest(s) {
  if (s.test === 'airgap') { s.test = null; s.nextAnomaly = anomalyInterval(s); }
  s.test = null;
}
export function abandonTest(s) { endTest(s); }

// Returns the stress test passed just now, if any.
export function checkTest(s) {
  const t = TEST[s.test];
  if (!t || s.run < t.goal) return null;
  s.tests.push(t.id);
  endTest(s);
  return t;
}

export const anomalyInterval = s => (inTest(s, 'airgap') ? 1e9
  : (60 + Math.random() * 120) / (upMult(s, 'freq') * (hasPerk(s, 'detector') ? 1.5 : 1) * (passed(s, 'leaky') ? 2 : 1)));

export function collectAnomaly(s, now, r = Math.random()) {
  const dur = upMult(s, 'dur');
  s.rays++;
  if (r < 0.45) {
    s.buffs.push({ type: 'prod', mult: 7, until: now + 30000 * dur, name: 'Clock surge' });
    return { title: 'Clock surge', text: `All output ×7 for ${30 * dur}s` };
  }
  if (r < 0.88) {
    const v = Math.min(s.bank * 0.15, totalRate(s, now) * 900) + 20;
    earn(s, v);
    return { title: 'Bit-flip windfall', text: `+${fmt(v, 'FLOP')}` };
  }
  s.buffs.push({ type: 'click', mult: 777, until: now + 10000 * dur, name: 'Overclock' });
  return { title: 'Overclock', text: `Manual execution ×777 for ${10 * dur}s` };
}

// Returns achievements unlocked by the current state.
export function checkAchievements(s) {
  const d = thermal(s), got = [];
  for (const a of ACHIEVEMENTS) if (!s.ach.includes(a.id) && a.test(s, d)) { s.ach.push(a.id); got.push(a); }
  return got;
}

// Automation perks. Returns what was bought, for feedback.
export function autoStep(s) {
  const bought = [];
  if (inTest(s, 'airgap')) return bought;
  if (hasThm(s, 'halting') && s.auto.shrink && !s.test && pendingMasks(s) >= Math.max(1, totalMasks(s))) {
    newRun(s);
    return [['shrink']];
  }
  if (hasPerk(s, 'autores') && s.auto.res && !blocked(s, 'up')) {
    const u = UPGRADES.filter(x => upVisible(s, x) && upCost(s, x) <= s.bank).sort((a, b) => a.cost - b.cost)[0];
    if (u && buyUp(s, u.id)) bought.push(['up', u.id]);
  }
  if (hasPerk(s, 'autofab') && s.auto.fab) {
    // Greedy: hardware is scored by FLOP/s per FLOP, counting the cooling it will need at the cheapest price per watt.
    const cm = coolMult(s), rg = growthOf(s, 'gen');
    const bestCooler = () => COOLERS.filter((k, j) => coolerVisible(s, k, j) && !blocked(s, 'cool', k.id))
      .map(k => ({ k, c: costOf(k.base, s.cooled[k.id]) })).sort((x, y) => x.c / x.k.cool - y.c / y.k.cool)[0];
    const buyCool = () => {
      const k = bestCooler();
      if (!k || k.c > s.bank) return false;
      buyCooler(s, k.k.id, 1); bought.push(['cool', k.k.id]);
      return true;
    };
    for (let i = 0; i < 20; i++) {
      const t = thermal(s), k = bestCooler();
      if (t.load > 1 && k) { if (!buyCool()) break; continue; }
      const wPrice = k ? k.c / (k.k.cool * cm) : 0, room = t.cooling - t.heat, hm = heatMult(s) * s.clock ** 2;
      let best = null;
      for (const g of GENERATORS) {
        if (!(s.owned[g.id] > 0 || s.run >= g.base * 0.4) || blocked(s, 'gen', g.id)) continue;
        const c = costOf(g.base, s.owned[g.id], 1, rg), need = k ? Math.max(0, g.heat * hm - room) : 0;
        const score = g.rate * genMult(s, g) / (c + need * wPrice);
        if (!best || score > best.score) best = { g, c, need, score };
      }
      if (!best) break;
      if (best.need > 0) { if (!buyCool()) break; continue; }
      if (best.c > s.bank) break;
      buyGen(s, best.g.id, 1); bought.push(['gen', best.g.id]);
    }
  }
  return bought;
}

export function offline(s, now) {
  const dt = Math.min(Math.max(0, (now - s.saved) / 1000), 86400);
  const before = s.bank;
  const done = tick(s, dt, Infinity);
  return { dt, v: s.bank - before, done };
}

export function serialize(s) {
  s.saved = Date.now();
  return JSON.stringify(s);
}

export function deserialize(str) {
  const d = JSON.parse(str);
  if (!d || typeof d.bank !== 'number' || typeof d.owned !== 'object') throw new Error('Not a save');
  const s = newState(), fresh = newState();
  Object.assign(s, d);
  s.owned = { ...fresh.owned, ...d.owned };
  s.cooled = { ...fresh.cooled, ...d.cooled };
  const j = d.jobs || {};
  s.jobs = {
    active: (j.active || []).filter(id => JOB[id]), alloc: typeof j.alloc === 'number' ? j.alloc : 0.25,
    progress: { ...fresh.jobs.progress, ...j.progress }, level: { ...fresh.jobs.level, ...j.level },
  };
  s.ups = (d.ups || []).filter(id => UP[id]);
  s.perks = (d.perks || []).filter(id => PERK[id]);
  s.ach = (d.ach || []).filter(id => ACHIEVEMENTS.some(a => a.id === id));
  s.auto = { ...fresh.auto, ...d.auto };
  s.theorems = (d.theorems || []).filter(id => THM[id]);
  s.tests = (d.tests || []).filter(id => TEST[id]);
  if (!TEST[s.test] || s.tests.includes(s.test)) s.test = null;
  if (typeof d.ever !== 'number') s.ever = s.all;
  setClock(s, typeof s.clock === 'number' ? s.clock : 1);
  s.buffs = Array.isArray(d.buffs) ? d.buffs : [];
  if (!d.cooled) grantCooling(s);
  return s;
}

// Saves from before thermals existed get free cooling to match their heat, so nothing throttles on load.
function grantCooling(s) {
  for (let i = 0; i < 5000 && cooling(s) < heat(s) * 1.1; i++) {
    const k = COOLERS.filter((x, j) => coolerVisible(s, x, j)).sort((a, b) => b.cool / costOf(b.base, s.cooled[b.id]) - a.cool / costOf(a.base, s.cooled[a.id]))[0];
    s.cooled[k.id]++;
  }
  s.migrated = true;
}
