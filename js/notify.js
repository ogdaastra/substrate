// Pop-ups wait in a short queue and show one at a time. Achievements that arrive together share a line.
// An achievement group is an item with a names list; other items in the achievement style
// (a passed stress test) carry their own title and text and never merge.
const group = item => Array.isArray(item?.names);

export class ToastQueue {
  constructor(max = 4) { this.max = max; this.items = []; }

  push(item) {
    const last = this.items[this.items.length - 1];
    if (group(item) && group(last)) { last.names = [...last.names, ...item.names]; return; }
    this.items.push(group(item) ? { ...item, names: [...item.names] } : item);
    if (this.items.length > this.max) this.items.shift();
  }

  next() { return this.items.shift() ?? null; }

  get size() { return this.items.length; }
}

// Shows the queue one pop-up at a time: 3.2 seconds alone, 1.8 while others wait, then a 300 ms fade.
// While held (during a film) nothing new shows; the queue keeps merging and capping.
export class ToastPager {
  constructor({ show, fade, clear, timer = globalThis, queue = new ToastQueue(4) }) {
    Object.assign(this, { show, fade, clear, timer, queue, held: false, showing: false });
  }

  push(item) {
    this.queue.push(item);
    if (!this.showing && !this.held) this.step();
  }

  hold(on) {
    this.held = on;
    if (!on && !this.showing) this.step();
  }

  step() {
    const item = this.held ? null : this.queue.next();
    this.showing = !!item;
    if (!item) return;
    this.show(item);
    const out = () => {
      this.fade();
      this.timer.setTimeout(() => { this.clear(); this.showing = false; this.step(); }, 300);
    };
    this.timer.setTimeout(() => (this.queue.size ? out() : this.timer.setTimeout(out, 1400)), 1800);
  }
}

export function toastLine(item) {
  if (!group(item)) return { title: item.title, text: item.text };
  const n = item.names.length;
  return n === 1 ? { title: 'Achievement', text: item.names[0] } : { title: `${n} achievements`, text: item.names.join(', ') };
}

// What used to scroll past in the ticker, kept for the Stats dialog.
export class EventLog {
  constructor(cap = 40) { this.cap = cap; this.items = []; }

  add(msg, t = Date.now()) {
    this.items.unshift({ msg, t });
    if (this.items.length > this.cap) this.items.length = this.cap;
  }

  list() { return this.items.slice(); }
}
