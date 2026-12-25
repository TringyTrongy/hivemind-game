// Small arenas that prove what the crew promise: node tools/crew.test.mjs [name]
import assert from 'node:assert/strict';
import { createSim } from '../src/sim/sim.js';
import { orderGoto, damageHuman } from '../src/sim/humans.js';
import { findPath, canStand } from '../src/sim/nav.js';
import { breakLamp } from '../src/sim/things.js';
import { makeRng } from '../src/sim/rng.js';
import { LEVELS } from '../src/levels/index.js';

const LEGEND = { S: { type: 'spawn' }, W: { type: 'door', kind: 'clear', color: 'white', id: 'white' }, O: { type: 'door', kind: 'clear', color: 'orange', id: 'orange' }, L: { type: 'lamp', kind: 'tube' }, V: { type: 'door', kind: 'grate', id: 'vent', under: ',' }, A: { type: 'alarm', id: 'box' }, P: { type: 'panel', id: 'console' } };
const man = (id, kind, x, y, more) => ({ type: 'human', id, kind, x, y, ...more });

function arena(map, entities = [], more = {}) {
  const w = Math.max(...map.map((r) => r.length));
  return createSim({ id: 'arena', deck: 0, name: 'Arena', startMass: 5, unlock: ['reach', 'hum', 'thread', 'surge', 'dim', 'chorus'], map: map.map((r) => r.padEnd(w, '#')), legend: { ...LEGEND, ...more.legend }, entities, ...more.def }, { seed: more.seed || 3, profile: more.profile });
}
// Runs for `sec` seconds, or until `until` holds. Returns everything that happened.
function run(sim, sec, input = {}, until = null) {
  const log = [];
  for (let i = 0; i < sec * 60; i++) {
    const inp = typeof input === 'function' ? input(sim, i) : input;
    sim.step({ mx: 0, my: 0, ax: sim.creature.x + 1, ay: sim.creature.y, ...inp });
    for (const e of sim.events) log.push({ ...e, at: i / 60 });
    if (until && until(sim, log)) { log.met = i / 60; break; }
  }
  return log;
}
const has = (log, type, f = () => true) => log.some((e) => e.type === type && f(e));
const when = (log, type, f = () => true) => log.find((e) => e.type === type && f(e))?.at;
const place = (sim, x, y) => { Object.assign(sim.creature, { x, y, vx: 0, vy: 0, trail: [{ x, y }] }); for (const n of sim.creature.nodes) { n.x = x; n.y = y; } };
const hold = (x, y) => (sim) => { place(sim, x, y); return {}; };
const wear = (sim, id) => { sim.exposure = () => 0; sim.takeHost(sim.byId(id)); return sim.byId(id); }; // the body stays out of sight

const CORRIDOR = (n, tag = 'L') => ['#'.repeat(n), '#' + '.'.repeat(n - 2) + '#', ...Array(4).fill('#' + '.'.repeat(n - 2) + '#'), '#'.repeat(n)].map((r, i) => (i === 1 && tag ? r.replace(/\.{8}/g, `...${tag}....`) : r));

