// Checks level files for mistakes that would only show up in play. See docs/LEVELS.md.
// node tools/validate.mjs [level id ...] [-v] [--light] [--find x,y]
import { LEVELS } from '../src/levels/index.js';
import { CREATURE as C, HUMAN as H, TILE, BACK, TILE_CHARS } from '../src/config.js';
import { createSim } from '../src/sim/sim.js';
import { parseMap, raycast } from '../src/sim/grid.js';
import { canStand, findPath } from '../src/sim/nav.js';

const POWERS = new Set(['reach', 'hum', 'thread', 'surge', 'dim', 'chorus', 'allhands']);
const TYPES = new Set(['spawn', 'exit', 'nest', 'zone', 'mark', 'human', 'prop', 'door', 'lever', 'panel', 'valve', 'breaker', 'radio', 'alarm', 'touch', 'lamp', 'steam', 'flame', 'spark', 'mover', 'egg', 'memory', 'deco', 'rov']);
// Which argument of an action names a thing in the level, or a story key.
const ID_ARG = { open: 0, close: 0, toggle: 0, lock: 0, unlock: 0, break: 0, drop: 0, shock: 0, host: 0, free: 0, on: 0, off: 0, water: 0, kill: 0, camera: 0, bark: 0, die: 0, muster: 0 };
const KEY_ARG = { say: 0, bark: 1, intercom: 0, objective: 0, scene: 0 };
const PLAIN = new Set(['give', 'flag', 'spawn', 'alarm', 'shake', 'wait', 'checkpoint', 'music', 'exit', 'engine', 'thunder', 'goto', 'goal', 'wash', 'drop', 'shock', 'host', 'free', 'if', 'rollcall']);
// Decos that stand on something (docs/DECO.md). Small things that may stand on a table are left out.
const STANDS = new Set('table desk bench counter chair stool bunk cot locker cabinet fridge stove sink shelf bookshelf crates barrels sacks cylinders tank aquarium autopsy trolley pump boiler generator engine flywheel shaft console wheel telegraph rack washer toilet shower trashcan mop boots buckets winch capstan bollard container cargo cowl rail mast funnel crane bell suitrack buoy anchor plant'.split(' '));
const HANGS = new Set('chain hook net laundry wires bunting banner duct tarp meat hammock shipbell periscope'.split(' '));
// Flags set by src/sim/finale.js.
const FINALE = ['under', 'letall', 'let1', 'let2', 'let3'];
const N8 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

const story = await import('../src/story/story.js').catch(() => null), crewMod = await import('../src/story/crew.js').catch(() => null);
const known = (key) => (story?.has ? story.has(key) : story?.KEYS ? !!(story.KEYS.has?.(key) ?? story.KEYS[key]) : null);

