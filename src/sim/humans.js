import { HUMAN as H, DT, clamp, damp } from '../config.js';
import { moveBox } from './grid.js';
import { findPath } from './nav.js';

const KINDS = {
  hand: { hp: 2, clear: ['white'] }, cook: { hp: 2, clear: ['white'] }, tech: { hp: 2, clear: ['white', 'orange'] },
  operator: { hp: 2, clear: ['white', 'orange'] }, officer: { hp: 3, clear: ['white', 'orange', 'navy'], weapon: 'pistol' },
  guard: { hp: 4, clear: ['white', 'orange'], weapon: 'carbine' }, burner: { hp: 5, clear: ['white', 'orange'], weapon: 'torch' },
  suit: { hp: 14, clear: ['white', 'orange', 'navy'], weapon: 'claw', w: 1.1, h: 2.3 }, captain: { hp: 5, clear: ['white', 'orange', 'navy', 'red'], weapon: 'pistol' },
};
const GUNS = { pistol: { every: 0.8, spread: 0.12, dmg: 0.5, speed: 34 }, carbine: { every: 0.28, spread: 0.07, dmg: 0.4, speed: 42 } };

export function makeHuman(sim, d) {
  const k = KINDS[d.kind] || KINDS.hand;
  return {
    id: d.id, kind: d.kind || 'hand', name: d.name || null, x: d.x, y: d.y, vx: 0, vy: 0, face: d.face || 1, w: k.w || H.w, h: k.h || H.h,
    hp: k.hp, alive: true, state: d.job === 'patrol' ? 'patrol' : 'idle', job: d.job || 'idle', fear: 0, alert: 0, pose: 'stand', phase: 0, aim: 0,
    lampOn: d.kind === 'guard' || d.kind === 'suit', host: false, threaded: false, bark: null, clear: d.clear || k.clear, weapon: d.weapon === undefined ? k.weapon || null : d.weapon,
    flash: 0, voice: d.voice || null, patrol: d.patrol || [], leg: 0, home: { x: d.x, y: d.y }, path: null, think: sim.rng() * 0.3, cool: 0, timer: 0, held: false, stun: 0,
    lastSeen: null, onGround: false, climbing: false, known: 0, named: !!d.named, a: 0,
  };
}

export function stepHumans(sim, input) {
  for (const h of sim.humans) {
    if (h.gone) continue;
    h.flash = Math.max(0, h.flash - DT * 12); h.cool -= DT; h.stun = Math.max(0, h.stun - DT);
    if (h.bark && (h.bark.t -= DT) <= 0) h.bark = null;
    if (h.held) { h.pose = 'held'; continue; }
    if (!h.alive) { h.pose = 'dead'; h.vx *= 0.9; fall(sim, h); continue; }
    let want = 0, run = false;
    if (h.stun > 0) { h.pose = h.state === 'dazed' ? 'dazed' : 'fall'; }
    else if (h.host && sim.isDriven(h)) { want = driveHost(sim, h, input); run = Math.abs(input.mx) > 0.6; }
    else if (h.host) { h.pose = 'stand'; }
    else [want, run] = think(sim, h);
    walk(sim, h, want, run);
  }
}

function fall(sim, h) {
  const water = sim.waterAt(h.x, h.y - h.h * 0.6);
  h.vy = Math.min(water ? 2 : 22, h.vy + H.gravity * (water ? 0.1 : 1) * DT);
  const vy = h.vy, hit = moveBox(sim.personSolidFor(h), sim.grid.stands, h, DT);
  h.onGround = hit.floor;
  if (hit.floor && vy > 13) { sim.emit('fall_body', h.x, h.y); if (h.alive) damageHuman(sim, h, (vy - 11) * 0.5, 'fall'); }
}

function walk(sim, h, want, run) {
  const speed = (run ? H.run : H.walk) * (h.kind === 'suit' ? 0.55 : 1);
  h.vx += (want * speed - h.vx) * damp(14, DT);
  if (want) h.face = Math.sign(want);
  if (h.climbing) {
    h.vx = 0; h.y += h.climbing * H.climb * DT; h.vy = 0; h.phase += DT * 6; h.pose = 'climb';
    return;
  }
  const c = Math.floor(h.x + Math.sign(h.vx) * (h.w / 2 + 0.12)), r = Math.floor(h.y - 0.1);
  if (h.onGround && Math.abs(h.vx) > 0.4 && sim.personBlocked(h, c, r) && !sim.personBlocked(h, c, r - 1) && !sim.personBlocked(h, c, r - 2)) h.vy = -8.5;
  fall(sim, h);
  const s = Math.abs(h.vx);
  if (s > 0.3 && h.onGround) {
    const before = Math.floor(h.phase / Math.PI);
    h.phase += DT * (run ? 11 : 6.5);
    if (Math.floor(h.phase / Math.PI) !== before) sim.emit('footstep', h.x, h.y, { id: h.id });
    if (h.pose !== 'aim' && h.pose !== 'shoot') h.pose = run ? 'run' : 'walk';
  } else if (h.pose === 'walk' || h.pose === 'run' || h.pose === 'climb') h.pose = 'stand';
}

