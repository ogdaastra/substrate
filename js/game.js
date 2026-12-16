import { GENERATORS, UPGRADES, GROWTH, MASK_BASE, MASK_BONUS } from './data.js';
import { fmt } from './format.js';

const UP = Object.fromEntries(UPGRADES.map(u => [u.id, u]));
const GEN = Object.fromEntries(GENERATORS.map(g => [g.id, g]));
export const SAVE_KEY = 'substrate.save.v1';

export function newState(carry = {}) {
  return {
    bank: 0, run: 0, all: 0, clicks: 0,
    owned: Object.fromEntries(GENERATORS.map(g => [g.id, 0])),
    ups: [], masks: 0, node: 0, buffs: [],
    seed: Math.floor(Math.random() * 2 ** 31),
    runStart: Date.now(), saved: Date.now(), nextAnomaly: 75,
    ...carry,
  };
}

export const has = (s, id) => s.ups.includes(id);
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

export function globalMult(s, now) {
  let m = upMult(s, 'global') * (1 + MASK_BONUS * s.masks);
  for (const b of s.buffs) if (b.type === 'prod' && b.until > now) m *= b.mult;
  return m;
}

export const genRate = (s, g, now) => g.rate * s.owned[g.id] * genMult(s, g) * globalMult(s, now);

export function totalRate(s, now) {
  let r = 0;
  for (const g of GENERATORS) if (s.owned[g.id]) r += g.rate * s.owned[g.id] * genMult(s, g);
  return r * globalMult(s, now);
}

export function clickPower(s, now) {
  let pct = 0;
  for (const id of s.ups) if (UP[id]?.kind === 'clickpct') pct += UP[id].pct;
  let v = upMult(s, 'click') + totalRate(s, now) * pct;
  for (const b of s.buffs) if (b.type === 'click' && b.until > now) v *= b.mult;
  return v;
}

function earn(s, v) { s.bank += v; s.run += v; s.all += v; }

export function tick(s, dt, now) {
  // Long gaps (hidden tab) are credited without temporary buffs.
  earn(s, totalRate(s, dt > 2 ? Infinity : now) * dt);
  s.nextAnomaly -= dt;
  if (s.buffs.length) s.buffs = s.buffs.filter(b => b.until > now);
}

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

export const masksFor = all => Math.floor(Math.cbrt(all / MASK_BASE) + 1e-9);
export const pendingMasks = s => Math.max(0, masksFor(s.all) - s.masks);

export function shrink(s) {
  const p = pendingMasks(s);
  if (p < 1) return 0;
  const next = newState({ all: s.all, clicks: s.clicks, masks: s.masks + p, node: s.node + 1 });
  for (const k of Object.keys(s)) delete s[k];
  Object.assign(s, next);
  return p;
}

export const anomalyInterval = s => (60 + Math.random() * 120) / upMult(s, 'freq');

export function collectAnomaly(s, now, r = Math.random()) {
  const dur = upMult(s, 'dur');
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

export function offline(s, now) {
  const dt = Math.min(Math.max(0, (now - s.saved) / 1000), 86400);
  const v = totalRate(s, Infinity) * dt;
  earn(s, v);
  return { dt, v };
}

export function serialize(s) {
  s.saved = Date.now();
  return JSON.stringify(s);
}

export function deserialize(str) {
  const d = JSON.parse(str);
  if (!d || typeof d.bank !== 'number' || typeof d.owned !== 'object') throw new Error('Not a save');
  const s = newState();
  Object.assign(s, d);
  s.owned = { ...newState().owned, ...d.owned };
  s.ups = (d.ups || []).filter(id => UP[id]);
  s.buffs = Array.isArray(d.buffs) ? d.buffs : [];
  return s;
}
