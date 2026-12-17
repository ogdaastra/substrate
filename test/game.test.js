import test from 'node:test';
import assert from 'node:assert/strict';
import { fmt, fmtTime } from '../js/format.js';
import * as G from '../js/game.js';
import { GENERATORS, UPGRADES, JOBS, ACHIEVEMENTS, TESTS, MASK_BASE, MASK_POW, AXIOM_BASE, AXIOM_POW, BASE_COOLING, RANK_BONUS, OVERDRIVE, CRIT_MULT, xpNeed, nodeName } from '../js/data.js';

const near = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));
const relay = GENERATORS[0].rate, cmos = GENERATORS[1].rate;

test('fmt uses SI prefixes, then scientific notation', () => {
  assert.equal(fmt(0, 'FLOP'), '0 FLOP');
  assert.equal(fmt(0.1, 'FLOP/s'), '0.1 FLOP/s');
  assert.equal(fmt(15), '15');
  assert.equal(fmt(1500, 'FLOP'), '1.50 kFLOP');
  assert.equal(fmt(999999, 'FLOP'), '999 kFLOP');
  assert.equal(fmt(2.5e31, 'FLOP'), '25.0 QFLOP');
  assert.equal(fmt(1.234e40, 'FLOP'), '1.23×10⁴⁰ FLOP');
  assert.equal(fmtTime(3725), '1h 2m');
});

test('costOf sums the geometric series', () => {
  assert.equal(G.costOf(100, 0, 1), 100);
  assert.ok(Math.abs(G.costOf(100, 0, 2) - 215) < 1e-9);
});

test('maxAffordable never overspends', () => {
  for (const bank of [0, 14, 15, 100, 12345, 9.9e9]) {
    const n = G.maxAffordable(15, 3, bank);
    assert.ok(G.costOf(15, 3, n) <= bank || n === 0);
    assert.ok(G.costOf(15, 3, n + 1) > bank);
  }
});

test('buying and research update the rate', () => {
  const s = G.newState({ bank: 1e6 });
  assert.ok(G.buyGen(s, 'relay', 10));
  const before = G.totalRate(s, 0);
  assert.ok(near(before, 10 * relay));
  assert.ok(G.upVisible(s, UPGRADES.find(u => u.id === 'relay.0')));
  assert.ok(G.buyUp(s, 'relay.0'));
  assert.ok(near(G.totalRate(s, 0), 20 * relay));
  assert.equal(G.buyUp(s, 'relay.0'), false);
});

test('node shrink keeps photomasks and lifetime only', () => {
  const s = G.newState({ all: 2 ** MASK_POW * MASK_BASE, bank: 5, masks: 0, ach: ['clicks.100'] });
  s.owned.relay = 40;
  assert.equal(G.pendingMasks(s), 2);
  assert.equal(G.shrink(s), 2);
  assert.equal(s.masks, 2);
  assert.equal(s.node, 1);
  assert.equal(s.bank, 0);
  assert.equal(s.owned.relay, 0);
  assert.equal(s.all, 2 ** MASK_POW * MASK_BASE);
  assert.deepEqual(s.ach, ['clicks.100']);
  assert.equal(G.shrink(s), 0);
});

test('save round-trips and drops unknown research', () => {
  const s = G.newState({ bank: 42, ups: ['relay.0', 'bogus'] });
  const back = G.deserialize(G.serialize(s));
  assert.equal(back.bank, 42);
  assert.deepEqual(back.ups, ['relay.0']);
  assert.equal(Object.keys(back.owned).length, GENERATORS.length);
  assert.throws(() => G.deserialize('{"hello":1}'));
});

test('long gaps ignore temporary buffs', () => {
  const s = G.newState();
  s.owned.cmos = 1;
  s.buffs.push({ type: 'prod', mult: 7, until: Date.now() + 30000 });
  G.tick(s, 100, Date.now());
  assert.ok(near(s.bank, 100 * cmos));
});

test('heat over capacity throttles output, cooling restores it', () => {
  const s = G.newState();
  s.owned.cmos = 1;
  assert.equal(G.thermal(s).throttle, 1);
  s.owned.cmos = Math.ceil(BASE_COOLING / GENERATORS[1].heat) * 4;
  const t = G.thermal(s);
  assert.ok(t.load > 1 && t.throttle < 1);
  assert.ok(near(G.totalRate(s, 0), s.owned.cmos * cmos * t.throttle));
  s.cooled.fins = 200;
  assert.equal(G.thermal(s).throttle, 1);
});

