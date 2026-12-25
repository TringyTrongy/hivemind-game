// A curious player: picks things to do at random, always through the inputs a player has, and then tries to finish the deck.
// node tools/qa/explore.mjs <level> [--seeds a,b] [--min 6] [--mass n] [--out file.json] [-v]
// It counts which cells, doors, devices, zones and rules were ever touched, and says so when nothing it knows of would help it on.
import { writeFileSync, mkdirSync } from 'node:fs';
import { Player, Watch, level, reload, ascii, DT } from './lib.mjs';
import { creaturePath } from '../bot.mjs';
import { makeRng } from '../../src/sim/rng.js';
import { canStand } from '../../src/sim/nav.js';
import { validate } from '../validate.mjs';

const POWERS = { tank: [], quarters: [], engine: ['thread'], hold: ['thread', 'surge'], weather: ['thread', 'surge', 'dim'], bridge: ['thread', 'surge', 'dim', 'chorus'], moonpool: ['thread', 'surge', 'dim', 'chorus'] };
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
const FORCE = { lever: 1, valve: 1, breaker: 1 };

export class Explorer {
  constructor(id, seed, { mass = 0, verbose = false } = {}) {
    this.rng = makeRng(seed * 7717 + 5); this.watch = new Watch(); this.profile = { mass, powers: POWERS[id] || [] }; this.p = new Player(id, { seed, profile: this.profile, watch: this.watch });
    this.id = id; this.seed = seed; this.verbose = verbose; this.seen = new Set(); this.doors = new Set(); this.used = new Set(); this.fails = new Map(); this.trace = []; this.deaths = []; this.slow = []; this.loads = 0; this.dead = 0; this.done = []; this.stats = {};
    const step = this.p.step.bind(this.p);
    this.p.step = (inp) => { const t = performance.now(); step(inp); const ms = performance.now() - t; if (ms > 5) this.slow.push([+ms.toFixed(1), this.sim.tick]); this.note(); };
  }
  get sim() { return this.p.sim; }
  get cr() { return this.sim.creature; }
  note() {
    const { sim } = this, w = sim.grid.w, c = Math.floor(this.cr.x), r = Math.floor(this.cr.y);
    if (sim.tick % 5) return;
    if (!sim.playAs) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if (!sim.solidAt(c + x, r + y)) this.seen.add((r + y) * w + c + x);
    if (sim.tick % 30) return;
    for (const d of sim.doors) if (d.broken || d.open > 0.6) this.doors.add(d.id);
    for (const d of sim.devices) if (d.used) this.used.add(d.id);
  }
  // Runs an intent, but gives up after `sec`.
  run(intent, sec = 25) {
    const { p } = this, key = intent.map((x) => (typeof x === 'object' ? '' : x)).join(' '), t0 = this.sim.t;
    this.trace.push([+this.sim.t.toFixed(1), key]);
    if (this.verbose) console.log(`${this.sim.t.toFixed(1).padStart(7)} mass ${this.cr.mass}+${this.cr.spent} (${this.cr.x.toFixed(0)},${this.cr.y.toFixed(0)}) ${key}`);
    try {
      for (const inp of p.bot.intent(intent)) { p.step(inp); if (this.sim.status !== 'play') break; if (this.sim.t - t0 > sec) throw Object.assign(new Error('slow'), { slow: true }); }
      this.settle(); return true;
    } catch (e) {
      if (!e.slow && e.constructor.name !== 'Stuck') throw e;
      p.bot.hold = null; p.bot.look = null; p.bot.dimming = false; this.fails.set(key, (this.fails.get(key) || 0) + 1);
      if (this.verbose) console.log('          no: ' + e.message.slice(0, 160));
      this.settle(); return false;
    }
  }
  settle() {
    if (this.sim.status !== 'dead') return;
    this.deaths.push([+this.sim.t.toFixed(1), Math.round(this.cr.x), Math.round(this.cr.y), this.trace.at(-1)?.[1]]);
    const b = this.p.bot; b.hold = null; b.look = null; b.dimming = false;
    for (let i = 0; i < 200 && this.sim.status === 'dead'; i++) this.p.step({ mx: 0, my: 0, ax: 0, ay: 0 });
    if (this.sim.status === 'dead') this.watch.say('dead for ever', this.sim);
  }
  pick(list) { return list[Math.floor(this.rng() * list.length)]; }
  tried(...key) { return this.fails.get(key.join(' ')) || 0; }

