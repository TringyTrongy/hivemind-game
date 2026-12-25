// Is every checkpoint a safe place to wake up? At each one it makes a copy, as Continue does, and sits still in it for 20 s.
// node tools/qa/nests.mjs <level> [seeds]
import { Player, reload, walks, level, DT } from './lib.mjs';
import { Explorer } from './explore.mjs';
const id = process.argv[2], seeds = +process.argv[3] || 0, t0 = performance.now(), seen = new Map();
const POWERS = { tank: [], quarters: [], engine: ['thread'], hold: ['thread', 'surge'], weather: ['thread', 'surge', 'dim'], bridge: ['thread', 'surge', 'dim', 'chorus'], moonpool: ['thread', 'surge', 'dim', 'chorus'] };
function sit(sim, how) {
  const s = reload(sim), near = s.nests.find((n) => Math.hypot(n.x - s.creature.x, n.y - s.creature.y) < 2.5), nest = near ? near.id : s.tick < 5 ? 'start' : `no nest, (${Math.round(s.creature.x / 3) * 3}, ${Math.round(s.creature.y / 3) * 3})`; let hurt = 0; const by = {};
  for (let t = 0; t < 20 && s.status === 'play'; t += DT) { s.step({ mx: 0, my: 0, ax: s.creature.x + 1, ay: s.creature.y }); for (const e of s.events) if (e.type === 'hurt') { hurt += e.amount; by[e.kind] = (by[e.kind] || 0) + e.amount; } }
  const r = seen.get(nest) || { n: 0, hurt: 0, dead: 0, by: {}, how: '' }; r.n++; r.hurt = Math.max(r.hurt, hurt); if (s.status === 'dead') { r.dead++; r.how = r.how || `${how}, dies ${(s.t - sim.saved.t).toFixed(1)} s after Continue`; } Object.assign(r.by, by); seen.set(nest, r);
}
const spy = (p, how) => { const st = p.step.bind(p); p.step = (i) => { st(i); if (p.sim.events.some((e) => e.type === 'checkpoint')) sit(p.sim, how + ' at ' + p.sim.t.toFixed(1) + ' s'); }; };
for (const [way, list] of Object.entries(await walks(id))) { const p = new Player(id, { profile: { powers: POWERS[id] } }); spy(p, way); p.play(list); }
for (let seed = 1; seed <= seeds && performance.now() - t0 < 40000; seed++) { const x = new Explorer(id, 100 + seed); spy(x.p, 'explorer ' + (100 + seed)); while (x.sim.t < 200 && x.sim.status === 'play' && performance.now() - t0 < 45000) x.play(); }
for (const [n, r] of seen) console.log(`${id} ${n}: ${r.n} visits, most harm while sitting still ${r.hurt.toFixed(1)} ${JSON.stringify(r.by).replace(/(\.\d)\d+/g, '$1')}${r.dead ? `  DIED ${r.dead} TIMES (${r.how})` : ''}`);
