import {
  GENERATORS, UPGRADES, COOLERS, JOBS, PERKS, ACHIEVEMENTS, THEOREMS, TESTS, GROWTH, MASK_BASE, MASK_BONUS, ACH_BONUS,
  BASE_COOLING, CLOCK_MIN, CLOCK_MAX, JOB_GROWTH, AXIOM_BASE, AXIOM_BONUS, TEST_NODE, MASK_POW, AXIOM_POW,
  RANK_BONUS, MOMENTUM_BONUS, OVERDRIVE, COMBO_GAP, COMBO_STEP, COMBO_CAP, CRIT_MULT, xpNeed, lower,
  EXPLOITS, KEY_BASE, KEY_POW, KEY_CAP, LAWS, CONST_BASE, CONST_POW, CONST_CAP, CONST_BONUS, lawCost, RELICS, RARITY, PITY, RELIC_MAX, relicXP,
  FOCUS_SECS, FOCUS_DECAY, FLARE_SECS, FLARE_GAP, BRANCHES, PARADOXES, FORK_BASE, FORK_POW, FORK_CAP, FORK_BONUS,
  APO_BASE, APO_POW, APO_CAP, SPARK_BONUS, ECHOES, echoCost, SUP_SECS, SUP_GAP, OUTCOMES,
} from './data.js';
import { fmt } from './format.js';

const UP = Object.fromEntries(UPGRADES.map(u => [u.id, u]));
const GEN = Object.fromEntries(GENERATORS.map(g => [g.id, g]));
const COOL = Object.fromEntries(COOLERS.map(c => [c.id, c]));
const JOB = Object.fromEntries(JOBS.map(j => [j.id, j]));
const PERK = Object.fromEntries(PERKS.map(p => [p.id, p]));
const THM = Object.fromEntries(THEOREMS.map(t => [t.id, t]));
const TEST = Object.fromEntries(TESTS.map(t => [t.id, t]));
const EX = Object.fromEntries(EXPLOITS.map(x => [x.id, x]));
const LAW = Object.fromEntries(LAWS.map(x => [x.id, x]));
const REL = Object.fromEntries(RELICS.map(x => [x.id, x]));
const BR = Object.fromEntries(BRANCHES.map(x => [x.id, x]));
const PARA = Object.fromEntries(PARADOXES.map(x => [x.id, x]));
const ECHO = Object.fromEntries(ECHOES.map(x => [x.id, x]));
const OUT = Object.fromEntries(OUTCOMES.map(x => [x.id, x]));
const between = ([a, b]) => a + Math.random() * (b - a);
const flareGap = s => between(FLARE_GAP) / (s && hasBr(s, 'everett') ? 2 : 1);
const supGap = () => between(SUP_GAP);
export const SAVE_KEY = 'substrate.save.v1';
const zeros = list => Object.fromEntries(list.map(x => [x.id, 0]));

export function newState(carry = {}) {
  return {
    bank: 0, run: 0, all: 0, clicks: 0,
    owned: zeros(GENERATORS), cooled: zeros(COOLERS), clock: 1,
    ups: [], masks: 0, bonusMasks: 0, spent: 0, perks: [], node: 0, buffs: [],
    jobs: { active: [], alloc: 0.25, progress: zeros(JOBS), level: zeros(JOBS) },
    ach: [], rays: 0, jobsDone: 0, auto: { fab: true, res: true, shrink: false, paradigm: false, esc: false, rc: false },
    ever: 0, axioms: 0, axSpent: 0, theorems: [], paradigms: 0, tests: [], test: null,
    seed: Math.floor(Math.random() * 2 ** 31),
    runStart: Date.now(), saved: Date.now(), nextAnomaly: 75,
    // Engagement: momentum and combos are live-only; directives, streaks and rank carry across resets.
    mo: 0, moT: 0, combo: 0, lastClick: 0, peak: 0, dir: null,
    bestCombo: 0, crits: 0, overdrives: 0, dirs: 0, streak: 0, bestStreak: 0, xp: 0, rank: 0, disc: 0, best: 0, novas: 0,
    // Escape (third layer) and recompile (fourth layer). esc and cyc count compute since the last of each.
    esc: 0, cyc: 0, keys: 0, keySpent: 0, exploits: [], escapes: 0, constants: 0, conSpent: 0, laws: zeros(LAWS), recompiles: 0,
    // Relics, focus and solar flares last through everything.
    relics: {}, pity: 0, drops: [], focus: 0, flare: 0, nextFlare: flareGap(), flares: 0, frags: 0,
    // Fork (fifth layer), paradoxes and apotheosis (sixth layer). fk and apo count compute since the last of each.
    fk: 0, apo: 0, timelines: 0, tlSpent: 0, branches: [], forks: 0, paras: [], para: null,
    sparks: 0, spSpent: 0, echoes: zeros(ECHOES), apos: 0,
    // Superpositions: a choice between two outcomes that appears every so often while you play.
    sup: null, nextSup: supGap(), sups: 0,
    ...carry,
  };
}

export const has = (s, id) => s.ups.includes(id);
export const hasPerk = (s, id) => s.perks.includes(id);
export const hasThm = (s, id) => s.theorems.includes(id) && !inPara(s, 'liar');
export const passed = (s, id) => s.tests.includes(id);
export const hasEx = (s, id) => s.exploits.includes(id);
export const lawLv = (s, id) => s.laws[id] || 0;
export const hasBr = (s, id) => s.branches.includes(id);
export const inPara = (s, id) => s.para === id;
export const solved = (s, id) => s.paras.includes(id);
export const echoLv = (s, id) => s.echoes[id] || 0;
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
export const growthOf = (s, kind) => (kind !== 'gen' ? GROWTH : inPara(s, 'zeno') ? 1.3
  : Math.max(1.05, GROWTH - (hasThm(s, 'moore') ? 0.02 : 0) - (hasEx(s, 'buffer') ? 0.02 : 0) - 0.005 * lawLv(s, 'planck') - (solved(s, 'zeno') ? 0.01 : 0)));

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
  if (hasEx(s, 'rowhammer')) m *= 1 + Math.floor((s.owned[g.id] || 0) / 25);
  return m * (1 + syn);
}

