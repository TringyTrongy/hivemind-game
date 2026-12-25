import { DT, CREATURE as C, clamp, damp, PALETTE } from '../config.js';
import { moveBox, raycast } from './grid.js';
import { hurtCreature, gainLight } from './creature.js';
import { damageHuman } from './humans.js';

const PROPS = {
  crate: [0.95, 0.95, 3], barrel: [0.7, 0.95, 3], fuel: [0.7, 0.95, 1], chair: [0.6, 0.8, 1], pot: [0.4, 0.35, 1], tray: [0.5, 0.15, 1], toolbox: [0.55, 0.35, 2],
  extinguisher: [0.3, 0.6, 1], gascan: [0.4, 0.5, 1], bucket: [0.4, 0.4, 1], anchor: [1.2, 1.4, 20], fish: [0.5, 0.25, 1], bag: [0.6, 0.45, 2], bottle: [0.18, 0.4, 0.4], monitor: [0.6, 0.5, 1.5], gun: [0.8, 0.2, 1],
};
export const DEVICE_TYPES = new Set(['lever', 'panel', 'valve', 'breaker', 'radio', 'alarm', 'touch']);
const CREATURE_CAN = new Set(['lever', 'valve', 'breaker']);
const LAMP_COLOR = { tube: 'tube', bulb: 'tungsten', cage: 'tungsten', flood: 'sodium', arc: 'arc', red: 'alarm', sconce: 'tungsten', screen: 'screen', candle: 'sodium' };
const LAMP_R = { tube: 8, bulb: 6.5, cage: 6, flood: 13, arc: 15, red: 6, sconce: 5, screen: 3.5, candle: 3 };

export function makeProp(d) {
  const [w, h, weight] = PROPS[d.kind] || PROPS.crate;
  return { id: d.id, kind: d.kind || 'crate', x: d.x, y: d.y, vx: 0, vy: 0, a: 0, va: 0, w, h, hp: d.kind === 'bottle' || d.kind === 'pot' ? 1 : d.kind === 'fuel' || d.kind === 'gascan' ? 1 : 4, weight: d.heavy ? weight * 3 : weight, held: false, broken: false, rest: 0, by: null };
}
export function makeDoor(d) {
  return { id: d.id, kind: d.kind || 'slide', color: d.color || 'white', x: d.x, y: d.y, w: d.w, h: d.h, open: d.open ? 1 : 0, target: d.open ? 1 : 0, locked: !!d.locked, broken: false, vertical: d.h >= d.w, pull: 0, auto: 0 };
}
export function makeDevice(d) {
  return { id: d.id, type: d.type, x: d.x, y: d.y, w: d.w, h: d.h, state: d.state || 0, label: d.label || null, used: 0, enabled: d.enabled !== false, do: d.do || [], undo: d.undo || null, once: !!d.once, clear: d.clear || null, cool: 0 };
}
export function makeLamp(d) {
  const color = Array.isArray(d.color) ? d.color : PALETTE[d.color] || PALETTE[LAMP_COLOR[d.kind]] || PALETTE.tungsten;
  const beam = d.kind === 'flood' || d.kind === 'arc';
  return { id: d.id, kind: d.kind || 'bulb', x: d.x, y: d.y, color, r: d.r || LAMP_R[d.kind] || 6, circuit: d.circuit || null, on: d.on !== false, broken: false, level: d.on === false ? 0 : 1, aim: d.aim ?? Math.PI / 2, base: d.aim ?? Math.PI / 2, sweep: d.sweep || 0, period: d.period || 6, cone: d.cone || (beam ? 0.38 : Math.PI), taken: 0, buzz: 0 };
}
export function makeHazard(d) {
  return { id: d.id, type: d.type, x: d.x, y: d.y, w: d.w, h: d.h, dir: d.dir || 'up', len: d.len || 3, onTime: d.on ?? 2, offTime: d.off ?? 2, phase: d.phase || 0, circuit: d.circuit || null, enabled: d.enabled !== false, active: false };
}

export function stepThings(sim) {
  stepDoors(sim); stepLamps(sim); stepWaters(sim); stepMovers(sim); stepProps(sim); stepHazards(sim); stepShots(sim); stepPickups(sim);
  for (const d of sim.devices) d.cool = Math.max(0, d.cool - DT);
}

