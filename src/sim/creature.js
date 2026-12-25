import { CREATURE as C, TILE, BACK, clamp, damp, DT } from '../config.js';
import { raycast, pushCircle } from './grid.js';

const TAU = Math.PI * 2;

export function makeCreature(sim, x, y, mass) {
  const cr = {
    x, y, vx: 0, vy: 0, mass, spent: 0, nodes: [], lights: [], tendrils: [], trail: [{ x, y }],
    grab: null, thread: null, eating: null, dim: 0, energy: 1, surge: 0, surgeX: 0, surgeY: 0, hum: 99,
    grip: 0, inWater: false, inDuct: false, hurt: 0, alive: true, seen: 0, speed: 0, wound: 0, near: null,
  };
  for (let i = 0; i < mass; i++) addLight(sim, cr, null);
  fitNodes(sim, cr);
  return cr;
}

export function addLight(sim, cr, who) {
  cr.lights.push({ node: cr.lights.length % 6, seed: sim.rng(), hue: sim.rng(), who });
}

export const canUseNarrow = (cr) => cr.mass <= C.narrowMass;

// What the body cannot pass: walls, closed doors, and pipes when it is too big.
export function creatureSolid(sim) {
  return (c, r) => {
    const t = sim.grid.at(c, r);
    if (t === TILE.SOLID) return true;
    if (t === TILE.NARROW) return !canUseNarrow(sim.creature);
    return sim.doorAt(c, r);
  };
}

function fitNodes(sim, cr) {
  const want = 5 + Math.round(cr.mass * 2);
  while (cr.nodes.length < want) {
    const a = sim.rng() * TAU;
    cr.nodes.push({ x: cr.x + Math.cos(a) * 0.2, y: cr.y + Math.sin(a) * 0.2, vx: 0, vy: 0, r: 0.3, s: 0, a, wob: sim.rng() * TAU });
  }
  cr.nodes.length = want;
  cr.nodes.forEach((n, i) => { n.r = i < 3 ? 0.42 : 0.24 + 0.16 * ((i * 7) % 5) / 4; n.s = (i / want) * (0.8 + cr.mass * 0.42); });
}

export function setMass(sim, cr, mass) {
  cr.mass = clamp(mass, 0, C.maxMass);
  while (cr.lights.length > cr.mass) cr.lights.pop();
  while (cr.lights.length < cr.mass) addLight(sim, cr, null);
  fitNodes(sim, cr);
}

export function stepCreature(sim, input) {
  const cr = sim.creature;
  cr.hurt = Math.max(0, cr.hurt - DT * 2.5);
  cr.hum += DT;
  cr.energy = clamp(cr.energy + (cr.dim > 0.5 ? -C.dimDrain : C.energyRegen) * DT, 0, 1);
  const cell = sim.grid.backAt(Math.floor(cr.x), Math.floor(cr.y));
  cr.inDuct = cell === BACK.DUCT;
  cr.inWater = !!sim.waterAt(cr.x, cr.y);
  feelSurfaces(sim, cr);
  steer(sim, cr, input);
  pullNodes(sim, cr);
  stepTendrils(sim, cr, input);
  cr.speed = Math.hypot(cr.vx, cr.vy);
}

// How well can it hold on here? 1 next to a wall or in a duct, falling to 0 in open air.
function feelSurfaces(sim, cr) {
  const range = C.gripRange + C.gripRangePerMass * cr.mass, solid = sim.solidAt;
  let best = Infinity, near = null;
  const c0 = Math.floor(cr.x), r0 = Math.floor(cr.y), k = Math.ceil(range);
  if (cr.inDuct || sim.grid.backAt(c0, r0) === BACK.GRATING || sim.grid.at(c0, r0) === TILE.PLATFORM) { best = 0; near = { x: cr.x, y: cr.y }; }
  for (let r = r0 - k; r <= r0 + k && best > 0.6; r++) {
    for (let c = c0 - k; c <= c0 + k; c++) {
      if (!solid(c, r) && sim.grid.at(c, r) !== TILE.PLATFORM) continue;
      const px = clamp(cr.x, c, c + 1), py = clamp(cr.y, r, r + 1), d = Math.hypot(px - cr.x, py - cr.y);
      if (d < best && d < range) { best = d; near = { x: px, y: py }; }
    }
  }
  const target = best === Infinity ? 0 : clamp(1.25 - best / range, 0.35, 1);
  cr.grip += (target - cr.grip) * damp(target > cr.grip ? 30 : 9, DT);
  if (best === Infinity && cr.grip < 0.05) cr.grip = 0;
  cr.near = near;
}