  area() { return creaturePath(this.sim, () => false).done; }
  borders(done, d, pad = 1) {
    const w = this.sim.grid.w;
    for (let r = Math.floor(d.y - d.h / 2) - pad; r < d.y + d.h / 2 + pad; r++) for (let c = Math.floor(d.x - d.w / 2) - pad; c < d.x + d.w / 2 + pad; c++) if (done.has(r * w + c)) return true;
    return false;
  }
  near(done, x, y, range) {
    const w = this.sim.grid.w;
    for (const k of done) { const c = k % w + 0.5, r = ((k / w) | 0) + 0.5; if (Math.hypot(c - x, r - y) < range && !this.sim.blocked(c, r, x, y)) return true; }
    return false;
  }

  // Everything the body could do from here that changes the world. The first in the list are the most useful.
  options(done) {
    const { sim, cr } = this, out = [], reach = 6 + cr.mass * 0.25, w = sim.grid.w;
    const add = (kind, ...intent) => out.push({ kind, intent, bad: this.tried(...intent) });
    for (const d of sim.doors) {
      if (d.broken || d.open > 0.6 || !this.borders(done, d)) continue;
      if (d.kind === 'grate' || (d.kind === 'heavy' && cr.mass >= 6)) add('door', 'grab', d.id);
      if ((d.kind === 'plank' || d.kind === 'glass') && sim.has('surge')) add('door', 'surge', d.id);
      if (d.kind === 'glass' && !sim.has('surge')) add('throw', 'throwAt', 'any', d.id);
    }
    for (const d of sim.devices) if (FORCE[d.type] && d.enabled && !(d.once && d.used) && this.near(done, d.x, d.y, reach)) add(d.used ? 'again' : 'device', 'use', d.id);
    for (const h of sim.humans) if (!h.gone && this.near(done, h.x, h.y - 0.9, reach)) { if (h.alive && sim.has('thread') && cr.mass > 1 && (h.kind !== 'suit' || h.open)) add('thread', 'thread', h.id); if (h.kind !== 'suit' || h.open) add('eat', 'eat', h.id); else add('hose', 'hose', h.id, 12); }
    for (const p of sim.pickups) if (p.kind !== 'wisp' && !p.fresh && done.has(Math.floor(p.y) * w + Math.floor(p.x)) && (p.kind === 'memory' || cr.mass < 12)) add('pick', 'pick', p.id);
    return out;
  }
  exitCell(done) {
    const { sim } = this, w = sim.grid.w;
    for (const z of sim.zones) if (z.type === 'exit') for (let r = Math.floor(z.y - z.h / 2); r < z.y + z.h / 2; r++) for (let c = Math.floor(z.x - z.w / 2); c < z.x + z.w / 2; c++) if (done.has(r * w + c)) return [c, r];
    return null;
  }

