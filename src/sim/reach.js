import { CREATURE as C, DT, clamp, TILE } from '../config.js';
import { raycast, moveBox } from './grid.js';
import { gainLight, setMass, hurtCreature } from './creature.js';
import { damageHuman } from './humans.js';
import { useDevice, breakLamp, breakDoor } from './things.js';

// Everything the creature does on purpose: reach, throw, eat, thread, surge, dim, shed, hum.
export function stepReach(sim, input, pressed) {
  const cr = sim.creature;
  if (!cr.alive) return;
  if (cr.eating) return stepEating(sim, cr);
  if (sim.control.mode !== 'body') { if (cr.grab) letGo(sim, cr, false); return; }
  if (pressed.grab) startGrab(sim, cr, input);
  if (cr.grab) { if (input.grab) holdGrab(sim, cr, input); else letGo(sim, cr, true); }
  if (sim.has('surge') && pressed.surge && cr.energy >= C.surgeCost) surge(sim, cr, input);
  if (cr.surge > 0) ram(sim, cr);
  const dim = sim.has('dim') && input.dim && cr.energy > 0.03 ? 1 : 0;
  if (dim && cr.dim < 0.1 && pressed.dim) sim.emit('dim_on', cr.x, cr.y);
  if (!dim && cr.dim > 0.9) sim.emit('dim_off', cr.x, cr.y);
  cr.dim += clamp(dim - cr.dim, -6 * DT, 6 * DT);
  if (pressed.hum && cr.hum > 1.2) { cr.hum = 0; sim.emit('hum', cr.x, cr.y); for (const h of sim.humans) if (h.alive && !h.host && Math.hypot(h.x - cr.x, h.y - cr.y) < 14) h.fear = Math.min(1, h.fear + 0.15); }
  if (pressed.shed && cr.mass > 1) {
    const l = cr.lights[cr.lights.length - 1];
    setMass(sim, cr, cr.mass - 1);
    sim.pickups.push({ id: 'e' + sim.tick, kind: 'egg', x: cr.x, y: cr.y, vx: 0, vy: 0, ttl: Infinity, value: 1, who: l.who, age: -1.5 });
    sim.emit('shed', cr.x, cr.y);
  }
  threading(sim, cr, input, pressed);
}

const reachOf = (cr) => C.reach + C.reachPerMass * cr.mass;

// The thing under the aim that a tendril could take hold of.
export function pickTarget(sim, ax, ay, forThread = false) {
  const cr = sim.creature, max = forThread ? C.threadRange : reachOf(cr);
  let best = null, bd = 1.5;
  const offer = (kind, o, x, y, bias = 0) => {
    const d = Math.hypot(x - ax, y - ay) + bias;
    if (d >= bd || Math.hypot(x - cr.x, y - cr.y) > max || blockedTo(sim, cr, x, y, o)) return;
    bd = d; best = { kind, o, x, y };
  };
  for (const h of sim.humans) {
    if (h.gone) continue;
    if (forThread && (!h.alive || h.host || h.kind === 'suit' || h.held)) continue;
    offer('human', h, h.x, clamp(ay, h.y - h.h, h.y), -0.4);
  }
  if (forThread) return best;
  for (const p of sim.props) if (!p.broken && p.weight <= 1 + cr.mass * 1.6) offer('prop', p, p.x, p.y);
  for (const d of sim.devices) if (['lever', 'valve', 'breaker'].includes(d.type)) offer('device', d, d.x, d.y, -0.2);
  for (const l of sim.lamps) if (!l.broken && l.kind !== 'screen') offer('lamp', l, l.x, l.y);
  for (const d of sim.doors) if (!d.broken && (d.kind === 'grate' || d.kind === 'heavy')) offer('door', d, clamp(ax, d.x - d.w / 2, d.x + d.w / 2), clamp(ay, d.y - d.h / 2, d.y + d.h / 2));
  return best;
}

