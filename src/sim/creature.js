import { CREATURE as C, TILE, BACK, clamp, damp, DT } from '../config.js';
import { raycast, pushCircle } from './grid.js';
import { stepTendrils } from './tendrils.js';
import { feasting, FEAST } from './feast.js';

// The body. The heart answers the player at once; the lobes are late and only follow.
const HEART_LOBES = 3, GOLDEN = 2.39996;
const TRAIL_STEP = 0.22, TRAIL_MAX = 60;
const COMFORT = 0.62;      // the part of the grip range in which the hold is perfect
const LOST_AFTER = 7;      // a lobe further away than this ignores walls on its way home
const MAX_LOBE = 48;
const GRACE = 0.1;         // seconds without damage after losing a light
const WISP_FLIES = 10;     // a lost light goes some four tiles before it hangs still
const HURT_EVERY = 0.25;   // burns and steam report themselves this often

export function makeCreature(sim, x, y, mass) {
  const cr = {
    x, y, vx: 0, vy: 0, mass, spent: 0, nodes: [], lights: [], tendrils: [], trail: [{ x, y }],
    grab: null, thread: null, eating: null, dim: 0, energy: 1, tired: false, surge: 0, surgeX: 0, surgeY: 0, hum: 99,
    ax: x, ay: y, jolt: 0, hitAt: -9, grip: 1, inWater: false, inDuct: false, inNarrow: false, hurt: 0, alive: true, seen: 0, speed: 0, wound: 0, near: null,
    run: 0, wall: null, room: { l: 1, r: 1, u: 1, d: 1 },
  };
  for (let i = 0; i < mass; i++) addLight(sim, cr, null);
  fitNodes(sim, cr);
  return cr;
}

// ---- mass ----

function addLight(sim, cr, who) {
  cr.lights.push({ node: cr.lights.length % 6, seed: sim.rng(), hue: sim.rng(), who });
}

function fitNodes(sim, cr) {
  const want = 5 + Math.round(cr.mass * 2);
  while (cr.nodes.length < want) {
    const a = sim.rng() * Math.PI * 2;
    cr.nodes.push({ x: cr.x + Math.cos(a) * 0.1, y: cr.y + Math.sin(a) * 0.1, vx: 0, vy: 0, r: 0.3, behind: 0, a: cr.nodes.length * GOLDEN, wob: sim.rng() * 6.28, lost: 0 });
  }
  cr.nodes.length = want;
  cr.nodes.forEach((n, i) => {
    n.r = i < HEART_LOBES ? 0.42 : 0.24 + 0.16 * ((i * 7) % 5) / 4;
    n.behind = (i / want) * (0.9 + cr.mass * 0.23);
  });
}

export function setMass(sim, cr, mass) {
  cr.mass = clamp(mass, 0, C.maxMass);
  while (cr.lights.length > cr.mass) cr.lights.pop();
  while (cr.lights.length < cr.mass) addLight(sim, cr, null);
  fitNodes(sim, cr);
}

// `back`: a light that was lent or lost comes home as the same light, with its colour and its voice.
export function gainLight(sim, n, who, back = null) {
  const cr = sim.creature;
  for (let i = 0; i < n && (back ? cr.mass < C.maxMass : cr.mass + cr.spent < sim.maxMass); i++) {
    cr.mass++; addLight(sim, cr, who);
    if (back) Object.assign(cr.lights[cr.lights.length - 1], { seed: back.seed, hue: back.hue, who: back.who });
    sim.emit('light_gain', cr.x, cr.y, { mass: cr.mass, who });
  }
  cr.wound = 0;
  fitNodes(sim, cr);
}

// ---- space ----

export const canUseNarrow = (cr) => cr.mass <= C.narrowMass;

// What the body cannot pass: walls, closed doors, movers, and pipes when it is too big.
// A body that grows inside a pipe may still squeeze out of it.
export function creatureSolid(sim) {
  const solid = (c, r) => {
    const t = sim.grid.at(c, r);
    if (t === TILE.SOLID) return true;
    if (t === TILE.NARROW) return !canUseNarrow(sim.creature) && !sim.creature.inNarrow;
    return sim.doorAt(c, r);
  };
  solid.boxes = sim.movers;
  return solid;
}