  // One whim.
  play() {
    const { sim, rng } = this;
    if (sim.control.mode !== 'body') return this.playHost();
    const done = this.area(), all = this.options(done).filter((o) => o.bad < 3), dice = rng();
    const w = sim.grid.w, fresh = [...done].filter((k) => !this.seen.has(k)), exit = this.exitCell(done);
    const spare = fresh.filter((k) => !exit || Math.hypot(k % w - exit[0], ((k / w) | 0) - exit[1]) > 6);
    if (dice < 0.3 && spare.length) { const k = this.pick(spare); return this.run(['goto', k % w, (k / w) | 0], 20); }
    if (dice < 0.62 && all.length) return this.run(this.pick(all).intent, 25);
    if (dice < 0.72) return this.odd();
    const useful = all.filter((o) => o.kind === 'door' || o.kind === 'device');
    if (useful.length) return this.run(this.pick(useful).intent, 25);
    if (all.length) return this.run(this.pick(all).intent, 25);
    const k = this.pick([...done].filter((q) => !exit || Math.hypot(q % w - exit[0], ((q / w) | 0) - exit[1]) > 6));
    if (k !== undefined) this.run(['goto', k % w, (k / w) | 0], 20);
  }
  // Clumsy, stubborn and unlucky things.
  odd() {
    const { sim, rng, cr, p } = this, what = Math.floor(rng() * 9), near = sim.humans.filter((h) => !h.gone && Math.hypot(h.x - cr.x, h.y - cr.y) < 9);
    if (what === 0) return this.run(['shed', 1 + Math.floor(rng() * 4)]);
    if (what === 1) { if (this.quit()) return; }
    if (what === 2 && near.length) { const h = this.pick(near); if (this.run(['grab', h.id], 8)) { const a = rng() * 6.28; for (let i = 0; i < 30; i++) p.step(p.bot.base({ grab: true, ax: cr.x + Math.cos(a) * 7, ay: cr.y + Math.sin(a) * 7, mx: Math.cos(a) })); } return this.run(['drop']); }
    if (what === 3) { for (let i = 0; i < 90; i++) p.step(p.bot.base({ mx: Math.cos(i / 9), my: Math.sin(i / 13), surge: i % 25 < 3, dim: i % 40 < 20, hum: i === 50, ax: cr.x + 5 })); return this.settle(); }
    if (what === 4) { const pr = this.pick(sim.props.filter((q) => !q.broken && Math.hypot(q.x - cr.x, q.y - cr.y) < 10)); if (pr && this.run(['grab', pr.id], 8)) { const w = sim.grid.w, k = this.pick([...this.area()]); this.run(['goto', k % w, (k / w) | 0], 8); } return this.run(['drop']); }
    if (what === 5) return this.run(['wait', 4 + rng() * 6]);
    if (what === 6) return this.run(['surge', this.pick(['left', 'right', 'up', 'down'])], 5);
    if (what === 7) return this.run(['hum']);
    const l = this.pick(sim.lamps.filter((q) => !q.broken && Math.hypot(q.x - cr.x, q.y - cr.y) < 12)); if (l) this.run(['grab', l.id], 10);
  }
  // Closes the tab and presses Continue. Every second time it is the very moment that is saved, not the last nest.
  quit() {
    const { sim } = this; if (sim.status !== 'play' || sim.playAs) return false;
    const now = this.loads++ % 2 === 1; if (now) sim.saved = sim.save();
    this.trace.push([+sim.t.toFixed(1), now ? 'SAVE+LOAD' : 'CONTINUE']);
    if (this.verbose) console.log(`${sim.t.toFixed(1).padStart(7)} ${now ? 'save here and load' : 'Continue'}`);
    this.p.swap(reload(sim, this.profile)); return true;
  }
  playHost() {
    const { sim, rng } = this, h = sim.byId(sim.control.id), dice = rng(), w = sim.grid.w;
    if (!h) return this.run(['release']);
    if (dice < 0.4) { const d = sim.devices.filter((q) => q.enabled && !(q.once && q.used) && Math.hypot(q.x - h.x, q.y - h.y) < 30 && this.tried('use', q.id) < 4); if (d.length) return this.run(['use', this.pick(d).id], 25); }
    if (dice < 0.6) { const x = Math.floor(h.x + rng.range(-14, 14)), y = Math.floor(h.y + rng.range(-6, 6)); for (let r = y; r < y + 8; r++) if (canStand(sim, x, r, h)) return this.run(['hostGoto', x, r], 15); }
    if (dice < 0.68) { const o = this.pick(sim.humans.filter((q) => q !== h && q.alive && Math.hypot(q.x - h.x, q.y - h.y) < 14)); if (o) return this.run(['fire', o.id, 4]); }
    if (dice < 0.74) return this.run(['call']);
    if (dice < 0.8) return this.run(['cycle']);
    if (dice < 0.83) return this.run(['all']);
    if (dice < 0.86) { this.quit(); return; }
    return this.run(['release']);
  }

