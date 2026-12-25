// Focused tests of the simulation. node tools/sim.test.mjs [part of a test name]
import assert from 'node:assert/strict';
import { createSim } from '../src/sim/sim.js';
import { testCondition } from '../src/sim/rules.js';
import { pickTarget } from '../src/sim/reach.js';
import { boxFree } from '../src/sim/grid.js';
import { CREATURE as C, TILE } from '../src/config.js';

const tests = [], test = (name, fn) => tests.push([name, fn]);
const ALL = ['reach', 'hum', 'thread', 'surge', 'dim', 'chorus'];

// A room of w by h cells with a wall round it, floor line at y = h - 1. `cells` paints tiles: [col, row, wide, high, tile].
function make({ w = 40, h = 12, cells = [], at = [5, h - 1.5], mass = 4, ...more }, ...entities) {
  const rows = Array.from({ length: h }, (_, r) => Array.from({ length: w }, (_, c) => (r === 0 || c === 0 || r === h - 1 || c === w - 1 ? '#' : '.')));
  for (const [c, r, cw, ch, t] of cells) for (let y = r; y < r + ch; y++) for (let x = c; x < c + cw; x++) rows[y][x] = t;
  const { profile, ...def } = more;
  const sim = createSim({ id: 't', map: rows.map((r) => r.join('')), legend: {}, unlock: ALL, startMass: mass, floorMass: 1, entities: [{ type: 'spawn', x: at[0], y: at[1] }, ...entities], ...def }, { profile });
  sim.log = [];
  return sim;
}
const FLOOR = 11;
const man = (id, x, y = FLOOR, more = {}) => ({ type: 'human', kind: 'hand', id, x, y, ...more });
const prop = (id, kind, x, y = FLOOR, more = {}) => ({ type: 'prop', kind, id, x, y, ...more });
// Steps the sim; `input` is an object or a function of the sim. Buttons without input are up.
function run(sim, seconds, input = {}, done = null) {
  for (let i = 0; i < Math.round(seconds * 60); i++) {
    const cr = sim.creature, given = typeof input === 'function' ? input(sim, i) : input;
    sim.step({ mx: 0, my: 0, ax: cr.x + 3, ay: cr.y, ...given });
    sim.log.push(...sim.events);
    if (done && done(sim)) return i / 60;
  }
  return done ? Infinity : seconds;
}
const saw = (sim, type, match = () => true) => sim.log.some((e) => e.type === type && match(e));
const act = (sim, ...action) => { sim.events = []; sim.run([action]); sim.log.push(...sim.events); };
const at = (o, dy = 0) => ({ ax: o.x, ay: o.y + dy });
const still = (h) => { h.stun = 1e6; return h; };  // someone who neither runs nor shoots

// ---- reach ----

