import { CREATURE as C } from '../config.js';
import { pickTarget } from '../sim/reach.js';

// Aim help shared by touch and gamepad: what would you most likely mean right now?
export const reachOf = (sim) => C.reach + C.reachPerMass * sim.creature.mass;
const midOf = (h) => ({ x: h.x, y: h.y - h.h * 0.6 });

// Nearest thing a tendril could take. `dir` (unit vector or null) pulls the choice toward where you point.
export function nearestTarget(sim, { forThread = false, dir = null, max = Infinity, only = null } = {}) {
  const cr = sim.creature, far = Math.min(max, forThread ? C.threadRange : reachOf(sim)), found = [];
  const add = (kind, o, x, y, bias) => {
    const dx = x - cr.x, dy = y - cr.y, d = Math.hypot(dx, dy);
    if (d > far || (only && only !== kind)) return;
    const turn = dir && d > 0.5 ? 1 - (dx * dir.x + dy * dir.y) / d : 0; // 0 ahead, 2 behind
    found.push({ kind, id: o.id, x, y, score: d + bias + turn * 4 });
  };
  for (const h of sim.humans) if (!h.gone && !h.host && (h.alive || !forThread)) { const m = midOf(h); add('human', h, m.x, m.y, h.alive ? 0 : 3); }
  if (!forThread) {
    for (const d of sim.devices) add('device', d, d.x, d.y, 1.5);
    for (const l of sim.lamps) if (!l.broken) add('lamp', l, l.x, l.y, 4);
    for (const p of sim.props) if (!p.broken) add('prop', p, p.x, p.y, 3);
    for (const d of sim.doors) if (!d.broken && (d.kind === 'grate' || d.kind === 'heavy')) add('door', d, d.x, d.y, 2);
  }
  found.sort((a, b) => a.score - b.score);
  for (const f of found.slice(0, 6)) { // the sim decides what is really in reach
    const t = pickTarget(sim, f.x, f.y, forThread);
    if (t && t.o.id === f.id) return { kind: f.kind, o: t.o, x: f.x, y: f.y };
  }
  return null;
}

// Where a person you control should shoot when you only roughly point: at someone close to that line.
export function assistShot(sim, h, angle, cone = 0.3) {
  const ex = h.x, ey = h.y - h.h * 0.72;
  let best = null, bd = Infinity;
  for (const o of sim.humans) {
    if (o === h || !o.alive || o.host || o.gone) continue;
    const m = midOf(o), dx = m.x - ex, dy = m.y - ey, d = Math.hypot(dx, dy), off = angle === null ? 0 : Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - angle), Math.cos(Math.atan2(dy, dx) - angle)));
    const score = d + off * 8;
    if (d > 14 || off > cone || score > bd || sim.blocked(ex, ey, m.x, m.y)) continue;
    bd = score; best = m;
  }
  return best;
}

// The robot you fly through its pilot, if any. It is aimed from its own middle.
export const drivenRov = (sim) => (sim.control.rov ? sim.byId(sim.control.rov) : null);
export const drivenHost = (sim) => (sim.control.mode === 'body' ? null : sim.byId(sim.control.id) || sim.hosts()[0] || null);