function blockedTo(sim, cr, x, y, o) {
  const hit = raycast(sim.solidAt, cr.x, cr.y, x, y);
  return hit && !(o.w && Math.abs(hit.x - o.x) < o.w / 2 + 0.6 && Math.abs(hit.y - o.y) < o.h / 2 + 0.6 && o.kind !== undefined && 'pull' in o);
}

function startGrab(sim, cr, input) {
  const t = pickTarget(sim, input.ax, input.ay);
  sim.emit('whip', cr.x, cr.y, { ax: input.ax, ay: input.ay, hit: !!t });
  if (!t) {
    const dx = input.ax - cr.x, dy = input.ay - cr.y, d = Math.hypot(dx, dy) || 1, r = Math.min(d + 1, reachOf(cr));
    const wall = raycast(sim.solidAt, cr.x, cr.y, cr.x + (dx / d) * r, cr.y + (dy / d) * r);
    if (wall && wall.t > 0) cr.grab = { kind: 'wall', id: null, x: wall.x, y: wall.y, t: 0 };
    return;
  }
  if (t.kind === 'device') { useDevice(sim, t.o, null); cr.grab = { kind: 'device', id: t.o.id, x: t.x, y: t.y, t: 0 }; return; }
  if (t.kind === 'human' && t.o.kind === 'suit') { cr.grab = { kind: 'wall', id: null, x: t.x, y: t.y, t: 0 }; return; }
  cr.grab = { kind: t.kind, id: t.o.id, x: t.x, y: t.y, t: 0 };
  if (t.kind === 'human') {
    if (t.o.host) sim.releaseHost(t.o);
    t.o.held = true; t.o.climbing = 0; t.o.path = null;
    if (t.o.alive) sim.emit('scream', t.o.x, t.o.y - 1.5, { id: t.o.id, kind: t.o.kind, held: true });
    sim.witness(t.o);
  }
  if (t.kind === 'prop') t.o.held = true;
  sim.emit('grab', t.x, t.y, { kind: t.kind, id: t.o.id });
}