const onBackSurface = (sim, x, y) => {
  const c = Math.floor(x), r = Math.floor(y);
  return sim.grid.backAt(c, r) >= BACK.GRATING || sim.grid.at(c, r) === TILE.PLATFORM;
};

export function stepCreature(sim, input) {
  const cr = sim.creature, wet = cr.inWater;
  cr.hurt = Math.max(0, cr.hurt - DT * 2.5);
  cr.hum += DT; cr.jolt = Math.max(0, cr.jolt - DT);
  cr.inDuct = sim.grid.backAt(Math.floor(cr.x), Math.floor(cr.y)) === BACK.DUCT;
  cr.inNarrow = sim.grid.at(Math.floor(cr.x), Math.floor(cr.y)) === TILE.NARROW;
  cr.inWater = !!sim.waterAt(cr.x, cr.y);
  if (cr.inWater !== wet && Math.abs(cr.vy) > 2) sim.emit('splash', cr.x, cr.y, { power: clamp((Math.abs(cr.vy) * (0.5 + cr.mass * 0.08)) / 14, 0.1, 1) });
  feelSurfaces(sim, cr);
  steer(sim, cr, input);
  move(sim, cr);
  leaveTrail(cr);
  cr.speed = Math.hypot(cr.vx, cr.vy);
  cr.run += (clamp(cr.speed / C.speed, 0, 1) - cr.run) * damp(14, DT);
  measureRoom(sim, cr);
  pullLobes(sim, cr);
  stepTendrils(sim, cr);
}

// How well can it hold on here? 1 near a wall or in a duct, falling to 0 in open air.
function feelSurfaces(sim, cr) {
  const range = C.gripRange + C.gripRangePerMass * cr.mass;
  let best = range, near = null;
  const feel = (x0, y0, x1, y1) => {
    const px = clamp(cr.x, x0, x1), py = clamp(cr.y, y0, y1), d = Math.hypot(px - cr.x, py - cr.y);
    if (d < best) { best = d; near = { x: px, y: py }; }
  };
  if (onBackSurface(sim, cr.x, cr.y)) { best = 0; near = { x: cr.x, y: cr.y }; }
  const c0 = Math.floor(cr.x), r0 = Math.floor(cr.y);
  for (let ring = 1; ring <= Math.ceil(range) && best > ring - 1; ring++) {
    for (let r = r0 - ring; r <= r0 + ring; r++) {
      const step = Math.abs(r - r0) === ring ? 1 : ring * 2;
      for (let c = c0 - ring; c <= c0 + ring; c += step) if (sim.holdable(c, r)) feel(c, r, c + 1, r + 1);
    }
  }
  for (const m of sim.movers) feel(m.x - m.w / 2, m.y - m.h / 2, m.x + m.w / 2, m.y + m.h / 2);
  const target = near ? clamp(1 - (best / range - COMFORT) * 1.5, 0.42, 1) : 0;
  cr.grip += (target - cr.grip) * damp(target > cr.grip ? 34 : 9, DT);
  if (!near && cr.grip < 0.05) cr.grip = 0;
  cr.near = near;
}

// ---- moving ----

function wish(sim, cr, input) {
  let x = input.mx || 0, y = input.my || 0;
  if (sim.control.mode !== 'body' || !cr.alive || cr.jolt > 0) return { x: 0, y: 0, m: 0 };
  let m = Math.hypot(x, y);
  if (m > 1) { x /= m; y /= m; m = 1; }
  if (cr.eating) { x *= 0.3; y *= 0.3; m *= 0.3; }
  return { x, y, m };
}

