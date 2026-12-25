import { CREATURE as C, DT, clamp } from '../config.js';
import { raycast, moveBox } from './grid.js';
import { gainLight } from './creature.js';
import { damageHuman } from './humans.js';
import { useDevice, breakLamp, breakDoor, smashAround } from './things.js';
import { launch, HELD_H, STRUCK_AGAIN } from './bodies.js';
import { countMeal, stepFeast, feasting, FEAST } from './feast.js';

// One tendril, many uses: take hold of what is under the aim, swing it, throw it, tear it off, or bring it home and eat it.
const AIM_RADIUS = 1.5, AIM_RADIUS_PEOPLE = 2.7;   // how far off the aim may be; people are forgiven more
const PREFER_PEOPLE = 0.9;                          // someone this close to the aim wins over a thing right under it
const HOLD = 0.82;                                  // held things stay within this part of the reach
const TOSS_FROM = 1.2;                              // letting go with the aim this far from the thing throws it there
const EAT_AFTER = 0.12;
const SLAM_SPEED = 9, CLUB_SPEED = 6.5;
const CREATURE_USES = new Set(['lever', 'valve', 'breaker']);
const RICH = new Set(['burner', 'captain', 'suit']);   // two lights in one
const FIGHTERS = new Set(['guard', 'burner', 'captain', 'suit']); // take longer to go down
const TEARABLE = new Set(['grate', 'heavy', 'plank']);

const KNOCK = 0.18, KNOCK_AGAIN = 0.8;              // a wall let go of this soon was only knocked on

export const reachOf = (cr) => C.reach + C.reachPerMass * cr.mass + (feasting(cr) ? FEAST.reach : 0);

export function stepReach(sim, input, pressed) {
  const cr = sim.creature;
  stepFeast(sim, cr);
  if (cr.eating) return stepEating(sim, cr);
  if (sim.control.mode !== 'body') { if (cr.grab) letGo(sim, cr, null); return; }
  if (pressed.grab && !cr.grab) startGrab(sim, cr, input);
  if (!cr.grab) return;
  if (input.grab) holdOn(sim, cr, input, pressed); else letGo(sim, cr, input);
}

// ---- choosing ----

// The thing under the aim that a tendril could take: { kind, o, x, y } or null.
export function pickTarget(sim, ax, ay, forThread = false) {
  const best = { d: AIM_RADIUS, pick: null };
  offerPeople(sim, ax, ay, forThread, best, PREFER_PEOPLE);
  if (!forThread) offerThings(sim, ax, ay, best);
  if (best.pick) return best.pick;
  best.d = AIM_RADIUS_PEOPLE;
  offerPeople(sim, ax, ay, forThread, best, 0);
  return best.pick;
}

function offer(sim, best, kind, o, x, y, score, max) {
  const cr = sim.creature;
  if (score >= best.d || Math.hypot(x - cr.x, y - cr.y) > max) return;
  best.d = score; best.pick = { kind, o, x, y };
}

function offerPeople(sim, ax, ay, forThread, best, bias) {
  const max = forThread ? C.threadRange : reachOf(sim.creature) + 0.5; // they rarely stand still
  for (const h of sim.humans) {
    if (h.gone || (forThread && !canThread(sim, h))) continue;
    const y = clamp(ay, h.y - h.h, h.y), miss = Math.hypot(Math.max(0, Math.abs(h.x - ax) - h.w / 2), y - ay);
    const score = miss - bias + Math.abs(h.x - ax) * 0.35 + (!h.alive || (forThread && h.host) ? 0.6 : 0);
    if (score < best.d && seesPerson(sim, h)) offer(sim, best, 'human', h, h.x, clamp(y, h.y - h.h * 0.85, h.y - 0.3), score, max);
  }
}

// Someone new comes first. Someone who is held already is offered too (it jumps into them), except in the crowd of the last deck.
const canThread = (sim, h) => h.alive && !h.held && (h.host ? !sim.crowd : h.kind !== 'suit' || h.open);

