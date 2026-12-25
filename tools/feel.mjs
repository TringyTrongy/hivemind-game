// Measures how the body moves, in small rooms made for it, and compares with the feel targets.
// node tools/feel.mjs [-v]
import { createSim } from '../src/sim/sim.js';
import { TILE } from '../src/config.js';

const verbose = process.argv.includes('-v'), MASSES = [1, 4, 8, 12], NONE = { mx: 0, my: 0, ax: 0, ay: 0 };
let failed = 0;

// A map of solid tiles with holes cut into it: [col, row, wide, high, tile].
function room(w, h, holes, extra = {}) {
  const rows = Array.from({ length: h }, () => Array(w).fill('#'));
  for (const [c, r, cw, ch, t = '.'] of holes) for (let y = r; y < r + ch; y++) for (let x = c; x < c + cw; x++) rows[y][x] = t;
  return { id: 'feel', map: rows.map((r) => r.join('')), legend: {}, unlock: ['surge', 'dim'], ...extra };
}
function put(def, x, y, mass) {
  const sim = createSim({ ...def, startMass: mass, floorMass: 1, entities: [{ type: 'spawn', x, y }, ...(def.entities || [])] });
  run(sim, 40);
  return sim;
}
function run(sim, ticks, input = NONE, each = null) {
  for (let i = 0; i < ticks; i++) { sim.step(typeof input === 'function' ? { ...NONE, ...input(sim, i) } : { ...NONE, ...input }); watch(sim); if (each && each(sim, i)) return i + 1; }
  return ticks;
}
// Seconds until `done`, or Infinity.
function until(sim, input, done, limit = 5) { let hit = false; const n = run(sim, limit * 60, input, (s) => (hit = done(s))); return hit ? n / 60 : Infinity; }

// Every step of every test is also checked for lobes in walls and lobes left behind.
const bad = { inWall: 0, far: 0, ticks: 0, lost: 0 };
function watch(sim) {
  const cr = sim.creature; bad.ticks++;
  for (const n of cr.nodes) {
    if (sim.grid.at(Math.floor(n.x), Math.floor(n.y)) === TILE.SOLID) bad.inWall++;
    if (n.lost > 0.5) bad.lost++;
    bad.far = Math.max(bad.far, Math.hypot(n.x - cr.x, n.y - cr.y));
  }
}

function report(name, values, unit, ok, target) {
  const pass = values.every(ok); if (!pass) failed++;
  console.log(`${pass ? 'ok  ' : 'FAIL'} ${name.padEnd(46)} ${values.map((v) => (Number.isFinite(v) ? v.toFixed(2) : 'never').padStart(7)).join('')} ${unit.padEnd(6)} ${target}`);
}
const each = (fn) => MASSES.map(fn);
console.log(`${''.padEnd(51)} ${MASSES.map((m) => ('m' + m).padStart(7)).join('')}`);

const hall = room(60, 9, [[1, 1, 58, 6]]);
const top = each((m) => { const s = put(hall, 5, 6.5, m); run(s, 60, { mx: 1 }); return s.creature.speed; });
report('top speed along a floor', top, 't/s', (v) => v > 10, '> 10');
report('time to 70% of top speed', each((m, i) => { const s = put(hall, 5, 6.5, m); return until(s, { mx: 1 }, (q) => q.creature.speed > top[i] * 0.7) * 1000; }), 'ms', (v) => v < 100, '< 100');
report('stopping distance', each((m) => { const s = put(hall, 5, 6.5, m); run(s, 60, { mx: 1 }); const x = s.creature.x; run(s, 60); return s.creature.x - x; }), 'tiles', (v) => v < 1.8, '< 1.8, heavier is longer');
report('time to turn round', each((m) => { const s = put(hall, 30, 6.5, m); run(s, 30, { mx: 1 }); return until(s, { mx: -1 }, (q) => q.creature.vx < -5) * 1000; }), 'ms', (v) => v < 170, '< 170');
report('diagonal into the floor keeps speed', each((m) => { const s = put(hall, 5, 6.5, m); run(s, 60, { mx: 0.7, my: 0.7 }); return s.creature.vx; }), 't/s', (v) => v > 9, '> 9');

// The way round one-wide bends, in every quarter, with a hand that turns early or late.
const bend = room(16, 16, [[1, 7, 8, 1, ','], [8, 7, 1, 8, ',']]);
for (const late of [-0.08, 0, 0.08]) {
  report(`one-wide bend, turning ${late < 0 ? 'early' : late > 0 ? 'late' : 'on time'}`, each((m) => {
    const s = put(bend, 2, 7.5, m); let turnAt = null;
    return until(s, (q) => { const cr = q.creature; if (turnAt === null && cr.x + cr.vx * -late > 8.5) turnAt = q.t; return turnAt === null ? { mx: 1 } : { my: 1 }; }, (q) => q.creature.y > 13, 4);
  }), 's', (v) => v < 1.6, '< 1.6');
}
report('mouse steering round the bend', each((m) => { const s = put(bend, 2, 7.5, m); return until(s, (q) => { const dx = 8.5 - q.creature.x, dy = 14 - q.creature.y, d = Math.hypot(dx, dy); return { mx: dx / d, my: dy / d }; }, (q) => q.creature.y > 13, 4); }), 's', (v) => v < 1.6, '< 1.6');

