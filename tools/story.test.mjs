// Checks the writing by machine: keys, stages, line lengths, repeats. Run: node tools/story.test.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { text, labels, keys, has, stage, CREW, crew } from '../src/story/story.js';
import en from '../src/story/en/index.js';
import { DECK_STAGES } from '../src/story/en/say.js';

const ROW = 42, ROWS = 2, BARK = 44;
const KINDS = ['hand', 'cook', 'tech', 'officer', 'guard', 'burner', 'suit', 'captain', 'operator'];
const VOICES = ['choir', 'crew', 'intercom', 'memory'], MOODS = ['calm', 'uneasy', 'afraid', 'alarm', 'stolen', 'tender', 'hungry', 'wonder', 'sad'];
const problems = [], fail = (m) => problems.push(m);

const rows = (s) => { let n = 1, len = 0; for (const w of s.split(' ')) { if (len && len + 1 + w.length > ROW) { n++; len = w.length; } else len += (len ? 1 : 0) + w.length; } return n; };
const fits = (where, s, room = ROWS) => { if (!s || typeof s !== 'string') return fail(`${where}: empty line`); if (rows(s) > room) fail(`${where}: too long: ${s}`); if (/[\u2013\u2014]/.test(s)) fail(`${where}: dash: ${s}`); if (/\s\s|^\s|\s$/.test(s)) fail(`${where}: stray space: "${s}"`); };
const lists = (e) => (Array.isArray(e[0]) ? e : [e]);

// 1. The crew list agrees with itself and with what people say.
const ids = CREW.map((c) => c.id);
if (new Set(ids).size !== ids.length) fail('crew: repeated id');
if (new Set(CREW.map((c) => c.name.split(' ')[0])).size !== CREW.length) fail('crew: repeated first name');
for (const c of CREW) {
  if (!KINDS.includes(c.kind)) fail(`crew ${c.id}: kind ${c.kind}`);
  for (const t of Object.keys(c.ties)) if (!crew(t)) fail(`crew ${c.id}: tie to unknown ${t}`);
  const said = en.PEOPLE[c.id];
  if (!said) { fail(`crew ${c.id}: says nothing`); continue; }
  if (said.taken.length < 1 || said.taken.length > 2 || said.idle.length < 3) fail(`people ${c.id}: wrong number of lines`);
  [...said.taken, said.mind, said.murmur].forEach((l) => fits(`people ${c.id}`, l));
}
for (const id of Object.keys(en.PEOPLE)) if (!crew(id)) fail(`people: ${id} is not on the crew list`);
for (const k of KINDS) if (!en.KINDS[k] || !en.LABELS.kind[k]) fail(`kind ${k}: no fallback words`);
for (const [k, e] of Object.entries(en.KINDS)) [...e.taken.flat(), ...e.mind].forEach((l) => fits(`kind ${k}`, l));

// 2. The creature has words for every stage that can happen.
for (const [key, e] of Object.entries(en.SAY)) {
  const range = e.at || DECK_STAGES[key.split('.')[0]];
  if (!range) { fail(`${key}: no stage range`); continue; }
  for (let s = range[0]; s <= range[1]; s++) if (!e[s]) fail(`${key}: nothing for stage ${s}`);
  for (let s = 0; s <= 4; s++) if (e[s] && (s < range[0] || s > range[1])) fail(`${key}: stage ${s} is out of range`);
  for (const id of Object.keys(e.ate || {})) if (!crew(id)) fail(`${key}: ate unknown ${id}`);
  for (const [s, entry] of [...Object.entries(e).filter(([k]) => /^\d$/.test(k)), ...Object.entries(e.ate || {})]) for (const lines of lists(entry)) {
    if (lines.length > 2) fail(`${key}/${s}: more than two lines`);
    lines.forEach((l) => fits(`${key}/${s}`, l));
    if (s === '0' || s === '1') for (const l of lines) if (/[A-Z]/.test(l)) fail(`${key}/${s}: capitals too early: ${l}`);
    if (s === '0') for (const l of lines) if (/\b(i|we|us)\b/.test(l)) fail(`${key}/0: too early for a self: ${l}`);
  }
}

// 3. Barks: short, and never the same twice anywhere.
const seen = new Map();
const once = (where, l) => { if (l.length > BARK) fail(`${where}: ${l.length} letters: ${l}`); fits(where, l); const k = l.toLowerCase().replace(/[^a-z{}]/g, ''); if (seen.has(k) && seen.get(k) !== where) fail(`${where}: also in ${seen.get(k)}: ${l}`); if (seen.has(k) && seen.get(k) === where && where !== 'chat 0') fail(`${where}: repeated: ${l}`); seen.set(k, where); };
for (const [k, list] of Object.entries(en.BARKS)) { const few = /^party\./.test(k) ? 1 : /^(captain|suit|operator)\./.test(k) ? 5 : 8; if (list.length < few || list.length > 14) fail(`${k}: ${list.length} lines`); list.forEach((l) => once(k, l)); }
for (const [d, list] of Object.entries(en.DECK_IDLE)) list.forEach((l) => once('deck idle ' + d, l));
for (const [d, list] of Object.entries(en.CHAT)) list.flat().forEach((l) => once('chat ' + d, l));
for (const c of CREW) en.PEOPLE[c.id].idle.forEach((l) => once('idle ' + c.id, l));

