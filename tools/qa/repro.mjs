// Small deterministic reproductions, one per finding. node tools/qa/repro.mjs [name ...]   (no name: all of them)
import * as cases from './cases.mjs';
const names = process.argv.slice(2), all = Object.keys(cases);
let bad = 0;
for (const n of names.length ? names : all) {
  if (!cases[n]) { console.log(`no case called ${n}. There are: ${all.join(', ')}`); bad++; continue; }
  const lines = [], r = await cases[n]((...a) => lines.push(a.join(' ')));
  if (r) bad++;
  console.log(`${r ? 'BUG  ' : 'fine '} ${n}${r && r !== true ? ': ' + r : ''}`); for (const l of lines) console.log('       ' + l);
}
process.exit(bad ? 1 : 0);
