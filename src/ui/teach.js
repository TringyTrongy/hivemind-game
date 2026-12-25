import { el, put } from './dom.js';
import { glyph } from './glyphs.js';
import { LESSONS } from './words.js';
import { nearestTarget, drivenHost } from './aim.js';
import { tightPipeNear } from './touch.js';

const ENOUGH = 2, STRUGGLE = 20, BACK_FOR = 9; // good uses until it is learned; seconds of getting nowhere until it comes back

// Each lesson: when it makes sense (checked in this order), and the event that proves it was understood.
const near = (sim, list, r, ok) => list.some((o) => Math.hypot(o.x - sim.creature.x, o.y - sim.creature.y) < r && ok(o));
const holding = (sim, kind) => sim.creature.grab?.kind === kind;
const TEACH = [
  { id: 'eat', event: 'eat', when: (s) => holding(s, 'human') },
  { id: 'throw', event: 'throw', when: (s) => holding(s, 'prop') && s.creature.grab.t > 0.4 },
  { id: 'fire', event: 'shot', when: (s, h) => h?.weapon },
  { id: 'use', event: 'use', when: (s, h) => h && s.devices.some((d) => Math.abs(d.x - h.x) < 1.8 + d.w / 2 && Math.abs(d.y - h.y + 0.9) < 1.8 + d.h / 2) },
  { id: 'walk', event: 'walked', once: true, when: (s, h) => h },
  { id: 'call', event: 'call', when: (s, h) => h && s.humans.some((o) => o !== h && o.alive && !o.host && !o.gone && Math.hypot(o.x - h.x, o.y - h.y) < 11) },
  { id: 'all', event: 'together', once: true, when: (s, h) => h && s.hosts().length > 1 },
  { id: 'release', event: 'thread_out', after: 12, when: (s, h) => h },
  { id: 'letone', event: 'thread_out', once: true, when: (s, h) => !h && s.crowd && s.flags.open && !s.flags.under && s.hosts().length },
  { id: 'cycle', event: 'cycled', when: (s, h) => !h && !s.crowd && s.hosts().length > 0 },
  { id: 'move', event: 'moved', once: true, when: (s, h) => !h },
  { id: 'shed', event: 'shed', once: true, when: (s, h) => !h && s.creature.mass > 1 && tightPipeNear(s) },
  { id: 'dim', event: 'dim_on', when: (s, h) => !h && s.has('dim') && s.creature.dim < 0.1 && (s.creature.seen > 0.2 || near(s, s.lamps, 14, (l) => l.kind === 'arc' && l.on && !l.broken) || near(s, s.humans, 9, (o) => o.weapon && o.alive && !o.host)) },
  { id: 'surge', event: 'surge', when: (s, h) => !h && s.has('surge') && (near(s, s.doors, 5, (d) => !d.broken && (d.kind === 'plank' || d.kind === 'glass')) || near(s, s.humans, 4, (o) => o.weapon && o.alive && !o.host)) },
  { id: 'thread', event: 'thread_in', when: (s, h) => !h && s.has('thread') && s.creature.mass > 1 && s.hosts().length < s.maxThreads() && nearestTarget(s, { forThread: true }) },
  { id: 'reach', event: 'grab', when: (s, h) => !h && !s.creature.grab && nearestTarget(s, { only: 'human' }) },
  { id: 'device', event: 'use', when: (s, h) => !h && nearestTarget(s, { only: 'device', max: 5 }) },
  { id: 'lamp', event: 'lamp_break', when: (s, h) => !h && s.creature.seen < 0.1 && nearestTarget(s, { only: 'lamp', max: 4 }) },
  { id: 'hum', event: 'hum', after: 25, when: (s, h) => !h },
  { id: 'map', event: 'map', once: true, after: 60, when: () => true },
];

