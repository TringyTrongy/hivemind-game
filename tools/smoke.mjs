// Runs the test room with noisy input and checks that nothing breaks or leaves the world.
import { createSim } from '../src/sim/sim.js';
import def from '../src/levels/test.js';
import { makeRng } from '../src/sim/rng.js';
for (let seed = 1; seed <= 12; seed++) {
  const sim = createSim(def, { seed }), rng = makeRng(seed * 99), n = 60 * 40, counts = {};
  let inp = {}, t0 = performance.now();
  for (let i = 0; i < n; i++) {
    if (i % 25 === 0) inp = { mx: rng.range(-1, 1), my: rng.range(-1, 1), ax: sim.creature.x + rng.range(-6, 6), ay: sim.creature.y + rng.range(-4, 4), grab: rng() < 0.5, thread: rng() < 0.3, surge: rng() < 0.2, dim: rng() < 0.1, hum: rng() < 0.1, use: rng() < 0.2, fire: rng() < 0.3, cycle: rng() < 0.1, release: rng() < 0.1, all: rng() < 0.1 };
    sim.step(inp);
    for (const e of sim.events) counts[e.type] = (counts[e.type] || 0) + 1;
    const c = sim.creature;
    if (![c.x, c.y, c.vx, c.vy, ...c.nodes.flatMap((q) => [q.x, q.y])].every(Number.isFinite)) throw new Error('NaN at ' + i);
    if (sim.grid.solid(Math.floor(c.x), Math.floor(c.y))) throw new Error('in a wall at ' + i + ' ' + c.x + ',' + c.y);
    if (c.mass + c.spent !== c.lights.length + c.spent || c.mass < 0) throw new Error('mass mismatch');
  }
  console.log(seed, sim.status, 'mass', sim.creature.mass, 'eaten', sim.stats.eaten, 'killed', sim.stats.killed, 'deaths', sim.stats.deaths, ((performance.now() - t0) / n).toFixed(3) + ' ms/step', seed === 1 ? JSON.stringify(counts) : '');
}