function steer(sim, cr, input) {
  let mx = input.mx || 0, my = input.my || 0;
  const m = Math.hypot(mx, my);
  if (m > 1) { mx /= m; my /= m; }
  if (sim.control.mode !== 'body' || !cr.alive || cr.eating) { mx *= 0.25; my *= 0.25; if (sim.control.mode !== 'body') mx = my = 0; }
  if (cr.surge > 0) {
    cr.surge = Math.max(0, cr.surge - DT / C.surgeTime);
    cr.vx = cr.surgeX * C.surgeSpeed; cr.vy = cr.surgeY * C.surgeSpeed;
    if (cr.surge === 0) { cr.vx *= 0.4; cr.vy *= 0.4; }
  } else if (cr.inWater) {
    const slow = 1 - 0.45 * cr.dim;
    const k = damp(m > 0.05 ? 9 : 4, DT);
    cr.vx += (mx * C.swimSpeed * slow - cr.vx) * k;
    cr.vy += (my * C.swimSpeed * slow - cr.vy) * k;
  } else {
    const heavy = 1 - 0.018 * cr.mass, slow = 1 - 0.5 * cr.dim, g = cr.grip;
    const top = C.speed * heavy * slow * (0.45 + 0.55 * g);
    const k = damp((m > 0.05 ? C.accel : C.stop) * g, DT);
    cr.vx += (mx * top - cr.vx) * k;
    cr.vy += (my * top - cr.vy) * k;
    if (g < 0.35) {
      const loose = 1 - g / 0.35;
      cr.vy = Math.min(C.fallMax, cr.vy + C.gravity * loose * DT);
      cr.vx += mx * C.airControl * loose * DT;
    }
  }
  // Move in small steps so that a surge cannot skip a wall.
  const solid = sim.creatureSolid, dist = Math.hypot(cr.vx, cr.vy) * DT, n = Math.max(1, Math.ceil(dist / 0.3));
  for (let i = 0; i < n; i++) {
    cr.x += (cr.vx * DT) / n; cr.y += (cr.vy * DT) / n;
    const hit = pushCircle(solid, cr, C.radius);
    if (!hit) continue;
    const l = Math.hypot(hit.x, hit.y) || 1, nx = hit.x / l, ny = hit.y / l, into = cr.vx * nx + cr.vy * ny;
    if (into < 0) {
      if (cr.surge > 0 && into < -12) { sim.emit('slam', cr.x, cr.y, { power: 0.5 }); cr.surge = 0; }
      cr.vx -= into * nx; cr.vy -= into * ny;
    }
  }
  const last = cr.trail[0];
  if (Math.hypot(cr.x - last.x, cr.y - last.y) > 0.22) { cr.trail.unshift({ x: cr.x, y: cr.y }); if (cr.trail.length > 60) cr.trail.length = 60; }
}

