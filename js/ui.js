import { GENERATORS, UPGRADES, MASK_BASE, MASK_BONUS, nodeName } from './data.js';
import * as G from './game.js';
import { fmt, fmtTime } from './format.js';

const $ = id => document.getElementById(id);
const UP = Object.fromEntries(UPGRADES.map(u => [u.id, u]));

export class UI {
  constructor(state, hooks) {
    this.s = state; this.h = hooks; this.amt = 1; this.upKey = null; this.upEls = [];
    this.buildGens();
    this.bind();
  }

  setState(s) { this.s = s; this.upKey = null; }

  buildGens() {
    $('gens').innerHTML = GENERATORS.map((g, i) => `
      <li><button class="gen" data-id="${g.id}" style="--c:${g.color}">
        <span class="tier" aria-hidden="true">${i + 1}</span>
        <span class="gen-main">
          <span class="gen-name">${g.name}</span>
          <span class="gen-blurb">${g.blurb}</span>
          <span class="gen-meta"><span class="gen-cost"></span><span class="gen-prod"></span></span>
        </span>
        <span class="gen-owned">0</span>
        <span class="gen-bar" aria-hidden="true"><span></span></span>
      </button></li>`).join('') + '<li class="mystery" id="mystery"></li>';
    this.rows = [...document.querySelectorAll('.gen')].map((el, i) => ({
      el, li: el.parentElement, g: GENERATORS[i],
      cost: el.querySelector('.gen-cost'), prod: el.querySelector('.gen-prod'), owned: el.querySelector('.gen-owned'),
      bar: el.querySelector('.gen-bar span'),
    }));
    this.rowById = Object.fromEntries(this.rows.map(r => [r.g.id, r]));
  }

  bind() {
    $('gens').addEventListener('click', e => { const b = e.target.closest('.gen'); if (b) this.h.buyGen(b.dataset.id, this.amt); });
    $('buyAmt').addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      this.amt = b.dataset.amt === 'max' ? 'max' : +b.dataset.amt;
      for (const x of $('buyAmt').children) x.setAttribute('aria-pressed', x === b);
      this.update(Date.now());
    });
    $('tabs').addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      document.querySelector('.app').dataset.tab = b.dataset.tab;
      for (const x of $('tabs').children) x.setAttribute('aria-pressed', x === b);
    });
    $('ups').addEventListener('click', e => { const b = e.target.closest('.up'); if (b) this.h.buyUp(b.dataset.id); });
    $('shrinkBtn').addEventListener('click', () => this.h.shrink());
    $('statsBtn').addEventListener('click', () => { this.fillStats(); $('stats').showModal(); });
    $('exportBtn').addEventListener('click', () => { $('saveText').value = this.h.exportSave(); $('saveText').select(); });
    $('importBtn').addEventListener('click', () => this.h.importSave($('saveText').value.trim()));
    $('resetBtn').addEventListener('click', () => this.h.reset());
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

  update(now) {
    const s = this.s, gm = G.globalMult(s, now);
    $('node').textContent = `Process node ${nodeName(s.node)}`;

    let mystery = null;
    for (const r of this.rows) {
      const { g } = r, owned = s.owned[g.id];
      const visible = owned > 0 || s.run >= g.base * 0.4 || g === GENERATORS[0];
      r.li.hidden = !visible;
      if (!visible) { mystery ??= g; continue; }
      const n = this.amt === 'max' ? Math.max(1, G.maxAffordable(g.base, owned, s.bank)) : this.amt;
      const cost = G.costOf(g.base, owned, n), each = g.rate * G.genMult(s, g) * gm;
      r.el.classList.toggle('cant', cost > s.bank);
      r.bar.style.transform = `scaleX(${Math.min(1, s.bank / cost)})`;
      r.cost.textContent = `×${n} for ${fmt(cost, 'FLOP')}`;
      r.prod.textContent = owned ? fmt(each * owned, 'FLOP/s') : `+${fmt(each, 'FLOP/s')} each`;
      r.owned.textContent = owned.toLocaleString();
    }
    $('mystery').hidden = !mystery;
    if (mystery) $('mystery').textContent = `Undiscovered architecture. Reveals after ${fmt(mystery.base * 0.4, 'FLOP')} computed this run.`;

    const avail = UPGRADES.filter(u => G.upVisible(s, u)).sort((a, b) => a.cost - b.cost);
    const key = avail.map(u => u.id).join();
    if (key !== this.upKey) {
      this.upKey = key;
      $('ups').innerHTML = avail.length
        ? avail.map(u => `<li><button class="up" data-id="${u.id}"><span class="up-top"><span>${u.name}</span><span class="up-cost">${fmt(u.cost, 'FLOP')}</span></span><span class="up-desc">${u.desc}</span></button></li>`).join('')
        : '<li class="empty">New research appears as your fab grows.</li>';
      this.upEls = [...$('ups').querySelectorAll('.up')].map(el => [el, UP[el.dataset.id]]);
    }
    let ready = 0;
    for (const [el, u] of this.upEls) { const can = s.bank >= u.cost; el.classList.toggle('can', can); ready += can; }
    $('resBadge').textContent = ready || '';
    $('researched').textContent = s.ups.length ? `${s.ups.length} of ${UPGRADES.length} researched` : '';

    const p = G.pendingMasks(s);
    $('masks').textContent = `${s.masks} (+${Math.round(s.masks * MASK_BONUS * 100)}%)`;
    $('pending').textContent = p;
    $('shrinkBtn').disabled = p < 1;
    $('shrinkBtn').textContent = `Shrink to ${nodeName(s.node + 1)}`;
    $('shrinkNote').textContent = `Next photomask at ${fmt(MASK_BASE * (G.masksFor(s.all) + 1) ** 3, 'FLOP')} computed in total.`;

    $('buffs').innerHTML = s.buffs.filter(b => b.until > now)
      .map(b => `<span class="buff">${b.name} ×${b.mult}, ${Math.ceil((b.until - now) / 1000)}s</span>`).join('');
  }

  fillStats() {
    const s = this.s, now = Date.now();
    const rows = [
      ['Computed this run', fmt(s.run, 'FLOP')],
      ['Computed in total', fmt(s.all, 'FLOP')],
      ['Current output', fmt(G.totalRate(s, now), 'FLOP/s')],
      ['Per manual execution', fmt(G.clickPower(s, now), 'FLOP')],
      ['Manual executions', s.clicks.toLocaleString()],
      ['Time this run', fmtTime((now - s.runStart) / 1000)],
      ['Process node', nodeName(s.node)],
      ['Photomasks', s.masks],
    ];
    $('statList').innerHTML = rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
    $('saveText').value = '';
  }

  log(msg) {
    const el = document.createElement('span');
    el.textContent = msg;
    $('log').prepend(el);
    while ($('log').children.length > 4) $('log').lastChild.remove();
  }

  toast(title, text) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.append(Object.assign(document.createElement('strong'), { textContent: title }), Object.assign(document.createElement('span'), { textContent: text }));
    $('toasts').append(t);
    setTimeout(() => t.classList.add('out'), 4500);
    setTimeout(() => t.remove(), 5000);
  }
}