// Shows one button hint at a time, only when it is useful right now, and stops once you have done it twice.
export class Teach {
  constructor(layer, game) { this.game = game; this.node = el('p.lesson', { 'aria-live': 'polite' }); layer.append(this.node); this.reset(); }
  reset() { this.now = null; this.hold = 0; this.stuck = 0; this.t = 0; this.think = 0; this.walked = 0; this.moved = 0; this.last = null; this.mode = 'body'; this.modeT = 0; this.waits = {}; }

  // How often each verb has worked, kept in the save.
  count(id) { return this.game.progress.taught[id] || 0; }
  learned(l) { return this.count(l.id) >= (l.once ? 1 : ENOUGH); }
  done(event) {
    for (const l of TEACH) if (l.event === event && (event !== 'use' || (l.id === 'use') === (this.mode !== 'body'))) { this.game.progress.taught[l.id] = this.count(l.id) + 1; this.waits[l.id] = 0; if (this.now === l && (this.learned(l) || l.id === 'eat')) this.hold = Math.min(this.hold, 0.5); }
  }

  frame(sim, events, dt, playing) {
    if (!playing || sim.status !== 'play') { put(this.node, 'show', false); this.now = null; return; }
    this.t += dt; this.watch(sim, events, dt);
    if ((this.think -= dt) <= 0) { this.think = 0.25; this.choose(sim); }
    this.hold -= dt;
    if (this.now && this.hold <= 0) this.now = null;
    put(this.node, 'show', !!this.now);
    if (this.now) this.show(this.now);
  }

  // Real progress resets the clock that notices a player who is stuck.
  watch(sim, events, dt) {
    const cr = sim.creature, h = drivenHost(sim), last = this.last || cr;
    if (sim.control.mode !== this.mode) { if (this.mode !== 'body' && sim.control.mode === 'all') this.done('together'); this.mode = sim.control.mode; this.modeT = 0; }
    this.modeT += dt; this.stuck += dt;
    this.moved += Math.hypot(cr.x - last.x, cr.y - last.y); this.last = { x: cr.x, y: cr.y };
    if (this.moved > 7) { this.moved = 0; if (!this.learned(TEACH.find((l) => l.id === 'move'))) this.done('moved'); }
    if (h) { this.walked += Math.abs(h.vx) * dt; if (this.walked > 3) { this.walked = 0; this.done('walked'); } }
    if (sim.control.id !== this.lastId) { if (this.lastId === null && sim.control.id && !events.some((e) => e.type === 'thread_in')) this.done('cycled'); this.lastId = sim.control.id; }
    for (const e of events) { this.done(e.type); if (['eat', 'thread_in', 'door_break', 'nest_wake', 'checkpoint', 'objective', 'pickup', 'use'].includes(e.type)) this.stuck = 0; }
  }

  choose(sim) {
    const h = drivenHost(sim), stuck = this.stuck > STRUGGLE;
    for (const l of TEACH) {
      if (sim.playAs && l.id !== 'use') continue; // the diver knows his job
      if (this.learned(l) && !stuck) continue;
      if (l.after && (l.id === 'release' ? this.modeT : this.t) < l.after && !stuck) continue;
      if (!l.when(sim, h)) { if (this.now === l) this.hold = Math.min(this.hold, 0.3); continue; }
      // Someone who knows the verb gets it back for a moment, not for good.
      if (this.learned(l)) { if (this.t - (this.waits[l.id] || -99) < 40 && this.now !== l) continue; if (this.now !== l) { this.waits[l.id] = this.t; this.now = l; this.hold = BACK_FOR; } return; }
      this.now = l; this.hold = 1.2;
      return;
    }
  }

  show(l) {
    const input = this.game.input, id = l.id === 'move' && input.device !== 'pad' && (input.device === 'touch' || this.t > 7) ? 'flow' : l.id;
    const [action, words, other = {}] = LESSONS[id], text = other[input.device] || words, second = id === 'flow' && input.device === 'mouse';
    put(this.node, 'html', glyph(input, action) + `<span>${text}</span>` + (second ? `<small>or</small>${glyph(input, 'move')}` : ''));
  }
}
