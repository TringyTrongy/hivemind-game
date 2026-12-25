import { DT, CREATURE as C, clamp, damp, PALETTE } from '../config.js';
import { raycast } from './grid.js';
import { hurtCreature, gainLight } from './creature.js';
import { damageHuman } from './humans.js';
import { hurtRov } from './foes.js';

export { explode } from './props.js';

// Fixtures of the ship: doors, devices, lamps, water, hazards, and what flies or lies about: shots and pickups.
const SMASH_SPEED = 8;
export const DEVICE_TYPES = new Set(['lever', 'panel', 'valve', 'breaker', 'radio', 'alarm', 'touch']);
const CREATURE_USES = new Set(['lever', 'valve', 'breaker']);
const ARC_BURNS = 1.5;     // lights a second
const LAMP_COLOR = { tube: 'tube', bulb: 'tungsten', cage: 'tungsten', flood: 'sodium', arc: 'arc', red: 'alarm', sconce: 'tungsten', screen: 'screen', candle: 'sodium' };
const LAMP_R = { tube: 8, bulb: 6.5, cage: 6, flood: 13, arc: 15, red: 6, sconce: 5, screen: 3.5, candle: 3 };

export function makeDoor(d) {
  return { id: d.id, kind: d.kind || 'slide', color: d.color || 'white', x: d.x, y: d.y, w: d.w, h: d.h, open: d.open ? 1 : 0, target: d.open ? 1 : 0, locked: !!d.locked, broken: false, vertical: d.h >= d.w, pull: 0, auto: 0 };
}
export function makeDevice(d) {
  return { id: d.id, type: d.type, x: d.x, y: d.y, w: d.w, h: d.h, state: d.state || 0, label: d.label || null, used: 0, enabled: d.enabled !== false, do: d.do || [], undo: d.undo || null, once: !!d.once, clear: d.clear || null, circuit: d.circuit || null, cool: 0 };
}
export function makeLamp(d) {
  const color = Array.isArray(d.color) ? d.color : PALETTE[d.color] || PALETTE[LAMP_COLOR[d.kind]] || PALETTE.tungsten;
  const beam = d.kind === 'flood' || d.kind === 'arc';
  return { id: d.id, kind: d.kind || 'bulb', x: d.x, y: d.y, color, r: d.r || LAMP_R[d.kind] || 6, circuit: d.circuit || null, on: d.on !== false, broken: false, level: d.on === false ? 0 : 1, aim: d.aim ?? Math.PI / 2, base: d.aim ?? Math.PI / 2, sweep: d.sweep || 0, period: d.period || 6, cone: d.cone || (beam ? 0.38 : Math.PI), taken: 0, burning: false, burn: d.burn ?? 1 };
}
export function makeHazard(d) {
  return { id: d.id, type: d.type, x: d.x, y: d.y, w: d.w, h: d.h, dir: d.dir || 'up', len: d.len || 3, onTime: d.on ?? 2, offTime: d.off ?? 2, phase: d.phase || 0, circuit: d.circuit || null, enabled: d.enabled !== false, active: false };
}

export function stepThings(sim) {
  stepDoors(sim); stepLamps(sim); stepNestLight(sim); stepWaters(sim); stepHazards(sim); stepShots(sim); stepPickups(sim);
  for (const d of sim.devices) d.cool = Math.max(0, d.cool - DT);
}

// ---- doors ----

const SELF_OPENING = new Set(['slide', 'clear']);

function stepDoors(sim) {
  for (const d of sim.doors) {
    if (d.broken) continue;
    if (SELF_OPENING.has(d.kind) && !d.locked) greet(sim, d);
    if (d.target < d.open && sim.doorOccupied(d)) continue;
    const rate = d.kind === 'bulk' ? 0.7 : 4.5;
    d.open = clamp(d.open + Math.sign(d.target - d.open) * rate * DT, Math.min(d.open, d.target), Math.max(d.open, d.target));
  }
  sim.refreshDoors();
}

