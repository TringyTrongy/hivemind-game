// A bot that plays a level through sim.step() with the same input a player has. Used by play.mjs and validate.mjs.
import { DT, CREATURE as C, TILE, BACK, clamp } from '../src/config.js';
import { createSim } from '../src/sim/sim.js';
import { raycast } from '../src/sim/grid.js';
import { findPath } from '../src/sim/nav.js';
import { testCondition } from '../src/sim/rules.js';
import { makeRng } from '../src/sim/rng.js';

const BUTTONS = ['grab', 'thread', 'surge', 'dim', 'hum', 'use', 'fire', 'shed', 'cycle', 'all', 'release'];
const DIRS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
const q = (v) => Math.round(v * 100) / 100;
class Stuck extends Error {}

// ---- finding a way for the body ----

// Cargo hanging from a crane is something to hold on to, and something in the way.
const toCargo = (sim, x, y) => Math.min(Infinity, ...sim.movers.filter((m) => m.kind === 'load').map((m) => Math.hypot(Math.max(0, Math.abs(x - m.x) - m.w / 2), Math.max(0, Math.abs(y - m.y) - m.h / 2))));

// Which cells can it hold on in? Elsewhere it falls.
function holdMap(sim) {
  const g = sim.grid, range = C.gripRange + C.gripRangePerMass * sim.creature.mass - 0.35, k = Math.ceil(range), cache = new Map();
  return (c, r) => {
    const key = r * g.w + c, seen = cache.get(key);
    if (seen !== undefined) return seen;
    let ok = g.backAt(c, r) >= BACK.GRATING || g.at(c, r) === TILE.PLATFORM || !!sim.waterAt(c + 0.5, r + 0.5) || toCargo(sim, c + 0.5, r + 0.5) < range;
    for (let y = r - k; y <= r + k && !ok; y++) for (let x = c - k; x <= c + k && !ok; x++) {
      if (!sim.solidAt(x, y) && g.at(x, y) !== TILE.PLATFORM) continue;
      ok = Math.hypot(clamp(c + 0.5, x, x + 1) - c - 0.5, clamp(r + 0.5, y, y + 1) - r - 0.5) < range;
    }
    cache.set(key, ok);
    return ok;
  };
}

function hazardAt(z, x, y, pad) {
  const [dx, dy] = DIRS[z.dir] || DIRS.up, a = (x - z.x) * dx + (y - z.y) * dy, b = Math.abs((x - z.x) * dy) + Math.abs((y - z.y) * dx);
  return a > -0.6 && a < z.len + 0.3 && b < 0.7 + pad;
}

// Extra cost of a cell: burning light, steam and flame. A player would go round if there is a way.
function costMap(sim) {
  const arcs = sim.lamps.filter((l) => l.kind === 'arc' && l.level > 0.5 && l.taken < 0.5), hz = sim.hazards.filter((z) => z.enabled);
  return (c, r) => {
    const x = c + 0.5, y = r + 0.5;
    let v = 0;
    for (const l of arcs) { const d = Math.hypot(x - l.x, y - l.y); if (d < l.r && Math.abs(Math.atan2(Math.sin(Math.atan2(y - l.y, x - l.x) - l.base), Math.cos(Math.atan2(y - l.y, x - l.x) - l.base))) < l.cone + l.sweep && !sim.blocked(l.x, l.y, x, y)) v += 6; }
    for (const z of hz) if (hazardAt(z, x, y, 0)) v += z.offTime > 0 ? 2 : 12;
    return v;
  };
}

// Dijkstra from the body until `goal(c, r)` is true. Returns the cells of the path, or null and the set reached.
export function creaturePath(sim, goal, start = sim.creature) {
  const g = sim.grid, solid = (c, r) => sim.creatureSolid(c, r) || sim.moverAt(c, r) || toCargo(sim, c + 0.5, r + 0.5) < 0.45, hold = holdMap(sim), extra = costMap(sim), c0 = Math.floor(start.x), r0 = Math.floor(start.y);
  const dist = new Map([[r0 * g.w + c0, 0]]), from = new Map(), heap = [[0, r0 * g.w + c0]], done = new Set();
  while (heap.length) {
    const [d, k] = pop(heap);
    if (done.has(k)) continue;
    done.add(k);
    const c = k % g.w, r = (k / g.w) | 0;
    if (goal(c, r)) { const path = []; for (let p = k; p !== undefined; p = from.get(p)) path.push({ c: p % g.w, r: (p / g.w) | 0 }); return { path: path.reverse(), done }; }
    const held = hold(c, r);
    for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
      if ((!x && !y) || (!held && y < 0)) continue; // in open air there is no way but down
      const nc = c + x, nr = r + y;
      if (nc < 0 || nr < 0 || nc >= g.w || nr >= g.h || solid(nc, nr) || (x && y && (solid(nc, r) || solid(c, nr)))) continue;
      const nk = nr * g.w + nc, nd = d + (x && y ? 1.414 : 1) * (hold(nc, nr) ? 1 : 3) + extra(nc, nr);
      if (nd >= (dist.get(nk) ?? Infinity)) continue;
      dist.set(nk, nd); from.set(nk, k); push(heap, [nd, nk]);
    }
  }
  return { path: null, done };
}
function push(h, v) { h.push(v); for (let i = h.length - 1; i;) { const p = (i - 1) >> 1; if (h[p][0] <= h[i][0]) break; [h[p], h[i]] = [h[i], h[p]]; i = p; } }
function pop(h) {
  const top = h[0], last = h.pop();
  if (h.length) { h[0] = last; for (let i = 0; ;) { let m = i; const a = 2 * i + 1; if (a < h.length && h[a][0] < h[m][0]) m = a; if (a + 1 < h.length && h[a + 1][0] < h[m][0]) m = a + 1; if (m === i) break; [h[m], h[i]] = [h[i], h[m]]; i = m; } }
  return top;
}