test('overclocking scales output linearly and heat quadratically', () => {
  const s = G.newState();
  s.owned.relay = 2; s.cooled.fins = 50;
  const r1 = G.totalRate(s, 0), h1 = G.heat(s);
  G.setClock(s, 2);
  assert.ok(near(G.totalRate(s, 0), 2 * r1));
  assert.ok(near(G.heat(s), 4 * h1));
  G.setClock(s, 9);
  assert.equal(s.clock, 2);
});

test('workloads divert output and level up on completion', () => {
  const s = G.newState(), fold = JOBS[0];
  s.owned.cmos = 1; s.cooled.fins = 10; s.run = fold.unlock;
  G.toggleJob(s, fold.id);
  assert.deepEqual(s.jobs.active, [fold.id]);
  const secs = Math.ceil(fold.size / (cmos * s.jobs.alloc)) + 1;
  const done = G.tick(s, secs, Infinity);
  assert.equal(done.length, 1);
  assert.equal(s.jobs.level[fold.id], 1);
  assert.ok(near(s.bank, secs * cmos * (1 - s.jobs.alloc)));
  assert.ok(near(G.globalMult(s, 0), 1 + fold.amount));
});

test('perks cost unspent photomasks', () => {
  const s = G.newState({ masks: 3 });
  const m0 = G.globalMult(s, 0);
  assert.ok(G.buyPerk(s, 'autofab'));
  assert.equal(G.freeMasks(s), 1);
  assert.ok(G.globalMult(s, 0) < m0);
  assert.equal(G.buyPerk(s, 'autores'), false);
  assert.equal(G.buyPerk(s, 'autofab'), false);
});

test('fab automation buys hardware and cooling', () => {
  const s = G.newState({ bank: 1e5, perks: ['autofab'] });
  s.run = 1e5;
  const bought = G.autoStep(s);
  assert.ok(bought.some(([k]) => k === 'gen'));
  assert.ok(G.totalRate(s, 0) > 0);
  assert.ok(s.bank < 1e5);
});

test('achievements unlock once and add output', () => {
  const s = G.newState();
  s.owned.relay = 1;
  const got = G.checkAchievements(s);
  assert.ok(got.some(a => a.id === 'first.relay'));
  assert.deepEqual(G.checkAchievements(s), []);
  assert.ok(near(G.globalMult(s, 0), 1 + 0.01 * s.ach.length));
  assert.equal(new Set(ACHIEVEMENTS.map(a => a.id)).size, ACHIEVEMENTS.length);
});

test('node names continue past the table', () => {
  assert.equal(nodeName(0), '180 nm');
  assert.equal(nodeName(20), '50 pm');
});

test('saves from before thermals get matching cooling', () => {
  const old = G.newState();
  old.owned.relay = 100; old.owned.cmos = 50; old.run = 1e6;
  delete old.cooled;
  const s = G.deserialize(JSON.stringify(old));
  assert.equal(G.thermal(s).throttle, 1);
  assert.ok(s.migrated);
});

test('paradigm shift trades everything for axioms', () => {
  const s = G.newState({ all: 2 ** AXIOM_POW * AXIOM_BASE, ever: 1e40, masks: 50, perks: ['seed'], spent: 1, node: 9, ach: ['node.1'], tests: ['leaky'] });
  assert.equal(G.pendingAxioms(s), 2);
  assert.equal(G.paradigm(s), 2);
  assert.equal(s.axioms, 2);
  assert.equal(s.paradigms, 1);
  assert.equal(s.masks, 0);
  assert.deepEqual(s.perks, []);
  assert.equal(s.node, 0);
  assert.equal(s.all, 0);
  assert.equal(s.ever, 1e40);
  assert.deepEqual(s.ach, ['node.1']);
  assert.deepEqual(s.tests, ['leaky']);
  assert.ok(s.rank > 0, 'a paradigm shift pays XP');
  assert.ok(near(G.globalMult(s, Infinity), (1 + 0.5 * 2) * 1.01 * (1 + RANK_BONUS * s.rank)));
  assert.equal(G.paradigm(s), 0);
});

