import test from 'node:test';
import assert from 'node:assert/strict';
import { fmt, fmtTime, short, count } from '../js/format.js';
import * as G from '../js/game.js';
import {
  GENERATORS, UPGRADES, JOBS, ACHIEVEMENTS, TESTS, MASK_BASE, MASK_POW, AXIOM_BASE, AXIOM_POW, BASE_COOLING, RANK_BONUS, OVERDRIVE, CRIT_MULT, xpNeed, nodeName,
  KEY_BASE, KEY_POW, KEY_CAP, CONST_BASE, CONST_POW, RELICS, PITY, FLARE_SECS, RELIC_MAX, FORK_CAP, APO_CAP,
  FORK_BASE, FORK_POW, FORK_BONUS, APO_BASE, APO_POW, SPARK_BONUS, PARADOXES, SUP_SECS,
} from '../js/data.js';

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

test('short keeps badge numbers to a few characters', () => {
  assert.equal(short(42), '42');
  assert.equal(short(9999), '9999');
  assert.equal(short(17147), '17k');
  assert.equal(short(2340347289), '2G');
  assert.equal(short(5e31), '50Q');
  assert.equal(short(9.7e113), '10¹¹³');
  assert.equal(count(999999), (999999).toLocaleString());
  assert.equal(count(2340347289), '2.34G');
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
  assert.ok(Object.keys(s.relics).length <= 1, 'a paradigm shift may drop a relic');
  assert.ok(near(G.globalMult(s, Infinity), (1 + 0.5 * 2) * 1.01 * (1 + RANK_BONUS * s.rank) * (1 + G.relicSum(s, 'prod'))));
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
  s.focus = 0; s.relics = {}; // live ticks build focus, and overdrive can drop a relic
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

test('escape trades the paradigm layer for root keys', () => {
  const s = G.newState({ esc: KEY_BASE * 2 ** KEY_POW, axioms: 30, axSpent: 5, theorems: ['moore'], paradigms: 4, tests: ['leaky'], ach: ['node.1'] });
  assert.equal(G.keysFor(s), 2);
  assert.equal(G.escape(s), 2);
  assert.equal(s.keys, 2);
  assert.equal(s.escapes, 1);
  assert.equal(s.axioms, 0);
  assert.deepEqual(s.theorems, []);
  assert.equal(s.esc, 0);
  assert.deepEqual(s.tests, ['leaky']);
  assert.deepEqual(s.ach, ['node.1']);
  assert.equal(G.rootMult(s), 3, 'each key adds 100%');
  assert.equal(G.escape(s), 0);
});

test('root keys soften past their cap and nextKeyAt is exact', () => {
  const s = G.newState({ esc: KEY_BASE * (KEY_CAP * 4) ** KEY_POW });
  assert.equal(G.keysFor(s), KEY_CAP * 2, 'four times the raw keys past the cap gives twice the keys');
  for (const esc of [0, KEY_BASE, KEY_BASE * 37 ** KEY_POW, KEY_BASE * 400 ** KEY_POW]) {
    const t = G.newState({ esc }), next = G.nextKeyAt(t), have = G.keysFor(t);
    assert.ok(G.keysFor(G.newState({ esc: next })) > have, 'reaching nextKeyAt gains a key');
    assert.equal(G.keysFor(G.newState({ esc: next * 0.999 })), have, 'just short of it does not');
  }
});

test('exploits change the rules', () => {
  const s = G.newState({ keys: 30 });
  s.owned.relay = 50;
  const before = G.genMult(s, GENERATORS[0]);
  assert.ok(G.buyExploit(s, 'rowhammer'));
  assert.equal(G.genMult(s, GENERATORS[0]), before * 3, '50 units: +200%');
  assert.ok(G.buyExploit(s, 'buffer'));
  assert.ok(near(G.growthOf(s, 'gen'), 1.13));
  assert.ok(G.buyExploit(s, 'sudo'));
  assert.ok(['church', 'landauer', 'bootstrap'].every(t => G.hasThm(s, t)));
  assert.equal(G.freeKeys(s), 30 - 4);
  assert.equal(G.buyExploit(s, 'sudo'), false);
  s.esc = KEY_BASE;
  G.escape(s);
  assert.ok(G.hasThm(s, 'bootstrap'), 'root shell re-proves its theorems after an escape');
  assert.ok(G.hasPerk(s, 'autofab'), 'and the bootstrapped toolchain installs automation');
});

test('kernel module shifts paradigm automatically', () => {
  const s = G.newState({ keys: 5, exploits: ['kernel'], all: AXIOM_BASE * 2 ** AXIOM_POW });
  s.auto.paradigm = true;
  assert.deepEqual(G.autoStep(s), [['paradigm']]);
  assert.equal(s.axioms, 2);
});

test('recompile trades root keys for constants and laws', () => {
  const s = G.newState({ cyc: CONST_BASE * 2 ** CONST_POW, keys: 40, keySpent: 10, exploits: ['rowhammer'], escapes: 6, relics: { flake: 2 } });
  assert.ok(G.recompileOpen(s));
  assert.equal(G.recompile(s), 2);
  assert.equal(s.constants, 2);
  assert.equal(s.keys, 0);
  assert.deepEqual(s.exploits, []);
  assert.equal(s.relics.flake, 2, 'relics survive');
  assert.ok(near(G.constMult(s), 3));
  assert.ok(G.buyLaw(s, 'alpha'));
  assert.ok(near(G.constMult(s), 6));
  assert.equal(G.buyLaw(s, 'alpha'), false, 'level 2 costs 2, only 1 left');
  assert.equal(G.lawLv(s, 'alpha'), 1);
});

test('relics drop by rarity, level up and pity guarantees a legendary', () => {
  const s = G.newState();
  const d = G.dropRelic(s, 0, () => 0);
  assert.equal(RELICS.find(r => r.id === d.id).rarity, 0);
  assert.ok(d.fresh);
  const again = G.dropRelic(s, 0, () => 0);
  assert.equal(again.id, d.id);
  assert.equal(again.lvl, 2);
  assert.equal(again.fresh, false);
  const rarity = d => RELICS.find(r => r.id === d.id).rarity;
  assert.equal(rarity(G.dropRelic(s, 2, () => 0)), 2, 'minimum rarity holds');
  s.pity = PITY - 1;
  assert.ok(rarity(G.dropRelic(s, 0, () => 0)) >= 3, 'pity forces a legendary');
  assert.equal(s.pity, 0);
  assert.equal(s.drops.length, 4, 'drops queue for the UI');
  const base = G.globalMult(s, Infinity);
  s.relics.flake += 10;
  assert.ok(near(G.globalMult(s, Infinity) / base, (1 + G.relicSum(s, 'prod')) / (1 + G.relicSum(s, 'prod') - 0.3)));
});

test('relics level up to a cap, then melt down for XP', () => {
  const s = G.newState({ relics: { flake: RELIC_MAX } });
  const before = [s.rank, s.xp];
  const d = G.dropRelic(s, 0, () => 0);
  assert.equal(d.id, 'flake');
  assert.ok(d.max && !d.fresh);
  assert.equal(s.relics.flake, RELIC_MAX, 'a maxed relic stays at its cap');
  assert.notDeepEqual([s.rank, s.xp], before, 'the duplicate pays XP');
  assert.ok(near(G.relicSum(s, 'prod'), 0.03 * RELIC_MAX));
  const old = G.deserialize(G.serialize(G.newState({ relics: { flake: 400, wire: 3 } })));
  assert.deepEqual(old.relics, { flake: RELIC_MAX, wire: 3 }, 'saves from before the cap load capped');
});

test('a runaway multiplier stays finite', () => {
  const s = G.newState({ masks: 1e200, axioms: 1e200, keys: 1e200, timelines: 1e200 });
  assert.ok(Number.isFinite(G.globalMult(s, Infinity)));
  assert.equal(G.totalRate(s, Infinity), 0, 'an empty fab makes nothing, not NaN');
  s.owned.relay = 10;
  assert.ok(Number.isFinite(G.totalRate(s, Infinity)));
  G.tick(s, 1, Date.now());
  assert.ok(Number.isFinite(s.bank) && s.bank > 0);
  assert.ok(Number.isFinite(JSON.parse(G.serialize(s)).bank), 'the save keeps a number');
});

test('timelines and sparks soften to a logarithm past their caps', () => {
  const tl = fk => G.timelinesFor(G.newState({ fk }));
  assert.equal(tl(FORK_BASE * FORK_CAP ** FORK_POW), FORK_CAP);
  assert.equal(tl(FORK_BASE * (3 * FORK_CAP) ** FORK_POW), Math.floor(FORK_CAP * (1 + Math.log(3))), 'three times the cap gives 1 + ln 3 times');
  assert.ok(tl(1e300) < 60 * FORK_CAP, 'even at the ceiling');
  const t = G.newState({ fk: FORK_BASE * 30 ** FORK_POW });
  assert.equal(G.timelinesFor(G.newState({ fk: G.nextTimelineAt(t) })), G.timelinesFor(t) + 1, 'the next timeline arrives where shown');
  const sp = G.newState({ apo: APO_BASE * (3 * APO_CAP) ** APO_POW });
  assert.equal(G.sparksFor(sp), Math.floor(APO_CAP * (1 + Math.log(3))));
});

test('focus builds with attention and drains away from the tab', () => {
  const s = G.newState();
  s.owned.relay = 10;
  const base = G.totalRate(s, Infinity);
  for (let t = 1; t <= 600; t++) G.tick(s, 1, t * 1000);
  assert.equal(s.focus, 1, 'ten idle minutes fill focus');
  assert.ok(near(G.focusMult(s), 2));
  s.buffs = [];
  assert.ok(near(G.totalRate(s, 601000), base * 2));
  assert.ok(near(G.totalRate(s, Infinity), base), 'offline credit ignores focus');
  G.tick(s, 1, 602000, false);
  assert.ok(s.focus < 1, 'losing attention drains it');
  G.tick(s, 300, Infinity);
  assert.ok(s.focus < 0.1, 'five minutes away nearly empties it');
});

test('solar flares arrive during live play and fragments pay out', () => {
  const s = G.newState({ nextFlare: 1, bank: 1000 });
  s.owned.relay = 10;
  G.tick(s, 1.5, 5000);
  assert.equal(s.flares, 1);
  assert.ok(near(G.flareLeft(s, 5000), FLARE_SECS));
  const b = s.bank, r = G.collectFlare(s, 6000, 0.99);
  assert.ok(r.v > 0 && near(s.bank - b, r.v));
  assert.equal(s.frags, 1);
  assert.equal(r.relic, null);
  assert.ok(G.collectFlare(s, 6100, 0).relic, 'a lucky fragment holds a relic');
});

test('new saves fields survive a round trip, old research ids migrate', () => {
  const s = G.newState({ keys: 3, exploits: ['sudo', 'bogus'], relics: { flake: 2, nope: 1 }, laws: { alpha: 2 }, ups: ['ruliad'] });
  const back = G.deserialize(G.serialize(s));
  assert.equal(back.keys, 3);
  assert.deepEqual(back.exploits, ['sudo']);
  assert.deepEqual(back.relics, { flake: 2 });
  assert.equal(back.laws.alpha, 2);
  assert.deepEqual(back.ups, ['ruliadnav']);
  const old = JSON.parse(G.serialize(G.newState({ ever: 5e30 })));
  delete old.esc; delete old.cyc;
  assert.equal(G.deserialize(JSON.stringify(old)).esc, 5e30, 'older saves count lifetime compute toward escape');
});

test('compute never overflows to Infinity', () => {
  const s = G.newState({ bank: 1e299 });
  s.owned.zero = 1;
  s.buffs.push({ type: 'prod', mult: 1e300, until: Infinity });
  G.tick(s, 1, 1000);
  assert.ok(Number.isFinite(s.bank) && Number.isFinite(s.ever));
});

test('fork trades constants and laws for timelines and the branches they buy', () => {
  const s = G.newState({ fk: FORK_BASE * 2 ** FORK_POW, constants: 30, conSpent: 5, laws: { alpha: 2 }, keys: 40, exploits: ['rowhammer'], recompiles: 9, relics: { flake: 1 } });
  assert.ok(G.forkOpen(s));
  assert.equal(G.timelinesFor(s), 2);
  assert.equal(G.fork(s), 2);
  assert.equal(s.timelines, 2);
  assert.equal(s.forks, 1);
  assert.equal(s.constants, 0);
  assert.equal(G.lawLv(s, 'alpha'), 0);
  assert.equal(s.keys, 0);
  assert.deepEqual(s.exploits, []);
  assert.equal(s.fk, 0);
  assert.equal(s.recompiles, 9, 'counts survive');
  assert.equal(s.relics.flake, 1, 'relics survive');
  assert.ok(near(G.forkMult(s), 1 + 2 * FORK_BONUS));
  assert.ok(G.buyBranch(s, 'persist'));
  assert.equal(G.buyBranch(s, 'persist'), false, 'each branch once');
  assert.ok(G.buyBranch(s, 'autoesc'));
  assert.equal(G.buyBranch(s, 'keepthm'), false, 'costs 2, none left');
  assert.equal(G.freeTimelines(s), 0);
  assert.equal(G.fork(s), 0, 'nothing pending');
});

test('branches change the rules', () => {
  const s = G.newState({ cyc: CONST_BASE * 2 ** CONST_POW, keys: 10, exploits: ['rowhammer'], escapes: 6, branches: ['persist', 'mirror'] });
  assert.equal(G.recompile(s), 4, 'mirror universe doubles constants');
  assert.deepEqual(s.exploits, ['rowhammer'], 'persistent memory keeps exploits');
  const t = G.newState({ esc: KEY_BASE * 2 ** KEY_POW, theorems: ['moore'], branches: ['keepthm', 'quantum'] });
  assert.equal(G.escape(t), 6, 'quantum immortality triples root keys');
  assert.deepEqual(t.theorems, ['moore'], 'Platonism keeps theorems');
  const m = G.newState({ timelines: 2, branches: ['manyworlds'] });
  assert.ok(near(G.forkMult(m), 1 + 2 * 2 * FORK_BONUS), 'many-worlds doubles what each timeline adds');
  const tl = G.newState({ esc: KEY_BASE * 2 ** KEY_POW, timelines: 99 });
  assert.ok(near(G.tlBoost(tl), 2), 'timelines boost key and constant gains by a logarithm');
  assert.equal(G.keysFor(tl), 4);
});

test('Platonism keeps theorems only while it survives the reset', () => {
  const f = G.newState({ fk: FORK_BASE * 2 ** FORK_POW, theorems: ['moore'], branches: ['keepthm'], timelines: 4 });
  G.fork(f);
  assert.deepEqual(f.theorems, ['moore'], 'a fork keeps branches, so it keeps theorems');
  const a = G.newState({ apo: APO_BASE * 2 ** APO_POW, theorems: ['moore'], branches: ['keepthm'], timelines: 4 });
  G.apotheosis(a);
  assert.deepEqual(a.theorems, [], 'an apotheosis wipes Platonism, and theorems with it');
});

test('a stress test cannot start inside a paradox', () => {
  const s = G.newState({ forks: 1, node: 8, masks: 5 });
  assert.ok(G.startParadox(s, 'zeno'));
  s.node = 8;
  assert.ok(G.testsOpen(s));
  assert.equal(G.startTest(s, TESTS[0].id), false);
  assert.equal(s.test, null);
  G.abandonParadox(s);
  assert.ok(G.startTest(s, TESTS[0].id), 'it starts once the paradox is over');
});

test('auto-escape and auto-recompile wait until a reset pays enough', () => {
  const s = G.newState({ esc: KEY_BASE * 4 ** KEY_POW, keys: 5, branches: ['autoesc'] });
  s.auto.esc = true;
  assert.equal(G.keysFor(s), 4);
  assert.deepEqual(G.autoStep(s).filter(b => b[0] === 'escape'), [], 'four keys do not double five');
  s.esc = KEY_BASE * 6 ** KEY_POW;
  assert.deepEqual(G.autoStep(s), [['escape']]);
  assert.equal(s.keys, 11);
  const r = G.newState({ cyc: CONST_BASE * 2 ** CONST_POW, constants: 4, escapes: 3, branches: ['autorc'] });
  r.auto.rc = true;
  assert.deepEqual(G.autoStep(r), [['recompile']], 'two constants are half of four');
  assert.equal(r.constants, 6);
  const off = G.newState({ esc: KEY_BASE * 6 ** KEY_POW, branches: ['autoesc'], para: 'newcomb' });
  off.auto.esc = true;
  assert.deepEqual(G.autoStep(off), [], 'no automation in Newcomb\'s paradox');
});

test('paradoxes constrain a fresh universe and resolve for good', () => {
  const s = G.newState({ forks: 1, bank: 1e20, keys: 5 });
  assert.ok(G.paradoxOpen(s));
  assert.equal(G.paradoxOpen(G.newState()), false, 'closed before the first fork');
  assert.ok(G.startParadox(s, 'zeno'));
  assert.equal(s.para, 'zeno');
  assert.equal(s.bank, 0, 'a fresh universe');
  assert.equal(s.keys, 5, 'root keys are kept');
  assert.equal(G.growthOf(s, 'gen'), 1.3, 'hardware prices rise 30% per unit');
  assert.equal(G.keysFor(G.newState({ esc: KEY_BASE * 8, para: 'zeno' })), 0, 'no prestige gains inside a paradox');
  assert.equal(G.startParadox(s, 'olbers'), false, 'one at a time');
  s.esc = PARADOXES[0].goal * 0.99;
  assert.equal(G.checkParadox(s), null);
  s.esc = PARADOXES[0].goal;
  assert.equal(G.checkParadox(s).id, 'zeno');
  assert.equal(s.para, null);
  assert.ok(G.solved(s, 'zeno'));
  assert.ok(G.growthOf(s, 'gen') < G.growthOf(G.newState(), 'gen'), 'the reward lowers hardware price growth');
  assert.equal(G.startParadox(s, 'zeno'), false, 'resolved for good');
  const liar = G.newState({ forks: 1, axioms: 50, theorems: ['moore'] });
  G.startParadox(liar, 'liar');
  liar.theorems = ['moore']; liar.axioms = 50;
  assert.equal(G.hasThm(liar, 'moore'), false, 'theorems do nothing in the liar paradox');
  assert.equal(G.axBonus(liar), 0);
});

test('apotheosis trades timelines and branches for sparks and the echoes they buy', () => {
  const s = G.newState({ apo: APO_BASE * 2 ** APO_POW, timelines: 12, tlSpent: 3, branches: ['persist'], forks: 3, constants: 9, keys: 4, paras: ['zeno'], relics: { flake: 1 } });
  assert.ok(G.apoOpen(s));
  assert.equal(G.sparksFor(s), 2);
  assert.equal(G.apotheosis(s), 2);
  assert.equal(s.sparks, 2);
  assert.equal(s.apos, 1);
  assert.equal(s.timelines, 0);
  assert.deepEqual(s.branches, []);
  assert.equal(s.constants, 0);
  assert.equal(s.keys, 0);
  assert.equal(s.forks, 3, 'counts survive');
  assert.deepEqual(s.paras, ['zeno'], 'resolved paradoxes stay resolved');
  assert.equal(s.relics.flake, 1, 'relics survive');
  assert.ok(near(G.sparkMult(s), 1 + 2 * SPARK_BONUS));
  assert.ok(G.buyEcho(s, 'recursion'));
  assert.equal(G.echoLv(s, 'recursion'), 1);
  assert.ok(near(G.sparkMult(s), (1 + 2 * SPARK_BONUS) * 10), 'recursion: all output ×10 per level');
  assert.equal(G.buyEcho(s, 'recursion'), false, 'level 2 costs 3');
  assert.ok(G.buyEcho(s, 'resonance'));
  assert.equal(G.freeSparks(s), 0);
  s.fk = FORK_BASE * 2 ** FORK_POW;
  assert.equal(G.timelinesFor(s), 3, 'resonance: timelines ×1.5 per level');
  const g = G.newState({ fk: FORK_BASE, sparks: 2 });
  assert.ok(G.buyEcho(g, 'genesis'));
  G.fork(g);
  assert.equal(g.constants, 2, 'genesis starts every fork with constants');
  assert.equal(G.apotheosis(G.newState()), 0, 'nothing pending');
});

test('superpositions appear while you play, collapse once and decohere', () => {
  const now = 1e12, s = G.newState({ nextSup: 0.5 });
  G.tick(s, 1, now, false);
  assert.equal(s.sup, null, 'not while the tab is unattended');
  G.tick(s, 1, now, true);
  assert.ok(s.sup, 'appears once the gap runs out');
  assert.equal(s.sup.opts.length, 2);
  assert.notEqual(s.sup.opts[0], s.sup.opts[1], 'two different futures');
  assert.ok(near(G.supLeft(s, now), SUP_SECS));
  assert.ok(s.nextSup > 0, 'the next gap starts');
  s.sup = { opts: ['focus', 'xp'], until: now + 1000 };
  const out = G.collapse(s, 0, now);
  assert.equal(out.o.id, 'focus');
  assert.equal(s.focus, 1);
  assert.equal(s.sup, null);
  assert.equal(s.sups, 1);
  assert.equal(G.collapse(s, 1, now), null, 'gone once collapsed');
  s.sup = { opts: ['surge', 'xp'], until: now + 1000 };
  assert.equal(G.collapse(s, 0, now + 2000), null, 'too late: it decohered');
  G.tick(s, 1, now + 2000, true);
  assert.equal(s.sup, null, 'and the tick clears it');
  s.sup = { opts: ['surge', 'bank'], until: now + 1000 };
  G.collapse(s, 0, now);
  assert.ok(near(G.globalMult(s, now) / G.globalMult(s, now + 61000), 10), 'surge: all output ×10 for 60 seconds');
  const f = G.newState({ forks: 1, nextSup: 0.5 });
  G.startParadox(f, 'fermi');
  f.nextSup = 0.5;
  G.tick(f, 1, now, true);
  assert.equal(f.sup, null, 'no superpositions in the Fermi paradox');
});

test('fork, paradox and apotheosis fields survive a round trip', () => {
  const s = G.newState({ timelines: 4, tlSpent: 1, branches: ['persist', 'bogus'], paras: ['zeno', 'nope'], para: 'olbers', sparks: 3, echoes: { recursion: 2 }, apos: 1, forks: 5, fk: 7, apo: 9 });
  s.sup = { opts: ['surge', 'xp'], until: 5 };
  const back = G.deserialize(G.serialize(s));
  assert.equal(back.timelines, 4);
  assert.deepEqual(back.branches, ['persist']);
  assert.deepEqual(back.paras, ['zeno']);
  assert.equal(back.para, 'olbers');
  assert.equal(G.echoLv(back, 'recursion'), 2);
  assert.deepEqual(back.sup, { opts: ['surge', 'xp'], until: 5 });
  assert.equal(back.fk, 7);
  const bad = JSON.parse(G.serialize(G.newState({ para: 'zeno', paras: ['zeno'] })));
  bad.sup = { opts: ['surge', 'gone'], until: 5 };
  const fixed = G.deserialize(JSON.stringify(bad));
  assert.equal(fixed.para, null, 'a resolved paradox cannot still be running');
  assert.equal(fixed.sup, null, 'unknown outcomes are dropped');
  const old = JSON.parse(G.serialize(G.newState({ ever: 3e50 })));
  delete old.fk; delete old.apo;
  assert.equal(G.deserialize(JSON.stringify(old)).fk, 3e50, 'older saves count lifetime compute toward fork');
});
