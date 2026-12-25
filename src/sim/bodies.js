import { DT, clamp } from '../config.js';
import { moveBox } from './grid.js';
import { damageHuman, dropWeapon } from './humans.js';
import { smashAround } from './things.js';

// People as physical things: thrown, knocked down, dragged, dropping what they carried.
// While `held` is set their own legs and thoughts (humans.js) are switched off; `thrown` people are held by nobody.
export const HELD_H = 1.0;   // a limp body folds up: it fits through a vent
const HARD = 13;             // thrown into something this fast and still alive: they stay down for a while
export const STRUCK_AGAIN = 0.5; // seconds before the same person can be bowled over again

// Sends someone flying. Too heavy for that: the suit.
export function launch(sim, h, vx, vy) {
  if (h.gone) return;
  if (h.kind === 'suit') { h.vx += vx * 0.1; return; }
  h.thrown = true; h.held = true; h.flight = 0; h.path = null; h.climbing = 0; h.vx = vx; h.vy = vy;
}

export function stepBodies(sim) {
  for (const h of sim.humans) {
    if (h.gone) continue;
    if (!h.alive && h.weapon) dropWeapon(sim, h);
    wade(sim, h);
    if (h.thrown) fly(sim, h);
  }
}

function wade(sim, h) {
  const wet = !!sim.waterAt(h.x, h.y - 0.5);
  if (wet && !h.soaked && h.vy > 3) sim.emit('splash', h.x, h.y - 0.5, { power: clamp(h.vy / 18, 0.15, 0.7), id: h.id });
  h.soaked = wet;
}

function fly(sim, h) {
  h.flight += DT;
  h.vy = Math.min(24, h.vy + (h.soaked ? 4 : 28) * DT);
  if (h.soaked) { h.vx *= 0.94; h.vy *= 0.94; }
  const speed = Math.hypot(h.vx, h.vy);
  if (speed > 7) { bowlOver(sim, h, speed); smashAround(sim, h.x, h.y - 0.9, h.vx, h.vy); }
  const box = { x: h.x, y: h.y, w: 0.6, h: HELD_H, vx: h.vx, vy: h.vy }, hit = moveBox(sim.propSolid, sim.grid.stands, box, DT);
  h.x = box.x; h.y = box.y; h.vx = box.vx; h.vy = box.vy; h.a = clamp(h.vx * 0.06, -1.5, 1.5);
  if (hit.left || hit.right) { crash(sim, h, Math.abs(hit.vx)); h.vx = -hit.vx * 0.2; }
  if (hit.ceil) crash(sim, h, Math.abs(hit.vy));
  if (hit.floor) { crash(sim, h, hit.vy - 4); h.vx *= 0.88; }
  h.pose = h.alive ? 'fall' : 'dead';
  if ((hit.floor && Math.abs(h.vx) < 2.5) || (h.soaked && h.flight > 0.35) || h.flight > 5) land(h);
}

function crash(sim, h, speed) {
  if (speed < 8) return;
  sim.emit('slam', h.x, h.y - 0.8, { power: clamp(speed / 22, 0, 1), kind: 'human', id: h.id }); sim.noise(h.x, h.y, 0.8);
  damageHuman(sim, h, speed * 0.09, 'slam');
  if (speed > HARD && h.alive) h.winded = 2.5;
}

function land(h) {
  h.thrown = false; h.held = false; h.a = 0; h.vx = 0;
  if (h.alive) h.stun = Math.max(h.stun > 5 ? 0 : h.stun, h.soaked ? 0.3 : 1, h.winded || 0);
  h.winded = 0;
}

// Someone thrown is a missile.
function bowlOver(sim, h, speed) {
  for (const o of sim.humans) {
    if (o === h || !o.alive || o.gone || o.held || sim.t < (o.struck || 0) || Math.abs(o.x - h.x) > 0.75 || Math.abs(o.y - h.y) > 1.4) continue;
    o.struck = sim.t + STRUCK_AGAIN;
    damageHuman(sim, o, Math.min(1.6, speed * 0.09), 'hit');
    launch(sim, o, h.vx * 0.5, -3);
    damageHuman(sim, h, 0.6, 'hit');
    h.vx *= 0.4;
    sim.emit('slam', o.x, o.y - 1, { power: 0.5, kind: 'human', id: o.id });
  }
}