// Slides open for people who may pass and mean to.
function greet(sim, d) {
  const wants = (h) => h.alive && !h.held && !h.gone && Math.abs(h.x - d.x) < d.w / 2 + 1.1 && h.y > d.y - d.h / 2 - 0.2 && h.y - h.h < d.y + d.h / 2
    && (d.kind === 'slide' || h.clear.includes(d.color)) && (h.host || h.path || Math.abs(h.vx) > 0.2);
  if (sim.humans.some(wants)) d.auto = 0.8; else d.auto -= DT;
  const target = d.held || d.auto > 0 ? 1 : 0;
  if (target === d.target) return;
  d.target = target;
  sim.emit('door', d.x, d.y, { id: d.id, open: !!target, kind: d.kind });
}

export function setDoor(sim, d, open) {
  if (d.broken) return;
  d.held = open; d.auto = 0;
  if (open) d.locked = false;
  if (d.target === (open ? 1 : 0)) return;
  d.target = open ? 1 : 0;
  sim.emit('door', d.x, d.y, { id: d.id, open, kind: d.kind });
}

export function lockDoor(sim, d) { setDoor(sim, d, false); d.locked = true; }

export function breakDoor(sim, d, dx = 0, dy = 0) {
  if (d.broken) return;
  d.broken = true; d.open = d.target = 1;
  sim.refreshDoors();
  sim.emit('door_break', d.x, d.y, { id: d.id, kind: d.kind, dx, dy, w: d.w, h: d.h }); sim.noise(d.x, d.y, 1.3);
}

// ---- lamps and nests ----

export function breakLamp(sim, l) {
  if (l.broken) return;
  if (l.on && l.level > 0.2) dropLive(sim, l);
  l.broken = true; l.on = false; l.level = 0;
  sim.emit('lamp_break', l.x, l.y, { id: l.id, color: l.color }); sim.noise(l.x, l.y, 0.9);
  for (const h of sim.humans) if (h.alive && Math.hypot(h.x - l.x, h.y - l.y) < 9) h.fear = Math.min(1, h.fear + 0.25);
}

// A burning lamp torn down over water: the cable is live. The sea is too big to care.
const DROPS = 8, LIVE = 2.5, PUDDLE = 160;
function dropLive(sim, l) {
  const w = sim.waters.find((o) => l.x > o.x0 && l.x < o.x1 && o.level > l.y && o.level - l.y < DROPS && o.level < o.y1 && (o.x1 - o.x0) * (o.y1 - o.level) < PUDDLE);
  if (!w || sim.blocked(l.x, l.y + 0.3, l.x, w.level - 0.1)) return;
  w.shock = Math.max(w.shock || 0, LIVE);
  sim.emit('live_water', l.x, w.level, { id: w.id, lamp: l.id, time: LIVE });
}

// What a fast thing does to glass on its way.
export function smashAround(sim, x, y, vx, vy) {
  if (Math.hypot(vx, vy) < SMASH_SPEED) return;
  for (const l of sim.lamps) if (!l.broken && Math.hypot(l.x - x, l.y - y) < 0.85) breakLamp(sim, l);
  for (const d of sim.doors) if (d.kind === 'glass' && !d.broken && nearBox(d, x, y, 0.75)) breakDoor(sim, d, vx, vy);
}

const nearBox = (d, x, y, pad) => Math.abs(x - d.x) < d.w / 2 + pad && Math.abs(y - d.y) < d.h / 2 + pad;

function stepLamps(sim) {
  const cr = sim.creature;
  for (const l of sim.lamps) {
    l.level += ((l.on && !l.broken ? 1 : 0) - l.level) * damp(18, DT);
    if (l.sweep) l.aim = l.base + Math.sin((sim.t / l.period) * Math.PI * 2) * l.sweep;
    if (l.kind !== 'arc') continue;
    l.burning = l.level > 0.5 && l.taken < 0.5 && cr.alive && cr.dim < 0.6 && sim.inBeam(l, cr.x, cr.y);
    if (l.burning) { hurtCreature(sim, ARC_BURNS * (l.burn ?? 1) * DT, 'light'); cr.seen = 1; }
  }
}