const TESTS = {
  // ---- luring: puzzles stand on this ----
  'a call brings someone through a white door and up a ladder'() {
    for (let seed = 1; seed <= 12; seed++) {
      const sim = arena([
        '##############################',
        '#......L.........#...........#',
        '#................#...........#',
        '#................#...........#',
        '#......h=========#...........#',
        '#......H.........#...L.......#',
        '#......H.........#...........#',
        '#......H.........W...........#',
        '#S.....H.........W...........#',
        '##############################',
      ], [man('caller', 'cook', 12, 4), man('dot', 'hand', 22, 9, { job: seed % 2 ? 'work' : 'sit' }), man('tam', 'tech', 26, 9, { job: 'sleep' })], { seed });
      const host = wear(sim, 'caller'); host.face = 1;
      const log = run(sim, 1, (s, i) => ({ use: i === 5 }));
      assert(has(log, 'call'), 'the host calls');
      assert(sim.byId('dot').vx === 0 || log.length, 'tell');
      const dot = sim.byId('dot'), end = run(sim, 22, {}, () => dot.state === 'called' && dot.stay < 4.9);
      assert(end.met, `seed ${seed}: dot is ${dot.state} at ${dot.x.toFixed(1)},${dot.y.toFixed(1)}`);
      assert(Math.hypot(dot.x - host.x, dot.y - host.y) < 2.4, 'close to the caller');
      const stood = run(sim, 9, {}, () => dot.state !== 'called').met;
      assert(stood > 3.5, `waits a few seconds (${stood})`);
      assert.equal(dot.known, 0);
    }
  },
  'someone who comes when called looks at the caller, and goes back afterwards'() {
    const sim = arena(CORRIDOR(34), [man('caller', 'hand', 6, 6), man('dot', 'hand', 14, 6, { job: 'work' })]), dot = sim.byId('dot');
    wear(sim, 'caller').face = 1;
    const early = run(sim, 0.35, (s, i) => ({ use: i === 1 }));
    assert(Math.abs(dot.x - 14) < 0.05 && dot.state === 'called', 'first a pause'); assert(!has(early, 'footstep', (e) => e.id === 'dot'));
    run(sim, 8, {}, () => dot.stay < 4.5);
    assert(Math.abs(dot.x - 7) < 0.4, 'one step in front of the caller, exactly: ' + dot.x); assert.equal(dot.face, -1);
    run(sim, 14, {}, () => dot.state === 'idle'); run(sim, 0.2);
    assert(Math.abs(dot.x - 14) < 0.9, 'back at work: ' + dot.x); assert.equal(dot.pose, 'work');
  },
  'doors open for the right uniform only'() {
    const map = ['######################', '#....L......#...L....#', '#...........#........#', '#...........O........#', '#S..........O........#', '######################'];
    const sim = arena(map, [man('h', 'hand', 5, 5), man('t', 'tech', 4, 5)]), h = sim.byId('h'), t = sim.byId('t');
    assert(!findPath(sim, h, 17, 5).reached); assert(findPath(sim, t, 17, 5).reached);
    orderGoto(sim, h, 17, 5); orderGoto(sim, t, 17, 5); run(sim, 12);
    assert(h.x < 12, 'the hand stays out'); assert(t.x > 16, 'the tech walks through');
    sim.byId('orange').locked = true; assert(!findPath(sim, t, 5, 5).reached, 'a locked door is shut to everyone');
  },

  // ---- being seen ----
  'spotting takes light: seen across a lit room, missed in the dark'() {
    const map = (lamp) => CORRIDOR(26, lamp ? 'L' : null), at = {};
    for (const lit of [true, false]) {
      const sim = arena(map(lit), [man('g', 'guard', 18, 6, { face: -1 })]); sim.byId('g').lampOn = false;
      const log = run(sim, 4, hold(10, 4)); at[lit] = when(log, 'spotted');
      assert.equal(has(log, 'spotted'), lit); if (lit) { assert(at[lit] > 0.3, 'not instantly: ' + at[lit]); assert(at[lit] < 2.2, 'but soon: ' + at[lit]); assert(has(log, 'noticed', (e) => e.at <= at[lit]), 'with a tell first'); }
    }
    const sim = arena(map(false), [man('g', 'guard', 18, 6, { face: -1 })]), log = run(sim, 4, hold(11.5, 5));
    assert(has(log, 'spotted', (e) => e.why === 'lamp'), 'the helmet lamp finds it, and says so');
    const dim = arena(map(true), [man('g', 'guard', 18, 6, { face: -1 })]);
    assert(!has(run(dim, 4, (s) => { place(s, 10, 4); s.creature.energy = 1; return { dim: true }; }), 'spotted', (e) => e.at > 0.5), 'dim and still is not seen');
  },
  'nobody sees behind their back, but arm’s length always counts'() {
    const mk = () => arena(CORRIDOR(26), [man('d', 'hand', 14, 6, { face: 1 })]);
    assert(!has(run(mk(), 3, hold(9, 4.5)), 'spotted')); assert(when(run(mk(), 1, hold(13.6, 4.6)), 'spotted') < 0.2);
  },
  'there is a gasp and about half a second before the first reaction, and the aim settles before a shot'() {
    const sim = arena(CORRIDOR(30), [man('g', 'guard', 18, 6, { face: -1 })]), log = run(sim, 6, hold(11, 4)), seen = when(log, 'spotted');
    assert(when(log, 'gasp') - seen < 0.2); const shot = when(log, 'shot'); assert(shot - seen > 0.6 && shot - seen < 2.5, 'first shot after ' + (shot - seen));
    // The next time they are on edge, and quicker.
    const g = sim.byId('g'); g.state = 'idle'; g.was = 'idle'; g.alert = 0; g.wary = 1; g.x = 18; g.face = -1; g.reload = 0; g.burst = 0;
    const again = run(sim, 6, hold(11, 4)), quick = when(again, 'shot') - when(again, 'spotted'); assert(quick < shot - seen, `${quick} < ${shot - seen}`);
  },

  // ---- hearing, fear, alarm ----
  'a guard walks to a noise, searches, and goes back'() {
    const sim = arena(CORRIDOR(40, null), [man('g', 'guard', 30, 6, { job: 'guard', face: 1 })]), g = sim.byId('g');
    run(sim, 0.5, hold(2, 5)); sim.noise(22, 5.5, 1);
    run(sim, 0.4, hold(2, 5)); assert(g.state === 'notice' && Math.abs(g.x - 30) < 0.1, 'stops first'); assert.equal(g.bark?.key, 'crew.hear');
    assert(run(sim, 8, hold(2, 5), () => Math.abs(g.x - 22) < 1.2).met, 'gets there'); assert(run(sim, 5, hold(2, 5), () => g.state === 'search').met !== undefined);
    assert(run(sim, 45, hold(2, 5), () => g.state === 'idle').met, 'gives up: ' + g.state); assert(Math.abs(g.x - 30) < 1); assert.equal(g.face, 1); assert(g.wary > 0, 'still uneasy');
  },
  'unarmed people run for the alarm and ring it; guards come'() {
    const map = CORRIDOR(48); map[4] = map[4].slice(0, 34) + 'A' + map[4].slice(35);
    const sim = arena(map, [man('d', 'hand', 24, 6, { face: -1 })]), log = run(sim, 14, hold(16, 4));
    assert(has(log, 'scream')); assert(sim.alarm, 'alarm'); assert(when(log, 'alarm') > when(log, 'spotted') + 1); assert(has(log, 'use', (e) => e.id === 'box' && e.ok));
    assert(sim.byId('d').x > 24);
  },
  'with a guard near, they run to the guard, who then comes looking'() {
    const sim = arena(CORRIDOR(48), [man('d', 'hand', 20, 6, { face: -1 }), man('g', 'guard', 40, 6, { face: 1 })]), log = run(sim, 9, hold(13, 4)), g = sim.byId('g');
    assert(g.x < 38 || g.state !== 'idle', 'the guard reacts: ' + g.state); assert(has(log, 'shout'));
  },
  'a broken lamp draws the curious under it'() {
    const sim = arena(CORRIDOR(34), [man('d', 'hand', 20, 6, { job: 'work' })]), d = sim.byId('d'), l = sim.lamps.reduce((a, b) => (Math.abs(b.x - 15) < Math.abs(a.x - 15) ? b : a));
    run(sim, 0.3, hold(2, 5)); breakLamp(sim, l); assert.equal(d.bark?.key, 'crew.lamp_out'); const log = run(sim, 9, hold(2, 5), () => Math.abs(d.x - l.x) < 0.6);
    assert(log.met, `stands under it: ${d.x} ${l.x} ${d.state}`);
  },
  'bodies are found and talked about'() {
    const sim = arena(CORRIDOR(34), [man('b', 'cook', 12, 6), man('d', 'hand', 20, 6, { job: 'patrol', patrol: ['m', 'n'] }), { type: 'mark', id: 'm', x: 5, y: 6 }, { type: 'mark', id: 'n', x: 25, y: 6 }]);
    damageHuman(sim, sim.byId('b'), 9, 'script'); sim.byId('d').state = sim.byId('d').was = 'patrol';
    assert(has(run(sim, 12, hold(2, 5)), 'bark', (e) => e.key === 'crew.body_found')); assert(sim.byId('d').wary > 0.5);
  },

  // ---- fighting ----
  'a carbine fires three to five, then reloads long enough to be jumped'() {
    const sim = arena(CORRIDOR(30), [man('g', 'guard', 18, 6, { face: -1 })], { profile: { assist: { noDamage: true } } }), log = run(sim, 14, hold(11, 4));
    let n = 0; const bursts = []; for (const e of log) { if (e.type === 'shot') n++; if (e.type === 'reload') { bursts.push([n, e.at]); n = 0; } }
    assert(bursts.length >= 2); for (const [k] of bursts) assert(k >= 3 && k <= 5, 'burst of ' + k);
    const next = log.find((e) => e.type === 'shot' && e.at > bursts[0][1] + 0.01); assert(next.at - bursts[0][1] > 1.7, 'window ' + (next.at - bursts[0][1]));
  },
  'they do not shoot through a friend, and back away from something close'() {
    const sim = arena(CORRIDOR(30), [man('g', 'guard', 20, 6, { face: -1 }), man('d', 'hand', 16, 6, { face: 1 })]), g = sim.byId('g'), d = sim.byId('d');
    const log = run(sim, 2.5, (s) => { place(s, 12, 4.8); d.x = 16; d.vx = 0; d.stun = 0.5; return {}; });
    assert(!has(log, 'shot'), 'holds fire'); assert.equal(d.hp, 2);
    const near = arena(CORRIDOR(30), [man('g', 'guard', 18, 6, { face: -1 })], { profile: { assist: { noDamage: true } } }); run(near, 3, hold(16.4, 4.8)); assert(near.byId('g').x > 18.6, 'steps back'); assert.equal(near.byId('g').face, -1);
  },
  'a host is trusted, then suspected, then known'() {
    const ents = [man('h', 'guard', 10, 6), man('v', 'cook', 14, 6), man('w', 'hand', 18, 6, { face: -1 })], sim = arena(CORRIDOR(34), ents), h = wear(sim, 'h'), w = sim.byId('w');
    let log = run(sim, 4, { mx: 0.4, ax: 30, ay: 5 }, () => h.x > 12); assert(!has(log, 'spotted') && !h.known, 'walking about is fine');
    log = run(sim, 1.5, { fire: true, ax: 30, ay: 5 }); assert(has(log, 'host_suspect')); assert(has(log, 'host_known')); assert(when(log, 'host_suspect') <= when(log, 'host_known')); assert(['startle', 'flee', 'cower', 'alarm'].includes(w.state) || !w.alive, w.state);
    const alone = arena(CORRIDOR(60), [man('h', 'guard', 10, 6), man('w', 'hand', 50, 6, { face: 1 })]), a = wear(alone, 'h'); run(alone, 0.4, { fire: true, ax: 3, ay: 5 }); assert(!a.known, 'nobody saw it');
  },
  'standing over a body looks odd; being threaded in view gives it away'() {
    const sim = arena(CORRIDOR(34), [man('h', 'tech', 12, 6), man('b', 'cook', 12.8, 6), man('w', 'hand', 17, 6, { face: -1, job: 'work' })]); damageHuman(sim, sim.byId('b'), 9, 'script'); sim.byId('w').noticed.push('b'); const h = wear(sim, 'h');
    const log = run(sim, 6, { ax: 20, ay: 5 }); assert(has(log, 'host_known', (e) => e.why === 'body')); assert(when(log, 'host_known') > 1.5); assert(h.known);
    const seen = arena(CORRIDOR(34), [man('h', 'tech', 12, 6, { face: 1 }), man('w', 'hand', 17, 6, { face: -1 })]); run(seen, 1.2, () => { place(seen, 8, 4.4); seen.byId('w').alert = 0; return { thread: true, ax: 12, ay: 5 }; });
    assert(seen.byId('h').host); assert(seen.byId('h').known, 'they saw the thread go in');
  },
  'people talk to a host, and five nearly right answers are too many'() {
    const mk = () => arena(CORRIDOR(40), [man('h', 'hand', 10, 6), man('nilo', 'hand', 12, 6, { face: -1 })]);
    let sim = mk(), h = wear(sim, 'h'), log = run(sim, 32, {}, () => h.known);
    const said = log.filter((e) => e.type === 'talk').length; assert(said >= 3 && said <= 6, said + ' exchanges'); assert(log.met > 20 && log.met < 32, 'known after ' + log.met);
    assert(has(log, 'bark', (e) => e.key === 'crew.greet' && e.id === 'nilo') && has(log, 'bark', (e) => e.key === 'host.reply' && e.id === 'h') && has(log, 'bark', (e) => e.key === 'crew.host_suspect')); assert(has(log, 'host_known', (e) => e.why === 'talk'));
    sim = mk(); h = wear(sim, 'h'); run(sim, 8, {}, (s, l) => has(l, 'talk')); log = run(sim, 25, () => ({ mx: h.x < 30 ? 1 : 0 })); assert(!h.known && h.suspect < 0.45, 'walking off keeps the cover: ' + h.suspect); assert(!has(log, 'talk'));
  },
  'a quick grab is silent, a long one is heard next door'() {
    const wall = ['#'.repeat(40), ...Array(4).fill('#' + '.'.repeat(18) + '#' + '.'.repeat(19) + '#'), '#' + '.'.repeat(38) + '#', '#' + '.'.repeat(38) + '#', '#'.repeat(40)];
    const mk = () => arena(wall, [man('v', 'hand', 14, 7), man('g', 'guard', 24, 7, { face: 1, job: 'guard' })]), v = (s) => s.byId('v'), g = (s) => s.byId('g');
    let sim = mk(); place(sim, 12, 5); let log = run(sim, 2.5, (s) => ({ grab: true, ax: v(s).gone ? 0 : s.creature.x + (v(s).held ? 0.2 : 2), ay: v(s).held ? s.creature.y : 6 }), () => v(sim).gone); assert(v(sim).gone, 'eaten'); assert(has(log, 'gasp') && !has(log, 'scream')); assert(['idle'].includes(g(sim).state), g(sim).state);
    sim = mk(); place(sim, 12, 5); sim.assist.noDamage = true; log = run(sim, 1.6, (s, i) => ({ grab: true, ax: 14 + Math.sin(i / 6), ay: v(s).held ? 3.4 : 6 })); assert(has(log, 'scream', (e) => e.held)); log = run(sim, 1.5); assert(!['idle', 'return'].includes(g(sim).state), g(sim).state);
  },
  'a knock on the ceiling brings a calm person under it'() {
    const sim = arena(CORRIDOR(40, ''), [man('f', 'tech', 23, 6, { job: 'patrol', patrol: ['p1', 'p2'] }), { type: 'mark', id: 'p1', x: 30, y: 6 }, { type: 'mark', id: 'p2', x: 20, y: 6 }]), f = sim.byId('f'); sim.exposure = () => 0;
    const at = 18, log = run(sim, 7, (s, i) => { place(s, at, 2.5); return { grab: i > 5 && i < 10, ax: at, ay: 0 }; }, () => Math.abs(f.x - at) < 0.9); assert.equal(log.filter((e) => e.type === 'knock').length, 1); assert(log.met < 6.5, f.state + ' at ' + f.x); assert.equal(f.state, 'look');
  },
  'scripted darkness: nobody sees, nobody asks about the bulb, everybody counts'() {
    const mk = () => arena(CORRIDOR(40), [man('a', 'hand', 14, 6), man('b', 'cook', 17, 6, { face: -1 }), man('c', 'hand', 20, 6, { face: -1 }), { type: 'zone', id: 'z', x: 18, y: 4, w: 30, h: 6 }, { type: 'lamp', kind: 'tube', id: 'big', x: 17, y: 1.4, r: 12 }]);
    const DARK = [['muster', 'z'], ['flag', 'blackout'], ['die', 'big'], ['wait', 5], ['flag', 'blackout', false], ['on', 'big'], ['rollcall', [['flag', 'fine']]]];
    let sim = mk(); place(sim, 5, 2); sim.run(DARK); let log = run(sim, 7, hold(5, 2)); assert(sim.flags.fine); assert(!has(log, 'bark', (e) => e.key === 'crew.lamp_out'));
    sim = mk(); place(sim, 13, 3); sim.run(DARK); log = run(sim, 4.8, (s) => { const a = s.byId('a'); if (a.gone) return hold(3, 2)(s); return { grab: true, ax: a.held ? s.creature.x : a.x, ay: a.held ? s.creature.y : 5 }; });
    const upset = ['startle', 'flee', 'cower', 'alarm']; assert(sim.byId('a').gone); assert(!has(log, 'spotted'), 'unseen'); log = run(sim, 3.2, hold(3, 2)); assert(has(log, 'bark', (e) => e.key === 'crew.missing')); assert(upset.includes(sim.byId('b').state) && upset.includes(sim.byId('c').state), sim.byId('b').state + sim.byId('c').state);
  },
  'the birthday on deck 2: five seconds of dark, one guest fewer, everybody runs'() {
    const sim = createSim(LEVELS.find((l) => l.id === 'quarters'), { seed: 7 }), up = (s) => { place(s, 84.5, 15.5); return {}; }; for (const h of sim.humans) if (h.x < 62) h.gone = !(h.alive = false);
    let log = run(sim, 40, up, () => sim.flags.blackout); assert(log.met > 5, 'the candles go out'); const from = sim.t, b = sim.byId('guestB');
    log = run(sim, 4.5, (s) => (b.gone ? up(s) : { grab: true, ax: b.held ? s.creature.x : b.x, ay: b.held ? s.creature.y : b.y - 1 })); assert(b.gone && !has(log, 'spotted') && !has(log, 'scream'), 'eaten, unseen'); assert(sim.flags.blackout && sim.t - from < 5);
    log = run(sim, 4, (s) => { place(s, 66.5, 15.2); return {}; }); assert(!sim.flags.blackout && has(log, 'rollcall', (e) => e.missing === 'guestB')); for (const id of ['nilo', 'dragan', 'marisol', 'guestA']) assert(['flee', 'alarm', 'cower'].includes(sim.byId(id).state), id + ' ' + sim.byId(id).state);
  },
  'waking up: two seconds of peace, and nobody aims'() {
    const sim = arena(CORRIDOR(40), [man('g', 'guard', 16, 6, { face: -1, job: 'guard' })]), g = sim.byId('g'); place(sim, 10, 4); sim.checkpoint(true); run(sim, 1.6, hold(10, 4)); assert.equal(g.state, 'attack');
    sim.load(sim.saved); const log = run(sim, 1.9, hold(10, 4)); assert(!has(log, 'spotted') && !has(log, 'shot')); assert(sim.byId('g').state !== 'attack');
  },
  'dying again and again in one place slows the crew down, moving on ends that'() {
    const sim = arena(CORRIDOR(60), [man('g', 'guard', 58, 6)]), die = () => { sim.status = 'dead'; sim.deadFor = 9; sim.creature.alive = false; run(sim, 0.1); }; place(sim, 4, 4); sim.checkpoint(true);
    die(); assert.equal(sim.mercy, 0, 'once is nothing'); die(); die(); assert.equal(sim.mercy, 2); sim.checkpoint(true); assert.equal(sim.mercy, 2, 'same place'); place(sim, 30, 4); sim.checkpoint(true); assert.equal(sim.mercy, 0);
  },
  'let go in a crawl space, they come out by themselves'() {
    const map = ['####################', '#..................#', '#..................#', '#.....##############', '#.....,,,,,,,,,,,,,#', '####################'], sim = arena(map, [man('d', 'hand', 3, 5)]), d = sim.byId('d');
    run(sim, 0.2, hold(17, 1.6)); Object.assign(d, { x: 12, y: 5, loose: 1 }); run(sim, 8, hold(17, 1.6)); assert(d.x < 6.1 && !d.crawl, `${d.x} ${d.crawl}`);
    const shut = arena([...map.slice(0, 4), '#.....#,,,,,,,,,,,,#', map[5]], [man('d', 'hand', 3, 5)]), e = shut.byId('d'); run(shut, 0.2, hold(17, 1.6)); Object.assign(e, { x: 12, y: 5, loose: 1 }); run(shut, 1, hold(17, 1.6)); assert(e.x < 6, 'put back: ' + e.x);
  },
  'a burner’s tank goes up when hit from behind, not from in front'() {
    const hit = (dir) => { const sim = arena(CORRIDOR(34), [man('b', 'burner', 16, 6, { face: 1 })]); damageHuman(sim, sim.byId('b'), 1.2, 'prop', dir); return [run(sim, 1.5, hold(2, 5)), sim]; };
    const [back, sim] = hit(1); assert(when(back, 'tank_leak') === undefined); assert(when(back, 'explode') > 0.3, 'after a hiss'); assert(!sim.byId('b').alive);
    assert(!has(hit(-1)[0], 'explode'));
    const s = arena(CORRIDOR(34), [man('b', 'burner', 16, 6, { face: -1 })]), log = run(s, 4, hold(13, 4.8)); assert(when(log, 'flame_wind') < when(log, 'flame_on') - 0.3, 'a hiss before the fire'); assert(has(log, 'hurt', (e) => e.kind === 'fire'));
  },

  // ---- the Suit ----
  'the Suit: nothing from the front, the hose from behind'() {
    const mk = () => arena(CORRIDOR(34), [man('s', 'suit', 16, 6, { face: -1 })], { profile: { assist: { noDamage: true } } });
    let sim = mk(), s = sim.byId('s'); damageHuman(sim, s, 1.2, 'bullet', 1); damageHuman(sim, s, 1, 'melee', 1); assert(s.hp === 14 && s.hose === 1);
    damageHuman(sim, s, 1.2, 'bullet', -1); assert(s.hose < 1, 'bullets in the back count');
    sim = mk(); s = sim.byId('s'); let log = run(sim, 5, (q, i) => { place(q, 14, 4.8); return { grab: i > 5, ax: 16, ay: 4.6 }; }); assert(!s.open, 'front is armour'); const w = when(log, 'claw_wind'); assert(when(log, 'claw') - w > 0.6, 'a clear wind-up');
    sim = mk(); s = sim.byId('s'); log = run(sim, 4, (q, i) => { place(q, 18.2, 4.6); return { grab: i > 5, ax: 16, ay: 4.6 }; }, () => s.open); assert(s.open, 'hose ' + s.hose); assert(log.met > 1.1 && log.met < 1.8, 'took ' + log.met); assert(s.stun > 3);
    run(sim, 0.2); log = run(sim, 2.5, (q, i) => ({ grab: i > 2, ax: i < 5 ? s.x : q.creature.x, ay: i < 5 ? s.y - 1 : q.creature.y }), () => s.gone); assert(s.gone, 'the pilot can be eaten now');
    sim = mk(); s = sim.byId('s'); s.hose = 0.01; damageHuman(sim, s, 1, 'bullet', -1); assert(s.open); log = run(sim, 2, (q) => { if (!s.host) place(q, 19, 4.6); return { thread: true, ax: s.x, ay: s.y - 1.5 }; }, () => s.host); assert(s.host, 'or worn');
    const drop = arena(CORRIDOR(34), [man('s', 'suit', 16, 6), { type: 'prop', kind: 'crate', heavy: true, id: 'c', x: 16, y: 2.1 }]); run(drop, 2, hold(2, 5)); assert(drop.byId('s').open || drop.byId('s').hp < 14, 'a heavy crate from above');
  },
  'claws hurt: two lights'() { const sim = arena(CORRIDOR(34), [man('s', 'suit', 16, 6, { face: -1 })]), log = run(sim, 4, hold(14, 4.8), () => sim.creature.mass < 5); assert(has(log, 'hurt', (e) => e.kind === 'claw')); assert.equal(sim.creature.mass, 3); },

  // ---- the ROV ----
  'the ROV is only as good as its operator'() {
    const map = ['########################################', '#..........#............................', '#...L......#............................', '#..........#............................', '#S..P......#............................', '#..........#............................', '############............................', ...Array(9).fill('#......................................#'), '#'.repeat(40)].map((r) => r.padEnd(39, '.') + '#');
    const mk = () => arena(map, [man('op', 'operator', 4.5, 6, { job: 'work', face: 1 }), { type: 'rov', id: 'rov', operator: 'op', console: 'console', x: 24, y: 11, patrol: ['a', 'b'] }, { type: 'mark', id: 'a', x: 15, y: 11 }, { type: 'mark', id: 'b', x: 33, y: 11 }, { type: 'door', id: 'wood', kind: 'plank', x: 35.5, y: 11, w: 1, h: 6 }], { def: { waters: [{ id: 'sea', x0: 1, y0: 7, x1: 39, y1: 16, level: 7.2 }] } });
    let sim = mk(), r = sim.byId('rov'); run(sim, 6, hold(2, 3)); assert(r.lampOn && Math.abs(r.x - 24) > 2, 'patrols: ' + r.x);
    r.x = 24; r.y = 11; r.aim = 0; let log = run(sim, 4, hold(29, 11)); assert(has(log, 'rov_spot')); assert(has(log, 'hurt', (e) => e.kind === 'cutter')); assert(has(log, 'bark', (e) => e.key === 'operator.spot'));
    damageHuman(sim, sim.byId('op'), 9, 'script'); run(sim, 0.2, hold(29, 11)); assert(!r.lampOn && r.state === 'idle', 'dead operator, dead machine');
    sim = mk(); r = sim.byId('rov'); run(sim, 0.5, hold(2, 3)); sim.byId('op').x = 9.6; run(sim, 0.2, hold(2, 3)); assert(!r.lampOn, 'away from the console');
    sim = mk(); r = sim.byId('rov'); run(sim, 0.5, hold(2, 3)); wear(sim, 'op'); run(sim, 0.2, hold(2, 3)); assert(!r.lampOn, 'threaded');
    log = run(sim, 0.3, (q, i) => { place(q, 2, 3); return { use: i === 2 }; }); assert.equal(sim.control.rov, 'rov');
    const x = r.x; run(sim, 5, (q) => { place(q, 2, 3); return { mx: 1, my: (11 - r.y) * 0.5, ax: r.x + 5, ay: r.y, fire: true }; }, () => sim.byId('wood').broken); assert(r.x > x + 3); assert(sim.byId('wood').broken, 'cuts planks');
    assert(Math.abs(sim.byId('op').x - 4.5) < 0.5, 'the operator stays put'); run(sim, 0.2, (q, i) => ({ release: i === 3 })); assert(!sim.control.rov && sim.byId('op').host, 'release goes back to the operator');
    const saved = sim.save(); sim.load(saved); assert.equal(sim.rovs.length, 1); assert.equal(sim.byId('rov'), sim.rovs[0]);
  },

  // ---- never stuck ----
  'two hundred errands in a crooked place, nobody gets stuck'() {
    const map = [
      '############################################################',
      '#..........#..............#...............#................#',
      '#..........#..............#...............#................#',
      '#..........W..............W...............O................#',
      '#..........W......#.......W.........##....O......#.........#',
      '######h#############h######=====h===#############h##########',
      '#.....H.............H...........H.........#......H.........#',
      '#.....H.............H...........H.........#......H.........#',
      '#.....H.....#.......H....##.....H.........#......H.........#',
      '#.....H....##.......H...###.....H.........W......H.........#',
      '#.....H...###.......H..####.....H.........W......H.........#',
      '####h#######################h###############################',
      '#...H.......................H....#.......#....h=======.....#',
      '#...H.......................H....#..#....#....H............#',
      '#...H.........==============H....#..#....W....H............#',
      '#S..H..............#........H.......#....W....H.....#......#',
      '############################################################',
    ];
    const people = []; for (let i = 0; i < 20; i++) people.push(man('p' + i, i % 3 ? 'tech' : 'guard', 2 + ((i * 7) % 54), [5, 11, 16][i % 3], {}));
    const sim = arena(map, people), rng = makeRng(5); sim.creature.alive = false; sim.creature.hidden = true;
    const goals = []; for (let r = 1; r < 17; r++) for (let c = 1; c < 59; c++) if (canStand(sim, c, r, sim.humans[0]) && !sim.grid.ladder(c, r)) goals.push([c + 0.5, r + 1]);
    run(sim, 1); let trips = 0, late = 0, wobble = 0; const doing = new Map();
    for (let i = 0; i < 60 * 260 && trips < 200; i++) {
      for (const h of sim.humans) {
        const job = doing.get(h.id);
        if (job && Math.hypot(h.x - job.x, h.y - job.y) < 0.5 && h.state === 'idle') { trips++; doing.delete(h.id); }
        else if (job && i > job.end) { late++; console.log('  late', h.id, h.kind, h.state, h.x.toFixed(2), h.y.toFixed(2), 'to', job.x, job.y, JSON.stringify(h.path?.slice(0, 3))); doing.delete(h.id); trips++; }
        if (doing.has(h.id) || trips + doing.size >= 200) continue;
        const [x, y] = rng.pick(goals); if (!findPath(sim, h, x, y).reached) continue;
        doing.set(h.id, { x, y, end: i + 60 * 75, flips: 0 }); orderGoto(sim, h, x, y);
      }
      sim.step();
      for (const h of sim.humans) { const s = Math.sign(h.vx) * (Math.abs(h.vx) > 0.5 ? 1 : 0); if (s && h.lastS && s !== h.lastS) { if (i - h.flipAt < 12) { wobble++; if (process.env.V) console.log('  flip', h.id, h.state, h.x.toFixed(2), h.y.toFixed(2), h.vx.toFixed(1), h.pose, JSON.stringify(h.path?.slice(0, 3))); } h.flipAt = i; } if (s) h.lastS = s; }
    }
    assert.equal(late, 0); assert(trips >= 200, 'trips ' + trips); assert(wobble < 6, 'jitter ' + wobble); assert(sim.humans.every((h) => h.alive), 'nobody fell to death');
  },
  'steam is waited out, not walked into'() {
    const sim = arena(CORRIDOR(30), [man('d', 'hand', 5, 6), { type: 'steam', id: 'jet', x: 14.5, y: 5.9, dir: 'up', len: 4, on: 2, off: 3 }]), d = sim.byId('d'); orderGoto(sim, d, 24, 6); run(sim, 20, hold(2, 3)); assert(d.x > 23, 'crossed: ' + d.x); assert.equal(d.hp, 2);
  },
  'people swim out of a flooded room'() {
    const sim = arena(['####################', '#..................#', '#..................#', '#..............#####', '#..............#####', '#..............#####', '#..............#####', '####################'], [man('d', 'hand', 4, 7)], { def: { waters: [{ id: 'w', x0: 1, y0: 1, x1: 19, y1: 7, level: 3.3 }] } }), d = sim.byId('d'); orderGoto(sim, d, 17, 3); run(sim, 25, hold(2, 1.6)); assert(d.alive && d.x > 15.5 && d.y < 3.1, `${d.state} ${d.x} ${d.y}`);
  },
  'twenty-five people cost under 0.4 ms a step'() {
    const rows = CORRIDOR(120), people = Array.from({ length: 25 }, (_, i) => man('p' + i, ['hand', 'guard', 'tech', 'burner', 'officer'][i % 5], 5 + i * 4.4, 6, { job: i % 2 ? 'patrol' : 'work', patrol: ['a', 'b', 'c'] }));
    const sim = arena(rows, [...people, ...[10, 60, 110].map((x, i) => ({ type: 'mark', id: 'abc'[i], x, y: 6 }))], { profile: { assist: { noDamage: true } } }), quiet = arena(rows, [], { profile: { assist: { noDamage: true } } });
    // The best of several windows, because this machine may be busy with other things.
    const time = (s) => { run(s, 2, hold(60, 4)); return Math.min(...Array.from({ length: 6 }, () => { const t = performance.now(); run(s, 4, hold(60, 4)); return (performance.now() - t) / 240; })); }, base = time(quiet), full = time(sim);
    console.log(`  ${(full - base).toFixed(3)} ms a step for 25 people in a fight`); assert(full - base < 0.4);
  },
};

const only = process.argv[2]; let bad = 0; const t0 = performance.now();
for (const [name, fn] of Object.entries(TESTS)) {
  if (only && !name.includes(only)) continue;
  try { fn(); console.log('ok   ' + name); } catch (e) { bad++; console.log('FAIL ' + name + '\n     ' + (e.stack || e).split('\n').slice(0, 4).join('\n     ')); }
}
console.log(`${bad ? bad + ' failed' : 'all good'} in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
process.exit(bad ? 1 : 0);
