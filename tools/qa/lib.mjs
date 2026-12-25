// Shared by the tests in this folder: a player made of Bot intents, a watcher that notices broken states, and a save that goes through JSON as src/save.js does.
import { DT, TILE, BACK } from '../../src/config.js';
import { createSim } from '../../src/sim/sim.js';
import { LEVELS } from '../../src/levels/index.js';
import { encode, decode } from '../../src/save.js';
import { Bot, ascii } from '../bot.mjs';

export { DT, TILE, BACK, createSim, LEVELS, Bot, ascii };
export const level = (id) => LEVELS.find((l) => l.id === id);
export const walks = (id) => import(`../../src/levels/walk/${id}.js`);
export const jsonSave = (data) => decode(encode(data));

// What flow.js hands from deck to deck.
export const carried = (sim, arrival = {}) => ({
  mass: sim.playAs ? arrival.mass : sim.creature.mass + sim.creature.spent, powers: [...sim.powers], stats: structuredClone(sim.stats),
  flags: Object.fromEntries(Object.entries(sim.flags).filter(([k]) => k.includes(':') || k.startsWith('story.'))),
});

// "Continue" from the title: a new sim, then the last checkpoint, as Flow.begin does it.
export function reload(sim, profile = {}, data = sim.saved) {
  const cp = jsonSave(data), next = createSim(sim.level, { profile });
  next.load(cp); next.saved = cp; next.events = [];
  return next;
}

// One player on one sim. `do(intent...)` runs one Bot intent and throws what the bot throws; `log` keeps the story events.
export class Player {
  constructor(id, { seed = 7, profile = {}, watch = null } = {}) { this.sim = createSim(level(id), { seed, profile }); this.bot = new Bot(this.sim); this.log = []; this.watch = watch; this.steps = 0; this.collect(); }
  collect() { for (const e of this.sim.events) if (['say', 'intercom', 'objective', 'scene', 'exit', 'death', 'respawn', 'checkpoint', 'music', 'give', 'flag', 'water', 'wash'].includes(e.type)) this.log.push({ t: this.sim.t, type: e.type, key: e.key ?? e.name ?? e.what ?? e.cue ?? e.to ?? e.id ?? '' }); }
  step(input = this.bot.base({})) { this.sim.step(input); this.steps++; this.collect(); if (this.watch) this.watch.look(this.sim); }
  do(...intent) { for (const inp of this.bot.intent(intent)) { this.step(inp); if (this.sim.status !== 'play') return this.sim.status; } return 'play'; }
  try(...intent) { try { return this.do(...intent); } catch (e) { if (!/Stuck/.test(e.constructor.name)) throw e; this.bot.hold = null; this.bot.look = null; this.bot.dimming = false; return e.message; } }
  wait(sec) { for (let t = 0; t < sec; t += DT) this.step(); }
  // Everything of a walkthrough before the first intent that `stop` accepts. Failures are passed over, as a player would.
  play(list, stop = () => false) { for (const it of list) { if (stop(it, this.sim) || this.sim.status !== 'play') return; this.try(...it); } }
  swap(sim) { this.sim = sim; this.bot = new Bot(sim); }
  heard(key) { return this.log.filter((l) => l.key === key).length; }
}

// Looks at every step for things that must never be so. Each kind is reported once per run with its first place.
export class Watch {
  constructor() { this.found = new Map(); this.air = 0; this.bury = new Map(); this.shake = new Map(); this.slow = 0; }
  say(kind, sim, more = '') { const f = this.found.get(kind); if (f) f.n++; else this.found.set(kind, { n: 1, t: +sim.t.toFixed(2), more }); }
  look(sim) {
    const cr = sim.creature, g = sim.grid;
    if (![cr.x, cr.y, cr.vx, cr.vy].every(Number.isFinite)) this.say('body NaN', sim);
    if (cr.nodes.some((n) => !Number.isFinite(n.x + n.y + n.vx + n.vy))) this.say('lobe NaN', sim);
    if (cr.x < 0 || cr.y < 0 || cr.x > g.w || cr.y > g.h) this.say('body outside the map', sim, `${cr.x.toFixed(1)},${cr.y.toFixed(1)}`);
    if (!sim.playAs && cr.alive && sim.solidAt(Math.floor(cr.x), Math.floor(cr.y))) this.say('body in a wall or door', sim, `${cr.x.toFixed(1)},${cr.y.toFixed(1)}`);
    if (cr.mass !== cr.lights.length) this.say('mass is not lights', sim);
    if (cr.spent !== sim.hosts().filter((h) => h.lent).length) this.say('spent is not lent', sim, `${cr.spent}`);
    if (sim.status === 'play' && sim.control.id && !sim.byId(sim.control.id)?.host) this.say('controls nobody', sim, sim.control.id);
    this.air = cr.alive && cr.vy > 17 && !cr.inWater ? this.air + 1 : 0;
    if (this.air > 180) this.say('falls for 3 s', sim, `${cr.x.toFixed(1)},${cr.y.toFixed(1)}`);
    for (const h of sim.humans) {
      if (h.gone) continue;
      if (!Number.isFinite(h.x + h.y + h.vx + h.vy)) { this.say('person NaN', sim, h.id); continue; }
      if (h.x < -1 || h.y < -1 || h.x > g.w + 1 || h.y > g.h + 2) this.say('person outside the map', sim, h.id);
      if (h.held && !h.thrown && cr.grab?.id !== h.id && cr.eating?.id !== h.id) this.say('held by nobody', sim, h.id);
      const c = Math.floor(h.x), head = Math.floor(h.y - h.h + 0.1), waist = Math.floor(h.y - 0.5), key = h.id;
      const inWall = h.alive && !h.held && (g.solid(c, waist) || g.solid(c, head));
      const n = inWall ? (this.bury.get(key) || 0) + 1 : 0;
      this.bury.set(key, n);
      if (n === 120) this.say(`person in a wall 2 s: ${h.id}`, sim, `${h.x.toFixed(1)},${h.y.toFixed(1)} back ${g.backAt(c, waist)}`);
      let s = this.shake.get(key);
      if (!s || sim.t < s.t0) s = { f: h.face, n: 0, x: h.x, t0: sim.t }; // a load turns the clock back
      if (h.face !== s.f) { s.f = h.face; s.n++; }
      if (sim.t - s.t0 > 3) { if (s.n >= 12 && h.alive && Math.abs(h.x - s.x) < 1.5) this.say(`person jitters: ${h.id}`, sim, `${s.n} turns in 3 s, ${h.state} at ${h.x.toFixed(1)},${h.y.toFixed(1)}`); s.n = 0; s.x = h.x; s.t0 = sim.t; }
      this.shake.set(key, s);
    }
    for (const p of sim.props) { if (!Number.isFinite(p.x + p.y)) this.say('prop NaN', sim, p.id); if (p.held && !p.broken && cr.grab?.id !== p.id) this.say('prop held by nobody', sim, p.id); }
  }
}
