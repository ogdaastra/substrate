import test from 'node:test';
import assert from 'node:assert/strict';
import { ToastQueue, ToastPager, toastLine, EventLog } from '../js/notify.js';

const ach = name => ({ kind: 'ach', names: [name] });
const job = title => ({ title, text: 'done', kind: 'job' });

test('one achievement reads as one line', () => {
  const q = new ToastQueue();
  q.push(ach('Curio'));
  assert.deepEqual(toastLine(q.next()), { title: 'Achievement', text: 'Curio' });
  assert.equal(q.next(), null);
});

test('waiting achievements merge into one line', () => {
  const q = new ToastQueue();
  for (const n of ['Curio', 'Distinguished', 'Thermal runaway']) q.push(ach(n));
  assert.equal(q.size, 1);
  assert.deepEqual(toastLine(q.next()), { title: '3 achievements', text: 'Curio, Distinguished, Thermal runaway' });
});

test('an achievement only merges into the last waiting item', () => {
  const q = new ToastQueue();
  q.push(ach('X')); q.push(job('A')); q.push(ach('Y'));
  assert.equal(q.size, 3);
  assert.deepEqual(toastLine(q.next()), { title: 'Achievement', text: 'X' });
  assert.equal(q.next().title, 'A');
  assert.deepEqual(toastLine(q.next()), { title: 'Achievement', text: 'Y' });
});

test('past its cap the queue drops the oldest waiting item', () => {
  const q = new ToastQueue(4);
  for (let i = 1; i <= 6; i++) q.push(job(`j${i}`));
  assert.equal(q.size, 4);
  assert.equal(q.next().title, 'j3');
});

test('a titled pop-up in the achievement style keeps its own line', () => {
  // Stress tests reuse the achievement style but carry their own title and text.
  const passed = { title: 'Stress test passed', text: 'Air gap. Cooling x2, for good.', kind: 'ach' };
  const q = new ToastQueue();
  q.push(ach('Curio')); q.push(passed); q.push(ach('Distinguished'));
  assert.deepEqual(toastLine(q.next()), { title: 'Achievement', text: 'Curio' });
  assert.deepEqual(toastLine(q.next()), { title: 'Stress test passed', text: 'Air gap. Cooling x2, for good.' });
  assert.deepEqual(toastLine(q.next()), { title: 'Achievement', text: 'Distinguished' });
});

test('toastLine passes other kinds through', () => {
  assert.deepEqual(toastLine({ title: 'Relic: Flake', text: 'Common', kind: 'relic r0' }), { title: 'Relic: Flake', text: 'Common' });
});

test('the event log keeps the newest first, up to its cap', () => {
  const log = new EventLog(3);
  for (const m of ['a', 'b', 'c', 'd']) log.add(m, 1000);
  assert.deepEqual(log.list().map(e => e.msg), ['d', 'c', 'b']);
});

// A hand-cranked clock, so pop-up timing runs instantly and exactly.
function fakeTimer() {
  let now = 0;
  const due = [];
  return {
    setTimeout(fn, ms) { due.push({ at: now + ms, fn }); },
    tick(ms) {
      const end = now + ms;
      for (;;) {
        due.sort((a, b) => a.at - b.at);
        if (!due.length || due[0].at > end) break;
        const d = due.shift();
        now = d.at;
        d.fn();
      }
      now = end;
    },
  };
}
function pager() {
  const timer = fakeTimer(), shown = [], log = [];
  const p = new ToastPager({ timer, show: item => { shown.push(toastLine(item).text); log.push('show'); }, fade: () => log.push('fade'), clear: () => log.push('clear') });
  return { p, timer, shown, log };
}

test('pop-ups show one at a time, the next after a short stay', () => {
  const { p, timer, shown } = pager();
  p.push(job('A')); p.push(job('B'));
  assert.deepEqual(shown, ['done']);
  timer.tick(2099);
  assert.equal(shown.length, 1);
  timer.tick(1);
  assert.equal(shown.length, 2);
});

test('a lone pop-up stays 3.2 seconds, then fades and clears', () => {
  const { p, timer, log } = pager();
  p.push(job('A'));
  timer.tick(3199);
  assert.deepEqual(log, ['show']);
  timer.tick(1);
  assert.deepEqual(log, ['show', 'fade']);
  timer.tick(300);
  assert.deepEqual(log, ['show', 'fade', 'clear']);
  assert.equal(p.showing, false);
});

test('held pop-ups wait for the release, then show merged', () => {
  const { p, timer, shown } = pager();
  p.hold(true);
  p.push(ach('Curio')); p.push(ach('Distinguished'));
  timer.tick(10000);
  assert.deepEqual(shown, []);
  p.hold(false);
  assert.deepEqual(shown, ['Curio, Distinguished']);
});

test('a hold during a pop-up lets it finish, then waits', () => {
  const { p, timer, shown } = pager();
  p.push(job('A')); p.push(job('B'));
  p.hold(true);
  timer.tick(10000);
  assert.equal(shown.length, 1);
  assert.equal(p.showing, false);
  p.hold(false);
  assert.equal(shown.length, 2);
});
