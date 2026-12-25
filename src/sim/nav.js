import { TILE, BACK } from '../config.js';

// Walking plans for people. A node is a cell someone can have their feet in: floor below, a ladder, or water to swim in.
// The still part of the level is worked out once per sim; doors, water and steam are looked at when a plan is made.

const DROP = 4;                 // rows someone will jump down by choice
const DROP_IN_FEAR = 3;         // ... and when they run for their life: they want to be able to run on
const PLANS_PER_TICK = 4;       // the rest wait for a later tick
const cache = new WeakMap();

function navOf(sim) {
  let nav = cache.get(sim);
  if (!nav) cache.set(sim, nav = build(sim));
  if (nav.hazards !== sim.hazards) markHazards(sim, nav);
  markWater(sim, nav);
  return nav;
}

function build(sim) {
  const g = sim.grid, n = g.w * g.h;
  const nav = {
    w: g.w, h: g.h, wall: new Uint8Array(n), firm: new Uint8Array(n), ladder: new Uint8Array(n), wet: new Uint8Array(n), steam: new Uint8Array(n),
    cost: new Float32Array(n), from: new Int32Array(n), mark: new Uint32Array(n), done: new Uint32Array(n), run: 0,
    heapK: [], heapF: [], hazards: null, waterKey: '', vents: [], tick: -1, used: 0,
  };
  for (let r = 0; r < g.h; r++) {
    for (let c = 0; c < g.w; c++) {
      const k = r * g.w + c, t = g.at(c, r);
      nav.wall[k] = t === TILE.SOLID || t === TILE.NARROW ? 1 : 0;
      nav.firm[k] = g.stands(c, r) ? 1 : 0;
      nav.ladder[k] = g.ladder(c, r) ? 1 : 0;
      const room = r + 1 < g.h && g.backAt(c, r + 1) !== BACK.DUCT && !g.solid(c, r + 1);
      if (g.backAt(c, r) === BACK.DUCT && !g.solid(c, r) && room) nav.vents.push({ x: c + 0.5, y: r + 0.5 });
    }
  }
  return nav;
}