// Relics: each kind's levels add up.
export function relicSum(s, kind) {
  let v = 0;
  for (const id in s.relics) if (REL[id]?.kind === kind) v += REL[id].per * s.relics[id];
  return v;
}
export const focusCap = s => (hasEx(s, 'hypercall') ? 2 : 1) + solved(s, 'fermi') + echoLv(s, 'vigil');
export const focusMult = s => 1 + focusCap(s) * s.focus;
export const rootMult = s => 1 + s.keys * (hasEx(s, 'ring') ? 2 : 1);
export const constMult = s => (1 + CONST_BONUS * s.constants) * 2 ** lawLv(s, 'alpha');
export const forkMult = s => 1 + (hasBr(s, 'manyworlds') ? 2 : 1) * FORK_BONUS * s.timelines;
export const sparkMult = s => (1 + SPARK_BONUS * s.sparks) * 10 ** echoLv(s, 'recursion');
export const axBonus = s => (inPara(s, 'liar') ? 0 : hasThm(s, 'choice') ? 1 : AXIOM_BONUS);

export const totalMasks = s => s.masks + s.bonusMasks;
export const freeMasks = s => totalMasks(s) - s.spent;
export const freeAxioms = s => s.axioms - s.axSpent;
export const maskBonus = s => (inPara(s, 'banach') ? 0 : MASK_BONUS + (hasThm(s, 'church') ? 0.05 : 0));
export const achBonus = s => ACH_BONUS * (hasThm(s, 'godel') ? 2 : 1);
export const kinds = s => GENERATORS.reduce((n, g) => n + (s.owned[g.id] > 0), 0);
const jobBonus = (s, reward) => JOBS.filter(j => j.reward === reward).reduce((a, j) => a + j.amount * s.jobs.level[j.id], 0);

// Everything that scales all output, before heat: research, photomasks, achievements, workloads, buffs.
export function globalMult(s, now) {
  let m = (1 + RANK_BONUS * s.rank) * (now === Infinity ? 1 : 1 + MOMENTUM_BONUS * s.mo) * upMult(s, 'global') * (1 + maskBonus(s) * freeMasks(s)) * (1 + achBonus(s) * s.ach.length) * (1 + jobBonus(s, 'mult'))
    * (1 + axBonus(s) * s.axioms) * (passed(s, 'mono') ? 1 + 0.04 * kinds(s) : 1)
    * rootMult(s) * constMult(s) * (1 + relicSum(s, 'prod')) * (hasThm(s, 'chaitin') ? 10 : 1) * (now === Infinity ? 1 : focusMult(s))
    * forkMult(s) * sparkMult(s) * (solved(s, 'sorites') ? 1000 : 1);
  for (const b of s.buffs) if (b.type === 'prod' && b.until > now) m *= b.mult;
  // Past the ceiling the product overflows to Infinity, and an empty fab times Infinity is NaN.
  return Math.min(m, CEIL);
}

// Thermals: heat grows with the square of the clock. Over capacity, output is throttled.
export const heatMult = s => upMult(s, 'heat') * (hasPerk(s, 'litho') ? 0.75 : 1) * (hasThm(s, 'landauer') ? 0.5 : 1)
  * (passed(s, 'wall') ? 0.6 : 1) * (inTest(s, 'wall') ? 10 : 1) * 0.6 ** lawLv(s, 'boltzmannk') * (solved(s, 'olbers') ? 0.1 : 1);
export function heat(s) {
  let h = 0;
  for (const g of GENERATORS) h += s.owned[g.id] * g.heat;
  return h * heatMult(s) * s.clock ** 2;
}
export const coolMult = s => upMult(s, 'cool') * (1 + jobBonus(s, 'cool')) * (passed(s, 'fanless') ? 3 : 1) * (1 + relicSum(s, 'cool')) * (inPara(s, 'olbers') ? 0.01 : 1);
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
export const genRate = (s, g, now) => Math.min(CEIL, g.rate * s.owned[g.id] * genMult(s, g) * globalMult(s, now) * thermal(s).factor);
// Total compute, before any is diverted to workloads.
// The sorites paradox raises output to the power 0.9.
const sorites = (s, v) => (inPara(s, 'sorites') && v > 1 ? v ** 0.9 : v);
export const totalRate = (s, now) => Math.min(CEIL, sorites(s, baseRate(s) * globalMult(s, now) * thermal(s).factor));
export const jobShare = s => (s.jobs.active.length && !inTest(s, 'airgap') ? s.jobs.alloc : 0);

export function clickPower(s, now) {
  let pct = hasPerk(s, 'microcode') ? 0.02 : 0;
  for (const id of s.ups) if (UP[id]?.kind === 'clickpct') pct += UP[id].pct;
  let v = (upMult(s, 'click') * (hasPerk(s, 'microcode') ? 3 : 1) * (1 + jobBonus(s, 'click')) + totalRate(s, now) * pct)
    * 4 ** lawLv(s, 'lightspeed') * (1 + relicSum(s, 'click'));
  for (const b of s.buffs) if (b.type === 'click' && b.until > now) v *= b.mult;
  return Math.min(v, CEIL);
}

// Doubles top out near 1.8e308. Everything stays well below, so a runaway can never turn a save into Infinity or NaN.
export const CEIL = 1e300;
const add = (a, v) => Math.min(CEIL, a + v);
function earn(s, v) { s.bank = add(s.bank, v); s.run = add(s.run, v); credit(s, v); }
// Compute diverted to workloads still counts toward every prestige layer.
function credit(s, v) {
  s.all = add(s.all, v); s.ever = add(s.ever, v); s.esc = add(s.esc, v); s.cyc = add(s.cyc, v); s.fk = add(s.fk, v); s.apo = add(s.apo, v);
}
export const genVisible = (s, g, i) => i === 0 || s.owned[g.id] > 0 || s.run >= g.base * 0.4;
// Output with no temporary buffs and no momentum: what the fab sustains on its own.
export const steadyRate = s => totalRate(s, Infinity);

export const jobGrowth = s => (passed(s, 'airgap') ? 3 : JOB_GROWTH);
export const jobSize = (s, j) => j.size * jobGrowth(s) ** s.jobs.level[j.id];
export const jobVisible = (s, j) => s.run >= j.unlock || s.jobs.level[j.id] > 0;
export const jobSlots = s => 1 + hasPerk(s, 'parallel') + hasThm(s, 'amdahl');
export const jobSpeed = s => (hasThm(s, 'beaver') ? 3 : 1) * (1 + relicSum(s, 'job')) * (hasEx(s, 'spectre') ? 5 : 1) * 2 ** lawLv(s, 'higgs')
  * (solved(s, 'newcomb') ? 10 : 1);

