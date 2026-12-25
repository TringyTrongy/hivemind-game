import { DT, clamp, damp } from '../config.js';
import { pushCircle } from './grid.js';
import { hurtCreature } from './creature.js';
import { damageHuman, follow } from './humans.js';
import { breakDoor } from './things.js';
import { askPath, swimStep } from './nav.js';
import { say, loseTrack } from './mind.js';

// The two machines that people hide in or behind: the armoured diving suit, and the ROV with its operator.

const turnOf = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// ---------------------------------------------------------------- the Suit
// Nothing gets in from the front. The air hose is on its back, it turns slowly, and it cannot swim or climb.

const SUIT = { reach: 2.7, wind: 0.7, recover: 0.9, turn: 0.9, tugTurn: 1.9, hose: 1.2, stagger: 4.5 };

// Every tick for a living suit, whoever is in charge of it.
export function stepSuit(sim, h) {
  h.recover = Math.max(0, h.recover - DT); h.tugged = Math.max(0, (h.tugged || 0) - DT);
  const cr = sim.creature, g = cr.grab;
  // A tendril that took hold of the shell: works even if the reach code only knows "a wall".
  if (g && g.kind === 'wall' && g.suit === undefined) g.suit = g.t < 0.05 && Math.abs(g.x - h.x) < 0.8 && g.y > h.y - h.h - 0.2 && g.y < h.y + 0.1 ? h.id : g.suit;
  if (g && g.kind === 'wall' && g.suit === h.id) {
    if (h.open) { cr.grab = { kind: 'human', id: h.id, x: h.x, y: h.y - 1, t: 0 }; h.held = true; h.path = null; sim.emit('grab', h.x, h.y - 1, { kind: 'human', id: h.id }); return; }
    if (suitGrab(sim, h, DT)) { g.x = h.x - h.face * 0.5; g.y = h.y - 1.5; }
  }
  if (h.host && h.wind > 0) { h.pose = 'aim'; if ((h.wind += DT / 0.35) >= 1) claw(sim, h); }
}

// One tick of pulling at the hose. True while the tendril has it, false when it only scrapes the shell.
export function suitGrab(sim, h, dt) {
  if (h.open || !h.alive) return false;
  const cr = sim.creature, behind = (cr.x - h.x) * h.face < 0.15;
  if (!behind) { if (!h.tugged) sim.emit('hit', h.x + h.face * 0.5, h.y - 1.3, { what: 'armor', id: h.id }); h.tugged = 0.3; return false; }
  if (!(h.tugged > 0)) sim.emit('hose_pull', h.x - h.face * 0.5, h.y - 1.5, { id: h.id });
  h.tugged = 0.2;
  hurtHose(sim, h, dt / SUIT.hose);
  if (!h.host && h.state !== 'attack' && !h.open) { h.lastSeen = { x: cr.x, y: cr.y }; h.state = 'attack'; }
  return !h.open;
}

function hurtHose(sim, h, n) {
  h.hose = Math.max(0, h.hose - n);
  if (h.hose <= 0 && !h.open) crack(sim, h);
}

function crack(sim, h) {
  h.open = true; h.hose = 0; h.wind = 0; h.stun = SUIT.stagger; h.path = null; h.fear = 1;
  sim.emit('suit_open', h.x - h.face * 0.4, h.y - 1.5, { id: h.id }); sim.emit('steam', h.x - h.face * 0.4, h.y - 1.5, { id: h.id });
  say(sim, h, 'suit.open', 3, true);
}

