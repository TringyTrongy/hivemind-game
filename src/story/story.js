import { CREW, crew, crewNamed } from './crew.js';
import en from './en/index.js';

// Turns story keys into words. The sim only passes keys; everything a player reads comes through here.
//   text(key, ctx) -> { speaker, lines, voice, mood, ...extras } or null for a key it does not know.
//     Conversations (the dive, the captain, the endings) have lines of the form { speaker, text, voice }.
//   labels(id, vars) -> one interface string, or null.
// ctx, all optional: eaten (count), threaded (count), names (of the eaten: ids or names), held (names on a thread) or minds (how many),
//   alive (count left aboard), seed (same seed, same version), and for barks id, kind, name, deck, friend.

let book = en;
const counters = new Map();
export const useLanguage = (bundle) => { book = bundle; };
export const resetStory = () => counters.clear();

// How well it speaks: people eaten, plus one for every two minds worn. See docs/STORY.md.
export function stage(ctx = {}) {
  const taken = ctx.eaten ?? ctx.names?.length ?? 0, known = taken + Math.floor((ctx.threaded || 0) / 2);
  return known >= 16 ? 4 : known >= 9 ? 3 : known >= 4 ? 2 : known >= 1 ? 1 : 0;
}

export function text(key, ctx) {
  const c = ctx || {};
  if (typeof key !== 'string') return null;
  const k = key.replace(/^scene\./, ''), dot = k.indexOf('.'), head = k.slice(0, dot), rest = k.slice(dot + 1);
  if (own(book.SAY, k)) return creatureSays(k, c);
  if (own(book.INTERCOM, k)) return intercom(k, c);
  if (own(book.OBJECTIVES, k)) return objective(k, c);
  if (own(book.OBJECTIVES, 'obj.' + k)) return objective('obj.' + k, c);
  if (own(book.MEMORIES, k)) return memory(k);
  if (own(book.DIVE, k)) return script(book.DIVE[k].script, 'crew', book.DIVE[k].mood, c);
  if (k === 'dive') return script(Object.values(book.DIVE).flatMap((d) => d.script), 'crew', 'uneasy', c);
  if (own(book.SCENES, k)) { const s = book.SCENES[k]; return script(s.lo && stage(c) < 3 ? s.lo : s.hi, 'choir', s.mood, c); }
  if (head === 'title') return titleCard(rest);
  if (head === 'taken' || head === 'mind') return lastThought(head, rest, k, c);
  if (k === 'self.murmur') return murmur(c);
  if (head === 'idle') return own(book.PEOPLE, rest) ? bark(book.PEOPLE[rest].idle, k, { id: rest, ...c }) : null;
  if (k.startsWith('crew.chat')) return chat(k, c);
  if (k.startsWith('crew.idle')) return idle(k, c);
  if (own(book.BARKS, k)) return bark(book.BARKS[k], k, c);
  return null;
}

export function labels(id, vars) {
  let o = book.LABELS;
  for (const part of String(id).split('.')) { if (!o || typeof o !== 'object' || !own(o, part)) return null; o = o[part]; }
  if (Array.isArray(o)) o = pick(o, 'label:' + id, vars || {});
  return typeof o === 'string' ? fill(o, vars || {}) ?? o : null;
}

// Every key a level, the sim or the interface may ask for. The level validator checks against this.
export function keys() {
  return [
    ...Object.keys(book.SAY), 'self.murmur', ...Object.keys(book.INTERCOM), ...Object.keys(book.OBJECTIVES), ...Object.keys(book.MEMORIES),
    ...Object.keys(book.DIVE), 'dive', ...Object.keys(book.SCENES), ...Object.keys(book.LABELS.deck).map((d) => 'title.' + d),
    ...[...Object.keys(book.PEOPLE), ...Object.keys(book.KINDS)].flatMap((p) => ['taken.' + p, 'mind.' + p]), ...Object.keys(book.PEOPLE).map((p) => 'idle.' + p),
    ...Object.keys(book.BARKS), 'crew.chat', 'crew.chat.a', 'crew.chat.b',
  ].filter((k, i, all) => all.indexOf(k) === i);
}

const known = new Set(keys());
export const has = (key) => known.has(key);