// Lobes crowd the heart when it rests and string out along its trail when it runs.
function pullNodes(sim, cr) {
  const solid = sim.creatureSolid, nodes = cr.nodes, run = clamp(cr.speed / C.speed, 0, 1), t = sim.t;
  const spread = 0.24 * Math.sqrt(nodes.length) * (cr.eating ? 1.15 : 1);
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    const back = trailPoint(cr, n.s * (0.25 + 0.75 * run));
    const a = n.a + Math.sin(t * 0.7 + n.wob) * 0.5, ring = spread * (0.35 + 0.65 * (i / nodes.length));
    let tx = back.x + Math.cos(a) * ring * (1 - 0.55 * run), ty = back.y + Math.sin(a) * ring * (1 - 0.55 * run);
    // Around a corner: follow the trail instead of cutting through the wall.
    if (Math.hypot(n.x - cr.x, n.y - cr.y) > 1 && raycast(solid, n.x, n.y, tx, ty)) {
      const p = nextOnTrail(cr, n); tx = p.x; ty = p.y;
    }
    const stiff = i < 3 ? 170 : 95 - 40 * (i / nodes.length), dampK = i < 3 ? 17 : 11;
    n.vx += ((tx - n.x) * stiff - n.vx * dampK) * DT;
    n.vy += ((ty - n.y) * stiff - n.vy * dampK) * DT;
    if (cr.grip < 0.2 && !cr.inWater) n.vy += 6 * DT;
  }
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i], b = nodes[j], dx = b.x - a.x, dy = b.y - a.y, min = (a.r + b.r) * 0.62, d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 < 1e-9) continue;
      const d = Math.sqrt(d2), push = ((min - d) / d) * 9;
      a.vx -= dx * push * DT * 10; a.vy -= dy * push * DT * 10; b.vx += dx * push * DT * 10; b.vy += dy * push * DT * 10;
    }
  }
  for (const n of nodes) {
    const sp = Math.hypot(n.vx, n.vy);
    if (sp > 40) { n.vx *= 40 / sp; n.vy *= 40 / sp; }
    n.x += n.vx * DT; n.y += n.vy * DT;
    const hit = pushCircle(solid, n, Math.min(n.r * 0.75, 0.4));
    if (hit) { n.vx *= 0.7; n.vy *= 0.7; }
    if (Math.hypot(n.x - cr.x, n.y - cr.y) > 7) { n.x = cr.x; n.y = cr.y; n.vx = n.vy = 0; }
  }
}

function trailPoint(cr, dist) {
  let px = cr.x, py = cr.y;
  for (const p of cr.trail) {
    const d = Math.hypot(p.x - px, p.y - py);
    if (d >= dist) { const k = d ? dist / d : 0; return { x: px + (p.x - px) * k, y: py + (p.y - py) * k }; }
    dist -= d; px = p.x; py = p.y;
  }
  return { x: px, y: py };
}

function nextOnTrail(cr, n) {
  let best = 0, bd = Infinity;
  for (let i = 0; i < cr.trail.length; i++) {
    const d = Math.hypot(cr.trail[i].x - n.x, cr.trail[i].y - n.y);
    if (d < bd) { bd = d; best = i; }
  }
  return cr.trail[Math.max(0, best - 3)];
}

