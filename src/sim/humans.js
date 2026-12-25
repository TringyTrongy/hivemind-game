import { HUMAN as H, DT, clamp, damp } from '../config.js';
import { moveBox } from './grid.js';
import { jetAt, safeStep } from './nav.js';
import { think, adopt, stepCrew, react, callTo, startGoto, onNoise, blowCover, silence } from './mind.js';
import { stepSuit, suitDamage, suitSwing, stepRovs } from './foes.js';
import { hurtCreature } from './creature.js';
import { explode } from './things.js';
import { beCalm } from './finale.js';

// The bodies of the crew: what they are made of, how they move, shoot, get hurt and are driven.
// What they think is in mind.js. The diving suit and the ROV are in foes.js.

const KINDS = {
  hand: { hp: 2, clear: ['white'] }, cook: { hp: 2, clear: ['white'] }, tech: { hp: 2, clear: ['white', 'orange'] },
  operator: { hp: 2, clear: ['white', 'orange'] }, officer: { hp: 3, clear: ['white', 'orange', 'navy'], weapon: 'pistol' },
  guard: { hp: 4, clear: ['white', 'orange'], weapon: 'carbine' }, burner: { hp: 5, clear: ['white', 'orange'], weapon: 'torch' },
  suit: { hp: 14, clear: ['white', 'orange', 'navy'], weapon: 'claw', w: 1.1, h: 2.3 }, captain: { hp: 5, clear: ['white', 'orange', 'navy', 'red'], weapon: 'pistol' },
};

// `settle`: how long the aim takes to come to rest before a first shot. `every`: between bullets. `burst`: how many before a reload.
export const GUNS = {
  pistol: { every: 1.0, spread: 0.12, dmg: 0.6, speed: 34, settle: 0.8, burst: [4, 4], reload: 2.2, hostEvery: 0.45 },
  carbine: { every: 0.12, spread: 0.06, dmg: 0.6, speed: 42, settle: 0.45, burst: [4, 5], reload: 1.7, hostEvery: 0.2 },
};

export function makeHuman(sim, d) {
  const k = KINDS[d.kind] || KINDS.hand, kind = d.kind || 'hand', face = d.face || 1, job = d.job || 'idle';
  return {
    id: d.id, kind, name: d.name || null, x: d.x, y: d.y, vx: 0, vy: 0, face, w: k.w || H.w, h: k.h || H.h,
    hp: k.hp, alive: true, state: job === 'patrol' ? 'patrol' : 'idle', job, fear: 0, alert: 0, pose: 'stand', phase: 0, aim: face > 0 ? 0 : Math.PI,
    lampOn: kind === 'guard' || kind === 'suit', host: false, threaded: false, bark: null, clear: d.clear || k.clear, weapon: d.weapon === undefined ? k.weapon || null : d.weapon,
    flash: 0, voice: d.voice || null, patrol: d.patrol || [], leg: 0, home: { x: d.x, y: d.y, face }, path: null, think: sim.rng() * 0.12, cool: 0, timer: 0, held: false, stun: 0,
    lastSeen: null, onGround: false, climbing: 0, known: 0, named: !!d.named, a: 0,
    // Mind (mind.js)
    was: null, job0: job, t: 0, mood: 'calm', wary: 0, seeing: false, seenT: 99, target: null, why: null, next: null, steady: 0, burst: 0, reload: 0, hush: 0,
    noticed: [], pal: d.pal || null, caller: null, stay: 0, goal: null, plan: null, spots: null, tries: 0, idleT: sim.rng() * 6, wait: 0, carry: job === 'carry' ? d.carries || 'crate' : null,
    // Body
    calm: !!d.calm, want: 0, run: false, keep: false, swim: false, air: 1, stuckT: 0, stuckX: d.x, stuckY: d.y, wasHeld: 0, shaken: 0,
    // Hosts: how strange they look to the others, and how recently they did something violent
    suspect: 0, violent: 0, threadSeen: -9,
    // Burner, suit
    tank: kind === 'burner' ? 1 : 0, fuse: 0, wind: 0, hose: 1, open: false, turn: 0, recover: 0,
  };
}