export function validate(def) {
  const errors = [], warnings = [], info = [], err = (m) => errors.push(m), warn = (m) => warnings.push(m);
  const rows = def.map, w = Math.max(...rows.map((r) => r.length)), h = rows.length, legend = def.legend || {};
  let sim;
  try { sim = createSim(def); } catch (e) { return { errors: ['the sim cannot load it: ' + e.stack.split('\n').slice(0, 3).join(' ')], warnings, info }; }
  const g = sim.grid, { rects } = parseMap(def), all = [...rects.map((b) => ({ ...legend[b.ch], ch: b.ch, id: legend[b.ch].id ? legend[b.ch].id + (b.index || '') : b.ch + b.index, x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, w: b.x1 - b.x0, h: b.y1 - b.y0, box: b })), ...(def.entities || []).map((e) => ({ w: 1, h: 1, ...e }))];

  // ---- the file ----
  rows.forEach((r, i) => { if (r.length !== w) err(`row ${i} is ${r.length} wide, the map is ${w}`); });
  const used = new Set(rows.join('')), stray = [...used].filter((ch) => !TILE_CHARS[ch] && !legend[ch]);
  for (const ch of stray) err(`'${ch}' is on the map but not in the legend, near ${find(rows, ch)}`);
  for (const ch of Object.keys(legend)) { if (!used.has(ch) && !spawned(def).has(ch)) warn(`legend '${ch}' (${legend[ch].id || legend[ch].type}) is not on the map`); if (TILE_CHARS[ch]) err(`legend '${ch}' is also a tile`); }
  const exits = all.filter((e) => e.type === 'exit'), spawn = all.filter((e) => e.type === 'spawn');
  if (spawn.length !== 1) err(spawn.length + ' spawns');
  if (!exits.length && !JSON.stringify([def.rules, all.map((e) => e.do)]).includes('"exit"')) err('no way out: no exit and no exit action');
  for (let c = 0; c < w; c++) for (const r of [0, h - 1]) border(c, r);
  for (let r = 0; r < h; r++) for (const c of [0, w - 1]) border(c, r);
  function border(c, r) { if (!g.solid(c, r) && g.backAt(c, r) !== BACK.SKY && !exits.some((e) => near(e, c + 0.5, r + 0.5, 1))) err(`the hull is open at (${c}, ${r})`); }
  const ids = new Map();
  for (const e of all) {
    if (!TYPES.has(e.type)) warn(`unknown entity type ${e.type} (${e.id || e.ch})`);
    if (e.id && ids.has(e.id)) err(`the id ${e.id} is used twice`);
    if (e.id) ids.set(e.id, e);
  }
  for (const d of [...Object.values(def.spawns || {})]) if (d.id) ids.set(d.id, d);
  for (const ch of spawned(def)) if (legend[ch]?.id) ids.set(legend[ch].id, legend[ch]);
  for (const a of actions(def)) if (a[0] === 'spawn' && a[1]?.id) ids.set(a[1].id, a[1]);
  for (const x of def.waters || []) ids.set(x.id, x);
  const circuits = new Set(all.map((e) => e.circuit).filter(Boolean)), people = all.filter((e) => e.type === 'human'), flagsSet = new Set([...actions(def).filter((a) => a[0] === 'flag').map((a) => a[1]), ...(def.unlock?.includes('allhands') ? FINALE : []), ...all.map((e) => e.station)]);

  // ---- ids and story keys ----
  const keys = new Set();
  for (const a of actions(def)) {
    const [name, ...args] = a;
    if (!(name in ID_ARG) && !(name in KEY_ARG) && !PLAIN.has(name)) warn(`unknown action ${JSON.stringify(a)}`);
    if (name in ID_ARG && !(args[0] === 'all' && (name === 'host' || name === 'free')) && !ids.has(args[ID_ARG[name]]) && !circuits.has(args[ID_ARG[name]])) err(`action ${JSON.stringify(a)}: no such id`);
    if (name === 'goto') { if (!ids.has(args[0])) err(`${JSON.stringify(a)}: no such person`); if (!ids.has(args[1])) err(`${JSON.stringify(a)}: no such mark`); }
    if (name === 'checkpoint' && args[0] && !ids.has(args[0])) err(`${JSON.stringify(a)}: no such mark`);
    if (name === 'goal' && args[0] && !ids.has(args[0])) err(`${JSON.stringify(a)}: no such mark`);
    if (name === 'spawn' && typeof args[0] === 'string' && !legend[args[0]] && !def.spawns?.[args[0]]) err(`${JSON.stringify(a)}: nothing to spawn`);
    if (name === 'spawn' && typeof args[0] === 'object' && args[0].at && !ids.has(args[0].at)) err(`${JSON.stringify(a)}: no such mark`);
    if (name === 'exit' && args[0] && !LEVELS.some((l) => l.id === args[0])) warn(`leads to ${args[0]}, which is not there yet`);
    if (name in KEY_ARG && args[KEY_ARG[name]]) keys.add(args[KEY_ARG[name]]);
  }
  for (const rule of def.rules || []) for (const raw of [rule.when].flat()) {
    const m = /^!?(\w+):(.+)$/.exec(raw);
    if (!m) { if (!/^!?(mass|time|eatencount|threads)[<>]=\d/.test(raw)) err(`condition "${raw}" is not understood`); continue; }
    if (m[1] === 'flag') { if (!flagsSet.has(m[2]) && !m[2].startsWith('eaten:') && !/^\w+[.:]/.test(m[2])) warn(`condition "${raw}": nothing sets that flag`); } else if (m[1] === 'alldead') { if (m[2] !== 'all' && !people.some((p) => p.kind === m[2])) err(`condition "${raw}": there is no ${m[2]}`); } else if (m[1] === 'has') { if (!POWERS.has(m[2])) err(`condition "${raw}": no such power`); } else if (!ids.has(m[2])) err(`condition "${raw}": no such id`);
  }
  for (const p of all) for (const k of p.type === 'human' ? p.patrol || [] : p.type === 'mover' ? [p.to] : []) if (ids.get(k)?.type !== 'mark') err(`${p.id}: no mark called ${k}`);
  for (const p of all) { if (p.key) keys.add(p.key); if (p.voice) keys.add(p.voice); }
  const missing = [...keys].filter((k) => known(k) === false);
  if (missing.length) warn(`${missing.length} story keys without text: ${missing.join(', ')}`);
  if (known('x') === null) info.push(`${keys.size} story keys used (the story module cannot say which exist yet)`);
  const crew = crewMod && (crewMod.CREW || crewMod.default);
  if (crew) for (const p of people) if (p.name && !(Array.isArray(crew) ? crew.some((k) => k.id === p.id || k.name === p.name) : crew[p.id] || Object.values(crew).some((k) => k.name === p.name))) warn(`${p.id} (${p.name}) is not in src/story/crew.js`);

  // ---- people ----
  for (const p of people) {
    const c = Math.floor(p.x), feet = Math.round(feetOf(p));
    if (g.solid(c, feet - 1) || g.solid(c, feet - 2)) err(`${p.id} stands in a wall at (${c}, ${feet - 1})`);
    else if (!canStand(sim, c, feet - 1)) err(`${p.id} has no floor under the feet at (${c}, ${feet - 1})`);
    if (p.kind === 'suit' && g.solid(c, feet - 3)) err(`${p.id}: the suit needs three tiles of height at (${c}, ${feet - 1})`);
    for (const k of p.patrol || []) { const m = sim.marks[k], hu = sim.byId(p.id); if (m && hu && !findPath(sim, hu, m.x, m.y, 9000)?.reached) err(`${p.id} cannot walk to ${k} on patrol`); }
  }
  for (const a of actions(def)) if (a[0] === 'goto' && sim.marks[a[2]]) { const hu = sim.byId(a[1]); if (hu && !findPath(sim, hu, sim.marks[a[2]].x, sim.marks[a[2]].y, 9000)?.reached) warn(`${a[1]} may not be able to walk to ${a[2]} (closed doors count)`); }

  // ---- lamps, devices, doors, props, nests ----
  for (const l of all.filter((e) => e.type === 'lamp')) {
    if (l.id.startsWith('~')) continue; // hung on purpose, on a chain or a stand
    const c = Math.floor(l.x), r = Math.floor(l.y);
    if (g.solid(c, r)) err(`lamp ${l.id} is inside a wall (${c}, ${r})`);
    else if (l.kind !== 'screen' && l.kind !== 'candle' && l.kind !== 'glow' && l.w < 2 && !N8.some(([a, b]) => g.solid(c + a, r + b) || g.at(c + a, r + b) === TILE.PLATFORM || g.solid(c + a * 2, r + b * 2))) warn(`lamp ${l.id} hangs in the air (${c}, ${r})`);
  }
  for (const d of all.filter((e) => ['panel', 'radio', 'alarm', 'lever', 'valve', 'breaker'].includes(e.type))) {
    let ok = false;
    for (let c = Math.floor(d.x - 2); c <= d.x + 2; c++) for (let r = Math.floor(d.y - 1); r <= d.y + 3; r++) if (canStand(sim, c, r) && g.stands(c, r + 1) && Math.hypot(Math.max(0, Math.abs(d.x - c - 0.5) - d.w / 2), Math.max(0, Math.abs(d.y - (r + 0.1)) - d.h / 2)) < 1.5) ok = true;
    if (!ok) (['panel', 'radio', 'alarm'].includes(d.type) ? err : info.push.bind(info))(`${d.id} (${d.type}) is out of reach for a person at (${d.x | 0}, ${d.y | 0})`);
    if (!d.do && d.type !== 'radio' && d.type !== 'alarm') warn(`${d.id} (${d.type}) does nothing`);
  }
  for (const d of all.filter((e) => e.type === 'door')) {
    const b = { x0: Math.round(d.x - d.w / 2), y0: Math.round(d.y - d.h / 2), x1: Math.round(d.x + d.w / 2), y1: Math.round(d.y + d.h / 2) }, up = Array.from({ length: d.w }, (_, i) => b.x0 + i), side = Array.from({ length: d.h }, (_, i) => b.y0 + i);
    const topBottom = up.every((c) => g.solid(c, b.y0 - 1) && (g.solid(c, b.y1) || g.stands(c, b.y1))), leftRight = side.every((r) => g.solid(b.x0 - 1, r) && g.solid(b.x1, r));
    if (!topBottom && !leftRight) err(`door ${d.id} (${d.kind}) does not fill its opening at (${b.x0}, ${b.y0}), ${d.w} by ${d.h}`);
    if (['slide', 'clear'].includes(d.kind) && d.h < 2) err(`door ${d.id} is too low for people`);
  }
  for (const m of all.filter((e) => ['nest', 'memory', 'egg', 'prop', 'mark'].includes(e.type))) if (g.solid(Math.floor(m.x), Math.floor(m.y - (m.box ? 0 : 0.05)))) err(`${m.id} is inside a wall`);
  for (const p of all.filter((e) => e.type === 'prop')) { const y = p.box ? p.box.y1 : Math.round(p.y); if (!g.stands(Math.floor(p.x), y) && !sim.waterAt(p.x, y - 0.5) && !sim.moverAt(Math.floor(p.x), y)) warn(`prop ${p.id} (${p.kind}) starts in the air at (${p.x | 0}, ${y - 1})`); }

  for (const e of all.filter((x) => x.type === 'deco')) {
    const base = e.box ? e.box.y1 : e.y, y = Math.round(base), c = Math.floor(e.x), up = Math.floor(HANGS.has(e.kind) ? base - e.h + 0.3 : STANDS.has(e.kind) ? base - 0.3 : base - e.h / 2);
    if (STANDS.has(e.kind) && !g.stands(c, y)) warn(`deco ${e.kind} floats at (${c}, ${y})`);
    if (g.solid(c, up)) warn(`deco ${e.kind} is inside a wall at (${c}, ${up})`);
  }

  // ---- can it be finished? ----
  const run = solve(sim, def, all, people, false), empty = solve(sim, def, all, people, true);
  for (const e of run.exitsLeft) err(`the exit at (${e.x | 0}, ${e.y | 0}) cannot be reached. Doors still shut: ${run.shut.join(', ')}`);
  if (!run.exitsLeft.length && empty.exitsLeft.length) warn(`with everybody dead the exit is out of reach (shut: ${empty.shut.join(', ')}). Make sure that cannot happen, or add another way`);
  if (!empty.exitsLeft.length) info.push('the exit can still be reached with everybody dead');
  info.push('order of opening: ' + (run.order.join(' > ') || 'nothing to open'));
  for (const e of all.filter((x) => ['nest', 'memory', 'egg'].includes(x.type))) if (!run.at(e.x, e.y)) err(`${e.id} cannot be reached at (${e.x | 0}, ${e.y | 0})`);
  let lost = [];
  for (let r = 1; r < h - 1; r++) for (let c = 1; c < w - 1; c++) if (!g.solid(c, r) && !run.at(c + 0.5, r + 0.5)) lost.push([c, r]);
  if (lost.length > 0) for (const p of pockets(lost)) if (p.length > 3) warn(`a pocket of ${p.length} tiles the creature never reaches, near (${p[0]})`);

  // ---- where people can walk, with every door open ----
  const areas = walkAreas(sim).filter((a) => a.size > 5);
  info.push(`${areas.length} walking areas: ` + areas.map((a) => `(${a.x0},${a.y0})-(${a.x1},${a.y1})${people.filter((p) => a.cells.has((Math.round(feetOf(p)) - 1) * w + Math.floor(p.x))).map((p) => ' ' + p.id).join('')}`).join(' | '));

  // ---- nests along the way ----
  const path = run.path(exits[0]);
  if (path) {
    let since = 0, worst = 0, at = path[0], from = path[0], last = path[0];
    const nests = all.filter((e) => e.type === 'nest');
    path.forEach((p) => { since++; if (nests.some((n) => Math.hypot(n.x - p[0], n.y - p[1]) < 9)) { since = 0; last = p; } if (since > worst) { worst = since; at = p; from = last; } });
    info.push(`shortest way ${path.length} tiles, ${nests.length} nests, longest stretch without one ${worst}`);
    if (worst > 60) warn(`${worst} tiles without a nest, before (${at.map(Math.floor)}), after (${from.map(Math.floor)})`);
  }
  // ---- light ----
  const open = [], lit = new Uint8Array(w * h);
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) if (!g.solid(c, r) && g.backAt(c, r) !== BACK.DUCT) { open.push([c, r]); lit[r * w + c] = sim.lightAt(c + 0.5, r + 0.5) > 0.12 ? 1 : 0; }
  const share = open.filter(([c, r]) => lit[r * w + c]).length / Math.max(1, open.length);
  info.push(`${w} by ${h}, ${open.length} open tiles, ${Math.round(share * 100)}% lit, ${count(all, 'lamp')} lamps, ${people.length} people (${tally(people, 'kind')}), ${count(all, 'prop')} props, ${count(all, 'deco')} deco, ${count(all, 'memory')} memories, doors: ${tally(all.filter((e) => e.type === 'door'), 'kind') || 'none'}`);
  if (def.deck && (share < 0.25 || share > 0.85)) warn(`${Math.round(share * 100)}% of the deck is lit; a stealth deck wants roughly 35 to 75`);
  info.push(`one person per ${(open.length / Math.max(1, people.length)).toFixed(0)} open tiles, one deco per ${(open.length / Math.max(1, count(all, 'deco'))).toFixed(0)}`);
  return { errors, warnings, info, lit, sim, run };
}

