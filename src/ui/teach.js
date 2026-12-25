import { el, put } from './dom.js';
import { glyph } from './glyphs.js';
import { LESSONS, THINGS } from './words.js';
import { nearestTarget, drivenHost } from './aim.js';
import { tightPipeNear } from './touch.js';

const ENOUGH = 2, STRUGGLE = 25; // good uses until it is learned; seconds of getting nowhere until it comes back
const DWELL = 0.5, LEAST = 1.8, MOST = 8, TOLD = 4.5, REST = 22; // seconds: how long the moment must last, a hint stays at least and at most, and then keeps quiet

// Each lesson: when it makes sense (checked in this order), and the event that proves it was understood.
// `quick` ones come at once and may push another aside, `calm` ones wait until nobody is after you.
// `tell` ones have no button: they are said once, and that is all.
const near = (sim, list, r, ok) => list.some((o) => Math.hypot(o.x - sim.creature.x, o.y - sim.creature.y) < r && ok(o));
const facing = (s, h) => (h ? s.devices.find((d) => Math.abs(d.x - h.x) < 1.8 + d.w / 2 && Math.abs(d.y - h.y + 0.9) < 1.8 + d.h / 2) : nearestTarget(s, { only: 'device', max: 5 })?.o);
const holding = (sim, kind) => sim.creature.grab?.kind === kind;
const lure = (sim) => sim.creature.seen < 0.05 && !sim.creature.grab && (sim.creature.inDuct || !!sim.creature.wall) && near(sim, sim.humans, 15, (h) => h.alive && !h.host && !h.gone && h.pose !== 'sleep' && h.mood !== 'alarmed' && h.mood !== 'panicked') && !nearestTarget(sim);
const TEACH = [
  { id: 'feast', tell: true, once: true, quick: true, when: (s, h) => !h && s.creature.feast > 0 },
  { id: 'live', tell: true, once: true, quick: true, when: (s) => { const o = s.byId(s.control.id) || s.creature; return s.waters.some((w) => w.shock > 0 && o.x > w.x0 - 6 && o.x < w.x1 + 6 && Math.abs(o.y - w.level) < 9); } },
  { id: 'eat', event: 'eat', quick: true, when: (s) => holding(s, 'human') },
  { id: 'throw', event: 'throw', quick: true, when: (s) => holding(s, 'prop') && s.creature.grab.t > 0.4 },
  { id: 'greet', tell: true, once: true, quick: true, when: (s, h, now) => h && now < 5 },
  { id: 'fire', event: 'shot', when: (s, h) => h?.weapon },
  { id: 'use', event: 'use', quick: true, when: (s, h) => h && facing(s, h) },
  { id: 'walk', event: 'walked', once: true, quick: true, when: (s, h) => h },
  { id: 'call', event: 'call', when: (s, h) => h && s.humans.some((o) => o !== h && o.alive && !o.host && !o.gone && Math.hypot(o.x - h.x, o.y - h.y) < 11) },
  { id: 'all', event: 'together', once: true, when: (s, h) => h && s.hosts().length > 1 },
  { id: 'release', event: 'thread_out', after: 12, when: (s, h) => h },
  { id: 'letone', event: 'thread_out', once: true, quick: true, when: (s, h) => !h && s.crowd && s.flags.open && !s.flags.under && s.hosts().length },
  { id: 'cycle', event: 'cycled', when: (s, h) => !h && !s.crowd && s.hosts().length > 0 },
  { id: 'move', event: 'moved', once: true, long: 14, when: (s, h, greeted, far) => !h && s.level.deck <= 1 && far < 4 },
  { id: 'shed', event: 'shed', once: true, when: (s, h) => !h && s.creature.mass > 1 && tightPipeNear(s) },
  { id: 'dim', event: 'dim_on', quick: true, when: (s, h) => !h && s.has('dim') && s.creature.dim < 0.1 && (s.creature.seen > 0.2 || near(s, s.lamps, 14, (l) => l.kind === 'arc' && l.on && !l.broken) || near(s, s.humans, 9, (o) => o.weapon && o.alive && !o.host)) },
  { id: 'surge', event: 'surge', when: (s, h) => !h && s.has('surge') && (near(s, s.doors, 5, (d) => !d.broken && (d.kind === 'plank' || d.kind === 'glass')) || near(s, s.humans, 4, (o) => o.weapon && o.alive && !o.host)) },
  { id: 'thread', event: 'thread_in', when: (s, h) => !h && s.has('thread') && s.creature.mass > 1 && s.hosts().length < s.maxThreads() && nearestTarget(s, { forThread: true }) },
  { id: 'reach', event: 'grab', when: (s, h) => !h && !s.creature.grab && nearestTarget(s, { only: 'human' }) },
  { id: 'device', event: 'use', calm: true, when: (s, h) => !h && facing(s, h) },
  { id: 'lamp', event: 'lamp_break', calm: true, when: (s, h) => !h && s.creature.seen < 0.1 && nearestTarget(s, { only: 'lamp', max: 4 }) },
  { id: 'knock', event: 'knock', once: true, after: 30, calm: true, when: (s, h) => !h && lure(s) },
  { id: 'hum', event: 'hum', after: 25, calm: true, when: (s, h) => !h },
  { id: 'map', event: 'map', once: true, after: 60, calm: true, when: () => true },
];

const MOVE = TEACH.find((l) => l.id === 'move');