function offerThings(sim, ax, ay, best) {
  const cr = sim.creature, max = reachOf(cr);
  const box = (o) => Math.hypot(Math.max(0, Math.abs(o.x - ax) - o.w / 2), Math.max(0, Math.abs(o.y - ay) - o.h / 2)) || Math.hypot(o.x - ax, o.y - ay) * 0.4 - 0.4; // right under the aim: meant
  const give = (kind, o, score, x = o.x, y = o.y) => { if (score < best.d && reaches(sim, x, y, kind === 'door' ? o : null)) offer(sim, best, kind, o, x, y, score, max); };
  for (const p of sim.props) if (!p.broken && canLift(cr, p)) give('prop', p, box(p));
  for (const d of sim.devices) if (CREATURE_USES.has(d.type)) give('device', d, box(d) - 0.2);
  for (const l of sim.lamps) if (!l.broken && l.kind !== 'screen' && l.kind !== 'glow') give('lamp', l, Math.hypot(l.x - ax, l.y - ay));
  for (const d of sim.doors) if (!d.broken && d.open < 0.6 && TEARABLE.has(d.kind)) give('door', d, box(d) + 0.1, clamp(ax, d.x - d.w / 2, d.x + d.w / 2), clamp(ay, d.y - d.h / 2, d.y + d.h / 2));
}

const canLift = (cr, p) => p.weight <= 1 + cr.mass * 1.6;

// Tendrils go through vent covers, so those do not hide anything. A door never hides itself.
function reaches(sim, x, y, door = null) {
  const cr = sim.creature, hit = raycast((c, r) => sim.solidAt(c, r) && sim.doorOf(c, r)?.kind !== 'grate', cr.x, cr.y, x, y);
  return !hit || (door && sim.doorOf(hit.c, hit.r) === door);
}
const seesPerson = (sim, h) => reaches(sim, h.x, h.y - h.h * 0.55) || reaches(sim, h.x, h.y - h.h * 0.88) || reaches(sim, h.x, h.y - 0.25);

// ---- taking hold ----

function startGrab(sim, cr, input) {
  const t = pickTarget(sim, input.ax, input.ay);
  sim.emit('whip', cr.x, cr.y, { ax: input.ax, ay: input.ay, hit: !!t });
  if (!t) return grabWall(sim, cr, input);
  const armour = t.kind === 'human' && t.o.kind === 'suit' && !t.o.open; // a tendril only slides over it: see stepSuit in foes.js
  cr.grab = { kind: armour ? 'wall' : t.kind, id: t.o.id, x: t.x, y: t.y, t: 0 };
  if (armour) cr.grab.suit = t.o.id;
  sim.emit('grab', t.x, t.y, { kind: armour ? 'suit' : t.kind, id: t.o.id });
  if (t.kind === 'device') useDevice(sim, t.o, null);
  if (t.kind === 'prop') { t.o.held = true; t.o.hung = null; }
  if (t.kind === 'human' && !armour) seize(sim, t.o);
}

function seize(sim, h) {
  sim.releaseHost(h, 'seized');
  h.held = true; h.thrown = false; h.climbing = 0; h.path = null; h.stun = 0;
  if (h.job === 'sleep' || h.job === 'sit') h.job = 'idle';
  h.breath = 0; h.cried = false; // the scream comes later, if there is a later: see `outcry` in humans.js
  if (h.alive) sim.emit('gasp', h.x, h.y - 1.5, { id: h.id, kind: h.kind, held: true });
  sim.witness(h);
}

function grabWall(sim, cr, input) {
  const dx = input.ax - cr.x, dy = input.ay - cr.y, d = Math.hypot(dx, dy) || 1, r = Math.min(d + 1.5, reachOf(cr) * 1.3), x = cr.x + (dx / d) * r, y = cr.y + (dy / d) * r;
  let hit = raycast(sim.holdable, cr.x, cr.y, x, y);
  if (hit && hit.t === 0) hit = raycast(sim.solidAt, cr.x, cr.y, x, y);
  if (!hit || hit.t === 0) return;
  cr.grab = { kind: 'wall', id: null, suit: null, x: hit.x, y: hit.y, t: 0 };
  sim.emit('grab', hit.x, hit.y, { kind: 'wall', id: null });
}