test('grab a person, bring them in, eat them', () => {
  const sim = make({}, man('a', 9)), a = still(sim.byId('a'));
  run(sim, 0.4, () => ({ grab: true, ...at(a, -1) }));
  assert.equal(sim.creature.grab.id, 'a'); assert.ok(a.held);
  const t = run(sim, 3, (s) => ({ grab: true, ax: s.creature.x + 1, ay: s.creature.y }), () => a.gone);
  assert.ok(t < 1.6, 'took ' + t); assert.equal(sim.creature.mass, 5); assert.equal(sim.stats.eaten, 1);
  assert.ok(saw(sim, 'eat_start') && saw(sim, 'eat', (e) => e.kind === 'hand') && saw(sim, 'light_gain'));
});
test('`use` while holding eats, with the aim far away', () => {
  const sim = make({}, man('a', 10)), a = still(sim.byId('a'));
  run(sim, 0.4, () => ({ grab: true, ...at(a, -1) }));
  assert.ok(run(sim, 3, (s, i) => ({ grab: true, use: i < 5, ax: 14, ay: 8 }), () => a.gone) < 2);
});
test('the dead can be eaten once', () => {
  const sim = make({}, man('a', 9)); act(sim, 'kill', 'a'); run(sim, 0.5);
  const a = sim.byId('a'); assert.equal(a.alive, false);
  run(sim, 0.4, () => ({ grab: true, ...at(a, -0.5) }));
  assert.ok(run(sim, 3, (s) => ({ grab: true, ax: s.creature.x, ay: s.creature.y }), () => a.gone) < 3);
  assert.equal(sim.creature.mass, 5); assert.ok(saw(sim, 'eat', (e) => e.alive === false)); assert.equal(pickTarget(sim, a.x, a.y), null);
});
test('aim: people before things, the thing itself when it is right under the aim, and a forgiving miss', () => {
  const sim = make({}, man('a', 9), prop('c', 'crate', 10.2)), pick = (x, y) => pickTarget(sim, x, y)?.o.id;
  assert.equal(pick(9.5, 10), 'a'); assert.equal(pick(10.2, 10.5), 'c'); assert.equal(pick(9, 7), 'a'); assert.equal(pick(4, 3), undefined);
});
test('aim: the nearer of two people, never through a wall', () => {
  const sim = make({ cells: [[12, 1, 1, 10, '#']] }, man('a', 9), man('b', 10), man('c', 13.5)), pick = (x) => pickTarget(sim, x, 10)?.o.id;
  assert.equal(pick(8.9), 'a'); assert.equal(pick(10.1), 'b'); assert.equal(pick(13.5), undefined);
});
test('a flick throws hard, and where it was aimed', () => {
  const sim = make({}, prop('c', 'crate', 8)), c = sim.byId('c');
  run(sim, 0.5, () => ({ grab: true, ax: 3, ay: 7 }), () => false);
  run(sim, 0.1); run(sim, 0.4, () => ({ grab: true, ...at(c) })); run(sim, 0.5, { grab: true, ax: 3, ay: 6 }); run(sim, 0.12, { grab: true, ax: 12, ay: 6 }); run(sim, 0.02, { ax: 14, ay: 6 });
  assert.ok(Math.hypot(c.vx, c.vy) > 10, 'speed ' + Math.hypot(c.vx, c.vy)); assert.ok(c.vx > 8); assert.ok(saw(sim, 'throw'));
});
test('without a flick it is still tossed at a far aim', () => {
  for (const [ax, ay] of [[20, 10.4], [19, 8], [16, 5]]) {
    const sim = make({}, prop('c', 'pot', 8)), c = sim.byId('c');
    run(sim, 0.7, () => ({ grab: true, ax: 8, ay: 10.8 })); assert.ok(c.held);
    run(sim, 0.8, { grab: true, ax: 6, ay: 9 }); let best = 9; run(sim, 1.2, { ax, ay }, () => { best = Math.min(best, Math.hypot(c.x - ax, c.y - ay)); return false; });
    assert.ok(best < 1, `missed (${ax}, ${ay}) by ${best.toFixed(2)}`);
  }
});
test('letting go close to the aim just puts it down', () => {
  const sim = make({}, prop('c', 'crate', 8)), c = sim.byId('c');
  run(sim, 0.4, () => ({ grab: true, ...at(c) })); run(sim, 1, { grab: true, ax: 9, ay: 9.5 }); run(sim, 1, { ax: 9, ay: 9.5 });
  assert.ok(Math.abs(c.x - 9) < 0.7, 'x ' + c.x); assert.ok(!saw(sim, 'throw'));
});
test('a slam hurts and stuns', () => {
  const sim = make({}, man('a', 9, FLOOR, { kind: 'guard', weapon: null })), a = still(sim.byId('a')), hp = a.hp;
  run(sim, 0.3, () => ({ grab: true, ...at(a, -1) })); run(sim, 0.4, { grab: true, ax: 9, ay: 5 }); run(sim, 0.4, { grab: true, ax: 9, ay: 14 });
  assert.ok(a.hp < hp - 0.5, 'hp ' + a.hp); assert.ok(saw(sim, 'slam'));
});
test('one body used as a club knocks others down', () => {
  const sim = make({}, man('a', 8, FLOOR, { kind: 'burner', weapon: null }), man('b', 10.5)), a = still(sim.byId('a')), b = still(sim.byId('b')); a.tank = 0;
  run(sim, 0.25, () => ({ grab: true, ...at(a, -1) })); run(sim, 0.3, { grab: true, ax: 2.5, ay: 8.5 }); assert.ok(a.held); run(sim, 0.5, { grab: true, ax: 14, ay: 9.6 });
  assert.ok(b.hp < 2, 'not hit'); assert.ok(b.x > 10.7);
});
test('a thrown person flies, bowls over another, lands and gets up', () => {
  const sim = make({}, man('a', 8, FLOOR, { kind: 'guard', weapon: null }), man('b', 15)), a = sim.byId('a'), b = still(sim.byId('b'));
  run(sim, 0.4, () => ({ grab: true, ...at(a, -1) })); run(sim, 0.4, { grab: true, ax: 7, ay: 7 }); run(sim, 0.02, { ax: 15, ay: 10 });
  assert.ok(a.thrown); run(sim, 1.2); assert.ok(b.hp < 2); assert.ok(a.x > 11, 'x ' + a.x); assert.ok(!a.thrown && !a.held);
  if (a.alive) { run(sim, 2); assert.equal(a.stun, 0); }
});
test('a held person stops the bullets', () => {
  const sim = make({}, man('a', 8, FLOOR, { kind: 'guard', weapon: null })), a = still(sim.byId('a'));
  run(sim, 0.4, () => ({ grab: true, ...at(a, -1) })); run(sim, 0.6, { grab: true, ax: 8.2, ay: 10 });
  const hp = a.hp; sim.shots.push({ x: 14, y: a.y - 0.9, vx: -40, vy: 0, kind: 'bullet', t: 0, from: 'x', dmg: 0.4 });
  run(sim, 0.3, { grab: true, ax: 8.2, ay: 10 });
  assert.ok(a.hp < hp); assert.ok(!saw(sim, 'hurt'));
});
test('people come off ladders and through vent covers', () => {
  let sim = make({ cells: [[10, 4, 1, 7, 'H']] }, man('a', 10.5, 7)), a = sim.byId('a'); a.climbing = -1;
  run(sim, 0.4, () => ({ grab: true, ...at(a, -1) })); run(sim, 0.5, { grab: true, ax: 8, ay: 9 }); assert.ok(a.held && a.x < 9.5);
  sim = make({ cells: [[7, 1, 1, 10, '#'], [7, 9, 1, 2, '.']] }, man('b', 9), { type: 'door', kind: 'grate', id: 'g', x: 7.5, y: 10, w: 1, h: 2 }); const b = still(sim.byId('b'));
  run(sim, 0.3, () => ({ grab: true, ...at(b, -1) })); assert.equal(sim.creature.grab?.id, 'b');
  run(sim, 1.5, (s) => ({ grab: true, ax: s.creature.x, ay: s.creature.y })); assert.ok(b.gone, 'not eaten'); assert.ok(sim.byId('g').broken);
});
test('a held person follows the body round a corner', () => {
  const sim = make({ at: [3, 10.5], cells: [[1, 1, 38, 8, '#'], [8, 3, 1, 6, ','], [8, 3, 12, 1, ',']] }, man('a', 6)), a = still(sim.byId('a'));
  run(sim, 0.3, () => ({ grab: true, ...at(a, -1) }));
  const go = (mx, my, done) => run(sim, 1, (s) => ({ grab: true, mx, my, ax: s.creature.x - 4, ay: s.creature.y }), done);
  go(1, 0, (s) => s.creature.x > 8.4); go(0, -1, (s) => s.creature.y < 3.8); go(0.6, 0); run(sim, 1, (s) => ({ grab: true, ax: s.creature.x - 4, ay: 3.5 }));
  assert.ok(a.held, 'lost'); assert.ok(Math.hypot(a.x - sim.creature.x, a.y - sim.creature.y) < 6, 'left behind'); assert.ok(a.y < 5);
});
test('grates tear, heavy doors only for a big body, planks hold', () => {
  const tear = (kind, mass) => { const sim = make({ mass, cells: [[9, 1, 1, 10, '#'], [9, 8, 1, 3, '.']] }, { type: 'door', kind, id: 'd', x: 9.5, y: 9.5, w: 1, h: 3 }); run(sim, 1.6, { grab: true, ax: 9.5, ay: 9.5 }); return [sim.byId('d').broken, saw(sim, 'smash', (e) => e.kind === 'strain')]; };
  assert.deepEqual(tear('grate', 1), [true, false]); assert.deepEqual(tear('heavy', 5), [false, true]); assert.deepEqual(tear('heavy', 6), [true, false]); assert.deepEqual(tear('plank', 12), [false, true]);
});
test('lamps break, levers work, panels need hands', () => {
  const sim = make({}, { type: 'lamp', kind: 'tube', id: 'l', x: 8, y: 6 }, { type: 'lever', id: 'v', x: 7, y: 9, do: [['flag', 'pulled']] }, { type: 'panel', id: 'p', x: 3, y: 9, do: [['flag', 'pushed']] });
  run(sim, 0.4, { grab: true, ax: 8, ay: 6 }); run(sim, 0.1); assert.ok(sim.byId('l').broken);
  run(sim, 0.4, { grab: true, ax: 7, ay: 9 }); run(sim, 0.1); assert.ok(sim.flags.pulled);
  run(sim, 0.4, { grab: true, ax: 3, ay: 9 }); assert.ok(!sim.flags.pushed);
});
test('a tendril on a far wall pulls the body there in open air', () => {
  const sim = make({ w: 60, h: 60, at: [30, 20], mass: 4 }); sim.creature.grip = 0;
  const cells = make({ w: 60, h: 60, at: [22, 20], mass: 4, cells: [[15, 14, 1, 1, '#']] }), cr = cells.creature;
  run(cells, 0.15); const y = cr.y; run(cells, 0.9, { grab: true, ax: 15.5, ay: 14.5 });
  assert.ok(cr.y < y - 1.5, `from ${y} to ${cr.y}`); run(sim, 0.9); assert.ok(sim.creature.y > 25, 'nothing to hold: falls');
});

// ---- threads ----

