// Plays decks like a person who does not look before they leap, to measure how hard a deck is. See docs/LEVELS.md.
// node tools/careless.mjs [deck ...] [--seeds 6] [--way claws] [-v] [--care 0..1] [--only seed]
// Reaction 250 ms, a shaking aim, walks in without looking, stops in the light to look round, forgets to dim, waits for nobody.
// When something hurts it either goes for whoever did it, or runs, or carries on. After dying twice in one place it takes more care, as people do.
import { LEVELS } from '../src/levels/index.js';
import { DT } from '../src/config.js';
import { Bot, playLevel, creaturePath } from './bot.mjs';

const REACT = 0.25;      // seconds from pain to doing something about it
const PACE = 0.8;        // nobody keeps the stick at the rim
const WEAPONS = new Set(['bullet', 'fire', 'claw', 'cutter']);

export class Careless extends Bot {
  constructor(sim, opt) { super(sim, { ...opt, sloppy: 1.5 }); this.care = Careless.care; this.pain = null; this.calmFor = 0; this.depth = 0; this.here = 0; this.skipped = 0; }

  // ---- what they notice ----
  feel(e) {
    if (e.type === 'hurt') this.pain = this.pain || { kind: e.kind, t: 0 };
    if (e.type === 'checkpoint') { this.here = 0; this.care = Careless.care; }
  }
  died() { this.pain = null; this.busy = false; this.depth = 0; this.here++; if (this.here >= 2) this.care = Math.min(1, this.care + 0.35); }
  careful() { return this.rng() < this.care; }

  // ---- how they do things ----
  *intent(step) {
    const name = step[0], outer = this.depth++ === 0;
    try {
      if (!['wait', 'when', 'maybe', 'expect', 'cycle', 'press', 'drop'].includes(name)) yield* this.dither(outer ? 1 : 0.5);
      for (let tries = 0; ; tries++) {
        try { yield* this.flinching(super.intent(this.habit(step))); return; } catch (err) {
          if (!outer || err.constructor.name !== 'Stuck') throw err;
          if (Careless.log) Careless.log(`      .. ${name} ${step[1]}: ${err.message.slice(0, 160)}`);
          if (tries > 2) { if (++this.skipped > 12) throw err; return; } // another way, then: whoever was needed may be dead
          this.hold = null; yield* this.wander(1.5); // try something, then try again
        }
      }
    } finally { this.depth--; }
  }
  // The plan says ambush, dim, throw: they mostly just go and grab.
  habit(step) {
    const [name, a, b, c] = step;
    if (name === 'ambush' && !this.careful()) return ['eat', a];
    if (name === 'goto' && !this.careful()) { const o = [b, c].find((v) => v?.dim); if (o) return step.map((v) => (v === o ? { ...o, dim: false } : v)); }
    return step;
  }
  // Looks round, reads the caption, wonders which key it was. Wherever they happen to be.
  *dither(much) { for (let t = (0.3 + this.rng() * 2.4) * much * (1.2 - this.care * 0.5); t > 0 && !this.pain; t -= DT) yield this.base({}); }
  // One grab in three goes wide: the target moved, or the hand did.
  *grab(id, hungry) {
    const o = this.point(id).o;
    if ('face' in o && this.rng() < 0.35) { const a = this.rng() * 6.28; for (let t = 0; t < 0.35; t += DT) yield this.base({ grab: true, ax: o.x + Math.cos(a) * 4, ay: o.y - 1 + Math.sin(a) * 4 }); for (let t = 0; t < 0.25; t += DT) yield this.base({}); if (this.cr.grab?.id !== id && this.cr.grab) return; }
    yield* super.grab(id, hungry);
  }
  // Half the time they swing people about before they eat them.
  *eat(id) {
    const o = this.point(id).o;
    if (!this.busy && this.hold !== id && this.rng() < 0.5 && 'face' in o && o.alive) {
      yield* this.grab(id, true);
      const a = this.rng() * 6.28; for (let t = 0, end = 0.4 + this.rng() * 0.8; t < end && this.cr.grab; t += DT) yield this.base({ grab: true, ax: this.cr.x + Math.cos(a + t * 5) * 5, ay: this.cr.y + Math.sin(a + t * 5) * 4 });
      if (!this.cr.grab) this.hold = null;
    }
    yield* super.eat(id);
  }
  *wander(sec) { const a = this.rng() * 6.28; for (let t = 0; t < sec; t += DT) yield this.base({ mx: Math.cos(a), my: Math.sin(a) }); }