// ---- holding ----

function holdOn(sim, cr, input, pressed) {
  const g = cr.grab, o = g.id ? sim.byId(g.id) : null;
  g.t += DT;
  if (g.kind === 'wall') { if (o && !o.alive) cr.grab = null; return; }
  if (!o || o.broken || o.gone) { cr.grab = null; return; }
  if (g.kind === 'device') { g.x = o.x; g.y = o.y; if (g.t > 0.4) cr.grab = null; return; }
  if (g.kind === 'lamp') { if (g.t > 0.2) { breakLamp(sim, o); cr.grab = null; } return; }
  if (g.kind === 'door') return tear(sim, cr, g, o);
  if (g.kind === 'human' && pressed.use) g.reel = true;
  swing(sim, cr, g, o, input);
}

function tear(sim, cr, g, d) {
  const tooHard = d.kind === 'plank' || (d.kind === 'heavy' && cr.mass < C.heavyMass);
  if (tooHard) {
    if (g.t > 0.5) { sim.emit('smash', g.x, g.y, { kind: 'strain', id: d.id }); cr.grab = null; }
    return;
  }
  d.pull = Math.min(1, d.pull + DT / (d.kind === 'heavy' ? 1.1 : 0.3));
  if (d.pull >= 1) { breakDoor(sim, d, cr.x - d.x, cr.y - d.y); cr.grab = null; }
}

// People are held by the middle, or folded up in a duct; things by their centre. The swing itself treats both alike.
const middle = (cr, g, o) => (g.kind !== 'human' ? 0 : cr.inDuct ? HELD_H / 2 : o.h / 2);

function swing(sim, cr, g, o, input) {
  if (g.fx === undefined) Object.assign(g, { fx: 0, fy: 0, slam: 0, cut: 0, reel: !!g.reel }); // flick, time to the next slam, time out of sight, being eaten
  const mid = middle(cr, g, o), x = o.x, y = o.y - mid, goal = holdPoint(sim, cr, g, input, x, y);
  if (!goal) return letGo(sim, cr, null);
  const weight = g.kind === 'human' ? (o.kind === 'suit' ? 6 : o.alive && o.weapon ? 4.5 : 2.2) : Math.max(0.5, o.weight), pull = (C.holdForce * (0.65 + cr.mass * 0.09)) / Math.sqrt(weight);
  o.vx += ((goal.x - x) * pull - o.vx * 11) * DT;
  o.vy += ((goal.y - y) * pull - o.vy * 11) * DT;
  const speed = Math.hypot(o.vx, o.vy);
  if (speed > C.throwSpeed) { o.vx *= C.throwSpeed / speed; o.vy *= C.throwSpeed / speed; }
  rememberFlick(g, o);
  const hit = moveHeld(sim, g, o), bump = Math.max(hit.left || hit.right ? Math.abs(hit.vx) : 0, hit.floor || hit.ceil ? Math.abs(hit.vy) : 0);
  if (hit.left || hit.right) o.vx = -hit.vx * 0.25;
  if (hit.floor || hit.ceil) o.vy = -hit.vy * 0.25;
  g.slam -= DT;
  if (bump > SLAM_SPEED && g.slam <= 0) slam(sim, g, o, bump);
  if (speed > CLUB_SPEED) { club(sim, g, o, speed); smashAround(sim, o.x, o.y - mid, o.vx, o.vy); }
  g.x = o.x; g.y = o.y - mid;
  if (cr.grab === g && g.kind === 'human') tryEating(sim, cr, g, o, input);
}

