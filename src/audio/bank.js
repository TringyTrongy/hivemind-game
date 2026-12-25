import { CATALOG } from './dsp/catalog.js';
import { db } from './dsp/core.js';

const QUIET = -60;

// Keeps every rendered sound. Work is done in a worker, most urgent first; without one, in short turns on the page.
export class Bank {
  constructor(ctx, { sync = false } = {}) {
    this.ctx = ctx; this.sync = sync; this.sounds = new Map(); this.queue = []; this.busy = 0; this.waiting = new Map(); this.last = {}; this.bytes = 0; this.speech = [];
    if (!sync) this.hire();
  }
  hire() {
    try {
      this.worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
      this.worker.onmessage = ({ data }) => { this.busy = Math.max(0, this.busy - 1); this.store(data); this.pump(); };
      this.worker.onerror = () => this.goLocal();
    } catch { this.goLocal(); }
  }
  // Old browsers cannot load modules in a worker. Then the page does the work itself, a sound at a time.
  goLocal() { this.worker?.terminate(); this.worker = null; this.busy = 0; this.local = true; for (const j of this.waiting.values()) if (j.sent && !this.queue.includes(j)) this.queue.push(j); this.pump(); }

  // job: { key, type, rate, ... }. Higher `rush` is made sooner.
  ask(job, rush = 0) {
    if (this.sounds.has(job.key)) return this.sounds.get(job.key);
    const old = this.waiting.get(job.key);
    if (old) { old.rush = Math.max(old.rush, rush); return null; }
    const j = { ...job, rush }; this.waiting.set(j.key, j); this.queue.push(j);
    if (this.sync) { this.queue.length = 0; this.render ? this.store(this.render(job)) : 0; return this.sounds.get(job.key) || null; }
    this.pump(); return null;
  }
  pump() {
    if (this.closed || this.sync || !this.queue.length) return;
    if (this.worker) { while (this.busy < 2 && this.queue.length) { const j = this.next(); this.busy++; j.sent = true; const { rush, sent, then, ...plain } = j; this.worker.postMessage(plain); } return; }
    if (!this.local || this.timer) return;
    this.timer = setTimeout(async () => {
      try { const { render } = await import('./dsp/render.js'); const j = this.next(); if (j) this.store(render(j)); } catch { /* a missing sound is only silence */ }
      this.timer = null; this.pump();
    }, 24);
  }
  next() { let b = 0; for (let i = 1; i < this.queue.length; i++) if (this.queue[i].rush > this.queue[b].rush) b = i; return this.queue.splice(b, 1)[0]; }
  store(r) {
    const job = this.waiting.get(r.key); this.waiting.delete(r.key);
    if (this.closed || r.error || !job) return;
    try {
      const buffer = this.ctx.createBuffer(r.channels.length, r.channels[0].length, r.rate);
      r.channels.forEach((c, i) => (buffer.copyToChannel ? buffer.copyToChannel(c, i) : buffer.getChannelData(i).set(c)));
      this.sounds.set(r.key, { key: r.key, buffer, loud: Math.max(QUIET, r.loud), peak: r.peak, group: job.group || 'fx' }); this.bytes += buffer.length * r.channels.length * 4;
    } catch { return; }
    if (job.group === 'speech') { this.speech.push(r.key); if (this.speech.length > 8) this.forget(this.speech.shift()); }
    job.then?.(this.sounds.get(r.key));
  }
  forget(key) { const s = this.sounds.get(key); if (!s) return; this.sounds.delete(key); this.bytes -= s.buffer.length * s.buffer.numberOfChannels * 4; }
  forgetGroup(group, keep = () => false) {
    for (const s of [...this.sounds.values()]) if (s.group === group && !keep(s.key)) this.forget(s.key);
    this.queue = this.queue.filter((j) => { const drop = j.group === group && !keep(j.key); if (drop) this.waiting.delete(j.key); return !drop; });
  }
  // The gain that brings a sound to `loud` without letting its peak pass full scale.
  static gain(sound, loud) { return Math.min(db(loud - sound.loud), 1 / Math.max(1e-6, sound.peak)); }

  fx(name, take, rush) { const c = CATALOG[name]; return c ? this.ask({ key: name + '#' + take, type: 'fx', name, take, rate: c.rate }, rush) : null; }
  // A take that is ready, never the same one twice running. If none is ready the first is hurried along.
  pick(name) {
    const c = CATALOG[name]; if (!c) return null;
    const ready = []; for (let i = 0; i < c.takes; i++) { const s = this.sounds.get(name + '#' + i); if (s && (c.takes === 1 || i !== this.last[name])) ready.push([i, s]); }
    if (!ready.length) { const again = this.sounds.get(name + '#' + this.last[name]); if (again) return again; return this.fx(name, 0, 90); }
    const [i, s] = ready[Math.floor(Math.random() * ready.length)]; this.last[name] = i; return s;
  }
  // Queue everything: one take of each first, in catalogue order, then the variations.
  fill() { const names = Object.keys(CATALOG); names.forEach((n, i) => { for (let t = 0; t < CATALOG[n].takes; t++) this.ask({ key: n + '#' + t, type: 'fx', name: n, take: t, rate: CATALOG[n].rate }, (t === 0 ? 50 : 20) - (i / names.length) * 10 - t); }); }
  close() { this.closed = true; this.worker?.terminate(); clearTimeout(this.timer); }
}
