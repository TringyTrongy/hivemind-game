import { setDoor, breakDoor } from './things.js';
import { orderGoto, damageHuman } from './humans.js';
import { hurtCreature } from './creature.js';

// Level scripting: conditions are strings, actions are small arrays. See docs/CONTRACT.md.
export function testCondition(sim, cond) {
  if (Array.isArray(cond)) return cond.every((c) => testCondition(sim, c));
  if (cond[0] === '!') return !testCondition(sim, cond.slice(1));
  const m = /^(mass|time|eatencount|threads)(>=|<=)(\d+(?:\.\d+)?)$/.exec(cond);
  if (m) {
    const v = { mass: sim.creature.mass, time: sim.t, eatencount: sim.stats.eaten, threads: sim.hosts().length }[m[1]];
    return m[2] === '>=' ? v >= +m[3] : v <= +m[3];
  }
  const i = cond.indexOf(':'), kind = i < 0 ? cond : cond.slice(0, i), id = cond.slice(i + 1), o = sim.byId(id);
  const inZone = (x, y) => o && Math.abs(x - o.x) <= o.w / 2 && Math.abs(y - o.y) <= o.h / 2;
  switch (kind) {
    case 'zone': return sim.creature.alive && inZone(sim.creature.x, sim.creature.y);
    case 'zonehost': return sim.hosts().some((h) => inZone(h.x, h.y - 0.9));
    case 'zoneany': return sim.humans.some((h) => h.alive && !h.gone && inZone(h.x, h.y - 0.9));
    case 'used': return !!o && o.used > 0;
    case 'open': return !!o && o.open > 0.5;
    case 'dead': return !!o && !o.alive;
    case 'eaten': return !!o && !!o.gone;
    case 'held': return !!o && !!o.host;
    case 'flag': return !!sim.flags[id];
    case 'alldead': return sim.humans.filter((h) => h.kind === id || id === 'all').every((h) => !h.alive);
    default: return false;
  }
}

export function stepRules(sim, dt) {
  for (const rule of sim.rules) {
    if (rule.done) continue;
    const ok = testCondition(sim, rule.when);
    if (ok && !rule.was) { sim.run(rule.do); if (rule.once !== false) rule.done = true; }
    rule.was = ok;
  }
  // A list with ['wait', n] in it continues here later.
  for (let i = sim.waiting.length - 1; i >= 0; i--) {
    const w = sim.waiting[i];
    if ((w.t -= dt) > 0) continue;
    sim.waiting.splice(i, 1);
    sim.run(w.rest);
  }
}

export function runActions(sim, list) {
  for (let i = 0; i < list.length; i++) {
    const [name, a, b, c] = list[i];
    if (name === 'wait') { sim.waiting.push({ t: a, rest: list.slice(i + 1) }); return; }
    const fn = ACTIONS[name];
    if (fn) fn(sim, a, b, c);
  }
}

const here = (sim) => [sim.creature.x, sim.creature.y];
const onCircuit = (sim, id) => [...sim.lamps, ...sim.hazards, ...sim.devices, ...sim.movers].filter((o) => o.id === id || o.circuit === id);
const switchAll = (sim, id, on) => { const who = sim.byId(id); if (who && 'lampOn' in who) { who.lampOn = on; sim.emit('lamp_flicker', who.x, who.y - 1.5, { id, on }); return; } for (const o of onCircuit(sim, id)) { if ('enabled' in o) o.enabled = on; else o.on = on; if ('level' in o) sim.emit('lamp_flicker', o.x, o.y, { id: o.id, on }); } };

const ACTIONS = {
  open: (s, id) => { const d = s.byId(id); if (d) setDoor(s, d, true); },
  close: (s, id) => { const d = s.byId(id); if (d) setDoor(s, d, false); },
  toggle: (s, id) => { const d = s.byId(id); if (!d) return switchAll(s, id, !onCircuit(s, id).some((o) => ('enabled' in o ? o.enabled : o.on))); if ('target' in d) setDoor(s, d, !d.target); else if ('toB' in d) { d.toB = !d.toB; d.on = true; } else switchAll(s, id, !d.on); },
  lock: (s, id) => { const d = s.byId(id); if (d) d.locked = true; },
  unlock: (s, id) => { const d = s.byId(id); if (d) d.locked = false; },
  break: (s, id) => { const d = s.byId(id); if (d) breakDoor(s, d); },
  on: (s, id) => switchAll(s, id, true),
  off: (s, id) => switchAll(s, id, false),
  say: (s, key) => s.emit('say', ...here(s), { key }),
  bark: (s, id, key) => { const h = s.byId(id); if (h && h.alive) { h.bark = { key, text: null, t: 4 }; s.emit('bark', h.x, h.y - h.h, { id, key }); } },
  intercom: (s, key) => s.emit('intercom', ...here(s), { key }),
  objective: (s, key) => { s.objective = key; s.emit('objective', ...here(s), { key }); },
  goal: (s, id) => { s.goal = id || null; }, // where the hum points
  give: (s, what) => { if (!s.powers.includes(what)) s.powers.push(what); s.emit('give', ...here(s), { what }); },
  water: (s, id, level, rate) => { const w = s.byId(id); if (w) { w.target = level; w.rate = rate; s.emit('water', (w.x0 + w.x1) / 2, w.level, { id }); } },
  flag: (s, name, v) => { s.flags[name] = v === undefined ? true : v; s.emit('flag', ...here(s), { name }); },
  spawn: (s, what) => s.spawn(what),
  alarm: (s, on) => { s.alarm = on !== false; s.emit('alarm', ...here(s), { on: s.alarm }); },
  camera: (s, id, zoom, t) => { const m = s.byId(id); if (m) s.camera.override = { x: m.x, y: m.y, zoom: zoom || 1, t: t || 2 }; },
  shake: (s, amount) => s.emit('shake', ...here(s), { amount }),
  checkpoint: (s) => s.checkpoint(),
  music: (s, cue) => s.emit('music', ...here(s), { cue }),
  scene: (s, key) => s.emit('scene', ...here(s), { key }),
  exit: (s, to) => { s.status = 'exit'; s.exitTo = to || null; s.emit('exit', ...here(s), { to }); },
  kill: (s, id) => { const h = s.byId(id); if (h) damageHuman(s, h, 99, 'script'); },
  goto: (s, id, mark) => { const h = s.byId(id), m = s.byId(mark); if (h && m && h.alive && !h.host) orderGoto(s, h, m.x, m.y); },
  engine: (s, on) => { s.engine = on !== false; s.emit('engine', ...here(s), { on: s.engine }); },
  thunder: (s) => { s.flash = 1; s.emit('thunder', ...here(s)); },
  // The sea throws the body back at a mark, a light poorer (the light drifts there and can be taken again).
  wash: (s, id) => { const m = s.byId(id), cr = s.creature; if (!m || !cr.alive) return; s.emit('splash', cr.x, cr.y, { power: 1 }); cr.x = m.x; cr.y = m.y; cr.vx = cr.vy = 0; cr.grab = null; cr.trail = [{ x: m.x, y: m.y }]; for (const n of cr.nodes) { n.x = m.x; n.y = m.y; n.vx = n.vy = 0; } if (cr.mass > 1) hurtCreature(s, 1, 'sea'); s.emit('splash', cr.x, cr.y, { power: 0.6 }); },
};
