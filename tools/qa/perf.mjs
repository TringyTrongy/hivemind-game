// The slowest single steps of a deck. The sim is deterministic, so the same inputs are played three times and only the fastest of the three
// counts for each tick: what other programs do on this machine drops out. node tools/qa/perf.mjs <level> [--hum]
import { Player, walks, createSim, level } from './lib.mjs';
const id = process.argv[2], hum = process.argv.includes('--hum'), POWERS = ['thread', 'surge', 'dim', 'chorus'];
for (const [way, list] of Object.entries(await walks(id))) {
  const p = new Player(id, { profile: { powers: POWERS } }), rec = []; const st = p.step.bind(p); let n = 0;
  p.step = (i) => { i = { ...i }; if (hum && ++n % 90 < 4) i.hum = true; rec.push(i); st(i); };
  p.play(list);
  const best = new Float64Array(rec.length).fill(1e9), what = [];
  for (let k = 0; k < 4; k++) { const sim = createSim(level(id), { seed: 7, profile: { powers: POWERS } }); for (let i = 0; i < rec.length; i++) { const t = performance.now(); sim.step(rec[i]); const ms = performance.now() - t; if (ms < best[i]) best[i] = ms; if (k === 0) what[i] = [...new Set(sim.events.map((e) => e.type))].join(','); } }
  const order = [...best.keys()].sort((a, b) => best[b] - best[a]), mean = best.reduce((a, b) => a + b, 0) / best.length;
  console.log(`${id} ${way}: ${rec.length} steps, mean ${mean.toFixed(3)} ms, over 5 ms: ${best.filter((v) => v > 5).length}, over 1.5 ms: ${best.filter((v) => v > 1.5).length}. Worst: ${order.slice(0, 5).map((i) => `${best[i].toFixed(1)} ms at ${(i / 60).toFixed(1)} s [${what[i].slice(0, 40)}]`).join('; ')}`);
}
