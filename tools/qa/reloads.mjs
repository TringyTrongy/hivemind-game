// Plays every walkthrough, but closes the tab and presses Continue before one of its intents: once for each n-th intent.
// node tools/qa/reloads.mjs <level> [--every 6] [--way name] [--shed]   --shed: also drops to one light before every intent
import { Player, reload, walks, Watch } from './lib.mjs';
const POWERS = { tank: [], quarters: [], engine: ['thread'], hold: ['thread', 'surge'], weather: ['thread', 'surge', 'dim'], bridge: ['thread', 'surge', 'dim', 'chorus'], moonpool: ['thread', 'surge', 'dim', 'chorus'] };
const id = process.argv[2], arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; }, every = +arg('every', 6), small = process.argv.includes('--shed'), t0 = performance.now();

function run(list, at, here) {
  const watch = new Watch(), profile = { powers: POWERS[id] }, p = new Player(id, { profile, watch }), fails = []; let saved = 0, deaths = 0;
  const step = p.step.bind(p); let now = 0;
  p.step = (i) => { step(i); if (p.sim.events.some((e) => e.type === 'checkpoint')) saved = now; };
  for (now = 0; now < list.length && p.sim.status !== 'exit' && p.sim.t < 900; now++) {
    if (now === at) { at = -1; if (here) p.sim.saved = p.sim.save(); else now = saved; p.swap(reload(p.sim, profile)); }
    if (small && p.sim.control.mode === 'body') p.try('shed', 1);
    const r = p.try(...list[now]);
    if (r === 'dead') { if (++deaths > 4) return 'died 5 times'; while (p.sim.status === 'dead') p.step(p.bot.base({})); now = saved - 1; continue; }
    if (r !== 'play' && r !== 'exit') fails.push(`[${now}] ${list[now].slice(0, 3).map((v) => (typeof v === 'function' ? 'fn' : v))}: ${r.slice(0, 110)}`);
  }
  return (p.sim.status === 'exit' ? '' : `NOT OUT. ${fails.slice(0, 3).join(' / ')}`) + (watch.found.size ? ' ' + [...watch.found].map(([k, v]) => `${k} x${v.n} ${v.more}`).join('; ') : '');
}
for (const [way, list] of Object.entries(await walks(id))) {
  if (arg('way') && arg('way') !== way) continue;
  const base = run(list, -1); console.log(`${id} ${way}: without a reload ${base || 'fine'}`);
  if (small) continue;
  for (let at = 1; at < list.length && performance.now() - t0 < 50000; at += every) for (const here of [false, true]) { const r = run(list, at, here); if (r) console.log(`  before [${at}] ${here ? 'saved on the spot' : 'last nest'}: ${r}`); }
}