// Can a body of its radius go straight there without losing its hold?
function clearLine(sim, hold, x, y) {
  const cr = sim.creature, dx = x - cr.x, dy = y - cr.y, d = Math.hypot(dx, dy);
  if (d < 0.6) return true;
  const px = (-dy / d) * 0.4, py = (dx / d) * 0.4;
  if (raycast(sim.creatureSolid, cr.x + px, cr.y + py, x + px, y + py) || raycast(sim.creatureSolid, cr.x - px, cr.y - py, x - px, y - py)) return false;
  for (let s = 1; s < d; s++) if (!hold(Math.floor(cr.x + (dx * s) / d), Math.floor(cr.y + (dy * s) / d))) return false;
  return true;
}

// ---- the bot ----

export class Bot {
  constructor(sim, { sloppy = 0, seed = 1 } = {}) { this.sim = sim; this.sloppy = sloppy; this.rng = makeRng(seed * 7919 + 13); this.hold = null; this.queue = []; this.wob = { x: 0, y: 0 }; this.lapse = 6; this.lapseFor = 0; this.lag = Math.round(10 * sloppy) * DT; }
  get cr() { return this.sim.creature; }

  // Resolves an id, a mark or a pair of map coordinates to a point.
  point(a, b) {
    if (typeof a === 'number') return { x: Number.isInteger(a) ? a + 0.5 : a, y: Number.isInteger(b) ? b + 0.5 : b };
    if (Array.isArray(a)) return this.point(a[0], a[1]);
    const o = this.sim.byId(a);
    if (!o) throw new Stuck('nothing has the id "' + a + '"');
    return { x: o.x, y: o.h && 'face' in o ? o.y - o.h / 2 : o.level !== undefined ? o.level : o.y, o };
  }
  base(more) { const cr = this.cr; return { mx: 0, my: 0, ax: this.look ? this.look.x : cr.x + 0.2, ay: this.look ? this.look.y : cr.y, grab: !!this.hold, dim: !!this.dimming, ...more }; }

  // One step of travel along a path. Waits in front of steam and lets hazards pass.
  steer(path) {
    const sim = this.sim, cr = this.cr, hold = holdMap(sim);
    let bi = 0, bd = Infinity;
    path.forEach((p, i) => { const d = Math.hypot(p.c + 0.5 - cr.x, p.r + 0.5 - cr.y); if (d < bd) { bd = d; bi = i; } });
    let i = Math.min(bi + 1, path.length - 1);
    for (let k = Math.min(path.length - 1, bi + 9); k > i; k--) if (clearLine(sim, hold, path[k].c + 0.5, path[k].r + 0.5)) { i = k; break; }
    for (const z of sim.hazards) {
      if (!z.enabled || z.offTime <= 0 || hazardAt(z, cr.x, cr.y, 0.2)) continue;
      const at = path.findIndex((p, k) => k >= bi && k <= bi + 3 && hazardAt(z, p.c + 0.5, p.r + 0.5, 0.1));
      if (at < 0) continue;
      const cycle = z.onTime + z.offTime, now = (sim.t + z.phase) % cycle, left = now < z.onTime ? 0 : cycle - now;
      if (left < Math.min(0.7, z.offTime * 0.6)) return { mx: -cr.vx * 0.1, my: -cr.vy * 0.1 };
    }
    const dx = path[i].c + 0.5 - cr.x, dy = path[i].r + 0.5 - cr.y, d = Math.hypot(dx, dy) || 1, m = i === path.length - 1 ? Math.min(1, d / 0.7 + 0.1) : 1;
    return { mx: (dx / d) * m, my: (dy / d) * m };
  }