function steer(sim, cr, input) {
  const want = wish(sim, cr, input);
  if (cr.surge > 0) return steerSurge(sim, cr);
  const hook = cr.grab && cr.grab.kind === 'wall' && !cr.inWater ? cr.grab : null;
  if (hook && Math.hypot(hook.x - cr.x, hook.y - cr.y) > 1 && (cr.grip < 0.6 || hook.pulling)) return haul(cr, hook, want);
  if (cr.inWater) return swim(sim, cr, want);
  const g = cr.grip, top = C.speed * (1 - 0.006 * cr.mass) * (1 - 0.5 * cr.dim) * (0.5 + 0.5 * g) * (feasting(cr) ? FEAST.speed : 1);
  if (want.m > 0.05) alongWalls(cr, want);
  // Weight shows in stopping and turning, not in top speed.
  const rate = want.m > 0.05 ? C.accel * (1.3 - 0.02 * cr.mass) : C.stop * (1.08 - 0.045 * cr.mass);
  const k = damp(rate * Math.min(1, g * 1.6), DT);
  cr.vx += (want.x * top - cr.vx) * k;
  cr.vy += (want.y * top - cr.vy) * k;
  if (g < 0.35) fallFreely(cr, want, 1 - g / 0.35, top);
  if (want.m > 0.05 && g > 0.3) seekOpening(sim, cr, want);
}

function steerSurge(sim, cr) {
  cr.surge = Math.max(0, cr.surge - DT / C.surgeTime);
  const v = cr.surge > 0 ? C.surgeSpeed : C.surgeSpeed * 0.4;
  cr.vx = cr.surgeX * v; cr.vy = cr.surgeY * v;
  seekOpening(sim, cr, { x: cr.surgeX, y: cr.surgeY, m: 1 });
}

// A tendril on a far wall reels the body in, like a rope.
function haul(cr, hook, want) {
  const dx = hook.x - cr.x, dy = hook.y - cr.y, d = Math.hypot(dx, dy), v = Math.min(17, 5 + d * 5), k = damp(7, DT);
  hook.pulling = true;
  cr.vx += ((dx / d) * v + want.x * 5 - cr.vx) * k;
  cr.vy += ((dy / d) * v + want.y * 5 - cr.vy) * k;
}

function swim(sim, cr, want) {
  const top = C.swimSpeed * (1 - 0.45 * cr.dim), k = damp(want.m > 0.05 ? 13 : 4.5, DT);
  cr.vx += (want.x * top - cr.vx) * k;
  cr.vy += (want.y * top - cr.vy) * k;
  if (want.m > 0.05) seekOpening(sim, cr, want);
}

function fallFreely(cr, want, loose, top) {
  cr.vy = Math.min(C.fallMax, cr.vy + C.gravity * loose * DT);
  const vx = cr.vx + want.x * C.airControl * 2 * loose * DT;
  if (Math.abs(vx) < Math.max(top, Math.abs(cr.vx))) cr.vx = vx;
}

// Leaning into a wall turns into full speed along it.
function alongWalls(cr, want) {
  if (!cr.wall) return;
  const into = want.x * cr.wall.x + want.y * cr.wall.y;
  if (into >= 0) return;
  const sx = want.x - into * cr.wall.x, sy = want.y - into * cr.wall.y, s = Math.hypot(sx, sy);
  if (s < 0.3 * want.m) return;
  want.x = (sx / s) * want.m + into * cr.wall.x * 0.3; want.y = (sy / s) * want.m + into * cr.wall.y * 0.3;
}

// Being a little off centre must never stop the body at a one-wide opening: nudge it across toward the gap.
function seekOpening(sim, cr, want) {
  const first = Math.abs(want.x) >= Math.abs(want.y);
  for (const horizontal of [first, !first]) {
    const lead = horizontal ? want.x : want.y, side = horizontal ? want.y : want.x;
    if (Math.abs(lead) < 0.35 * want.m) continue;
    const off = openingOffset(sim, cr, horizontal, Math.sign(lead), 0.3) || (cr.surge > 0 && openingOffset(sim, cr, horizontal, Math.sign(lead), 1.4));
    if (!off || side * off < -0.45 * want.m) continue;
    const v = clamp(off * 16, -9, 9) * Math.abs(lead), k = damp(30, DT);
    if (horizontal) cr.vy += (v - cr.vy) * k; else cr.vx += (v - cr.vx) * k;
    return;
  }
}

