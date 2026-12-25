import { TILE } from '../config.js';

// Walking graph for people: cells where someone can stand, joined by steps, drops and ladders.
export function canStand(sim, c, r) {
  const g = sim.grid;
  if (g.solid(c, r) || g.at(c, r) === TILE.NARROW || g.solid(c, r - 1) || g.at(c, r - 1) === TILE.NARROW) return false;
  return g.stands(c, r + 1) || g.ladder(c, r);
}

export function findPath(sim, h, x, y, limit = 2500) {
  const g = sim.grid, key = (c, r) => r * g.w + c;
  const c0 = Math.floor(h.x), r0 = Math.floor(h.y - 0.05), c1 = Math.floor(x), r1 = settle(sim, c1, Math.floor(y - 0.05));
  if (r1 < 0) return null;
  const start = key(c0, r0), goal = key(c1, r1), from = new Map([[start, -1]]), queue = [start];
  let best = start, bestD = Infinity, n = 0;
  for (let i = 0; i < queue.length && n < limit; i++, n++) {
    const k = queue[i], c = k % g.w, r = (k / g.w) | 0;
    if (k === goal) { best = k; bestD = 0; break; }
    const d = Math.abs(c - c1) + Math.abs(r - r1);
    if (d < bestD) { bestD = d; best = k; }
    for (const [nc, nr] of steps(sim, h, c, r)) {
      const nk = key(nc, nr);
      if (from.has(nk)) continue;
      from.set(nk, k); queue.push(nk);
    }
  }
  const path = [];
  for (let k = best; k !== -1 && k !== start; k = from.get(k)) path.push({ c: k % g.w, r: (k / g.w) | 0 });
  path.reverse();
  path.reached = bestD === 0;
  return path;
}

function settle(sim, c, r) {
  for (let d = 0; d < 8; d++) if (canStand(sim, c, r + d)) return r + d;
  for (let d = 1; d < 3; d++) if (canStand(sim, c, r - d)) return r - d;
  return -1;
}

function steps(sim, h, c, r) {
  const g = sim.grid, out = [];
  for (const s of [-1, 1]) {
    const n = c + s;
    if (sim.personBlocked(h, n, r) || sim.personBlocked(h, n, r - 1)) {
      if (canStand(sim, n, r - 1) && !sim.personBlocked(h, n, r - 1) && !sim.personBlocked(h, n, r - 2) && !g.solid(c, r - 2)) out.push([n, r - 1]);
      continue;
    }
    if (canStand(sim, n, r)) out.push([n, r]);
    else for (let d = 1; d <= 4; d++) {
      if (g.solid(n, r + d)) break;
      if (canStand(sim, n, r + d)) { out.push([n, r + d]); break; }
    }
  }
  if (g.ladder(c, r) && !g.solid(c, r - 1) && (g.ladder(c, r - 1) || canStand(sim, c, r - 1))) out.push([c, r - 1]);
  if (g.ladder(c, r + 1)) out.push([c, r + 1]);
  return out;
}