// A hole in a wall, coming in off centre by up to 0.8 of a tile.
const hole = room(24, 11, [[1, 2, 11, 7], [12, 5, 8, 1, ',']]);
for (const off of [-0.8, -0.4, 0.4, 0.8]) report(`into a one-wide hole, ${off} off centre`, each((m) => { const s = put(hole, 9, 5.5 + off, m); return until(s, { mx: 1 }, (q) => q.creature.x > 17, 3); }), 's', (v) => v < 1.4, '< 1.4');
const hatch = room(24, 14, [[1, 1, 22, 5], [11, 6, 1, 6, ',']]);
report('sideways past a hatch, then down it', each((m) => { const s = put(hatch, 5, 5.5, m); return until(s, (q) => (q.creature.x < 11.1 ? { mx: 1 } : { my: 1 }), (q) => q.creature.y > 11, 3); }), 's', (v) => v < 1.8, '< 1.8');
const surgeHole = each((m) => { const s = put(hole, 7, 5.9, m); s.step({ ...NONE, mx: 1, surge: true }); return until(s, { mx: 1 }, (q) => q.creature.x > 17, 3); });
report('surge into a hole 0.4 off centre', surgeHole, 's', (v) => v < 0.9, '< 0.9');

const shaft = room(9, 24, [[4, 1, 1, 22, ',']]);
report('up a one-wide shaft, 18 tiles', each((m) => { const s = put(shaft, 4.5, 21, m); return until(s, { my: -1 }, (q) => q.creature.y < 3, 5); }), 's', (v) => v < 2.2, '< 2.2');
const tall = room(40, 9, [[1, 1, 38, 7]]);
report('across a 7-high room in mid-air, 25 tiles', each((m) => { const s = put(tall, 5, 4.5, m); return until(s, { mx: 1 }, (q) => q.creature.x > 30, 6); }), 's', (v) => v < 3.6, '< 3.6');
report('  height lost on the way', each((m) => { const s = put(tall, 5, 4.5, m); const y = s.creature.y; run(s, 120, { mx: 1 }); return Math.abs(s.creature.y - y); }), 'tiles', (v) => v < 0.4, '< 0.4');
report('climbing a wall, 14 tiles', each((m) => { const s = put(room(20, 20, [[1, 1, 18, 18]]), 1.5, 18, m); return until(s, { my: -1 }, (q) => q.creature.y < 4, 4); }), 's', (v) => v < 1.8, '< 1.8');
const cave = room(40, 40, [[1, 1, 38, 38]]);
report('falls when nothing is near (speed after 0.7 s)', each((m) => { const s = put(cave, 20, 12, m); run(s, 5); return s.creature.vy; }), 't/s', (v) => v > 8, '> 8');
report('catches itself on the floor', each((m) => { const s = put(cave, 20, 12, m); run(s, 200); return Math.abs(s.creature.vy) + (39 - s.creature.y > 5 ? 9 : 0); }), 't/s', (v) => v < 0.1, 'still');
const step = room(30, 14, [[1, 1, 28, 12], [6, 6, 12, 1, '=']]);
report('up through a catwalk', each((m) => { const s = put(step, 10, 12, m); return until(s, { my: -1 }, (q) => q.creature.y < 3, 3); }), 's', (v) => v < 1.5, '< 1.5');
report('rests on a catwalk in the middle of a room', each((m) => { const s = put(step, 10, 6.3, m), y = s.creature.y; run(s, 120); return Math.abs(s.creature.y - y); }), 'tiles', (v) => v < 0.3, '< 0.3');

const pool = room(40, 20, [[1, 1, 38, 18]], { waters: [{ id: 'w', x0: 1, y0: 10, x1: 39, y1: 19, level: 10 }] });
report('swimming speed', each((m) => { const s = put(pool, 5, 15, m); run(s, 50, { mx: 1 }); return s.creature.speed; }), 't/s', (v) => v > 12, '> 12');
report('time to 70% in water', each((m) => { const s = put(pool, 5, 15, m); return until(s, { mx: 1 }, (q) => q.creature.speed > 9.1) * 1000; }), 'ms', (v) => v <= 120, '<= 120');
report('leaps out of the water', each((m) => { const s = put(pool, 20, 15, m); let best = 0; run(s, 90, { my: -1 }, (q) => { best = Math.max(best, 10 - q.creature.y); }); return best; }), 'tiles', (v) => v > 1, '> 1');