export function stepHumans(sim, input) {
  stepCrew(sim);
  stepRovs(sim, input);
  for (const h of sim.humans) {
    if (h.gone || h.diver) continue;
    h.flash = Math.max(0, h.flash - DT * 12); h.cool -= DT; h.stun = Math.max(0, h.stun - DT); h.violent = Math.max(0, h.violent - DT);
    if (h.bark && (h.bark.t -= DT) <= 0) h.bark = null;
    if (h.fuse > 0 && (h.fuse -= DT) <= 0) { blowTank(sim, h); if (h.gone) continue; }
    if (h.held) { hang(sim, h); continue; }
    if (h.loose) unbury(sim, h);
    if (!h.alive) { h.pose = 'dead'; h.vx *= 0.9; fall(sim, h); continue; }
    if (h.state !== h.was) adopt(sim, h);
    if (h.crawl && h.stun <= 0) { crawl(sim, h); continue; }
    if (h.onGround && !h.crawl) { h.fitX = h.x; h.fitY = h.y; }
    if (h.kind === 'suit') stepSuit(sim, h);
    breathe(sim, h);
    h.want = 0; h.run = false; h.keep = false; h.climbing = 0;
    if (h.stun > 0) h.pose = h.state === 'dazed' || sim.creature.thread?.id === h.id ? 'dazed' : 'fall';
    else if (h.wasHeld) { h.wasHeld = 0; react(sim, h, 'taken'); } else if (sim.crowd?.drive(h)); // the last deck: hosts walk with the body
    else if (h.host && sim.isDriven(h)) driveHost(sim, h, input);
    else if (h.host) { h.pose = 'stand'; h.aim = h.face > 0 ? 0 : Math.PI; } else if (h.calm) beCalm(sim, h);
    else think(sim, h);
    if (h.alive && !h.held) move(sim, h);
  }
}

// In a tendril's grip. Being whipped about shakes a weapon loose.
function hang(sim, h) {
  h.pose = sim.creature.eating?.id === h.id ? 'eaten' : 'held'; h.loose = 1;
  h.crawl = false; h.way = null;
  if (!h.alive) return;
  outcry(sim, h);
  h.wasHeld = 1; h.fear = h.kind === 'captain' ? h.fear : 1; h.wind = 0;
  h.shaken = Math.max(0, h.shaken - DT * 0.3) + (Math.hypot(h.vx, h.vy) > 11 ? DT : 0);
  if (h.shaken > 0.25) dropWeapon(sim, h);
  struggle(sim, h);
}

// A grab knocks the breath out of people. Quick work stays silent; whoever dangles for longer than this is heard next door.
const BREATH = 0.6;
function outcry(sim, h) {
  if (sim.creature.eating?.id === h.id || h.cried) return;
  if ((h.breath = (h.breath || 0) + DT) < BREATH) return;
  h.cried = true;
  sim.emit('scream', h.x, h.y - 1.5, { id: h.id, kind: h.kind, held: true });
  silence(sim); sim.noise(h.x, h.y - 1, 1.3);
}

// Someone with a gun does not hang there quietly. A good shake, a slam or a quick meal is the answer.
const STRUGGLE = { first: 0.55, every: 0.4, spread: 0.3 };
function struggle(sim, h) {
  const g = GUNS[h.weapon], cr = sim.creature;
  if (!g || h.thrown || cr.eating?.id === h.id) { h.grip = 0; return; }
  if ((h.grip = (h.grip || 0) + DT) < STRUGGLE.first * ease(sim)) return;
  h.grip -= STRUGGLE.every; h.flash = 1;
  const y = h.y - h.h * 0.5, a = h.aim = Math.atan2(cr.y - y, cr.x - h.x) + (sim.rng() - 0.5) * 2 * STRUGGLE.spread;
  sim.shots.push({ x: h.x, y, vx: Math.cos(a) * g.speed, vy: Math.sin(a) * g.speed, kind: 'bullet', t: 0, from: h.id, dmg: g.dmg });
  sim.emit('shot', h.x, y, { kind: h.weapon, a, id: h.id }); sim.noise(h.x, y, 1.6);
}

