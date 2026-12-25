import { DT, clamp } from '../config.js';
import { moveBox, raycast } from './grid.js';
import { hurtCreature } from './creature.js';
import { damageHuman } from './humans.js';
import { hurtRov } from './foes.js';
import { smashAround, breakLamp, breakDoor } from './things.js';
import { launch } from './bodies.js';

// Crates are a hair under a tile high, so that someone on top still counts as standing in the cell of the crate (see startCell in nav.js).
// Loose things: [width, height, weight, and what it is like].
// block: people and other props bump into it and stand on it. float: it swims. frail: one good knock breaks it. burst: it explodes.
const KINDS = {
  crate: [0.95, 0.94, 3, { block: true, float: true }], barrel: [0.7, 0.94, 3, { block: true, float: true }], fuel: [0.7, 0.94, 1, { block: true, float: true, burst: true }],
  chair: [0.6, 0.8, 1, { float: true }], pot: [0.4, 0.35, 1, { frail: true }], tray: [0.5, 0.15, 1, {}], toolbox: [0.55, 0.35, 2, {}], extinguisher: [0.3, 0.6, 1, {}],
  gascan: [0.4, 0.5, 1, { float: true, burst: true }], bucket: [0.4, 0.4, 1, { float: true }], anchor: [1.2, 1.4, 20, { block: true, tough: true }], fish: [0.5, 0.25, 1, { float: true }],
  bag: [0.6, 0.45, 2, { float: true }], bottle: [0.18, 0.4, 0.4, { float: true, frail: true }], monitor: [0.6, 0.5, 1.5, {}], gun: [0.8, 0.2, 1, { tough: true }],
};
const HIT_SPEED = 7;       // from this speed on a flying thing hurts, and no longer blocks
const CRUSH_WEIGHT = 9;    // falling things from this weight on kill what is under them
const PUSH_SPEED = 1.3, PUSH_WEIGHT = 3, HELD_UP = 0.6;

export function makeProp(d) {
  const [w, h, base, like] = KINDS[d.kind] || KINDS.crate, weight = d.heavy ? base * 3 : base;
  return {
    id: d.id, kind: d.kind || 'crate', x: d.x, y: d.y, vx: 0, vy: 0, a: 0, va: 0, w, h, weight, hp: like.frail || like.burst ? 1 : 4, held: false, broken: false, by: null,
    oneWay: true, block: !!like.block, float: !!like.float && !d.heavy, burst: !!like.burst, tough: !!like.tough || !!d.heavy, hung: d.hang || null, wet: false, weapon: d.weapon || null,
  };
}

// Movers and everything big enough to be in the way. Shared by people and props (see grid.js on `.boxes`).
export function gatherBoxes(sim) {
  const list = sim.propSolid.boxes;
  list.length = 0;
  for (const m of sim.movers) list.push(m);
  for (const p of sim.props) if (p.block && !p.broken && !p.held && !p.hung && Math.abs(p.vx) + Math.abs(p.vy) < HIT_SPEED) list.push(p);
}

export function stepProps(sim) {
  for (const p of sim.props) if (!p.broken && !p.held && !p.hung) stepProp(sim, p);
  for (const h of sim.humans) if (h.alive && !h.held && !h.gone && h.stun <= 0 && !h.climbing) shoulder(sim, h);
}

function stepProp(sim, p) {
  const water = sim.waterAt(p.x, p.y + p.h / 2 - 0.02);
  p.vy = Math.min(26, p.vy + (water ? buoyancy(p, water) : 26) * DT);
  if (water) { p.vx *= 0.96; p.vy *= 0.92; }
  if (water && !p.wet && p.vy > 3) sim.emit('splash', p.x, water.level, { power: clamp((p.vy / 20) * (0.4 + p.weight * 0.12), 0.1, 1), kind: p.kind });
  p.wet = !!water;
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > HIT_SPEED) { hitPeople(sim, p, speed); smashAround(sim, p.x, p.y, p.vx, p.vy); }
  const box = { x: p.x, y: p.y + p.h / 2, w: p.w, h: p.h, vx: p.vx, vy: p.vy, self: p }, hit = moveBox(sim.propSolid, sim.grid.stands, box, DT);
  p.x = box.x; p.y = box.y - p.h / 2; p.vx = box.vx; p.vy = box.vy;
  p.a += p.va * DT;
  if (hit.floor) settle(p, hit);
  if (hit.left || hit.right) p.vx = -hit.vx * 0.3;
  if (hit.ceil) p.vy = -hit.vy * 0.2;
  knock(sim, p, hit.left || hit.right ? Math.abs(hit.vx) : hit.floor || hit.ceil ? Math.abs(hit.vy) : 0);
}

// Light things bob with a third of themselves above the surface; heavy ones sink slowly.
function buoyancy(p, water) {
  const under = clamp((p.y + p.h / 2 - water.level) / p.h, 0, 1);
  return p.float ? 26 - 40 * under : 26 - 15 * under;
}

function settle(p, hit) {
  p.vy = hit.vy > 3 ? -hit.vy * 0.22 : 0;
  const under = hit.box && hit.box.kind ? hit.box.vx : 0; // a crate carries what stands on it; movers do that themselves
  p.vx += (under - p.vx) * 0.16; p.va *= 0.8;
  if (Math.abs(p.vx) < 0.02) p.vx = 0;
  p.a += (Math.round(p.a / (Math.PI / 2)) * (Math.PI / 2) - p.a) * 0.25;
}

function knock(sim, p, speed) {
  if (speed < 4) return;
  sim.emit('prop_hit', p.x, p.y, { kind: p.kind, power: clamp(speed / 20, 0, 1) });
  if (speed > 7) sim.noise(p.x, p.y, 0.8);
  if (p.weight >= CRUSH_WEIGHT && speed > 8) sim.emit('shake', p.x, p.y, { amount: 0.5 });
  hurtProp(sim, p, speed > 15 ? 2 : speed > 10 ? 1 : 0);
}