function markHazards(sim, nav) {
  nav.hazards = sim.hazards; nav.steam.fill(0);
  sim.hazards.forEach((z, i) => {
    const [dx, dy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[z.dir] || [0, -1];
    const x0 = Math.min(z.x, z.x + dx * z.len) - (dx ? 0 : 0.7), x1 = Math.max(z.x, z.x + dx * z.len) + (dx ? 0 : 0.7);
    const y0 = Math.min(z.y, z.y + dy * z.len) - (dy ? 0 : 0.5), y1 = Math.max(z.y, z.y + dy * z.len) + (dy ? 0 : 0.5);
    for (let r = Math.max(0, Math.floor(y0)); r < Math.min(nav.h, y1); r++) for (let c = Math.max(0, Math.floor(x0)); c < Math.min(nav.w, x1); c++) nav.steam[r * nav.w + c] = i + 1;
  });
}

function markWater(sim, nav) {
  let key = '';
  for (const w of sim.waters) key += Math.round(w.level * 2) + ',';
  if (key === nav.waterKey) return;
  nav.waterKey = key; nav.wet.fill(0);
  for (const w of sim.waters) for (let r = Math.max(0, Math.floor(w.y0)); r < Math.min(nav.h, w.y1); r++) for (let c = Math.max(0, Math.floor(w.x0)); c < Math.min(nav.w, w.x1); c++) if (r + 0.5 > w.level) nav.wet[r * nav.w + c] = 1;
}

const rowsOf = (h) => (h.h > 2 ? 3 : 2);

// Is this cell closed to this person right now (walls, and doors they cannot open)?
function shut(sim, nav, h, c, r) {
  if (c < 0 || r < 0 || c >= nav.w || r >= nav.h) return true;
  const k = r * nav.w + c;
  return nav.wall[k] === 1 || (sim.doorCells[k] === 1 && sim.personBlocked(h, c, r));
}

function fits(sim, nav, h, c, r) {
  for (let i = 0; i < rowsOf(h); i++) if (shut(sim, nav, h, c, r - i)) return false;
  return true;
}

// Something to be on, ignoring whether the body fits.
function holds(nav, h, c, r) {
  const k = r * nav.w + c;
  if (r + 1 < nav.h && nav.firm[k + nav.w]) return true;
  if (r + 1 < nav.h && nav.ladder[k + nav.w]) return true; // the top rung, or a floor with a ladder through it
  return h.kind !== 'suit' && (nav.ladder[k] === 1 || nav.wet[k] === 1);
}

export function canStand(sim, c, r, h = PLAIN) {
  const nav = navOf(sim);
  return fits(sim, nav, h, c, r) && holds(nav, h, c, r);
}
const PLAIN = { h: 1.75, kind: 'hand', clear: [] };

// The person's own cell. With the feet over an edge, the side that carries them counts.
function startCell(sim, nav, h) {
  const c = Math.floor(h.x), r = Math.floor(h.y - 0.05);
  if (holds(nav, h, c, r) || !h.onGround) return r * nav.w + c;
  const s = h.x - c > 0.5 ? 1 : -1;
  for (const d of [s, -s]) if (c + d >= 0 && c + d < nav.w && holds(nav, h, c + d, r) && !shut(sim, nav, h, c + d, r)) return r * nav.w + c + d;
  // Standing on a pile of crates: the plan starts on the first thing below that would carry them.
  for (let d = 1; r + d < nav.h && !nav.wall[(r + d) * nav.w + c]; d++) if (holds(nav, h, c, r + d)) return (r + d) * nav.w + c;
  return r * nav.w + c;
}

// The floor that belongs to a point: straight down, or beside it when the point is in a wall.
function settle(sim, nav, h, x, y) {
  const c0 = Math.floor(x), r0 = Math.min(nav.h - 1, Math.max(0, Math.floor(y - 0.05)));
  for (const c of [c0, c0 - 1, c0 + 1, c0 - 2, c0 + 2]) {
    if (c < 0 || c >= nav.w || nav.wall[r0 * nav.w + c]) continue;
    for (let d = 0; d < 14; d++) {
      if (r0 + d >= nav.h || (d && nav.wall[(r0 + d) * nav.w + c])) break;
      if (holds(nav, h, c, r0 + d) && !nav.wall[Math.max(0, r0 + d - 1) * nav.w + c]) return (r0 + d) * nav.w + c;
    }
  }
  return -1;
}

function push(nav, k, f) {
  const K = nav.heapK, F = nav.heapF; let i = K.length;
  K.push(k); F.push(f);
  while (i) { const p = (i - 1) >> 1; if (F[p] <= f) break; K[i] = K[p]; F[i] = F[p]; i = p; }
  K[i] = k; F[i] = f;
}
function pop(nav) {
  const K = nav.heapK, F = nav.heapF, top = K[0], k = K.pop(), f = F.pop(), n = K.length;
  if (!n) return top;
  let i = 0;
  for (;;) { let a = 2 * i + 1; if (a >= n) break; if (a + 1 < n && F[a + 1] < F[a]) a++; if (F[a] >= f) break; K[i] = K[a]; F[i] = F[a]; i = a; }
  K[i] = k; F[i] = f;
  return top;
}

// Uniform search. With a goal it is A*; without one it floods outward. Returns the last run's bookkeeping in `nav`.
function search(sim, nav, h, start, goal, limit, avoid, seen) {
  const w = nav.w, gc = goal % w, gr = (goal / w) | 0, run = ++nav.run, guess = goal < 0 ? () => 0 : (c, r) => Math.abs(c - gc) + Math.abs(r - gr);
  nav.heapK.length = nav.heapF.length = 0;
  nav.cost[start] = 0; nav.from[start] = -1; nav.mark[start] = run; push(nav, start, 0);
  let best = start, bestD = Infinity, n = 0, k = 0, c = 0, r = 0;
  const go = (nc, nr, step) => {
    const q = nr * w + nc;
    if (nav.done[q] === run) return;
    let cost = nav.cost[k] + step;
    if (nav.wet[q] && h.kind !== 'suit') cost += 5;
    if (nav.steam[q]) { const z = sim.hazards[nav.steam[q] - 1]; if (z && z.enabled) { if (z.offTime <= 0) { if (!nav.steam[k]) return; } else cost += 5; } }
    if (avoid) { const d = Math.hypot(nc + 0.5 - avoid.x, nr - avoid.y); if (d < 4) cost += (4 - d) * 8; }
    if (nav.mark[q] === run && nav.cost[q] <= cost) return;
    nav.mark[q] = run; nav.cost[q] = cost; nav.from[q] = k; push(nav, q, cost + guess(nc, nr));
  };
  while (nav.heapK.length && n < limit) {
    k = pop(nav);
    if (nav.done[k] === run) continue;
    nav.done[k] = run; n++; c = k % w; r = (k / w) | 0;
    if (seen) seen.push(k);
    if (k === goal) { best = k; bestD = 0; break; }
    const d = guess(c, r);
    if (d < bestD) { bestD = d; best = k; }
    expand(sim, nav, h, c, r, go);
  }
  return { best, reached: bestD === 0 };
}

function expand(sim, nav, h, c, r, go) {
  const w = nav.w, tall = rowsOf(h), k = r * w + c, climber = h.kind !== 'suit', drop = h.state === 'flee' ? DROP_IN_FEAR : DROP;
  // Feet on something, not half way up a ladder: only then can they jump up or down.
  const below = r + 1 < nav.h ? k + w : k, footing = nav.firm[below] === 1 || (nav.ladder[below] === 1 && !nav.ladder[k]) || (nav.wet[k] === 1 && climber);
  for (const s of [-1, 1]) {
    const n = c + s;
    if (n < 0 || n >= w) continue;
    if (!fits(sim, nav, h, n, r)) { // a step up: needs head room here and there
      if (footing && shut(sim, nav, h, n, r) && fits(sim, nav, h, n, r - 1) && holds(nav, h, n, r - 1) && !shut(sim, nav, h, c, r - tall)) go(n, r - 1, 1.6);
      continue;
    }
    if (footing && nav.firm[k + s] && fits(sim, nav, h, n, r - 1) && !shut(sim, nav, h, c, r - tall)) go(n, r - 1, 2.2); // onto a low catwalk
    if (holds(nav, h, n, r)) { go(n, r, 1); continue; }
    for (let d = 1; footing && d <= DROP + 4; d++) {
      if (shut(sim, nav, h, n, r + d)) break;
      if (holds(nav, h, n, r + d)) { if (d <= drop || nav.wet[(r + d) * w + n]) go(n, r + d, 1 + d * 2); break; }
    }
  }
  if (climber) {
    const headFree = !shut(sim, nav, h, c, r - tall);
    if (headFree && r > 0 && nav.ladder[k]) go(c, r - 1, 1.3);
    if (r + 1 < nav.h && nav.ladder[k + w] && !shut(sim, nav, h, c, r + 1)) go(c, r + 1, 1.3);
    if (nav.wet[k]) {
      if (headFree && r > 0 && nav.wet[k - w]) go(c, r - 1, 1);
      if (r + 1 < nav.h && nav.wet[k + w] && !shut(sim, nav, h, c, r + 1)) go(c, r + 1, 1);
    }
  }
}

function trace(nav, start, k) {
  const path = [];
  for (; k !== -1 && k !== start; k = nav.from[k]) path.push({ c: k % nav.w, r: (k / nav.w) | 0 });
  return path.reverse();
}

// A plan from where they are to the floor nearest (x, y). `path.reached` says whether it gets all the way.
export function findPath(sim, h, x, y, limit = 2500, avoid = null) {
  const nav = navOf(sim), start = startCell(sim, nav, h), goal = settle(sim, nav, h, x, y);
  if (goal < 0) return null;
  const { best, reached } = search(sim, nav, h, start, goal, limit, avoid, null), path = trace(nav, start, best);
  path.reached = reached;
  // Stop at the exact spot asked for, not always in the middle of the cell.
  const last = path[path.length - 1];
  if (reached && last && Math.floor(x) === last.c) last.x = Math.min(last.c + 0.7, Math.max(last.c + 0.3, x));
  return path;
}

// Same, but shares a small budget between everybody: `undefined` means "ask again next tick".
export function askPath(sim, h, x, y, avoid = null) { return spend(sim) ? findPath(sim, h, x, y, 2500, avoid) : undefined; }

export function spend(sim) {
  const nav = navOf(sim);
  if (nav.tick !== sim.tick) { nav.tick = sim.tick; nav.used = 0; }
  return nav.used++ < PLANS_PER_TICK;
}

// Everywhere they could get to, nearest first: { cells: [k], cost(k), to(k) -> path, at(x, y) -> k or -1 }.
export function flood(sim, h, limit = 500, avoid = null) {
  const nav = navOf(sim), start = startCell(sim, nav, h), cells = [];
  search(sim, nav, h, start, -1, limit, avoid, cells);
  const run = nav.run;
  return {
    cells, w: nav.w, cost: (k) => (k >= 0 && nav.done[k] === run ? nav.cost[k] : Infinity),
    to: (k) => { const p = trace(nav, start, k); p.reached = true; return p; }, at: (x, y) => settle(sim, nav, h, x, y),
  };
}

// The jet of steam or flame that crosses this cell, if any.
export function jetAt(sim, c, r) {
  const nav = navOf(sim), i = c < 0 || r < 0 || c >= nav.w || r >= nav.h ? 0 : nav.steam[r * nav.w + c], z = i ? sim.hazards[i - 1] : null;
  return z && z.enabled ? z : null;
}

// Mouths of ducts that open into a room from above: where a searching guard points the lamp.
export const ventsOf = (sim) => navOf(sim).vents;

// May they take a step this way without falling or walking into steam? Used when nobody made a plan (backing off).
export function safeStep(sim, h, dir) {
  const nav = navOf(sim), c = Math.floor(h.x + dir * 0.75), r = Math.floor(h.y - 0.05);
  if (c === Math.floor(h.x)) return true;
  if (jetAt(sim, c, r)) return false;
  return fits(sim, nav, h, c, r) && holds(nav, h, c, r) && !(nav.wet[r * nav.w + c] && !nav.wet[r * nav.w + Math.floor(h.x)]);
}

// Shortest way through open water, for the ROV. Returns the next point to steer for, or null.
export function swimStep(sim, x0, y0, x1, y1) {
  const nav = navOf(sim), w = nav.w, open = (k) => nav.wet[k] === 1 && !nav.wall[k] && !sim.doorCells[k];
  const cell = (x, y) => Math.min(nav.h - 1, Math.max(0, Math.floor(y))) * w + Math.min(w - 1, Math.max(0, Math.floor(x)));
  const start = cell(x0, y0), goal = cell(x1, y1), run = ++nav.run, queue = [start], gc = goal % w, gr = (goal / w) | 0;
  nav.from[start] = -1; nav.mark[start] = run;
  let best = start, bd = Infinity;
  for (let i = 0; i < queue.length && i < 1500; i++) {
    const k = queue[i], d = Math.abs((k % w) - gc) + Math.abs(((k / w) | 0) - gr);
    if (d < bd) { bd = d; best = k; }
    if (!d) break;
    for (const q of [k - 1, k + 1, k - w, k + w]) if (q >= 0 && q < nav.mark.length && nav.mark[q] !== run && open(q)) { nav.mark[q] = run; nav.from[q] = k; queue.push(q); }
  }
  if (best === start) return null;
  while (nav.from[best] !== start) best = nav.from[best];
  return { x: (best % w) + 0.5, y: ((best / w) | 0) + 0.5 };
}
