import { DT, CREATURE as C } from '../config.js';
import { boxFree, pushCircle } from './grid.js';
import { hurtCreature } from './creature.js';
import { damageHuman } from './humans.js';
import { launch } from './bodies.js';

// Lifts, crane hooks and pistons: solid boxes that travel between two points, carrying what stands on them.
// They hurt and shove people, and stop rather than kill the creature.
const PAUSE = 1.5, CRUSH_AGAIN = 0.8;

export function makeMover(d) {
  return {
    id: d.id, kind: d.kind || 'lift', x: d.x, y: d.y, w: d.w, h: d.h, vx: 0, vy: 0, a: { x: d.x, y: d.y }, b: { x: d.x, y: d.y }, to: d.to || null,
    speed: d.speed || 2.5, auto: !!d.auto, on: !!d.auto, off: false, toB: !!d.auto, pause: d.pause ?? PAUSE, wait: d.phase || 0, circuit: d.circuit || null, bite: 0, stuck: 0,
  };
}

// Sends a mover to its other end, or to the end that is asked for.
export function sendMover(m, toB = !m.toB) { m.toB = toB; m.on = true; m.wait = 0; }

// Power on: an automatic one goes to and fro, any other goes to its far end. Power off: an automatic one sinks back to where it began.
export function powerMover(m, on) {
  if (m.auto) { m.on = true; m.off = !on; if (!on) m.toB = false; } else if (on) sendMover(m, true); else m.on = false;
}

export function stepMovers(sim) {
  for (const m of sim.movers) {
    m.vx = m.vy = 0; m.bite -= DT;
    if (m.on) travel(sim, m);
  }
  for (const p of sim.props) if (p.hung) hang(sim, p);
}

function travel(sim, m) {
  const goal = m.toB ? m.b : m.a, dx = goal.x - m.x, dy = goal.y - m.y, d = Math.hypot(dx, dy);
  if (d < 1e-6) return arrive(m);
  const step = Math.min(d, m.speed * DT), sx = (dx / d) * step, sy = (dy / d) * step, riders = ridersOf(sim, m);
  m.x += sx; m.y += sy; m.vx = sx / DT; m.vy = sy / DT;
  if (makeRoom(sim, m, riders)) { for (const o of riders) { o.x += sx; o.y += sy; } m.stuck = 0; return; }
  m.x -= sx; m.y -= sy; m.vx = m.vy = 0; m.stuck += DT;
  if (m.auto && !m.off && m.stuck > 0.25) { m.toB = !m.toB; m.stuck = 0; m.wait = 0; }
}

function arrive(m) {
  if (!m.auto || m.off) { m.on = false; return; }
  m.wait += DT;
  if (m.wait >= m.pause) { m.wait = 0; m.toB = !m.toB; }
}

// People, props and the creature on top. A resting creature also clings to the sides and the underside.
function ridersOf(sim, m) {
  const top = m.y - m.h / 2, on = (x, foot, w) => Math.abs(x - m.x) < (m.w + w) / 2 && Math.abs(foot - top) < 0.12, list = [];
  for (const h of sim.humans) if (!h.gone && !h.held && on(h.x, h.y, h.w)) list.push(h);
  for (const p of sim.props) if (!p.broken && !p.held && !p.hung && on(p.x, p.y + p.h / 2, p.w)) list.push(p);
  const cr = sim.creature, gap = Math.hypot(Math.max(0, Math.abs(cr.x - m.x) - m.w / 2), Math.max(0, Math.abs(cr.y - m.y) - m.h / 2));
  if (gap < C.radius + 0.12 && cr.speed < 3) list.push(cr, ...cr.nodes);
  return list;
}

function makeRoom(sim, m, riders) {
  for (const h of sim.humans) if (!h.gone && h.alive && !(h.held && !h.thrown) && !riders.includes(h) && overlaps(m, h.x, h.y - h.h / 2, h.w, h.h)) pushPerson(sim, m, h);
  for (const h of riders) if (h.pose && h.alive && m.vy < 0 && !boxFree(sim.wallSolid, h.x, h.y + m.vy * DT, h.w, h.h, m)) squeeze(sim, m, h);
  for (const p of sim.props) if (!p.broken && !p.held && !p.hung && !riders.includes(p) && overlaps(m, p.x, p.y, p.w, p.h) && !pushProp(sim, m, p)) return false;
  return !sim.creature.alive || pushCreature(sim, m);
}