// 4. Everything else fits.
for (const [k, e] of Object.entries(en.INTERCOM)) [...e.lines, ...(e.without || [])].forEach((l) => fits(k, l));
for (const [k, e] of Object.entries(en.OBJECTIVES)) { fits(k, e.lo, 1); fits(k, e.hi, 1); fits(k, e.plain); }
for (const [k, e] of Object.entries(en.MEMORIES)) { if (e.lines.length < 2 || e.lines.length > 3) fail(`${k}: ${e.lines.length} lines`); e.lines.forEach((l) => fits(k, l)); if (e.of && !crew(e.of)) fail(`${k}: of unknown ${e.of}`); }
if (Object.keys(en.MEMORIES).length !== 21) fail('there should be 21 keepsakes, three to a deck');
const scripts = [...Object.entries(en.DIVE).map(([k, e]) => [k, e.script]), ...Object.entries(en.SCENES).flatMap(([k, e]) => [[k, e.lo || []], [k, e.hi]])];
for (const [k, list] of scripts) for (const [, l, when] of list) { fits(k, l); for (const id of [when?.only, when?.unless]) if (id && !crew(id)) fail(`${k}: unknown ${id}`); }

// 5. The front door: every key answers in every state, and strangers get null.
const states = [{}, { eaten: 0 }, { eaten: 1, names: ['jiayi'] }, { eaten: 5, names: ['Jiayi Wen', 'Yaw', 'Nobody Known', null] }, { eaten: 12, names: ids.slice(0, 12), held: ['Halvard Eide'], alive: 4 }, { eaten: 40, names: CREW.map((c) => c.name), held: 3, alive: 0, seed: 9 }];
const all = keys();
if (new Set(all).size !== all.length) fail('keys(): repeats');
for (const k of all) for (const ctx of states) {
  const r = text(k, ctx);
  if (!r) { if (k !== 'self.murmur') fail(`${k}: null`); continue; }
  const lines = r.lines.map((l) => (typeof l === 'string' ? l : l.text));
  if (!lines.length || lines.some((l) => typeof l !== 'string' || /[{}]|undefined|null/.test(l))) fail(`${k}: bad lines ${JSON.stringify(lines)}`);
  lines.forEach((l) => fits(k + ' (filled)', l));
  if (!VOICES.includes(r.voice)) fail(`${k}: voice ${r.voice}`);
  if (!MOODS.includes(r.mood)) fail(`${k}: mood ${r.mood}`);
}
for (const k of ['', 'x', 'nope.nope', 'taken.nobody', 'title.nope', 'constructor', 'toString', 'taken.constructor', undefined, null, 7]) if (text(k) !== null) fail(`unknown key ${k} is not null`);
for (const k of ['crew.see', 'tank.wake', 'taken.hand', 'crew.idle']) if (JSON.stringify(text(k, { seed: 3, eaten: 0 })) !== JSON.stringify(text(k, { seed: 3, eaten: 0 }))) fail(`${k}: same seed, different words`);
if (text('taken.nobody', { kind: 'guard' })?.lines.length === undefined) fail('no fallback by kind');
if (labels('menu.play') !== 'Begin' || labels('no.such') !== null || !labels('death')) fail('labels()');
if ([0, 1, 4, 9, 16].map((eaten) => stage({ eaten })).join() !== '0,1,2,3,4') fail('stage()');
const walk = (o, path) => { for (const [k, v] of Object.entries(o)) typeof v === 'object' ? walk(v, `${path}.${k}`) : /[\u2013\u2014]/.test(v) && fail(`label ${path}.${k}: dash`); };
walk(en.LABELS, '');

// 6. Keys written in the levels and in the story bible exist.
const known = new Set(all), doc = readFileSync(new URL('../docs/STORY.md', import.meta.url), 'utf8');
for (const [, k] of doc.matchAll(/(?<![\w.'/])((?:tank|quarters|engine|hold|weather|bridge|hands|self|obj|mem|title|end)\.[a-z0-9_.]*[a-z0-9])(?![\w(])/g)) if (!known.has(k)) fail(`STORY.md names ${k}, which does not exist`);
const TAKES_KEY = new Set(['say', 'intercom', 'objective', 'scene']);
// Barks that the sim and the interface ask for by name.
const folder = (p) => new URL(p, import.meta.url), sources = (p) => readdirSync(folder(p)).filter((n) => n.endsWith('.js')).map((n) => [n, readFileSync(new URL(n, folder(p)), 'utf8')]);
for (const [f, src] of [...sources('../src/sim/'), ...sources('../src/ui/')]) for (const [, k] of src.matchAll(/'((?:crew|guard|burner|suit|officer|operator|captain|self)\.[a-z_]+)'/g)) if (!has(k)) fail(`${f}: '${k}' has no words`);
const dir = new URL('../src/levels/', import.meta.url);
for (const f of readdirSync(dir).filter((n) => n.endsWith('.js') && n !== 'test.js')) {
  const src = readFileSync(new URL(f, dir), 'utf8');
  for (const [, act, k] of src.matchAll(/\[\s*'(\w+)'\s*,\s*'([^']+)'\s*\]/g)) if (TAKES_KEY.has(act) && !k.endsWith('.') && !has(k)) fail(`${f}: ['${act}', '${k}'] has no words`);
  for (const [, k] of src.matchAll(/\b(?:voice|key):\s*'([^']+)'/g)) if (!k.endsWith('.') && !has(k)) fail(`${f}: '${k}' has no words`);
}

if (problems.length) { console.error(problems.join('\n')); console.error(`\n${problems.length} problems`); process.exit(1); }
console.log(`story ok: ${all.length} keys, ${CREW.length} crew, ${seen.size} barks`);
