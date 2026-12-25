import { CREATURE as C, DT, clamp } from '../config.js';
import { raycast } from './grid.js';
import { setMass, gainLight } from './creature.js';
import { orderGoto } from './humans.js';
import { useDevice } from './things.js';
import { pickTarget } from './reach.js';

// Threads: connecting to people, being them, letting them go.
const LOST_SIGHT = 0.3;      // seconds a connecting thread survives without a clear line
const HAND_REACH = 1.6;      // how far a host can use things
const CALL_RANGE = 13;
const STRAIN_FROM = 0.7;     // part of the leash after which it starts to hurt
const LIGHT_AT_HOST = 14;    // seconds the light of a dead host can be fetched

// ---- connecting ----

export function stepThread(sim, input, pressed) {
  const cr = sim.creature;
  if (!sim.has('thread') || cr.eating || sim.control.mode !== 'body') { cr.thread = null; return; }
  if (pressed.thread) throwThread(sim, cr, input);
  if (cr.thread) connect(sim, cr, input);
}

function throwThread(sim, cr, input) {
  const t = pickTarget(sim, input.ax, input.ay, true);
  if (t && t.o.host) return jumpInto(sim, t.o);
  const why = !t ? 'none' : sim.hosts().length >= sim.maxThreads() ? 'full' : cr.mass <= 1 && !sim.crowd ? 'small' : null;
  if (why) return sim.emit('thread_fail', input.ax, input.ay, { why });
  cr.thread = { id: t.o.id, t: 0, k: 0, blind: 0 };
  sim.emit('thread_start', t.x, t.y, { id: t.o.id });
}

function connect(sim, cr, input) {
  const th = cr.thread, h = sim.byId(th.id);
  const gone = !input.thread ? 'let go' : !h || !h.alive || h.gone || h.held || h.host ? 'gone' : Math.hypot(h.x - cr.x, h.y - 1 - cr.y) > C.threadRange * 1.3 ? 'far' : null;
  if (!gone) th.blind = raycast(sim.solidAt, cr.x, cr.y, h.x, h.y - h.h * 0.85) && raycast(sim.solidAt, cr.x, cr.y, h.x, h.y - h.h * 0.5) ? th.blind + DT : 0;
  if (gone || th.blind > LOST_SIGHT) { cr.thread = null; if (gone !== 'let go') sim.emit('thread_fail', cr.x, cr.y, { why: gone || 'blocked', id: th.id }); return; }
  th.t += DT;
  th.k = clamp(th.t / (C.threadTime * (h.threaded || sim.crowd ? 0.6 : 1)), 0, 1);
  h.vx *= 0.8;
  if (th.k > 0.25) h.stun = Math.max(h.stun, 0.12);
  if (th.k >= 1) { cr.thread = null; takeHost(sim, h); }
}

// On the last deck (sim.crowd, see finale.js) minds are free and gather around the body instead of pulling the player into every head.
export function takeHost(sim, h) {
  if (h.host || !h.alive || h.gone) return;
  const cr = sim.creature;
  h.host = true; h.threaded = true; h.lent = sim.crowd || cr.mass <= 1 ? 0 : 1; h.state = 'host'; h.path = null; h.stun = 0; h.pose = 'stand'; h.known = 0; h.climbing = 0;
  h.since = sim.t; h.light = null;
  if (h.lent) { h.light = { ...cr.lights[cr.lights.length - 1] }; setMass(sim, cr, cr.mass - 1); cr.spent++; }
  sim.stats.threaded++;
  if (sim.crowd) { refresh(sim); sim.crowd.took(h); } else enter(sim, h.id);
  sim.emit('thread_in', h.x, h.y - 1.5, { id: h.id, who: h.name, kind: h.kind, voice: h.voice });
}

// ---- control ----

const refresh = (sim) => { sim.control = { ...sim.control, ids: sim.hosts().map((h) => h.id) }; };
const enter = (sim, id) => { sim.control = { mode: id ? 'host' : 'body', id: id || null, ids: sim.hosts().map((h) => h.id), strain: 0 }; };

function jumpInto(sim, h) {
  enter(sim, h.id);
  sim.emit('switch', h.x, h.y - 1.5, { id: h.id });
}

export function stepMinds(sim, input, pressed) {
  const ids = sim.hosts().map((h) => h.id);
  if (pressed.cycle && ids.length) cycle(sim, ids);
  if (pressed.all && ids.length > 1) sim.control = { ...sim.control, mode: sim.control.mode === 'all' ? 'host' : 'all', id: sim.control.id || ids[0], ids };
  if (pressed.release && sim.control.rov) sim.control.rov = null; // from the ROV back to its operator
  else if (pressed.release && sim.control.mode !== 'body') { if (sim.control.mode === 'all') releaseAll(sim); else releaseHost(sim, sim.byId(sim.control.id)); }
  else if (pressed.release && ids.length && !sim.crowd) releaseHost(sim, sim.hosts().reduce((a, b) => (b.since > a.since ? b : a))); // the last mind taken goes first
  holdLeash(sim);
  if (pressed.use) useHands(sim);
}

