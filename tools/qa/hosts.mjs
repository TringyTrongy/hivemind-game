// Can a worn person be walked everywhere a plan says they can go? Uses the stick only (Bot.hostGoto). The body is carried along so the thread never snaps.
// node tools/qa/hosts.mjs <level> [seed]
import { Player, Watch, DT } from './lib.mjs';
import { flood, findPath } from '../../src/sim/nav.js';
import { makeRng } from '../../src/sim/rng.js';
const id = process.argv[2], seed = +process.argv[3] || 1, rng = makeRng(seed * 77), watch = new Watch(), p = new Player(id, { profile: { powers: ['thread', 'surge', 'dim'] }, watch, seed }), s = p.sim, t0 = performance.now(), bad = [];
s.assist.noDamage = true; s.rules = []; s.waiting = []; s.crowd = null; s.powers = s.powers.filter((q) => q !== 'allhands');
let n = 0, ok = 0, dead = 0;
const st = p.step.bind(p); p.step = (i) => { const h = s.byId(s.control.id); if (h) { s.creature.x = h.x; s.creature.y = h.y - 0.9; s.creature.vx = s.creature.vy = 0; } for (const o of s.humans) if (o !== h) { o.stun = 1; } st(i); };
const people = s.humans.filter((h) => h.alive && h.kind !== 'suit');
while (performance.now() - t0 < 45000 && n < 300) {
  const h = people[Math.floor(rng() * people.length)]; if (!h.alive || h.gone) { if (people.every((q) => !q.alive)) break; continue; }
  s.takeHost(h); if (!h.host) continue; h.stun = 0;
  for (let k = 0; k < 4 && h.alive && h.host; k++) {
    const f = flood(s, h, 1500), c = f.cells[Math.floor(rng() * f.cells.length)]; if (c === undefined) break;
    const x = c % f.w, y = (c / f.w) | 0, path = findPath(s, h, x + 0.5, y + 0.9, 9000); if (!path?.reached) continue;
    const a = [h.x.toFixed(1), h.y.toFixed(1)]; n++; const r = p.try('hostGoto', x, y);
    if (r === 'play') ok++; else if (!h.alive) { dead++; bad.push(`${h.id} died from (${a}) to (${x}, ${y}) at (${h.x.toFixed(1)}, ${h.y.toFixed(1)})`); } else bad.push(`${h.id} ${h.kind} from (${a}) to (${x}, ${y}): now at (${h.x.toFixed(1)}, ${h.y.toFixed(1)}), blocked by ${h.blockedBy}: ${r.slice(0, 60)}`);
  }
  s.releaseHost(h);
}
console.log(`${id}: ${ok} of ${n} walks made, ${dead} died on the way`); for (const b of bad.slice(0, 14)) console.log('   ' + b); for (const [k, v] of watch.found) if (!/jitter/.test(k)) console.log(`   ! ${k} x${v.n} ${v.more}`);