// How far across the body must shift to pass the gap in front of it. 0 when the way is clear or shut.
function openingOffset(sim, cr, horizontal, dir, reach) {
  const main = horizontal ? cr.x : cr.y, cross = horizontal ? cr.y : cr.x;
  const ahead = Math.floor(main + dir * (C.radius + reach)), here = ahead - dir, lane = Math.floor(cross), at = cross - lane;
  if (ahead === Math.floor(main)) return 0;
  const shut = (l, m) => (horizontal ? sim.creatureSolid(m, l) : sim.creatureSolid(l, m));
  if (!shut(lane, ahead)) {
    const clips = (at < C.radius && shut(lane - 1, ahead)) || (at > 1 - C.radius && shut(lane + 1, ahead));
    return clips ? 0.5 - at : 0;
  }
  const open = (l) => !shut(l, ahead) && !shut(l, here), prev = open(lane - 1), next = open(lane + 1);
  if (prev && (!next || at < 0.5) && at < 0.4) return -0.5 - at;
  if (next && at > 0.6) return 1.5 - at;
  return 0;
}

// Small steps, so that a surge cannot skip a wall.
function move(sim, cr) {
  const n = Math.max(1, Math.ceil((Math.hypot(cr.vx, cr.vy) * DT) / 0.3));
  cr.wall = null;
  for (let i = 0; i < n; i++) {
    cr.x += (cr.vx * DT) / n; cr.y += (cr.vy * DT) / n;
    const hit = pushCircle(sim.creatureSolid, cr, C.radius);
    if (hit) bumpWall(sim, cr, hit);
  }
}

function bumpWall(sim, cr, hit) {
  const l = Math.hypot(hit.x, hit.y);
  if (l < 1e-6) return;
  const nx = hit.x / l, ny = hit.y / l, into = cr.vx * nx + cr.vy * ny;
  cr.wall = { x: nx, y: ny };
  if (into >= 0) return;
  if (cr.surge > 0 && into < -12) { sim.emit('slam', cr.x, cr.y, { power: 0.5, kind: 'body' }); cr.surge = 0; } else if (into < -13) sim.emit('squelch', cr.x, cr.y, { power: clamp(-into / 30, 0, 1) });
  cr.vx -= into * nx; cr.vy -= into * ny;
}

// Puts the whole body somewhere else at once.
export function moveBody(sim, x, y) {
  const cr = sim.creature;
  cr.x = x; cr.y = y; cr.vx = cr.vy = 0; cr.surge = 0; cr.trail = [{ x, y }];
  for (const n of cr.nodes) { n.x = x; n.y = y; n.vx = n.vy = 0; n.lost = 0; }
}

// ---- lobes ----

function leaveTrail(cr) {
  const last = cr.trail[0];
  if (Math.hypot(cr.x - last.x, cr.y - last.y) < TRAIL_STEP) return;
  cr.trail.unshift({ x: cr.x, y: cr.y });
  if (cr.trail.length > TRAIL_MAX) cr.trail.length = TRAIL_MAX;
}

// The free space around the heart, so that a resting body can puddle on a floor and fill a pipe without fighting it.
function measureRoom(sim, cr) {
  const far = 3.2, k = damp(16, DT);
  const free = (dx, dy) => { const hit = raycast(sim.creatureSolid, cr.x, cr.y, cr.x + dx * far, cr.y + dy * far); return Math.max(0.1, (hit ? hit.t * far : far) - 0.3); };
  const ease = (side, dx, dy) => { const f = free(dx, dy); cr.room[side] += (f - cr.room[side]) * (f < cr.room[side] ? 1 : k); };
  ease('l', -1, 0); ease('r', 1, 0); ease('u', 0, -1); ease('d', 0, 1);
}