function holdGrab(sim, cr, input) {
  const g = cr.grab, o = g.id ? sim.byId(g.id) : null;
  g.t += DT;
  if (g.kind === 'wall') { // pull the body toward the anchor
    const dx = g.x - cr.x, dy = g.y - cr.y, d = Math.hypot(dx, dy);
    if (d > 0.9) { const pull = 46 * (cr.grip > 0.5 ? 0.5 : 1) * DT; cr.vx += (dx / d) * pull; cr.vy += (dy / d) * pull; cr.grip = Math.max(cr.grip, 0.3); }
    return;
  }
  if (!o || o.broken || o.gone) { cr.grab = null; return; }
  if (g.kind === 'device') { g.x = o.x; g.y = o.y; if (g.t > 0.4) cr.grab = null; return; }
  if (g.kind === 'lamp') { if (g.t > 0.22) { breakLamp(sim, o); cr.grab = null; } return; }
  if (g.kind === 'door') {
    const need = o.kind === 'heavy' ? 1.1 : 0.35;
    if (o.kind === 'heavy' && cr.mass < C.heavyMass) { if (g.t > 0.5) { sim.emit('smash', g.x, g.y, { kind: 'strain' }); cr.grab = null; } return; }
    o.pull = Math.min(1, o.pull + DT / need);
    if (o.pull >= 1) { breakDoor(sim, o, cr.x - o.x, cr.y - o.y); cr.grab = null; }
    return;
  }
  // Swing a person or prop toward the aim, no further than the reach.
  const isMan = g.kind === 'human', half = isMan ? o.h / 2 : 0, w = isMan ? 2.2 : Math.max(0.5, o.weight);
  let dx = input.ax - cr.x, dy = input.ay - cr.y; const d = Math.hypot(dx, dy), r = Math.min(d, reachOf(cr) * 0.8);
  if (d > 0) { dx *= r / d; dy *= r / d; }
  const px = o.x, py = o.y - half, force = (C.holdForce * (0.6 + cr.mass * 0.09)) / Math.sqrt(w);
  o.vx += ((cr.x + dx - px) * force - o.vx * 11) * DT; o.vy += ((cr.y + dy - py) * force - o.vy * 11) * DT;
  const sp = Math.hypot(o.vx, o.vy); if (sp > C.throwSpeed) { o.vx *= C.throwSpeed / sp; o.vy *= C.throwSpeed / sp; }
  const box = isMan ? { x: o.x, y: o.y - 0.35, w: 0.6, h: 0.9, vx: o.vx, vy: o.vy } : { x: o.x, y: o.y + o.h / 2, w: Math.min(o.w, 0.8), h: Math.min(o.h, 0.8), vx: o.vx, vy: o.vy };
  const hit = moveBox(sim.propSolid, () => false, box, DT);
  if (isMan) { o.x = box.x; o.y = box.y + 0.35; o.a = clamp(o.vx * 0.05, -1.2, 1.2); } else { o.x = box.x; o.y = box.y - o.h / 2; o.va = o.vx * 0.6; o.a += o.va * DT; }
  const bump = Math.max(hit.left || hit.right ? Math.abs(hit.vx) : 0, hit.floor || hit.ceil ? Math.abs(hit.vy) : 0);
  if (hit.left || hit.right) o.vx = -hit.vx * 0.25; if (hit.floor || hit.ceil) o.vy = -hit.vy * 0.25;
  if (bump > 9) { sim.emit('slam', box.x, box.y, { power: clamp(bump / 24, 0, 1), kind: g.kind }); sim.noise(o.x, o.y, 0.8); if (isMan) damageHuman(sim, o, bump * 0.09, 'slam'); }
  if (sp > 9) for (const h of sim.humans) if (h !== o && h.alive && !h.gone && Math.hypot(h.x - o.x, h.y - 0.9 - (o.y - half)) < 0.8) { damageHuman(sim, h, 1.2, 'hit'); h.vx += o.vx * 0.5; h.stun = 1.2; sim.emit('slam', h.x, h.y - 1, { power: 0.5, kind: 'human' }); }
  g.x = o.x; g.y = o.y - half;
  if (isMan && Math.hypot(cr.x - o.x, cr.y - (o.y - half)) < C.eatRange + cr.mass * 0.03 && g.t > 0.15 && Math.hypot(input.ax - cr.x, input.ay - cr.y) < 1.8) {
    cr.eating = { id: o.id, k: 0 }; cr.grab = null; o.stun = 9;
    sim.emit('eat_start', o.x, o.y - 1, { id: o.id });
  }
}

function letGo(sim, cr, thrown) {
  const g = cr.grab, o = g.id ? sim.byId(g.id) : null;
  cr.grab = null;
  if (!o || (g.kind !== 'human' && g.kind !== 'prop')) return;
  o.held = false; o.rest = 0;
  if (g.kind === 'prop') { o.by = null; o.va = o.vx * 0.5; o.vx *= 1.15; o.vy *= 1.15; }
  else if (o.alive) { o.stun = Math.max(o.stun, 0.8); o.pose = 'fall'; o.fear = 1; }
  sim.emit(thrown && Math.hypot(o.vx, o.vy) > 7 ? 'throw' : 'drop', o.x, o.y, { kind: g.kind });
}

function stepEating(sim, cr) {
  const e = cr.eating, h = sim.byId(e.id);
  if (!h) { cr.eating = null; return; }
  e.k += DT / C.eatTime;
  h.x += (cr.x - h.x) * 0.2; h.y += (cr.y + 0.5 - h.y) * 0.2; h.pose = 'eaten'; h.vx = h.vy = 0;
  if (e.k < 1) return;
  const wasAlive = h.alive;
  h.alive = false; h.gone = true; h.held = false; cr.eating = null;
  sim.stats.eaten++; if (h.name) sim.stats.names.push(h.name);
  sim.flags['eaten:' + h.id] = true;
  gainLight(sim, h.kind === 'burner' || h.kind === 'captain' ? 2 : 1, h.name || h.kind);
  sim.emit('eat', cr.x, cr.y, { who: h.name, kind: h.kind, voice: h.voice, alive: wasAlive });
  if (h.voice) sim.emit('say', cr.x, cr.y, { key: h.voice });
}

