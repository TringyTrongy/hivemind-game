// Plays levels with a bot and says how it went. See docs/LEVELS.md.
// node tools/play.mjs tank [--sloppy] [--seeds 5] [-v] [--record shots/tank.json] [--from quarters-profile.json]
// node tools/play.mjs --all [--sloppy]
import { writeFileSync } from 'node:fs';
import { LEVELS } from '../src/levels/index.js';
import { playLevel } from './bot.mjs';

const args = process.argv.slice(2), has = (n) => args.includes('--' + n), arg = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]; };
const ids = has('all') ? LEVELS.map((l) => l.id).filter((id) => id !== 'test') : args.filter((a, i) => !a.startsWith('-') && !['--seeds', '--record', '--mass', '--limit', '--way', '--hand'].includes(args[i - 1]));
if (!ids.length) { console.log('usage: node tools/play.mjs <level id>|--all [--sloppy [--hand 2]] [--seeds n] [-v] [--record file.json] [--mass n] [--way name]\nlevels: ' + LEVELS.map((l) => l.id).join(', ')); process.exit(1); }
const hand = has('sloppy') ? +arg('hand', 1) : 0, seeds = has('sloppy') ? +arg('seeds', 5) : 1, verbose = args.includes('-v');
let bad = 0;

for (const id of ids) {
  const def = LEVELS.find((l) => l.id === id), walk = await import(`../src/levels/walk/${id}.js`).catch((e) => ({ error: e }));
  if (!def || !walk.walkthrough) { console.log(`${id}: ${def ? 'no walkthrough: ' + walk.error?.message : 'no such level'}`); bad++; continue; }
  // Every list a walk file exports is a way to play the deck; `walkthrough` is the main one.
  for (const [way, plan] of Object.entries(walk).filter(([k, v]) => Array.isArray(v) && (!arg('way', null) || k === arg('way')))) for (let n = 1; n <= seeds; n++) {
    const record = arg('record', null) ? [] : null, profile = arg('mass', null) ? { mass: +arg('mass') } : {};
    const rep = playLevel(def, plan, { sloppy: hand, seed: n, simSeed: has('sloppy') ? 6 + n : 7, profile, limit: +arg('limit', 1500), record, log: verbose ? console.log : null });
    if (!rep.ok) bad++;
    const kinds = Object.entries(rep.byKind).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ');
    console.log(`${rep.ok ? 'PASS' : 'FAIL'} ${id}${way === 'walkthrough' ? '' : ' (' + way + ')'}${has('sloppy') ? ' sloppy #' + n : ''}  ${(rep.t / 60).toFixed(1)} min  eaten ${rep.stats.eaten}/${rep.sim.humans.length}  threaded ${rep.stats.threaded}  memories ${rep.stats.memories.length}  damage ${rep.damage.toFixed(1)}${kinds ? ' (' + kinds + ')' : ''}  deaths ${rep.deaths.length}  mass at end ${rep.mass}${rep.ok ? '  -> ' + rep.exit : ''}`);
    for (const d of rep.deaths) console.log(`     died at ${d.t.toFixed(0)} s, (${d.x.toFixed(0)}, ${d.y.toFixed(0)}), during [${d.step}] ${d.what}`);
    if (rep.fail) console.log(`     stuck in [${rep.fail.step}] ${rep.fail.what}: ${rep.fail.why}\n${rep.fail.picture}`);
    if (record) { writeFileSync(arg('record'), JSON.stringify({ level: id, simSeed: has('sloppy') ? 6 + n : 7, profile, ticks: record.length, runs: pack(record) })); console.log(`     wrote ${arg('record')} (${record.length} steps); play it with node tools/replay.mjs`); }
  }
}
process.exit(bad ? 1 : 0);

// Equal inputs in a row are stored once with a count: [count, mx, my, ax, ay, 'buttons'].
function pack(list) {
  const out = [];
  for (const i of list) {
    const row = [i.mx, i.my, i.ax, i.ay, Object.keys(i).filter((k) => i[k] === true).join(' ')], last = out[out.length - 1];
    if (last && row.every((v, k) => v === last[k + 1])) last[0]++; else out.push([1, ...row]);
  }
  return out;
}