  // Travels until `ready()` is true. `goal` picks the cells that would do.
  *travel(goal, ready, what, limit = 60) {
    const sim = this.sim;
    let path = null, plan = 0, t = 0, still = 0, lx = this.cr.x, ly = this.cr.y, none = 0;
    while (!ready()) {
      if (plan <= 0) {
        const found = creaturePath(sim, goal);
        path = found.path; plan = 0.5;
        if (!path) { none += 0.5; if (none > 3) throw new Stuck('no way to ' + what + '. ' + this.fence(found.done)); } else none = 0;
      }
      const move = path ? this.steer(path) : { mx: 0, my: 0 };
      if (Math.hypot(this.cr.x - lx, this.cr.y - ly) > 1.2) { still = 0; lx = this.cr.x; ly = this.cr.y; } else still += DT;
      if (still > 9) throw new Stuck('not getting any nearer to ' + what);
      if ((t += DT) > limit) throw new Stuck('took over ' + limit + ' s to reach ' + what);
      plan -= DT;
      yield this.base(move);
    }
  }
  fence(done) {
    const g = this.sim.grid, near = this.sim.doors.filter((d) => !d.broken && d.open < 0.6 && [...Array(Math.round(d.h) + 2).keys()].some((j) => [...Array(Math.round(d.w) + 2).keys()].some((i) => done.has((Math.floor(d.y - d.h / 2) - 1 + j) * g.w + Math.floor(d.x - d.w / 2) - 1 + i))));
    return `${done.size} cells in reach; closed doors around them: ${near.map((d) => `${d.id} (${d.kind}${d.kind === 'clear' ? ' ' + d.color : ''}${d.locked ? ', locked' : ''})`).join(', ') || 'none'}`;
  }

  // ---- intents: each is a generator that yields one input per step ----

  *goto(a, b, opt) {
    const human = typeof a === 'string' && this.sim.byId(a)?.face, o = typeof a === 'string' ? b : opt, near = o?.near ?? (human ? 2.5 : 0.75);
    const p = this.point(a, b), cell = { c: Math.floor(p.x), r: Math.floor(p.y) };
    if (near <= 1 && this.sim.grid.solid(cell.c, cell.r)) throw new Stuck(`(${cell.c}, ${cell.r}) is inside a wall`);
    if (o?.dim) this.dimming = true;
    try {
      yield* this.travel((c, r) => (near <= 1 ? c === cell.c && r === cell.r : Math.hypot(c + 0.5 - p.x, r + 0.5 - p.y) < near - 0.4), () => Math.hypot(this.cr.x - p.x, this.cr.y - p.y) < near, typeof a === 'string' ? a : `(${a}, ${b})`);
    } finally { this.dimming = false; }
  }
  sees(x, y, range) { const cr = this.cr; return Math.hypot(x - cr.x, y - cr.y) < range && !this.sim.blocked(cr.x, cr.y, x, y); }
  // Goes where the point is within range and in sight.
  *within(get, range, what) {
    const sim = this.sim;
    yield* this.travel((c, r) => { const p = get(); return Math.hypot(p.x - c - 0.5, p.y - r - 0.5) < range - 0.4 && !sim.blocked(c + 0.5, r + 0.5, p.x, p.y); }, () => { const p = get(); return this.sees(p.x, p.y, range); }, what);
  }
  reach() { return C.reach + C.reachPerMass * this.cr.mass - 0.3; }
  // Holds the stick until a condition is true or some seconds have passed; for the Dive, where the bot is a person sinking.
  *stick(mx, my, until, limit = 60) {
    for (let t = 0; typeof until === 'number' ? t < until : !this.test(until); t += DT) { if (t > limit) throw new Stuck(`held the stick ${limit} s waiting for ${until}`); yield this.base({ mx, my, ax: this.cr.x + mx * 5 }); }
  }
  *press(name, more = {}, sec = 0.12) { for (let t = 0; t < sec; t += DT) yield this.base({ ...more, [name]: true }); for (let t = 0; t < 0.07; t += DT) yield this.base({ ...more, [name]: name === 'grab' && !!this.hold }); }