// A tendril swings people by the middle, so the boots can end up inside the floor. Put them back on top of it.
function unbury(sim, h) {
  h.loose = 0;
  const solid = sim.personSolidFor(h), c = Math.floor(h.x);
  for (let i = 0; i < 2 && solid(c, Math.floor(h.y - 0.01)); i++) h.y = Math.floor(h.y - 0.01);
  h.breath = 0; h.cried = false;
  h.crawl = h.alive && h.kind !== 'suit' && !solid(c, Math.floor(h.y - 0.05)) && solid(c, Math.floor(h.y - h.h + 0.1)); h.way = null;
}

// Let go in a place too low to stand in: on hands and knees to the nearest one with headroom.
// Where there is no way out, they are put back where they last stood.
const CRAWLS = 1.7;
function crawl(sim, h) {
  h.way = h.way || wayOut(sim, h); h.vx = h.vy = 0; h.pose = 'cower';
  const p = h.way && h.way[0];
  if (!p) { if (!h.way && h.fitX !== undefined) { h.x = h.fitX; h.y = h.fitY; } h.crawl = false; h.way = null; return; }
  const dx = p.x - h.x, dy = p.y - h.y, d = Math.hypot(dx, dy), step = CRAWLS * DT;
  if (dx) h.face = Math.sign(dx);
  if (d <= step) { h.x = p.x; h.y = p.y; h.way.shift(); } else { h.x += (dx / d) * step; h.y += (dy / d) * step; }
}

function wayOut(sim, h) {
  const g = sim.grid, solid = sim.personSolidFor(h), start = Math.floor(h.y - 0.05) * g.w + Math.floor(h.x), from = new Map([[start, -1]]), queue = [start];
  for (let i = 0; i < queue.length && i < 600; i++) {
    const k = queue[i], c = k % g.w, r = (k / g.w) | 0;
    if (i && !solid(c, r - 1)) { const way = []; for (let q = k; q !== -1; q = from.get(q)) way.unshift({ x: (q % g.w) + 0.5, y: ((q / g.w) | 0) + 1 }); return way; }
    for (const [x, y] of [[c, r + 1], [c - 1, r], [c + 1, r], [c, r - 1]]) { const n = y * g.w + x; if (x >= 0 && y > 0 && x < g.w && y < g.h && !from.has(n) && !solid(x, y)) { from.set(n, k); queue.push(n); } }
  }
  return null;
}

export function dropWeapon(sim, h) {
  if (!h.weapon || h.weapon === 'claw' || h.weapon === 'torch') return;
  const gun = sim.add({ type: 'prop', kind: 'gun', id: `gun-${h.id}-${sim.tick}`, x: h.x, y: h.y - h.h / 2, w: 0.8, h: 0.2 });
  if (gun) { gun.y = h.y - h.h * 0.5; gun.vx = h.vx * 0.4 + h.face * 2; gun.vy = -3; gun.by = h.id; h.gun = { id: gun.id, weapon: h.weapon }; }
  h.weapon = null; h.reload = 0; h.burst = 0;
  sim.emit('disarm', h.x, h.y - 1, { id: h.id });
}

// ---- moving ----

// Everything that carries this person: floors, and any rung of the ladder they are in front of.
function support(sim, h) {
  if (!h.alive || h.stun > 0 || h.kind === 'suit') return sim.grid.stands;
  const c0 = Math.floor(h.x), g = sim.grid;
  return (c, r) => g.stands(c, r) || (c === c0 && g.ladder(c, r));
}