function surge(sim, cr, input) {
  let dx = input.mx, dy = input.my;
  if (Math.hypot(dx, dy) < 0.2) { dx = input.ax - cr.x; dy = input.ay - cr.y; }
  const d = Math.hypot(dx, dy) || 1;
  cr.surge = 1; cr.surgeX = dx / d; cr.surgeY = dy / d; cr.energy -= C.surgeCost;
  if (cr.grab) letGo(sim, cr, true);
  sim.emit('surge', cr.x, cr.y, { dx: cr.surgeX, dy: cr.surgeY }); sim.noise(cr.x, cr.y, 0.7);
}

function ram(sim, cr) {
  for (const d of sim.doors) if (!d.broken && (d.kind === 'plank' || d.kind === 'grate' || d.kind === 'glass') && Math.abs(cr.x - d.x) < d.w / 2 + 0.9 && Math.abs(cr.y - d.y) < d.h / 2 + 0.9) breakDoor(sim, d, cr.surgeX, cr.surgeY);
  for (const h of sim.humans) if (h.alive && !h.gone && h.stun < 0.5 && Math.hypot(h.x - cr.x, h.y - 0.9 - cr.y) < 1.2) { h.vx += cr.surgeX * 11; h.vy += cr.surgeY * 7 - 4; if (h.host) continue; damageHuman(sim, h, h.kind === 'suit' ? 0.3 : 1.2, 'surge'); if (h.kind !== 'suit') h.stun = 1.6; sim.emit('slam', h.x, h.y - 1, { power: 0.6, kind: 'human' }); }
  for (const l of sim.lamps) if (!l.broken && Math.hypot(l.x - cr.x, l.y - cr.y) < 1) breakLamp(sim, l);
  for (const p of sim.props) if (!p.broken && !p.held && Math.hypot(p.x - cr.x, p.y - cr.y) < 1.1) { p.vx += (cr.surgeX * 14) / Math.max(1, p.weight * 0.5); p.vy += (cr.surgeY * 10) / Math.max(1, p.weight * 0.5) - 1; p.rest = 0; }
}

function threading(sim, cr, input, pressed) {
  if (!sim.has('thread')) return;
  if (pressed.thread && !cr.thread) {
    const t = pickTarget(sim, input.ax, input.ay, true);
    const room = sim.hosts().length < sim.maxThreads(), able = cr.mass > 1;
    if (!t || !room || !able) { sim.emit('thread_fail', input.ax, input.ay, { why: !t ? 'none' : !room ? 'full' : 'small' }); return; }
    cr.thread = { id: t.o.id, t: 0, k: 0 };
    sim.emit('thread_start', t.x, t.y, { id: t.o.id });
  }
  if (!cr.thread) return;
  const h = sim.byId(cr.thread.id);
  if (!input.thread || !h || !h.alive || Math.hypot(h.x - cr.x, h.y - 1 - cr.y) > C.threadRange * 1.3 || raycast(sim.solidAt, cr.x, cr.y, h.x, h.y - h.h * 0.85)) { cr.thread = null; return; }
  cr.thread.t += DT; cr.thread.k = clamp(cr.thread.t / (C.threadTime * (h.threaded ? 0.6 : 1)), 0, 1);
  h.vx *= 0.8; if (cr.thread.k > 0.3) { h.stun = Math.max(h.stun, 0.1); h.pose = 'dazed'; }
  if (cr.thread.k >= 1) { cr.thread = null; sim.takeHost(h); }
}