const overlaps = (m, x, y, w, h) => Math.abs(x - m.x) < (m.w + w) / 2 - 0.02 && Math.abs(y - m.y) < (m.h + h) / 2 - 0.02;

// Out of the way in the direction of travel, else to the nearer side. False when there is nowhere to go.
function pushOut(sim, m, x, y, w, h) {
  const along = Math.abs(m.vy) > Math.abs(m.vx) ? [m.x, m.y] : [m.x + Math.sign(m.vx) * ((m.w + w) / 2 + 0.01), y];
  const side = Math.sign(x - m.x) || 1, beside = (s) => [m.x + s * ((m.w + w) / 2 + 0.01), y];
  const ways = Math.abs(m.vy) > Math.abs(m.vx) ? [[x, m.y + Math.sign(m.vy) * ((m.h + h) / 2 + 0.01)], beside(side), beside(-side)] : [along, [x, m.y - (m.h + h) / 2 - 0.01]];
  return ways.find(([a, b]) => boxFree(sim.wallSolid, a, b + h / 2, w, h, m)) || null;
}

function pushPerson(sim, m, h) {
  const way = pushOut(sim, m, h.x, h.y - h.h / 2, h.w, h.h), sideways = way && Math.abs(way[0] - h.x) > 0.02;
  if (!way) return squeeze(sim, m, h);
  h.x = way[0]; h.y = way[1] + h.h / 2;
  if (sideways && Math.abs(m.vy) > 0) { bite(sim, m, h, 1); launch(sim, h, Math.sign(way[0] - m.x) * 4, -2); } else if (m.speed > 5) { bite(sim, m, h, 1); launch(sim, h, m.vx * 1.2, Math.min(-2, m.vy)); }
}

function squeeze(sim, m, h) { bite(sim, m, h, 3); }

function bite(sim, m, h, damage) {
  if (m.bite > 0) return;
  m.bite = CRUSH_AGAIN;
  damageHuman(sim, h, damage, 'crush');
  sim.emit('slam', h.x, h.y - 1, { power: 0.8, kind: 'human', id: h.id });
}

function pushProp(sim, m, p) {
  const way = pushOut(sim, m, p.x, p.y, p.w, p.h);
  if (way) { p.x = way[0]; p.y = way[1]; return true; }
  if (p.tough) return false;
  sim.hurtProp(p, 99);
  return true;
}

// The body slips out if it can. If it cannot, the mover waits, and a fast one stings.
function pushCreature(sim, m) {
  const cr = sim.creature, to = { x: cr.x, y: cr.y };
  pushCircle(sim.creatureSolid, to, C.radius); pushCircle(sim.creatureSolid, to, C.radius);
  const gap = Math.hypot(Math.max(0, Math.abs(to.x - m.x) - m.w / 2), Math.max(0, Math.abs(to.y - m.y) - m.h / 2));
  if (gap > C.radius - 0.12 && !sim.creatureSolid(Math.floor(to.x), Math.floor(to.y))) { cr.x = to.x; cr.y = to.y; return true; }
  if (m.speed > 4 && m.bite <= 0) { m.bite = CRUSH_AGAIN; sim.emit('slam', cr.x, cr.y, { power: 0.7, kind: 'body' }); hurtCreature(sim, 0.4, 'crush'); }
  return false;
}

// Cargo on a hook follows it until something drops it.
function hang(sim, p) {
  const m = p.hung === true ? null : sim.byId(p.hung);
  p.vx = p.vy = 0;
  if (!m) return;
  p.x = m.x; p.y = m.y + m.h / 2 + p.h / 2;
}

export function dropCargo(sim, id) {
  for (const p of sim.props) if (p.hung && (p.id === id || p.hung === id)) { p.hung = null; p.vy = 1; sim.emit('drop', p.x, p.y, { kind: 'cargo', id: p.id }); }
}