function fall(sim, h) {
  const deep = sim.waterAt(h.x, h.y - h.h * 0.6), wet = deep || sim.waterAt(h.x, h.y - h.h * 0.3);
  h.swim = !!deep && h.alive && h.kind !== 'suit' && h.stun <= 0;
  if (h.swim) h.vy += (clamp(h.lift || 0, -1, 1) * 2 - h.vy) * damp(5, DT);
  else h.vy = Math.min(wet ? (h.kind === 'suit' ? 5 : 2) : 22, h.vy + H.gravity * (wet ? 0.25 : 1) * DT);
  const vy = h.vy, hit = moveBox(sim.personSolidFor(h), support(sim, h), h, DT);
  h.onGround = hit.floor;
  if (hit.floor && vy > 9) sim.emit('fall_body', h.x, h.y, { id: h.id, power: clamp(vy / 22, 0, 1) });
  // Four rows down is a jump. More than that hurts.
  if (hit.floor && vy > 15.8 && h.alive && h.kind !== 'suit') damageHuman(sim, h, (vy - 13.5) * 0.6, 'fall');
}

// How long the crew takes over everything: the assist option, mercy after several deaths, and how rattled or seasoned they are on this deck (`drill` in the level).
export const ease = (sim) => (sim.assist.slowCrew ? 1.5 : 1) * (sim.level.drill || 1) * (1 + 0.35 * sim.mercy);
const pace = (sim, h) => (sim.assist.slowCrew && !h.host ? 0.7 : 1) * (h.run ? H.run : H.walk) * (h.kind === 'suit' ? (h.wet ? 0.3 : 0.55) : h.swim ? 0.6 : h.carry ? 0.8 : 1);

function move(sim, h) {
  if (h.climbing) return climb(sim, h);
  const dir = Math.sign(h.want);
  h.vx += (h.want * pace(sim, h) - h.vx) * damp(h.onGround || h.swim ? 14 : 5, DT);
  if (dir && !h.keep && h.kind !== 'suit') h.face = dir;
  const c = Math.floor(h.x + dir * (h.w / 2 + 0.2)), r = Math.floor(h.y - 0.1);
  if (dir && (h.onGround || h.swim) && (h.hop || (sim.personBlocked(h, c, r) && !sim.personBlocked(h, c, r - 1) && !sim.personBlocked(h, c, r - 2)))) h.vy = -8.5;
  h.hop = false;
  fall(sim, h);
  const s = Math.abs(h.vx), busy = h.pose === 'aim' || h.pose === 'shoot';
  if (h.swim) { h.phase += DT * (2 + s * 2); if (!busy && h.alive && h.stun <= 0) h.pose = 'swim'; return; }
  if (s > 0.3 && (h.onGround || Math.abs(h.vy) < 4) && h.stun <= 0) {
    const before = Math.floor(h.phase / Math.PI);
    h.phase += DT * (h.run ? 11 : 6.5) * (h.kind === 'suit' ? 0.6 : 1) * (h.keep && Math.sign(h.vx) !== h.face ? -1 : 1);
    if (h.onGround && Math.floor(h.phase / Math.PI) !== before) sim.emit('footstep', h.x, h.y, { id: h.id });
    if (!busy) h.pose = h.run ? 'run' : 'walk';
  } else if (h.pose === 'walk' || h.pose === 'run' || h.pose === 'climb' || h.pose === 'swim') h.pose = 'stand';
}

function climb(sim, h) {
  const solid = sim.personSolidFor(h), up = h.climbing < 0, y = h.y + h.climbing * H.climb * (h.run ? 1.35 : 1) * (sim.assist.slowCrew && !h.host ? 0.7 : 1) * DT;
  h.vx = h.vy = 0; h.pose = 'climb'; h.onGround = false;
  if (solid(Math.floor(h.x), Math.floor(up ? y - h.h : y - 0.01))) return; // a hatch that is still opening
  const before = Math.floor(h.phase / Math.PI);
  h.y = y; h.phase += DT * 6;
  if (Math.floor(h.phase / Math.PI) !== before) sim.emit('climb', h.x, h.y, { id: h.id });
}

