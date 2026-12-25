// Adds up what all explorers of a deck have seen (shots/qa/<level>-*.json) against what validate.mjs says can be reached.
// node tools/qa/coverage.mjs [folder] [-v]
import { readdirSync, readFileSync } from 'node:fs';
import { LEVELS, createSim } from './lib.mjs';
import { validate } from '../validate.mjs';
const dir = process.argv[2] && process.argv[2] !== '-v' ? process.argv[2] : 'shots/qa', verbose = process.argv.includes('-v');
console.log('deck       runs out cont. time    deaths  cells        doors    devices  rules    never');
for (const def of LEVELS) {
  if (def.playAs || def.id === 'test') continue;
  const runs = readdirSync(dir).filter((f) => f.startsWith(def.id + '-') && f.endsWith('.json')).flatMap((f) => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')));
  if (!runs.length) continue;
  const v = validate(def), g = v.sim.grid, seen = new Set(runs.flatMap((r) => r.seen)), doors = new Set(runs.flatMap((r) => r.doors)), used = new Set(runs.flatMap((r) => r.used)), rules = new Set(runs.flatMap((r) => r.rules));
  let can = 0, got = 0; const lost = [];
  for (let r = 0; r < g.h; r++) for (let c = 0; c < g.w; c++) if (!g.solid(c, r) && g.backAt(c, r) !== 1 && v.run.at(c + 0.5, r + 0.5)) { // open sky does not count
can++; if (seen.has(r * g.w + c)) got++; else lost.push([c, r]); }
  const D = v.sim.doors.map((d) => d.id), U = v.sim.devices.map((d) => d.id), full = runs.filter((r) => !/out of time/.test(r.fail || ''));
  const never = [...D.filter((d) => !doors.has(d)), ...U.filter((d) => !used.has(d))];
  console.log(`${def.id.padEnd(10)} ${String(full.length).padStart(3)} ${String(full.filter((r) => r.out).length).padStart(3)} ${String(runs.reduce((a, r) => a + r.loads, 0)).padStart(4)} ${String(Math.round(runs.reduce((a, r) => a + r.t, 0) / 60)).padStart(4)} min ${String(runs.reduce((a, r) => a + r.deaths.length, 0)).padStart(4)}  ${got}/${can} ${(100 * got / can).toFixed(0)}%  ${D.filter((d) => doors.has(d)).length}/${D.length}  ${U.filter((d) => used.has(d)).length}/${U.length}  ${rules.size}/${def.rules.length}  ${never.join(' ') || '-'}`);
  if (!verbose) continue;
  const boxes = []; for (const [c, r] of lost) { const b = boxes.find((q) => c >= q[0] - 1 && c <= q[2] + 1 && r >= q[1] - 1 && r <= q[3] + 1); if (b) { b[0] = Math.min(b[0], c); b[1] = Math.min(b[1], r); b[2] = Math.max(b[2], c); b[3] = Math.max(b[3], r); b[4]++; } else boxes.push([c, r, c, r, 1]); }
  console.log('    not seen: ' + boxes.filter((b) => b[4] > 3).sort((a, b) => b[4] - a[4]).slice(0, 8).map((b) => `(${b[0]},${b[1]})-(${b[2]},${b[3]}) ${b[4]}`).join('  '));
  console.log('    rules never fired: ' + def.rules.map((r, i) => (rules.has(i) ? '' : [r.when].flat().join('+'))).filter(Boolean).join(' | '));
  const at = {}; for (const r of runs) for (const d of r.deaths) { const k = `(${Math.round(d[1] / 8) * 8},${Math.round(d[2] / 8) * 8})`; at[k] = (at[k] || 0) + 1; }
  console.log('    deaths near: ' + Object.entries(at).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, n]) => k + ' ' + n).join(', ') + '   goals at the exit: ' + JSON.stringify(full.filter((r) => r.out).reduce((m, r) => ({ ...m, [r.goal]: (m[r.goal] || 0) + 1 }), {})));
}
