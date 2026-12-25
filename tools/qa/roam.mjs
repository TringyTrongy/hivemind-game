// Where does the body get caught? Opens everything, takes the people away, then sends the body to random cells and lists the places where it stops getting nearer.
// node tools/qa/roam.mjs <level> [mass] [seed]
import { Player, Watch, level, DT } from './lib.mjs';
import { creaturePath } from '../bot.mjs';
import { makeRng } from '../../src/sim/rng.js';
const id = process.argv[2], mass = +process.argv[3] || 6, seed = +process.argv[4] || 1, rng = makeRng(seed * 101), watch = new Watch(), p = new Player(id, { profile: { powers: ['thread', 'surge', 'dim'] }, watch }), s = p.sim, t0 = performance.now();
s.assist.noDamage = true; for (const h of s.humans) { h.alive = false; h.gone = true; } s.rules = s.rules.filter((r) => !JSON.stringify(r.do).includes('"exit"')); s.zones = s.zones.filter((z) => z.type !== 'exit');
for (const d of s.doors) { d.broken = true; d.open = 1; } s.refreshDoors(); for (const z of s.hazards) z.enabled = false;
const { setMass } = await import('../../src/sim/creature.js'); setMass(s, s.creature, mass);
const stuck = new Map(); let n = 0, ok = 0; const w = s.grid.w;
while (performance.now() - t0 < 45000 && n < 400) {
  if (s.status !== 'play') { stuck.set('status ' + s.status, 1); break; }
  const cells = [...creaturePath(s, () => false).done]; const k = cells[Math.floor(rng() * cells.length)]; n++;
  const r = p.try('goto', k % w, (k / w) | 0); s.pickups = s.pickups.filter((q) => q.kind === 'memory'); if (s.creature.mass !== mass) setMass(s, s.creature, mass);
  if (r === 'play') ok++; else { const key = `${r.replace(/reach .*|to \(.*/, '')} at (${s.creature.x.toFixed(0)}, ${s.creature.y.toFixed(0)}) for (${k % w}, ${(k / w) | 0})`; stuck.set(key, (stuck.get(key) || 0) + 1); }
}
console.log(`${id} mass ${mass}: ${ok} of ${n} trips made, ${(s.t / 60).toFixed(0)} min`); for (const [k, v] of stuck) console.log(`   ${v}x ${k}`); for (const [k, v] of watch.found) console.log(`   ! ${k} x${v.n} ${v.more}`);