// A generous solver: floods the body's way in and opens everything that could be opened by now, again and again.
// `lonely` is the same with nobody alive, to find dead ends after a massacre.
function solve(sim, def, all, people, lonely) {
  const g = sim.grid, w = g.w, open = new Set(), powers = new Set(['reach', 'hum', ...(def.unlock || [])]), order = [], flags = new Set(), gone = new Set();
  const doorOf = new Map(), start = all.find((e) => e.type === 'spawn'), living = new Map(people.map((p) => [p.id, p]));
  for (const d of sim.doors) { if (d.open > 0.6) open.add(d.id); for (let r = Math.floor(d.y - d.h / 2); r < d.y + d.h / 2; r++) for (let c = Math.floor(d.x - d.w / 2); c < d.x + d.w / 2; c++) doorOf.set(r * w + c, d); }
  const shut = (c, r) => { const d = doorOf.get(r * w + c); return !!d && !open.has(d.id); }, wall = (c, r) => g.solid(c, r) || shut(c, r);
  let seen, from, max = Math.max(def.startMass || 3, def.floorMass || 3);
  const flood = () => {
    seen = new Uint8Array(w * g.h); from = new Int32Array(w * g.h).fill(-1);
    const list = [Math.floor(start.y) * w + Math.floor(start.x)]; seen[list[0]] = 1;
    for (let i = 0; i < list.length; i++) { const k = list[i], c = k % w, r = (k / w) | 0; for (const [a, b] of N8) { const n = (r + b) * w + c + a; if (!seen[n] && !wall(c + a, r + b)) { seen[n] = 1; from[n] = k; list.push(n); } } }
  };
  const at = (x, y) => seen[Math.floor(y) * w + Math.floor(x)] === 1;
  const reachable = (o, range = C.reach + max * C.reachPerMass) => { for (let r = Math.floor(o.y - range); r <= o.y + range; r++) for (let c = Math.floor(o.x - range); c <= o.x + range; c++) if (c >= 0 && r >= 0 && c < w && r < g.h && at(c + 0.5, r + 0.5) && Math.hypot(c + 0.5 - o.x, r + 0.5 - o.y) < range && !raycast(wall, c + 0.5, r + 0.5, o.x, o.y)) return true; return false; };
  const touches = (o) => { for (let r = Math.floor(o.y - o.h / 2) - 1; r <= o.y + o.h / 2; r++) for (let c = Math.floor(o.x - o.w / 2) - 1; c <= o.x + o.w / 2; c++) if (at(c + 0.5, r + 0.5)) return true; return false; };
  const blocked = (p) => (c, r) => { const t = g.at(c, r); if (t === TILE.SOLID || t === TILE.NARROW) return true; const d = doorOf.get(r * w + c); return !!d && !open.has(d.id) && !(d.kind === 'slide' && !d.locked) && !(d.kind === 'clear' && !d.locked && clearance(p).includes(d.color)); };
  const walks = (p, x, y) => { const fake = { ...sim, grid: g, personBlocked: (_, c, r) => blocked(p)(c, r) }; return findPath(fake, { x: p.x, y: feetOf(p), clear: clearance(p) }, x, y, 20000)?.reached; };
  const allActions = () => [...(def.rules || []).filter((r) => conds(r.when)).flatMap((r) => r.do), ...(def.start || []), ...all.filter((d) => d.do && usable(d)).flatMap((d) => [...d.do, ...(d.undo || [])])];
  const usable = (d) => {
    if (d.type === 'human' || !d.do) return false;
    if (['lever', 'valve', 'breaker'].includes(d.type) && reachable(d)) return true;
    if (lonely || !powers.has('thread')) return false;
    return [...living.values()].some((p) => p.kind !== 'suit' && (!d.clear || clearance(p).includes(d.clear)) && reachable({ x: p.x, y: feetOf(p) - 1.4 }, C.threadRange) && walks(p, d.x, Math.floor(d.y) + 0.9));
  };
  const conds = (when) => [when].flat().every((raw) => {
    if (raw[0] === '!') return true;
    const [kind, id] = raw.split(':'), o = all.find((e) => e.id === id);
    if (/^mass>=/.test(raw)) return max >= +raw.slice(6);
    if (!id) return true;
    if (kind === 'zone') return o && touches(o);
    if (kind === 'used') return o && usable(o);
    if (kind === 'open') return open.has(id);
    if (kind === 'flag') return flags.has(id) || id.startsWith('eaten:');
    if (kind === 'zonehost' || kind === 'held') return !lonely && powers.has('thread');
    if (kind === 'zoneany') return !lonely;
    if (kind === 'dead' || kind === 'eaten') return lonely || (o && reachable({ x: o.x, y: feetOf(o) - 0.9 }));
    return true;
  });
  for (let more = true, n = 0; more && n < 60; n++) {
    more = false; flood();
    if (!lonely) max = Math.min(C.maxMass, Math.max(max, (def.startMass || 3) + people.filter((p) => reachable({ x: p.x, y: feetOf(p) - 0.9 }) && (gone.add(p.id), true)).length));
    for (const a of allActions()) {
      if (a[0] === 'give' && !powers.has(a[1])) { powers.add(a[1]); order.push('+' + a[1]); more = true; }
      if (a[0] === 'flag' && !flags.has(a[1])) { flags.add(a[1]); more = true; }
      if (['open', 'toggle', 'break', 'unlock'].includes(a[0]) && doorName(a[1]) && !open.has(a[1])) { open.add(a[1]); order.push(a[1]); more = true; }
      if (a[0] === 'spawn') { const p = typeof a[1] === 'string' ? def.spawns?.[a[1]] || def.legend[a[1]] : a[1], m = p?.at && sim.marks[p.at]; if (p?.type === 'human' && m && !living.has(p.id)) { living.set(p.id, { ...p, x: m.x, y: m.y }); more = true; } }
    }
    if (more) continue;
    for (const d of sim.doors) {
      if (open.has(d.id) || !touches(d)) continue;
      const people = [...living.values()], ok = { grate: true, plank: powers.has('surge'), glass: true, heavy: max >= C.heavyMass,
        slide: !d.locked && !lonely && people.some((p) => walks(p, d.x, d.y)), clear: !d.locked && !lonely && people.some((p) => clearance(p).includes(d.color) && walks(p, d.x, d.y)) }[d.kind];
      if (ok) { open.add(d.id); order.push(d.id); more = true; break; }
    }
  }
  function doorName(id) { return sim.doors.some((d) => d.id === id); }
  return {
    at, order, exitsLeft: all.filter((e) => e.type === 'exit' && !touches(e)), shut: sim.doors.filter((d) => !open.has(d.id)).map((d) => `${d.id} (${d.kind})`),
    path(e) { if (!e) return null; for (let r = Math.floor(e.y - e.h / 2); r < e.y + e.h / 2; r++) for (let c = Math.floor(e.x - e.w / 2); c < e.x + e.w / 2; c++) if (at(c, r)) { const out = []; for (let k = r * w + c; k >= 0; k = from[k]) out.unshift([k % w + 0.5, ((k / w) | 0) + 0.5]); return out; } return null; },
  };
}
const CLEAR = { hand: ['white'], cook: ['white'], tech: ['white', 'orange'], operator: ['white', 'orange'], officer: ['white', 'orange', 'navy'], guard: ['white', 'orange'], burner: ['white', 'orange'], suit: ['white', 'orange', 'navy'], captain: ['white', 'orange', 'navy', 'red'] };
const feetOf = (p) => (p.box ? p.box.y1 : p.y);
const clearance = (p) => p.clear || CLEAR[p.kind] || ['white'];

