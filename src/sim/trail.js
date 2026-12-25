import { CREATURE as C, TILE } from '../config.js';
import { raycast } from './grid.js';
import { canUseNarrow } from './creature.js';

// The way home: the cheapest path from the body to the goal mark, for the hum and the map.
const OPEN_AIR = 3, WALL = 255, BUCKETS = 256, TOO_SMALL = 150;
const DOOR_COST = { grate: 2, plank: 60, glass: 60, heavy: 60, slide: 10, clear: 12, bulk: 60 };

export function goalCells(sim) {
  const g = sim.grid, cells = [], add = (o) => {
    for (let r = Math.floor(o.y - (o.h || 1) / 2 + 0.01); r < o.y + (o.h || 1) / 2; r++) for (let c = Math.floor(o.x - (o.w || 1) / 2 + 0.01); c < o.x + (o.w || 1) / 2; c++) if (c >= 0 && r >= 0 && c < g.w && r < g.h) cells.push(r * g.w + c);
  };
  const goal = sim.goal && sim.byId(sim.goal);
  if (goal) add(goal.pose ? { x: goal.x, y: goal.y - 0.9 } : { x: goal.x, y: goal.y, w: Math.max(1, goal.w || 1), h: Math.max(1, goal.h || 1) });
  else for (const z of sim.zones) if (z.type === 'exit') add(z);
  return cells;
}

// Points about 0.75 apart, from the body to the goal. If there is no way through, as near as one can get.
export function findTrail(sim) {
  const g = sim.grid, goals = new Set(goalCells(sim));
  if (!goals.size) return [];
  const cost = stepCosts(sim), n = g.w * g.h, dist = new Int32Array(n).fill(0x7fffffff), from = new Int32Array(n).fill(-1);
  const start = Math.floor(sim.creature.y) * g.w + Math.floor(sim.creature.x), [first] = goals, gx = first % g.w, gy = Math.floor(first / g.w);
  const buckets = Array.from({ length: BUCKETS }, () => []);
  let end = -1, near = start, nearD = Infinity, left = 1;
  dist[start] = 0; buckets[0].push(start);
  for (let d = 0; left > 0 && end < 0; d++) {
    const bucket = buckets[d % BUCKETS];
    while (bucket.length) {
      const k = bucket.pop(); left--;
      if (dist[k] !== d) continue;
      if (goals.has(k)) { end = k; break; }
      const c = k % g.w, r = (k - c) / g.w, far = Math.abs(c - gx) + Math.abs(r - gy);
      if (far < nearD) { nearD = far; near = k; }
      const go = (q) => { if (cost[q] === WALL || dist[q] <= d + cost[q]) return; dist[q] = d + cost[q]; from[q] = k; buckets[dist[q] % BUCKETS].push(q); left++; };
      if (c > 0) go(k - 1);
      if (c < g.w - 1) go(k + 1);
      if (r > 0) go(k - g.w);
      if (r < g.h - 1) go(k + g.w);
    }
  }
  const cells = [];
  for (let k = end < 0 ? near : end; k >= 0; k = from[k]) cells.push({ x: (k % g.w) + 0.5, y: Math.floor(k / g.w) + 0.5 });
  cells.reverse();
  cells[0] = { x: sim.creature.x, y: sim.creature.y };
  return resample(straighten(sim, cells));
}

function stepCosts(sim) {
  const g = sim.grid, cost = new Uint8Array(g.w * g.h), air = openAir(sim), small = canUseNarrow(sim.creature);
  for (let k = 0; k < cost.length; k++) {
    const t = g.tiles[k];
    cost[k] = t === TILE.SOLID ? WALL : t === TILE.NARROW && !small ? TOO_SMALL : 1 + (air[k] ? OPEN_AIR : 0);
  }
  for (const d of sim.doors) if (!d.broken && d.open <= 0.6) sim.eachCell(d, (k) => { if (cost[k] !== WALL) cost[k] = 1 + doorCost(sim, d); });
  return cost;
}

function doorCost(sim, d) {
  if ((d.kind === 'plank' || d.kind === 'glass') && sim.has('surge')) return 4;
  if (d.kind === 'heavy' && sim.creature.mass >= C.heavyMass) return 6;
  return d.locked ? 80 : DOOR_COST[d.kind] ?? 12;
}

// Cells with nothing to hold within three tiles. The tiles never change, so it is worked out once.
const airCache = new WeakMap();
function openAir(sim) {
  const g = sim.grid;
  if (airCache.has(g)) return airCache.get(g);
  const air = new Uint8Array(g.w * g.h).fill(1);
  for (let r = 0; r < g.h; r++) for (let c = 0; c < g.w; c++) {
    if (!sim.holdable(c, r) && g.backAt(c, r) < 2) continue;
    for (let y = Math.max(0, r - 3); y <= Math.min(g.h - 1, r + 3); y++) air.fill(0, y * g.w + Math.max(0, c - 3), y * g.w + Math.min(g.w, c + 4));
  }
  airCache.set(g, air);
  return air;
}

// Cuts the corners of the cell path wherever the whole body would fit.
function straighten(sim, cells) {
  const g = sim.grid, small = canUseNarrow(sim.creature), solid = (c, r) => g.solid(c, r) || (!small && g.at(c, r) === TILE.NARROW);
  const clear = (a, b) => { const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, ox = (-dy / d) * 0.36, oy = (dx / d) * 0.36; return !raycast(solid, a.x + ox, a.y + oy, b.x + ox, b.y + oy) && !raycast(solid, a.x - ox, a.y - oy, b.x - ox, b.y - oy); };
  const out = [cells[0]];
  for (let i = 0; i < cells.length - 1;) {
    let j = i + 1;
    while (j + 1 < cells.length && j - i < 16 && clear(cells[i], cells[j + 1])) j++;
    out.push(cells[j]); i = j;
  }
  return out;
}

function resample(points, gap = 0.75) {
  const out = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.round(d / gap));
    for (let k = 1; k <= n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n });
  }
  return out;
}