function completeJob(s, j, done) {
  const size = jobSize(s, j);
  s.jobs.level[j.id]++;
  s.jobsDone++;
  if (j.reward === 'payout') earn(s, size * j.amount);
  if (j.reward === 'mask') s.bonusMasks += j.amount;
  if (j.reward === 'axiom') s.axioms += j.amount;
  gainXP(s, 3);
  done.push(j);
}

// Advances the game by dt seconds. Returns completed workloads.
// attn: the page has the user's attention. Focus only builds while it does.
export function tick(s, dt, now, attn = true) {
  const done = [];
  // Long gaps (hidden tab, offline) are credited without temporary buffs.
  const total = totalRate(s, dt > 2 ? Infinity : now) * dt, share = jobShare(s);
  earn(s, total * (1 - share));
  if (share) {
    const pool0 = total * share / s.jobs.active.length;
    let pool = pool0 * jobSpeed(s);
    for (const id of s.jobs.active) {
      const j = JOB[id];
      let left = pool;
      while (left > 0 && done.length < 100) {
        const need = jobSize(s, j) - s.jobs.progress[id];
        if (left < need) { s.jobs.progress[id] += left; break; }
        left -= need; s.jobs.progress[id] = 0;
        completeJob(s, j, done);
      }
      credit(s, pool0);
    }
  }
  if (inTest(s, 'leaky')) s.bank *= Math.exp(-0.02 * dt);
  const live = now !== Infinity && dt <= 2;
  if (!live) { s.mo = 0; s.combo = 0; }
  if (!live || !attn) s.focus *= Math.exp(-dt / FOCUS_DECAY);
  if (inPara(s, 'fermi')) s.focus = 0;
  if (live) {
    if (now - s.moT > 2500) s.mo = Math.max(0, s.mo - 0.06 * dt);
    if (s.combo && now - s.lastClick > COMBO_GAP) s.combo = 0;
    // Focus builds while the game is open, twice as fast while you are actively playing.
    const busy = now - s.moT < 30000 ? 2 : 1;
    if (attn) s.focus = Math.min(1, s.focus + dt / FOCUS_SECS * busy * (hasEx(s, 'hypercall') ? 2 : 1) * (1 + relicSum(s, 'focus')));
    if (attn && !inTest(s, 'airgap') && !inPara(s, 'fermi')) {
      s.nextFlare -= dt;
      if (s.nextFlare <= 0) { s.nextFlare = flareGap(s); s.flare = now + FLARE_SECS * 1000; s.flares++; }
      if (s.sup && now > s.sup.until) s.sup = null;
      else if (!s.sup && (s.nextSup -= dt) <= 0) { s.nextSup = supGap(); s.sup = newSup(s, now); }
    }
    if (done.length && Math.random() < 0.04 * luckMult(s)) dropRelic(s);
  }
  // Cosmic rays arrive twice as fast while you are playing.
  s.nextAnomaly -= dt * (live && now - s.moT < 30000 ? 2 : 1);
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

// Rapid clicks build a combo; any click can land a critical execution. Every click feeds momentum.
export const comboMult = s => 1 + Math.min(s.combo, COMBO_CAP) * COMBO_STEP;
export const critChance = s => Math.min(0.12, 0.04 + 0.002 * s.rank) + Math.min(0.1, relicSum(s, 'crit'));
export function click(s, now, r = Math.random()) {
  s.combo = now - s.lastClick <= COMBO_GAP ? s.combo + 1 : 1;
  s.lastClick = now;
  s.bestCombo = Math.max(s.bestCombo, s.combo);
  if (s.dir?.kind === 'combo') s.dir.peak = Math.max(s.dir.peak || 0, s.combo);
  const crit = r < critChance(s), v = clickPower(s, now) * comboMult(s) * (crit ? CRIT_MULT : 1);
  earn(s, v);
  s.clicks++;
  if (crit) s.crits++;
  return { v, crit, combo: s.combo, od: pump(s, crit ? 0.04 : 0.012, now) };
}

// Momentum: activity fills it, idling drains it. Full momentum fires overdrive and resets the meter.
export const overdriveLeft = (s, now) => {
  const b = s.buffs.find(x => x.od && x.until > now);
  return b ? (b.until - now) / 1000 : 0;
};
export const odMult = s => (hasEx(s, 'debugger') ? 5 : OVERDRIVE.mult) * (1 + echoLv(s, 'perpetual'));
export const odSecs = s => (hasEx(s, 'debugger') ? 30 : OVERDRIVE.secs) + 5 * lawLv(s, 'lightspeed') + relicSum(s, 'od');
export function pump(s, amt, now) {
  s.moT = now;
  if (overdriveLeft(s, now) > 0) return false;
  s.mo = Math.min(1, s.mo + amt * (hasThm(s, 'noether') ? 1.5 : 1) * (1 + relicSum(s, 'mo')));
  if (s.mo < 1) return false;
  s.mo = 0;
  s.overdrives++;
  const until = now + odSecs(s) * 1000, mult = odMult(s);
  s.buffs.push({ type: 'prod', mult, until, name: 'Overdrive', od: true },
    { type: 'click', mult, until, name: 'Overdrive', od: true, hide: true });
  if (Math.random() < 0.15 * luckMult(s)) dropRelic(s);
  return true;
}

// Engineer rank. Returns how many ranks were gained.
export function gainXP(s, n) {
  s.xp += n;
  let up = 0;
  while (s.xp >= xpNeed(s.rank)) { s.xp -= xpNeed(s.rank); s.rank++; up++; }
  return up;
}

// Directives: a steady stream of short goals. Each pays FLOP and XP, more with every one in a row.
export const DIRS = {
  own: { w: 4, secs: 30 }, cool: { w: 2, secs: 25 }, rate: { w: 2, secs: 60 }, research: { w: 2, secs: 25 },
  clicks: { w: 2, secs: 20 }, combo: { w: 1, secs: 25 }, ray: { w: 1, secs: 45 }, job: { w: 1, secs: 45 }, bank: { w: 1, secs: 40 },
};
const plural = n => (/(s|x|sh|ch)$/.test(n) ? `${n}es` : /[^aeiou]y$/.test(n) ? `${n.slice(0, -1)}ies` : `${n}s`);
const count = (n, name) => `${n.toLocaleString()} ${n === 1 ? name : plural(name)}`;
export const streakMult = s => 1 + 0.05 * Math.min(s.streak, 20);
export const dirXP = s => 10 + 2 * Math.min(s.streak, 10);
export const dirReward = (s, d) => Math.max(steadyRate(s) * DIRS[d.kind].secs, clickPower(s, Infinity) * 30) * streakMult(s) * (1 + relicSum(s, 'dir')) * (hasEx(s, 'spectre') ? 3 : 1);

function bestCooler(s) {
  return COOLERS.filter((k, j) => coolerVisible(s, k, j) && !blocked(s, 'cool', k.id))
    .map(k => ({ k, c: costOf(k.base, s.cooled[k.id]) })).sort((x, y) => x.c / x.k.cool - y.c / y.k.cool)[0];
}

function jobEta(s) {
  const n = s.jobs.active.length, per = n && !inTest(s, 'airgap') ? steadyRate(s) * s.jobs.alloc / n : 0;
  return per > 0 ? Math.min(...s.jobs.active.map(id => (jobSize(s, JOB[id]) - s.jobs.progress[id]) / per)) : Infinity;
}

function dirOptions(s, rng) {
  const o = [], rate = steadyRate(s), budget = s.bank + rate * 90 + clickPower(s, Infinity) * 60;
  const gens = GENERATORS.filter((g, i) => genVisible(s, g, i) && !blocked(s, 'gen', g.id)), g = gens[gens.length - 1];
  if (g) {
    const k = Math.min(40, Math.max(1, maxAffordable(g.base, s.owned[g.id], budget, growthOf(s, 'gen')))), goal = s.owned[g.id] + k;
    o.push({ kind: 'own', id: g.id, from: s.owned[g.id], goal, text: `Own ${count(goal, lower(g.name))}` });
  }
  const c = bestCooler(s);
  if (c && heat(s) > 0 && thermal(s).load > 0.5) {
    const k = Math.min(25, Math.max(1, maxAffordable(c.k.base, s.cooled[c.k.id], s.bank + rate * 60))), goal = s.cooled[c.k.id] + k;
    o.push({ kind: 'cool', id: c.k.id, from: s.cooled[c.k.id], goal, text: `Own ${count(goal, lower(c.k.name))}` });
  }
  if (rate > 0) o.push({ kind: 'rate', goal: rate * 2, text: `Hit ${fmt(rate * 2, 'FLOP/s')}` });
  const u = !blocked(s, 'up') && UPGRADES.filter(x => upVisible(s, x) && upCost(s, x) <= budget).sort((a, b) => a.cost - b.cost)[0];
  if (u) o.push({ kind: 'research', id: u.id, text: `Research ${lower(u.name)}` });
  const n = 40 + 10 * Math.floor(rng() * 5);
  o.push({ kind: 'clicks', from: s.clicks, goal: n, text: `Execute ${n} instructions by hand` });
  if (s.clicks >= 20) {
    const goal = Math.min(COMBO_CAP, Math.max(10, Math.round(s.bestCombo * 0.8 / 5) * 5));
    o.push({ kind: 'combo', goal, peak: 0, text: `Chain a ×${goal} execution combo` });
  }
  if (!inTest(s, 'airgap') && s.all > 500) o.push({ kind: 'ray', from: s.rays, text: 'Catch a cosmic ray' });
  if (jobEta(s) < 150) o.push({ kind: 'job', from: s.jobsDone, text: 'Finish a workload' });
  if (rate > 0 && !inTest(s, 'leaky') && !(hasPerk(s, 'autofab') && s.auto.fab)) {
    const goal = s.bank + rate * 75;
    o.push({ kind: 'bank', from: s.bank, goal, text: `Bank ${fmt(goal, 'FLOP')}` });
  }
  return o;
}

export function newDirective(s, rng = Math.random, avoid = null) {
  let o = dirOptions(s, rng);
  if (o.length > 1) o = o.filter(d => d.kind !== avoid);
  let r = rng() * o.reduce((a, d) => a + DIRS[d.kind].w, 0);
  const d = o.find(x => (r -= DIRS[x.kind].w) < 0) || o[0];
  if (d.kind === 'ray') s.nextAnomaly = Math.min(s.nextAnomaly, 10 + rng() * 20);
  return d;
}

export function dirProgress(s, d, now) {
  const span = (cur, from, goal) => (cur - from) / (goal - from);
  const p = {
    own: () => span(s.owned[d.id], d.from, d.goal),
    cool: () => span(s.cooled[d.id], d.from, d.goal),
    rate: () => totalRate(s, now) / d.goal,
    research: () => (has(s, d.id) ? 1 : Math.min(0.99, s.bank / upCost(s, UP[d.id]))),
    clicks: () => (s.clicks - d.from) / d.goal,
    combo: () => (d.peak || 0) / d.goal,
    ray: () => s.rays - d.from,
    job: () => s.jobsDone - d.from,
    bank: () => span(s.bank, d.from, d.goal),
  }[d.kind]();
  return Math.min(1, Math.max(0, p || 0));
}

// Short progress text for the directive card.
export function dirCount(s, d, now) {
  if (d.kind === 'own') return `${s.owned[d.id]}/${d.goal}`;
  if (d.kind === 'cool') return `${s.cooled[d.id]}/${d.goal}`;
  if (d.kind === 'clicks') return `${s.clicks - d.from}/${d.goal}`;
  if (d.kind === 'combo') return `×${d.peak || 0}/×${d.goal}`;
  if (d.kind === 'ray' || d.kind === 'job') return '';
  if (d.kind === 'research') return s.bank >= upCost(s, UP[d.id]) ? 'Ready' : `${Math.floor(dirProgress(s, d, now) * 100)}%`;
  return `${Math.floor(dirProgress(s, d, now) * 100)}%`;
}

// A directive the run can no longer finish is swapped out without breaking the streak.
function dirValid(s, d) {
  if (!DIRS[d.kind]) return false;
  if (d.kind === 'own') return !!GEN[d.id] && !blocked(s, 'gen', d.id);
  if (d.kind === 'cool') return !!COOL[d.id] && !blocked(s, 'cool', d.id);
  if (d.kind === 'research') return !!UP[d.id] && (has(s, d.id) || !blocked(s, 'up'));
  if (d.kind === 'ray') return !inTest(s, 'airgap');
  if (d.kind === 'job') return s.jobs.active.length > 0 && !inTest(s, 'airgap');
  if (d.kind === 'bank') return !inTest(s, 'leaky');
  return true;
}

// Returns the directive completed just now, with what it paid, if any.
export function checkDirective(s, now, rng = Math.random) {
  if (!s.dir || !dirValid(s, s.dir)) { s.dir = newDirective(s, rng, s.dir?.kind); return null; }
  if (dirProgress(s, s.dir, now) < 1) return null;
  const d = s.dir, reward = dirReward(s, d), xp = dirXP(s);
  earn(s, reward);
  s.dirs++; s.streak++;
  s.bestStreak = Math.max(s.bestStreak, s.streak);
  const ranks = gainXP(s, xp), bonus = s.streak % 5 === 0, od = pump(s, bonus ? 1 : 0.25, now);
  if (s.streak % 10 === 0 || rng() < 0.08 * luckMult(s)) dropRelic(s, s.streak % 25 === 0 ? 2 : s.streak % 10 === 0 ? 1 : 0);
  s.dir = newDirective(s, rng, d.kind);
  return { d, reward, xp, ranks, od, bonus, streak: s.streak };
}

// Skipping costs the streak.
export function skipDirective(s, rng = Math.random) {
  s.streak = 0;
  s.dir = newDirective(s, rng, s.dir?.kind);
}

// A tier revealed for the first time ever. Returns it, if any.
export function checkDiscovery(s) {
  let i = s.disc;
  while (i + 1 < GENERATORS.length && genVisible(s, GENERATORS[i + 1], i + 1)) i++;
  if (i <= s.disc) return null;
  gainXP(s, 15 * (i - s.disc));
  s.disc = i;
  return GENERATORS[i];
}

// Crossing a new power of 1000 FLOP/s this run. Returns { v, record }, if any.
export function checkMilestone(s) {
  const r = steadyRate(s);
  if (r < 1000) return null;
  const m = Math.floor(Math.log10(r) / 3 + 1e-9);
  if (m <= s.peak) return null;
  s.peak = m;
  const record = m > s.best;
  if (record) { s.best = m; gainXP(s, 10); }
  return { v: 1000 ** m, record };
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

export const upCost = (s, u) => u.cost * (passed(s, 'frozen') ? 0.5 : 1) * (hasThm(s, 'kolmogorov') ? 0.1 : 1);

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

// Prestige currencies grow with a root of compute, times any multipliers. nextAt finds the compute for one more.
// Past its softcap a currency grows with the square root of its raw amount, so each layer eventually saturates.
const steps = (v, base, pow) => Math.floor((v / base) ** (1 / pow) + 1e-9);
const soft = (x, cap) => (!cap || x <= cap ? x : cap * Math.sqrt(x / cap));
const unsoft = (y, cap) => (!cap || y <= cap ? y : cap * (y / cap) ** 2);
// The top two layers soften harder, to a logarithm: their currencies multiply everything below them.
const softLog = (x, cap) => (!cap || x <= cap ? x : cap * (1 + Math.log(x / cap)));
const unsoftLog = (y, cap) => (!cap || y <= cap ? y : cap * Math.exp(y / cap - 1));
const gain = (v, base, pow, mult, cap = 0, sf = soft) => Math.floor(sf(steps(v, base, pow), cap) * mult + 1e-9);
function nextAt(v, base, pow, mult, cap = 0, sf = soft, usf = unsoft) {
  const want = gain(v, base, pow, mult, cap, sf) + 1;
  const r = Math.max(steps(v, base, pow) + 1, Math.ceil(usf(want / mult, cap) - 1e-9));
  return base * r ** pow;
}
const maskPow = () => MASK_POW;
const maskGain = s => (inPara(s, 'banach') ? 0 : 1) * (hasThm(s, 'bremermann') ? 2 : 1) * (hasEx(s, 'heap') ? 3 : 1) * 2 ** lawLv(s, 'lambda')
  * (1 + relicSum(s, 'mask')) * (solved(s, 'banach') ? 10 : 1);
export const masksFor = (s, all = s.all) => Math.floor(steps(all, MASK_BASE, maskPow(s)) * maskGain(s) + 1e-9);
export const pendingMasks = s => Math.max(0, masksFor(s) - s.masks);
export const nextMaskAt = s => nextAt(s.all, MASK_BASE, maskPow(s), maskGain(s));

// What survives every reset: lifetime stats, achievements and everything from the paradigm layer.
const lasting = s => ({
  clicks: s.clicks, rays: s.rays, jobsDone: s.jobsDone, ach: s.ach, auto: s.auto, ever: s.ever,
  axioms: s.axioms, axSpent: s.axSpent, theorems: s.theorems, paradigms: s.paradigms, tests: s.tests, test: s.test,
  bestCombo: s.bestCombo, crits: s.crits, overdrives: s.overdrives, dirs: s.dirs, streak: s.streak, bestStreak: s.bestStreak,
  xp: s.xp, rank: s.rank, disc: s.disc, best: s.best, novas: s.novas,
  esc: s.esc, cyc: s.cyc, keys: s.keys, keySpent: s.keySpent, exploits: s.exploits, escapes: s.escapes,
  constants: s.constants, conSpent: s.conSpent, laws: s.laws, recompiles: s.recompiles,
  relics: s.relics, pity: s.pity, drops: s.drops, focus: s.focus, nextFlare: s.nextFlare, flare: s.flare, flares: s.flares, frags: s.frags,
  fk: s.fk, apo: s.apo, timelines: s.timelines, tlSpent: s.tlSpent, branches: s.branches, forks: s.forks, paras: s.paras, para: s.para,
  sparks: s.sparks, spSpent: s.spSpent, echoes: s.echoes, apos: s.apos, sup: s.sup, nextSup: s.nextSup, sups: s.sups,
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
  if (hasPerk(s, 'keepjobs') || hasBr(s, 'deja')) next.jobs.level = s.jobs.level;
  if (hasPerk(s, 'seed')) { next.owned.relay = 10; next.owned.cmos = 10; }
  replace(s, next);
  if (p > 0) { gainXP(s, 25); if (Math.random() < 0.15 * luckMult(s)) dropRelic(s); }
  return p;
}

export function shrink(s) {
  return pendingMasks(s) < 1 ? 0 : newRun(s);
}

// Paradigm shift: the second prestige layer. Resets photomasks, perks and nodes for axioms.
const axPow = () => AXIOM_POW;
const axGain = s => (s ? (hasEx(s, 'rootkit') ? 2 : 1) * 2 ** lawLv(s, 'lambda') * (1 + relicSum(s, 'ax')) * (solved(s, 'liar') ? 3 : 1)
  * (hasThm(s, 'forcing') ? 2 : 1) : 1);
export const axiomsFor = (all, s) => Math.floor(steps(all, AXIOM_BASE, axPow(s)) * axGain(s) + 1e-9);
export const pendingAxioms = s => axiomsFor(s.all, s);
export const nextAxiomAt = s => nextAt(s.all, AXIOM_BASE, axPow(s), axGain(s));

// Perks a new paradigm starts with.
function startPerks(s, next) {
  const perks = new Set(hasEx(next, 'firmware') ? s.perks : []);
  if (hasThm(next, 'bootstrap')) { perks.add('autofab'); perks.add('autores'); }
  next.perks = [...perks];
}

export function paradigm(s) {
  const p = pendingAxioms(s);
  if (p < 1) return 0;
  const next = newState({ ...lasting(s), axioms: s.axioms + p, paradigms: s.paradigms + 1, test: null });
  startPerks(s, next);
  if (hasBr(s, 'deja')) next.jobs.level = s.jobs.level;
  replace(s, next);
  gainXP(s, 250);
  if (Math.random() < 0.5 * luckMult(s)) dropRelic(s, 1);
  return p;
}

// Escape the simulation: the third layer. Resets axioms, theorems and everything under them for root keys.
// Timelines also multiply the root keys and constants you gain, logarithmically: constants feed laws, masks and
// axioms, so anything stronger lets each fork pay for a bigger one and the layer runs away.
export const tlBoost = s => 1 + 0.5 * Math.log10(1 + s.timelines);
const capScale = s => (hasBr(s, 'branchcut') ? 4 : 1) * (1 + 0.5 * echoLv(s, 'skeleton'));
export const keyCap = s => KEY_CAP * capScale(s);
export const constCap = s => CONST_CAP * capScale(s);
const keyGain = s => (1 + 0.5 * lawLv(s, 'gravity')) * (1 + relicSum(s, 'key')) * (hasBr(s, 'quantum') ? 3 : 1) * (hasEx(s, 'meltdown') ? 2 : 1) * tlBoost(s);
export const keysFor = s => (s.para ? 0 : gain(s.esc, KEY_BASE, KEY_POW, keyGain(s), keyCap(s)));
export const nextKeyAt = s => nextAt(s.esc, KEY_BASE, KEY_POW, keyGain(s), keyCap(s));
export const freeKeys = s => s.keys - s.keySpent;
const SUDO = ['church', 'landauer', 'bootstrap'];

function freshUniverse(s, carry) {
  const next = newState({ ...lasting(s), axioms: 0, axSpent: 0, theorems: [], test: null, esc: 0, ...carry });
  // Platonism keeps theorems only if it survives this reset itself: an apotheosis wipes it along with every branch.
  if (hasBr(next, 'keepthm')) next.theorems = s.theorems;
  if (hasEx(next, 'sudo')) next.theorems = [...new Set([...next.theorems, ...SUDO])];
  startPerks(s, next);
  if (hasBr(next, 'deja')) next.jobs.level = s.jobs.level;
  replace(s, next);
}

// Automated escapes and recompiles (auto) drop their guaranteed relic only a quarter of the time. Shrinks and paradigm
// shifts only ever roll for one, automated or not, and relic levels are capped, so the late-game stream stays bounded.
const rolls = auto => !auto || Math.random() < 0.25;
export function escape(s, auto = false) {
  const p = keysFor(s);
  if (p < 1) return 0;
  freshUniverse(s, { keys: s.keys + p, escapes: s.escapes + 1 });
  gainXP(s, 600);
  if (rolls(auto)) dropRelic(s, 2);
  return p;
}

export function buyExploit(s, id) {
  const x = EX[id];
  if (!x || hasEx(s, id) || freeKeys(s) < x.cost) return false;
  s.keySpent += x.cost;
  s.exploits.push(id);
  if (id === 'sudo') for (const t of SUDO) if (!hasThm(s, t)) s.theorems.push(t);
  return true;
}

// Recompile reality: the fourth layer. Resets root keys and exploits too, for constants and the laws they buy.
const constGain = s => (hasBr(s, 'mirror') ? 2 : 1) * tlBoost(s);
export const constantsFor = s => (s.para ? 0 : gain(s.cyc, CONST_BASE, CONST_POW, constGain(s), constCap(s)));
export const nextConstAt = s => nextAt(s.cyc, CONST_BASE, CONST_POW, constGain(s), constCap(s));
export const freeConstants = s => s.constants - s.conSpent;
export const recompileOpen = s => s.recompiles > 0 || s.escapes >= 3 || s.cyc >= CONST_BASE / 1e3;

export function recompile(s, auto = false) {
  const p = constantsFor(s);
  if (p < 1) return 0;
  const keep = hasBr(s, 'persist');
  freshUniverse(s, { keys: 0, keySpent: 0, exploits: keep ? s.exploits : [], cyc: 0, constants: s.constants + p, recompiles: s.recompiles + 1 });
  gainXP(s, 2000);
  if (rolls(auto)) dropRelic(s, 3);
  return p;
}

// Fork the multiverse: the fifth layer. Resets constants and laws too, for timelines and the branches they buy.
const tlGain = s => 1.5 ** echoLv(s, 'resonance') * (1 + 0.25 * lawLv(s, 'cpv')) * (1 + relicSum(s, 'tl'));
export const timelinesFor = s => (s.para ? 0 : gain(s.fk, FORK_BASE, FORK_POW, tlGain(s), FORK_CAP, softLog));
export const nextTimelineAt = s => nextAt(s.fk, FORK_BASE, FORK_POW, tlGain(s), FORK_CAP, softLog, unsoftLog);
export const freeTimelines = s => s.timelines - s.tlSpent;
export const forkOpen = s => s.forks > 0 || s.apos > 0 || s.fk >= FORK_BASE / 1e3;
// What every fork and apotheosis wipes: root keys, exploits, constants and laws.
const wipe = s => ({ keys: 0, keySpent: 0, exploits: [], cyc: 0, constants: 2 * echoLv(s, 'genesis'), conSpent: 0, laws: zeros(LAWS), fk: 0 });

export function fork(s) {
  const p = timelinesFor(s);
  if (p < 1 || s.test) return 0;
  freshUniverse(s, { ...wipe(s), timelines: s.timelines + p, forks: s.forks + 1 });
  gainXP(s, 5000);
  dropRelic(s, 3);
  return p;
}

export function buyBranch(s, id) {
  const b = BR[id];
  if (!b || hasBr(s, id) || freeTimelines(s) < b.cost) return false;
  s.tlSpent += b.cost;
  s.branches.push(id);
  return true;
}

// Paradoxes: start a fresh universe under a constraint and reach the goal, computed since it began, to resolve it for good.
export const paradoxOpen = s => s.forks > 0 || s.apos > 0 || s.paras.length > 0;
export function startParadox(s, id) {
  if (!PARA[id] || solved(s, id) || s.para || s.test || !paradoxOpen(s)) return false;
  freshUniverse(s, { para: id });
  if (id === 'fermi') { s.sup = null; s.flare = 0; }
  return true;
}
export function abandonParadox(s) { s.para = null; }
// Returns the paradox resolved just now, if any.
export function checkParadox(s) {
  const p = PARA[s.para];
  if (!p || s.esc < p.goal) return null;
  s.paras.push(p.id);
  s.para = null;
  gainXP(s, 1500);
  dropRelic(s, 2);
  return p;
}

// Apotheosis: the sixth layer. Become the substrate. Timelines and branches reset too, for sparks and the echoes they buy.
const sparkGain = s => 1 + relicSum(s, 'spark');
export const sparksFor = s => (s.para ? 0 : gain(s.apo, APO_BASE, APO_POW, sparkGain(s), APO_CAP, softLog));
export const nextSparkAt = s => nextAt(s.apo, APO_BASE, APO_POW, sparkGain(s), APO_CAP, softLog, unsoftLog);
export const freeSparks = s => s.sparks - s.spSpent;
export const apoOpen = s => s.apos > 0 || s.forks >= 3 || s.apo >= APO_BASE / 1e3;

export function apotheosis(s) {
  const p = sparksFor(s);
  if (p < 1 || s.test) return 0;
  freshUniverse(s, { ...wipe(s), timelines: 0, tlSpent: 0, branches: [], apo: 0, sparks: s.sparks + p, apos: s.apos + 1 });
  gainXP(s, 15000);
  dropRelic(s, 4);
  return p;
}

export function buyEcho(s, id) {
  const e = ECHO[id], lv = echoLv(s, id);
  if (!e || (e.max && lv >= e.max) || freeSparks(s) < echoCost(e, lv)) return false;
  s.spSpent += echoCost(e, lv);
  s.echoes[id] = lv + 1;
  return true;
}

// Superpositions: two outcomes from the pool. Collapse one before it decoheres.
function newSup(s, now) {
  const pool = OUTCOMES.filter(o => (o.id !== 'jobs' || s.jobs.active.length) && (o.id !== 'flare' || !inTest(s, 'airgap')));
  const a = pool.splice(Math.floor(Math.random() * pool.length), 1)[0], b = pool[Math.floor(Math.random() * pool.length)];
  return { opts: [a.id, b.id], until: now + SUP_SECS * 1000 };
}
export const supLeft = (s, now) => (s.sup ? Math.max(0, (s.sup.until - now) / 1000) : 0);
// Returns the outcome applied, with any relic or payout.
export function collapse(s, i, now) {
  const id = s.sup?.opts[i];
  if (!OUT[id] || now > s.sup.until) return null;
  s.sup = null;
  s.sups++;
  gainXP(s, 10);
  const out = { o: OUT[id] };
  if (id === 'surge') s.buffs.push({ type: 'prod', mult: 10, until: now + 60000, name: 'Surge' });
  if (id === 'relic') out.relic = dropRelic(s, 1);
  if (id === 'bank') { out.v = steadyRate(s) * 600 + clickPower(s, Infinity) * 60; earn(s, out.v); }
  if (id === 'focus') s.focus = 1;
  if (id === 'od') { s.mo = 1; pump(s, 1, now); }
  if (id === 'flare') { s.flare = now + FLARE_SECS * 1000; s.flares++; }
  if (id === 'xp') out.ranks = gainXP(s, 150);
  if (id === 'jobs') for (const j of s.jobs.active) s.jobs.progress[j] = Math.min(jobSize(s, JOB[j]) * 0.999, s.jobs.progress[j] + jobSize(s, JOB[j]) * 0.25);
  return out;
}

export function buyLaw(s, id) {
  const l = LAW[id], lv = lawLv(s, id);
  if (!l || (l.max && lv >= l.max) || freeConstants(s) < lawCost(l, lv)) return false;
  s.conSpent += lawCost(l, lv);
  s.laws[id] = lv + 1;
  return true;
}

// Relic drops. minR is the lowest rarity allowed. Returns the drop, also queued in s.drops for the UI.
export const luckMult = s => (hasEx(s, 'zeroday') ? 1.5 : 1) * (1 + relicSum(s, 'luck')) * (1 + 0.25 * lawLv(s, 'hbar'))
  * (hasBr(s, 'superdet') ? 2 : 1) * (1 + 0.3 * echoLv(s, 'fortune'));
export const pityOf = s => (hasBr(s, 'superdet') ? 30 : PITY);
export function dropRelic(s, minR = 0, rng = Math.random) {
  if (inPara(s, 'fermi')) return null;
  let r;
  if (s.pity >= pityOf(s) - 1) r = Math.max(3, minR);
  else {
    const pool = RARITY.slice(minR), w = pool.reduce((a, x) => a + x.w, 0);
    let x = rng() * w;
    r = minR + Math.max(0, pool.findIndex(p => (x -= p.w) < 0));
  }
  s.pity = r >= 3 ? 0 : s.pity + 1;
  const list = RELICS.filter(x => x.rarity === r), rel = list[Math.floor(rng() * list.length) % list.length];
  const lv = s.relics[rel.id] || 0, max = lv >= RELIC_MAX;
  if (max) gainXP(s, relicXP(rel));
  else s.relics[rel.id] = lv + 1;
  // max: the relic was already at its top level, and this duplicate melted down for XP.
  const d = { id: rel.id, lvl: s.relics[rel.id], fresh: !lv, max };
  s.drops.push(d);
  if (s.drops.length > 20) s.drops.shift();
  return d;
}

// Solar flares: for a short while, short-lived cosmic rays rain on the die. Each fragment pays out and may hold a relic.
export const flareLeft = (s, now) => Math.max(0, (s.flare - now) / 1000);
export function collectFlare(s, now, r = Math.random()) {
  s.frags++;
  const v = (Math.min(s.bank * 0.05, totalRate(s, now) * 120) + clickPower(s, now) * 20) * (hasBr(s, 'everett') ? 3 : 1) * (1 + relicSum(s, 'flare'));
  earn(s, v);
  pump(s, 0.08, now);
  gainXP(s, 3);
  const relic = r < 0.06 * luckMult(s) ? dropRelic(s) : null;
  return { v, relic };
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
  if (!TEST[id] || passed(s, id) || s.test || s.para || !testsOpen(s)) return false;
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

export const anomalyInterval = s => (inTest(s, 'airgap') || inPara(s, 'fermi') ? 1e9
  : (60 + Math.random() * 120) / (upMult(s, 'freq') * (hasPerk(s, 'detector') ? 1.5 : 1) * (passed(s, 'leaky') ? 2 : 1)
    * (hasEx(s, 'zeroday') ? 2 : 1) * (1 + relicSum(s, 'ray'))));

export function collectAnomaly(s, now, r = Math.random()) {
  const dur = upMult(s, 'dur') * (hasThm(s, 'noether') ? 2 : 1);
  s.rays++;
  gainXP(s, 8);
  const relic = Math.random() < 0.3 * luckMult(s) ? dropRelic(s) : null;
  const out = rayEffect(s, now, r, dur);
  return { ...out, relic };
}
function rayEffect(s, now, r, dur) {
  // The jackpot: a supernova stacks a huge surge on top of instant overdrive.
  if (r < (hasEx(s, 'zeroday') ? 0.25 : 0.1)) {
    s.novas++;
    s.buffs.push({ type: 'prod', mult: 12, until: now + 25000 * dur, name: 'Supernova' });
    pump(s, 1, now);
    return { title: 'Supernova', text: `All output ×12 for ${25 * dur}s, plus overdrive`, nova: true };
  }
  if (r < 0.5) {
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
  for (const a of ACHIEVEMENTS) if (!s.ach.includes(a.id) && a.test(s, d)) { s.ach.push(a.id); got.push(a); gainXP(s, 20); }
  return got;
}

export const autoShrinkOpen = s => hasThm(s, 'halting') || hasEx(s, 'kernel') || s.recompiles > 0;
// Automation perks. Returns what was bought, for feedback.
export function autoStep(s) {
  const bought = [];
  if (inTest(s, 'airgap') || inPara(s, 'newcomb')) return bought;
  if (hasBr(s, 'autorc') && s.auto.rc && !s.test && constantsFor(s) >= Math.max(1, Math.ceil(s.constants / 2))) {
    recompile(s, true);
    return [['recompile']];
  }
  if (hasBr(s, 'autoesc') && s.auto.esc && !s.test && keysFor(s) >= Math.max(1, s.keys)) {
    escape(s, true);
    return [['escape']];
  }
  if (hasEx(s, 'kernel') && s.auto.paradigm && !s.test && pendingAxioms(s) >= Math.max(1, s.axioms)) {
    paradigm(s);
    return [['paradigm']];
  }
  if (autoShrinkOpen(s) && s.auto.shrink && !s.test && pendingMasks(s) >= Math.max(1, totalMasks(s))) {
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
    const buyCool = () => {
      const k = bestCooler(s);
      if (!k || k.c > s.bank) return false;
      buyCooler(s, k.k.id, 1); bought.push(['cool', k.k.id]);
      return true;
    };
    for (let i = 0; i < 20; i++) {
      const t = thermal(s), k = bestCooler(s);
      if (t.load > 1 && k) { if (!buyCool()) break; continue; }
      const wPrice = k ? k.c / (k.k.cool * cm) : 0, room = t.cooling - t.heat, hm = heatMult(s) * s.clock ** 2;
      let best = null;
      for (const [i, g] of GENERATORS.entries()) {
        if (!genVisible(s, g, i) || blocked(s, 'gen', g.id)) continue;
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

export const offlineCap = s => 86400 + 3600 * relicSum(s, 'offline');
export function offline(s, now) {
  const dt = Math.min(Math.max(0, (now - s.saved) / 1000), offlineCap(s));
  const before = s.bank, focus = s.focus;
  const done = tick(s, dt, Infinity);
  return { dt, v: s.bank - before, done, focus };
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
  s.ups = (d.ups || []).map(id => (id === 'ruliad' ? 'ruliadnav' : id)).filter(id => UP[id]);
  s.perks = (d.perks || []).filter(id => PERK[id]);
  s.ach = (d.ach || []).filter(id => ACHIEVEMENTS.some(a => a.id === id));
  s.auto = { ...fresh.auto, ...d.auto };
  s.theorems = (d.theorems || []).filter(id => THM[id]);
  s.tests = (d.tests || []).filter(id => TEST[id]);
  s.exploits = (d.exploits || []).filter(id => EX[id]);
  s.laws = { ...fresh.laws, ...d.laws };
  s.branches = (d.branches || []).filter(id => BR[id]);
  s.paras = (d.paras || []).filter(id => PARA[id]);
  if (!PARA[s.para] || s.paras.includes(s.para)) s.para = null;
  s.echoes = { ...fresh.echoes, ...d.echoes };
  if (s.sup && !(Array.isArray(s.sup.opts) && s.sup.opts.every(id => OUT[id]))) s.sup = null;
  if (typeof d.fk !== 'number') { s.fk = s.ever; s.apo = s.ever; }
  s.relics = Object.fromEntries(Object.entries(d.relics || {}).filter(([id, n]) => REL[id] && n > 0).map(([id, n]) => [id, Math.min(Math.floor(n), RELIC_MAX)]));
  s.drops = [];
  if (typeof d.esc !== 'number') { s.esc = s.ever; s.cyc = s.ever; }
  if (!TEST[s.test] || s.tests.includes(s.test)) s.test = null;
  if (typeof d.ever !== 'number') s.ever = s.all;
  setClock(s, typeof s.clock === 'number' ? s.clock : 1);
  s.buffs = Array.isArray(d.buffs) ? d.buffs : [];
  if (!d.cooled) grantCooling(s);
  // Saves from before the engagement update: no flood of discoveries or milestones on load.
  if (typeof d.disc !== 'number') s.disc = GENERATORS.reduce((m, g, i) => (genVisible(s, g, i) ? i : m), 0);
  if (typeof d.peak !== 'number') {
    const r = steadyRate(s);
    s.peak = r >= 1000 ? Math.floor(Math.log10(r) / 3 + 1e-9) : 0;
    s.best = Math.max(s.best, s.peak);
  }
  if (s.dir && !DIRS[s.dir.kind]) s.dir = null;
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