// What is left of a blow once the armour has had its say. Returns the damage that reaches the pilot.
export function suitDamage(sim, h, amount, kind, behind) {
  if (kind === 'script') return amount;
  if (h.open) return kind === 'bullet' ? amount * 0.6 : amount;
  if (kind === 'blast') { if (amount > 1.8) { crack(sim, h); return amount * 0.4; } h.recover = 0.8; return 0; }
  if (kind === 'prop') {
    const p = sim.props.find((q) => !q.broken && Math.hypot(q.x - h.x, q.y - (h.y - 1.2)) < 2.6 && Math.hypot(q.vx, q.vy) > 5), dropped = p && p.vy > Math.abs(p.vx) && p.vy > 5.5;
    sim.emit('hit', h.x, h.y - 1.8, { what: 'armor', id: h.id }); h.recover = 0.8; h.wind = 0;
    if ((dropped && amount >= 1.8) || amount >= 4.4) { crack(sim, h); return amount * 0.5; }
    if (h.hp - amount * 0.5 < 7) crack(sim, h);
    return amount * 0.5;
  }
  if (kind === 'fall' || kind === 'fire' || kind === 'steam' || kind === 'flame' || kind === 'drown') return 0;
  if (behind && (kind === 'bullet' || kind === 'melee')) { hurtHose(sim, h, clamp(amount * 0.34, 0.2, 0.5)); return 0; }
  sim.emit('ricochet', h.x + h.face * 0.5, h.y - 1.4, { id: h.id });
  return 0;
}

// Comes on like a door closing. A clear lift of the claw, then the grab, then a moment when it is off balance.
export function suitAttack(sim, h) {
  const p = h.lastSeen, dx = p.x - h.x, dist = Math.hypot(dx, p.y - (h.y - 1.3)), slow = h.wet ? 1.6 : 1;
  h.keep = true; h.pose = h.wind > 0 ? 'aim' : 'stand';
  h.aim = turnOf(h.aim + turnOf(Math.atan2(p.y - (h.y - 1.7), h.face * Math.max(0.6, Math.abs(dx))) - h.aim) * damp(4, DT));
  if (h.wind > 0) { if ((h.wind += DT / (SUIT.wind * slow)) >= 1) claw(sim, h); return; }
  if (h.recover > 0) { h.pose = h.recover > SUIT.recover - 0.25 ? 'shoot' : 'stand'; return; }
  if (Math.abs(dx) > 0.5 && Math.sign(dx) !== h.face) {
    if (!h.turn) sim.emit('suit_turn', h.x, h.y - 1, { id: h.id });
    if ((h.turn += DT / ((h.tugged > 0 ? SUIT.tugTurn : SUIT.turn) * slow)) >= 1) { h.turn = 0; h.face = -h.face; }
    return;
  }
  h.turn = 0;
  if (h.seeing && dist < SUIT.reach - 0.2) { h.wind = 0.001; sim.emit('claw_wind', h.x + h.face, h.y - 1.6, { id: h.id, time: SUIT.wind * slow }); say(sim, h, 'suit.attack', 7, true); return; }
  if (!h.seeing && h.seenT > 9) return loseTrack(sim, h);
  if (h.path && h.think < 0.02 && h.seeing && Math.hypot(p.x - (h.goalX ?? p.x), 0) > 2) h.path = null;
  if (!h.path) { const path = askPath(sim, h, p.x, p.y); if (path === undefined) return; h.path = path; h.goalX = p.x; h.stuckT = 0; }
  if (!follow(sim, h) && !h.seeing && h.seenT > 1.5) loseTrack(sim, h);
  else if (h.want) h.face = Math.sign(h.want) === h.face ? h.face : (h.want = 0, turnTo(h));
}
const turnTo = (h) => { if ((h.turn += DT / SUIT.turn) >= 1) { h.turn = 0; return -h.face; } return h.face; };

function claw(sim, h) {
  const cr = sim.creature, side = h.face, cy = h.y - 1.3;
  h.wind = 0; h.recover = SUIT.recover; h.cool = SUIT.recover; h.vx += side * 6; h.pose = 'shoot';
  sim.emit('claw', h.x + side * 1.4, cy, { id: h.id });
  if (!h.host && cr.alive && (cr.x - h.x) * side > -0.5 && Math.hypot(cr.x - h.x, cr.y - cy) < SUIT.reach) hurtCreature(sim, 2, 'claw', side * 5, -1);
  for (const o of sim.humans) if (o !== h && o.alive && !o.gone && !o.held && (h.host || o.id === h.target) && (o.x - h.x) * side > 0 && Math.hypot(o.x - h.x, o.y - h.y) < SUIT.reach) { damageHuman(sim, o, 3, 'melee', side); o.vx += side * 9; o.vy -= 4; }
  for (const d of sim.doors) if (h.host && !d.broken && ['plank', 'glass', 'grate'].includes(d.kind) && Math.abs(d.x - h.x - side) < d.w / 2 + 1.4 && Math.abs(d.y - cy) < d.h / 2 + 1) breakDoor(sim, d, side, 0);
}