function stepNestLight(sim) {
  for (const n of sim.nests) {
    if (!n.on || n.awake >= 1 && n.settled) continue;
    n.awake = Math.min(1, n.awake + DT * 0.6);
    n.settled = true;
    for (const l of sim.lamps) if (l.taken < 1 && Math.hypot(l.x - n.x, l.y - n.y) < n.r * n.awake) { l.taken = Math.min(1, l.taken + DT * 0.8); n.settled = false; }
  }
}

// ---- water ----

const SHOCK_HURTS = 1.2;

function stepWaters(sim) {
  for (const w of sim.waters) {
    if (w.target !== undefined && w.level !== w.target) {
      const step = (w.rate || 0.6) * DT, d = w.target - w.level;
      w.level = Math.abs(d) <= step ? w.target : w.level + Math.sign(d) * step;
    }
    if (w.shock > 0) shockWater(sim, w);
  }
}

// Live current: everybody in this water jerks and burns until it is over.
function shockWater(sim, w) {
  w.shock = Math.max(0, w.shock - DT);
  if (sim.tick % 20 === 0) sim.emit('shock', w.x0 + sim.rng() * (w.x1 - w.x0), w.level, { id: w.id });
  if (sim.waterAt(sim.creature.x, sim.creature.y) === w) hurtCreature(sim, SHOCK_HURTS * DT, 'shock');
  for (const h of sim.humans) if (h.alive && !h.gone && sim.waterAt(h.x, h.y - 0.3) === w) { h.stun = Math.max(h.stun, 0.4); if (sim.tick % 20 === 0) damageHuman(sim, h, 0.7, 'shock'); }
}

// ---- hazards ----

const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

function stepHazards(sim) {
  for (const z of sim.hazards) {
    const cycle = z.onTime + z.offTime, was = z.active;
    z.active = z.enabled && (z.offTime <= 0 || (sim.t + z.phase) % cycle < z.onTime);
    if (z.active && !was) sim.emit(z.type === 'flame' ? 'flame_on' : 'steam', z.x, z.y, { id: z.id });
    if (z.active) scald(sim, z);
  }
}

function scald(sim, z) {
  const cr = sim.creature, [dx, dy] = DIRS[z.dir] || DIRS.up;
  const inside = (x, y, pad) => { const a = (x - z.x) * dx + (y - z.y) * dy, b = Math.abs((x - z.x) * dy) + Math.abs((y - z.y) * dx); return a > -0.3 && a < z.len && b < 0.45 + pad; };
  if (cr.alive && inside(cr.x, cr.y, 0.25)) hurtCreature(sim, (z.type === 'flame' ? 3 : 1.6) * DT, z.type, dx * 0.2, dy * 0.2);
  if (sim.tick % 6 === 0) for (const h of sim.humans) if (h.alive && !h.gone && inside(h.x, h.y - 0.9, 0.3)) damageHuman(sim, h, 0.25, z.type);
}

// ---- shots ----

function stepShots(sim) { sim.shots = sim.shots.filter((s) => flyShot(sim, s)); }

// Returns whether the shot is still flying.
function flyShot(sim, s) {
  s.t += DT;
  const nx = s.x + s.vx * DT, ny = s.y + s.vy * DT, wall = raycast(sim.solidAt, s.x, s.y, nx, ny), end = wall ? wall.t : 1, steps = 3;
  for (let i = 1; i <= steps; i++) if (struck(sim, s, s.x + ((nx - s.x) * i * end) / steps, s.y + ((ny - s.y) * i * end) / steps)) return false;
  if (wall) {
    for (const d of sim.doors) if (d.kind === 'glass' && !d.broken && nearBox(d, wall.x, wall.y, 0.1)) breakDoor(sim, d, s.vx, s.vy);
    sim.emit('ricochet', wall.x, wall.y, { nx: wall.nx, ny: wall.ny });
    return false;
  }
  s.x = nx; s.y = ny;
  return s.t < 2;
}