test('theorems change the rules', () => {
  const s = G.newState({ axioms: 20 });
  assert.ok(G.buyTheorem(s, 'moore'));
  assert.equal(G.growthOf(s, 'gen'), 1.13);
  assert.equal(G.growthOf(s, 'cool'), 1.15);
  assert.ok(G.buyTheorem(s, 'dennard'));
  G.setClock(s, 5);
  assert.equal(s.clock, 3);
  assert.ok(G.buyTheorem(s, 'bootstrap'));
  s.all = AXIOM_BASE;
  G.paradigm(s);
  assert.deepEqual(s.perks, ['autofab', 'autores']);
  assert.equal(G.freeMasks(s), 0);
  assert.equal(G.freeAxioms(s), 21 - 9);
  assert.equal(G.buyTheorem(s, 'moore'), false);
});

test('stress tests constrain the run, then pay out for good', () => {
  const s = G.newState({ node: 5, bank: 1e9 });
  s.owned.relay = 5;
  assert.ok(G.startTest(s, 'fanless'));
  assert.equal(s.test, 'fanless');
  assert.equal(s.owned.relay, 0);
  s.bank = 1e9;
  assert.equal(G.buyCooler(s, 'fins', 1), false);
  assert.ok(G.buyGen(s, 'relay', 1));
  assert.equal(G.checkTest(s), null);
  s.run = TESTS.find(t => t.id === 'fanless').goal;
  assert.equal(G.checkTest(s).id, 'fanless');
  assert.equal(s.test, null);
  assert.ok(G.buyCooler(s, 'fins', 1));
  const c = G.coolMult(s);
  assert.equal(c, 3);
  assert.equal(G.startTest(s, 'fanless'), false);
});

test('a test survives a node shrink and mono caps hardware kinds', () => {
  const s = G.newState({ node: 5, bank: 1e12 });
  G.startTest(s, 'mono');
  s.bank = 1e12; s.run = 1e9;
  for (const g of GENERATORS.slice(0, 4)) assert.ok(G.buyGen(s, g.id, 1));
  assert.equal(G.buyGen(s, GENERATORS[4].id, 1), false);
  assert.ok(G.buyGen(s, GENERATORS[0].id, 1));
  s.all = 16 ** MASK_POW * MASK_BASE;
  G.shrink(s);
  assert.equal(s.test, 'mono');
});

test('halting oracle shrinks automatically when masks would double', () => {
  const s = G.newState({ theorems: ['halting'], masks: 2, all: 4 ** MASK_POW * MASK_BASE });
  s.auto.shrink = true;
  assert.deepEqual(G.autoStep(s), [['shrink']]);
  assert.equal(s.masks, 4);
  assert.equal(s.node, 1);
});

test('combos build on rapid clicks and crits multiply', () => {
  const s = G.newState();
  const a = G.click(s, 10000, 0.99);
  assert.equal(a.combo, 1);
  assert.ok(near(a.v, 1.04));
  const b = G.click(s, 10300, 0.99);
  assert.equal(b.combo, 2);
  const c = G.click(s, 10600, 0);
  assert.ok(c.crit);
  assert.ok(near(c.v, 1.12 * CRIT_MULT));
  assert.equal(s.crits, 1);
  assert.equal(G.click(s, 12000, 0.99).combo, 1, 'a pause breaks the combo');
  assert.equal(s.bestCombo, 3);
  G.tick(s, 0.1, 13000);
  assert.equal(s.combo, 0);
});

test('momentum boosts output, drains when idle and fires overdrive', () => {
  const s = G.newState({ owned: { ...G.newState().owned, relay: 10 } });
  const base = G.totalRate(s, Infinity);
  G.pump(s, 0.5, 1000);
  assert.ok(near(G.totalRate(s, 1000), base * 1.25));
  G.tick(s, 1, 6000);
  assert.ok(s.mo < 0.5, 'idle drains momentum');
  assert.ok(G.pump(s, 1, 7000), 'full momentum fires overdrive');
  assert.equal(s.mo, 0);
  assert.equal(s.overdrives, 1);
  assert.ok(near(G.totalRate(s, 7001), base * OVERDRIVE.mult));
  assert.equal(G.pump(s, 1, 8000), false, 'no stacking while overdrive runs');
  assert.ok(near(G.overdriveLeft(s, 17000), 10));
  G.pump(s, 0.5, 8000);
  G.tick(s, 5, 9000);
  assert.equal(s.mo, 0, 'long gaps clear momentum');
});