  *grab(id, hungry = false) {
    const o = this.point(id).o, isMan = 'face' in o, isDoor = 'pull' in o, isLamp = 'cone' in o;
    const face = (x, y) => ({ x: clamp(x, o.x - o.w / 2 + 0.4, o.x + o.w / 2 - 0.4), y: clamp(y, o.y - o.h / 2 + 0.4, o.y + o.h / 2 - 0.4) });
    const near = (x, y, d) => { const p = face(x, y); return Math.hypot(p.x - x, p.y - y) < d && !raycast((c, r) => this.sim.grid.solid(c, r), x, y, p.x, p.y); };
    const at = () => (isMan ? { x: o.x, y: o.y - (o.alive ? o.h / 2 : 0.4) } : isDoor ? face(this.cr.x, this.cr.y) : { x: o.x, y: o.y });
    for (let tries = 0; tries < 14; tries++) {
      if (o.gone) throw new Stuck(id + ' is already gone');
      if (o.broken) return;
      const range = () => Math.max(3, this.reach() - tries * 0.8); // after a miss, closer
      if (isDoor) yield* this.travel((c, r) => near(c + 0.5, r + 0.5, 1.8), () => near(this.cr.x, this.cr.y, 2.1), id);
      else yield* this.within(at, range(), id);
      for (let t = 0; t < 0.45; t += DT) {
        const p = at();
        yield this.base({ grab: true, ax: p.x, ay: p.y });
        if (this.cr.grab) break;
      }
      const got = this.cr.grab;
      if (got && got.id === id) {
        if (isLamp || isDoor) { for (let t = 0; t < 2 && !o.broken; t += DT) { const p = at(); yield this.base({ grab: true, ax: p.x, ay: p.y }); } if (o.broken) { yield this.base({}); return; } }
        else { this.hold = id; return; }
      }
      // Somebody else stood in the way, and is in hand now: a hungry player does not put them down again.
      if (hungry && got?.kind === 'human' && got.id !== id) { this.hold = got.id; yield* this.eat(got.id); }
      for (let t = 0; t < 0.1; t += DT) yield this.base({ grab: false });
      if (o.gone || o.broken) return;
    }
    throw new Stuck('could not take hold of ' + id + (isDoor && o.kind === 'heavy' ? ' (mass ' + this.cr.mass + ', needs ' + C.heavyMass + ')' : ''));
  }
  *eat(id) {
    const o = this.point(id).o;
    for (let tries = 0; tries < 12 && !o.gone; tries++) {
      if (this.hold !== id) { this.hold = null; yield* this.grab(id, true); if (o.gone) break; }
      for (let t = 0; t < 4 && !o.gone && (this.cr.eating || this.cr.grab || t < 0.3); t += DT) {
        // Pulled against a corner: go to them instead.
        const far = t > 0.7 && !this.cr.eating, d = Math.hypot(o.x - this.cr.x, o.y - 0.9 - this.cr.y) || 1;
        yield this.base({ grab: true, ax: this.cr.x, ay: this.cr.y, mx: far ? (o.x - this.cr.x) / d : 0, my: far ? (o.y - 0.9 - this.cr.y) / d : 0 });
      }
      this.hold = null;
      if (!o.gone) for (let t = 0; t < 0.1; t += DT) yield this.base({ grab: false });
    }
    if (!o.gone) throw new Stuck('could not eat ' + id);
    yield this.base({});
  }
  // Waits for a good moment (a cue, see src/levels/walk/cues.js), but not for ever, then takes them.
  *ambush(id, cue, limit = 25) { for (let t = 0; t < limit && !this.test(cue) && !this.cr.seen; t += DT) yield this.base({}); yield* this.eat(id); }
  *drop() { this.hold = null; for (let t = 0; t < 0.15; t += DT) yield this.base({ grab: false }); }
  // Gets behind a suit, out of reach of the claw, and holds on to the air hose until it gives.
  *hose(id, sec = 40) {
    const h = this.point(id).o, at = () => ({ x: h.x, y: h.y - 1.4 }), back = (x) => (x - h.x) * h.face < -1.2;
    for (let t = 0; t < sec && !h.open && h.alive; t += 0.2) {
      const free = (x, y) => back(x) && Math.hypot(x - h.x, y - h.y + 1.4) > 3.2 && Math.hypot(x - h.x, y - h.y + 1.4) < this.reach() - 1.5 && !this.sim.blocked(x, y, h.x, h.y - 1.4);
      yield* this.travel((c, r) => free(c + 0.5, r + 0.5), () => free(this.cr.x, this.cr.y), 'the back of ' + id);
      for (let k = 0; k < 2 && !h.open && back(this.cr.x); k += DT) { const p = at(); t += DT; yield this.base({ grab: true, ax: p.x, ay: p.y, mx: Math.hypot(this.cr.x - h.x, this.cr.y - h.y + 1.4) < 3.4 ? -h.face : 0 }); }
      for (let k = 0; k < 0.1; k += DT) yield this.base({ grab: false });
    }
    if (!h.open && h.alive) throw new Stuck('the hose of ' + id + ' held');
  }
  // Swings what it holds back, then forward, and lets go when it flies at the target.
  *throwAt(id, a, b) {
    const next = () => this.sim.props.filter((p) => !p.broken && p.weight <= 3 && p.kind !== 'fuel').sort((m, n) => Math.hypot(m.x - this.cr.x, m.y - this.cr.y) - Math.hypot(n.x - this.cr.x, n.y - this.cr.y))[0], any = id === 'any';
    if (any) id = next()?.id;
    let o = this.point(id).o; const pane = typeof a === 'string' && 'pull' in this.point(a).o ? this.point(a).o : null, half = 'face' in o ? o.h / 2 : 0;
    // A door is hit on the face that looks at the body.
    const tgt = () => { if (!pane) return this.point(a, b); const s = Math.sign(this.cr.x - pane.x), v = Math.sign(this.cr.y - pane.y); return pane.vertical ? { x: pane.x + s * (pane.w / 2 + 0.15), y: clamp(this.cr.y, pane.y - pane.h / 2 + 0.6, pane.y + pane.h / 2 - 0.6) } : { x: pane.x, y: pane.y + v * (pane.h / 2 + 0.15) }; };
    // Things land on catwalks, so the way to the target must not cross one.
    const g = this.sim.grid, stop = (c, r) => this.sim.solidAt(c, r) || g.stands(c, r), clear = (x, y) => { const p = tgt(), d = Math.hypot(p.x - x, p.y - y); return d < 9 && d > 1.5 && !raycast(stop, x, y, p.x, p.y); };
    const dir = () => { const p = tgt(), dx = p.x - this.cr.x, d = Math.hypot(dx, p.y - this.cr.y) || 1; return { x: dx / d, y: (p.y - d * d * 0.02 - this.cr.y) / d, d }; };
    for (let tries = 0; tries < 6; tries++) {
      if (this.hold !== id) { if (o.broken && any) { id = next()?.id; o = this.point(id).o; } if (o.broken || o.gone) throw new Stuck(id + ' is broken before it hit ' + a); yield* this.grab(id); }
      yield* this.travel((c, r) => clear(c + 0.5, r + 0.5), () => clear(this.cr.x, this.cr.y), 'a throw at ' + a);
      for (let t = 0; t < 0.6; t += DT) { const u = dir(); yield this.base({ grab: true, ax: this.cr.x - u.x * 3.5, ay: this.cr.y - u.y * 3.5 }); if (!this.cr.grab) break; }
      for (let t = 0; t < 0.6 && this.cr.grab; t += DT) {
        const u = dir(), along = (o.x - this.cr.x) * u.x + (o.y - half - this.cr.y) * u.y, sp = o.vx * u.x + o.vy * u.y;
        if (along + sp * this.lag > 0.4 && sp > (this.lag ? 5 : 11)) break; // a person lets go early enough
        yield this.base({ grab: true, ax: this.cr.x + u.x * 8, ay: this.cr.y + u.y * 8 });
      }
      this.hold = null;
      for (let t = 0; t < 0.8; t += DT) yield this.base({ grab: false });
      if (!pane || pane.broken) return;
    }
    throw new Stuck('threw ' + id + ' and ' + a + ' still stands');
  }
  *thread(id) {
    const h = this.point(id).o, head = () => ({ x: h.x, y: h.y - h.h * 0.85 });
    if (this.hold) yield* this.drop();
    for (let tries = 0; tries < 10 && !h.host; tries++) {
      if (!h.alive || h.gone) throw new Stuck(id + ' is dead');
      yield* this.within(head, C.threadRange - 0.6, id);
      for (let t = 0; t < 1.6 + this.lag && !h.host; t += DT) { const p = head(); yield this.base({ thread: true, ax: p.x, ay: p.y }); if (t > 0.3 + this.lag * 2 && !this.cr.thread && !h.host) break; }
      for (let t = 0; t < 0.1 && !h.host; t += DT) yield this.base({});
    }
    if (!h.host) throw new Stuck('could not thread ' + id + ' (mass ' + this.cr.mass + ', minds ' + this.sim.hosts().length + ')');
    yield this.base({});
  }
  host() { const h = this.sim.control.mode === 'body' ? null : this.sim.byId(this.sim.control.id); if (!h) throw new Stuck('nobody is under control'); return h; }
  *hostGoto(a, b) {
    const sim = this.sim, p = this.point(a, b), near = p.o ? 0.9 : 0.45;
    let path = null, plan = 0, still = 0, lx = 0, ly = 0;
    for (let t = 0; ; t += DT) {
      const h = this.host();
      if (Math.abs(h.x - p.x) < near && Math.abs(h.y - 0.9 - p.y) < (p.o ? 2.2 : 1.6)) break;
      if (plan <= 0 && h.onGround !== false) { path = findPath(sim, h, p.x, p.y + 0.4, 9000); plan = 1; if (path && !path.reached && t > 2 && path.length < 2) throw new Stuck(`${h.id} cannot walk to ${typeof a === 'string' ? a : `(${a}, ${b})`}; stands at (${h.x | 0}, ${(h.y - 0.1) | 0})`); }
      if (Math.hypot(h.x - lx, h.y - ly) > 0.6) { still = 0; lx = h.x; ly = h.y; } else if ((still += DT) > 6) throw new Stuck(`${h.id} is stuck on the way to ${a}`);
      if (t > 90) throw new Stuck(`${h.id} took over 90 s to reach ${a}`);
      plan -= DT;
      yield this.base(this.walkStep(h, path));
    }
    yield this.base({});
  }
  // The same steps a person's own feet would take, as stick movements.
  walkStep(h, path) {
    while (path && path.length) {
      const n = path[0], dx = n.c + 0.5 - h.x, dy = n.r + 1 - h.y;
      if (Math.abs(dy) > (dy < 0 ? 0.04 : 0.12) && Math.abs(dx) < 0.3 && this.sim.grid.ladder(n.c, dy < 0 ? Math.floor(h.y - 0.05) : n.r)) return { mx: 0, my: Math.sign(dy) };
      const rung = this.sim.grid.ladder(Math.floor(h.x), Math.floor(h.y - 0.05)); // off a ladder only when the feet are level
      if (Math.abs(dx) < 0.22 && Math.abs(dy) < (rung ? 0.04 : 0.6)) { path.shift(); continue; }
      if (rung && dy < -0.04) return { mx: 0, my: -1 }; // the last rung before stepping off to the side
      const last = path.length < 2 || path.length < 5 && path.some((s) => s.r !== n.r);
      return { mx: Math.abs(dx) < 0.05 ? 0 : Math.sign(dx) * (last ? 0.5 : 1), my: 0 };
    }
    return { mx: 0, my: 0 };
  }
  *use(id) {
    const d = this.point(id).o, was = d.used ?? 0;
    for (let tries = 0; tries < 6; tries++) {
      if (this.sim.control.mode === 'body') {
        yield* this.within(() => d, this.reach(), id);
        for (let t = 0; t < 0.3 && d.used === was; t += DT) yield this.base({ grab: true, ax: d.x, ay: d.y });
      } else { yield* this.hostGoto(id); yield* this.press('use', { ax: d.x, ay: d.y }); }
      for (let t = 0; t < 0.3 && d.used === was; t += DT) yield this.base({});
      if (d.used > was) return;
    }
    throw new Stuck(`could not use ${id} (${d.type}${d.enabled ? '' : ', disabled'}${d.clear ? ', needs ' + d.clear : ''})`);
  }
  *call() { this.host(); yield* this.press('use'); }
  *fire(a, sec = 6) {
    const o = typeof a === 'string' ? this.sim.byId(a) : null;
    for (let t = 0; t < sec && !(o && (o.alive === false || o.broken)); t += DT) { this.host(); const p = this.point(a); yield this.base({ fire: true, ax: p.x, ay: p.y - (o?.alive ? 0.3 : 0) }); }
    yield this.base({});
  }
  *release() { for (let i = 0; i < 4 && this.sim.control.mode !== 'body'; i++) yield* this.press('release'); }
  *cycle() { yield* this.press('cycle'); }
  *all() { yield* this.press('all'); }
  // A burst in a direction, or through a door from the side the body is on.
  *surge(to) {
    const dir = DIRS[to];
    if (dir) { yield* this.ready(); yield* this.press('surge', { mx: dir[0], my: dir[1] }); for (let t = 0; t < 0.25; t += DT) yield this.base({ mx: dir[0], my: dir[1] }); return; }
    const o = this.point(to).o;
    for (let tries = 0; tries < 8 && !o.broken && o.alive !== false; tries++) {
      const p = () => ('face' in o ? { x: o.x, y: o.y - 0.9 } : { x: clamp(this.cr.x, o.x - o.w / 2, o.x + o.w / 2), y: clamp(this.cr.y, o.y - o.h / 2 + 0.4, o.y + o.h / 2 - 0.4) });
      yield* this.travel((c, r) => { const x = clamp(c + 0.5, o.x - o.w / 2, o.x + o.w / 2), y = clamp(r + 0.5, o.y - o.h / 2, o.y + o.h / 2), d = Math.hypot(x - c - 0.5, y - r - 0.5); return d < 2.6; }, () => Math.hypot(p().x - this.cr.x, p().y - this.cr.y) < 3, to);
      yield* this.ready();
      const t = p(), dx = t.x - this.cr.x, dy = t.y - this.cr.y, d = Math.hypot(dx, dy) || 1;
      yield* this.press('surge', { mx: dx / d, my: dy / d, ax: t.x, ay: t.y });
      for (let s = 0; s < 0.3; s += DT) yield this.base({ mx: dx / d, my: dy / d });
      if ('face' in o) return;
    }
    if (o.kind && 'pull' in o && !o.broken) throw new Stuck('could not smash ' + to);
  }
  *ready() { while (this.cr.energy < C.surgeCost + 0.02) yield this.base({}); }
  *dim(sec) { this.dimming = true; for (let t = 0; t < sec; t += DT) yield this.base({}); this.dimming = false; }
  *hum() { yield* this.press('hum'); }
  // Leaves one light behind, or as many as it takes to be this small.
  *shed(mass = this.cr.mass - 1) { for (let i = 0; i < 12 && this.cr.mass > mass; i++) yield* this.press('shed'); }
  // Picks up the nearest egg, wisp or keepsake, or the one with this id.
  *pick(id) {
    const list = () => this.sim.pickups.filter((p) => !id || p.id === id || p.kind === id || p.key === id), n = list().length;
    if (!n && this.sim.stats.memories.includes(id)) return;
    if (!n) throw new Stuck('nothing to pick up' + (id ? ' called ' + id : ''));
    const near = () => list().sort((a, b) => Math.hypot(a.x - this.cr.x, a.y - this.cr.y) - Math.hypot(b.x - this.cr.x, b.y - this.cr.y))[0];
    yield* this.travel((c, r) => { const p = near(); return p && Math.hypot(c + 0.5 - p.x, r + 0.5 - p.y) < 0.8; }, () => list().length < n, id || 'a pickup');
  }
  *wait(what, limit = 40) {
    if (typeof what === 'number') { for (let t = 0; t < what; t += DT) yield this.base({}); return; }
    for (let t = 0; !this.test(what); t += DT) { if (t > limit) throw new Stuck(`waited ${limit} s for ${what}`); yield this.base({}); }
  }
  *aim(a, b) { this.look = a === undefined ? null : this.point(a, b); yield this.base({}); }
  *expect(cond) { if (!this.test(cond)) throw new Stuck('expected ' + cond); }
  // Runs a list of intents only if the condition holds; lets a walkthrough cope with people who wander.
  *when(cond, ...list) { if (this.test(cond)) for (const step of list) yield* this.intent(step); }
  // Tries intents, and carries on if they cannot be done.
  *maybe(...list) { try { for (const step of list) yield* this.intent(step); } catch (e) { if (!(e instanceof Stuck)) throw e; this.hold = null; this.look = null; } }
  test(cond) { return typeof cond === 'function' ? !!cond(this.sim, this) : testCondition(this.sim, cond); }