// Whoever is held in front of the body takes the bullet, so people are looked at first.
function struck(sim, s, x, y) {
  const cr = sim.creature;
  for (const h of sim.humans) {
    if (!h.alive || h.gone || h.id === s.from || cr.eating?.id === h.id) continue; // someone half inside is no shield
    const pad = h.held ? 0.25 : 0;
    if (Math.abs(h.x - x) > h.w / 2 + pad || y > h.y + pad || y < h.y - h.h - pad) continue;
    damageHuman(sim, h, s.dmg * 2.6, 'bullet'); h.vx += Math.sign(s.vx) * 2;
    return true;
  }
  if (cr.alive && Math.hypot(cr.x - x, cr.y - y) < 0.55 + cr.mass * 0.06) { hurtCreature(sim, s.dmg, 'bullet', s.vx * 0.02, s.vy * 0.02); return true; }
  for (const p of sim.props) if (!p.broken && Math.abs(p.x - x) < p.w / 2 && Math.abs(p.y - y) < p.h / 2) { sim.hurtProp(p, 1); sim.emit('ricochet', x, y); return true; }
  for (const r of sim.rovs || []) if (!r.broken && nearBox(r, x, y, 0.1)) { hurtRov(sim, r, s.dmg * 1.5); return true; }
  for (const m of sim.movers) if (nearBox(m, x, y, 0)) { sim.emit('ricochet', x, y); return true; }
  for (const l of sim.lamps) if (!l.broken && Math.hypot(l.x - x, l.y - y) < 0.35) { breakLamp(sim, l); return true; }
  return false;
}

// ---- pickups ----

const WISP_WAKES = 0.6;    // seconds before a lost light can be caught again
const WISP_SHY = 1.5;      // and this long after the last hit: there is no healing in the middle of a fire
const WISP_FEELS = 3.2;    // how near it must be to drift home by itself

function stepPickups(sim) { sim.pickups = sim.pickups.filter((p) => stepPickup(sim, p)); }

function stepPickup(sim, p) {
  const cr = sim.creature, d = Math.hypot(cr.x - p.x, cr.y - p.y);
  p.age += DT;
  if (p.kind === 'wisp') { p.ttl -= DT; if (p.ttl <= 0) return false; drift(sim, p, d); }
  if (p.fresh && d > 1.6) p.fresh = false; // a shed egg stays until the body has left it once
  const ready = cr.alive && !p.fresh && (p.kind !== 'wisp' || awake(sim, p)) && (p.kind === 'memory' || cr.mass + cr.spent < sim.maxMass);
  if (!ready || d > 0.9 + (p.kind === 'wisp' ? cr.mass * 0.03 : 0)) return true;
  sim.emit('pickup', p.x, p.y, { kind: p.kind, key: p.key });
  if (p.kind === 'memory') { sim.stats.memories.push(p.key); sim.emit('say', p.x, p.y, { key: p.key, memory: true }); } else gainLight(sim, p.value, p.who, p.light);
  return false;
}
const awake = (sim, p) => p.age > WISP_WAKES && sim.t - sim.creature.hitAt > WISP_SHY;

function drift(sim, p, d) {
  const cr = sim.creature;
  p.vx *= 0.96; p.vy = p.vy * 0.96 + Math.sin(sim.t * 3 + p.x) * 0.02;
  if (awake(sim, p) && d < WISP_FEELS && d > 0.01) { p.vx += ((cr.x - p.x) / d) * 26 * DT; p.vy += ((cr.y - p.y) / d) * 26 * DT; }
  if (sim.solidAt(Math.floor(p.x + p.vx * DT), Math.floor(p.y))) p.vx *= -0.5; else p.x += p.vx * DT;
  if (sim.solidAt(Math.floor(p.x), Math.floor(p.y + p.vy * DT))) p.vy *= -0.5; else p.y += p.vy * DT;
}

// ---- devices ----

// Presses or pulls a device. `who` is a person, or null for the creature's own reach.
export function useDevice(sim, d, who) {
  const allowed = who ? !d.clear || who.clear.includes(d.clear) : CREATURE_USES.has(d.type), ok = d.enabled && d.cool <= 0 && !(d.once && d.used) && allowed;
  sim.emit('use', d.x, d.y, { id: d.id, kind: d.type, ok, why: ok ? null : !allowed ? (who ? 'clearance' : 'hands') : 'dead' });
  if (!ok) return false;
  d.cool = 0.6; d.used++; d.state = d.state ? 0 : 1;
  sim.run(d.undo && !d.state ? d.undo : d.do);
  sim.noise(d.x, d.y, 0.3);
  return true;
}
