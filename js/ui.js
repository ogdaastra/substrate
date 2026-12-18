import {
  GENERATORS, UPGRADES, COOLERS, JOBS, PERKS, ACHIEVEMENTS, THEOREMS, TESTS, AXIOM_BASE, AXIOM_BONUS, RANK_BONUS, MOMENTUM_BONUS, COMBO_STEP, COMBO_CAP,
  EXPLOITS, KEY_BASE, LAWS, CONST_BASE, lawCost, RELICS, RARITY, RELIC_MAX, xpNeed, rankTitle, nodeName,
  BRANCHES, PARADOXES, ECHOES, echoCost, FORK_BASE, FORK_CAP, APO_BASE, APO_CAP, OUTCOMES, SUP_SECS,
} from './data.js';
import * as G from './game.js';
import { fmt, fmtTime, count } from './format.js';
import { ToastPager, toastLine, EventLog } from './notify.js';
import { loadFolds, saveFolds } from './prefs.js';

const $ = id => document.getElementById(id);
const UP = Object.fromEntries(UPGRADES.map(u => [u.id, u]));
const OUT = Object.fromEntries(OUTCOMES.map(o => [o.id, o]));
// Progress toward a huge goal reads better on a log scale.
const logFrac = (v, goal) => Math.min(1, Math.max(0, Math.log10(v + 1) / Math.log10(goal)));
const LEFT = ['gens', 'cool'];
const pct = x => `${Math.round(x * 100)}%`;
// The next prestige step, unless it lies past the ceiling of a double, where it can never arrive.
const nextStep = (v, what, since) => (v >= G.CEIL ? `No more ${what}s fit under 10³⁰⁰ FLOP.` : `Next ${what} at ${fmt(v, 'FLOP')} computed since your last ${since}.`);
const set = (id, v) => { const el = $(id); if (el.textContent !== v) el.textContent = v; };
const tip = (id, v) => { const el = $(id); if (el.title !== v) el.title = v; };
// A prestige fold's note: +3 axioms.
const plus = (n, unit) => `+${count(n)} ${unit}${n === 1 ? '' : 's'}`;
const NO_NOTE = { note: '', dot: false };
// localStorage itself can throw when storage is blocked.
const store = () => { try { return localStorage; } catch { return null; } };

const REWARD = {
  mult: (j, lv) => `All output +${pct(j.amount)} per completion. Now +${pct(j.amount * lv)}.`,
  cool: (j, lv) => `All cooling +${pct(j.amount)} per completion. Now +${pct(j.amount * lv)}.`,
  click: (j, lv) => `Manual execution +${pct(j.amount)} per completion. Now +${pct(j.amount * lv)}.`,
  payout: j => `Pays ${j.amount}× its size in FLOP when it finishes.`,
  mask: () => 'Each completion grants a photomask.',
  axiom: (j, lv) => `Each completion grants an axiom. ${lv} so far.`,
};

// What a relic does at a given level.
const RELIC_FX = {
  prod: v => `All output +${pct(v)}`, click: v => `Manual execution +${pct(v)}`, cool: v => `All cooling +${pct(v)}`,
  dir: v => `Directive rewards +${pct(v)}`, mo: v => `Momentum fills ${pct(v)} faster`, ray: v => `Cosmic rays ${pct(v)} more often`,
  job: v => `Workloads progress ${pct(v)} faster`, offline: v => `Offline earnings cap +${v}h`, mask: v => `Photomasks gained +${pct(v)}`,
  crit: v => `Critical chance +${(v * 100).toFixed(1)} points`, od: v => `Overdrive +${v}s`, luck: v => `Relics drop ${pct(v)} more often`,
  ax: v => `Axioms gained +${pct(v)}`, focus: v => `Focus builds ${pct(v)} faster`, key: v => `Root keys gained +${pct(v)}`,
  flare: v => `Flare fragments pay +${pct(v)}`, tl: v => `Timelines gained +${pct(v)}`, spark: v => `Sparks gained +${pct(v)}`,
};
export const relicFx = (r, lvl) => RELIC_FX[r.kind](+(r.per * lvl).toPrecision(4));

// Shared row markup for anything bought in quantity: hardware and cooling.
const rowHTML = (cls, x, i, color) => `
  <li><button class="gen ${cls}" data-id="${x.id}" style="--c:${color}">
    <span class="tier" aria-hidden="true">${i + 1}</span>
    <span class="gen-main">
      <span class="gen-name">${x.name}</span>
      <span class="gen-blurb">${x.blurb}</span>
      <span class="gen-meta"><span class="gen-cost"></span><span class="gen-prod"></span></span>
    </span>
    <span class="gen-owned">0</span>
    <span class="gen-bar" aria-hidden="true"><span></span></span>
  </button></li>`;
const rowRefs = (sel, list) => [...document.querySelectorAll(sel)].map((el, i) => ({
  el, li: el.parentElement, x: list[i],
  cost: el.querySelector('.gen-cost'), prod: el.querySelector('.gen-prod'), owned: el.querySelector('.gen-owned'), bar: el.querySelector('.gen-bar span'),
}));
const COOL_COLORS = ['#9FB4FF', '#7FC8FF', '#5EE0D6', '#62C9F0', '#8AA8FF', '#B39BFF', '#D6E4FF', '#FFFFFF',
  '#A8F0FF', '#C8B8FF', '#8CF0D8', '#E6F4FF', '#FFC8F0', '#FFE8B0'];

export class UI {
  constructor(state, hooks) {
    this.s = state; this.h = hooks; this.amt = 1; this.upKey = null; this.upEls = []; this.jobKey = null; this.perkKey = null;
    this.left = 'gens'; this.right = 'res'; this.splashes = []; this.splashOn = false; this.seenRelics = Object.keys(state.relics).length;
    this.hold = false; this.events = new EventLog(40);
    // Prestige folds: which the player left open, which have appeared this session, which are new to them.
    this.foldEls = [...document.querySelectorAll('details.fold')];
    this.foldPrefs = loadFolds(store()); this.foldSeen = new Set(); this.fresh = new Set(); this.foldsReady = false;
    this.pager = new ToastPager({
      show: item => {
        const { title, text } = toastLine(item), t = document.createElement('div');
        t.className = `toast ${item.kind || ''}`;
        t.append(Object.assign(document.createElement('strong'), { textContent: title }), Object.assign(document.createElement('span'), { textContent: text }));
        $('toasts').replaceChildren(t);
      },
      fade: () => $('toasts').firstElementChild?.classList.add('out'),
      clear: () => $('toasts').replaceChildren(),
    });
    $('gens').innerHTML = GENERATORS.map((g, i) => rowHTML('', g, i, g.color)).join('') + '<li class="mystery" id="mystery"></li>';
    $('coolers').innerHTML = COOLERS.map((k, i) => rowHTML('cooler', k, i, COOL_COLORS[i])).join('') + '<li class="mystery" id="coolMystery"></li>';
    this.rows = rowRefs('#gens .gen', GENERATORS);
    this.coolRows = rowRefs('#coolers .gen', COOLERS);
    this.rowById = Object.fromEntries([...this.rows, ...this.coolRows].map(r => [r.x.id, r]));
    this.bind();
    this.select('gens');
  }