// The player swings the claw of a suit they are wearing.
export function suitSwing(sim, h) {
  if (h.wind > 0 || h.recover > 0) return;
  h.wind = 0.001; h.cool = 1.2; h.violent = 1.2;
  sim.emit('claw_wind', h.x + h.face, h.y - 1.6, { id: h.id, time: 0.35 });
}

// ---------------------------------------------------------------- the ROV
// Not a mind. Its lamp is somebody's eyes, and that somebody is sitting in a dry room.
// Level entity: { type: 'rov', id, operator: 'humanId', console: 'panelId' (or the nearest panel that does nothing else), patrol: ['markId'] }

const ROV = { r: 0.4, speed: 3, chase: 4.8, drive: 6, cone: 0.42, sight: 9, bite: 0.8, touch: 1.0, cutTime: 0.6 };
const CUTS = new Set(['plank', 'grate', 'net']);
const MAY_FLY = new Set(['operator', 'tech', 'officer', 'captain']);

export function makeRov(sim, d) {
  return {
    id: d.id, x: d.x, y: d.y, vx: 0, vy: 0, w: 0.9, h: 0.7, aim: d.face === -1 ? Math.PI : 0, lampOn: true, hp: d.hp || 3, state: 'patrol', host: false, broken: false,
    operator: d.operator || null, console: d.console || null, patrol: d.patrol || [], leg: 0, wait: 0, alert: 0, lastSeen: null, lostT: 0, cutting: 0, cut: 0, used: -1, pilot: null, hit: 0, plan: null, planT: 0,
  };
}

export function stepRovs(sim, input) {
  if (!sim.rovs) sim.rovs = [];
  for (let i = sim.zones.length - 1; i >= 0; i--) if (sim.zones[i].type === 'rov') { const r = makeRov(sim, sim.zones.splice(i, 1)[0]); sim.rovs.push(r); sim.index.set(r.id, r); }
  for (const r of sim.rovs) stepRov(sim, r, input);
}

// Where someone has to sit to fly it.
function seatOf(sim, r) {
  const op = sim.byId(r.operator), d = r.console ? sim.byId(r.console) : null;
  if (d) return d;
  let best = null, bd = 3.5;
  if (op) for (const q of sim.devices) { const e = Math.hypot(q.x - op.home.x, q.y - op.home.y + 1); if (q.type === 'panel' && !q.do.length && e < bd) { bd = e; best = q; } }
  if (best) r.console = best.id;
  return best || (op ? { x: op.home.x, y: op.home.y - 0.9, w: 1, h: 1 } : null);
}
const atSeat = (h, s) => !!s && Math.abs(h.x - s.x) < s.w / 2 + 1.4 && Math.abs(h.y - 0.9 - s.y) < s.h / 2 + 1.4;

function stepRov(sim, r, input) {
  r.hit = Math.max(0, r.hit - DT * 3);
  if (r.broken) { r.vx *= 0.97; r.vy += (1.5 - r.vy) * 0.03; drift(sim, r); return; }
  const op = sim.byId(r.operator), seat = seatOf(sim, r), ctl = sim.control;
  takeOver(sim, r, seat, input);
  const driver = ctl.rov === r.id ? sim.byId(ctl.id) : null;
  if (ctl.rov === r.id && (!driver || !driver.host || !driver.alive || !atSeat(driver, seat))) ctl.rov = null;
  r.host = ctl.rov === r.id;
  const manned = !r.host && op && op.alive && !op.gone && !op.host && !op.held && op.stun <= 0 && atSeat(op, seat) && (op.state === 'idle' || op.state === 'patrol' || op.state === 'notice');
  r.lampOn = r.host || !!manned;
  if (r.host) steer(sim, r, input); else if (manned) hunt(sim, r, op);
  else { if (r.state !== 'idle') { r.state = 'idle'; r.alert = 0; r.cutting = 0; sim.emit('rov_idle', r.x, r.y, { id: r.id }); } slew(r, 0, 0.25, 2); }
  drift(sim, r); batter(sim, r);
}

