import {
  GENERATORS, UPGRADES, COOLERS, JOBS, PERKS, ACHIEVEMENTS, GROWTH, MASK_BASE, MASK_BONUS, ACH_BONUS,
  BASE_COOLING, CLOCK_MIN, CLOCK_MAX, JOB_GROWTH,
} from './data.js';
import { fmt } from './format.js';

const UP = Object.fromEntries(UPGRADES.map(u => [u.id, u]));
const GEN = Object.fromEntries(GENERATORS.map(g => [g.id, g]));
const COOL = Object.fromEntries(COOLERS.map(c => [c.id, c]));
const JOB = Object.fromEntries(JOBS.map(j => [j.id, j]));
const PERK = Object.fromEntries(PERKS.map(p => [p.id, p]));
export const SAVE_KEY = 'substrate.save.v1';
const zeros = list => Object.fromEntries(list.map(x => [x.id, 0]));

export function newState(carry = {}) {
  return {
    bank: 0, run: 0, all: 0, clicks: 0,
    owned: zeros(GENERATORS), cooled: zeros(COOLERS), clock: 1,
    ups: [], masks: 0, bonusMasks: 0, spent: 0, perks: [], node: 0, buffs: [],
    jobs: { active: [], alloc: 0.25, progress: zeros(JOBS), level: zeros(JOBS) },
    ach: [], rays: 0, jobsDone: 0, auto: { fab: true, res: true },
    seed: Math.floor(Math.random() * 2 ** 31),
    runStart: Date.now(), saved: Date.now(), nextAnomaly: 75,
    ...carry,
  };
}

export const has = (s, id) => s.ups.includes(id);
export const hasPerk = (s, id) => s.perks.includes(id);
export const costOf = (base, owned, n = 1) => base * GROWTH ** owned * (GROWTH ** n - 1) / (GROWTH - 1);

export function maxAffordable(base, owned, bank) {
  const c0 = base * GROWTH ** owned;
  if (bank < c0) return 0;
  let n = Math.floor(Math.log(bank * (GROWTH - 1) / c0 + 1) / Math.log(GROWTH));
  while (n > 0 && costOf(base, owned, n) > bank) n--;
  return n;
}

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
const jobBonus = (s, reward) => JOBS.filter(j => j.reward === reward).reduce((a, j) => a + j.amount * s.jobs.level[j.id], 0);

// Everything that scales all output, before heat: research, photomasks, achievements, workloads, buffs.
export function globalMult(s, now) {
  let m = upMult(s, 'global') * (1 + MASK_BONUS * freeMasks(s)) * (1 + ACH_BONUS * s.ach.length) * (1 + jobBonus(s, 'mult'));
  for (const b of s.buffs) if (b.type === 'prod' && b.until > now) m *= b.mult;
  return m;
}

// Thermals: heat grows with the square of the clock. Over capacity, output is throttled.
export function heat(s) {
  let h = 0;
  for (const g of GENERATORS) h += s.owned[g.id] * g.heat;
  return h * upMult(s, 'heat') * (hasPerk(s, 'litho') ? 0.75 : 1) * s.clock ** 2;
}
export const coolMult = s => upMult(s, 'cool') * (1 + jobBonus(s, 'cool'));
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
export const jobShare = s => (s.jobs.active.length ? s.jobs.alloc : 0);

export function clickPower(s, now) {
  let pct = hasPerk(s, 'microcode') ? 0.02 : 0;
  for (const id of s.ups) if (UP[id]?.kind === 'clickpct') pct += UP[id].pct;
  let v = upMult(s, 'click') * (hasPerk(s, 'microcode') ? 3 : 1) * (1 + jobBonus(s, 'click')) + totalRate(s, now) * pct;
  for (const b of s.buffs) if (b.type === 'click' && b.until > now) v *= b.mult;
  return v;
}

function earn(s, v) { s.bank += v; s.run += v; s.all += v; }