  *intent([name, ...args]) {
    if (typeof this[name] !== 'function') throw new Stuck('no such intent: ' + name);
    yield* this[name](...args);
  }

  // What a hand and an eye do to a perfect plan: late buttons, a wandering aim, moments of doing nothing.
  blur(input) {
    if (!this.sloppy) return input;
    const s = this.sloppy, w = this.wob, rng = this.rng;
    w.x += (-w.x * 2.2 + (rng() - 0.5) * 24 * s) * DT; w.y += (-w.y * 2.2 + (rng() - 0.5) * 24 * s) * DT;
    if ((this.lapse -= DT) < 0) { this.lapse = 5 + rng() * 9; this.lapseFor = 0.3 + rng() * 0.8 * s; }
    if (this.lapseFor > 0) { this.lapseFor -= DT; input = { ...input, mx: 0, my: 0, surge: false, use: false, fire: false }; }
    const d = clamp(Math.hypot(input.ax - this.cr.x, input.ay - this.cr.y) / 5, 0.3, 1.6), late = Math.round(10 * s), slow = Math.round(4 * s);
    this.queue.push(input);
    if (this.queue.length > 40) this.queue.shift();
    const old = this.queue[Math.max(0, this.queue.length - 1 - late)], mid = this.queue[Math.max(0, this.queue.length - 1 - slow)], out = { mx: mid.mx, my: mid.my, ax: mid.ax + w.x * d, ay: mid.ay + w.y * d };
    for (const b of BUTTONS) out[b] = !!old[b];
    return out;
  }
}