function stepDoors(sim) {
  for (const d of sim.doors) {
    if (d.broken) continue;
    if ((d.kind === 'slide' || d.kind === 'clear') && !d.locked) {
      const near = sim.humans.some((h) => h.alive && !h.held && Math.abs(h.x - d.x) < d.w / 2 + 1.1 && h.y > d.y - d.h / 2 - 0.2 && h.y - h.h < d.y + d.h / 2 && (d.kind === 'slide' || h.clear.includes(d.color)) && (h.host || h.path || Math.abs(h.vx) > 0.2));
      if (near) d.auto = 0.8; else d.auto -= DT;
      const want = d.held || d.auto > 0 ? 1 : 0;
      if (want !== d.target) { d.target = want; sim.emit('door', d.x, d.y, { id: d.id, open: !!want, kind: d.kind }); }
    }
    const rate = d.kind === 'bulk' ? 0.7 : 4.5;
    if (d.target < d.open && sim.doorOccupied(d)) continue;
    d.open = clamp(d.open + Math.sign(d.target - d.open) * rate * DT, Math.min(d.open, d.target), Math.max(d.open, d.target));
  }
  sim.refreshDoors();
}

export function setDoor(sim, d, open) {
  if (d.broken) return;
  d.held = open; d.target = open ? 1 : 0; d.auto = 0;
  if (open) d.locked = false;
  sim.emit('door', d.x, d.y, { id: d.id, open, kind: d.kind });
}

export function breakDoor(sim, d, dx = 0, dy = 0) {
  if (d.broken) return;
  d.broken = true; d.open = d.target = 1;
  sim.refreshDoors();
  sim.emit('door_break', d.x, d.y, { id: d.id, kind: d.kind, dx, dy, w: d.w, h: d.h }); sim.noise(d.x, d.y, 1.3);
}

export function breakLamp(sim, l) {
  if (l.broken) return;
  l.broken = true; l.on = false; l.level = 0;
  sim.emit('lamp_break', l.x, l.y, { id: l.id, color: l.color }); sim.noise(l.x, l.y, 0.9);
  for (const h of sim.humans) if (h.alive && Math.hypot(h.x - l.x, h.y - l.y) < 9) h.fear = Math.min(1, h.fear + 0.25);
}

function stepLamps(sim) {
  const cr = sim.creature;
  for (const l of sim.lamps) {
    l.level += ((l.on && !l.broken ? 1 : 0) - l.level) * damp(18, DT);
    if (l.sweep) l.aim = l.base + Math.sin((sim.t / l.period) * Math.PI * 2) * l.sweep;
    if (l.kind !== 'arc' || l.level < 0.5 || l.taken > 0.5 || !cr.alive) continue;
    if (cr.dim < 0.6 && sim.inBeam(l, cr.x, cr.y)) { hurtCreature(sim, 1.1 * DT, 'light'); cr.seen = 1; } // it has nothing to burn while you are dark
  }
  for (const n of sim.nests) {
    if (!n.on) continue;
    n.awake = Math.min(1, n.awake + DT * 0.6);
    for (const l of sim.lamps) if (Math.hypot(l.x - n.x, l.y - n.y) < 13 * n.awake) l.taken = Math.min(1, l.taken + DT * 0.8);
  }
}

function stepWaters(sim) {
  for (const w of sim.waters) {
    if (w.target === undefined || w.level === w.target) continue;
    const step = (w.rate || 0.6) * DT, d = w.target - w.level;
    w.level = Math.abs(d) <= step ? w.target : w.level + Math.sign(d) * step;
  }
}

function stepMovers(sim) {
  for (const m of sim.movers) {
    if (!m.on) continue;
    const goal = m.toB ? m.b : m.a, dx = goal.x - m.x, dy = goal.y - m.y, d = Math.hypot(dx, dy), step = m.speed * DT;
    m.vx = m.vy = 0;
    if (d <= step) { m.x = goal.x; m.y = goal.y; if (m.auto) { m.wait = (m.wait || 0) + DT; if (m.wait > 1.5) { m.wait = 0; m.toB = !m.toB; } } else m.on = false; continue; }
    m.vx = (dx / d) * m.speed; m.vy = (dy / d) * m.speed;
    const px = m.x, py = m.y; m.x += m.vx * DT; m.y += m.vy * DT;
    const top = py - m.h / 2;
    for (const o of [...sim.humans, ...sim.props]) {
      const by = o.id && o.angleBox ? o.y : sim.humans.includes(o) ? o.y : o.y + o.h / 2;
      if (Math.abs(o.x - px) < m.w / 2 + o.w / 2 && Math.abs(by - top) < 0.25) { o.x += m.x - px; o.y += m.y - py; }
    }
  }
}