test('thread: connect, walk, use a panel, let go', () => {
  const sim = make({}, man('a', 9, FLOOR, { job: 'work' }), { type: 'panel', id: 'p', x: 14, y: 9.5, do: [['flag', 'done']] }), a = sim.byId('a');
  const t = run(sim, 2, () => ({ thread: true, ...at(a, -1.5) }), () => a.host); assert.ok(t < 0.7, 'took ' + t);
  assert.deepEqual([sim.control.mode, sim.control.id, sim.creature.mass, sim.creature.spent], ['host', 'a', 3, 1]);
  run(sim, 4, { mx: 1 }, () => a.x > 13.5); run(sim, 0.1, { use: true }); assert.ok(sim.flags.done);
  assert.ok(sim.creature.dim > 0.3 && sim.creature.speed < 0.1);
  run(sim, 0.1, { release: true }); assert.deepEqual([sim.control.mode, a.host, sim.creature.mass, sim.creature.spent], ['body', false, 4, 0]); assert.equal(sim.stats.spared, 1);
  assert.ok(saw(sim, 'thread_start') && saw(sim, 'thread_in') && saw(sim, 'thread_out'));
});
test('thread: fails with a reason', () => {
  const why = (sim, aim) => { run(sim, 0.05, { thread: true, ...aim }); return sim.log.find((e) => e.type === 'thread_fail')?.why; };
  assert.equal(why(make({}), { ax: 9, ay: 9 }), 'none');
  assert.equal(why(make({ mass: 1 }, man('a', 8)), { ax: 8, ay: 10 }), 'small');
  const sim = make({ unlock: ['thread'] }, man('a', 8), man('b', 11)); act(sim, 'host', 'a'); run(sim, 0.1, { cycle: true }); run(sim, 0.1);
  assert.equal(why(sim, { ax: 11, ay: 10 }), 'full');
});
test('thread: letting the key go, or a wall, breaks it', () => {
  const sim = make({}, man('a', 9)), a = still(sim.byId('a')); run(sim, 0.2, () => ({ thread: true, ...at(a, -1) })); assert.ok(sim.creature.thread); run(sim, 0.1); assert.equal(sim.creature.thread, null); assert.ok(!a.host);
});
test('thread: a second press on a host jumps into them', () => {
  const sim = make({}, man('a', 8), man('b', 11)); act(sim, 'host', 'a'); act(sim, 'host', 'b'); run(sim, 0.1, { cycle: true }); assert.equal(sim.control.mode, 'body');
  run(sim, 0.1); run(sim, 0.05, { thread: true, ax: 8, ay: 10 }); assert.equal(sim.control.id, 'a'); assert.ok(saw(sim, 'switch'));
});
test('thread: the leash', () => {
  const sim = make({ w: 70 }, man('a', 9)); act(sim, 'host', 'a'); const a = sim.byId('a'); a.x = 5 + C.threadLeash * 0.85; run(sim, 0.05); assert.ok(sim.control.strain > 0.3);
  a.x = 5 + C.threadLeash + 1; run(sim, 0.05); assert.ok(!a.host); assert.ok(saw(sim, 'thread_snap')); assert.equal(sim.creature.mass, 4);
});
test('thread: a dead host leaves the light behind', () => {
  const sim = make({}, man('a', 9)); act(sim, 'host', 'a'); act(sim, 'kill', 'a'); run(sim, 0.1);
  assert.ok(saw(sim, 'host_die')); assert.deepEqual([sim.control.mode, sim.creature.mass, sim.creature.spent], ['body', 3, 0]);
  run(sim, 3, (s) => ({ mx: Math.sign(9 - s.creature.x) * 0.5 }), () => sim.creature.mass === 4); assert.equal(sim.creature.mass, 4, 'light not fetched');
});
test('thread: grabbing a host lets the mind go', () => {
  const sim = make({}, man('a', 9)); act(sim, 'host', 'a'); run(sim, 0.1, { cycle: true }); const a = still(sim.byId('a')); run(sim, 0.4, () => ({ grab: true, ...at(a, -1) }));
  assert.ok(a.held && !a.host); assert.equal(sim.creature.mass, 4);
});
test('chorus: three minds, all together, one at a time', () => {
  const sim = make({ mass: 6 }, man('a', 9), man('b', 13), man('c', 17), man('d', 21)); for (const id of 'abc') act(sim, 'host', id);
  assert.equal(sim.creature.mass, 3); run(sim, 0.05, { all: true }); assert.equal(sim.control.mode, 'all');
  const x = ['a', 'b', 'c'].map((id) => sim.byId(id).x); run(sim, 1, { mx: 1 }); ['a', 'b', 'c'].forEach((id, i) => assert.ok(sim.byId(id).x > x[i] + 1, id + ' stood still'));
  run(sim, 0.05, { cycle: true }); assert.notEqual(sim.control.mode, 'all'); assert.equal(sim.maxThreads(), 3);
  run(sim, 0.05); while (sim.control.mode === 'body') { run(sim, 0.05, { cycle: true }); run(sim, 0.05); } run(sim, 0.05, { all: true }); run(sim, 0.05); run(sim, 0.05, { release: true }); assert.equal(sim.hosts().length, 0); assert.equal(sim.creature.mass, 6);
});
test('chorus: when one of them dies the others carry on', () => {
  const sim = make({ mass: 6 }, man('a', 9), man('b', 13), man('c', 17)); for (const id of 'abc') act(sim, 'host', id); run(sim, 0.05, { all: true });
  act(sim, 'kill', 'c'); assert.equal(sim.control.mode, 'all'); act(sim, 'kill', 'b'); assert.deepEqual([sim.control.mode, sim.control.id], ['host', 'a']); act(sim, 'kill', 'a'); assert.equal(sim.control.mode, 'body'); assert.equal(sim.creature.spent, 0);
});
test('host: picks up a gun, else calls someone over', () => {
  const sim = make({}, man('a', 9), man('b', 18), prop('g', 'gun', 9.5, FLOOR, { weapon: 'carbine' })), a = sim.byId('a'); act(sim, 'host', 'a');
  run(sim, 0.05, { use: true }); assert.equal(a.weapon, 'carbine'); assert.ok(sim.byId('g').broken); run(sim, 0.1);
  const x = sim.byId('b').x; run(sim, 0.05, { use: true }); assert.ok(saw(sim, 'call')); run(sim, 3.5); assert.ok(sim.byId('b').x < x - 1.5, 'nobody came');
});
test('host: pushes a crate and climbs one that is stuck', () => {
  const sim = make({}, man('a', 9), prop('c', 'crate', 11)), a = sim.byId('a'), c = sim.byId('c'); act(sim, 'host', 'a'); run(sim, 3, { mx: 1 }); assert.ok(c.x > 12.5, 'crate at ' + c.x); assert.ok(a.x < c.x - 0.6);
  const two = make({ cells: [[13, 10, 1, 1, '#']] }, man('a', 9), prop('c', 'crate', 11.5)); act(two, 'host', 'a'); run(two, 5, { mx: 1 }); assert.ok(two.byId('a').x > 13, 'stuck at ' + two.byId('a').x);
});
test('the resting body is vulnerable and says so', () => {
  const sim = make({}, man('a', 9)); act(sim, 'host', 'a'); sim.shots.push({ x: 8, y: sim.creature.y, vx: -40, vy: 0, kind: 'bullet', t: 0, from: 'x', dmg: 0.4 }); run(sim, 0.2); assert.ok(saw(sim, 'hurt') && saw(sim, 'body_attacked'));
});

// ---- surge, dim, hum, shed, wisps, eggs, nests ----

