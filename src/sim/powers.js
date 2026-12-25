import { CREATURE as C, DT, clamp } from '../config.js';
import { setMass } from './creature.js';
import { damageHuman } from './humans.js';
import { breakLamp, breakDoor } from './things.js';
import { launch } from './bodies.js';
import { dropGrab } from './reach.js';
import { findTrail } from './trail.js';
import { feasting } from './feast.js';

// The unlocked verbs that need no target: surge, dim, hum, shed.
const TRAIL_SHOWN = 7;      // seconds the way home stays visible after a hum
const TRAIL_EVERY = 0.5;
const HUM_AGAIN = 1.2;
const RAMMABLE = new Set(['plank', 'grate', 'glass']);
const HEAVY_BODY = 7;       // from this mass on, running into people knocks them over

export function stepPowers(sim, input, pressed) {
  const cr = sim.creature, home = sim.control.mode === 'body';
  if (home && !cr.eating && pressed.surge && sim.has('surge')) surge(sim, cr, input);
  if (cr.surge > 0) ram(sim, cr); else if (home) shoulderThrough(sim, cr);
  dim(sim, cr, input, pressed, home);
  if (home && pressed.hum && cr.hum > HUM_AGAIN) hum(sim, cr);
  followTrail(sim, cr);
  if (home && pressed.shed && !cr.eating) shed(sim, cr);
}

// ---- surge ----

function surge(sim, cr, input) {
  if (cr.energy < C.surgeCost || cr.surge > 0) return;
  let dx = input.mx || 0, dy = input.my || 0;
  if (Math.hypot(dx, dy) < 0.2) { dx = input.ax - cr.x; dy = input.ay - cr.y; }
  const d = Math.hypot(dx, dy);
  if (!(d > 0.01)) return;
  cr.surge = 1; cr.surgeX = dx / d; cr.surgeY = dy / d; cr.energy -= C.surgeCost;
  dropGrab(sim);
  sim.emit('surge', cr.x, cr.y, { dx: cr.surgeX, dy: cr.surgeY }); sim.noise(cr.x, cr.y, 0.7);
}

function ram(sim, cr) {
  const size = 0.9 + cr.mass * 0.03;
  for (const d of sim.doors) if (!d.broken && RAMMABLE.has(d.kind) && Math.abs(cr.x - d.x) < d.w / 2 + size && Math.abs(cr.y - d.y) < d.h / 2 + size) breakDoor(sim, d, cr.surgeX, cr.surgeY);
  for (const l of sim.lamps) if (!l.broken && Math.hypot(l.x - cr.x, l.y - cr.y) < size + 0.1) breakLamp(sim, l);
  for (const h of sim.humans) if (touches(cr, h, size + 0.2) && h.stun < 0.5) knockDown(sim, cr, h, h.kind === 'suit' ? 0.3 : 1.2, 13);
  for (const p of sim.props) if (!p.broken && !p.held && Math.hypot(p.x - cr.x, p.y - cr.y) < size + 0.2) shove(p, cr.surgeX * 14, cr.surgeY * 10 - 1);
}

const touches = (cr, h, pad) => h.alive && !h.gone && !h.held && !h.host && Math.abs(h.x - cr.x) < pad + h.w / 2 && cr.y > h.y - h.h - pad && cr.y < h.y + pad;

function knockDown(sim, cr, h, damage, speed) {
  const s = Math.hypot(cr.vx, cr.vy) || 1;
  if (damage) damageHuman(sim, h, damage, 'surge');
  if (h.kind !== 'suit') h.stun = 1.4;
  launch(sim, h, (cr.vx / s) * speed, (cr.vy / s) * speed * 0.6 - 4);
  sim.emit('slam', h.x, h.y - 1, { power: 0.35 + speed / 50, kind: 'human', id: h.id });
}

function shove(p, vx, vy) {
  const k = 1 / Math.max(1, p.weight * 0.5);
  p.vx = vx * k; p.vy = vy * k; p.hung = null;
}

// A big body at speed does not stop for people or crates.
function shoulderThrough(sim, cr) {
  if (cr.speed < 6 || cr.eating || cr.inNarrow) return;
  if (cr.mass >= HEAVY_BODY || feasting(cr)) for (const h of sim.humans) if (touches(cr, h, 0.55) && h.stun <= 0 && h.kind !== 'suit') knockDown(sim, cr, h, 0, 7);
  for (const p of sim.props) if (!p.broken && !p.held && !p.hung && p.weight <= cr.mass * 0.6 && Math.abs(p.x - cr.x) < 0.7 + p.w / 2 && Math.abs(p.y - cr.y) < 0.5 + p.h / 2 && Math.hypot(p.vx, p.vy) < 5) { p.vx = cr.vx * 0.6; p.vy = Math.min(p.vy, cr.vy * 0.4 - 1.5); }
}

// ---- dim ----

// Lights out while held. Once drained it needs a third of the energy back, so it cannot flicker at the end.
function dim(sim, cr, input, pressed, home) {
  if (cr.energy <= 0.02) cr.tired = true; else if (cr.energy > 0.33 || !input.dim) cr.tired = false;
  const on = home && sim.has('dim') && input.dim && !cr.tired;
  if (on && !cr.dimmed) sim.emit('dim_on', cr.x, cr.y);
  if (!on && cr.dimmed) sim.emit('dim_off', cr.x, cr.y);
  cr.dimmed = on;
  const target = on ? 1 : home ? 0 : 0.45; // an empty body glows low
  cr.dim += clamp(target - cr.dim, -6 * DT, 6 * DT);
  cr.energy = clamp(cr.energy + (on ? -C.dimDrain : C.energyRegen) * DT, 0, 1);
}

// ---- hum ----

function hum(sim, cr) {
  cr.hum = 0; cr.trailAt = -1;
  sim.emit('hum', cr.x, cr.y);
  for (const h of sim.humans) if (h.alive && !h.host && Math.hypot(h.x - cr.x, h.y - cr.y) < 14) h.fear = Math.min(1, h.fear + 0.15);
}

function followTrail(sim, cr) {
  if (cr.hum > TRAIL_SHOWN) { if (sim.trail.length) sim.trail = []; return; }
  if (cr.hum < cr.trailAt + TRAIL_EVERY && cr.trailAt >= 0) return;
  cr.trailAt = cr.hum;
  sim.trail = findTrail(sim);
}

// ---- shed ----

function shed(sim, cr) {
  if (cr.mass <= 1) return;
  const light = cr.lights[cr.lights.length - 1];
  setMass(sim, cr, cr.mass - 1);
  sim.addPickup({ id: 'egg' + sim.tick, kind: 'egg', x: cr.x, y: cr.y, ttl: sim.FOREVER, who: light.who, light, fresh: true });
  sim.emit('shed', cr.x, cr.y);
}