// The ellipse a resting body fills: squeezed one way, it swells the other.
function restShape(cr) {
  const spread = 0.25 * Math.sqrt(cr.nodes.length) * (cr.eating ? 1.12 : 1), { l, r, u, d } = cr.room;
  const fit = (a, b, grow) => { const p = Math.min(a, spread * grow), q = Math.min(b, spread * grow); return { half: (p + q) / 2, mid: (q - p) / 2 }; };
  const swell = (half) => clamp(spread / half, 1, 2.3);
  let v = fit(u, d, 1);
  const h = fit(l, r, swell(v.half));
  if (h.half < spread) v = fit(u, d, swell(h.half));
  return { rx: h.half, ry: v.half, x: h.mid, y: v.mid };
}

// Lobes crowd the heart when it rests and string out along its trail when it runs.
function pullLobes(sim, cr) {
  const nodes = cr.nodes, shape = restShape(cr), last = nodes.length;
  nodes.forEach((n, i) => {
    const back = trailPoint(cr, n.behind * cr.run), a = n.a + Math.sin(sim.t * 0.7 + n.wob) * 0.35, out = Math.sqrt((i + 0.4) / last), slim = 1 - (0.15 + (0.5 * i) / last) * cr.run; // a comet: wide at the heart, thin at the tail
    const goal = clip(sim.creatureSolid, back, back.x + shape.x * (1 - cr.run) + Math.cos(a) * shape.rx * out * slim, back.y + shape.y * (1 - cr.run) + Math.sin(a) * shape.ry * out * slim);
    const cut = Math.hypot(goal.x - n.x, goal.y - n.y) > 0.5 && raycast(sim.creatureSolid, n.x, n.y, goal.x, goal.y);
    if (cut) return crawl(cr, n);
    n.lost = 0;
    const heart = i < HEART_LOBES, stiff = heart ? 190 : 105 - 40 * (i / last), drag = heart ? 18 : 11;
    // Drag is measured against the moving body, or a long tail would trail off for ever.
    n.vx += ((goal.x - n.x) * stiff - (n.vx - back.vx * 0.7) * drag) * DT;
    n.vy += ((goal.y - n.y) * stiff - (n.vy - back.vy * 0.7) * drag) * DT;
  });
  if (cr.run > 0.04) crowd(nodes, cr);
  for (const n of nodes) moveLobe(sim, cr, n);
}

// Both return a shared object that is good until the next call: this runs for every lobe in every tick.
const clipped = { x: 0, y: 0 }, onTrail = { x: 0, y: 0, vx: 0, vy: 0 };

function clip(solid, from, x, y) {
  const hit = raycast(solid, from.x, from.y, x, y), k = hit ? Math.max(0, hit.t - 0.26 / Math.hypot(x - from.x, y - from.y)) : 1;
  clipped.x = from.x + (x - from.x) * k; clipped.y = from.y + (y - from.y) * k;
  return clipped;
}

// Cut off by a corner: go back to where the heart passed and follow it.
function crawl(cr, n) {
  n.lost += DT;
  const away = (p) => Math.hypot(p.x - n.x, p.y - n.y), nearest = cr.trail.reduce((d, p) => Math.min(d, away(p)), Infinity);
  const best = cr.trail.findIndex((p) => away(p) <= nearest + 0.35); // the latest time the heart came by, not an older one
  const to = best < 2 ? cr : cr.trail[best - 2], dx = to.x - n.x, dy = to.y - n.y, d = Math.hypot(dx, dy) || 1, v = 7 + cr.speed * 1.1;
  n.vx += ((dx / d) * v - n.vx) * 0.5; n.vy += ((dy / d) * v - n.vy) * 0.5;
}

// Lobes keep out of each other while the body moves, so that it bulges instead of collapsing into a line.
function crowd(nodes, cr) {
  const soft = 1.5 * Math.min(1, cr.room.u + cr.room.d, cr.room.l + cr.room.r);
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i], b = nodes[j], dx = b.x - a.x, dy = b.y - a.y, min = (a.r + b.r) * 0.6, d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 < 1e-9) continue;
      const push = (min / Math.sqrt(d2) - 1) * soft, px = clamp(dx * push, -0.6, 0.6), py = clamp(dy * push, -0.6, 0.6);
      a.vx -= px; a.vy -= py; b.vx += px; b.vy += py;
    }
  }
}