test('surge: distance, cost, planks, people, lamps', () => {
  const sim = make({ cells: [[14, 1, 1, 10, '#'], [14, 9, 1, 2, '.']] }, { type: 'door', kind: 'plank', id: 'p', x: 14.5, y: 10, w: 1, h: 2 }, man('a', 11, FLOOR, { kind: 'guard', weapon: null }), { type: 'lamp', kind: 'bulb', id: 'l', x: 8, y: 10 }), a = still(sim.byId('a')); a.stun = 0.2;
  run(sim, 0.02, { surge: true, mx: 1 }); assert.ok(sim.creature.energy < 0.7); run(sim, 0.25, { mx: 1 }); run(sim, 1.2); run(sim, 0.02, { surge: true, mx: 1 }); run(sim, 0.5, { mx: 1 });
  assert.ok(sim.byId('p').broken, 'plank'); assert.ok(a.hp < 4, 'person'); assert.ok(sim.byId('l').broken, 'lamp'); assert.ok(sim.creature.x > 15);
});
test('surge: needs energy and does nothing without a direction', () => {
  const sim = make({}); sim.creature.energy = 0.1; run(sim, 0.02, { surge: true, mx: 1 }); assert.ok(!saw(sim, 'surge'));
  const two = make({}); two.step({ mx: 0, my: 0, ax: two.creature.x, ay: two.creature.y, surge: true }); assert.ok(Number.isFinite(two.creature.vx));
});
test('dim: hides from arc lamps, drains, does not flicker when empty', () => {
  const arc = { type: 'lamp', kind: 'arc', id: 'arc', x: 9, y: 2, aim: Math.atan2(8, -4) }, lit = make({}, arc), hid = make({}, arc);
  run(lit, 1.2); assert.ok(saw(lit, 'hurt', (e) => e.kind === 'light')); assert.ok(lit.log.filter((e) => e.type === 'hurt').length < 9);
  run(hid, 0.2); hid.log = []; run(hid, 1.5, { dim: true }); assert.ok(hid.log.filter((e) => e.type === 'hurt').length < 3); assert.ok(hid.exposure() < 0.2);
  const sim = make({}); run(sim, 12, { dim: true }); assert.ok(sim.log.filter((e) => e.type === 'dim_off').length <= 2);
});
test('hum: shows the way to the exit, or to the goal, round walls and through doors', () => {
  const sim = make({ cells: [[15, 1, 1, 9, '#'], [25, 2, 1, 9, '#']] }, { type: 'exit', id: 'x', x: 37, y: 10 }, { type: 'mark', id: 'm', x: 3, y: 2 });
  run(sim, 0.1, { hum: true }); const end = sim.trail.at(-1); assert.ok(Math.hypot(end.x - 37, end.y - 10) < 1.2); assert.ok(sim.trail.length > 45 && sim.trail.length < 90, sim.trail.length + ' points');
  for (const p of sim.trail) assert.notEqual(sim.grid.at(Math.floor(p.x), Math.floor(p.y)), TILE.SOLID);
  act(sim, 'goal', 'm'); run(sim, 0.1); assert.ok(Math.hypot(sim.trail.at(-1).x - 3, sim.trail.at(-1).y - 2) < 1); act(sim, 'goal', null); run(sim, 0.1); assert.ok(sim.trail.at(-1).x > 35);
  run(sim, 9); assert.equal(sim.trail.length, 0);
});
test('hum: a big body is not sent through a pipe if there is another way', () => {
  const map = { h: 14, at: [5, 5], cells: [[1, 6, 38, 1, '#'], [12, 6, 1, 1, 'n'], [30, 6, 1, 1, '.']] }, exit = { type: 'exit', id: 'x', x: 10, y: 11 };
  const way = (mass) => { const sim = make({ ...map, mass }, exit); run(sim, 0.1, { hum: true }); return Math.max(...sim.trail.map((p) => p.x)); };
  assert.ok(way(3) < 14); assert.ok(way(8) > 29);
});
test('shed an egg, go away, come back for it', () => {
  const sim = make({}); run(sim, 0.05, { shed: true }); assert.equal(sim.creature.mass, 3); run(sim, 3); assert.equal(sim.creature.mass, 3, 'it was picked up at once');
  run(sim, 0.5, { mx: 1 }); run(sim, 1.5, { mx: -1 }, () => sim.creature.mass === 4); assert.equal(sim.creature.mass, 4); assert.ok(saw(sim, 'shed') && saw(sim, 'pickup', (e) => e.kind === 'egg'));
  const one = make({ mass: 1 }); run(one, 0.05, { shed: true }); assert.equal(one.creature.mass, 1);
});
test('a wound loses a light, the light can be caught again, or fades', () => {
  const hit = () => { const sim = make({}); sim.shots.push({ x: 8, y: sim.creature.y, vx: -40, vy: 0, kind: 'bullet', t: 0, from: 'x', dmg: 1 }); run(sim, 0.3); return sim; };
  const a = hit(); assert.equal(a.creature.mass, 3); assert.equal(a.pickups.length, 1); run(a, 5, () => { const p = a.pickups[0]; return p ? { mx: Math.sign(p.x - a.creature.x), my: Math.sign(p.y - a.creature.y) } : {}; }, () => a.creature.mass === 4); assert.equal(a.creature.mass, 4);
  const b = hit(); b.pickups[0].x = 30; run(b, 7); assert.equal(b.pickups.length, 0); assert.equal(b.creature.mass, 3);
});
test('nests heal to the floor every time, wake once, and save', () => {
  const sim = make({ mass: 3, floorMass: 3 }, { type: 'nest', id: 'n', x: 12, y: 10 }), cr = sim.creature; run(sim, 0.05, { shed: true }); run(sim, 1.5, { mx: 1 }, () => cr.mass === 3 && cr.x > 11.5);
  assert.equal(cr.mass, 3); assert.ok(saw(sim, 'nest_wake') && saw(sim, 'checkpoint')); assert.equal(sim.lastNest, 'n');
  sim.log = []; run(sim, 0.8, { mx: 1 }); run(sim, 0.05, { shed: true }); run(sim, 1.5, { mx: -1 }, () => cr.x < 12.5); assert.equal(cr.mass, 3); assert.ok(!saw(sim, 'nest_wake')); assert.ok(saw(sim, 'checkpoint'));
});

// ---- narrow and heavy ----

test('pipes: small enough passes, too big does not, growing inside is no trap', () => {
  const pipe = { cells: [[12, 1, 6, 10, '#'], [12, 10, 6, 1, 'n']] }, small = make({ ...pipe, mass: 4 }), big = make({ ...pipe, mass: 5 });
  run(small, 2, { mx: 1 }); assert.ok(small.creature.x > 19); run(big, 2, { mx: 1 }); assert.ok(big.creature.x < 12);
  const grown = make({ ...pipe, mass: 4 }, man('a', 25)); act(grown, 'host', 'a'); run(grown, 0.05, { cycle: true }); run(grown, 1, { mx: 1 }, (s) => s.creature.x > 14); grown.creature.mass = 4; act(grown, 'free', 'a'); assert.equal(grown.creature.mass, 5);
  run(grown, 1.5, { mx: 1 }); assert.ok(grown.creature.x > 19, 'trapped at ' + grown.creature.x); run(grown, 1.5, { mx: -1 }); assert.ok(grown.creature.x > 18);
});

// ---- props ----

test('stacked crates stay put and do not sink', () => {
  const sim = make({}, ...[0, 1, 2, 3].map((i) => prop('c' + i, 'crate', 12 + (i % 2) * 0.15, FLOOR - i * 0.94)), prop('side', 'crate', 13.2)); run(sim, 0.5); const was = sim.props.map((p) => [p.x, p.y]);
  run(sim, 8); sim.props.forEach((p, i) => { assert.ok(Math.hypot(p.x - was[i][0], p.y - was[i][1]) < 0.02, p.id + ' moved'); }); assert.ok(Math.abs(sim.byId('c0').y + 0.47 - FLOOR) < 0.01); assert.ok(sim.byId('c3').y < 8);
});
test('taking the bottom crate brings the pile down', () => {
  const sim = make({}, prop('low', 'crate', 9), prop('top', 'crate', 9, FLOOR - 0.94)), low = sim.byId('low'); run(sim, 0.4, { grab: true, ax: 9, ay: 10.8 }); assert.ok(low.held); run(sim, 1, { grab: true, ax: 5, ay: 8 }); assert.ok(sim.byId('top').y > 10.4);
});
test('two crates stop the crew, one only delays them', () => {
  const walk = (n) => { const sim = make({ at: [2, 2] }, man('a', 9), ...Array.from({ length: n }, (_, i) => prop('c' + i, 'crate', 12, FLOOR - i * 0.94)), { type: 'mark', id: 'm', x: 18, y: FLOOR }); act(sim, 'goto', 'a', 'm'); run(sim, 9); return sim.byId('a').x; };
  assert.ok(walk(1) > 17, 'one: ' + walk(1)); assert.ok(walk(2) < 12, 'two: ' + walk(2));
});
test('floating and sinking', () => {
  const sim = make({ h: 20, at: [3, 2], waters: [{ id: 'w', x0: 1, y0: 10, x1: 39, y1: 19, level: 10 }] }, prop('c', 'crate', 10, 9), prop('a', 'anchor', 20, 9)); run(sim, 6);
  const c = sim.byId('c'); assert.ok(Math.abs(c.y - 10.1) < 0.4 && Math.abs(c.vy) < 0.1, 'crate at ' + c.y); assert.ok(sim.byId('a').y > 18); assert.ok(saw(sim, 'splash'));
});
test('thrown things break lamps and glass, fuel explodes and sets off more', () => {
  const sim = make({ cells: [[20, 1, 1, 10, '#'], [20, 8, 1, 3, '.']] }, { type: 'lamp', kind: 'bulb', id: 'l', x: 14, y: 9 }, { type: 'door', kind: 'glass', id: 'g', x: 20.5, y: 9.5, w: 1, h: 3 }, prop('t', 'toolbox', 8), prop('f', 'fuel', 30), prop('f2', 'fuel', 32), man('a', 31)); const t = sim.byId('t');
  t.vx = 22; t.vy = -5; t.y = 10; run(sim, 1); assert.ok(sim.byId('l').broken, 'lamp'); assert.ok(sim.byId('g').broken, 'glass');
  sim.shots.push({ x: 27, y: 10.5, vx: 40, vy: 0, kind: 'bullet', t: 0, from: 'x', dmg: 0.4 }); run(sim, 0.3); assert.equal(sim.log.filter((e) => e.type === 'explode').length, 2); assert.ok(!sim.byId('a').alive);
});
test('a heavy thing dropped on people kills them, and cracks the suit', () => {
  const sim = make({ h: 14, at: [2, 12] }, prop('n', 'anchor', 20, 4, { heavy: true, hang: true }), man('a', 20, 13), man('s', 20.6, 13, { kind: 'suit' })); still(sim.byId('a')); still(sim.byId('s')); run(sim, 1); assert.ok(sim.byId('n').y < 5, 'fell by itself');
  act(sim, 'drop', 'n'); run(sim, 1.5); assert.ok(!sim.byId('a').alive); assert.ok(sim.byId('s').open && sim.byId('s').alive, 'suit'); assert.ok(sim.byId('n').y > 11);
});