// Groups the cells where a person can stand into areas joined by steps, small drops and ladders.
function walkAreas(sim) {
  const g = sim.grid, w = g.w, seen = new Set(), out = [];
  const stand = (c, r) => canStand(sim, c, r) && g.backAt(c, r) !== BACK.DUCT;
  for (let r = 1; r < g.h - 1; r++) for (let c = 1; c < w - 1; c++) {
    if (seen.has(r * w + c) || !stand(c, r)) continue;
    const a = { x0: c, x1: c, y0: r, y1: r, cells: new Set([r * w + c]) }, list = [[c, r]];
    for (let i = 0; i < list.length; i++) {
      const [x, y] = list[i];
      a.x0 = Math.min(a.x0, x); a.x1 = Math.max(a.x1, x); a.y0 = Math.min(a.y0, y); a.y1 = Math.max(a.y1, y);
      for (const [p, q] of [[x - 1, y], [x + 1, y], [x - 1, y - 1], [x + 1, y - 1], [x - 1, y + 1], [x + 1, y + 1], ...(g.ladder(x, y) ? [[x, y - 1]] : []), ...(g.ladder(x, y + 1) ? [[x, y + 1]] : [])]) {
        if (a.cells.has(q * w + p) || !(stand(p, q) || g.ladder(p, q))) continue;
        a.cells.add(q * w + p); list.push([p, q]);
      }
    }
    a.cells.forEach((k) => seen.add(k)); a.size = a.cells.size; out.push(a);
  }
  return out;
}