function cycle(sim, ids) {
  const order = [null, ...ids], at = sim.control.mode === 'body' ? null : sim.control.id, next = order[(order.indexOf(at) + 1) % order.length], o = next ? sim.byId(next) : sim.creature;
  enter(sim, next);
  sim.emit('switch', o.x, o.y, { id: next });
}

// Torn out of somebody against the player's will. `driven` says whether the player was looking through those eyes;
// then the body also ignores the stick for a moment, so that a key held for walking does not send it into the light.
const JOLT = 0.35;
function snap(sim, h, why) {
  const driven = sim.isDriven(h) && (sim.control.mode === 'host' || sim.hosts().length < 2);
  sim.emit('thread_snap', h.x, h.y - 1.5, { id: h.id, why, driven });
  if (driven) sim.creature.jolt = JOLT;
}

// A thread that is stretched too far lets go by itself. `control.strain` (0..1) warns before that.
function holdLeash(sim) {
  const cr = sim.creature, reach = sim.crowd ? Infinity : C.threadLeash;
  let strain = 0;
  for (const h of sim.hosts()) {
    const d = Math.hypot(h.x - cr.x, h.y - 1 - cr.y) / reach;
    if (d > 1) { snap(sim, h, 'leash'); releaseHost(sim, h); } else if (sim.isDriven(h)) strain = Math.max(strain, (d - STRAIN_FROM) / (1 - STRAIN_FROM));
  }
  sim.control.strain = clamp(strain, 0, 1);
}

// ---- letting go ----

export function releaseHost(sim, h, how = 'free') {
  if (!h || !h.host) return;
  h.host = false;
  if (h.lent) { sim.creature.spent--; h.lent = 0; if (how === 'free' || how === 'seized') gainLight(sim, 1, h.light?.who ?? null, h.light); }
  if (how !== 'died') {
    h.state = 'dazed'; h.stun = 2.2; h.fear = 0.6; h.path = null; h.timer = 3; h.climbing = 0;
    if (h.job === 'sleep') h.job = 'idle';
    if (how === 'free' && !h.spared) { h.spared = true; sim.stats.spared++; }
  }
  const left = sim.hosts();
  if (sim.control.mode === 'all' && left.length > 1) sim.control = { ...sim.control, id: left[0].id, ids: left.map((o) => o.id) }; // the others carry on together
  else if (sim.control.mode === 'all') enter(sim, left.length ? left[0].id : null);
  else if (sim.control.id === h.id) enter(sim, null);
  else refresh(sim);
  sim.emit('thread_out', h.x, h.y - 1.5, { id: h.id });
  if (sim.crowd) sim.crowd.gave(h, how !== 'free');
}

export function releaseAll(sim, how) { for (const h of sim.hosts()) releaseHost(sim, h, how); }

// Part of you was in there: it can be fetched for a while.
export function hostDied(sim, h) {
  if (h.lent) sim.dropLight(h.x, h.y - 1, { vy: -2, ttl: LIGHT_AT_HOST, who: h.light?.who ?? null, light: h.light });
  sim.emit('host_die', h.x, h.y - 1, { id: h.id });
  snap(sim, h, 'died');
  releaseHost(sim, h, 'died');
}

// ---- hands ----

// What a host could use from here: a device, else a gun on the floor. Null means that `use` calls someone.
export function useTarget(sim, h) {
  const gap = (o) => Math.hypot(Math.max(0, Math.abs(o.x - h.x) - o.w / 2), Math.max(0, Math.abs(o.y - (h.y - 0.9)) - o.h / 2));
  let best = null, bd = HAND_REACH;
  for (const d of sim.devices) { const q = gap(d) + (d.enabled ? 0 : 0.5); if (q < bd) { bd = q; best = { kind: 'device', o: d }; } }
  if (best || h.weapon) return best;
  for (const p of sim.props) if (p.kind === 'gun' && !p.broken && !p.held) { const q = gap(p); if (q < bd) { bd = q; best = { kind: 'gun', o: p }; } }
  return best;
}

function useHands(sim) {
  let caller = null, busy = false;
  for (const h of sim.hosts()) {
    if (!sim.isDriven(h) || h.held || h.stun > 0) continue;
    const t = useTarget(sim, h);
    if (!t) { caller = caller || h; continue; }
    busy = true;
    if (t.kind === 'device') useDevice(sim, t.o, h); else takeGun(sim, h, t.o);
  }
  if (caller && !busy) call(sim, caller);
}

function takeGun(sim, h, p) {
  h.weapon = p.weapon || sim.humans.find((o) => o.gun && o.gun.id === p.id)?.gun.weapon || 'pistol'; p.broken = true;
  sim.emit('pickup', p.x, p.y, { kind: 'gun', id: h.id, prop: p.id });
}

// "Over here."
function call(sim, h) {
  sim.emit('call', h.x, h.y - 1.6, { id: h.id });
  for (const o of sim.humans) {
    if (o === h || !o.alive || o.gone || o.host || o.held || o.stun > 0 || o.state === 'attack' || o.state === 'flee' || o.state === 'scripted' || Math.hypot(o.x - h.x, o.y - h.y) > CALL_RANGE) continue;
    orderGoto(sim, o, h.x + (Math.sign(o.x - h.x) || h.face), h.y, 'called');
    o.timer = 3;
  }
}