function stepProps(sim) {
  for (const p of sim.props) {
    if (p.broken || p.held) continue;
    const w = sim.waterAt(p.x, p.y), still = Math.abs(p.vx) + Math.abs(p.vy) < 0.05;
    if (still && p.rest > 20 && !w) { if (sim.tick % 15) continue; }
    p.vy += (w ? (p.weight > 2.5 ? 6 : -9) : 26) * DT;
    if (w) { p.vx *= 0.96; p.vy *= 0.93; }
    p.vy = Math.min(p.vy, 26);
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > 7) propHitsPeople(sim, p, sp);
    const box = { x: p.x, y: p.y + p.h / 2, w: p.w, h: p.h, vx: p.vx, vy: p.vy }, hit = moveBox(sim.propSolid, sim.grid.stands, box, DT);
    p.x = box.x; p.y = box.y - p.h / 2; p.vx = box.vx; p.vy = box.vy;
    const bump = hit.left || hit.right ? Math.abs(hit.vx) : hit.floor || hit.ceil ? Math.abs(hit.vy) : 0;
    if (hit.left || hit.right) p.vx = -hit.vx * 0.3;
    if (hit.ceil) p.vy = -hit.vy * 0.2;
    if (hit.floor) { p.vy = hit.vy > 3 ? -hit.vy * 0.25 : 0; p.vx *= 0.86; p.va *= 0.8; p.a += (Math.round(p.a / (Math.PI / 2)) * (Math.PI / 2) - p.a) * 0.25; }
    p.a += p.va * DT;
    if (bump > 4) { sim.emit('prop_hit', p.x, p.y, { kind: p.kind, power: clamp(bump / 20, 0, 1) }); if (bump > 7) sim.noise(p.x, p.y, 0.8); hurtProp(sim, p, bump > 15 ? 2 : bump > 10 ? 1 : 0); }
    if (sp > 8) { for (const l of sim.lamps) if (!l.broken && Math.hypot(l.x - p.x, l.y - p.y) < 0.8) breakLamp(sim, l); for (const d of sim.doors) if (d.kind === 'glass' && !d.broken && nearBox(d, p.x, p.y, 0.7)) breakDoor(sim, d, p.vx, p.vy); }
    p.rest = still ? p.rest + 1 : 0;
  }
}
const nearBox = (d, x, y, pad) => Math.abs(x - d.x) < d.w / 2 + pad && Math.abs(y - d.y) < d.h / 2 + pad;

function propHitsPeople(sim, p, sp) {
  for (const h of sim.humans) {
    if (!h.alive || h.id === p.by || h.held || Math.abs(h.x - p.x) > (h.w + p.w) / 2 || p.y > h.y + 0.1 || p.y < h.y - h.h - 0.2) continue;
    damageHuman(sim, h, sp * 0.05 * Math.min(p.weight, 6) + 0.5, 'prop');
    h.vx += p.vx * 0.4; p.vx *= -0.2; p.vy *= 0.5; p.by = h.id; h.stun = Math.max(h.stun, 1.2);
    return;
  }
}

export function hurtProp(sim, p, amount) {
  if (!amount || p.broken) return;
  p.hp -= amount;
  if (p.hp > 0) return;
  p.broken = true;
  sim.emit('smash', p.x, p.y, { kind: p.kind });
  if (p.kind === 'fuel' || p.kind === 'gascan') explode(sim, p.x, p.y, 3.6);
}

export function explode(sim, x, y, r) {
  sim.emit('explode', x, y, { r }); sim.noise(x, y, 3);
  const reach = (ox, oy) => { const d = Math.hypot(ox - x, oy - y); return d < r && !raycast(sim.solidAt, x, y, ox, oy) ? 1 - d / r : 0; };
  for (const h of sim.humans) { const k = h.alive ? reach(h.x, h.y - 0.9) : 0; if (k) { h.vx += Math.sign(h.x - x) * 14 * k; h.vy -= 8 * k; damageHuman(sim, h, 6 * k + 1, 'blast'); } }
  const k = reach(sim.creature.x, sim.creature.y); if (k) hurtCreature(sim, 2.2 * k, 'blast', Math.sign(sim.creature.x - x) * 3, -2);
  for (const p of sim.props) { const q = p.broken ? 0 : reach(p.x, p.y); if (q) { p.vx += Math.sign(p.x - x) * 12 * q; p.vy -= 9 * q; p.rest = 0; hurtProp(sim, p, q > 0.4 ? 2 : 0); } }
  for (const l of sim.lamps) if (reach(l.x, l.y) > 0.2) breakLamp(sim, l);
  for (const d of sim.doors) if ((d.kind === 'plank' || d.kind === 'glass' || d.kind === 'grate') && Math.hypot(d.x - x, d.y - y) < r) breakDoor(sim, d, d.x - x, d.y - y);
}

