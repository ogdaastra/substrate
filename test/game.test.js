import test from 'node:test';
import assert from 'node:assert/strict';
import { fmt, fmtTime } from '../js/format.js';
import * as G from '../js/game.js';
import { GENERATORS, UPGRADES, nodeName } from '../js/data.js';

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
  assert.ok(Math.abs(before - 1) < 1e-9);
  assert.ok(G.upVisible(s, UPGRADES.find(u => u.id === 'relay.0')));
  assert.ok(G.buyUp(s, 'relay.0'));
  assert.ok(Math.abs(G.totalRate(s, 0) - 2) < 1e-9);
  assert.equal(G.buyUp(s, 'relay.0'), false);
});

test('node shrink keeps photomasks and lifetime only', () => {
  const s = G.newState({ all: 8e10, bank: 5, masks: 0 });
  s.owned.relay = 40;
  assert.equal(G.pendingMasks(s), 2);
  assert.equal(G.shrink(s), 2);
  assert.equal(s.masks, 2);
  assert.equal(s.node, 1);
  assert.equal(s.bank, 0);
  assert.equal(s.owned.relay, 0);
  assert.equal(s.all, 8e10);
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
  assert.ok(Math.abs(s.bank - 100) < 1e-9);
});

test('node names continue past the table', () => {
  assert.equal(nodeName(0), '180 nm');
  assert.equal(nodeName(20), '50 pm');
});