// How calm is it when nothing happens? Speed of the lobes and how often they turn round.
function calm(def, x, y, m, steps) {
  const s = put(def, x, y, m); if (steps) run(s, 60, steps); run(s, 90);
  let sum = 0, turns = 0, n = 0; const was = s.creature.nodes.map((q) => [q.vx, q.vy]);
  run(s, 120, NONE, (q) => { q.creature.nodes.forEach((k, i) => { n++; sum += k.vx ** 2 + k.vy ** 2; if (k.vx * was[i][0] < -0.0025 || k.vy * was[i][1] < -0.0025) turns++; was[i] = [k.vx, k.vy]; }); });
  return { speed: Math.sqrt(sum / n), turns: (turns / n) * 60 };
}
const narrow = room(40, 5, [[1, 2, 38, 1, ',']]);
for (const [name, def, x, y, go] of [['on a floor', hall, 20, 6.5, { mx: 1 }], ['in a one-wide pipe', narrow, 5, 2.5, { mx: 1 }], ['in a corner', bend, 2, 7.5, { mx: 1, my: 1 }], ['on a wall', tall, 1.5, 4, null]]) {
  const c = each((m) => calm(def, x, y, m, go));
  report(`at rest ${name}: lobe speed`, c.map((v) => v.speed), 't/s', (v) => v < 0.35, '< 0.35');
  report(`at rest ${name}: jitters`, c.map((v) => v.turns), '1/s', (v) => v < 0.5, '< 0.5');
}
// In a run through a pipe the lobes should stream one way, not rattle.
report('running in a pipe: lobes going the wrong way', each((m) => { const s = put(narrow, 4, 2.5, m); run(s, 45, { mx: 1 }); let back = 0, n = 0; run(s, 90, { mx: 1 }, (q) => { for (const k of q.creature.nodes) { n++; if (k.vx < 2) back++; } }); return (back / n) * 100; }), '%', (v) => v < 4, '< 4');
report('length of the running body', each((m) => { const s = put(hall, 4, 6.5, m); run(s, 90, { mx: 1 }); const xs = s.creature.nodes.map((k) => k.x); return Math.max(...xs) - Math.min(...xs); }), 'tiles', (v) => v < 6.8, '1 to 6.8');
report('lobes home after a run', each((m) => { const s = put(hall, 4, 6.5, m); run(s, 90, { mx: 1 }); return until(s, NONE, (q) => q.creature.nodes.every((k) => Math.hypot(k.x - q.creature.x, k.y - q.creature.y) < 2.6)); }), 's', (v) => v < 0.8, '< 0.8');

// A long wild ride through a maze of pipes: nothing may stay behind or end up in a wall.
const maze = room(40, 20, [[1, 1, 30, 1, ','], [30, 1, 1, 12, ','], [6, 12, 25, 1, ','], [6, 12, 1, 6, ','], [6, 17, 32, 1, ','], [12, 1, 1, 12, ','], [20, 12, 1, 6, ','], [22, 4, 6, 6], [22, 9, 1, 4, ','], [28, 5, 3, 1, ',']]);
const wild = each((m) => { bad.far = 0; const s = put(maze, 3, 1.5, m); run(s, 60 * 30, (q, i) => { const a = Math.floor(i / 14) * 2.4 + m; return { mx: Math.cos(a), my: Math.sin(a), surge: i % 90 === 0 }; }); return bad.far; });
report('wild ride: furthest lobe', wild, 'tiles', (v) => v <= 7, '<= 7');
report('all tests: lobes inside walls', [(bad.inWall / bad.ticks) * 100], '%', (v) => v < 0.5, '< 0.5 per 100 steps');
report('all tests: lobes that had to slip through', [(bad.lost / bad.ticks) * 100], '%', (v) => v < 0.5, '< 0.5 per 100 steps');

const grips = each((m) => { const s = put(hall, 4, 6.5, m); let n = 0; run(s, 120, { mx: 1 }, (q) => { n += q.events.filter((e) => e.type === 'grip').length; }); return n / 2; });
report('grips a second at a run', grips, '1/s', (v) => v > 6 && v < 23, '6 to 23');
report('tendrils holding on at rest', each((m) => { const s = put(hall, 20, 6.5, m); run(s, 200); return s.creature.tendrils.filter((t) => t.state === 'grip').length; }), '', (v) => v >= 1 && v <= 5, '1 to 5');
if (verbose) { const s = put(hall, 4, 6.5, 8); run(s, 30, { mx: 1 }); console.log(s.creature.nodes.map((n) => `${(n.x - s.creature.x).toFixed(1)},${(n.y - s.creature.y).toFixed(1)}`).join('  ')); }
console.log(failed ? `${failed} below target` : 'all targets met');
process.exit(failed ? 1 : 0);