  // Runs a plan until it hurts.
  *flinching(plan) {
    for (;;) {
      const p = this.pain;
      if (p && (p.t += DT) > REACT) {
        this.pain = null;
        if (!this.busy && this.sim.control.mode === 'body' && !this.hold && !this.cr.eating && !this.sim.crowd) { this.busy = true; try { yield* this.answer(p.kind); } finally { this.busy = false; } }
      }
      const n = plan.next();
      if (n.done) return;
      yield n.value;
    }
  }
  *answer(kind) {
    for (let t = this.rng() * 0.6; t > 0; t -= DT) yield this.base({ mx: this.cr.vx * 0.05, my: this.cr.vy * 0.05 }); // what was that?
    const roll = this.rng(), foe = WEAPONS.has(kind) || roll < 0.2 ? this.nearest(10) : null, cares = 0.35 + 0.4 * this.care + (this.cr.mass <= 2 ? 0.3 : 0);
    try {
      if (this.rng() < cares) yield* this.bolt();
      else if (foe && roll < 0.75) yield* super.eat(foe.id);
    } catch (e) { if (e.constructor.name !== 'Stuck') throw e; this.hold = null; }
  }
  nearest(range) {
    const cr = this.cr, d = (h) => Math.hypot(h.x - cr.x, h.y - 1 - cr.y);
    return this.sim.humans.filter((h) => h.alive && !h.host && !h.gone && h.weapon && (h.kind !== 'suit' || h.open) && d(h) < range && !this.sim.blocked(cr.x, cr.y, h.x, h.y - 1)).sort((a, b) => d(a) - d(b))[0];
  }
  // To the nearest place that nobody armed can see, and stay there until it is quiet or patience runs out.
  *bolt() {
    const sim = this.sim, foes = sim.humans.filter((h) => h.alive && !h.host && !h.gone && h.weapon && Math.hypot(h.x - this.cr.x, h.y - this.cr.y) < 22);
    const safe = (c, r) => !foes.some((h) => !sim.blocked(h.x, h.y - 1.4, c + 0.5, r + 0.5)) && !sim.lamps.some((l) => l.kind === 'arc' && l.on && !l.broken && sim.inBeam(l, c + 0.5, r + 0.5)), x = this.cr.x, y = this.cr.y;
    const wrong = this.rng() * 6.28, far = this.careful() ? 0 : 3; // in a hurry nobody finds the nearest cover: they run some way, any way
    if (far) for (let t = 0; t < 0.4; t += DT) yield this.base({ mx: Math.cos(wrong), my: Math.sin(wrong) });
    const { path } = creaturePath(sim, (c, r) => Math.hypot(c + 0.5 - x, r + 0.5 - y) > 2 + far && safe(c, r));
    if (!path) return;
    const end = path[path.length - 1];
    yield* this.travel((c, r) => c === end.c && r === end.r, () => Math.hypot(this.cr.x - end.c - 0.5, this.cr.y - end.r - 0.5) < 0.9, 'cover', 6);
    for (let t = 1 + this.rng() * (2 + 4 * this.care); t > 0 && !this.pain; t -= DT) yield this.base({});
    // Lights left lying about are worth a look.
    if (sim.pickups.some((p) => p.kind === 'wisp' && Math.hypot(p.x - this.cr.x, p.y - this.cr.y) < 8)) yield* this.pick('wisp');
  }
  steer(path) { const m = super.steer(path); return { mx: m.mx * PACE, my: m.my * PACE }; }
}
Careless.care = 0.25;

const args = process.argv.slice(2), arg = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]; };
const mean = (l) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);

export async function measure(id, { seeds = 6, way = null, log = null } = {}) {
  const def = LEVELS.find((l) => l.id === id), walk = await import(`../src/levels/walk/${id}.js`), ways = way ? [way] : Object.keys(walk).filter((k) => Array.isArray(walk[k])).sort((a) => (a === 'walkthrough' ? -1 : 1));
  const runs = [];
  for (let n = +arg('only', 1); n <= (arg('only') ? +arg('only') : seeds); n++) {
    const name = ways[(n - 1) % ways.length], start = def.startMass || 3;
    const rep = playLevel(def, walk[name], { seed: n * 31, simSeed: 40 + n, profile: { mass: n % 2 ? start : 12 }, make: Careless, maxDeaths: 15, limit: 2400, log });
    runs.push({ ...rep, way: name, n });
  }
  return runs;
}

if (process.argv[1]?.endsWith('careless.mjs')) {
  Careless.care = +arg('care', 0.25); if (args.includes('-v')) Careless.log = console.log;
  const ids = args.filter((a, i) => !a.startsWith('-') && !['--seeds', '--way', '--care', '--only'].includes(args[i - 1])), decks = ids.length ? ids : LEVELS.map((l) => l.id).filter((id) => id !== 'test' && id !== 'dive');
  for (const id of decks) {
    const runs = await measure(id, { seeds: +arg('seeds', 6), way: arg('way', null), log: args.includes('-v') ? console.log : null }), deaths = runs.flatMap((r) => r.deaths.map((d) => ({ ...d, way: r.way })));
    for (const r of runs) console.log(`   ${id} #${r.n} ${r.way.padEnd(12)} ${r.ok ? 'done ' : 'STUCK'} ${(r.t / 60).toFixed(1).padStart(5)} min  deaths ${r.deaths.length}  damage ${r.damage.toFixed(1)} (${Object.entries(r.byKind).map(([k, v]) => k + ' ' + v.toFixed(1)).join(', ')})  close calls ${r.scares}  eaten ${r.stats.eaten}${r.fail ? `  [${r.fail.step}] ${r.fail.what}: ${r.fail.why}` : ''}`);
    for (const d of deaths) console.log(`      died (${d.x.toFixed(0)}, ${d.y.toFixed(0)}) by ${d.by}, ${d.lost.toFixed(0)} s after the checkpoint, ${d.way} [${d.step}] ${d.what.slice(0, 50)}`);
    const done = runs.filter((r) => r.ok);
    console.log(`${id.padEnd(9)} deaths ${mean(runs.map((r) => r.deaths.length)).toFixed(1)} (${Math.min(...runs.map((r) => r.deaths.length))}-${Math.max(...runs.map((r) => r.deaths.length))})  time ${mean(done.map((r) => r.t / 60)).toFixed(1)} min  damage ${mean(runs.map((r) => r.damage)).toFixed(1)}  close calls ${mean(runs.map((r) => r.scares)).toFixed(1)}  lost per death ${mean(deaths.map((d) => d.lost)).toFixed(0)} s (max ${Math.max(0, ...deaths.map((d) => d.lost)).toFixed(0)})  finished ${done.length}/${runs.length}`);
  }
}
