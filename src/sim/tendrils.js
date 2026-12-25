import { BACK, TILE, DT, damp } from '../config.js';
import { raycast } from './grid.js';

// Tendrils walk the body along: throw ahead, grip, tug, let go. They never hold the heart back.
const LAZY = 4;          // how many hold on while the body rests
const MIN_APART = 0.6;   // new grips keep this distance from old ones

export function stepTendrils(sim, cr) {
  fitTendrils(sim, cr);
  const ctx = {
    sim, cr, moving: cr.speed > 1.5, dx: cr.speed ? cr.vx / cr.speed : 0, dy: cr.speed ? cr.vy / cr.speed : 0,
    reach: 2.5 + 0.2 * cr.mass, gripping: cr.tendrils.reduce((n, td) => n + (td.state !== 'slack'), 0),
  };
  for (const td of cr.tendrils) {
    td.node %= cr.nodes.length;
    const root = cr.nodes[td.node];
    td.t -= DT;
    STEP[td.state](ctx, td, root);
    td.len = Math.hypot(td.x - root.x, td.y - root.y);
  }
}

function fitTendrils(sim, cr) {
  const want = cr.alive ? Math.min(6 + cr.mass, 16) : 0, list = cr.tendrils;
  while (list.length < want) list.push({ node: (list.length * 5) % cr.nodes.length, x: cr.x, y: cr.y, ax: cr.x, ay: cr.y, state: 'slack', t: sim.rng() * 0.3, len: 0 });
  list.length = want;
}

const STEP = {
  // Hold on until the body has passed, tugging the lobe forward: hard at first, then softly.
  grip({ sim, cr, moving, dx, dy, reach }, td, root) {
    td.x = td.ax; td.y = td.ay;
    const ox = td.ax - root.x, oy = td.ay - root.y, len = Math.hypot(ox, oy) || 1, ahead = (ox * dx + oy * dy) / len;
    const passed = moving && ahead < -0.15 && len > reach * 0.45, bored = td.t < -(moving ? 0.6 : 3 + (td.node % 4));
    if (len > reach * 1.25 || passed || bored || cr.inWater) return loosen(sim, cr, td, moving);
    const fresh = td.t > 0 ? 34 : 9, pull = moving ? fresh * (0.4 + Math.max(0, ahead)) : len > 1.4 ? 3 : 0;
    root.vx += (ox / len) * pull * DT; root.vy += (oy / len) * pull * DT;
  },
  reach({ sim, cr, moving }, td) {
    const k = damp(28, DT);
    td.x += (td.ax - td.x) * k; td.y += (td.ay - td.y) * k;
    if (Math.hypot(td.ax - td.x, td.ay - td.y) > 0.14) return;
    td.state = 'grip'; td.t = 0.12;
    if (sim.t - (cr.gripAt || 0) < 0.045) return;
    cr.gripAt = sim.t;
    sim.emit('grip', td.ax, td.ay, { quiet: !moving, power: Math.min(1, (cr.speed / 11) * (0.5 + cr.mass / 16)) });
  },
  // Drift behind the body like weed until it is time to throw again.
  slack(ctx, td, root) {
    const { sim, cr, moving, gripping } = ctx, k = damp(9, DT);
    const wx = root.x + Math.cos(td.node * 2.4 + sim.t * 1.3) * 0.7 - cr.vx * 0.06, wy = root.y + 0.4 + Math.sin(td.node * 1.7 + sim.t) * 0.4 - cr.vy * 0.06;
    td.x += (wx - td.x) * k; td.y += (wy - td.y) * k;
    if (td.t > 0 || cr.inWater || (!moving && gripping >= LAZY)) return;
    td.t = moving ? 0.05 : 0.4;
    const spot = findHold(ctx, root);
    if (!spot) return;
    td.ax = spot.x; td.ay = spot.y; td.state = 'reach'; ctx.gripping++;
  },
};

function loosen(sim, cr, td, moving) {
  td.state = 'slack';
  td.t = moving ? (0.03 + sim.rng() * 0.12) * (14 / (3 + cr.speed)) : 0.4 + sim.rng() * 1.2;
}

// Tries a few directions, mostly ahead, and keeps the hold that pulls best.
function findHold(ctx, root) {
  const { sim, cr, moving, dx, dy, reach } = ctx, heading = Math.atan2(dy, dx);
  let best = null, score = moving ? 0.25 : 0;
  for (let i = 0; i < (moving ? 4 : 2); i++) {
    const a = moving ? heading + (sim.rng() - 0.5) * 2.7 : sim.rng() * Math.PI * 2, spot = holdAlong(sim, root, Math.cos(a) * reach, Math.sin(a) * reach);
    if (!spot || crowded(cr, spot)) continue;
    const len = Math.hypot(spot.x - root.x, spot.y - root.y);
    const s = moving ? ((spot.x - root.x) * dx + (spot.y - root.y) * dy) / reach + sim.rng() * 0.2 : 1 - len / reach + 0.1;
    if (s > score) { score = s; best = spot; }
  }
  return best;
}

const crowded = (cr, spot) => cr.tendrils.some((td) => td.state !== 'slack' && Math.hypot(td.ax - spot.x, td.ay - spot.y) < MIN_APART);

// The first wall or catwalk in that direction, or the back surface where there is one to hold.
function holdAlong(sim, root, dx, dy) {
  const hit = raycast(sim.holdable, root.x, root.y, root.x + dx, root.y + dy);
  if (hit && hit.t > 0) return hit;
  const back = (x, y) => { const c = Math.floor(x), r = Math.floor(y); return sim.grid.backAt(c, r) >= BACK.GRATING && sim.grid.at(c, r) !== TILE.SOLID; };
  const x = root.x + dx * 0.65, y = root.y + dy * 0.65;
  return !hit && back(root.x, root.y) && back(x, y) ? { x, y } : null;
}