// The player's host pressed `use` at the console.
function takeOver(sim, r, seat, input) {
  const used = seat && seat.used !== undefined ? seat.used : input.use ? 1 : 0, was = r.used;
  r.used = used;
  if (was < 0 || used <= was || sim.control.mode !== 'host' || sim.control.rov) return;
  const h = sim.byId(sim.control.id);
  if (!h || !atSeat(h, seat) || !(h.id === r.operator || MAY_FLY.has(h.kind))) return;
  sim.control.rov = r.id; r.state = 'driven';
  sim.emit('rov_in', r.x, r.y, { id: r.id });
}

const slew = (r, vx, vy, rate) => { const k = damp(rate, DT); r.vx += (vx - r.vx) * k; r.vy += (vy - r.vy) * k; };
const swing = (r, a, rate) => { r.aim = turnOf(r.aim + turnOf(a - r.aim) * damp(rate, DT)); };

function steer(sim, r, input) {
  const mx = input.mx || 0, my = input.my || 0, m = Math.max(1, Math.hypot(mx, my));
  slew(r, (mx / m) * ROV.drive, (my / m) * ROV.drive, 6);
  const a = Math.atan2(input.ay - r.y, input.ax - r.x);
  if (Number.isFinite(a)) swing(r, a, 10);
  cutAhead(sim, r, !!input.fire);
}

// Whatever the cutter touches gives way: planks, grates, nets, and anyone swimming.
function cutAhead(sim, r, on) {
  r.cutting = on ? 1 : 0;
  if (!on) { r.cut = 0; return; }
  const x = r.x + Math.cos(r.aim) * 0.8, y = r.y + Math.sin(r.aim) * 0.8;
  if (sim.tick % 12 === 0) sim.emit('rov_cut', x, y, { id: r.id });
  for (const h of sim.humans) if (h.alive && !h.gone && Math.abs(h.x - x) < 0.7 && y > h.y - h.h - 0.3 && y < h.y + 0.3) damageHuman(sim, h, 2.5 * DT, 'cutter');
  const d = sim.doors.find((q) => !q.broken && CUTS.has(q.kind) && Math.abs(x - q.x) < q.w / 2 + 0.5 && Math.abs(y - q.y) < q.h / 2 + 0.5);
  if (!d) { r.cut = 0; return; }
  if ((r.cut += DT / ROV.cutTime) >= 1) { r.cut = 0; breakDoor(sim, d, Math.cos(r.aim), Math.sin(r.aim)); }
}

function rovSees(sim, r) {
  const cr = sim.creature, dx = cr.x - r.x, dy = cr.y - r.y, d = Math.hypot(dx, dy);
  if (!cr.alive || d > ROV.sight || sim.blocked(r.x, r.y, cr.x, cr.y)) return 0;
  if (d < 1.1) return 1;
  if (Math.abs(turnOf(Math.atan2(dy, dx) - r.aim)) > ROV.cone || cr.dim > 0.6) return 0;
  return 0.35 + 0.65 * (1 - d / ROV.sight);
}

