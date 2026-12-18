import test from 'node:test';
import assert from 'node:assert/strict';
import { FOLD_KEY, loadFolds, saveFolds, FX_KEY, loadFx, saveFx } from '../js/prefs.js';

function memStore() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
}

test('folds start empty', () => {
  assert.deepEqual(loadFolds(memStore()), {});
});

test('folds round-trip', () => {
  const store = memStore();
  saveFolds(store, { beyond: true, masks: false });
  assert.deepEqual(loadFolds(store), { beyond: true, masks: false });
});

test('garbage reads as nothing remembered', () => {
  const store = memStore();
  store.setItem(FOLD_KEY, '{oops');
  assert.deepEqual(loadFolds(store), {});
});

test('a blocked store never throws', () => {
  const store = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  assert.deepEqual(loadFolds(store), {});
  assert.doesNotThrow(() => saveFolds(store, { masks: true }));
});

test('effects default to calm', () => {
  assert.equal(loadFx(memStore()), 'calm');
});

test('effects remember full', () => {
  const store = memStore();
  saveFx(store, 'full');
  assert.equal(loadFx(store), 'full');
});

test('unknown effects read as calm', () => {
  const store = memStore();
  store.setItem(FX_KEY, 'loud');
  assert.equal(loadFx(store), 'calm');
});

test('a blocked store reads calm', () => {
  const store = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  assert.equal(loadFx(store), 'calm');
  assert.doesNotThrow(() => saveFx(store, 'full'));
});