// ---- movers and water ----

test('a lift carries people, crates and the resting body, up and down', () => {
  const sim = make({ h: 20, at: [11, 17.5], cells: [[1, 18, 9, 1, '#'], [15, 18, 24, 1, '#']] }, { type: 'mover', id: 'lift', x: 12.5, y: 18.5, w: 5, h: 1, to: 'up', speed: 3 }, { type: 'mark', id: 'up', x: 12.5, y: 8.5 }, man('a', 12.5, 18), prop('c', 'crate', 14, 18)), a = still(sim.byId('a'));
  run(sim, 0.5); act(sim, 'toggle', 'lift'); run(sim, 1); assert.ok(a.onGround); run(sim, 3.5); assert.ok(Math.abs(a.y - 8) < 0.1, 'person at ' + a.y); assert.ok(Math.abs(sim.byId('c').y - 7.53) < 0.1); assert.ok(sim.creature.y < 8.2, 'body at ' + sim.creature.y);
  act(sim, 'toggle', 'lift'); run(sim, 5); assert.ok(Math.abs(a.y - 18) < 0.1); assert.ok(!sim.byId('lift').on); assert.equal(a.hp, 2);
});
test('a lift pushes, bites and waits, but never traps or kills the body', () => {
  const sim = make({ h: 12, at: [12, 10.5], mass: 2, cells: [[8, 1, 1, 10, '#'], [16, 1, 1, 10, '#']] }, { type: 'mover', id: 'p', x: 12.5, y: 3, w: 7, h: 2, to: 'low', speed: 7, auto: true, pause: 0.3 }, { type: 'mark', id: 'low', x: 12.5, y: 9.9 });
  run(sim, 12, (s, i) => ({ mx: Math.sin(i * 0.1), my: Math.cos(i * 0.07) }), (s) => { const cr = s.creature, m = s.byId('p'); assert.ok(!s.grid.solid(Math.floor(cr.x), Math.floor(cr.y))); assert.ok(!(Math.abs(cr.x - m.x) < m.w / 2 - 0.1 && Math.abs(cr.y - m.y) < m.h / 2 - 0.1), 'inside the piston'); return false; });
  assert.ok(sim.creature.alive);
});
test('a piston shoves people aside and hurts them', () => {
  const sim = make({}, { type: 'mover', id: 'p', x: 12, y: 3, w: 2, h: 3, to: 'low', speed: 6, auto: true }, { type: 'mark', id: 'low', x: 12, y: 9.4 }, man('a', 12.3, FLOOR, { kind: 'guard', weapon: null })), a = still(sim.byId('a')); run(sim, 1.6); assert.ok(a.hp < 4); assert.ok(Math.abs(a.x - 12) > 1.2, 'x ' + a.x); assert.ok(boxFree(sim.wallSolid, a.x, a.y, a.w, a.h));
});
test('cargo rides on a hook until it is dropped', () => {
  const sim = make({ w: 60, at: [2, 10] }, { type: 'mover', id: 'hook', x: 10, y: 3, w: 1, h: 1, to: 'far', speed: 5 }, { type: 'mark', id: 'far', x: 30, y: 3 }, prop('c', 'crate', 10, 5, { hang: 'hook', heavy: true }));
  act(sim, 'on', 'hook'); run(sim, 5); const c = sim.byId('c'); assert.ok(Math.abs(c.x - 30) < 0.01 && c.y < 4.1); act(sim, 'drop', 'hook'); run(sim, 1.5); assert.ok(c.y > 10.4); assert.ok(saw(sim, 'shake'));
});
test('water: level, swimming body, floating people, live current', () => {
  const sim = make({ h: 20, at: [5, 17], waters: [{ id: 'w', x0: 1, y0: 1, x1: 39, y1: 19, level: 18.9 }] }, man('a', 12, 19)); act(sim, 'water', 'w', 8, 4); run(sim, 1); assert.ok(sim.waters[0].level < 17); run(sim, 4); assert.equal(sim.waters[0].level, 8); assert.ok(sim.creature.inWater); assert.ok(saw(sim, 'water'));
  run(sim, 0.7, { mx: 1 }); assert.ok(sim.creature.speed > 12); const a = sim.byId('a'), hp = a.hp; act(sim, 'shock', 'w', 1); run(sim, 1.2); assert.ok(a.hp < hp); assert.ok(saw(sim, 'hurt', (e) => e.kind === 'shock') && saw(sim, 'shock')); sim.log = []; run(sim, 1); assert.ok(!saw(sim, 'hurt'));
});

// ---- rules and actions ----

test('every condition', () => {
  const sim = make({}, { type: 'zone', id: 'z', x: 5, y: 10, w: 4, h: 4 }, { type: 'zone', id: 'y', x: 12, y: 10, w: 4, h: 4 }, man('a', 12), man('b', 20, FLOOR, { kind: 'cook' }), { type: 'lever', id: 'l', x: 6, y: 8 }, { type: 'door', kind: 'bulk', id: 'd', x: 30, y: 10, w: 1, h: 2 }, { type: 'lamp', kind: 'tube', id: 'm', x: 9, y: 1.5 }, { type: 'nest', id: 'n', x: 30, y: 3 });
  const is = (c, v) => assert.equal(testCondition(sim, c), v, c);
  is('zone:z', true); is('zone:y', false); is('zoneany:y', true); is('zonehost:y', false); is('held:a', false); is('threads>=1', false); is('flag:f', false); is('!flag:f', true); is('mass>=4', true); is('mass<=3', false); is('time>=5', false); is('eatencount>=1', false); is('used:l', false); is('open:d', false); is('dead:b', false); is('eaten:b', false); is('alldead:cook', false); is('broken:m', false); is('nest:n', false); is('has:thread', true); is('nonsense', false); is('zone:nobody', false);
  act(sim, 'host', 'a'); is('zonehost:y', true); is('held:a', true); is('threads>=1', true); is(['held:a', 'mass<=3'], true); act(sim, 'flag', 'f'); is('flag:f', true); act(sim, 'kill', 'b'); is('dead:b', true); is('alldead:cook', true); is('alldead:all', false); act(sim, 'break', 'm'); is('broken:m', true);
  act(sim, 'open', 'd'); run(sim, 1.5); is('open:d', true); act(sim, 'free', 'a'); run(sim, 0.4, { grab: true, ax: 6, ay: 8 }); is('used:l', true); run(sim, 5); is('time>=5', true); sim.stats.eaten = 1; is('eatencount>=1', true); sim.byId('b').gone = true; is('eaten:b', true); sim.byId('n').on = true; is('nest:n', true);
});
test('every action', () => {
  const sim = make({ spawns: { late: man('late', 0, 0, { at: 'm' }) } }, { type: 'door', kind: 'slide', id: 'd', x: 20, y: 10, w: 1, h: 2 }, { type: 'lamp', kind: 'tube', id: 'l1', x: 9, y: 1.5, circuit: 'pw' }, { type: 'steam', id: 's', x: 30, y: 10, dir: 'up', circuit: 'pw' }, { type: 'mark', id: 'm', x: 25, y: FLOOR }, man('a', 12), man('g', 14, FLOOR, { kind: 'guard' }), prop('c', 'crate', 16), { type: 'panel', id: 'p', x: 33, y: 9, circuit: 'pw' }), d = sim.byId('d');
  act(sim, 'open', 'd'); run(sim, 0.5); assert.equal(d.open, 1); act(sim, 'close', 'd'); run(sim, 0.5); assert.equal(d.open, 0); act(sim, 'toggle', 'd'); assert.equal(d.target, 1); act(sim, 'lock', 'd'); assert.ok(d.locked && !d.target); act(sim, 'unlock', 'd'); assert.ok(!d.locked); act(sim, 'break', 'd'); assert.ok(d.broken);
  act(sim, 'off', 'pw'); assert.ok(!sim.byId('l1').on && !sim.byId('s').enabled && !sim.byId('p').enabled); act(sim, 'on', 'pw'); assert.ok(sim.byId('l1').on && sim.byId('s').enabled && sim.byId('p').enabled); act(sim, 'toggle', 'pw'); assert.ok(!sim.byId('l1').on); act(sim, 'toggle', 'l1'); assert.ok(sim.byId('l1').on); act(sim, 'off', 'g'); assert.ok(!sim.byId('g').lampOn);
  for (const [name, ...args] of [['say', 'k'], ['bark', 'a', 'k'], ['intercom', 'k'], ['objective', 'k'], ['give', 'dim'], ['alarm', true], ['shake', 1], ['checkpoint'], ['music', 'q'], ['scene', 'k'], ['engine', false], ['thunder'], ['flag', 'x', 3]]) { act(sim, name, ...args); assert.ok(saw(sim, name), name); }
  assert.deepEqual([sim.objective, sim.alarm, sim.engine, sim.flags.x], ['k', true, false, 3]); act(sim, 'camera', 'm', 1.2, 0.2); assert.ok(sim.camera.override); run(sim, 0.4); assert.equal(sim.camera.override, null);
  act(sim, 'goto', 'a', 'm'); assert.equal(sim.byId('a').state, 'scripted'); act(sim, 'spawn', 'late'); assert.ok(sim.byId('late').x === 25 && sim.byId('late').y === FLOOR); act(sim, 'spawn', { type: 'prop', kind: 'crate', id: 'n', at: 'm' }); assert.ok(sim.byId('n')); act(sim, 'break', 'c'); assert.ok(sim.byId('c').broken);
  sim.run([['wait', 0.5], ['flag', 'later']]); assert.ok(!sim.flags.later); run(sim, 0.6); assert.ok(sim.flags.later); act(sim, 'wash', 'm'); assert.equal(sim.creature.x, 25); assert.equal(sim.creature.mass, 3); act(sim, 'kill', 'a'); assert.ok(!sim.byId('a').alive); act(sim, 'nonsense', 1); act(sim, 'open', 'nobody');
  act(sim, 'exit', 'next'); assert.deepEqual([sim.status, sim.exitTo], ['exit', 'next']);
});
test('rules fire once, or every time they become true', () => {
  const sim = make({ rules: [{ when: 'zone:z', do: [['flag', 'once', 1]] }, { when: 'zone:z', once: false, do: [['shake', 1]] }] }, { type: 'zone', id: 'z', x: 12, y: 10, w: 3, h: 4 });
  for (let i = 0; i < 3; i++) { run(sim, 1, { mx: 1 }); run(sim, 1.2, { mx: -1 }); } assert.equal(sim.log.filter((e) => e.type === 'flag').length, 1); assert.ok(sim.log.filter((e) => e.type === 'shake').length >= 3);
});