function breathe(sim, h) {
  h.wet = !!sim.waterAt(h.x, h.y - h.h * 0.3);
  if (h.kind === 'suit' && !h.open) return;
  const under = sim.waterAt(h.x, h.y - h.h * 0.95);
  h.air = clamp(h.air + (under ? -DT / 12 : DT / 3), 0, 1);
  if (h.air <= 0) damageHuman(sim, h, 0.7 * DT, 'drown');
}

// Walks along h.path. Returns true while there is still somewhere to go. Sets h.want, h.climbing, h.lift.
export function follow(sim, h) {
  const g = sim.grid; h.lift = -0.5;
  if (!h.path) return false;
  while (h.path.length) {
    const p = h.path[0], last = h.path.length === 1, tx = p.x ?? p.c + 0.5, dx = tx - h.x, dy = p.r + 1 - h.y, col = Math.floor(h.x) === p.c;
    const row = Math.floor(h.y - 0.05), rung = h.kind !== 'suit' && (dy < 0 ? g.ladder(p.c, row) : g.ladder(p.c, Math.floor(h.y + 0.05)));
    const q = h.path[1], on = q ? Math.sign(q.c - p.c) : 0, past = on !== 0 && dx * on < 0 && dx * on > -1; // already beyond it, on the way to the next
    if ((past || Math.abs(dx) < (last ? 0.12 : 0.2)) && Math.abs(dy) < (h.swim ? 0.7 : rung && !h.onGround ? 0.04 : 0.45) && (h.onGround || h.swim || rung)) { h.path.shift(); h.stuckT = 0; h.passed = p; continue; }
    if (h.swim) h.lift = clamp(dy * 2, -1, 1);
    if (stalled(sim, h)) return true;
    if (Math.abs(dy) > 0.06 && rung && col && !h.swim) {
      if (Math.abs(dx) > 0.12) { h.want = Math.sign(dx) * Math.min(1, Math.abs(dx) * 4); if (h.climbedLast) h.want *= 0.5; }
      if (Math.abs(p.c + 0.5 - h.x) < 0.25) { h.x += (p.c + 0.5 - h.x) * 0.2; h.want = 0; h.climbing = Math.sign(dy); }
      return true;
    }
    if (past && dy > 0.4 && !h.onGround && !h.swim) return true; // falling past it: do not turn round in the air
    if (waitForJet(sim, h, p)) return true;
    if (dy < -0.6 && !rung && Math.abs(dx) < 1.1 && (h.onGround || h.swim)) h.hop = true;
    h.want = Math.abs(dx) < 0.1 ? 0 : Math.sign(dx);
    if (last && Math.abs(dx) < 0.5) h.want *= Math.max(0.35, Math.abs(dx) * 2);
    return true;
  }
  h.path = null;
  return false;
}

// Steam and flame come and go: stand clear until there is time to cross.
function waitForJet(sim, h, p) {
  const z = jetAt(sim, p.c, p.r) || (h.path[1] && jetAt(sim, h.path[1].c, h.path[1].r));
  if (!z || jetAt(sim, Math.floor(h.x), Math.floor(h.y - 0.05))) return false;
  const cycle = z.onTime + z.offTime, now = (sim.t + z.phase) % cycle, clearFor = now < z.onTime ? 0 : cycle - now;
  if (z.offTime > 0 && clearFor > 2.4 / pace(sim, h)) return false;
  h.stuckT = 0; h.waiting = true;
  return true;
}

// No headway for a while: ask for a new plan, then call it done.
function stalled(sim, h) {
  if (Math.hypot(h.x - h.stuckX, h.y - h.stuckY) > 0.35) { h.stuckX = h.x; h.stuckY = h.y; h.stuckT = 0; return false; }
  if ((h.stuckT += DT) < 1.1) return false;
  h.stuckT = 0; h.path = null; h.balked = (h.balked || 0) + 1;
  return true;
}