function actions(def) {
  const out = [], take = (list) => { for (const a of list || []) if (Array.isArray(a)) { out.push(a); if (a[0] === 'if') { take(a[2]); take(a[3]); } if (a[0] === 'rollcall') take(a[1]); } };
  take(def.start); for (const r of def.rules || []) take(r.do);
  for (const e of [...Object.values(def.legend || {}), ...(def.entities || [])]) { take(e.do); take(e.undo); }
  return out;
}
const spawned = (def) => new Set(actions(def).filter((a) => a[0] === 'spawn' && typeof a[1] === 'string').map((a) => a[1]));
const near = (e, x, y, pad) => Math.abs(x - e.x) < e.w / 2 + pad && Math.abs(y - e.y) < e.h / 2 + pad;
const find = (rows, ch) => { const r = rows.findIndex((s) => s.includes(ch)); return `(${rows[r].indexOf(ch)}, ${r})`; };
const count = (all, type) => all.filter((e) => e.type === type).length;
const tally = (list, key) => Object.entries(list.reduce((n, e) => ({ ...n, [e[key]]: (n[e[key]] || 0) + 1 }), {})).map(([k, v]) => `${v} ${k}`).join(', ');
function pockets(cells) {
  const left = new Set(cells.map(String)), out = [];
  for (const s of cells) { if (!left.delete(String(s))) continue; const p = [s]; for (let i = 0; i < p.length; i++) for (const [a, b] of N8) { const n = [p[i][0] + a, p[i][1] + b]; if (left.delete(String(n))) p.push(n); } out.push(p); }
  return out;
}

if (process.argv[1]?.endsWith('validate.mjs')) {
  const args = process.argv.slice(2), ids = args.filter((a) => !a.startsWith('-')), list = LEVELS.filter((l) => (ids.length ? ids.includes(l.id) : true));
  let bad = 0;
  for (const id of ids) if (!LEVELS.some((l) => l.id === id)) { console.log(`no level called ${id}`); bad++; }
  for (const def of list) {
    const v = validate(def);
    bad += v.errors.length;
    console.log(`${v.errors.length ? 'FAIL' : 'ok  '} ${def.id}: ${v.errors.length} errors, ${v.warnings.length} warnings`);
    for (const e of v.errors) console.log('  ERROR ' + e);
    for (const e of v.warnings) console.log('  warn  ' + e);
    for (const e of v.info) console.log('        ' + e);
    if (args.includes('--light')) for (let r = 0; r < v.sim.grid.h; r++) console.log(String(r).padStart(3) + ' ' + Array.from({ length: v.sim.grid.w }, (_, c) => (v.sim.grid.solid(c, r) ? '#' : v.lit[r * v.sim.grid.w + c] ? '.' : ' ')).join(''));
  }
  process.exit(bad ? 1 : 0);
}