test('directives pay out, build streaks and swap out when impossible', () => {
  const s = G.newState({ bank: 1000 });
  const rng = () => 0;
  assert.equal(G.checkDirective(s, 0, rng), null);
  assert.ok(s.dir, 'a directive appears');
  s.dir = { kind: 'clicks', from: s.clicks, goal: 3, text: 'x' };
  for (let i = 0; i < 3; i++) G.click(s, i * 1000, 0.99);
  const bank = s.bank, d = G.checkDirective(s, 3000, rng);
  assert.ok(d && d.reward > 0);
  assert.ok(near(s.bank, bank + d.reward));
  assert.equal(s.streak, 1);
  assert.equal(s.dirs, 1);
  assert.equal(s.xp, 10);
  assert.notEqual(s.dir.kind, 'clicks', 'the next directive is a different kind');
  s.dir = { kind: 'job', from: 0, text: 'x' };
  G.checkDirective(s, 4000, rng);
  assert.notEqual(s.dir.kind, 'job', 'no workload running, so it is replaced');
  assert.equal(s.streak, 1, 'without losing the streak');
  G.skipDirective(s, rng);
  assert.equal(s.streak, 0);
  for (const kind of Object.keys(G.DIRS)) {
    const t = G.newState({ bank: 1e6, all: 1e6, run: 1e6, clicks: 100, owned: { ...G.newState().owned, relay: 50, cmos: 10 } });
    for (let i = 0; i < 200 && t.dir?.kind !== kind; i++) t.dir = G.newDirective(t, Math.random);
    if (t.dir.kind !== kind) continue;
    const p = G.dirProgress(t, t.dir, 0);
    assert.ok(p >= 0 && p <= 1, kind);
    assert.equal(typeof G.dirCount(t, t.dir, 0), 'string');
  }
});

test('every fifth directive in a row fires overdrive', () => {
  const s = G.newState({ streak: 4, clicks: 1 });
  s.dir = { kind: 'clicks', from: 0, goal: 1, text: 'x' };
  const d = G.checkDirective(s, 1000, () => 0);
  assert.ok(d.bonus && d.od);
  assert.ok(G.overdriveLeft(s, 1000) > 0);
});

test('XP ranks up and the rank survives resets', () => {
  const s = G.newState({ all: 2 ** MASK_POW * MASK_BASE });
  assert.equal(G.gainXP(s, xpNeed(0) + xpNeed(1)), 2);
  assert.equal(s.rank, 2);
  assert.ok(near(G.globalMult(s, Infinity), 1 + 2 * RANK_BONUS));
  s.dirs = 7; s.streak = 3;
  G.shrink(s);
  assert.ok(s.rank >= 2);
  assert.equal(s.dirs, 7);
  assert.equal(s.streak, 3);
  assert.equal(s.dir, null, 'directives restart with the run');
});

test('discoveries and milestones fire once', () => {
  const s = G.newState();
  assert.equal(G.checkDiscovery(s), null);
  s.run = GENERATORS[2].base;
  assert.equal(G.checkDiscovery(s).id, GENERATORS[2].id);
  assert.equal(s.disc, 2);
  assert.equal(G.checkDiscovery(s), null);
  s.owned.relay = 5000; s.cooled.fins = 1e5;
  const m = G.checkMilestone(s);
  assert.ok(m.record && m.v === 1000);
  assert.equal(G.checkMilestone(s), null);
  const raw = JSON.parse(G.serialize(s));
  delete raw.disc; delete raw.peak; delete raw.best;
  const t = G.deserialize(JSON.stringify(raw));
  assert.equal(t.disc, 2, 'old saves start with what they can already see');
  assert.equal(G.checkMilestone(t), null);
});

test('supernova rays stack a surge with overdrive', () => {
  const s = G.newState();
  const r = G.collectAnomaly(s, 1000, 0.05);
  assert.ok(r.nova);
  assert.equal(s.novas, 1);
  assert.ok(G.overdriveLeft(s, 1000) > 0);
  assert.ok(near(G.globalMult(s, 2000) / G.globalMult(s, Infinity), 12 * OVERDRIVE.mult));
});