// ---- hazards, death, saving, options ----

test('steam and fire hurt whoever is in them', () => { for (const type of ['steam', 'flame']) { const sim = make({}, { type, id: 's', x: 5, y: 11, dir: 'up', len: 4, off: 0 }); run(sim, 1); assert.ok(saw(sim, 'hurt', (e) => e.kind === type)); } });
test('death, and back to the last nest with a fair start', () => {
  const sim = make({ mass: 1, floorMass: 3 }, { type: 'flame', id: 's', x: 12, y: 11, dir: 'up', len: 4, off: 0 }, man('a', 25)), cr = sim.creature; act(sim, 'kill', 'a'); act(sim, 'flag', 'x'); run(sim, 4, (s) => ({ mx: Math.sign(12 - s.creature.x) }), (s) => s.status === 'dead'); assert.equal(sim.status, 'dead'); assert.ok(!cr.alive);
  run(sim, 2); assert.equal(sim.status, 'play'); assert.ok(sim.byId('a').alive); assert.ok(!sim.flags.x); assert.equal(sim.creature.mass, 3); assert.equal(sim.stats.deaths, 1); assert.ok(saw(sim, 'death') && saw(sim, 'respawn'));
});
test('save and load through JSON gives the same world', () => {
  const build = () => make({ w: 60, mass: 5, rules: [{ when: 'zone:z', do: [['wait', 1], ['flag', 'late']] }], waters: [{ id: 'w', x0: 40, y0: 6, x1: 59, y1: 11, level: 9 }] }, { type: 'zone', id: 'z', x: 12, y: 10, w: 3, h: 4 }, man('a', 25, FLOOR, { kind: 'guard', job: 'patrol', patrol: ['m', 'k'] }), { type: 'mark', id: 'm', x: 20, y: FLOOR }, { type: 'mark', id: 'k', x: 32, y: FLOOR }, prop('c', 'crate', 30, 5), { type: 'lever', id: 'v', x: 14, y: 9, do: [['flag', 'pulled']] }, { type: 'mover', id: 'lift', x: 50, y: 4, w: 3, h: 1, to: 'n', auto: true }, { type: 'mark', id: 'n', x: 50, y: 8 }, { type: 'memory', id: 'mem', key: 'k', x: 35, y: 9 });
  const sim = build(); act(sim, 'host', 'a'); run(sim, 0.05, { cycle: true }); run(sim, 0.6, { mx: 1 }); act(sim, 'goal', 'm'); act(sim, 'spawn', { type: 'prop', kind: 'pot', id: 'extra', at: 'm' });
  const data = JSON.parse(JSON.stringify(sim.save())), other = build(); other.load(data); assert.equal(other.creature.mass, 5); assert.equal(other.hosts().length, 0); assert.ok(other.byId('extra')); assert.equal(other.goal, 'm'); assert.deepEqual([...other.map], [...sim.map]);
  sim.load(data); const again = JSON.stringify(sim.save()); assert.equal(again, JSON.stringify(other.save()));
  run(sim, 3, { mx: 0.4, ax: 20, ay: 5 }); run(other, 3, { mx: 0.4, ax: 20, ay: 5 }); assert.equal(JSON.stringify(sim.save()), JSON.stringify(other.save()), 'they drift apart'); assert.ok(other.flags.late);
  run(other, 0.8, (s) => ({ mx: Math.sign(14 - s.creature.x) })); run(other, 0.3, { grab: true, ax: 14, ay: 9 }); assert.ok(other.flags.pulled, 'levers forget what they do');
});
test('options: no damage, half damage, extra lights', () => {
  const shoot = (assist) => { const sim = make({ profile: { assist } }); for (let i = 0; i < 3; i++) { sim.shots.push({ x: 8, y: sim.creature.y, vx: -40, vy: 0, kind: 'bullet', t: 0, from: 'x', dmg: 0.7 }); run(sim, 0.5); } return 4 - sim.log.filter((e) => e.type === 'light_lose').length; };
  assert.equal(shoot({ noDamage: true }), 4); assert.equal(shoot({}), 2); assert.equal(shoot({ soft: true }), 3); assert.equal(make({ profile: { assist: { extraLights: true } } }).creature.mass, 6);
});
test('nothing breaks with odd input or odd entities', () => {
  const sim = make({}, { type: 'what', id: 'w', x: 3, y: 3 }, prop('u', 'unheard', 9), { type: 'lamp', kind: 'odd', id: 'o', x: 9, y: 3 }, man('q', 12, FLOOR, { kind: 'odd' }));
  sim.step({}); sim.step(undefined); run(sim, 2, { mx: 5, my: -5, grab: true, thread: true, surge: true, ax: 9, ay: 10 }); assert.ok(Number.isFinite(sim.creature.x + sim.creature.y));
});

// ---- second round ----