// Shows one button hint at a time, only when it is useful right now, and stops once you have done it twice.
export class Teach {
  constructor(layer, game) { this.game = game; this.node = el('p.lesson', { 'aria-live': 'polite' }); layer.append(this.node); this.reset(); }
  reset() { this.now = null; this.shown = 0; this.leave = false; this.stuck = 0; this.t = 0; this.think = 0; this.walked = 0; this.far = 0; this.greeted = -99; this.last = null; this.lastId = null; this.mode = 'body'; this.modeT = 0; this.rest = {}; this.since = {}; put(this.node, 'show', false); }

  // How often each verb has worked, kept in the save.
  count(id) { return this.game.progress.taught[id] || 0; }
  learned(l) { return this.count(l.id) >= (l.once ? 1 : ENOUGH); }
  done(event) {
    for (const l of TEACH) if (l.event === event && (event !== 'use' || (l.id === 'use') === (this.mode !== 'body'))) {
      this.game.progress.taught[l.id] = this.count(l.id) + 1;
      if (this.now === l) { this.leave = true; this.shown = Math.max(this.shown, LEAST - 0.6); } // seen to work: a moment, and gone
    }
  }

  frame(sim, events, dt, playing) {
    if (!playing || sim.status !== 'play') { put(this.node, 'show', false); this.now = null; return; }
    this.t += dt; this.watch(sim, events, dt);
    if ((this.think -= dt) <= 0) { this.think = 0.25; this.choose(sim); }
    if (this.now && (this.shown += dt) > LEAST && this.leave) this.now = null;
    if (this.now?.tell && this.shown > TOLD) { const { taught } = this.game.progress; taught[this.now.id] = this.count(this.now.id) + 1; this.leave = true; }
    put(this.node, 'show', !!this.now);
    if (this.now) this.show(this.now, sim);
  }

  // Real progress resets the clock that notices a player who is stuck.
  watch(sim, events, dt) {
    const cr = sim.creature, h = drivenHost(sim), last = this.last || cr;
    if (sim.control.mode !== this.mode) { if (this.mode !== 'body' && sim.control.mode === 'all') this.done('together'); this.mode = sim.control.mode; this.modeT = 0; this.now = null; this.since = {}; }
    this.modeT += dt; this.stuck += dt;
    this.far += Math.min(2, Math.hypot(cr.x - last.x, cr.y - last.y)); this.last = { x: cr.x, y: cr.y }; // however it got there
    if (this.far > 4 && !this.learned(MOVE)) this.done('moved');
    if (h) { this.walked += Math.abs(h.vx) * dt; if (this.walked > 3) { this.walked = 0; this.done('walked'); } }
    if (sim.control.id !== this.lastId) { if (this.lastId === null && sim.control.id && !events.some((e) => e.type === 'thread_in')) this.done('cycled'); this.lastId = sim.control.id; }
    for (const e of events) { if (e.type === 'bark' && e.key === 'crew.greet') this.greeted = this.t; if (e.type === 'use' && !e.ok) continue; this.done(e.type); if (['eat', 'thread_in', 'door_break', 'nest_wake', 'checkpoint', 'objective', 'pickup', 'use'].includes(e.type)) this.stuck = 0; }
  }

  choose(sim) {
    const h = drivenHost(sim), stuck = this.stuck > STRUGGLE, cr = sim.creature, now = this.now;
    const hunted = cr.hurt > 0.3 || sim.humans.some((o) => o.alive && !o.host && o.state === 'attack' && Math.hypot(o.x - cr.x, o.y - cr.y) < 16);
    let best = null;
    for (const l of TEACH) {
      const knows = this.learned(l), early = l.after && (l.id === 'release' ? this.modeT : this.t) < l.after;
      // The diver knows his job. Someone who knows the verb gets it back when they are getting nowhere, for a moment.
      const fits = !(sim.playAs && l.id !== 'use' && l.id !== 'walk') && !(knows && (!stuck || l.tell)) && !(early && !stuck) && !(l.calm && hunted) && !(this.rest[l.id] > this.t) && l.when(sim, h, this.t - this.greeted, this.far);
      this.since[l.id] = fits ? this.since[l.id] ?? this.t : null;
      if (fits && !best && (l.quick || this.t < 1 || this.t - this.since[l.id] >= DWELL)) best = l;
    }
    if (now && (this.since[now.id] === null || this.shown > (now.long || MOST))) { this.leave = true; if (this.shown > MOST) this.rest[now.id] = this.t + REST * (this.learned(now) ? 3 : 1); }
    if (!best || best === now) { if (best === now && now) this.leave = this.shown > (now.long || MOST); return; }
    if (now && !best.quick && this.shown < LEAST) return;
    this.now = best; this.shown = 0; this.leave = false;
  }

  show(l, sim) {
    const { input } = this.game, [action, words, other = {}] = LESSONS[l.id], mouse = input.device === 'mouse', thing = l.id === 'use' || l.id === 'device' ? facing(sim, drivenHost(sim)) : null;
    if (thing || !this.thing) this.thing = thing;
    const text = sim.playAs && this.thing?.label ? this.thing.label.toLowerCase() : (other[input.device] || words).replace('{thing}', THINGS[this.thing?.type] || 'handle');
    const also = !mouse ? '' : l.id === 'move' ? `<small>or</small>${glyph(input, 'flow')}` : action === 'reach' ? `<small>or</small>${glyph(input, 'reachkey')}` : '';
    put(this.node, 'html', (action ? glyph(input, action) : '') + also + `<span>${text}</span>`);
  }
}