// Plays a whole level. Returns a report; `record` collects the inputs for a replay.
export function playLevel(def, walkthrough, { sloppy = 0, seed = 1, simSeed = 7, profile = {}, limit = 1500, maxDeaths = 6, record = null, log = null, make = Bot } = {}) {
  const sim = createSim(def, { seed: simSeed, profile }), bot = new make(sim, { sloppy, seed });
  const rep = { id: def.id, ok: false, t: 0, damage: 0, scares: 0, byKind: {}, deaths: [], steps: [], fail: null, sim };
  let i = 0, saved = 0, savedAt = 0, pause = 0, time = 0;
  const tick = (raw) => {
    const inp = bot.blur(raw), clean = { mx: q(clamp(inp.mx, -1, 1)), my: q(clamp(inp.my, -1, 1)), ax: q(inp.ax), ay: q(inp.ay) };
    for (const b of BUTTONS) clean[b] = !!inp[b];
    if (record) record.push(clean);
    sim.step(clean); time += DT;
    for (const e of sim.events) {
      if (e.type === 'light_lose') rep.scares += e.mass <= 2;
      if (e.type === 'hurt') { rep.damage += e.amount; rep.byKind[e.kind] = (rep.byKind[e.kind] || 0) + e.amount; }
      if (e.type === 'checkpoint') { saved = i; savedAt = time; }
      bot.feel?.(e);
      if (log && ['spotted', 'lost', 'death', 'thread_out', 'host_die', 'checkpoint', 'door_break', 'eat', 'say', 'intercom', 'objective', 'give', 'light_lose'].includes(e.type)) log(`      ${time.toFixed(1).padStart(6)}  ${e.type} ${[e.id, e.who, e.key, e.what, e.kind].filter(Boolean).join(' ')}`);
    }
  };
  while (i < walkthrough.length && sim.status !== 'exit' && !rep.fail) {
    const step = walkthrough[i], t0 = time;
    if (log) log(`${time.toFixed(1).padStart(6)}  [${i}] ${describe(step)}  mass ${sim.creature.mass}${sim.creature.spent ? '+' + sim.creature.spent : ''} at (${sim.creature.x.toFixed(0)}, ${sim.creature.y.toFixed(0)})`);
    if (sloppy) for (pause = 0.15 + bot.rng() * 0.7 * sloppy; pause > 0 && sim.status === 'play'; pause -= DT) tick(bot.base({}));
    try {
      const run = bot.intent(step);
      for (let n = run.next(); !n.done && sim.status === 'play'; n = run.next()) { tick(n.value); if (time > limit) throw new Stuck('over ' + limit + ' s in all'); }
    } catch (e) {
      if (!(e instanceof Stuck)) throw e;
      if (sim.status === 'play') { rep.fail = { step: i, what: describe(step), why: e.message, picture: ascii(sim) }; break; }
    }
    rep.steps.push({ i, what: describe(step), t: time - t0 });
    if (sim.status === 'dead') {
      rep.deaths.push({ step: i, what: describe(step), t: time, lost: time - savedAt, by: sim.creature.hurtKind, x: sim.creature.x, y: sim.creature.y });
      if (rep.deaths.length >= maxDeaths) { rep.fail = { step: i, what: describe(step), why: `died ${maxDeaths} times`, picture: ascii(sim) }; break; }
      bot.hold = null; bot.look = null; bot.dimming = false; bot.queue = [];
      while (sim.status === 'dead') tick(bot.base({}));
      bot.died?.(); savedAt = time;
      i = saved; // the world went back to the checkpoint, and so does the plan
      continue;
    }
    i++;
  }
  rep.t = time; rep.ok = !rep.fail && sim.status === 'exit'; rep.exit = sim.exitTo; rep.stats = sim.stats; rep.mass = sim.creature.mass + sim.creature.spent;
  if (!rep.ok && !rep.fail) rep.fail = { step: i, what: 'the end of the walkthrough', why: 'the exit was not reached', picture: ascii(sim) };
  return rep;
}
const describe = (s) => s.map((v) => (typeof v === 'string' || typeof v === 'number' ? v : Array.isArray(v) ? '[' + describe(v) + ']' : typeof v === 'function' ? v.toString().replace(/\s+/g, ' ').slice(0, 60) : JSON.stringify(v))).join(' ');