// Tendrils find a surface ahead of the motion, grip it, and let go when stretched.
function stepTendrils(sim, cr, input) {
  const want = cr.alive ? Math.min(6 + cr.mass, 16) : 0, solid = sim.solidAt, list = cr.tendrils;
  while (list.length < want) list.push({ node: list.length % cr.nodes.length, x: cr.x, y: cr.y, ax: cr.x, ay: cr.y, state: 'slack', t: sim.rng() * 0.3, len: 0 });
  list.length = want;
  const reach = 2.6 + 0.22 * cr.mass, sp = cr.speed, dirA = Math.atan2(cr.vy, cr.vx);
  for (const td of list) {
    td.node %= cr.nodes.length;
    const root = cr.nodes[td.node];
    td.t -= DT;
    td.len = Math.hypot(td.x - root.x, td.y - root.y);
    if (td.state === 'grip') {
      td.x = td.ax; td.y = td.ay;
      const behind = (td.ax - root.x) * cr.vx + (td.ay - root.y) * cr.vy < 0 && sp > 2;
      if (td.len > reach * 1.25 || (behind && td.len > reach * 0.7) || td.t < -3 - td.node * 0.3 || cr.inWater) { td.state = 'slack'; td.t = 0.05 + sim.rng() * 0.15; }
    } else if (td.state === 'reach') {
      const k = damp(26, DT);
      td.x += (td.ax - td.x) * k; td.y += (td.ay - td.y) * k;
      if (Math.hypot(td.ax - td.x, td.ay - td.y) < 0.12) { td.state = 'grip'; td.t = 0.5; sim.emit('grip', td.ax, td.ay, { quiet: sp < 2 }); }
    } else {
      const wx = root.x + Math.cos(td.node * 2.4 + sim.t * 1.3) * 0.7 - cr.vx * 0.06, wy = root.y + 0.5 + Math.sin(td.node * 1.7 + sim.t) * 0.4 - cr.vy * 0.06, k = damp(9, DT);
      td.x += (wx - td.x) * k; td.y += (wy - td.y) * k;
      if (td.t > 0 || cr.inWater) continue;
      td.t = 0.08 + sim.rng() * 0.12;
      const a = sp > 1.5 && sim.rng() < 0.75 ? dirA + (sim.rng() - 0.5) * 2.4 : sim.rng() * TAU;
      const hit = raycast(solid, root.x, root.y, root.x + Math.cos(a) * reach, root.y + Math.sin(a) * reach);
      if (hit && hit.t > 0) { td.ax = hit.x; td.ay = hit.y; td.state = 'reach'; }
      else if (sim.grid.backAt(Math.floor(root.x), Math.floor(root.y)) >= BACK.GRATING) {
        const x = root.x + Math.cos(a) * reach * 0.6, y = root.y + Math.sin(a) * reach * 0.6;
        if (sim.grid.backAt(Math.floor(x), Math.floor(y)) >= BACK.GRATING) { td.ax = x; td.ay = y; td.state = 'reach'; }
      }
    }
  }
}

export function hurtCreature(sim, amount, kind, dx = 0, dy = 0) {
  const cr = sim.creature;
  if (!cr.alive || sim.invulnerable > 0 || sim.assist.noDamage) return;
  cr.hurt = 1; cr.wound += amount * (sim.assist.soft ? 0.5 : 1);
  cr.vx += dx * 3; cr.vy += dy * 3;
  sim.emit('hurt', cr.x, cr.y, { amount, kind });
  while (cr.wound >= C.lightHp && cr.alive) {
    cr.wound -= C.lightHp;
    loseLight(sim, cr);
  }
}

function loseLight(sim, cr) {
  const l = cr.lights[cr.lights.length - 1];
  if (cr.mass <= 1) return killCreature(sim);
  setMass(sim, cr, cr.mass - 1);
  const a = sim.rng() * TAU;
  sim.pickups.push({ id: 'w' + sim.tick + '-' + sim.pickups.length, kind: 'wisp', x: cr.x, y: cr.y, vx: Math.cos(a) * 5, vy: Math.sin(a) * 5 - 2, ttl: C.wispTime, value: 1, who: l?.who ?? null });
  sim.emit('light_lose', cr.x, cr.y, { mass: cr.mass });
}

export function killCreature(sim) {
  const cr = sim.creature;
  cr.alive = false; cr.grab = null; cr.thread = null; cr.eating = null;
  sim.releaseAll();
  sim.status = 'dead'; sim.deadFor = 0; sim.stats.deaths++;
  sim.emit('death', cr.x, cr.y);
}

export function gainLight(sim, n, who) {
  const cr = sim.creature;
  for (let i = 0; i < n && cr.mass < C.maxMass; i++) {
    cr.mass++; addLight(sim, cr, who); 
    sim.emit('light_gain', cr.x, cr.y, { mass: cr.mass, who });
  }
  cr.wound = 0;
  fitNodes(sim, cr);
}