// ---- choosing ----
function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h ^ (h >>> 15)) >>> 0;
}
// With a seed the choice is fixed; without one, versions come round in turn so that none repeats soon.
function turn(key, ctx) {
  if (ctx.seed !== undefined) return hash(ctx.seed + ':' + key);
  const n = counters.get(key) ?? hash(key) % 97;
  counters.set(key, n + 1);
  return n;
}
const pick = (list, key, ctx) => list[turn(key, ctx) % list.length];
const versions = (entry) => (Array.isArray(entry[0]) ? entry : [entry]);

const idOf = (who) => crewNamed(who)?.id || null;
const fullName = (who) => crewNamed(who)?.name || who;
const isName = (who) => !!crewNamed(who) || /^\p{Lu}/u.test(who || '');
const listOf = (v) => (Array.isArray(v) ? v : []);
const takenIds = (ctx) => new Set(listOf(ctx.names).map(idOf));

// ---- filling in ----
// Replaces {name} from vars. Returns null when something is missing, so that the caller can leave the line out.
function fill(line, vars) {
  let whole = true;
  const out = line.replace(/\{(\w+)\}/g, (m, k) => { if (vars[k] === undefined || vars[k] === null) { whole = false; return m; } return vars[k]; });
  return whole ? out : null;
}
// A line that is only names keeps as many as there are.
function fillNames(line, vars) {
  if (!/^(\{n\d\}\. ?)+$/.test(line)) return fill(line, vars);
  return line.match(/n\d/g).map((k) => vars[k]).filter(Boolean).map((n) => n + '.').join(' ') || null;
}
function counts(ctx) {
  const held = listOf(ctx.held), eaten = ctx.eaten ?? listOf(ctx.names).length, holding = held.length || ctx.minds || 0;
  const vars = { n: book.number(eaten + holding), eaten: eaten ? book.number(eaten) : null, held: holding ? book.number(holding) : null, alive: ctx.alive === undefined ? null : book.number(ctx.alive) };
  [...new Set([...listOf(ctx.names), ...held].filter(isName).map(fullName))].slice(0, 9).forEach((n, i) => { vars['n' + (i + 1)] = n; });
  return vars;
}

// ---- kinds of text ----
function creatureSays(key, ctx) {
  const e = book.SAY[key], ids = e.ate ? Object.keys(e.ate).filter((id) => takenIds(ctx).has(id)) : [];
  let lines;
  if (ids.length) lines = e.ate[pick(ids, key + ':ate', ctx)];
  else {
    let s = stage(ctx);
    while (s > 0 && !e[s]) s--;
    while (s < 4 && !e[s]) s++;
    lines = pick(versions(e[s]), key + ':' + s, ctx);
  }
  return { speaker: null, lines: [...lines], voice: 'choir', mood: e.mood, stage: stage(ctx) };
}

function intercom(key, ctx) {
  const e = book.INTERCOM[key], vars = counts(ctx);
  const lines = e.needs && !vars['n' + e.needs] ? e.without : e.lines.map((l) => fill(l, vars) ?? l);
  return { speaker: book.SPEAKER, lines: [...lines], voice: 'intercom', mood: e.mood };
}

function objective(key, ctx) {
  const e = book.OBJECTIVES[key];
  return { speaker: null, lines: [stage(ctx) < 2 ? e.lo : e.hi], plain: e.plain, voice: e.crew ? 'crew' : 'choir', mood: 'calm' };
}

function memory(key) {
  const e = book.MEMORIES[key];
  return { speaker: e.of ? crew(e.of).name : null, title: e.title, deck: e.deck, lines: [...e.lines], voice: 'memory', mood: 'tender' };
}

function titleCard(id) {
  const d = own(book.LABELS.deck, id) ? book.LABELS.deck[id] : null;
  return d && { speaker: null, ...d, lines: [d.name, d.time, d.epigraph, d.source], voice: 'memory', mood: 'calm' };
}

function script(list, voice, mood, ctx) {
  const ids = takenIds(ctx), vars = counts(ctx), out = [];
  for (const [who, line, when] of list) {
    if (when?.only && !ids.has(when.only)) continue;
    if (when?.unless && ids.has(when.unless)) continue;
    if ((when?.with && !vars[when.with]) || (when?.without && vars[when.without])) continue;
    const said = fillNames(line, vars);
    // Nobody in particular tells the endings; `We` needs no label.
    if (said) out.push({ speaker: who === 'We' ? null : who, text: said, voice: who === 'We' ? 'choir' : who ? 'crew' : 'memory' });
  }
  return { speaker: null, lines: out, voice, mood };
}