function hunt(sim, r, op) {
  const cr = sim.creature, v = rovSees(sim, r);
  r.alert = clamp(r.alert + (v ? v * 2.6 : -0.35) * DT, 0, 1);
  if (v) { r.lastSeen = { x: cr.x, y: cr.y }; r.lostT = 0; cr.seen = Math.max(cr.seen, r.alert); } else r.lostT += DT;
  if (r.state === 'idle' || r.state === 'driven') { r.state = 'patrol'; r.wait = 0.8; }
  if (r.alert >= 1 && r.state !== 'chase') { r.state = 'chase'; op.wary = 1; sim.emit('rov_spot', r.x, r.y, { id: r.id }); say(sim, op, 'operator.spot', 8, true); }
  r.cutting = 0;
  if (r.state === 'chase') {
    const p = r.lastSeen, d = Math.hypot(p.x - r.x, p.y - r.y);
    swing(r, Math.atan2(p.y - r.y, p.x - r.x), 6);
    if (d > 0.7) toward(sim, r, p, ROV.chase); else slew(r, 0, 0, 5);
    if (cr.alive && Math.hypot(cr.x - r.x, cr.y - r.y) < ROV.touch) { r.cutting = 1; hurtCreature(sim, ROV.bite * DT, 'cutter'); if (sim.tick % 15 === 0) sim.emit('rov_cut', cr.x, cr.y, { id: r.id }); }
    if (r.lostT > 3 || (d < 0.8 && !v)) { r.state = 'search'; r.wait = 4; }
  } else if (r.state === 'search') {
    slew(r, 0, 0, 4); r.aim = turnOf(r.aim + DT * 1.5);
    if ((r.wait -= DT) < 0) { r.state = 'patrol'; r.alert = 0; sim.emit('rov_lost', r.x, r.y, { id: r.id }); say(sim, op, 'operator.lost', 8, true); }
  } else {
    const p = v ? r.lastSeen : sim.marks[r.patrol[r.leg % Math.max(1, r.patrol.length)]];
    if (v) { swing(r, Math.atan2(p.y - r.y, p.x - r.x), 3); slew(r, 0, 0, 5); return; } // it has caught something in the beam: stop and look
    if (!p || (r.wait -= DT) > 0) { slew(r, 0, Math.sin(sim.t) * 0.2, 3); if (!p) swing(r, (Math.sin(sim.t * 0.35) > 0 ? 0 : Math.PI) + Math.sin(sim.t * 0.8) * 0.3, 2); return; }
    if (Math.hypot(p.x - r.x, p.y - r.y) < 0.7) { r.leg++; r.wait = 1.2; return; }
    toward(sim, r, p, ROV.speed); swing(r, Math.atan2(r.vy, r.vx) + Math.sin(sim.t * 1.3) * 0.3, 2.5);
  }
}

// Straight there when nothing is in the way, otherwise around it.
function toward(sim, r, p, speed) {
  let t = p;
  if (sim.blocked(r.x, r.y, p.x, p.y)) { if ((r.planT -= DT) <= 0 || !r.plan || Math.hypot(r.plan.x - r.x, r.plan.y - r.y) < 0.25) { r.planT = 0.4; r.plan = swimStep(sim, r.x, r.y, p.x, p.y); } t = r.plan || r; }
  const dx = t.x - r.x, dy = t.y - r.y, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d * 2.5) * speed;
  slew(r, (dx / d) * k, (dy / d) * k, 4);
}

// It floats, and it does not leave the water.
function drift(sim, r) {
  const w = sim.waterAt(r.x, r.y);
  if (!w) r.vy = Math.min(12, r.vy + 24 * DT);
  r.x += r.vx * DT; r.y += r.vy * DT;
  const top = w ? w.level + 0.35 : -Infinity;
  if (r.y < top) { r.y = top; r.vy = Math.max(0, r.vy); }
  const hit = pushCircle(sim.propSolid, r, ROV.r);
  if (hit) { if (hit.x * r.vx < 0) r.vx *= -0.2; if (hit.y * r.vy < 0) r.vy *= -0.2; }
}

// Thrown things and a surging body break it. Explosions and bullets call hurtRov themselves.
function batter(sim, r) {
  const cr = sim.creature;
  if (r.hit > 0) return;
  if (cr.surge > 0 && Math.hypot(cr.x - r.x, cr.y - r.y) < 1.2) { r.vx += cr.surgeX * 12; r.vy += cr.surgeY * 12; hurtRov(sim, r, 1.5); return; }
  const p = sim.props.find((q) => !q.broken && Math.hypot(q.x - r.x, q.y - r.y) < 0.9 && Math.hypot(q.vx, q.vy) > 6);
  if (p) { r.vx += p.vx * 0.5; r.vy += p.vy * 0.5; hurtRov(sim, r, 1 + Math.min(p.weight, 6) * 0.25); }
}

export function hurtRov(sim, r, amount) {
  if (r.broken) return;
  r.hp -= amount; r.hit = 1;
  sim.emit('hit', r.x, r.y, { what: 'rov', id: r.id });
  if (r.hp > 0) return;
  r.broken = true; r.lampOn = false; r.host = false; r.state = 'broken'; r.cutting = 0;
  if (sim.control.rov === r.id) sim.control.rov = null;
  sim.emit('rov_down', r.x, r.y, { id: r.id });
}