function hitPeople(sim, p, speed) {
  const crush = p.weight >= CRUSH_WEIGHT && p.vy > 5;
  for (const h of sim.humans) {
    if (!h.alive || h.gone || h.id === p.by || (h.held && !h.thrown) || Math.abs(h.x - p.x) > (h.w + p.w) / 2 || p.y > h.y + 0.1 || p.y + p.h / 2 < h.y - h.h - 0.2) continue;
    if (crush) { crushPerson(sim, h); continue; }
    damageHuman(sim, h, speed * 0.05 * Math.min(p.weight, 6) + 0.5, 'prop');
    launch(sim, h, p.vx * 0.4, Math.min(-2, p.vy * 0.2));
    p.vx *= -0.2; p.vy *= 0.5; p.by = h.id;
    return;
  }
  const cr = sim.creature;
  if (crush && cr.alive && Math.abs(cr.x - p.x) < p.w / 2 + 0.3 && Math.abs(cr.y - p.y) < p.h / 2 + 0.4) hurtCreature(sim, 1, 'crush', Math.sign(cr.x - p.x) * 3 || 3, 0);
}

// Once per fall. The armour of the suit cracks open, and the pilot lives.
function crushPerson(sim, h) {
  if (sim.t < (h.crushed || 0)) return;
  h.crushed = sim.t + 1;
  damageHuman(sim, h, h.kind === 'suit' ? 12 : 30, 'prop');
  sim.emit('slam', h.x, h.y - 1, { power: 1, kind: 'human', id: h.id });
}

export function hurtProp(sim, p, amount) {
  if (!amount || p.broken || p.tough) return;
  p.hp -= amount;
  if (p.hp > 0) return;
  p.broken = true;
  sim.emit('smash', p.x, p.y, { kind: p.kind, id: p.id });
  if (p.burst) explode(sim, p.x, p.y, 3.6);
}

// ---- people and crates ----

// A person you drive pushes a crate along, and climbs one that will not move. The crew is held up for a moment and then squeezes past.
// Two stacked, or something too heavy to shift, stop everybody.
function shoulder(sim, h) {
  if (h.past && !sim.propSolid.boxes.some((b) => b.oneWay && Math.abs(h.x - b.x) < (h.w + b.w) / 2 + 0.05 && Math.abs(h.y - h.h / 2 - b.y) < (h.h + b.h) / 2)) h.past = false;
  const dir = Math.sign(h.want || 0), box = dir && !h.past && blockedBy(sim, h, dir);
  if (!box) { h.stall = 0; h.blockedBy = null; return; }
  h.blockedBy = box.id;
  if (h.host && box.weight <= PUSH_WEIGHT) {
    const moved = Math.abs(box.x - (box.shoved ?? Infinity)) > 0.004;
    box.shoved = box.x; box.vx = dir * PUSH_SPEED;
    if (moved) return;
  }
  h.stall = (h.stall || 0) + DT;
  if (h.stall < (h.kind === 'suit' ? 0 : HELD_UP) || !h.onGround || box.weight > PUSH_WEIGHT || blockedBy(sim, h, dir, box)) return;
  if (h.host && h.kind !== 'suit') h.hop = true; else h.past = true;
  h.stall = 0;
}

function blockedBy(sim, h, dir, above = null) {
  for (const b of sim.propSolid.boxes) {
    if (!b.oneWay || b === above || Math.abs(h.x + dir * 0.1 - b.x) >= (h.w + b.w) / 2 || (b.x - h.x) * dir < 0) continue;
    const top = b.y - b.h / 2, low = above ? above.y - above.h / 2 : h.y;
    if (above ? b.y + b.h / 2 <= low + 0.1 && top < low - 0.2 && b.y > low - 1.8 : top < h.y - 0.1 && b.y + b.h / 2 > h.y - h.h) return b;
  }
  return null;
}

// ---- fire ----

export function explode(sim, x, y, r) {
  sim.emit('explode', x, y, { r }); sim.noise(x, y, 3);
  const force = (ox, oy) => { const d = Math.hypot(ox - x, oy - y); return d < r && !raycast(sim.solidAt, x, y, ox, oy) ? 1 - d / r : 0; };
  const side = (ox) => Math.sign(ox - x) || 1;
  for (const h of sim.humans) {
    const k = h.gone ? 0 : force(h.x, h.y - 0.9);
    if (!k) continue;
    damageHuman(sim, h, 6 * k + 1, 'blast');
    if (!h.held || h.thrown) launch(sim, h, side(h.x) * 16 * k, -9 * k);
  }
  const cr = sim.creature, k = force(cr.x, cr.y);
  if (k) hurtCreature(sim, 2.2 * k, 'blast', side(cr.x) * 3, -2);
  for (const r of sim.rovs || []) { const q = force(r.x, r.y); if (q) hurtRov(sim, r, 1 + 4 * q); }
  for (const p of sim.props) { const q = p.broken ? 0 : force(p.x, p.y); if (q) { p.vx += (side(p.x) * 14 * q) / Math.max(1, p.weight / 3); p.vy -= (9 * q) / Math.max(1, p.weight / 3); hurtProp(sim, p, q > 0.4 ? 2 : 0); } }
  for (const l of sim.lamps) if (force(l.x, l.y) > 0.2) breakLamp(sim, l);
  for (const d of sim.doors) if ((d.kind === 'plank' || d.kind === 'glass' || d.kind === 'grate') && Math.hypot(d.x - x, d.y - y) < r) breakDoor(sim, d, d.x - x, d.y - y);
}