  setState(s) {
    this.s = s; this.seenRelics = Object.keys(s.relics).length;
    this.upKey = this.jobKey = this.perkKey = this.thmKey = this.testKey = this.exKey = this.lawKey = this.brKey = this.paraKey = this.echoKey = this.supKey = null;
  }

  // While a cinematic plays, splashes and toasts wait their turn.
  setHold(on) {
    this.hold = on;
    this.pager.hold(on);
    if (!on && !this.splashOn && this.splashes.length) this.nextSplash();
  }

  // Desktop shows one section per side panel; phones show one section in total.
  select(sec) {
    if (LEFT.includes(sec)) { this.left = sec; this.side = 'left'; } else { this.right = sec; this.side = 'right'; }
    if (sec === 'prestige') this.fresh.clear();
    const app = document.querySelector('.app');
    app.dataset.side = this.side;
    for (const el of document.querySelectorAll('.sec')) el.classList.toggle('on', el.dataset.sec === (LEFT.includes(el.dataset.sec) ? this.left : this.right));
    for (const b of document.querySelectorAll('.subtabs button')) b.setAttribute('aria-pressed', b.dataset.sec === this.left || b.dataset.sec === this.right);
    const active = this.side === 'left' ? this.left : this.right;
    for (const b of $('tabs').children) b.setAttribute('aria-pressed', b.dataset.sec === active);
    if (this.s) this.update(Date.now());
  }