// The map around a point, with everybody in it.
export function ascii(sim, x = null, y = null, w = 64, h = 21) {
  const who = sim.control.mode === 'body' ? null : sim.byId(sim.control.id);
  x ??= (who || sim.creature).x; y ??= (who || sim.creature).y;
  const c0 = clamp(Math.floor(x - w / 2), 0, Math.max(0, sim.grid.w - w)), r0 = clamp(Math.floor(y - h / 2), 0, Math.max(0, sim.grid.h - h)), notes = [], over = new Map();
  const put = (px, py, ch, note) => { const c = Math.floor(px), r = Math.floor(py); if (c < c0 || r < r0 || c >= c0 + w || r >= r0 + h) return; over.set(r * 1000 + c, ch); if (note) notes.push(`${ch} ${note} (${c}, ${r})`); };
  for (const d of sim.doors) for (let r = Math.floor(d.y - d.h / 2); r < d.y + d.h / 2; r++) for (let c = Math.floor(d.x - d.w / 2); c < d.x + d.w / 2; c++) put(c, r, d.broken || d.open > 0.6 ? '/' : '+');
  for (const d of sim.doors) notes.push(...(d.x >= c0 && d.x < c0 + w && d.y >= r0 && d.y < r0 + h ? [`+ ${d.id} ${d.kind} ${d.color} ${d.broken ? 'broken' : d.open > 0.6 ? 'open' : d.locked ? 'locked' : 'closed'} (${d.x | 0}, ${d.y | 0})`] : []));
  for (const o of sim.devices) put(o.x, o.y, '!', o.id + ' ' + o.type);
  for (const l of sim.lamps) put(l.x, l.y, l.broken ? '\'' : '*');
  for (const o of sim.props) if (!o.broken) put(o.x, o.y, 'o');
  for (const n of sim.nests) put(n.x, n.y, 'N', n.id);
  for (const p of sim.pickups) put(p.x, p.y, '$', p.id);
  for (const m of sim.humans) if (!m.gone) put(m.x, m.y - 0.9, m.alive ? m.id[0].toUpperCase() : 'x', `${m.id} ${m.kind} ${m.state} hp ${m.hp.toFixed(1)} ${m.host ? 'HOST ' : ''}face ${m.face}`);
  put(sim.creature.x, sim.creature.y, '@', 'you, mass ' + sim.creature.mass);
  const name = { [TILE.SOLID]: '#', [TILE.PLATFORM]: '=', [TILE.LADDER]: 'H', [TILE.LADDER_TOP]: 'h', [TILE.NARROW]: 'n' }, lines = [];
  for (let r = r0; r < r0 + h && r < sim.grid.h; r++) {
    let s = String(r).padStart(3) + ' ';
    for (let c = c0; c < c0 + w && c < sim.grid.w; c++) s += over.get(r * 1000 + c) ?? name[sim.grid.at(c, r)] ?? (sim.grid.backAt(c, r) === BACK.DUCT ? ',' : sim.grid.backAt(c, r) === BACK.SKY ? '~' : sim.grid.backAt(c, r) === BACK.GRATING ? '%' : '.');
    lines.push(s);
  }
  return `columns ${c0} to ${c0 + w - 1}\n${lines.join('\n')}\n${[...new Set(notes)].join('\n')}`;
}
