// Plays the test room and every level with noisy input and checks that nothing breaks or leaves the world.
// node tools/smoke.mjs [seconds per run]
import { createSim } from '../src/sim/sim.js';
import { moveBody } from '../src/sim/creature.js';
import { LEVELS } from '../src/levels/index.js';
import testRoom from '../src/levels/test.js';
import { makeRng } from '../src/sim/rng.js';

const seconds = +process.argv[2] || 30, BUTTONS = { grab: 0.5, thread: 0.3, surge: 0.2, dim: 0.1, hum: 0.1, use: 0.2, fire: 0.3, cycle: 0.1, release: 0.1, all: 0.1, shed: 0.03 };

function noise(sim, rng) {
  const cr = sim.creature, prey = rng() < 0.4 && sim.humans.length ? rng.pick(sim.humans) : null, input = { mx: rng.range(-1, 1), my: rng.range(-1, 1) };
  input.ax = prey ? prey.x : cr.x + rng.range(-6, 6); input.ay = prey ? prey.y - 1 : cr.y + rng.range(-4, 4);
  for (const b in BUTTONS) input[b] = rng() < BUTTONS[b];
  return input;
}

// Every so often the body wakes up somewhere else, or no run would see much of a deck.
function wander(sim, rng) {
  for (let n = 0; n < 200; n++) {
    const c = Math.floor(rng.range(1, sim.grid.w - 1)), r = Math.floor(rng.range(1, sim.grid.h - 1));
    if (sim.creatureSolid(c, r) || sim.control.mode !== 'body' || sim.creature.grab || sim.creature.eating || !sim.creature.alive || sim.playAs) continue;
    return moveBody(sim, c + 0.5, r + 0.5);
  }
}

function check(sim, i) {
  const c = sim.creature, fail = (why) => { throw new Error(`${why} at step ${i}, body (${c.x.toFixed(2)}, ${c.y.toFixed(2)})`); };
  if (![c.x, c.y, c.vx, c.vy].every(Number.isFinite) || c.nodes.some((n) => !Number.isFinite(n.x + n.y + n.vx + n.vy))) fail('not a number');
  if (sim.grid.solid(Math.floor(c.x), Math.floor(c.y)) && !sim.playAs) fail('in a wall');
  if (c.mass !== c.lights.length || c.mass < (c.alive ? 1 : 0)) fail(`mass ${c.mass}, lights ${c.lights.length}`);
  if (c.spent !== sim.hosts().filter((h) => h.lent).length) fail(`spent ${c.spent}, hosts ${sim.hosts().length}`);
  if (sim.control.id && !sim.playAs && !sim.byId(sim.control.id)?.host) fail('controls nobody');
  for (const h of sim.humans) {
    if (!Number.isFinite(h.x + h.y + h.vx + h.vy)) fail(h.id + ' is nowhere');
    if (h.held && !h.thrown && !h.gone && c.grab?.id !== h.id && c.eating?.id !== h.id) fail(h.id + ' is held by nobody');
  }
  for (const p of sim.props) { if (!Number.isFinite(p.x + p.y)) fail(p.id + ' is nowhere'); if (p.held && c.grab?.id !== p.id) fail(p.id + ' is held by nobody'); }
}

let bad = 0;
for (const def of [testRoom, ...LEVELS.filter((l) => l.id !== 'test')]) {
  const total = { steps: 0, ms: 0, eaten: 0, killed: 0, threaded: 0, deaths: 0 };
  try {
    for (let seed = 1; seed <= (def === testRoom ? 10 : 3); seed++) {
      const sim = createSim(def, { seed, profile: { powers: ['thread', 'surge', 'dim', 'chorus'] } }), rng = makeRng(seed * 99), t0 = performance.now();
      let input = {};
      for (let i = 0; i < seconds * 60 && sim.status !== 'exit'; i++) {
        if (i % 300 === 0) wander(sim, rng);
        if (i % 25 === 0) input = noise(sim, rng);
        sim.step(input); check(sim, i); total.steps++;
      }
      total.ms += performance.now() - t0;
      for (const k of ['eaten', 'killed', 'threaded', 'deaths']) total[k] += sim.stats[k];
    }
    console.log(`ok   ${def.id.padEnd(9)} ${(total.ms / total.steps).toFixed(3)} ms/step  eaten ${total.eaten}  killed ${total.killed}  threaded ${total.threaded}  deaths ${total.deaths}`);
  } catch (e) { bad++; console.log(`FAIL ${def.id}: ${e.stack.split('\n').slice(0, 4).join('\n     ')}`); }
}
process.exit(bad ? 1 : 0);
