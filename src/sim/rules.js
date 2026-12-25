import { setDoor, lockDoor, breakDoor, breakLamp } from './things.js';
import { sendMover, powerMover, dropCargo } from './movers.js';
import { takeHost, releaseHost, releaseAll } from './threads.js';
import { orderGoto, damageHuman } from './humans.js';
import { hurtCreature, moveBody } from './creature.js';
import { dropGrab } from './reach.js';
import { headCount } from './mind.js';

// Level scripting: conditions are strings, actions are small arrays. See docs/CONTRACT.md.
const COMPARE = /^(mass|time|eatencount|threads)(>=|<=)(\d+(?:\.\d+)?)$/;
const parsed = new Map();

function parse(cond) {
  if (parsed.has(cond)) return parsed.get(cond);
  const m = COMPARE.exec(cond), i = cond.indexOf(':');
  const out = m ? { kind: m[1], atLeast: m[2] === '>=', n: +m[3] } : { kind: i < 0 ? cond : cond.slice(0, i), id: i < 0 ? '' : cond.slice(i + 1) };
  parsed.set(cond, out);
  return out;
}

const NUMBERS = { mass: (s) => s.creature.mass, time: (s) => s.t, eatencount: (s) => s.stats.eaten, threads: (s) => s.hosts().length };
const inside = (o, x, y) => !!o && Math.abs(x - o.x) <= o.w / 2 && Math.abs(y - o.y) <= o.h / 2;

const UNTROUBLED = new Set(['idle', 'patrol', 'return', 'greet', 'scripted', 'called', 'look']);

const CONDITIONS = {
  zone: (s, o) => s.creature.alive && inside(o, s.creature.x, s.creature.y),
  zonehost: (s, o) => s.hosts().some((h) => inside(o, h.x, h.y - 0.9)),
  zoneany: (s, o) => s.humans.some((h) => h.alive && !h.gone && inside(o, h.x, h.y - 0.9)),
  used: (s, o) => !!o && o.used > 0,
  open: (s, o) => !!o && o.open > 0.5,
  broken: (s, o) => !!o && !!o.broken,
  dead: (s, o) => !!o && o.alive === false,
  eaten: (s, o) => !!o && !!o.gone,
  held: (s, o) => !!o && !!o.host,
  nest: (s, o) => !!o && !!o.on,
  flag: (s, o, id) => !!s.flags[id],
  has: (s, o, id) => s.has(id),
  calm: (s, o) => !!o && !s.alarm && s.humans.every((h) => !h.alive || h.gone || h.host || !inside(o, h.x, h.y - 0.9) || UNTROUBLED.has(h.state)),
  alldead: (s, o, id) => s.humans.every((h) => !h.alive || (id !== 'all' && h.kind !== id)),
};

export function testCondition(sim, cond) {
  if (Array.isArray(cond)) return cond.every((c) => testCondition(sim, c));
  if (cond[0] === '!') return !testCondition(sim, cond.slice(1));
  const { kind, id, atLeast, n } = parse(cond);
  if (n !== undefined) return atLeast ? NUMBERS[kind](sim) >= n : NUMBERS[kind](sim) <= n;
  return kind in CONDITIONS ? CONDITIONS[kind](sim, sim.byId(id), id) : false;
}

export function stepRules(sim, dt) {
  for (const rule of sim.rules) {
    if (rule.done) continue;
    const ok = testCondition(sim, rule.when);
    const now = ok && !rule.was;
    rule.was = ok; if (now && rule.once !== false) rule.done = true; // noted first: a checkpoint in the list must not play the rule again
    if (now) sim.run(rule.do);
  }
  // A list with ['wait', n] in it continues here later, the oldest first.
  const due = [];
  sim.waiting = sim.waiting.filter((w) => (w.t -= dt) > 0 || !due.push(w));
  for (const w of due) sim.run(w.rest);
}

export function runActions(sim, list) {
  for (let i = 0; i < list.length; i++) {
    const [name, a, b, c] = list[i];
    if (name === 'wait') { sim.waiting.push({ t: a, rest: list.slice(i + 1) }); return; }
    if (name === 'checkpoint') { if (i + 1 < list.length) sim.waiting.push({ t: 0, rest: list.slice(i + 1) }); safely(sim, a); return; } // what is still to come is saved with it
    const fn = ACTIONS[name];
    if (fn) fn(sim, a, b, c);
  }
}

// Never remembers a moment in which somebody is hunting. With a mark, that is where the body wakes up.
function safely(sim, id) {
  if (sim.creature.seen > 0.2 || sim.t - sim.creature.hitAt < 1 || !sim.creature.alive) sim.waiting.push({ t: 0.5, rest: [['checkpoint', id]] });
  else sim.checkpoint(false, sim.byId(id));
}

const here = (sim) => [sim.creature.x, sim.creature.y];
const has = (o, key) => !!o && key in o;

// Power to one thing or to everything on a circuit. Lamps and hazards switch, devices go live or dead, movers run or stop, a helmet lamp goes on or off.
function switchAll(s, id, on) {
  const who = s.byId(id);
  if (has(who, 'lampOn')) { who.lampOn = on; s.emit('lamp_flicker', who.x, who.y - 1.5, { id, on }); return; }
  for (const l of s.lamps) if (l.id === id || l.circuit === id) { if (l.on !== on && !l.broken) { l.on = on; l.quiet = false; s.emit('lamp_flicker', l.x, l.y, { id: l.id, on }); } }
  for (const o of [...s.hazards, ...s.devices]) if (o.id === id || o.circuit === id) o.enabled = on;
  for (const m of s.movers) if (m.id === id || m.circuit === id) powerMover(m, on);
}