// Steps away from (or toward) something while still facing it.
export function backOff(sim, h, dir) {
  if (safeStep(sim, h, dir)) { h.want = dir * 0.9; h.keep = true; return true; }
  return false;
}

// ---- weapons ----

export function shoot(sim, h, aim, wild = 1) {
  const g = GUNS[h.weapon], mx = h.x + Math.cos(aim) * 0.7, my = h.y - h.h * 0.72 + Math.sin(aim) * 0.7;
  if (h.host) h.violent = 1.2;
  if (h.weapon === 'torch') { h.cool = 0.05; sim.flame(mx, my, aim, 3.4, h.id); h.pose = 'shoot'; return; }
  if (h.weapon === 'claw') return suitSwing(sim, h);
  if (!g) { h.cool = 0.5; swing(sim, h, aim, 0.8, 1.5); return; }
  h.cool = h.host ? g.hostEvery : g.every * (sim.assist.slowCrew ? 1.5 : 1); h.flash = 1; h.pose = 'shoot';
  const a = aim + (sim.rng() - 0.5) * 2 * g.spread * wild;
  sim.shots.push({ x: mx, y: my, vx: Math.cos(a) * g.speed, vy: Math.sin(a) * g.speed, kind: 'bullet', t: 0, from: h.id, dmg: g.dmg });
  sim.emit('shot', mx, my, { kind: h.weapon, a, id: h.id }); sim.noise(mx, my, 1.6);
}

export function swing(sim, h, aim, power, range) {
  const side = Math.cos(aim) < 0 ? -1 : 1, cr = sim.creature;
  for (const o of sim.humans) if (o !== h && o.alive && !o.gone && !o.held && Math.hypot(o.x - h.x, o.y - h.y) < range && Math.sign(o.x - h.x) === side) { damageHuman(sim, o, power, 'melee', side); o.vx += side * 5; }
  if (!h.host && cr.alive && Math.hypot(cr.x - h.x, cr.y - (h.y - h.h * 0.55)) < range + 0.4 && (cr.x - h.x) * side > -0.4) hurtCreature(sim, power, 'claw', side * 4, -1);
  sim.emit('hit', h.x + side, h.y - 1, { what: 'swing', id: h.id });
}

// ---- being someone ----

function driveHost(sim, h, input) {
  h.aim = Math.atan2(input.ay - (h.y - h.h * 0.72), input.ax - h.x);
  if (!Number.isFinite(h.aim)) h.aim = h.face > 0 ? 0 : Math.PI;
  const c = Math.floor(h.x), my = input.my || 0, mx = input.mx || 0;
  h.lift = h.swim ? my : 0;
  if (Math.abs(my) > 0.4 && h.kind !== 'suit' && !h.swim) {
    const up = my < 0, on = sim.grid.ladder(c, up ? Math.floor(h.y - 0.05) : Math.floor(h.y + 0.05));
    if (on) { h.x += (c + 0.5 - h.x) * 0.25; h.climbing = Math.sign(my); return; }
  }
  // Off a ladder with the feet a hair above or below the floor: level them, or the edge would stop the boots.
  const line = Math.round(h.y);
  if (Math.abs(mx) > 0.15 && Math.abs(h.y - line) < 0.15 && h.vy >= 0 && !h.swim && (sim.grid.ladder(c, line - 1) || sim.grid.ladder(c, line)) && sim.grid.stands(c + Math.sign(mx), line)) h.y = line;
  if (input.fire && (h.weapon || h.cool <= 0)) { h.face = Math.sign(input.ax - h.x) || h.face; h.pose = 'aim'; h.keep = true; if (h.cool <= 0) shoot(sim, h, h.aim); }
  else if (h.pose !== 'stand' && h.pose !== 'walk' && h.pose !== 'run' && !(h.weapon === 'claw' && h.wind > 0)) h.pose = 'stand';
  h.run = Math.abs(mx) > 0.6;
  h.want = Math.abs(mx) > 0.15 && !h.wind ? Math.sign(mx) : 0;
  if (h.want && h.kind === 'suit') h.face = h.want;
}