export const jobSize = (s, j) => j.size * JOB_GROWTH ** s.jobs.level[j.id];
export const jobVisible = (s, j) => s.run >= j.unlock || s.jobs.level[j.id] > 0;
export const jobSlots = s => (hasPerk(s, 'parallel') ? 2 : 1);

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
      s.all += pool; // diverted compute still counts as computed
    }
  }
  s.nextAnomaly -= dt;
  if (s.buffs.length) s.buffs = s.buffs.filter(b => b.until > now);
  return done;
}

export function toggleJob(s, id) {
  const a = s.jobs.active, i = a.indexOf(id);
  if (i >= 0) a.splice(i, 1);
  else if (JOB[id] && jobVisible(s, JOB[id])) { a.push(id); while (a.length > jobSlots(s)) a.shift(); }
}

export function setClock(s, c) { s.clock = Math.min(CLOCK_MAX, Math.max(CLOCK_MIN, Math.round(c * 20) / 20)); }

export function click(s, now) {
  const v = clickPower(s, now);
  earn(s, v);
  s.clicks++;
  return v;
}

export function buyGen(s, id, n) {
  const g = GEN[id];
  if (!g || n < 1) return false;
  const c = costOf(g.base, s.owned[id], n);
  if (c > s.bank) return false;
  s.bank -= c;
  s.owned[id] += n;
  return true;
}

export function buyCooler(s, id, n) {
  const k = COOL[id];
  if (!k || n < 1) return false;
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

export function buyUp(s, id) {
  const u = UP[id];
  if (!u || has(s, id) || s.bank < u.cost) return false;
  s.bank -= u.cost;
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

export const masksFor = all => Math.floor(Math.cbrt(all / MASK_BASE) + 1e-9);
export const pendingMasks = s => Math.max(0, masksFor(s.all) - s.masks);

export function shrink(s) {
  const p = pendingMasks(s);
  if (p < 1) return 0;
  const keep = {
    all: s.all, clicks: s.clicks, masks: s.masks + p, bonusMasks: s.bonusMasks, spent: s.spent, perks: s.perks,
    node: s.node + 1, ach: s.ach, rays: s.rays, jobsDone: s.jobsDone, auto: s.auto,
  };
  const next = newState(keep);
  if (hasPerk(s, 'keepres')) next.ups = s.ups;
  if (hasPerk(s, 'keepjobs')) next.jobs.level = s.jobs.level;
  if (hasPerk(s, 'seed')) { next.owned.relay = 10; next.owned.cmos = 10; }
  for (const k of Object.keys(s)) delete s[k];
  Object.assign(s, next);
  return p;
}

export const anomalyInterval = s => (60 + Math.random() * 120) / (upMult(s, 'freq') * (hasPerk(s, 'detector') ? 1.5 : 1));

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
  if (hasPerk(s, 'autores') && s.auto.res) {
    const u = UPGRADES.filter(x => upVisible(s, x) && x.cost <= s.bank).sort((a, b) => a.cost - b.cost)[0];
    if (u && buyUp(s, u.id)) bought.push(['up', u.id]);
  }
  if (hasPerk(s, 'autofab') && s.auto.fab) {
    // Greedy: buy whatever adds the most FLOP/s per FLOP spent, at the current clock.
    for (let i = 0; i < 20; i++) {
      const r0 = totalRate(s, Infinity);
      let best = null;
      const consider = (kind, id, owned, base) => {
        const c = costOf(base, owned[id]);
        if (c > s.bank) return;
        owned[id]++;
        const gain = (totalRate(s, Infinity) - r0) / c;
        owned[id]--;
        if (gain > 0 && (!best || gain > best.gain)) best = { kind, id, gain };
      };
      GENERATORS.forEach(g => (s.owned[g.id] > 0 || s.run >= g.base * 0.4) && consider('gen', g.id, s.owned, g.base));
      COOLERS.forEach((k, j) => coolerVisible(s, k, j) && consider('cool', k.id, s.cooled, k.base));
      if (!best) break;
      if (best.kind === 'gen') buyGen(s, best.id, 1); else buyCooler(s, best.id, 1);
      bought.push([best.kind, best.id]);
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