// Returns [direction, running].
function think(sim, h) {
  h.think -= DT;
  const sense = h.think <= 0;
  if (sense) { h.think = 0.12; look(sim, h); }
  switch (h.state) {
    case 'attack': return attack(sim, h);
    case 'flee': {
      h.pose = 'run';
      if (sense && (!h.path || !h.path.length)) h.path = fleePath(sim, h);
      const go = follow(sim, h);
      if (!go) h.pose = 'cower';
      if ((h.timer -= DT) < 0 && h.alert < 0.2) setState(h, 'idle');
      return [go, true];
    }
    case 'investigate': {
      if (sense && !h.path && h.lastSeen) h.path = findPath(sim, h, h.lastSeen.x, h.lastSeen.y);
      const go = follow(sim, h);
      if (!go) { h.pose = 'stand'; if ((h.timer -= DT) < 0) goHome(sim, h); }
      return [go, h.alert > 0.6];
    }
    case 'called': {
      const go = follow(sim, h);
      if (!go) { h.pose = 'stand'; if ((h.timer -= DT) < 0) goHome(sim, h); }
      return [go, false];
    }
    case 'scripted': { const go = follow(sim, h); if (!go) { h.state = 'idle'; h.home = { x: h.x, y: h.y }; } return [go, false]; }
    case 'return': { const go = follow(sim, h); if (!go) setState(h, h.job === 'patrol' ? 'patrol' : 'idle'); return [go, false]; }
    case 'patrol': {
      if (!h.patrol.length) { h.state = 'idle'; return [0, false]; }
      if (!h.path) {
        if ((h.timer -= DT) > 0) { h.pose = 'stand'; return [0, false]; }
        const m = sim.marks[h.patrol[h.leg % h.patrol.length]];
        if (m) h.path = findPath(sim, h, m.x, m.y);
        h.leg++;
      }
      const go = follow(sim, h);
      if (!go) h.timer = 1.2 + sim.rng();
      return [go, false];
    }
    default:
      h.pose = h.job === 'work' ? 'work' : h.job === 'sleep' ? 'sleep' : h.job === 'sit' ? 'sit' : 'stand';
      return [0, false];
  }
}

const setState = (h, s) => { h.state = s; h.path = null; h.timer = 2; };
function goHome(sim, h) { h.state = 'return'; h.path = findPath(sim, h, h.home.x, h.home.y); }

function follow(sim, h) {
  h.climbing = 0;
  if (!h.path) return 0;
  while (h.path.length) {
    const p = h.path[0], tx = p.c + 0.5, dx = tx - h.x, dy = p.r + 1 - h.y;
    if (Math.abs(dy) > 0.12 && Math.abs(dx) < 0.25 && sim.grid.ladder(p.c, dy < 0 ? Math.floor(h.y - 0.05) : p.r)) { h.x += dx * 0.2; h.climbing = Math.sign(dy); return 0; }
    if (Math.abs(dx) < 0.18 && Math.abs(dy) < 0.6) { h.path.shift(); if (!h.path.length) break; continue; }
    if (Math.abs(dx) < 0.05) return 0;
    return Math.sign(dx);
  }
  h.path = null;
  return 0;
}

function fleePath(sim, h) {
  const cr = sim.creature; let best = null, bd = -1;
  for (let i = 0; i < 6; i++) {
    const c = clamp(h.x + sim.rng.range(-22, 22), 1, sim.grid.w - 2), r = clamp(h.y + sim.rng.range(-8, 8), 1, sim.grid.h - 2);
    const d = Math.hypot(c - cr.x, r - cr.y);
    if (d > bd) { bd = d; best = [c, r]; }
  }
  return findPath(sim, h, best[0], best[1], 900);
}

function look(sim, h) {
  const cr = sim.creature, asleep = h.job === 'sleep' && h.state === 'idle';
  h.alert = Math.max(0, h.alert - 0.02);
  if (asleep) return;
  if (cr.alive && sim.canSee(h, cr.x, cr.y, sim.exposure())) {
    if (h.alert < 0.5) sim.emit('spotted', h.x, h.y - h.h, { id: h.id });
    h.alert = 1; h.lastSeen = { x: cr.x, y: cr.y }; h.fear = clamp(h.fear + 0.2, 0, 1); cr.seen = 1;
    if (h.weapon && h.state !== 'attack') setState(h, 'attack');
    else if (!h.weapon && h.state !== 'flee') { setState(h, 'flee'); h.timer = 6; sim.emit('scream', h.x, h.y - h.h, { id: h.id, kind: h.kind }); }
    return;
  }
  for (const o of sim.humans) {
    if (o === h || !o.host || !o.known || !o.alive) continue;
    if (sim.canSee(h, o.x, o.y - 1, 1)) { h.alert = 1; h.target = o.id; h.lastSeen = { x: o.x, y: o.y }; if (h.weapon && h.state !== 'attack') setState(h, 'attack'); }
  }
}