// Where the held thing should go: the aim, or the body, or back around the corner the body went.
function holdPoint(sim, cr, g, input, x, y) {
  const through = raycast(sim.solidAt, cr.x, cr.y, x, y);
  if (!through) {
    g.cut = 0;
    if (g.reel) return cr;
    const dx = input.ax - cr.x, dy = input.ay - cr.y, d = Math.hypot(dx, dy), k = Math.min(1, (reachOf(cr) * HOLD) / (d || 1));
    return { x: cr.x + dx * k, y: cr.y + dy * k };
  }
  const door = sim.doorOf(through.c, through.r);
  if (door?.kind === 'grate' && g.t > 0.15) breakDoor(sim, door, cr.x - door.x, cr.y - door.y);
  g.cut += DT;
  if (g.cut > 2.5 || Math.hypot(x - cr.x, y - cr.y) > reachOf(cr) + 5) return null;
  return cr.trail.find((p) => !raycast(sim.solidAt, x, y, p.x, p.y)) || cr;
}

function moveHeld(sim, g, o) {
  const man = g.kind === 'human', w = man ? 0.6 : Math.min(o.w, 0.86), h = man ? HELD_H : Math.min(o.h, 0.86), foot = man ? 0 : h / 2;
  const box = { x: o.x, y: o.y + foot, w, h, vx: o.vx, vy: o.vy }, hit = moveBox(sim.wallSolid, () => false, box, DT);
  o.x = box.x; o.y = box.y - foot;
  if (man) o.a = clamp(o.vx * 0.05, -1.2, 1.2); else { o.va = o.vx * 0.6; o.a += o.va * DT; }
  return hit;
}

// The hardest pull of the last moments counts as the flick, since people let go a little late.
function rememberFlick(g, o) {
  g.fx *= 0.86; g.fy *= 0.86;
  if (Math.hypot(o.vx, o.vy) > Math.hypot(g.fx, g.fy)) { g.fx = o.vx; g.fy = o.vy; }
}

function slam(sim, g, o, bump) {
  g.slam = 0.22;
  sim.emit('slam', g.x, g.y, { power: clamp(bump / 24, 0, 1), kind: g.kind, id: o.id }); sim.noise(o.x, o.y, 0.8);
  if (g.kind === 'human') damageHuman(sim, o, bump * 0.09, 'slam'); else sim.hurtProp(o, bump > 17 ? 1 : 0);
}

function club(sim, g, o, speed) {
  const force = g.kind === 'human' ? 1.2 : 0.7 + 0.2 * Math.min(6, o.weight);
  for (const h of sim.humans) {
    if (h === o || !h.alive || h.gone || h.held || sim.t < (h.struck || 0) || Math.abs(h.x - g.x) > 0.85 || Math.abs(h.y - h.h / 2 - g.y) > h.h / 2 + 0.4) continue;
    h.struck = sim.t + STRUCK_AGAIN;
    damageHuman(sim, h, force * Math.min(1.5, speed / 13), 'hit');
    launch(sim, h, o.vx * 0.55, o.vy * 0.4 - 3);
    if (g.kind === 'human') damageHuman(sim, o, 0.5, 'hit');
    o.vx *= 0.7;
    sim.emit('slam', h.x, h.y - 1, { power: 0.55, kind: 'human', id: h.id });
  }
}

// ---- letting go ----

function letGo(sim, cr, input) {
  const g = cr.grab, o = g.id ? sim.byId(g.id) : null;
  cr.grab = null;
  if (input && g.kind === 'wall' && !g.suit && !g.pulling && g.t < KNOCK) return knock(sim, cr, g);
  if (!o || (g.kind !== 'human' && g.kind !== 'prop')) return;
  const v = input ? throwVelocity(cr, g, o, input) : { x: 0, y: 0 }, thrown = Math.hypot(v.x, v.y) > 6;
  o.held = false;
  if (g.kind === 'prop') { o.vx = v.x; o.vy = v.y; o.va = v.x * 0.5; o.by = null; } else launch(sim, o, v.x, v.y);
  sim.emit(thrown ? 'throw' : 'drop', o.x, o.y, { kind: g.kind, id: o.id });
}

// Knuckles on steel. Whoever is calm comes to see what it was.
function knock(sim, cr, g) {
  if (sim.t - (cr.knockAt ?? -9) < KNOCK_AGAIN) return;
  cr.knockAt = sim.t;
  sim.emit('knock', g.x, g.y); sim.noise(g.x, g.y, 0.9, true);
}