const bullet = (sim, dmg = 1) => { sim.shots.push({ x: sim.creature.x + 3, y: sim.creature.y, vx: -40, vy: 0, kind: 'bullet', t: 0, from: 'x', dmg }); };
test('everybody has a last thought, the dead are cold, the suit is worth two', () => {
  const taste = (more, dead) => { const sim = make({}, man('a', 7, FLOOR, more)), a = still(sim.byId('a')); if (dead) act(sim, 'kill', 'a'); run(sim, 0.4, () => ({ grab: true, ...at(a, -0.5) })); run(sim, 3, (s) => ({ grab: true, ax: s.creature.x, ay: s.creature.y }), () => a.gone); return [sim.log.find((e) => e.type === 'say')?.key, sim.creature.mass]; };
  assert.deepEqual(taste({}), ['taken.hand', 5]); assert.deepEqual(taste({}, true), ['taken.cold', 5]); assert.deepEqual(taste({ voice: 'taken.ewan' }, true), ['taken.ewan', 5]);
  const sim = make({}, man('s', 8, FLOOR, { kind: 'suit' })), s = still(sim.byId('s')); s.open = true; run(sim, 0.4, () => ({ grab: true, ...at(s, -1) })); assert.equal(sim.creature.grab?.id, 's'); run(sim, 4, (q) => ({ grab: true, ax: q.creature.x, ay: q.creature.y }), () => s.gone); assert.equal(sim.creature.mass, 6);
});
test('explosions and shots hurt the ROV', () => {
  const sim = make({ h: 14, waters: [{ id: 'w', x0: 1, y0: 2, x1: 39, y1: 13, level: 2 }] }, { type: 'rov', id: 'r', x: 20, y: 8 }), r = sim.byId('r'), hp = r.hp;
  sim.shots.push({ x: 17, y: r.y, vx: 40, vy: 0, kind: 'bullet', t: 0, from: 'x', dmg: 0.5 }); run(sim, 0.2); assert.ok(r.hp < hp); sim.add({ type: 'prop', kind: 'fuel', id: 'f', x: r.x + 1, y: r.y + 1 }); act(sim, 'break', 'f'); assert.ok(r.broken);
});
test('what is carried from deck to deck: at most two lights more, and the voices', () => {
  const start = (mass, more = {}) => make({ mass: 5, profile: { mass, ...more } }).creature; assert.equal(start(12).mass, 7); assert.equal(start(6).mass, 6); assert.equal(start(1).mass, 5);
  assert.deepEqual(start(12, { stats: { names: ['Ann', 'Bo'] } }).lights.slice(0, 3).map((l) => l.who), ['Bo', 'Ann', null]);
});
test('a lost light flies, and waits until the hurting stops', () => {
  const sim = make({ mass: 5 }, { type: 'flame', id: 'f', x: 5, y: 11, dir: 'up', len: 4, off: 0 }); run(sim, 2.5); assert.ok(sim.creature.mass <= 2 || !sim.creature.alive, 'fire was free: ' + sim.creature.mass); assert.ok(!saw(sim, 'pickup'));
  const two = make({}); bullet(two); run(two, 0.4); let far = 0; run(two, 0.8, {}, () => { const p = two.pickups[0]; if (p) far = Math.max(far, Math.hypot(p.x - two.creature.x, p.y - two.creature.y)); return false; }); assert.ok(far > 1.8, 'only ' + far); assert.ok(!saw(two, 'pickup'));
});
test('a swung body hurts the same person once in half a second', () => {
  const sim = make({ mass: 8 }, man('a', 8, FLOOR, { kind: 'burner', weapon: null }), man('b', 9, FLOOR, { kind: 'burner', weapon: null })), a = still(sim.byId('a')), b = still(sim.byId('b')); a.tank = b.tank = 0; a.hp = b.hp = 99;
  run(sim, 0.3, () => ({ grab: true, ...at(a, -1) })); sim.log = []; run(sim, 0.45, (s, i) => ({ grab: true, ax: b.x + (i % 8 < 4 ? 2 : -2), ay: 9.8 })); assert.ok(sim.log.filter((e) => e.type === 'hit' && e.id === 'b' && e.kind === 'hit').length <= 1);
});
test('release from the body lets the last mind go', () => {
  const sim = make({ mass: 6 }, man('a', 9), man('b', 13)); act(sim, 'host', 'b'); run(sim, 0.1); act(sim, 'host', 'a'); run(sim, 0.05, { cycle: true }); while (sim.control.mode !== 'body') { run(sim, 0.05); run(sim, 0.05, { cycle: true }); }
  run(sim, 0.05, { release: true }); assert.deepEqual([sim.byId('a').host, sim.byId('b').host], [false, true]); run(sim, 0.05); run(sim, 0.05, { release: true }); assert.equal(sim.hosts().length, 0); assert.equal(sim.creature.mass, 6);
});
test('a mind gives back the very light it was lent', () => {
  const sim = make({}, man('a', 9)), l = sim.creature.lights.at(-1); Object.assign(l, { who: 'Ann', hue: 0.77, seed: 0.33 }); act(sim, 'host', 'a'); assert.ok(!sim.creature.lights.some((q) => q.who === 'Ann')); act(sim, 'free', 'a');
  const b = sim.creature.lights.at(-1); assert.deepEqual([b.who, b.hue, b.seed], ['Ann', 0.77, 0.33]);
  act(sim, 'host', 'a'); act(sim, 'kill', 'a'); run(sim, 4, (s) => ({ mx: Math.sign(9 - s.creature.x) * 0.5 }), () => sim.creature.mass === 4); assert.equal(sim.creature.lights.at(-1).who, 'Ann', 'through a death too');
});
test('torn out of a mind: the event says why, and the stick rests for a moment', () => {
  const sim = make({ w: 80 }, man('a', 9)), a = sim.byId('a'); act(sim, 'host', 'a'); act(sim, 'kill', 'a'); assert.ok(saw(sim, 'thread_snap', (e) => e.why === 'died' && e.driven)); const x = sim.creature.x; run(sim, 0.25, { mx: 1 }); assert.ok(Math.abs(sim.creature.x - x) < 0.2); run(sim, 0.6, { mx: 1 }); assert.ok(sim.creature.x > x + 2);
  const two = make({ w: 80 }, man('a', 9)); act(two, 'host', 'a'); two.byId('a').x = 60; run(two, 0.05); assert.ok(saw(two, 'thread_snap', (e) => e.why === 'leash'));
});
test('the aim is on the creature, calm people never call out, arc lamps burn', () => {
  const sim = make({ at: [18, 9] }, man('a', 20, FLOOR, { calm: true, face: -1 }), { type: 'lamp', kind: 'tube', id: 'l', x: 19, y: 1.5, r: 20 }); run(sim, 3, { ax: 11, ay: 7 }); assert.deepEqual([sim.creature.ax, sim.creature.ay], [11, 7]); act(sim, 'kill', 'nobody'); sim.witness(sim.byId('a')); run(sim, 0.3, () => ({ grab: true, ...at(sim.byId('a'), -1) })); run(sim, 1.5); assert.ok(!saw(sim, 'spotted'));
  const lit = make({ mass: 8 }, { type: 'lamp', kind: 'arc', id: 'arc', x: 5, y: 1.5, aim: Math.PI / 2 }); run(lit, 2.2); const sum = lit.log.filter((e) => e.type === 'hurt').reduce((a, e) => a + e.amount, 0); assert.ok(sum > 1.6 && sum < 3.4, sum + ' in two seconds');
});
test('running for their life, nobody jumps down four floors', () => {
  const cells = [[1, 7, 20, 1, '#']], sim = make({ cells, at: [12, 5] }, man('a', 18, 7)); const a = sim.byId('a'); sim.lamps.length = 0; a.lastSeen = { x: 12, y: 5 }; a.state = 'flee'; run(sim, 3); assert.ok(a.hp === 2);
});
test('off a ladder with the feet a hair low, and a plan from the top of a pile', () => {
  const sim = make({ cells: [[10, 7, 1, 4, 'H'], [11, 7, 8, 1, '=']] }, man('a', 10.5, 7.12)), a = sim.byId('a'); act(sim, 'host', 'a'); a.y = 7.12; run(sim, 1, { mx: 1 }); assert.ok(a.x > 12 && Math.abs(a.y - 7) < 0.05, `at ${a.x}, ${a.y}`);
  const pile = make({ at: [2, 2] }, prop('c', 'crate', 9), prop('d', 'crate', 9, FLOOR - 0.94), man('b', 9, FLOOR - 1.9), { type: 'mark', id: 'm', x: 20, y: FLOOR }), b = pile.byId('b'); run(pile, 0.5); act(pile, 'goto', 'b', 'm'); run(pile, 6); assert.ok(b.x > 18, 'stays on the pile at ' + b.x);
});
test('a checkpoint in a rule waits for a quiet moment and forgets nothing', () => {
  const sim = make({ rules: [{ when: 'zone:z', do: [['flag', 'one'], ['checkpoint'], ['say', 'x'], ['flag', 'two']] }] }, { type: 'zone', id: 'z', x: 12, y: 10, w: 4, h: 4 }); sim.creature.seen = 1;
  run(sim, 0.7, { mx: 1 }); assert.ok(!saw(sim, 'checkpoint')); run(sim, 4); assert.ok(saw(sim, 'checkpoint')); assert.ok(sim.flags.two); sim.respawn(); sim.log = []; run(sim, 1); assert.ok(sim.flags.one && sim.flags.two); assert.ok(!saw(sim, 'say'), 'said twice');
});
test('a checkpoint can name the place to wake up in, and a bad place is given up after three quick deaths', () => {
  const sim = make({ mass: 1, floorMass: 1 }, { type: 'mark', id: 'm', x: 20, y: 9 }, { type: 'flame', id: 'f', x: 20, y: 11, dir: 'up', len: 6, off: 0 }, man('g', 34, FLOOR, { kind: 'guard' })); const g = sim.byId('g'); g.state = 'attack'; g.lastSeen = { x: 5, y: 9 }; const x = sim.creature.x; act(sim, 'checkpoint', 'm');
  sim.respawn(); assert.ok(Math.abs(sim.creature.x - 20) < 0.1); assert.equal(sim.byId('g').state, 'return'); run(sim, 40, {}, (s) => Math.abs(s.creature.x - x) < 1); assert.ok(Math.abs(sim.creature.x - x) < 1, 'still at ' + sim.creature.x); assert.ok(sim.stats.deaths <= 4);
});
test('option: a slower crew', () => {
  const far = (slowCrew) => { const sim = make({ at: [2, 2], profile: { assist: { slowCrew } } }, man('a', 9), { type: 'mark', id: 'm', x: 36, y: FLOOR }); act(sim, 'goto', 'a', 'm'); run(sim, 6); return sim.byId('a').x - 9; }; assert.ok(far(true) < far(false) * 0.8);
});