function stepHazards(sim) {
  const cr = sim.creature;
  for (const z of sim.hazards) {
    const cycle = z.onTime + z.offTime, was = z.active;
    z.active = z.enabled && (z.offTime <= 0 || (sim.t + z.phase) % cycle < z.onTime);
    if (z.active && !was) sim.emit(z.type === 'flame' ? 'flame_on' : 'steam', z.x, z.y, { id: z.id });
    if (!z.active) continue;
    const [dx, dy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[z.dir];
    const inside = (x, y, pad) => { const a = (x - z.x) * dx + (y - z.y) * dy, b = Math.abs((x - z.x) * dy) + Math.abs((y - z.y) * dx); return a > -0.3 && a < z.len && b < 0.45 + pad; };
    if (cr.alive && inside(cr.x, cr.y, 0.25)) hurtCreature(sim, (z.type === 'flame' ? 3 : 1.6) * DT, z.type, dx * 0.2, dy * 0.2);
    for (const h of sim.humans) if (h.alive && !h.gone && inside(h.x, h.y - 0.9, 0.3)) damageHuman(sim, h, 2.5 * DT, z.type);
  }
}

function stepShots(sim) {
  const cr = sim.creature;
  sim.shots = sim.shots.filter((s) => {
    s.t += DT;
    const nx = s.x + s.vx * DT, ny = s.y + s.vy * DT, wall = raycast(sim.solidAt, s.x, s.y, nx, ny), tMax = wall ? wall.t : 1, n = 3;
    for (let i = 1; i <= n; i++) {
      const k = (i / n) * tMax, x = s.x + (nx - s.x) * k, y = s.y + (ny - s.y) * k;
      if (cr.alive && Math.hypot(cr.x - x, cr.y - y) < 0.55 + cr.mass * 0.06) { hurtCreature(sim, s.dmg, 'bullet', s.vx * 0.02, s.vy * 0.02); return false; }
      for (const h of sim.humans) if (h.alive && !h.gone && h.id !== s.from && Math.abs(h.x - x) < h.w / 2 && y < h.y && y > h.y - h.h) { damageHuman(sim, h, s.dmg * 2.6, 'bullet'); h.vx += Math.sign(s.vx) * 2; return false; }
      for (const p of sim.props) if (!p.broken && Math.abs(p.x - x) < p.w / 2 && Math.abs(p.y - y) < p.h / 2) { hurtProp(sim, p, 1); sim.emit('ricochet', x, y); return false; }
      for (const l of sim.lamps) if (!l.broken && Math.hypot(l.x - x, l.y - y) < 0.35) { breakLamp(sim, l); return false; }
    }
    if (wall) {
      for (const d of sim.doors) if (d.kind === 'glass' && !d.broken && nearBox(d, wall.x, wall.y, 0.1)) breakDoor(sim, d, s.vx, s.vy);
      sim.emit('ricochet', wall.x, wall.y, { nx: wall.nx, ny: wall.ny });
      return false;
    }
    s.x = nx; s.y = ny;
    return s.t < 2;
  });
}

function stepPickups(sim) {
  const cr = sim.creature;
  sim.pickups = sim.pickups.filter((p) => {
    if (p.kind === 'wisp') {
      p.ttl -= DT; if (p.ttl <= 0) return false;
      p.vx *= 0.96; p.vy = p.vy * 0.96 + Math.sin(sim.t * 3 + p.x) * 0.02;
      const d = Math.hypot(cr.x - p.x, cr.y - p.y);
      if (p.ttl < C.wispTime - 0.7 && d < 3) { p.vx += ((cr.x - p.x) / d) * 26 * DT; p.vy += ((cr.y - p.y) / d) * 26 * DT; }
      if (!sim.solidAt(Math.floor(p.x + p.vx * DT), Math.floor(p.y))) p.x += p.vx * DT; else p.vx *= -0.5;
      if (!sim.solidAt(Math.floor(p.x), Math.floor(p.y + p.vy * DT))) p.y += p.vy * DT; else p.vy *= -0.5;
    }
    const grown = p.age === undefined || (p.age += DT) > 1;
    if (!cr.alive || !grown || Math.hypot(cr.x - p.x, cr.y - p.y) > 0.9 || (p.kind === 'wisp' && p.ttl > C.wispTime - 0.7)) return true;
    if (p.kind !== 'memory' && cr.mass >= C.maxMass) return true;
    sim.emit('pickup', p.x, p.y, { kind: p.kind, key: p.key });
    if (p.kind === 'memory') { sim.stats.memories.push(p.key); sim.emit('say', p.x, p.y, { key: p.key, memory: true }); } else gainLight(sim, p.value || 1, p.who || null);
    return false;
  });
}

// Presses or pulls a device. `who` is a human, or null for the creature's own reach.
export function useDevice(sim, d, who) {
  const ok = d.enabled && d.cool <= 0 && !(d.once && d.used) && (who || CREATURE_CAN.has(d.type)) && (!who || !d.clear || who.clear.includes(d.clear));
  sim.emit('use', d.x, d.y, { id: d.id, kind: d.type, ok });
  if (!ok) return false;
  d.cool = 0.6; d.used++; d.state = d.state ? 0 : 1;
  sim.run(d.undo && !d.state ? d.undo : d.do);
  sim.noise(d.x, d.y, 0.3);
  return true;
}