  bind() {
    const h = this.h;
    $('gens').addEventListener('click', e => { const b = e.target.closest('.gen'); if (b) h.buyGen(b.dataset.id, this.amt); });
    $('coolers').addEventListener('click', e => { const b = e.target.closest('.gen'); if (b) h.buyCooler(b.dataset.id, this.amt); });
    $('buyAmt').addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      this.amt = b.dataset.amt === 'max' ? 'max' : +b.dataset.amt;
      for (const x of $('buyAmt').children) x.setAttribute('aria-pressed', x === b);
      h.ui();
      this.update(Date.now());
    });
    for (const nav of [$('tabs'), ...document.querySelectorAll('.subtabs')]) {
      nav.addEventListener('click', e => { const b = e.target.closest('button[data-sec]'); if (b) { this.select(b.dataset.sec); h.ui(); } });
    }
    // Only the player's own clicks are remembered; folds opened by the game fire no click.
    for (const d of this.foldEls) d.firstElementChild.addEventListener('click', () => {
      const k = d.dataset.fold;
      this.foldPrefs[k] = !d.open; this.fresh.delete(k);
      saveFolds(store(), this.foldPrefs);
    });
    $('ups').addEventListener('click', e => { const b = e.target.closest('.up'); if (b) h.buyUp(b.dataset.id); });
    $('jobs').addEventListener('click', e => { const b = e.target.closest('.job-toggle'); if (b) h.toggleJob(b.dataset.id); });
    $('perks').addEventListener('click', e => { const b = e.target.closest('.perk'); if (b) h.buyPerk(b.dataset.id); });
    $('theorems').addEventListener('click', e => { const b = e.target.closest('.perk'); if (b) h.buyTheorem(b.dataset.id); });
    $('exploits').addEventListener('click', e => { const b = e.target.closest('.perk'); if (b) h.buyExploit(b.dataset.id); });
    $('laws').addEventListener('click', e => { const b = e.target.closest('.perk'); if (b) h.buyLaw(b.dataset.id); });
    $('branches').addEventListener('click', e => { const b = e.target.closest('.perk'); if (b) h.buyBranch(b.dataset.id); });
    $('echoes').addEventListener('click', e => { const b = e.target.closest('.perk'); if (b) h.buyEcho(b.dataset.id); });
    $('paradoxes').addEventListener('click', e => { const b = e.target.closest('[data-para]'); if (b) h.paradox(b.dataset.para); });
    $('forkBtn').addEventListener('click', () => h.fork());
    $('apoBtn').addEventListener('click', () => h.apotheosis());
    $('autoEsc').addEventListener('change', e => h.setAuto('esc', e.target.checked));
    $('autoRc').addEventListener('change', e => h.setAuto('rc', e.target.checked));
    $('supOpts').addEventListener('click', e => { const b = e.target.closest('.sup-opt'); if (b) h.collapse(+b.dataset.i); });
    $('escapeBtn').addEventListener('click', () => h.escape());
    $('recompileBtn').addEventListener('click', () => h.recompile());
    $('autoPar').addEventListener('change', e => h.setAuto('paradigm', e.target.checked));
    $('relicBtn').addEventListener('click', () => { this.seenRelics = Object.keys(this.s.relics).length; this.fillRelics(); $('relicDlg').showModal(); h.ui(); });
    $('tests').addEventListener('click', e => { const b = e.target.closest('[data-test]'); if (b) h.test(b.dataset.test); });
    $('paradigmBtn').addEventListener('click', () => h.paradigm());
    $('autoShrink').addEventListener('change', e => h.setAuto('shrink', e.target.checked));
    $('alloc').addEventListener('input', e => h.setAlloc(+e.target.value));
    $('clock').addEventListener('input', e => h.setClock(+e.target.value));
    $('autoFab').addEventListener('change', e => h.setAuto('fab', e.target.checked));
    $('autoRes').addEventListener('change', e => h.setAuto('res', e.target.checked));
    $('shrinkBtn').addEventListener('click', () => h.shrink());
    $('muteBtn').addEventListener('click', () => h.toggleMute());
    $('vol').addEventListener('input', e => h.setVol(+e.target.value));
    $('fxSeg').addEventListener('click', e => { const b = e.target.closest('button[data-fx]'); if (b) h.setFx(b.dataset.fx); });
    $('statsBtn').addEventListener('click', () => { this.fillStats(); $('stats').showModal(); h.ui(); });
    $('achBtn').addEventListener('click', () => { this.fillAch(); $('achDlg').showModal(); h.ui(); });
    $('exportBtn').addEventListener('click', () => { $('saveText').value = h.exportSave(); $('saveText').select(); });
    $('importBtn').addEventListener('click', () => h.importSave($('saveText').value.trim()));
    $('resetBtn').addEventListener('click', () => h.reset());
    $('dirSkip').addEventListener('click', () => h.skipDir());
  }

  // Effects segmented control: Calm or Full.
  setFx(fx) {
    for (const b of $('fxSeg').children) b.setAttribute('aria-pressed', b.dataset.fx === fx);
  }

  setSound(muted, vol) {
    $('muteBtn').setAttribute('aria-pressed', muted);
    $('muteBtn').setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
    $('vol').value = vol;
    $('volOut').textContent = pct(vol);
  }

  flash(id) {
    const el = this.rowById[id]?.el;
    if (!el) return;
    el.classList.remove('bought'); void el.offsetWidth; el.classList.add('bought');
  }

  // Called every frame: the headline numbers stay smooth.
  readout(now, hand) {
    const s = this.s, b = fmt(s.bank, 'FLOP'), cut = b.lastIndexOf(' ');
    const num = b.slice(0, cut), unit = b.slice(cut + 1);
    if (num !== this.lastNum) { this.lastNum = num; $('bankNum').textContent = num; }
    if (unit !== this.lastUnit) { this.lastUnit = unit; $('bankUnit').textContent = unit; }
    const passive = G.totalRate(s, now), total = passive + hand;
    const rate = fmt(total, 'FLOP/s'), handTxt = hand > Math.max(0.05, total * 0.005) ? `${fmt(hand, 'FLOP/s')} by hand` : '';
    if (rate !== this.lastRate) { this.lastRate = rate; $('rate').textContent = rate; }
    if (handTxt !== this.lastHand) { this.lastHand = handTxt; $('handRate').textContent = handTxt; }
  }

  rowsUpdate(kind, rows, owned, visible, info) {
    const s = this.s, r0 = G.growthOf(s, kind);
    let mystery = null;
    rows.forEach((r, i) => {
      const { x } = r, n0 = owned[x.id];
      const vis = visible(x, i);
      r.li.hidden = !vis;
      if (!vis) { mystery ??= x; return; }
      const n = this.amt === 'max' ? Math.max(1, G.maxAffordable(x.base, n0, s.bank, r0)) : this.amt;
      const cost = G.costOf(x.base, n0, n, r0), lock = G.blocked(s, kind, x.id);
      r.el.classList.toggle('cant', cost > s.bank || lock);
      r.el.classList.toggle('locked', lock);
      r.bar.style.transform = `scaleX(${lock ? 0 : Math.min(1, s.bank / cost)})`;
      r.cost.textContent = lock ? 'Locked by stress test' : `×${n} for ${fmt(cost, 'FLOP')}`;
      r.prod.textContent = info(x, n0);
      r.owned.textContent = count(n0);
    });
    return mystery;
  }

  update(now) {
    const s = this.s, gm = G.globalMult(s, now), th = G.thermal(s);
    $('node').textContent = `Process node ${nodeName(s.node)}`;
    const share = G.jobShare(s);
    $('jobRate').textContent = share ? `${pct(share)} to workloads` : '';

    {
      const m = this.rowsUpdate('gen', this.rows, s.owned, (g, i) => G.genVisible(s, g, i), (g, n) => {
        const each = g.rate * G.genMult(s, g) * gm * th.factor, heat = g.heat * s.clock ** 2;
        return n ? `${fmt(each * n, 'FLOP/s')} · ${fmt(heat * n, 'W')}` : `+${fmt(each, 'FLOP/s')} · ${fmt(heat, 'W')} each`;
      });
      $('mystery').hidden = !m;
      if (m) $('mystery').textContent = `Undiscovered architecture. Reveals after ${fmt(m.base * 0.4, 'FLOP')} computed this run.`;
      const cm = G.coolMult(s);
      const k = this.rowsUpdate('cool', this.coolRows, s.cooled, (x, i) => G.coolerVisible(s, x, i), (x, n) =>
        n ? `Removes ${fmt(x.cool * cm * n, 'W')}` : `Removes ${fmt(x.cool * cm, 'W')} each`);
      $('coolMystery').hidden = !k;
      if (k) $('coolMystery').textContent = `Undiscovered cooling. Reveals after ${fmt(k.base * 0.3, 'FLOP')} computed this run.`;
    }

    // Research
    const avail = UPGRADES.filter(u => G.upVisible(s, u)).sort((a, b) => a.cost - b.cost);
    const frozen = G.blocked(s, 'up');
    const key = avail.map(u => u.id).join() + frozen + G.passed(s, 'frozen');
    if (key !== this.upKey) {
      this.upKey = key;
      $('ups').innerHTML = (frozen ? '<li class="empty">Research is frozen until you pass or abandon this stress test.</li>' : '') + (avail.length
        ? avail.map(u => `<li><button class="up k-${u.kind}" data-id="${u.id}"><span class="up-top"><span>${u.name}</span><span class="up-cost">${fmt(G.upCost(s, u), 'FLOP')}</span></span><span class="up-desc">${u.desc}</span></button></li>`).join('')
        : '<li class="empty">New research appears as your fab grows.</li>');
      this.upEls = [...$('ups').querySelectorAll('.up')].map(el => [el, UP[el.dataset.id]]);
    }
    let ready = 0;
    for (const [el, u] of this.upEls) { const can = !frozen && s.bank >= G.upCost(s, u); el.classList.toggle('can', can); ready += can; }
    $('researched').textContent = s.ups.length ? `${s.ups.length} of ${UPGRADES.length} researched` : '';

    // Workloads
    const vis = JOBS.filter(j => G.jobVisible(s, j)), next = JOBS.find(j => !G.jobVisible(s, j));
    const jkey = vis.map(j => j.id).join() + '|' + s.jobs.active.join() + '|' + vis.map(j => s.jobs.level[j.id]).join();
    if (jkey !== this.jobKey) {
      this.jobKey = jkey;
      $('jobs').innerHTML = vis.map(j => {
        const on = s.jobs.active.includes(j.id), lv = s.jobs.level[j.id];
        return `<li class="job${on ? ' on' : ''}" data-id="${j.id}">
          <div class="job-top"><span class="job-name">${j.name}</span><span class="job-lvl">${lv ? `Level ${lv}` : 'New'}</span></div>
          <p class="job-blurb">${j.blurb}</p>
          <p class="job-reward">${REWARD[j.reward](j, lv)}</p>
          <div class="job-bar"><span></span></div>
          <div class="job-meta"><span class="job-prog"></span><span class="job-eta"></span></div>
          <button class="job-toggle" data-id="${j.id}" aria-pressed="${on}">${on ? 'Running. Stop' : 'Run'}</button>
        </li>`;
      }).join('') + (next ? `<li class="mystery">Next workload unlocks after ${fmt(next.unlock, 'FLOP')} computed this run.</li>` : '');
      this.jobEls = [...$('jobs').querySelectorAll('.job')].map(el => ({
        el, j: JOBS.find(j => j.id === el.dataset.id), bar: el.querySelector('.job-bar span'), prog: el.querySelector('.job-prog'), eta: el.querySelector('.job-eta'),
      }));
    }
    const per = share ? G.totalRate(s, now) * share / s.jobs.active.length : 0;
    for (const r of this.jobEls) {
      const size = G.jobSize(s, r.j), p = s.jobs.progress[r.j.id], on = s.jobs.active.includes(r.j.id);
      r.bar.style.transform = `scaleX(${Math.min(1, p / size)})`;
      r.prog.textContent = `${fmt(p)} / ${fmt(size, 'FLOP')}`;
      r.eta.textContent = on && per > 0 ? `${fmtTime((size - p) / per)} left` : on ? 'Stalled' : 'Idle';
    }
    $('alloc').value = s.jobs.alloc;
    $('allocOut').textContent = pct(s.jobs.alloc);
    const slots = G.jobSlots(s);
    $('slots').textContent = `${slots} workload slot${slots > 1 ? 's' : ''}. ${s.jobs.active.length ? `${pct(share)} of output goes to workloads.` : 'Nothing running, so all output goes to your bank.'}`;
    const idle = !G.inTest(s, 'airgap') && vis.length > 0 && s.jobs.active.length < Math.min(slots, vis.length);

    // Photomasks, perks, automation
    const p = G.pendingMasks(s), free = G.freeMasks(s), total = G.totalMasks(s);
    $('masks').textContent = `${total} (${free} unspent)`;
    $('maskBonus').textContent = `+${pct(free * G.maskBonus(s))}`;
    $('pending').textContent = p;
    $('shrinkBtn').disabled = p < 1;
    $('shrinkBtn').textContent = `Shrink to ${nodeName(s.node + 1)}`;
    $('shrinkNote').textContent = `Next photomask at ${fmt(G.nextMaskAt(s), 'FLOP')} computed in total.`;
    const pkey = s.perks.join() + '|' + free;
    if (pkey !== this.perkKey) {
      this.perkKey = pkey;
      $('perks').innerHTML = PERKS.map(k => {
        const own = s.perks.includes(k.id), can = !own && free >= k.cost;
        return `<li><button class="perk${own ? ' own' : can ? ' can' : ''}" data-id="${k.id}"${own ? ' aria-disabled="true"' : ''}>
          <span class="up-top"><span>${k.name}</span><span class="perk-cost">${own ? 'Installed' : `${k.cost} mask${k.cost > 1 ? 's' : ''}`}</span></span>
          <span class="up-desc">${k.desc}</span></button></li>`;
      }).join('');
    }
    const af = s.perks.includes('autofab'), ar = s.perks.includes('autores'), as = G.autoShrinkOpen(s), ap = G.hasEx(s, 'kernel');
    $('autos').hidden = !af && !ar && !as && !ap;
    $('autoFabRow').hidden = !af; $('autoResRow').hidden = !ar; $('autoShrinkRow').hidden = !as; $('autoParRow').hidden = !ap;
    $('autoFab').checked = s.auto.fab; $('autoRes').checked = s.auto.res; $('autoShrink').checked = s.auto.shrink; $('autoPar').checked = s.auto.paradigm;

    const theory = this.theory(now), root = this.root(), beyond = this.beyond();
    const perkReady = PERKS.some(k => !s.perks.includes(k.id) && free >= k.cost);

    // Thermals
    const load = th.load;
    $('thPct').textContent = pct(load);
    $('thFill').style.transform = `scaleX(${Math.min(1, load / 1.5)})`;
    tip('thermal', `Heat ${fmt(th.heat, 'W')} · Cooling ${fmt(th.cooling, 'W')}`);
    const state = th.throttle < 1 ? `Throttled to ${pct(th.throttle)}` : load > 0.85 ? 'Running warm' : 'Nominal';
    $('thState').textContent = state;
    $('thermal').dataset.state = th.throttle < 1 ? 'hot' : load > 0.85 ? 'warm' : 'ok';
    $('clock').max = G.clockMax(s);
    if (document.activeElement !== $('clock')) $('clock').value = s.clock;
    $('clockOut').textContent = `${s.clock.toFixed(2)}×`;
    const coolBuyable = !G.blocked(s, 'cool') && COOLERS.some((k, i) => G.coolerVisible(s, k, i) && G.costOf(k.base, s.cooled[k.id]) <= s.bank);

    this.badge('res', ready > 0);
    this.badge('jobs', idle);
    this.badge('cool', th.throttle < 1 && coolBuyable);
    this.badge('prestige', this.syncFolds({ beyond, root, theory, masks: { note: p >= 1 ? plus(p, 'photomask') : '', dot: perkReady } }));
    $('achCount').textContent = `${s.ach.length}/${ACHIEVEMENTS.length}`;
    const found = Object.keys(s.relics).length;
    $('relicCount').textContent = `${found}/${RELICS.length}`;
    $('relicBtn').hidden = found === 0;
    this.badge('relics', found > (this.seenRelics ?? found));

    const t = TESTS.find(x => x.id === s.test);
    const fl = G.flareLeft(s, now);
    const px = PARADOXES.find(x => x.id === s.para);
    const bk = (t ? `<span class="buff test">Stress test: ${t.name}, ${pct(Math.min(1, s.run / t.goal))} of goal</span>` : '')
      + (px ? `<span class="buff para">${px.name}: ${fmt(s.esc)} of ${fmt(px.goal, 'FLOP')}</span>` : '')
      + (fl > 0 ? `<span class="buff flare">Solar flare, ${Math.ceil(fl)}s</span>` : '')
      + s.buffs.filter(b => b.until > now && !b.hide).map(b => `<span class="buff${b.od ? ' od' : ''}">${b.name} ×${b.mult}, ${Math.ceil((b.until - now) / 1000)}s</span>`).join('');
    if (bk !== this.lastBuffs) { this.lastBuffs = bk; $('buffs').innerHTML = bk; }
    this.engage(now);
  }

  // Rank, directive and momentum HUD.
  engage(now) {
    const s = this.s, need = xpNeed(s.rank);
    set('rankNum', `Rank ${s.rank}`);
    set('rankTitle', rankTitle(s.rank));
    $('xpFill').style.transform = `scaleX(${Math.min(1, s.xp / need)})`;
    $('rank').title = `Engineer rank ${s.rank}: +${pct(s.rank * RANK_BONUS)} output. ${Math.floor(s.xp)} of ${need} XP to the next rank.`;

    const d = s.dir;
    $('dir').hidden = !d;
    if (d) {
      set('dirText', d.text);
      set('dirNum', G.dirCount(s, d, now));
      $('dirFill').style.transform = `scaleX(${G.dirProgress(s, d, now)})`;
      const left = 5 - (s.streak % 5);
      set('dirStreak', s.streak ? `Streak ${s.streak}` : '');
      tip('dir', `Reward +${fmt(G.dirReward(s, d), 'FLOP')} and ${G.dirXP(s)} XP. `
        + (s.streak ? `Streak ${s.streak}, ×${G.streakMult(s).toFixed(2)}: ${left === 1 ? 'the next one fires overdrive' : `${left} more fire overdrive`}.` : 'Five in a row fire overdrive.'));
    }

    const od = G.overdriveLeft(s, now), mom = $('mom');
    mom.classList.toggle('od', od > 0);
    document.body.classList.toggle('overdrive', od > 0);
    set('momLabel', od > 0 ? 'Overdrive' : 'Momentum');
    $('momFill').style.transform = `scaleX(${od > 0 ? Math.min(1, od / G.odSecs(s)) : s.mo})`;
    set('momVal', od > 0 ? `×${G.odMult(s)} · ${Math.ceil(od)}s` : `×${(1 + MOMENTUM_BONUS * s.mo).toFixed(2)}`);

    const full = s.focus >= 0.999, foc = $('focus');
    foc.classList.toggle('full', full);
    $('focusFill').style.transform = `scaleX(${s.focus / 1})`;
    set('focusLabel', full ? 'Full focus' : 'Focus');
    set('focusVal', `×${G.focusMult(s).toFixed(2)}`);

    // Superposition: two outcomes, a countdown, and a choice.
    const sup = s.sup, left = G.supLeft(s, now);
    $('sup').hidden = !sup || left <= 0;
    if (sup && left > 0) {
      const key = sup.opts.join();
      if (key !== this.supKey) {
        this.supKey = key;
        $('supOpts').innerHTML = sup.opts.map((id, i) => `<button class="sup-opt" data-i="${i}"><b>${OUT[id].name}</b><span>${OUT[id].desc}</span></button>`)
          .join('<span class="sup-or" aria-hidden="true">or</span>');
      }
      set('supTime', `${Math.ceil(left)}s`);
      $('supFill').style.transform = `scaleX(${left / SUP_SECS})`;
    } else this.supKey = null;
  }

  // Combo counter over the chip. It fades once the chain breaks.
  combo(n, crit) {
    const el = $('combo');
    clearTimeout(this.comboT);
    if (n < 3 && !crit) { el.classList.remove('on'); return; }
    if (n >= 3) {
      set('comboN', `×${n}`);
      set('comboX', `combo +${pct(Math.min(n, COMBO_CAP) * COMBO_STEP)}`);
    }
    el.dataset.tier = n >= 50 ? 3 : n >= 25 ? 2 : n >= 10 ? 1 : 0;
    el.classList.toggle('crit', !!crit);
    el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop', 'on');
    this.comboT = setTimeout(() => el.classList.remove('on'), 650);
  }

  // Big centre-stage announcements, one at a time.
  splash(title, sub, kind = '', color = '') {
    this.splashes.push([title, sub, kind, color]);
    if (this.splashes.length > 3) this.splashes.shift();
    if (!this.splashOn && !this.hold) this.nextSplash();
  }

  nextSplash() {
    const el = $('splash'), next = this.hold ? null : this.splashes.shift();
    if (!next) { this.splashOn = false; el.className = 'splash'; return; }
    this.splashOn = true;
    const [title, sub, kind, color] = next;
    el.style.setProperty('--c', color || '#5EE0D6');
    el.replaceChildren(Object.assign(document.createElement('b'), { textContent: title }), Object.assign(document.createElement('span'), { textContent: sub }));
    el.className = `splash ${kind}`;
    void el.offsetWidth;
    el.classList.add('on');
    setTimeout(() => this.nextSplash(), 2300);
  }

  // A completed directive: the card flashes and the payout rises off it.
  dirDone(r) {
    const el = $('dir');
    el.classList.remove('done'); void el.offsetWidth; el.classList.add('done');
    const b = el.getBoundingClientRect(), f = document.createElement('span');
    f.className = 'float dir-float';
    f.textContent = `+${fmt(r.reward, 'FLOP')}`;
    f.style.left = `${b.left + b.width / 2}px`; f.style.top = `${b.top}px`;
    f.addEventListener('animationend', () => f.remove());
    $('floats').append(f);
  }

  // Paradigm shift, theorems and stress tests. Returns the fold's note and dot.
  theory() {
    const s = this.s, open = G.theoryOpen(s);
    this.fold('theory').hidden = !open;
    if (!open) return NO_NOTE;
    const p = G.pendingAxioms(s), free = G.freeAxioms(s);
    $('axioms').textContent = `${s.axioms} (${free} unspent)`;
    $('axBonus').textContent = `+${pct(s.axioms * AXIOM_BONUS)}`;
    $('axPending').textContent = p;
    $('paradigmBtn').disabled = p < 1;
    $('paradigmNote').textContent = p < 1
      ? `The first axiom needs ${fmt(AXIOM_BASE, 'FLOP')} computed in this paradigm. You are at ${fmt(s.all, 'FLOP')}.`
      : `Next axiom at ${fmt(G.nextAxiomAt(s), 'FLOP')} computed in this paradigm.`;
    const tkey = s.theorems.join() + '|' + free;
    if (tkey !== this.thmKey) {
      this.thmKey = tkey;
      $('theorems').innerHTML = THEOREMS.map(t => {
        const own = s.theorems.includes(t.id), can = !own && free >= t.cost;
        return `<li><button class="perk thm${own ? ' own' : can ? ' can' : ''}" data-id="${t.id}"${own ? ' aria-disabled="true"' : ''}>
          <span class="up-top"><span>${t.name}</span><span class="perk-cost">${own ? 'Proven' : `${t.cost} axiom${t.cost > 1 ? 's' : ''}`}</span></span>
          <span class="up-desc">${t.desc}</span></button></li>`;
      }).join('');
    }
    const testsOpen = G.testsOpen(s);
    $('testIntro').textContent = testsOpen
      ? 'Restart the run under a hard constraint. Reach the goal in that run to pass, lift the constraint and earn a permanent reward. If photomasks are waiting, starting a test shrinks first.'
      : `Stress tests open at the ${nodeName(5)} node.`;
    const skey = testsOpen + '|' + s.tests.join() + '|' + s.test + '|' + s.para;
    if (skey !== this.testKey) {
      this.testKey = skey;
      $('tests').innerHTML = testsOpen ? TESTS.map(t => {
        const done = s.tests.includes(t.id), on = s.test === t.id;
        const action = done ? '<span class="test-pass">Passed</span>'
          : on ? `<button class="job-toggle" data-test="abandon" aria-pressed="true">Abandon</button>`
          : `<button class="job-toggle" data-test="${t.id}"${s.test || s.para ? ' disabled' : ''}>Start</button>`;
        return `<li class="job test${on ? ' on' : ''}${done ? ' done' : ''}">
          <div class="job-top"><span class="job-name">${t.name}</span><span class="job-lvl">Goal ${fmt(t.goal, 'FLOP')}</span></div>
          <p class="job-blurb">${t.desc}</p>
          <p class="job-reward">Reward: ${t.reward}.</p>
          ${on ? '<div class="job-bar"><span id="testBar"></span></div>' : ''}
          ${action}
        </li>`;
      }).join('') : '';
    }
    const t = TESTS.find(x => x.id === s.test);
    if (t && $('testBar')) $('testBar').style.transform = `scaleX(${Math.min(1, s.run / t.goal)})`;
    const thmReady = THEOREMS.some(x => !s.theorems.includes(x.id) && free >= x.cost);
    return { note: p >= 1 ? plus(p, 'axiom') : '', dot: thmReady };
  }

  // Escape and recompile, exploits and laws. Returns the fold's note and dot.
  root() {
    const s = this.s, open = s.escapes > 0 || s.recompiles > 0 || s.esc >= KEY_BASE / 1e4;
    this.fold('root').hidden = !open;
    if (!open) return NO_NOTE;
    const p = G.keysFor(s), free = G.freeKeys(s);
    $('autoEscRow').hidden = !G.hasBr(s, 'autoesc'); $('autoEsc').checked = s.auto.esc;
    $('autoRcRow').hidden = !G.hasBr(s, 'autorc'); $('autoRc').checked = s.auto.rc;
    $('keys').textContent = `${count(s.keys)} (${count(free)} unspent)`;
    $('keyBonus').textContent = `×${fmt(G.rootMult(s))}`;
    $('keyPending').textContent = count(p);
    $('escapeBtn').disabled = p < 1 || !!s.test;
    $('escapeNote').textContent = s.test ? 'Finish or abandon the stress test before you escape.' : s.para ? 'Resolve or abandon the paradox before you escape.' : p < 1
      ? `The first root key needs ${fmt(KEY_BASE, 'FLOP')} computed since your last escape. You are at ${fmt(s.esc, 'FLOP')}.`
      : `${nextStep(G.nextKeyAt(s), 'root key', 'escape')}${p >= G.keyCap(s) ? ` Past ${G.keyCap(s)} keys, gains slow to the square root.` : ''}`;
    const xkey = s.exploits.join() + '|' + free;
    if (xkey !== this.exKey) {
      this.exKey = xkey;
      $('exploits').innerHTML = EXPLOITS.map(x => {
        const own = s.exploits.includes(x.id), can = !own && free >= x.cost;
        return `<li><button class="perk exp${own ? ' own' : can ? ' can' : ''}" data-id="${x.id}"${own ? ' aria-disabled="true"' : ''}>
          <span class="up-top"><span>${x.name}</span><span class="perk-cost">${own ? 'Running' : `${x.cost} key${x.cost > 1 ? 's' : ''}`}</span></span>
          <span class="up-desc">${x.desc}</span></button></li>`;
      }).join('');
    }
    const exReady = EXPLOITS.some(x => !s.exploits.includes(x.id) && free >= x.cost);

    const cos = G.recompileOpen(s);
    $('cosmos').hidden = !cos;
    let lawReady = false, c = 0;
    if (cos) {
      c = G.constantsFor(s);
      const cf = G.freeConstants(s);
      $('consts').textContent = `${count(s.constants)} (${count(cf)} unspent)`;
      $('constBonus').textContent = `×${fmt(G.constMult(s))}`;
      $('constPending').textContent = count(c);
      $('recompileBtn').disabled = c < 1 || !!s.test;
      $('recompileNote').textContent = s.para ? 'Resolve or abandon the paradox before you recompile.' : c < 1
        ? `The first constant needs ${fmt(CONST_BASE, 'FLOP')} computed since your last recompile. You are at ${fmt(s.cyc, 'FLOP')}.`
        : nextStep(G.nextConstAt(s), 'constant', 'recompile');
      const lkey = JSON.stringify(s.laws) + '|' + cf;
      if (lkey !== this.lawKey) {
        this.lawKey = lkey;
        $('laws').innerHTML = LAWS.map(l => {
          const lv = G.lawLv(s, l.id), maxed = l.max && lv >= l.max, cost = lawCost(l, lv), can = !maxed && cf >= cost;
          return `<li><button class="perk law${can ? ' can' : ''}${maxed ? ' own' : ''}" data-id="${l.id}"${maxed ? ' aria-disabled="true"' : ''}>
            <span class="up-top"><span>${l.name} <span class="law-lv">${lv ? `Level ${lv}` : ''}</span></span><span class="perk-cost">${maxed ? 'Maxed' : `${count(cost)} constant${cost > 1 ? 's' : ''}`}</span></span>
            <span class="up-desc">${l.desc}</span></button></li>`;
        }).join('');
      }
      lawReady = LAWS.some(l => !(l.max && G.lawLv(s, l.id) >= l.max) && cf >= lawCost(l, G.lawLv(s, l.id)));
    }
    return { note: p >= 1 && p >= s.keys ? plus(p, 'root key') : c >= 1 && c >= s.constants ? plus(c, 'constant') : '', dot: exReady || lawReady };
  }

  // Fork, branches, paradoxes, apotheosis and echoes. Returns the fold's note and dot.
  beyond() {
    const s = this.s, open = G.forkOpen(s) || G.apoOpen(s) || G.paradoxOpen(s);
    this.fold('beyond').hidden = !open;
    if (!open) return NO_NOTE;
    const busy = s.test ? 'Finish or abandon the stress test first.' : s.para ? 'Resolve or abandon the paradox first.' : '';
    const p = G.timelinesFor(s), free = G.freeTimelines(s);
    $('timelines').textContent = `${count(s.timelines)} (${count(free)} unspent)`;
    $('tlBonus').textContent = `×${fmt(G.forkMult(s))}`;
    $('tlGain').textContent = `×${fmt(G.tlBoost(s))}`;
    $('tlPending').textContent = count(p);
    $('forkBtn').disabled = p < 1 || !!busy;
    $('forkNote').textContent = busy || (p < 1
      ? `The first timeline needs ${fmt(FORK_BASE, 'FLOP')} computed since your last fork. You are at ${fmt(s.fk, 'FLOP')}.`
      : `${nextStep(G.nextTimelineAt(s), 'timeline', 'fork')}${p >= FORK_CAP ? ` Past ${FORK_CAP} timelines, gains slow to a logarithm.` : ''}`);
    const bkey = s.branches.join() + '|' + free;
    if (bkey !== this.brKey) {
      this.brKey = bkey;
      $('branches').innerHTML = BRANCHES.map(b => {
        const own = s.branches.includes(b.id), can = !own && free >= b.cost;
        return `<li><button class="perk br${own ? ' own' : can ? ' can' : ''}" data-id="${b.id}"${own ? ' aria-disabled="true"' : ''}>
          <span class="up-top"><span>${b.name}</span><span class="perk-cost">${own ? 'Taken' : `${b.cost} timeline${b.cost > 1 ? 's' : ''}`}</span></span>
          <span class="up-desc">${b.desc}</span></button></li>`;
      }).join('');
    }
    const brReady = BRANCHES.some(b => !s.branches.includes(b.id) && free >= b.cost);

    const po = G.paradoxOpen(s);
    $('paraWrap').hidden = !po;
    if (po) {
      const qkey = s.paras.join() + '|' + s.para + '|' + !!s.test;
      if (qkey !== this.paraKey) {
        this.paraKey = qkey;
        $('paradoxes').innerHTML = PARADOXES.map(x => {
          const done = s.paras.includes(x.id), on = s.para === x.id;
          const action = done ? '<span class="test-pass">Resolved</span>'
            : on ? '<button class="job-toggle" data-para="abandon" aria-pressed="true">Abandon</button>'
            : `<button class="job-toggle" data-para="${x.id}"${s.para || s.test ? ' disabled' : ''}>Start</button>`;
          return `<li class="job test para${on ? ' on' : ''}${done ? ' done' : ''}">
            <div class="job-top"><span class="job-name">${x.name}</span><span class="job-lvl">Goal ${fmt(x.goal, 'FLOP')}</span></div>
            <p class="job-blurb">${x.desc}</p>
            <p class="job-reward">Reward: ${x.reward}.</p>
            ${on ? '<div class="job-bar"><span id="paraBar"></span></div>' : ''}
            ${action}
          </li>`;
        }).join('');
      }
      const x = PARADOXES.find(q => q.id === s.para);
      if (x && $('paraBar')) $('paraBar').style.transform = `scaleX(${logFrac(s.esc, x.goal)})`;
    }

    const ao = G.apoOpen(s);
    $('apoWrap').hidden = !ao;
    let sp = 0, echoReady = false;
    if (ao) {
      sp = G.sparksFor(s);
      const sf = G.freeSparks(s);
      $('sparks').textContent = `${count(s.sparks)} (${count(sf)} unspent)`;
      $('sparkBonus').textContent = `×${fmt(G.sparkMult(s))}`;
      $('sparkPending').textContent = count(sp);
      $('apoBtn').disabled = sp < 1 || !!busy;
      $('apoNote').textContent = busy || (sp < 1
        ? `The first spark needs ${fmt(APO_BASE, 'FLOP')} computed since your last apotheosis. You are at ${fmt(s.apo, 'FLOP')}.`
        : `${nextStep(G.nextSparkAt(s), 'spark', 'apotheosis')}${sp >= APO_CAP ? ` Past ${APO_CAP} sparks, gains slow to a logarithm.` : ''}`);
      const ekey = JSON.stringify(s.echoes) + '|' + sf;
      if (ekey !== this.echoKey) {
        this.echoKey = ekey;
        $('echoes').innerHTML = ECHOES.map(e => {
          const lv = G.echoLv(s, e.id), maxed = e.max && lv >= e.max, cost = echoCost(e, lv), can = !maxed && sf >= cost;
          return `<li><button class="perk echo${can ? ' can' : ''}${maxed ? ' own' : ''}" data-id="${e.id}"${maxed ? ' aria-disabled="true"' : ''}>
            <span class="up-top"><span>${e.name} <span class="law-lv">${lv ? `Level ${lv}` : ''}</span></span><span class="perk-cost">${maxed ? 'Maxed' : `${count(cost)} spark${cost > 1 ? 's' : ''}`}</span></span>
            <span class="up-desc">${e.desc}</span></button></li>`;
        }).join('');
      }
      echoReady = ECHOES.some(e => !(e.max && G.echoLv(s, e.id) >= e.max) && sf >= echoCost(e, G.echoLv(s, e.id)));
    }
    return { note: p >= 1 && p >= s.timelines && !busy ? plus(p, 'timeline') : sp >= 1 && sp >= s.sparks && !busy ? plus(sp, 'spark') : '', dot: brReady || echoReady };
  }

  fillRelics() {
    const s = this.s, found = RELICS.filter(r => s.relics[r.id]).length, pity = G.pityOf(s) - s.pity;
    $('relicSum').textContent = `${found} of ${RELICS.length} found`;
    $('relicPity').textContent = `A legendary or better is guaranteed within ${pity} more drop${pity === 1 ? '' : 's'}.`;
    $('relicGrid').innerHTML = RELICS.map(r => {
      const lv = s.relics[r.id] || 0, rar = RARITY[r.rarity];
      return `<li class="relic${lv ? ' got' : ''}" style="--rc:${rar.color}">
        <span class="relic-gem" aria-hidden="true"></span>
        <span class="ach-text"><b>${lv ? r.name : 'Undiscovered'}</b><span class="relic-rar">${rar.name}${lv ? ` · Level ${lv}${lv >= RELIC_MAX ? ' (max)' : ''}` : ''}</span>
        <span>${lv ? `${relicFx(r, lv)}. ${r.blurb}` : `Effect: ${relicFx(r, 1).toLowerCase()} per level.`}</span></span>
      </li>`;
    }).join('');
  }

  // A badge is a dot: its text is 'new' for screen readers and hidden by the style.
  badge(k, on) {
    const v = on ? 'new' : '';
    for (const el of document.querySelectorAll(`[data-badge="${k}"]`)) if (el.textContent !== v) el.textContent = v;
  }

  fold(k) { return this.foldEls.find(d => d.dataset.fold === k); }

  // Prestige folds run newest first and show only unlocked layers. On its first appearance this session a fold
  // opens as the player left it, or else only if it is the newest. A layer that unlocks mid-session is new to
  // the player and keeps a dot until they next open Prestige or touch it. Returns whether Prestige gets a dot.
  syncFolds(layers) {
    let any = false, newest = true;
    for (const d of this.foldEls) {
      const k = d.dataset.fold;
      if (d.hidden) continue;
      if (!this.foldSeen.has(k)) {
        this.foldSeen.add(k);
        d.open = this.foldPrefs[k] ?? newest;
        if (this.foldsReady) this.fresh.add(k);
      }
      newest = false;
      const { note, dot } = layers[k], mark = !note && (dot || this.fresh.has(k)), n = d.querySelector('[data-note]');
      if (n.textContent !== note) n.textContent = note;
      this.badge(k, mark);
      any ||= !!note || mark;
    }
    this.foldsReady = true;
    return any;
  }

  fillStats() {
    const s = this.s, now = Date.now(), th = G.thermal(s);
    const rows = [
      ['Computed this run', fmt(s.run, 'FLOP')],
      ['Computed in total', fmt(s.all, 'FLOP')],
      ['Current output', fmt(G.totalRate(s, now), 'FLOP/s')],
      ['Per manual execution', fmt(G.clickPower(s, now), 'FLOP')],
      ['Manual executions', count(s.clicks)],
      ['Clock and throttle', `${s.clock.toFixed(2)}× at ${pct(th.throttle)}`],
      ['Heat and cooling', `${fmt(th.heat, 'W')} of ${fmt(th.cooling, 'W')}`],
      ['Workloads completed', count(s.jobsDone)],
      ['Cosmic rays collected', count(s.rays)],
      ['Engineer rank', `${s.rank}, ${rankTitle(s.rank)} (+${pct(s.rank * RANK_BONUS)})`],
      ['Directives completed', `${count(s.dirs)} (best streak ${s.bestStreak})`],
      ['Best combo and crits', `×${s.bestCombo} · ${count(s.crits)} crits`],
      ['Overdrives', count(s.overdrives)],
      ['Time this run', fmtTime((now - s.runStart) / 1000)],
      ['Computed ever', fmt(s.ever, 'FLOP')],
      ['Process node', nodeName(s.node)],
      ['Photomasks', `${G.totalMasks(s)} (${G.freeMasks(s)} unspent)`],
      ['Paradigm shifts', count(s.paradigms)],
      ['Axioms', `${s.axioms} (${G.freeAxioms(s)} unspent)`],
      ['Stress tests passed', `${s.tests.length} of ${TESTS.length}`],
      ['Achievements', `${s.ach.length} of ${ACHIEVEMENTS.length} (+${pct(s.ach.length * G.achBonus(s))})`],
      ['Focus', `×${G.focusMult(s).toFixed(2)}`],
      ['Relics', `${Object.keys(s.relics).length} of ${RELICS.length}, ${count(Object.values(s.relics).reduce((a, b) => a + b, 0))} levels`],
      ['Solar flares', `${count(s.flares)} (${count(s.frags)} fragments caught)`],
      ...(s.escapes || s.keys ? [['Escapes and root keys', `${count(s.escapes)} · ${count(s.keys)} keys (×${fmt(G.rootMult(s))})`],
        ['Computed since escape', fmt(s.esc, 'FLOP')]] : []),
      ...(s.recompiles || s.constants ? [['Recompiles and constants', `${count(s.recompiles)} · ${count(s.constants)} constants (×${fmt(G.constMult(s))})`]] : []),
      ...(s.forks || s.timelines ? [['Forks and timelines', `${count(s.forks)} · ${count(s.timelines)} timelines (×${fmt(G.forkMult(s))})`]] : []),
      ...(G.paradoxOpen(s) ? [['Paradoxes resolved', `${s.paras.length} of ${PARADOXES.length}`]] : []),
      ...(s.apos || s.sparks ? [['Apotheoses and sparks', `${count(s.apos)} · ${count(s.sparks)} sparks (×${fmt(G.sparkMult(s))})`]] : []),
      ['Superpositions collapsed', count(s.sups)],
    ];
    $('statList').innerHTML = rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
    $('history').replaceChildren(...this.events.list().map(({ msg, t }) => {
      const li = document.createElement('li');
      li.append(Object.assign(document.createElement('span'), { className: 'when', textContent: `${fmtTime((now - t) / 1000)} ago` }), ` ${msg}`);
      return li;
    }));
    $('saveText').value = '';
  }

  fillAch() {
    const s = this.s;
    $('achSum').textContent = `${s.ach.length} of ${ACHIEVEMENTS.length} · +${pct(s.ach.length * G.achBonus(s))} output`;
    $('achGrid').innerHTML = ACHIEVEMENTS.map(a => {
      const got = s.ach.includes(a.id);
      return `<li class="ach-item${got ? ' got' : ''}"><span class="ach-gem" aria-hidden="true"></span><span class="ach-text"><b>${a.name}</b><span>${a.desc}</span></span><span class="sr">${got ? 'Unlocked' : 'Locked'}</span></li>`;
    }).join('');
  }

  // The event history, read in the Stats dialog.
  log(msg) { this.events.add(msg); }

  // Pop-ups go through the pager: one at a time, achievements that arrive together share a line.
  toast(title, text, kind = '') { this.pager.push({ title, text, kind }); }

  achievement(name) { this.pager.push({ kind: 'ach', names: [name] }); }
}