// ---- getting hurt ----

// The callers do not say where a blow came from, so look for what did it. Returns the way it was travelling (-1, 0, 1).
function blowDir(sim, h, kind) {
  const near = (o, r) => Math.hypot(o.x - h.x, o.y - (h.y - 0.9)) < r;
  if (kind === 'bullet') { const s = sim.shots.find((q) => near(q, 2.2)); return s ? Math.sign(s.vx) : 0; }
  if (kind === 'prop') { const p = sim.props.find((q) => !q.broken && near(q, 2) && Math.hypot(q.vx, q.vy) > 5); return p ? Math.sign(p.vx) : 0; }
  if (kind === 'surge') return Math.sign(sim.creature.surgeX);
  if (kind === 'hit') { const o = sim.byId(sim.creature.grab?.id); return o ? Math.sign(o.vx) : 0; }
  return 0;
}

export function damageHuman(sim, h, amount, kind, dir) {
  if (!h.alive || amount <= 0) return;
  const way = dir ?? blowDir(sim, h, kind), behind = way !== 0 && way === h.face;
  if (h.kind === 'suit') { amount = suitDamage(sim, h, amount, kind, behind); if (!(amount > 0)) return; }
  if (h.tank && !h.fuse && (kind === 'slam' || kind === 'blast' || (behind && amount >= 0.9)) && amount > 0.5) lightFuse(sim, h);
  h.hp -= amount;
  if (h.kind !== 'captain') h.fear = clamp(h.fear + (amount < 0.1 ? amount * 3 : 0.25 + amount * 0.3), 0, 1);
  if (amount > 0.05) sim.emit('hit', h.x, h.y - 1, { what: 'human', kind, id: h.id });
  if (h.hp > 0) {
    if (amount > 0.8 && h.kind !== 'suit') { h.stun = Math.max(h.stun, 0.9); h.pose = 'fall'; }
    if (amount > 0.05) onHurt(sim, h, kind, way);
    return;
  }
  h.alive = false; h.lampOn = false; h.climbing = 0; h.vy = Math.min(h.vy, 0); h.path = null; h.reload = 0; h.wind = 0; h.stun = 0;
  sim.stats.killed++; if (h.named) sim.flags['dead:' + h.id] = true; // the last deck asks who is left
  sim.emit('fall_body', h.x, h.y, { id: h.id });
  if (h.host) sim.hostDied(h);
  sim.noise(h.x, h.y, 0.7);
}

// Pain points somewhere: they turn to where it came from.
function onHurt(sim, h, kind, way) {
  if (h.host || kind === 'fall' || kind === 'drown' || kind === 'steam' || kind === 'flame') return;
  h.wary = 1; h.alert = Math.max(h.alert, 0.7);
  if (!h.lastSeen || h.seenT > 2) h.lastSeen = { x: h.x - (way || h.face) * 5, y: h.y - 1 };
  if (['idle', 'patrol', 'return', 'called', 'notice', 'investigate', 'search'].includes(h.state)) react(sim, h, 'hurt');
}

function lightFuse(sim, h) {
  h.fuse = 0.45; h.fear = 1;
  sim.emit('tank_leak', h.x - h.face * 0.3, h.y - 1.2, { id: h.id });
}

function blowTank(sim, h) {
  h.tank = 0; h.fuse = 0;
  if (h.gone) return;
  explode(sim, h.x - h.face * 0.3, h.y - 1.1, 3.4);
  if (h.alive) damageHuman(sim, h, 99, 'blast', 0);
}

// ---- for the rest of the sim ----

export function hearNoise(sim, x, y, loud, curious) { onNoise(sim, x, y, loud, curious); }
export function orderGoto(sim, h, x, y, state = 'scripted') { if (state === 'called') callTo(sim, h, x, y); else startGoto(sim, h, x, y, state); }
export { blowCover };