// Called by the sim when something makes a sound.
export function hearNoise(sim, x, y, loud) {
  for (const h of sim.humans) {
    if (!h.alive || h.host || h.held || h.stun > 0 || h.state === 'attack' || h.state === 'flee' || h.state === 'scripted') continue;
    const d = Math.hypot(h.x - x, h.y - 1 - y);
    if (d > H.hearing * loud) continue;
    h.alert = Math.max(h.alert, 0.4); h.fear = clamp(h.fear + 0.08, 0, 1); h.lastSeen = { x, y }; h.job = h.job === 'sleep' ? 'idle' : h.job;
    if (h.weapon) setState(h, 'investigate'); else h.face = Math.sign(x - h.x) || h.face;
  }
}

function attack(sim, h) {
  const cr = sim.creature, foe = h.target && sim.byId(h.target)?.alive ? sim.byId(h.target) : null;
  const tx = foe ? foe.x : cr.x, ty = foe ? foe.y - 1 : cr.y, seen = sim.canSee(h, tx, ty, 1, true);
  if (!seen && (h.timer -= DT) < 0) { h.target = null; h.lastSeen = h.lastSeen || { x: tx, y: ty }; setState(h, 'investigate'); h.timer = 4; sim.emit('lost', h.x, h.y, { id: h.id }); return [0, false]; }
  if (seen) { h.timer = 2.5; h.lastSeen = { x: tx, y: ty }; }
  h.face = Math.sign(h.lastSeen.x - h.x) || h.face;
  const goal = Math.atan2(h.lastSeen.y - (h.y - h.h * 0.72), h.lastSeen.x - h.x);
  h.aim += Math.atan2(Math.sin(goal - h.aim), Math.cos(goal - h.aim)) * damp(7, DT);
  h.pose = 'aim';
  const dist = Math.hypot(tx - h.x, ty - h.y);
  if (seen && h.cool <= 0 && h.alert > 0.5) shoot(sim, h, h.aim, 1 + h.fear);
  if (dist > 9 || (h.weapon === 'torch' && dist > 3)) { if (!h.path && h.think < 0.02) h.path = findPath(sim, h, h.lastSeen.x, h.lastSeen.y, 900); return [follow(sim, h), true]; }
  h.path = null; h.climbing = 0;
  return [0, false];
}

export function shoot(sim, h, aim, wild = 1) {
  const g = GUNS[h.weapon], mx = h.x + Math.cos(aim) * 0.7, my = h.y - h.h * 0.72 + Math.sin(aim) * 0.7;
  if (h.weapon === 'torch') { h.cool = 0.05; sim.flame(mx, my, aim, 3.4, h.id); h.pose = 'shoot'; return; }
  if (!g) { h.cool = 0.5; sim.melee(h, aim); return; }
  h.cool = g.every; h.flash = 1; h.pose = 'shoot';
  const a = aim + (sim.rng() - 0.5) * 2 * g.spread * wild;
  sim.shots.push({ x: mx, y: my, vx: Math.cos(a) * g.speed, vy: Math.sin(a) * g.speed, kind: 'bullet', t: 0, from: h.id, dmg: g.dmg });
  sim.emit('shot', mx, my, { kind: h.weapon, a }); sim.noise(mx, my, 1.6);
  if (h.host) h.known = 1;
}

function driveHost(sim, h, input) {
  h.climbing = 0;
  const c = Math.floor(h.x), feet = Math.floor(h.y - 0.05);
  if (Math.abs(input.my) > 0.4) {
    const up = input.my < 0, on = up ? sim.grid.ladder(c, feet) : sim.grid.ladder(c, Math.floor(h.y + 0.05));
    if (on) { h.x += (c + 0.5 - h.x) * 0.25; h.climbing = Math.sign(input.my); return 0; }
  }
  h.aim = Math.atan2(input.ay - (h.y - h.h * 0.72), input.ax - h.x);
  if (input.fire && h.weapon) { h.face = Math.sign(input.ax - h.x) || h.face; h.pose = 'aim'; if (h.cool <= 0) shoot(sim, h, h.aim); }
  else if (h.pose === 'aim' || h.pose === 'shoot') h.pose = 'stand';
  return Math.abs(input.mx) > 0.15 ? Math.sign(input.mx) : 0;
}

export function damageHuman(sim, h, amount, kind) {
  if (!h.alive || amount <= 0) return;
  h.hp -= amount; h.fear = 1;
  sim.emit('hit', h.x, h.y - 1, { what: 'human', kind });
  if (h.hp > 0) { if (amount > 0.8 && h.kind !== 'suit') { h.stun = 0.9; h.pose = 'fall'; } return; }
  h.alive = false; h.lampOn = false; h.climbing = 0; h.vy = Math.min(h.vy, 0);
  sim.stats.killed++;
  sim.emit('fall_body', h.x, h.y, { id: h.id });
  if (h.host) sim.hostDied(h);
  sim.noise(h.x, h.y, 0.7);
}

export function orderGoto(sim, h, x, y, state = 'scripted') { h.path = findPath(sim, h, x, y); h.state = state; h.timer = 5; }