// Doors swing, movers go to their other end, the rest is switched.
function toggle(s, id) {
  const o = s.byId(id);
  if (has(o, 'target') && has(o, 'locked')) return setDoor(s, o, !o.target);
  if (has(o, 'toB')) return sendMover(o);
  const one = o || [...s.lamps, ...s.hazards, ...s.devices].find((q) => q.circuit === id);
  if (one) switchAll(s, id, !(has(one, 'enabled') ? one.enabled : one.on));
}

const door = (s, id, act) => { const d = s.byId(id); if (has(d, 'locked')) act(d); };
const person = (s, id, act) => { const h = s.byId(id); if (has(h, 'fear') && h.alive && !h.gone) act(h); };

const ACTIONS = {
  // ['if', condition, list, list otherwise]. Both may contain waits.
  if: (s, cond, yes, no) => s.run((testCondition(s, cond) ? yes : no) || []),
  // Lamps that are meant to go out: nobody wonders about the bulb.
  die: (s, id) => { for (const l of s.lamps) if ((l.id === id || l.circuit === id) && l.on && !l.broken) { l.quiet = true; l.on = false; s.emit('lamp_die', l.x, l.y, { id: l.id, kind: l.kind }); } },
  // Remembers who is in a zone; `rollcall` later asks whether they still are, and runs a list if nobody is missing.
  muster: (s, id) => { const z = s.byId(id); s.flags.guests = s.humans.filter((h) => h.alive && !h.gone && inside(z, h.x, h.y - 0.9)).map((h) => h.id); },
  rollcall: (s, all) => { const lost = headCount(s, s.flags.guests || []); s.emit('rollcall', ...here(s), { missing: lost ? lost.id : null }); if (!lost) s.run(all || []); },
  open: (s, id) => door(s, id, (d) => setDoor(s, d, true)),
  close: (s, id) => door(s, id, (d) => setDoor(s, d, false)),
  toggle,
  lock: (s, id) => door(s, id, (d) => lockDoor(s, d)),
  unlock: (s, id) => door(s, id, (d) => { d.locked = false; }),
  break: (s, id) => { const o = s.byId(id); if (has(o, 'locked')) breakDoor(s, o); else if (has(o, 'taken')) breakLamp(s, o); else if (has(o, 'hp') && !has(o, 'fear')) s.hurtProp(o, 99); },
  on: (s, id) => switchAll(s, id, true),
  off: (s, id) => switchAll(s, id, false),
  say: (s, key) => s.emit('say', ...here(s), { key }),
  bark: (s, id, key) => person(s, id, (h) => { h.bark = { key, text: null, t: 4 }; h.hush = 4; s.emit('bark', h.x, h.y - h.h, { id, key }); }),
  intercom: (s, key) => s.emit('intercom', ...here(s), { key }),
  objective: (s, key) => { s.objective = key; s.emit('objective', ...here(s), { key }); },
  give: (s, what) => { if (!s.powers.includes(what)) s.powers.push(what); s.gatherCrowd(); s.emit('give', ...here(s), { what }); },
  water: (s, id, level, rate) => { const w = s.byId(id); if (w) { w.target = level; w.rate = rate; s.emit('water', (w.x0 + w.x1) / 2, w.level, { id }); } },
  flag: (s, name, v) => { s.flags[name] = v === undefined ? true : v; s.emit('flag', ...here(s), { name }); },
  spawn: (s, what) => s.spawn(what),
  alarm: (s, on) => { s.alarm = on !== false; s.emit('alarm', ...here(s), { on: s.alarm }); },
  camera: (s, id, zoom, t) => { const m = s.byId(id); if (m) s.camera.override = { x: m.x, y: m.y, zoom: zoom || 1, t: t || 2 }; },
  shake: (s, amount) => s.emit('shake', ...here(s), { amount }),
  music: (s, cue) => s.emit('music', ...here(s), { cue }),
  scene: (s, key) => s.emit('scene', ...here(s), { key }),
  exit: (s, to) => { s.status = 'exit'; s.exitTo = to || null; s.emit('exit', ...here(s), { to }); },
  kill: (s, id) => person(s, id, (h) => damageHuman(s, h, 999, 'script')),
  goto: (s, id, mark) => { const m = s.byId(mark); if (m) person(s, id, (h) => { if (!h.host && !h.held) orderGoto(s, h, m.x, m.y); }); },
  engine: (s, on) => { s.engine = on !== false; s.emit('engine', ...here(s), { on: s.engine }); },
  goal: (s, id) => { s.goal = id || null; s.creature.trailAt = -1; },
  drop: (s, id) => dropCargo(s, id),
  shock: (s, id, seconds) => { const w = s.byId(id); if (w) w.shock = seconds || 3; },
  host: (s, id) => { if (id === 'all') for (const h of s.humans) { if (h.kind !== 'suit') takeHost(s, h); } else person(s, id, (h) => takeHost(s, h)); },
  free: (s, id) => { if (id === 'all') releaseAll(s); else person(s, id, (h) => releaseHost(s, h)); },
  thunder: (s) => { s.flash = 1; s.emit('thunder', ...here(s)); },
  // The sea throws the body back at a mark, a light poorer (the light drifts there and can be taken again).
  wash: (s, id) => {
    const m = s.byId(id);
    if (!m || !s.creature.alive) return;
    s.emit('splash', ...here(s), { power: 1 });
    dropGrab(s); moveBody(s, m.x, m.y);
    if (s.creature.mass > 1) hurtCreature(s, 1, 'sea');
    s.emit('splash', ...here(s), { power: 0.6 });
  },
};