  // Now in earnest: do whatever opens the way, until the exit. Null when it got there, else a sentence.
  finish(limit = 420) {
    const start = this.p.steps, { rng } = this; let idle = 0, bare = new Map();
    while (this.sim.status === 'play' && (this.p.steps - start) * DT < limit) {
      const { sim } = this, w = sim.grid.w;
      if (sim.control.mode !== 'body') { if (this.usePanels()) { idle = 0; continue; } this.run(['release']); this.run(['wait', 0.5]); continue; }
      if (sim.flags.under) { this.run(['goto', 126, 50], 30); this.run(['goto', 116, 72], 40); this.run(['goto', 122, 98], 40); this.run(['wait', 5]); if (this.sim.status === 'exit') return null; }
      const done = this.area(), exit = this.exitCell(done);
      if (exit) { this.run(['goto', exit[0], exit[1]], 40); if (this.sim.status === 'exit') return null; }
      const all = this.options(done).filter((o) => o.kind !== 'again'), score = { door: 5, device: 6, eat: 2, pick: 1, thread: 1.5, hose: 3, throw: 3 };
      const list = all.map((o) => ({ ...o, n: bare.get(o.intent.join(' ')) || 0 })).filter((o) => o.n < 4 && !(o.kind === 'pick' && this.sim.byId(o.intent[1])?.kind === 'egg' && this.cr.mass > 5)).sort((a, b) => score[b.kind] - b.n * 1.5 + rng() * 0.5 - (score[a.kind] - a.n * 1.5));
      if (list.length) { const o = list[0], key = o.intent.join(' '); bare.set(key, o.n + 1); this.run(o.intent, 25); if (this.sim.status === 'play' && this.sim.playAs === undefined && o.kind === 'thread') continue; idle = 0; continue; }
      // Nothing to pull: get small if there is a pipe, walk the ways not walked, wait for the sea or a script.
      idle++;
      if (idle === 1 && this.cr.mass > 4) { this.run(['shed', 4]); bare = new Map(); continue; }
      const far = [...done].filter((k) => !this.seen.has(k)), k = this.pick(far.length ? far : [...done]); this.run(['goto', k % w, (k / w) | 0], 15);
      this.run(['wait', 3]);
      if (idle > 6) for (const [key, n] of bare) if (n > 1) bare.set(key, 1);
      if (idle > 14) break;
    }
    if (this.sim.status === 'exit') return null;
    return `not out after ${((this.p.steps - start) * DT).toFixed(0)} s, goal ${this.sim.goal}, objective ${this.sim.objective}, at (${this.cr.x.toFixed(0)}, ${this.cr.y.toFixed(0)}), mass ${this.cr.mass}`;
  }
  usePanels() {
    const { sim } = this, h = sim.byId(sim.control.id); if (!h) return false;
    const d = sim.devices.filter((q) => q.enabled && !q.used && q.do.length && Math.hypot(q.x - h.x, q.y - h.y) < 40 && this.tried('use', q.id) < 5).sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0];
    if (!d) return false;
    this.run(['use', d.id], 25); return true;
  }
  report(end) {
    const { sim } = this;
    return { id: this.id, seed: this.seed, out: sim.status === 'exit' ? sim.exitTo ?? 'end' : null, fail: end, goal: sim.goal, objective: sim.objective, t: Math.round(this.p.steps * DT), deaths: this.deaths, stats: { eaten: sim.stats.eaten, killed: sim.stats.killed, threaded: sim.stats.threaded }, loads: this.loads,
      seen: [...this.seen], doors: [...this.doors], used: [...this.used], rules: sim.rules.map((r, i) => (r.done || r.was ? i : -1)).filter((i) => i >= 0), found: [...this.watch.found].map(([k, v]) => ({ k, ...v })), slow: this.slow, trace: this.trace, picture: end ? ascii(sim) : null };
  }
}

if (process.argv[1]?.endsWith('explore.mjs')) {
  const id = process.argv[2], [a, b] = arg('seeds', '1,3').split(',').map(Number), minutes = +arg('min', 6), v = process.argv.includes('-v'), t0 = performance.now(), budget = +arg('budget', 50) * 1000, out = [];
  for (let seed = a; seed <= b && performance.now() - t0 < budget; seed++) {
    const x = new Explorer(id, seed, { mass: arg('mass') ? +arg('mass') : [0, 12, 0, 6][seed % 4], verbose: v });
    let end = null;
    try { while (x.p.steps * DT < minutes * 60 && x.sim.status === 'play' && performance.now() - t0 < budget) x.play(); end = x.sim.status === 'exit' ? null : performance.now() - t0 > budget ? 'out of time' : x.finish(); } catch (e) { end = 'THREW ' + e.stack.split('\n').slice(0, 4).join(' | '); }
    const r = x.report(end); out.push(r);
    console.log(`${id} seed ${seed}: ${r.out ? 'out to ' + r.out : 'NOT OUT'} ${r.t} s, deaths ${r.deaths.length}, eaten ${r.stats.eaten}, minds ${r.stats.threaded}, loads ${r.loads}, goal ${r.goal} ${r.objective}${end ? '\n   ' + end : ''}${r.found.map((f) => `\n   ! ${f.k} x${f.n} at ${f.t} s ${f.more}`).join('')}`);
  }
  mkdirSync('shots/qa', { recursive: true });
  writeFileSync(arg('out', `shots/qa/${id}-${a}.json`), JSON.stringify(out));
}