test('feast: three quick meals, or one with no room left', () => {
  const meal = (sim, id) => { sim.creature.eating = { id, k: 0.99 }; sim.byId(id).held = true; run(sim, 0.1); };
  const sim = make({ mass: 3, w: 60 }, man('a', 6), man('b', 7), man('c', 8), man('d', 9), { type: 'lamp', kind: 'tube', id: 'l', x: 8, y: 6 }), cr = sim.creature;
  for (const id of 'abcd') still(sim.byId(id));
  meal(sim, 'a'); meal(sim, 'b'); assert.ok(!cr.feast); meal(sim, 'c'); assert.ok(cr.feast > 7.8, 'the third starts it'); assert.ok(saw(sim, 'feast', (e) => e.start));
  run(sim, 1); assert.ok(sim.byId('l').taken > 0.9, 'lamps turn cold');
  sim.checkpoint(true); const left = cr.feast; run(sim, 2); sim.load(JSON.parse(JSON.stringify(sim.saved))); assert.ok(Math.abs(sim.creature.feast - left) < 0.05, 'kept in a save');
  run(sim, 8); assert.equal(sim.creature.feast, 0); assert.ok(saw(sim, 'feast_end'));
  const full = make({ mass: 5, maxMass: 5 }, man('a', 6), man('b', 7)); still(full.byId('a')); still(full.byId('b')); meal(full, 'a'); assert.ok(full.creature.feast > 3.8 && full.creature.feast <= 4); meal(full, 'b'); assert.ok(full.creature.feast > 7.5, 'and every meal adds to it');
});

test('a lamp torn down over a puddle makes it live', () => {
  const more = { waters: [{ id: 'p', x0: 12, y0: 10, x1: 17, y1: 11, level: 10.5 }] }, lamp = { type: 'lamp', kind: 'tube', id: 'l', x: 14, y: 4 };
  const sim = make(more, man('g', 14, FLOOR, { kind: 'guard', job: 'guard' }), lamp); act(sim, 'break', 'l'); assert.ok(sim.byId('p').shock > 2); run(sim, 2.5); assert.ok(!sim.byId('g').alive);
  const wet = make({ ...more, at: [14, 10.4] }, lamp), n = wet.creature.mass; wet.creature.y = 10.55; act(wet, 'break', 'l'); run(wet, 1.5, { my: 1 }); assert.ok(wet.creature.mass < n, 'and costs lights');
});

test('a full throw into a wall winds whoever survives it', () => {
  const sim = make({}, man('g', 34, 6, { kind: 'guard' })), g = sim.byId('g'); Object.assign(g, { hp: 9, thrown: true, held: true, flight: 0, vx: 20, vy: -4 }); run(sim, 1.6); assert.ok(g.alive && !g.held && g.stun > 1.2, 'stun ' + g.stun);
});

test('pairs of hands move the door they pull at', () => {
  const st = (i) => ({ type: 'zone', id: 's' + i, station: 'pull', x: 10 + i * 6, y: 9, w: 2, h: 4 }), sim = make({ w: 60, pulls: { pull: 'd' }, unlock: [...ALL, 'allhands'] }, st(0), st(1), st(2), { type: 'door', kind: 'bulk', id: 'd', x: 50.5, y: 9, w: 1, h: 4 }, man('a', 8), { type: 'exit', id: 'x', x: 58, y: 2 });
  sim.takeHost(sim.byId('a')); run(sim, 5); const o = sim.byId('d').open; assert.ok(o > 0.1 && o < 0.6, 'open ' + o); assert.ok(saw(sim, 'haul'));
});

test('speed: a crowded level', () => {
  const crowd = [...Array.from({ length: 25 }, (_, i) => man('h' + i, 6 + i * 5, 49, { kind: i % 4 ? 'hand' : 'guard', job: i % 3 ? 'work' : 'patrol', patrol: ['m1', 'm2'] })), ...Array.from({ length: 40 }, (_, i) => prop('p' + i, i % 3 ? 'crate' : 'pot', 8 + i * 3, 49)), ...Array.from({ length: 30 }, (_, i) => ({ type: 'lamp', kind: 'tube', id: 'l' + i, x: 4 + i * 4.4, y: 42 })), { type: 'mark', id: 'm1', x: 20, y: 49 }, { type: 'mark', id: 'm2', x: 110, y: 49 }, { type: 'exit', id: 'x', x: 137, y: 3 }];
  const sim = make({ w: 140, h: 50, mass: 10, at: [70, 45] }, ...crowd); run(sim, 1); const batches = [];
  for (let b = 0; b < 30; b++) { const t0 = performance.now(); for (let k = 0; k < 60; k++) { const i = b * 60 + k; sim.step({ mx: Math.sin(i / 50), my: Math.cos(i / 31) * 0.5, ax: sim.creature.x + 4, ay: sim.creature.y, grab: i % 90 < 60, hum: i % 300 === 0 }); } batches.push((performance.now() - t0) / 60); }
  const mean = batches.sort((a, b) => a - b)[8]; // others may be using this machine: take a quiet second, and allow twice the 0.5 ms it should be
  const best = (fn) => Math.min(...Array.from({ length: 12 }, () => { const s0 = performance.now(); for (let i = 0; i < 5; i++) fn(); return (performance.now() - s0) / 5; })), save = best(() => sim.checkpoint(true)), load = best(() => sim.load(sim.saved));
  console.log(`     step ${mean.toFixed(3)} ms (slowest second ${batches[29].toFixed(2)}), save ${save.toFixed(2)} ms, load ${load.toFixed(2)} ms`); assert.ok(mean < 1, mean + ' ms a step'); assert.ok(save < 3 && load < 3);
});

let failed = 0; const only = process.argv[2], start = performance.now();
for (const [name, fn] of tests) {
  if (only && !name.includes(only)) continue;
  try { fn(); console.log('ok   ' + name); } catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + (e.stack || e).split('\n').filter((l) => !l.includes('node:')).slice(0, 5).join('\n     ')); }
}
console.log(`${failed ? failed + ' failed' : 'all passed'} in ${((performance.now() - start) / 1000).toFixed(1)} s`);
process.exit(failed ? 1 : 0);