// A flick throws as hard as it was flicked, bent toward the aim. Without one, an aim well away from the thing still tosses it there.
function throwVelocity(cr, g, o, input) {
  const x = o.x, y = o.y - middle(cr, g, o), dx = input.ax - x, dy = input.ay - y, d = Math.hypot(dx, dy), flick = Math.hypot(g.fx, g.fy);
  let v = { x: o.vx * 0.6, y: o.vy * 0.6 };
  if (d > TOSS_FROM) {
    const time = clamp(d / 17, 0.12, 0.7), speed = Math.hypot(dx / time, dy / time);
    v = { x: dx / time, y: dy / time - 0.5 * 26 * time };
    if (speed < 11) { v.x *= 11 / speed; v.y = (dy / time) * (11 / speed) - 2; }
  }
  if (flick > 7 && flick > Math.hypot(v.x, v.y)) {
    const same = d > 0.6 ? (g.fx * dx + g.fy * dy) / (flick * d) : 0, bend = same > 0.2 ? 0.5 : 0;
    v = { x: g.fx * (1 - bend) + (dx / (d || 1)) * flick * bend, y: g.fy * (1 - bend) + (dy / (d || 1)) * flick * bend };
    v.x *= 1.15; v.y *= 1.15;
  }
  const speed = Math.hypot(v.x, v.y), k = speed > C.throwSpeed ? C.throwSpeed / speed : 1;
  return { x: v.x * k, y: v.y * k };
}

// Used when the body dies or must open its hand at once.
export function dropGrab(sim) { if (sim.creature.grab) letGo(sim, sim.creature, null); }

// ---- eating ----

function tryEating(sim, cr, g, h, input) {
  const near = Math.hypot(cr.x - g.x, cr.y - g.y) < C.eatRange + 0.35 + cr.mass * 0.04, asked = g.reel || Math.hypot(input.ax - cr.x, input.ay - cr.y) < 2 + cr.mass * 0.05;
  g.close = near && asked && g.t > 0.1 ? (g.close || 0) + DT : 0; // swinging someone past the body is not a meal
  if (g.close < (g.reel ? 0.02 : EAT_AFTER)) return;
  cr.eating = { id: h.id, k: 0 }; cr.grab = null; h.stun = 9;
  sim.emit('eat_start', g.x, g.y, { id: h.id, kind: h.kind });
}

function stepEating(sim, cr) {
  const e = cr.eating, h = sim.byId(e.id);
  if (!h || h.gone) { cr.eating = null; return; }
  e.k = Math.min(1, e.k + DT / (C.eatTime * (feasting(cr) ? FEAST.eat : 1) * (h.alive && FIGHTERS.has(h.kind) ? 1.4 : 1)));
  const pull = 0.06 + 0.2 * Math.max(0, e.k - 0.7); // slowly, so that the meal can be seen
  h.x += (cr.x - h.x) * pull; h.y += (cr.y + h.h * 0.4 - h.y) * pull; h.vx = h.vy = 0;
  if (e.k >= 1) swallow(sim, cr, h);
}

function swallow(sim, cr, h) {
  const alive = h.alive;
  h.alive = false; h.gone = true; h.held = false; cr.eating = null;
  sim.stats.eaten++;
  if (h.name) sim.stats.names.push(h.name);
  sim.flags['eaten:' + h.id] = true;
  const full = cr.mass + cr.spent >= sim.maxMass;
  if (full) cr.energy = 1; // no room for another light, but it is still a meal
  gainLight(sim, RICH.has(h.kind) ? 2 : 1, h.name || h.kind); cr.wound = 0;
  sim.emit('eat', cr.x, cr.y, { id: h.id, who: h.name, kind: h.kind, voice: h.voice, alive, full });
  countMeal(sim, cr, full);
  sim.emit('say', cr.x, cr.y, { key: !alive && !h.voice ? 'taken.cold' : h.voice || 'taken.' + h.kind });
}