function moveLobe(sim, cr, n) {
  const v = Math.hypot(n.vx, n.vy);
  if (v > MAX_LOBE) { n.vx *= MAX_LOBE / v; n.vy *= MAX_LOBE / v; }
  n.x += n.vx * DT; n.y += n.vy * DT;
  const far = Math.hypot(n.x - cr.x, n.y - cr.y);
  if (far > LOST_AFTER * 2) { n.x = cr.x; n.y = cr.y; n.vx = cr.vx; n.vy = cr.vy; }
  if (n.lost > 0.5 || far > LOST_AFTER) return; // stuck for too long or torn off: let it slip through
  const hit = pushCircle(sim.creatureSolid, n, Math.min(n.r * 0.7, 0.3));
  if (!hit) return;
  const l = Math.hypot(hit.x, hit.y) || 1, into = (n.vx * hit.x + n.vy * hit.y) / l;
  if (into < 0) { n.vx -= (into * hit.x) / l; n.vy -= (into * hit.y) / l; }
}

// A point some way back along the path of the heart, and how the body flows there.
function trailPoint(cr, dist) {
  let px = cr.x, py = cr.y;
  for (const p of cr.trail) {
    const dx = px - p.x, dy = py - p.y, d = Math.hypot(dx, dy);
    if (d >= dist) {
      const k = d ? dist / d : 0, flow = d > 0.02 && dist > 0.3 ? cr.speed / d : 0;
      onTrail.x = px - dx * k; onTrail.y = py - dy * k; onTrail.vx = flow ? dx * flow : cr.vx; onTrail.vy = flow ? dy * flow : cr.vy;
      return onTrail;
    }
    dist -= d; px = p.x; py = p.y;
  }
  onTrail.x = px; onTrail.y = py; onTrail.vx = onTrail.vy = 0;
  return onTrail;
}

// ---- pain ----

export function hurtCreature(sim, amount, kind, dx = 0, dy = 0) {
  const cr = sim.creature;
  if (!cr.alive || sim.invulnerable > 0 || sim.assist.noDamage || sim.status !== 'play') return;
  cr.hurt = 1; cr.hitAt = sim.t; cr.wound += amount * (sim.assist.soft ? 0.5 : 1);
  cr.vx += dx * 3; cr.vy += dy * 3;
  reportHurt(sim, cr, amount, kind);
  while (cr.wound >= C.lightHp && cr.alive) { cr.wound -= C.lightHp; sim.invulnerable = GRACE; loseLight(sim, cr); }
}

// Steam and lamps hurt a little every tick: gather it into a few events a second.
function reportHurt(sim, cr, amount, kind) {
  cr.pain = (cr.pain || 0) + amount;
  if (amount < 0.1 && cr.hurtKind === kind && sim.t - cr.hurtAt < HURT_EVERY) return;
  cr.hurtAt = sim.t; cr.hurtKind = kind;
  sim.emit('hurt', cr.x, cr.y, { amount: cr.pain, kind });
  if (sim.control.mode !== 'body' && !(sim.t - cr.alarmAt < 1)) { cr.alarmAt = sim.t; sim.emit('body_attacked', cr.x, cr.y, { kind }); }
  cr.pain = 0;
}

function loseLight(sim, cr) {
  if (cr.mass <= 1) return killCreature(sim);
  const light = cr.lights[cr.lights.length - 1], a = sim.rng() * Math.PI * 2;
  setMass(sim, cr, cr.mass - 1);
  sim.dropLight(cr.x, cr.y, { vx: Math.cos(a) * WISP_FLIES, vy: Math.sin(a) * WISP_FLIES * 0.7 - 2, ttl: C.wispTime, who: light?.who ?? null, light });
  sim.emit('light_lose', cr.x, cr.y, { mass: cr.mass });
}

function killCreature(sim) {
  const cr = sim.creature;
  if (!cr.alive) return;
  cr.alive = false; cr.thread = null;
  sim.letGoOfAll();
  sim.status = 'dead'; sim.deadFor = 0; sim.stats.deaths++;
  sim.emit('death', cr.x, cr.y);
}