function lastThought(what, id, key, ctx) {
  const mind = what === 'mind', voice = mind ? 'crew' : 'choir', mood = mind ? 'uneasy' : 'sad';
  if (own(book.PEOPLE, id)) return { speaker: crew(id).name, lines: mind ? [thought(id, ctx)] : [...book.PEOPLE[id].taken], voice, mood };
  const kind = own(book.KINDS, id) ? id : ctx.kind;
  if (!kind || !own(book.KINDS, kind)) return null;
  const said = pick(book.KINDS[kind][what], key, ctx);
  return { speaker: ctx.name || ctx.who || null, lines: mind ? [said] : [...said], voice, mood };
}

// The first time in a mind it is what they were thinking; later, whatever is going round in there.
function thought(id, ctx) {
  const said = [book.PEOPLE[id].mind, ...book.PEOPLE[id].idle], n = counters.get('mind.' + id) || 0;
  if (ctx.seed !== undefined) return said[0];
  counters.set('mind.' + id, n + 1);
  return said[n % said.length];
}

// Someone inside says something. Needs to know who has been taken.
function murmur(ctx) {
  const ids = [...takenIds(ctx)].filter(Boolean);
  if (!ids.length) return null;
  const id = pick(ids, 'self.murmur', ctx);
  return { speaker: crew(id).name, lines: [book.PEOPLE[id].murmur], voice: 'choir', mood: 'tender' };
}

const MOODS = { see: 'afraid', friend_taken: 'afraid', friendly_fire: 'afraid', open: 'afraid', alarm: 'alarm', hum: 'uneasy', missing: 'uneasy', vent: 'uneasy', spot: 'alarm', dazed: 'uneasy', panic: 'afraid', plead: 'afraid', host_seen: 'afraid', body_found: 'afraid', attack: 'alarm', reload: 'alarm', hear: 'uneasy', lost: 'uneasy', lamp_out: 'uneasy', host_suspect: 'uneasy', search: 'uneasy', wake: 'alarm', order: 'alarm' };
const speakerOf = (ctx) => ctx.name || ctx.who || crew(ctx.id)?.name || book.LABELS.kind[ctx.kind] || null;

function bark(list, key, ctx) {
  const vars = { friend: ctx.friend ? fullName(ctx.friend).split(' ')[0] : null };
  const usable = list.map((l) => fill(l, vars)).filter(Boolean);
  return { speaker: speakerOf(ctx), lines: [pick(usable, key, ctx)], voice: 'crew', mood: MOODS[key.split('.')[1]] || 'calm' };
}

// Named people say their own things half of the time; the rest is the talk of their trade and deck.
function idle(key, ctx) {
  const deck = ctx.deck ?? crew(ctx.id)?.deck, mine = crew(ctx.id) && book.PEOPLE[ctx.id];
  if (mine && turn(key + ':mine:' + ctx.id, ctx) % 2 === 0) return bark(mine.idle, 'idle.' + ctx.id, ctx);
  const trade = book.BARKS[ctx.kind + '.idle'];
  return bark(trade || [...(book.DECK_IDLE[deck] || []), ...book.BARKS['crew.idle']], trade ? ctx.kind + '.idle' : 'crew.idle', ctx);
}

// `crew.chat` alone gives both lines. `.a` and `.b` give one each: pass the same seed, or ask for a and then b.
// `crew.chat` with a speaker's id gives the first line, and the answer to whoever else speaks next.
let pair = null, asked = null;
function chat(key, ctx) {
  let part = key.split('.')[2];
  if (!part && ctx.id !== undefined) { part = asked !== null && asked !== ctx.id ? 'b' : 'a'; asked = part === 'a' ? ctx.id : null; }
  if (part !== 'b' || ctx.seed !== undefined || !pair) pair = pick([...(book.CHAT[ctx.deck] || []), ...book.CHAT[0]], 'crew.chat', ctx);
  const lines = part === 'a' ? [pair[0]] : part === 'b' ? [pair[1]] : [...pair];
  return { speaker: speakerOf(ctx), lines, voice: 'crew', mood: 'calm' };
}

export { CREW, crew };
