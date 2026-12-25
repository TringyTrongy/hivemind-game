import { HUMAN as H, DT, clamp, damp } from '../config.js';
import { askPath, canStand, flood, jetAt, spend, ventsOf } from './nav.js';
import { GUNS, ease, shoot, follow, backOff, dropWeapon } from './humans.js';
import { suitAttack } from './foes.js';
import { useDevice } from './things.js';

// What the crew see, hear, think, say and decide. Everything they do has a tell first:
//   sense -> alert fills -> notice (stop, turn the head) -> startle (gasp) -> attack / flee / alarm -> search or cower -> return
// `h.why` always holds the reason for the last change of mind, so the interface can explain it.

const SENSE = 0.12;
const CALM = new Set(['idle', 'patrol', 'return', 'called', 'notice', 'investigate', 'search', 'greet']);
const FRIGHT = new Set(['startle', 'attack', 'flee', 'cower', 'alarm']);
const STEADY = new Set(['captain', 'suit']);
const armed = (h) => !!h.weapon;
const flat = (h) => (h.face > 0 ? 0 : Math.PI);
const turnOf = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const chest = (o) => o.y - o.h * 0.55;

// ---- shared notes of the whole crew (not saved: rebuilt after a respawn) ----

const notes = new WeakMap();
function crewOf(sim) {
  let c = notes.get(sim);
  if (!c || c.lamps !== sim.lamps) {
    c = { lamps: sim.lamps, dark: new Set(sim.lamps.filter(isOut).map((l) => l.id)), holes: new Set(sim.doors.filter(isHole).map((d) => d.id)), scars: [], said: {}, talk: sim.t + 4, alarm: sim.alarm, alarmBy: null, quiet: 0 };
    notes.set(sim, c);
  }
  return c;
}
const isOut = (l) => l.broken || !l.on;
const isHole = (d) => d.broken && d.kind === 'grate';

// Keeps a list of things that have changed about the ship: a lamp that went out, a vent that stands open.
export function stepCrew(sim) {
  const c = crewOf(sim);
  if (sim.alarm !== c.alarm) {
    c.alarm = sim.alarm; c.quiet = 0;
    if (sim.alarm) for (const h of sim.humans) if (h.alive && !h.host) h.wary = Math.max(h.wary, 0.6); else c.alarmBy = null;
  }
  if (sim.tick % 12) return;
  for (const l of sim.lamps) {
    if (!isOut(l)) { if (c.dark.delete(l.id)) c.scars = c.scars.filter((s) => s.id !== l.id); } else if (!c.dark.has(l.id)) { c.dark.add(l.id); if (!l.quiet) c.scars.push({ id: l.id, kind: 'lamp', x: l.x, y: l.y, r: Math.min(10, l.r + 2), t: sim.t }); }
  }
  for (const d of sim.doors) if (isHole(d) && !c.holes.has(d.id)) { c.holes.add(d.id); c.scars.push({ id: d.id, kind: 'vent', x: d.x, y: d.y, r: 7, t: sim.t }); }
  if (!sim.alarm || !c.alarmBy) return;
  // Someone pulled the alarm. When nobody has seen a thing for a while, they switch it off again.
  c.quiet = sim.humans.some((h) => h.alive && !h.host && FRIGHT.has(h.state)) ? 0 : c.quiet + 0.2;
  if (c.quiet > 25) { c.alarmBy = null; sim.run([['alarm', false]]); }
}

// ---- speech ----

const CAPTAIN = { 'crew.see': 'captain.see', 'guard.attack': 'captain.attack', 'crew.lost': 'captain.lost', 'crew.hear': 'captain.hear', 'crew.idle': 'captain.idle', 'crew.host_seen': 'captain.host_seen', 'crew.host_suspect': 'captain.host_suspect', 'crew.friend_taken': 'captain.friend_taken', 'crew.body_found': 'captain.body_found', 'crew.lamp_out': 'captain.lamp_out', 'guard.search': 'captain.search', 'guard.reload': 'captain.reload' };
const IDLE_TALK = new Set(['crew.idle', 'crew.chat', 'captain.idle', 'guard.idle', 'burner.idle']);
const idleKey = (h) => (h.kind === 'guard' || h.kind === 'burner' ? h.kind + '.idle' : 'crew.idle');

// `gap`: seconds before anybody may say this again. A person never talks over themselves unless it matters.
export function say(sim, h, key, gap = 6, urgent = false) {
  const c = crewOf(sim);
  if (h.kind === 'captain') key = CAPTAIN[key] || key;
  if (h.kind === 'suit' && !key.startsWith('suit.')) return false;
  if ((c.said[key] ?? -99) > sim.t - gap || (!urgent && h.hush > 0) || !h.alive || h.held) return false;
  c.said[key] = sim.t; h.hush = IDLE_TALK.has(key) ? 8 : 2.5; h.mood = moodOf(h);
  const friend = h.friend ? sim.byId(h.friend)?.name || null : null;
  h.bark = { key, text: null, t: 2.6, friend };
  sim.emit('bark', h.x, h.y - h.h, { id: h.id, key, mood: h.mood, friend });
  return true;
}

const moodOf = (h) => (h.fear > 0.75 ? 'panicked' : FRIGHT.has(h.state) || h.alert > 0.6 ? 'alarmed' : h.fear > 0.3 || h.wary > 0.25 || h.alert > 0.3 ? 'uneasy' : 'calm');

// After a scream nobody talks about the coffee for a while.
export function silence(sim) { const c = crewOf(sim); c.talk = Math.max(c.talk, sim.t + 12); c.reply = null; }

// Tells everyone in earshot what was seen. Only first-hand news travels, so it does not echo round the ship.
function shout(sim, h, radius = 11) {
  sim.emit('shout', h.x, h.y - h.h, { id: h.id });
  for (const o of sim.humans) {
    if (o === h || !o.alive || o.host || o.held || o.stun > 0 || !CALM.has(o.state) || asleep(o) && Math.hypot(o.x - h.x, o.y - h.y) > 6) continue;
    const d = Math.hypot(o.x - h.x, (o.y - h.y) * 1.5);
    if (d > radius) continue;
    if (h.lastSeen) o.lastSeen = { ...h.lastSeen };
    o.target = h.target; o.wary = Math.max(o.wary, 0.8); o.why = 'shout'; frighten(o, 0.12);
    if (o.lastSeen) heed(sim, o, o.lastSeen.x, o.lastSeen.y, armed(o) ? 'investigate' : d < 6 ? 'flee' : 'stare', null, 0.35);
  }
}

// ---- small helpers ----

export function enter(sim, h, state) {
  h.state = h.was = state; h.path = null; h.t = 0; h.timer = 0; h.steady = 0; h.burst = 0; h.wind = 0; h.tries = 0; h.balked = 0; h.wait = 0; h.spots = null; h.plan = null; h.after = null; h.suspectOf = null; h.turn = 0;
}
const asleep = (h) => h.job === 'sleep' && h.state === 'idle';
function frighten(h, n) { if (!STEADY.has(h.kind)) h.fear = clamp(h.fear + n * (h.kind === 'guard' || h.kind === 'burner' ? 0.6 : 1), 0, 1); }
function aimTo(h, a, rate) { h.aim = turnOf(h.aim + turnOf(a - h.aim) * damp(rate, DT)); }
function lookAt(h, x, y, rate = 7) { const dx = x - h.x; if (Math.abs(dx) > 0.25) h.face = Math.sign(dx); aimTo(h, Math.atan2(y - (h.y - h.h * 0.8), dx || h.face * 0.1), rate); }
function lookAhead(sim, h, rate = 5) { aimTo(h, flat(h) + (h.lampOn ? Math.sin(sim.t * 0.9 + h.home.x) * 0.16 : 0), rate); }
const threatOf = (sim, h) => { const o = h.target ? sim.byId(h.target) : null; return o && o.alive && o.host ? { x: o.x, y: chest(o) } : h.lastSeen; };

// Plans a walk when there is room in the budget. Returns true once a plan exists (or cannot).
function planTo(sim, h, x, y) {
  if (h.path) return true;
  const p = askPath(sim, h, x, y);
  if (p === undefined) return false;
  h.path = p; h.reached = !!p && p.reached; h.stuckT = 0;
  return true;
}

// ---- senses ----

// How clearly a point is seen: 0 not at all, up to 1. Dark hides, a lamp beam shows, arm's length always shows.
function clarity(sim, h, x, y, light, hidden = 0) {
  const ex = h.x, ey = h.y - h.h * 0.85, dx = x - ex, dy = y - ey, d = Math.hypot(dx, dy);
  if (d > H.sightLit || asleep(h) || (sim.flags.blackout && d > ARMS_LENGTH)) return 0;
  const front = Math.sign(dx) === h.face, off = Math.abs(Math.atan2(dy, Math.abs(dx))), gaze = Math.abs(turnOf(Math.atan2(dy, dx) - h.aim));
  sight.why = d < 2.7 ? 'close' : 'light';
  if (h.lampOn && gaze < 0.45 && d < 12) { const lit = 0.8 * (1 - hidden); if (lit > light) { light = lit; sight.why = 'lamp'; } }
  const range = H.sightDark + (H.sightLit - H.sightDark) * light;
  if (d > range) return 0;
  const touching = d < 0.95 || (d < 1.5 && front), wide = h.state === 'attack' && d < 8;
  if (!touching && !wide && !(front && off < H.fov) && gaze > 0.5) return 0;
  if (sim.blocked(ex, ey, x, y)) return 0;
  return touching ? 1 : clamp(1 - d / range, 0.04, 0.95);
}
const sight = { why: 'light' };
const ARMS_LENGTH = 1.1;   // all that anybody sees while the flag `blackout` is up

function sense(sim, h) {
  const cr = sim.creature;
  const floor = h.wary * 0.25;
  h.fear = Math.max(Math.min(h.fear, floor), h.fear - SENSE * (FRIGHT.has(h.state) ? 0.01 : 0.035));
  h.wary = Math.max(sim.alarm ? 0.5 : 0, h.wary - SENSE / 45);
  h.seeing = false; h.seenT += SENSE;
  if (!asleep(h)) {
    let best = 0, tx = 0, ty = 0, who = null, why = null;
    if (cr.alive && sim.t >= sim.peace) {
      const v = clarity(sim, h, cr.x, cr.y, sim.exposure(), cr.dim > 0.5 ? 1 : cr.dim);
      if (v) { best = v; tx = cr.x; ty = cr.y; why = sight.why === 'light' && cr.speed > 5 ? 'moving' : sight.why; }
    }
    for (const o of sim.humans) {
      if (o === h || o.gone) continue;
      if (o.host) { const v = watchHost(sim, h, o); if (v > best) { best = v; tx = o.x; ty = chest(o); who = o.id; why = 'host'; } } else if (o.held && o.alive) seeTaken(sim, h, o);
    }
    if (best) {
      const still = !who && cr.speed < 0.6 && best < 1 ? 0.6 : 1;
      h.alert = best >= 1 ? 1 : h.alert + SENSE * (0.45 + 2.3 * best) * (1 + h.wary * 1.6) * still * (who ? 3 : armed(h) ? 1.2 : 1);
      if (!who) cr.seen = Math.max(cr.seen, Math.min(1, h.alert));
      if (h.alert > 0.3) { h.seeing = true; h.seenT = 0; h.target = who; h.lastSeen = { x: tx, y: ty }; }
      if (h.alert >= 1) { h.alert = 1; if (!FRIGHT.has(h.state)) react(sim, h, why); } else if (h.alert > 0.3 && CALM.has(h.state) && h.state !== 'notice') { h.why = why; heed(sim, h, tx, ty, armed(h) ? 'investigate' : 'stare', 'crew.hear', 0.8); sim.emit('noticed', h.x, h.y - h.h, { id: h.id, why }); }
    } else h.alert = Math.max(0, h.alert - SENSE * (FRIGHT.has(h.state) ? 0.06 : 0.22));
    if (CALM.has(h.state)) { if (h.scan) lookRound(sim, h); h.scan = !h.scan; }
    if (FREE.has(h.state)) greetHost(sim, h);
  }
  h.mood = moodOf(h);
}

// Watches someone the creature is wearing. They are a friend until they do something no friend would do.
function watchHost(sim, h, o) {
  if (!o.alive) return 0;
  const v = clarity(sim, h, o.x, chest(o), Math.max(0.45, sim.lightAt(o.x, chest(o))));
  if (!v) return 0;
  if (o.known) return Math.max(v, 0.5);
  let odd = 0;
  if (o.violent > 0) odd = 6;
  else if (sim.humans.some((b) => !b.alive && !b.gone && Math.hypot(b.x - o.x, b.y - o.y) < 1.9)) odd = 0.45; // standing over a body
  if (!odd) { if (sim.t > (o.doubted || 0)) o.suspect = Math.max(0, o.suspect - SENSE * 0.06); return 0; }
  const before = o.suspect;
  o.suspect = Math.min(1, before + SENSE * odd);
  if (before < 0.45 && o.suspect >= 0.45) { o.suspectBy = h.id; say(sim, h, 'crew.host_suspect', 4, true); if (CALM.has(h.state) && o.suspect < 1) { heed(sim, h, o.x, chest(o), 'stare', null, 0.4); h.suspectOf = o.id; } sim.emit('host_suspect', o.x, o.y - o.h, { id: o.id, by: h.id }); }
  if (o.suspect >= 1) { blowCover(sim, o, h, o.violent > 0 ? 'violence' : 'body'); return 1; }
  return 0;
}

// ---- small talk with somebody the creature is wearing ----

const FREE = new Set(['idle', 'patrol', 'return']); // nothing better to do than say hello
const NEAR = 3, ANSWER = 2.2, LISTEN = 4.2, AGAIN = 6;
const DOUBT = 0.2;           // what each nearly right answer costs

// A calm person greets a friend standing close by. The state `greet` below waits for the answer.
function greetHost(sim, h) {
  if (h.fear >= 0.3 || h.kind === 'suit' || !h.onGround || sim.alarm || sim.crowd || sim.flags.party) return;
  const o = sim.humans.find((q) => q.host && !q.known && q.alive && !q.gone && q.onGround && q.kind !== 'suit' && sim.t >= (q.talkT || 0) && Math.abs(q.x - h.x) < NEAR && Math.abs(q.y - h.y) < 0.6 && !sim.blocked(h.x, h.y - 1.4, q.x, q.y - 1.4));
  if (!o) return;
  enter(sim, h, 'greet'); h.talkTo = o.id; o.talkT = sim.t + AGAIN;
  say(sim, h, o.suspect >= 0.45 ? 'crew.host_suspect' : 'crew.greet', 0, true);
  sim.emit('greet', h.x, h.y - h.h, { id: h.id, to: o.id });
}

// Out comes something that is almost an answer. Five of those in a row are too many.
function answer(sim, h, o) {
  const before = o.suspect;
  if (!sim.isDriven(o)) o.face = Math.sign(h.x - o.x) || o.face;
  say(sim, o, 'host.reply', 0, true);
  o.suspect = Math.min(1, before + DOUBT); o.doubted = sim.t + AGAIN + 2; o.suspectBy = h.id;
  sim.emit('talk', o.x, o.y - o.h, { id: o.id, by: h.id, suspect: o.suspect });
  if (before < 0.45 && o.suspect >= 0.45) sim.emit('host_suspect', o.x, o.y - o.h, { id: o.id, by: h.id });
  if (o.suspect > 0.99) blowCover(sim, o, h, 'talk');
}

// Lights back on: is everybody still here? Whoever notices first says so, and then nobody stays.
export function headCount(sim, ids) {
  const all = ids.map((id) => sim.byId(id)).filter(Boolean), lost = all.filter((o) => o.gone || !o.alive || (o.held && !o.host)), here = all.filter((o) => !lost.includes(o) && !o.host && !FRIGHT.has(o.state));
  if (!lost.length) return null;
  const at = lost[0];
  here.sort((a, b) => Math.abs(a.x - at.x) - Math.abs(b.x - at.x)).forEach((h, i) => {
    h.friend = at.id; h.why = 'taken_friend'; h.lastSeen = { x: at.x, y: at.y - 1 }; h.wary = 0; frighten(h, 0.6);
    heed(sim, h, at.x, at.y - 1, armed(h) ? 'investigate' : 'flee', i ? null : 'crew.missing', 0.9 + i * 0.2, true);
  });
  return at;
}

// From now on the crew know what this one is.
export function blowCover(sim, o, by, why) {
  if (o.known) return;
  o.known = 1; o.suspect = 1;
  sim.emit('host_known', o.x, o.y - o.h, { id: o.id, by: by?.id, why });
  if (by) { by.target = o.id; by.lastSeen = { x: o.x, y: chest(o) }; by.alert = 1; }
}

// A friend is being lifted off the floor. The thing holding them may be hidden, but this is not.
function seeTaken(sim, h, o) {
  if (h.saw === o.id && sim.t - h.sawT < 8) { h.sawT = sim.t; return; }
  if (!clarity(sim, h, o.x, chest(o), Math.max(0.4, sim.lightAt(o.x, chest(o))))) return;
  h.saw = h.friend = o.id; h.sawT = sim.t; h.lastSeen = { x: o.x, y: chest(o) }; h.target = null; h.alert = 1; h.seenT = 0; frighten(h, 0.35);
  if (!FRIGHT.has(h.state)) react(sim, h, 'taken_friend');
}

export function witnessed(sim, victim) {
  for (const h of sim.humans) if (h !== victim && h.alive && !h.host && !h.gone && !h.held && !h.calm && h.stun <= 0) seeTaken(sim, h, victim);
}

// Slow look at the surroundings: strands, bodies, dark lamps, open vents, friends who are not there any more.
function lookRound(sim, h) {
  const th = sim.creature.thread, victim = th && th.k > 0.12 && th.id !== h.id ? sim.byId(th.id) : null;
  if (victim && clarity(sim, h, victim.x, victim.y - victim.h * 0.8, Math.max(0.5, sim.lightAt(victim.x, chest(victim))))) {
    victim.threadSeen = sim.t; h.friend = victim.id; h.lastSeen = { x: victim.x, y: chest(victim) }; h.target = victim.id; h.alert = 1; h.seenT = 0; frighten(h, 0.3);
    return react(sim, h, 'thread');
  }
  for (const b of sim.humans) {
    if (b.alive || b.gone || b === h || h.noticed.includes(b.id)) continue;
    if (!clarity(sim, h, b.x, b.y - 0.3, Math.max(0.25, sim.lightAt(b.x, b.y - 0.4)))) continue;
    h.noticed.push(b.id); h.friend = b.id; frighten(h, 0.3); h.wary = 1; h.why = 'body'; h.alert = Math.max(h.alert, 0.5); h.lastSeen = { x: b.x, y: b.y - 0.4 };
    heed(sim, h, b.x, b.y - 0.4, armed(h) ? 'investigate' : 'flee', 'crew.body_found', 0.9, true);
    h.tellAfter = true;
    return;
  }
  const c = crewOf(sim);
  for (const s of c.scars) {
    if (sim.t - s.t > 45 || h.noticed.includes(s.id)) continue;
    const d = Math.hypot(s.x - h.x, s.y - h.y + 1), fresh = sim.t - s.t < 1.5;
    if (d > s.r || (s.kind === 'vent' || !fresh) && !(Math.sign(s.x - h.x) === h.face && d < 6) || !clearLine(sim, h, s.x, s.y)) continue;
    h.noticed.push(s.id); h.wary = Math.max(h.wary, 0.45); frighten(h, 0.08); h.why = s.kind;
    if (h.state === 'called' || h.state === 'investigate' || h.state === 'search') return;
    heed(sim, h, s.x, s.y, (h.fear < 0.5 && fresh) || armed(h) ? 'look' : 'stare', s.kind === 'lamp' ? 'crew.lamp_out' : 'crew.vent', 0.7);
    return;
  }
  const pal = h.pal && !h.missed && (sim.byId(h.pal) || { gone: true });
  if (pal && h.state === 'idle' && (pal.gone || pal.host || Math.hypot(pal.x - h.x, pal.y - h.y) > 9)) {
    h.lonely = (h.lonely || 0) + SENSE * 2;
    if (h.lonely > 12) { h.missed = true; h.friend = h.pal; h.wary = Math.max(h.wary, 0.4); say(sim, h, 'crew.missing', 10); if (pal.home) heed(sim, h, pal.home.x, pal.home.y - 1, 'look', null, 0.6); }
  } else h.lonely = 0;
  if (sim.creature.hum < 0.3 && Math.hypot(sim.creature.x - h.x, sim.creature.y - h.y) < 14 && (h.state === 'idle' || h.state === 'patrol')) { h.wary = Math.max(h.wary, 0.3); say(sim, h, 'crew.hum', 9); }
}
const clearLine = (sim, h, x, y) => { const ex = h.x, ey = h.y - h.h * 0.85, d = Math.hypot(x - ex, y - ey) || 1; return !sim.blocked(ex, ey, x - ((x - ex) / d) * 0.6, y - ((y - ey) / d) * 0.6); };

// Called when something makes a sound. Loud: 0.3 a lever, 0.9 a lamp breaking, 1.6 a shot, 3 an explosion.
// `curious`: a knock on a wall. Nothing to be afraid of, so people come and look.
export function onNoise(sim, x, y, loud, curious = false) {
  const c = crewOf(sim);
  for (const h of sim.humans) {
    if (!h.alive || h.host || h.held || h.stun > 0 || h.gone) continue;
    const d = Math.hypot(h.x - x, h.y - 1 - y), range = H.hearing * loud;
    if (d > range || (h.deaf || 0) > sim.t || (d < 1.2 && loud > 1.4)) continue;
    if (loud > 1.2) frighten(h, 0.12);
    if (asleep(h)) { if (loud < 0.6 || d > range * 0.6) continue; h.job = 'idle'; } else if (FRIGHT.has(h.state) || h.state === 'scripted') continue;
    if (h.state === 'called' && loud < 1.2) continue;
    h.fear = Math.min(1, h.fear + 0.04); h.wary = Math.max(h.wary, loud > 1.2 ? 0.7 : 0.3); h.why = 'sound';
    const lamp = sim.lamps.find((l) => l.broken && !c.dark.has(l.id) && Math.hypot(l.x - x, l.y - y) < 0.1);
    if (lamp) h.noticed.push(lamp.id);
    // A gun or a blast draws the armed and drives off the rest. Smaller sounds make people look, then go and look.
    const next = armed(h) ? 'investigate' : loud > 1.2 && h.fear > 0.35 ? 'flee' : (lamp || curious) && h.fear < 0.5 ? 'look' : 'stare';
    if (!h.seeing) h.lastSeen = { x, y };
    heed(sim, h, x, y, next, lamp ? 'crew.lamp_out' : 'crew.hear', loud > 1.2 ? 0.35 : 0.7);
    if (curious && h.goal && h.state === 'notice') h.goal.floor = floorUnder(sim, x, y);
  }
}

// A knock can come from high up: people go and stand below it.
function floorUnder(sim, x, y) {
  const c = Math.floor(x);
  for (let r = Math.floor(y) + 1; r < sim.grid.h; r++) if (!sim.solidAt(c, r - 1) && (sim.grid.stands(c, r) || sim.solidAt(c, r))) return r - 0.4;
  return y;
}

// ---- changes of mind ----

// Stop, turn the head, look. `next` is what follows: investigate, look, stare (go back to work) or flee.
function heed(sim, h, x, y, next, key, time, urgent = false) {
  if (h.kind === 'suit') { if (next === 'investigate' || next === 'look') { enter(sim, h, 'investigate'); h.goal = { x, y }; } return; }
  const searching = h.state === 'search' || h.state === 'investigate';
  enter(sim, h, 'notice');
  h.goal = { x, y }; h.after = next; h.timer = time * (1 - 0.45 * h.wary) * (searching ? 0.5 : 1) + sim.rng() * 0.12;
  if (key) say(sim, h, key, 6, urgent);
}

// It is real. A gasp, half a second if they were calm, less if they were already on edge.
export function react(sim, h, why) {
  if (h.host || !h.alive || h.calm) return;
  if (h.job === 'sleep') h.job = 'idle';
  h.why = why; h.alert = 1;
  if (!h.lastSeen) h.lastSeen = { x: sim.creature.x, y: sim.creature.y };
  sim.emit('spotted', h.x, h.y - h.h, { id: h.id, why, target: h.target });
  if (STEADY.has(h.kind)) { enter(sim, h, 'attack'); say(sim, h, h.kind === 'suit' ? 'suit.wake' : why === 'host' ? 'crew.host_seen' : 'crew.see', 8, true); if (h.kind === 'captain') shout(sim, h, 18); return; }
  frighten(h, why === 'host' ? 0.2 : armed(h) ? 0.15 : 0.4);
  const slow = (0.5 - 0.3 * h.wary) * (why === 'taken_friend' && armed(h) ? 0.7 : 1) * ease(sim);
  enter(sim, h, 'startle'); h.timer = slow; h.wary = 1; h.carryDrop = !!h.carry;
}

// After the gasp: fight, or find the best way out.
function decide(sim, h) {
  if (h.carry) dropLoad(sim, h);
  const key = { host: 'crew.host_seen', thread: 'crew.friend_taken', taken_friend: 'crew.friend_taken', taken: 'crew.panic', hurt: 'crew.panic' }[h.why] || 'crew.see';
  if (h.kind === 'officer' && armed(h)) { say(sim, h, 'officer.order', 8, true); shout(sim, h, 18); } else { say(sim, h, key, 2.5, true); shout(sim, h); }
  if (armed(h) && !loseNerve(sim, h)) return enter(sim, h, 'attack');
  sim.emit('scream', h.x, h.y - h.h, { id: h.id, kind: h.kind }); silence(sim);
  enter(sim, h, 'flee');
  if (!armed(h) && h.fear > 0.8 && sim.rng() < 0.2) h.wait = 0.9; // frozen to the spot
}

// Fear can win over a gun: they bolt, or their hands let go of it.
function loseNerve(sim, h) {
  if (h.kind === 'burner' || STEADY.has(h.kind) || h.fear < 0.85) return false;
  const alone = !sim.humans.some((o) => o !== h && o.alive && !o.host && armed(o) && Math.hypot(o.x - h.x, o.y - h.y) < 12), k = (h.kind === 'officer' ? 0.35 : 0.15) + (alone ? 0.15 : 0);
  if (sim.rng() > k) return false;
  if (sim.rng() < 0.5) dropWeapon(sim, h);
  return true;
}

function dropLoad(sim, h) {
  const p = sim.add({ type: 'prop', kind: h.carry, id: `load-${h.id}-${sim.tick}`, x: h.x + h.face * 0.5, y: h.y - 0.9, w: 1, h: 1, bottom: h.y - 0.4 });
  if (p) { p.vx = h.face * 2; p.by = h.id; }
  h.carry = null; h.job = h.job0 = h.job === 'carry' ? 'patrol' : h.job;
}

// The sim itself changes `state` in a few places (a mind taken or let go, a crime witnessed). Make sense of it here.
export function adopt(sim, h) {
  const state = h.state;
  if (h.was === null) { h.was = state; return; }
  if (state === 'flee' || state === 'attack') { // told to from outside: they still need their moment to gasp
    if (FRIGHT.has(h.was)) { h.state = h.was; return; }
    return react(sim, h, h.why || 'told');
  }
  if (state === 'host') { h.reload = 0; h.burst = 0; h.wind = 0; h.suspect = 0; h.violent = 0; h.alert = 0; h.fear = 0; h.carry = null; h.talkT = sim.t + 1.5; h.was = state; if (sim.t - h.threadSeen < 1.2) blowCover(sim, h, null, 'thread'); return; }
  if (state === 'dazed') { h.known = 0; h.suspect = 0; h.target = null; h.lastSeen = null; h.alert = 0; h.path = null; }
  h.was = state; h.t = 0;
}

// ---- being called over: puzzles stand on this, so nothing small interrupts it ----

export function callTo(sim, h, x, y) {
  if (!h.alive || h.host || h.held || h.stun > 0 || FRIGHT.has(h.state) || h.state === 'scripted') return;
  let caller = null, bd = 2.5;
  for (const o of sim.humans) { const d = Math.hypot(o.x - x, o.y - y); if (o.host && d < bd) { bd = d; caller = o; } }
  if (caller && (caller.known || caller.suspect > 0.45)) { h.lastSeen = { x: caller.x, y: chest(caller) }; return heed(sim, h, caller.x, chest(caller), 'stare', 'crew.host_suspect', 1); }
  const waking = h.job === 'sleep', again = h.state === 'called';
  if (waking) h.job = 'idle';
  enter(sim, h, 'called');
  h.caller = caller ? caller.id : null; h.stay = 5; h.wait = again ? 0 : (waking ? 1.1 : 0.4) + sim.rng() * 0.15; h.goal = callSpot(sim, h, caller, x, y);
  if (caller) say(sim, caller, 'crew.called', 2, true);
}

// The first to come stands right in front of the caller; others line up behind them.
function callSpot(sim, h, caller, x, y) {
  if (!caller) return { x, y };
  const n = sim.humans.filter((o) => o !== h && o.state === 'called' && o.caller === caller.id).length, f = Math.sign(x - caller.x) || caller.face;
  const ok = (px) => canStand(sim, Math.floor(px), Math.floor(caller.y - 0.05), h) && !sim.blocked(caller.x, caller.y - 0.9, px, caller.y - 0.9);
  const spots = [f, f * (1 + 0.7 * n), -f * (1 + 0.7 * n), -f, 0];
  if (n) spots.shift();
  for (const s of spots) if (ok(caller.x + s)) return { x: caller.x + s, y: caller.y };
  return { x: caller.x, y: caller.y };
}

export function startGoto(sim, h, x, y, state) { enter(sim, h, state); h.goal = { x, y }; h.timer = 5; }

// ---- thinking ----

export function think(sim, h) {
  h.t += DT; h.hush -= DT; h.waiting = false;
  if ((h.think -= DT) <= 0) { h.think += SENSE; sense(sim, h); }
  (STATES[h.state] || STATES.idle)(sim, h);
  if (h.want || h.climbing) return;
  const jet = jetAt(sim, Math.floor(h.x), Math.floor(h.y - 0.05));
  if (!jet) h.dodge = 0;
  if (jet) { h.want = h.dodge = h.dodge || (jet.dir === 'left' || jet.dir === 'right' ? (jet.dir === 'left' ? -1 : 1) : Math.sign(h.x - jet.x) || 1); h.dodgeT = sim.t + 1; h.run = true; } else if (h.onGround && h.state !== 'idle' && h.state !== 'called' && h.state !== 'patrol') makeRoom(sim, h);
}

// Two people do not stand in the same boots.
function makeRoom(sim, h) {
  const space = h.state === 'attack' ? 0.3 : 0.55;
  for (const o of sim.humans) if (o !== h && o.alive && !o.gone && !o.held && Math.abs(o.y - h.y) < 0.6 && Math.abs(o.x - h.x) < space) { backOff(sim, h, Math.sign(h.x - o.x) || (h.id < o.id ? -1 : 1)); h.want *= 0.5; return; }
}

const STATES = {
  idle(sim, h) {
    const job = h.job;
    if (job === 'sleep') { h.pose = 'sleep'; return; }
    if (h.patrol.length && (job === 'patrol' || job === 'work' || job === 'carry')) return enter(sim, h, 'patrol');
    if (Math.abs(h.x - h.home.x) > 0.8 && h.onGround && h.t > 1) { if (h.lost) { h.home = { x: h.x, y: h.y, face: h.face }; h.lost = false; } else return enter(sim, h, 'return'); }
    h.pose = job === 'work' ? 'work' : job === 'sit' ? 'sit' : 'stand';
    if ((h.idleT -= DT) < 0) { h.idleT = 5 + sim.rng() * 6; h.glance = armed(h) && job !== 'sit' ? 1.5 : 0; findPal(sim, h); }
    const pal = h.mate ? sim.byId(h.mate) : null;
    if (pal && pal.alive && pal.state === 'idle' && !pal.host && Math.abs(pal.x - h.x) < 3.2) { // talking, in turns
      h.face = Math.sign(pal.x - h.x) || h.face; lookAhead(sim, h);
      const mine = (Math.floor(sim.t / 3.2) + (h.id < pal.id ? 0 : 1)) % 2 === 0;
      if (job !== 'sit' && mine) h.pose = 'talk';
      const c = crewOf(sim);
      if (c.reply && c.reply.id === h.id && sim.t > c.reply.t) { c.reply = null; if (h.fear < 0.45) say(sim, h, 'crew.chat', 0, true); } // the answer
      else if (mine && nearPlayer(sim, h) && chatter(sim, h, 'crew.chat')) c.reply = { id: pal.id, t: sim.t + 2.8 };
      return;
    }
    h.mate = null;
    if (h.glance > 0) { // a guard at a post looks behind every now and then: lamp up, turn, turn back
      h.glance -= DT;
      if (h.glance > 1.2) aimTo(h, flat(h) - h.face * 0.6, 6); else { h.face = h.glance > 0 ? -h.home.face : h.home.face; lookAhead(sim, h, 8); }
      return;
    }
    h.face = h.home.face || h.face; lookAhead(sim, h);
    if (nearPlayer(sim, h)) chatter(sim, h, idleKey(h));
  },

  patrol(sim, h) {
    if (!h.patrol.length) return enter(sim, h, 'idle');
    if (h.path) { h.pose = h.pose === 'work' ? 'stand' : h.pose; lookAhead(sim, h); if (follow(sim, h)) return; h.timer = h.pauseFor || 1.5; if (h.job === 'carry') h.carry = h.carry ? null : 'crate'; }
    if (h.timer > 0) {
      h.timer -= DT; h.pose = h.job === 'work' ? 'work' : 'stand';
      // At the mark: a look up or back before moving on, so the turn can be read in time.
      if (h.job !== 'work' && h.timer < 0.9 && h.timer > 0.45) aimTo(h, flat(h) - h.face * 0.7, 6); else lookAhead(sim, h);
      if (nearPlayer(sim, h)) chatter(sim, h, idleKey(h));
      return;
    }
    const m = sim.marks[h.patrol[h.leg % h.patrol.length]];
    if (!m) { h.leg++; h.timer = 1; return; }
    if (!planTo(sim, h, m.x, m.y)) return;
    h.leg++; h.pauseFor = h.job === 'work' ? 5 + sim.rng() * 5 : 1.4 + sim.rng();
    if (!h.path || !h.path.length) { h.path = null; h.timer = 1.5; }
  },

  // Has said hello. Listens to the answer, and thinks about it.
  greet(sim, h) {
    const o = sim.byId(h.talkTo);
    if (!o || !o.host || o.known || !o.alive || o.held || Math.abs(o.x - h.x) > NEAR + 1.5 || Math.abs(o.y - h.y) > 1.2 || h.t > LISTEN) return enter(sim, h, 'return');
    lookAt(h, o.x, chest(o), 9); h.pose = h.t < 1.8 ? 'talk' : 'stand';
    if (h.t >= ANSWER && !h.wait) { h.wait = 1; answer(sim, h, o); }
  },

  notice(sim, h) {
    if (h.t < 0.12) { h.pose = 'stand'; return; }
    h.pose = 'stand'; lookAt(h, h.goal.x, h.goal.y, 9);
    if (h.seeing) { h.goal.x = h.lastSeen.x; h.goal.y = h.lastSeen.y; h.timer = Math.max(h.timer, 0.25); }
    const o = h.suspectOf ? sim.byId(h.suspectOf) : null;
    if (o) backOff(sim, h, Math.sign(h.x - o.x));
    if ((h.timer -= DT) > 0) return;
    const next = h.after || 'stare', goal = h.goal;
    if (h.tellAfter) { h.tellAfter = false; shout(sim, h, 10); }
    if (next === 'stare') { if (h.t < 1.8) return; return enter(sim, h, 'return'); }
    if (next === 'flee') return enter(sim, h, 'flee');
    enter(sim, h, next === 'look' && !armed(h) ? 'look' : 'investigate'); h.goal = goal;
    if (armed(h)) callPartner(sim, h, goal);
  },

  // Unarmed and curious: walks over, stands under it, looks up.
  look(sim, h) {
    if (h.wait <= 0) {
      if (!planTo(sim, h, h.goal.x, h.goal.floor ?? h.goal.y)) return;
      if (follow(sim, h)) { lookAhead(sim, h); return; }
      h.wait = 2.8;
    }
    h.pose = 'stand'; lookAt(h, h.goal.x, h.goal.y, 5);
    if ((h.wait -= DT) <= 0.05) enter(sim, h, 'return');
  },

  investigate(sim, h) {
    if (h.lead) { h.lead -= DT; if (h.lead > 0) { h.pose = 'stand'; lookAt(h, h.goal.x, h.goal.y); return; } h.lead = 0; }
    const g = h.goal || h.lastSeen;
    if (!g) return enter(sim, h, 'return');
    if (!planTo(sim, h, g.x, g.y)) return;
    h.run = h.alert > 0.6 || h.why === 'shout';
    if (h.balked < 2 && follow(sim, h)) { if (Math.abs(g.x - h.x) < 7 && !h.climbing) { h.keep = false; lookPast(sim, h, g); } else lookAhead(sim, h); return; }
    h.lastSeen = h.lastSeen || { ...g };
    enter(sim, h, 'search'); h.goal = g;
  },

  // Works through the likely places: under open vents first, then the corners.
  search(sim, h) {
    if (!h.spots) { if (!spend(sim)) return; h.spots = searchSpots(sim, h); h.wait = 1.4; h.up = nearestVent(sim, h); }
    if (h.wait > 0) {
      h.wait -= DT; h.pose = armed(h) ? 'aim' : 'stand';
      if (h.up && h.wait > 0.5) lookAt(h, h.up.x, h.up.y, 5); // light up the vent
      else { if (!h.up && h.wait < 0.8 && !h.turned) { h.turned = true; h.face = -h.face; } aimTo(h, flat(h) + Math.sin(h.wait * 5) * 0.35, 6); }
      nervousShot(sim, h);
      return;
    }
    if (h.path) { if (h.pose === 'aim') h.pose = 'stand'; lookAhead(sim, h); if (follow(sim, h)) return; h.wait = 1.5 + sim.rng() * 0.5; h.turned = false; h.up = nearestVent(sim, h); return; }
    if (!h.spots.length || h.t > 24) { say(sim, h, 'guard.clear', 10); h.wary = Math.max(h.wary, 0.7); return enter(sim, h, 'return'); }
    say(sim, h, 'guard.search', 9);
    const s = h.spots[0];
    if (!planTo(sim, h, s.x, s.y)) return;
    h.spots.shift();
    if (!h.path || !h.path.length) { h.path = null; h.wait = 0.8; }
  },

  startle(sim, h) {
    const p = threatOf(sim, h);
    if (h.t > 0.08 && p) lookAt(h, p.x, p.y, 14);
    if (h.t > 0.1 && h.t - DT <= 0.1) sim.emit('gasp', h.x, h.y - h.h, { id: h.id, kind: h.kind });
    h.pose = h.t < 0.1 ? 'stand' : armed(h) ? 'aim' : 'scream';
    if (h.t >= h.timer) decide(sim, h);
  },

  attack(sim, h) {
    if (!armed(h)) return enter(sim, h, 'flee');
    const foe = h.target ? sim.byId(h.target) : null;
    if (foe && (!foe.alive || !foe.host)) { h.target = null; if (!h.seeing) return loseTrack(sim, h, false); }
    if (!h.lastSeen) h.lastSeen = { x: sim.creature.x, y: sim.creature.y };
    if (h.seeing) { const p = foe && foe.host ? foe : sim.creature; h.lastSeen.x = p.x; h.lastSeen.y = foe && foe.host ? chest(foe) : p.y; if (!foe && !p.alive) return loseTrack(sim, h, false); }
    if (h.weapon === 'claw') return suitAttack(sim, h);
    if (h.weapon === 'torch') return burn(sim, h);
    gunfight(sim, h);
  },

  flee(sim, h) {
    if (h.wait > 0) { h.wait -= DT; h.pose = 'cower'; return; }
    const p = threatOf(sim, h);
    if (h.plan && !h.path) h.plan = null; // something wiped the way out: think again
    if (!h.plan) { if (!spend(sim)) { h.pose = 'scream'; return; } planEscape(sim, h, p); }
    h.run = true;
    if (h.balked < 3 && follow(sim, h)) {
      aimTo(h, flat(h), 10);
      if (h.plan.kind === 'alarm' && sim.alarm) h.plan = null;
      // It is ahead of us: turn round, but not every step.
      if (p && h.seeing && h.t > 1 && Math.hypot(p.x - h.x, p.y - h.y) < 3.5 && Math.sign(p.x - h.x) === Math.sign(h.want)) { h.t = 0; h.plan = null; h.path = null; }
      return;
    }
    if (h.balked) { h.balked = 0; if ((h.tries += 1) < 3) { h.plan = null; return; } }
    if (h.plan?.kind === 'alarm') return pullAlarm(sim, h);
    if (h.plan?.kind === 'help') { say(sim, h, 'crew.see', 4, true); shout(sim, h); }
    enter(sim, h, 'cower'); h.timer = 4 + h.fear * 4;
  },

  cower(sim, h) {
    const p = threatOf(sim, h), d = p ? Math.hypot(p.x - h.x, p.y - h.y) : 99;
    h.pose = 'cower'; if (p && Math.abs(p.x - h.x) > 0.4) h.face = Math.sign(p.x - h.x);
    aimTo(h, flat(h), 6);
    if (h.seeing && d < 6) {
      if (d < 3.5) say(sim, h, 'crew.plead', 6, true);
      if (h.t > 1.3 && h.tries < 3) { const n = h.tries + 1; enter(sim, h, 'flee'); h.tries = n; return; }
      h.timer = Math.max(h.timer, 3);
    }
    if (h.wait > 0) return;
    if ((h.timer -= DT) > 0 || h.seenT < 5) return;
    h.wary = 0.9; h.alert = 0; h.target = null;
    say(sim, h, 'crew.relief', 12);
    enter(sim, h, 'return');
  },

  // At the alarm box: a moment to break the glass, during which they can still be stopped.
  alarm(sim, h) {
    const d = sim.byId(h.device);
    if (!d || sim.alarm) return enter(sim, h, 'flee');
    h.pose = 'work'; h.face = Math.sign(d.x - h.x) || h.face;
    if (h.t < 0.7) return;
    h.deaf = sim.t + 0.5;
    const ok = useDevice(sim, d, h);
    if (ok && !sim.alarm) sim.run([['alarm', true]]);
    if (ok) {
      crewOf(sim).alarmBy = h.id; say(sim, h, 'crew.alarm', 5, true);
      for (const o of sim.humans) if (o.alive && !o.host && armed(o) && CALM.has(o.state) && Math.hypot(o.x - h.x, o.y - h.y) < 30 && h.lastSeen) { o.lastSeen = { ...h.lastSeen }; o.why = 'alarm'; heed(sim, o, h.lastSeen.x, h.lastSeen.y, 'investigate', null, 0.6); }
    }
    enter(sim, h, 'flee');
  },

  called(sim, h) {
    const caller = h.caller ? sim.byId(h.caller) : null;
    if (caller && caller.known) return react(sim, h, 'host');
    if (h.wait > 0) { h.wait -= DT; h.pose = 'stand'; const p = caller || h.goal; lookAt(h, p.x, p.y - 1.2, 8); if (h.wait <= 0) say(sim, h, 'crew.called_reply', 3, true); return; }
    if (h.stay >= 5) {
      if (!planTo(sim, h, h.goal.x, h.goal.y)) return;
      if (follow(sim, h)) { lookAhead(sim, h); return; }
      if (h.balked && h.tries++ < 4) { h.balked = 0; return; }
    }
    h.pose = 'stand'; const p = caller && caller.alive ? caller : h.goal; lookAt(h, p.x, p.y - 1.4, 7);
    if ((h.stay -= DT) < 0) enter(sim, h, 'return');
  },

  scripted(sim, h) {
    if (!planTo(sim, h, h.goal ? h.goal.x : h.x, h.goal ? h.goal.y : h.y)) return;
    if (follow(sim, h)) { lookAhead(sim, h); return; }
    if (h.balked && h.tries++ < 4) { h.balked = 0; return; }
    h.home = { x: h.x, y: h.y, face: h.face };
    enter(sim, h, 'idle');
  },

  // Back to what they were doing, uneasy. If the way is gone, this is the new post.
  return(sim, h) {
    if (h.gun && !h.weapon && fetchGun(sim, h)) return;
    if (h.job !== h.job0 && h.job0 !== 'sleep') h.job = h.job0;
    if (h.patrol.length && h.job !== 'idle' && h.job !== 'guard') { enter(sim, h, 'patrol'); h.timer = 0.6; return; }
    if (!planTo(sim, h, h.home.x, h.home.y)) return;
    lookAhead(sim, h);
    if (follow(sim, h)) return;
    if (h.balked && h.tries++ < 3) { h.balked = 0; return; }
    if (Math.abs(h.x - h.home.x) > 0.8 || Math.abs(h.y - h.home.y) > 0.8) h.home = { x: h.x, y: h.y, face: h.home.face };
    h.face = h.home.face || h.face;
    enter(sim, h, 'idle');
  },

  // Let go by the creature: on their knees first (stun), then they get up and remember nothing.
  dazed(sim, h) { h.wary = 0.4; h.fear = 0.4; h.alert = 0; h.seenT = 99; say(sim, h, 'crew.dazed', 5, true); enter(sim, h, 'return'); h.wait = 0; },
};

const nearPlayer = (sim, h) => { const p = sim.control.id ? sim.byId(sim.control.id) || sim.creature : sim.creature; return Math.hypot(p.x - h.x, p.y - h.y) < 18; };
function chatter(sim, h, key) {
  const c = crewOf(sim);
  if (sim.t < c.talk || h.hush > 0 || h.fear > 0.45 || sim.alarm || !say(sim, h, key, 9)) return false;
  c.talk = sim.t + 8 + sim.rng() * 9;
  return true;
}

// Someone else standing about within a few steps, on the same floor.
function findPal(sim, h) {
  h.mate = null;
  if (h.job === 'work' || h.kind === 'suit' || h.kind === 'operator') return;
  for (const o of sim.humans) if (o !== h && o.alive && !o.gone && !o.host && o.state === 'idle' && ['idle', 'sit', 'chat', 'smoke'].includes(o.job) && ['idle', 'sit', 'chat', 'smoke'].includes(h.job) && Math.abs(o.y - h.y) < 0.5 && Math.abs(o.x - h.x) < 3 && Math.abs(o.x - h.x) > 0.5) { h.mate = o.id; if (!h.pal) h.pal = o.id; return; }
}

// Guards go in pairs: the nearest free one follows a few steps behind.
function callPartner(sim, h, goal) {
  if (h.kind === 'suit') return;
  let mate = null, bd = 10;
  for (const o of sim.humans) { const d = Math.hypot(o.x - h.x, o.y - h.y); if (o !== h && o.alive && !o.host && !o.held && armed(o) && o.kind !== 'suit' && o.kind !== 'captain' && (o.state === 'idle' || o.state === 'patrol') && d < bd) { bd = d; mate = o; } }
  if (!mate) return;
  enter(sim, mate, 'investigate'); mate.goal = { x: goal.x - Math.sign(goal.x - h.x) * 1.5, y: goal.y }; mate.lead = 0.8; mate.why = 'partner'; mate.wary = Math.max(mate.wary, 0.5);
}

const lookPast = (sim, h, g) => aimTo(h, Math.atan2(clamp(g.y - (h.y - 1.4), -4, 1), (h.want || h.face) * Math.max(2, Math.abs(g.x - h.x))), 5);

function nearestVent(sim, h) {
  let best = null, bd = 5;
  for (const v of ventsOf(sim)) { const d = Math.hypot(v.x - h.x, v.y - (h.y - 1.5)); if (v.y < h.y - 1.2 && d < bd && !sim.blocked(h.x, h.y - 1.5, v.x, v.y + 0.6)) { bd = d; best = v; } }
  return best;
}

function searchSpots(sim, h) {
  const at = h.lastSeen || h, f = flood(sim, h, 320), vents = ventsOf(sim), picks = [], options = [];
  for (const k of f.cells) {
    const x = (k % f.w) + 0.5, y = ((k / f.w) | 0) + 1, d = Math.hypot(x - at.x, y - 1 - at.y);
    if (d > 10 || f.cost(k) > 22) continue;
    const vent = vents.some((v) => Math.abs(v.x - x) < 1 && v.y < y && y - v.y < 7);
    options.push({ x, y, s: (vent ? 5 : 0) - d * 0.35 - f.cost(k) * 0.1 + sim.rng() * 2.5 });
  }
  options.sort((a, b) => b.s - a.s);
  for (const o of options) if (picks.length < 3 && picks.every((p) => Math.hypot(p.x - o.x, p.y - o.y) > 3)) picks.push(o);
  return picks;
}

// Picks up the gun they dropped, if it is still about.
function fetchGun(sim, h) {
  const g = sim.byId(h.gun.id);
  if (!g || g.broken || g.held || h.tries > 3) { h.gun = null; h.tries = 0; return false; }
  if (Math.abs(g.x - h.x) < 0.9 && Math.abs(g.y - h.y) < 1.2) { h.weapon = h.gun.weapon; g.broken = true; h.gun = null; h.path = null; sim.emit('rearm', h.x, h.y - 1, { id: h.id }); return true; }
  if (!planTo(sim, h, g.x, g.y)) return true;
  if (!follow(sim, h)) h.tries++;
  return true;
}

// ---- running ----

// One look at everywhere they could run to, then the best of: a guard, the alarm, somewhere far and out of sight.
function planEscape(sim, h, p) {
  const threat = p || sim.creature, f = flood(sim, h, 700, threat), far = (x, y) => Math.hypot(x - threat.x, y - 1 - threat.y);
  let best = null, score = -Infinity;
  const offer = (kind, k, s, id) => { if (k >= 0 && s > score && f.cost(k) < 70) { score = s; best = { kind, k, id }; } };
  if (!sim.alarm && !h.usedAlarm) for (const d of sim.devices) if (d.type === 'alarm' && d.enabled && !d.state && far(d.x, d.y + 1) > 3 && (!d.clear || h.clear.includes(d.clear))) offer('alarm', f.at(d.x, d.y), 28 - f.cost(f.at(d.x, d.y)) * 0.42, d.id);
  for (const o of sim.humans) if (o !== h && o.alive && !o.host && !o.gone && armed(o) && !FRIGHT.has(o.state) && far(o.x, o.y) > 4) offer('help', f.at(o.x + Math.sign(o.x - threat.x), o.y), 24 - f.cost(f.at(o.x, o.y)) * 0.45, o.id);
  let n = 0;
  for (const k of f.cells) {
    if (++n % 2) continue;
    const x = (k % f.w) + 0.5, y = ((k / f.w) | 0) + 1, s = Math.min(16, far(x, y)) - f.cost(k) * 0.28;
    if (s + 3 > score) offer('away', k, s + (sim.blocked(threat.x, threat.y, x, y - 1) ? 3 : 0));
  }
  h.plan = best || { kind: 'away' }; h.stuckT = 0;
  h.path = best ? f.to(best.k) : null;
  if (best?.kind === 'alarm') { h.device = best.id; const d = sim.byId(best.id), last = h.path[h.path.length - 1]; if (last) last.x = clamp(d.x, last.c + 0.3, last.c + 0.7); }
}

function pullAlarm(sim, h) { h.usedAlarm = true; enter(sim, h, 'alarm'); }

// ---- fighting ----

export function loseTrack(sim, h, told = true) {
  if (told) { sim.emit('lost', h.x, h.y, { id: h.id }); say(sim, h, 'crew.lost', 6); }
  h.alert = Math.min(h.alert, 0.5); h.target = null;
  enter(sim, h, 'search'); h.goal = h.lastSeen;
}

// Would this shot pass through someone they still count as a friend?
function friendInLine(sim, h, aim, range, wide = 0.5) {
  const cx = Math.cos(aim), cy = Math.sin(aim), ey = h.y - h.h * 0.72;
  for (const o of sim.humans) {
    if (o === h || !o.alive || o.gone || o.id === h.target || o.id === sim.creature.eating?.id || (o.host && o.known)) continue;
    const dx = o.x - h.x, dy = chest(o) - ey, along = dx * cx + dy * cy;
    if (along > 0.5 && along < range && Math.abs(dx * cy - dy * cx) < wide) return o;
  }
  return null;
}

function gunfight(sim, h) {
  const g = GUNS[h.weapon], p = h.lastSeen, captain = h.kind === 'captain', ey = h.y - h.h * 0.72, goal = Math.atan2(p.y - ey, p.x - h.x), dist = Math.hypot(p.x - h.x, p.y - ey);
  const shake = h.fear * (0.1 * Math.sin(sim.t * 11 + h.home.x) + 0.05 * Math.sin(sim.t * 23));
  if (Math.abs(p.x - h.x) > 0.3) h.face = Math.sign(p.x - h.x);
  aimTo(h, goal + shake, 7.5 - 3 * h.fear);
  h.pose = 'aim';
  if (captain) say(sim, h, h.hp <= 2 && dist < 4 ? 'captain.plead' : 'captain.order', 11);
  if (h.reload > 0) reload(sim, h, g);
  else if (h.burst > 0) {
    if (h.cool <= 0) { if (friendInLine(sim, h, h.aim, dist + 0.5) && h.fear < 0.9) h.burst = 0; else { shoot(sim, h, h.aim, captain ? 0.7 : 1 + h.fear * 1.6); h.mag = (h.mag || 0) + 1; h.burst--; } if (!h.burst) startReload(sim, h); }
  } else {
    const onIt = Math.abs(turnOf(goal - h.aim)) < 0.14 + h.fear * 0.1;
    h.steady = clamp(h.steady + (h.seeing && onIt ? DT / (g.settle * ease(sim) * (1.1 - 0.4 * h.wary) * (1 + h.fear * 0.5) * (captain ? 0.8 : 1)) : -DT * 1.2), 0, 1);
    if (h.steady >= 1 && h.cool <= 0 && h.seeing) openFire(sim, h, g, dist);
    else if (!h.seeing && h.seenT > 0.6 && h.seenT < 4) nervousShot(sim, h);
  }
  holdGround(sim, h, dist, 9);
}

function openFire(sim, h, g, dist) {
  const friend = friendInLine(sim, h, h.aim, dist + 0.5);
  if (friend && h.fear < 0.9) { if (friend.held) say(sim, h, 'crew.friend_taken', 6, true); h.steady = 0.6; if (!friend.held && dist > 4) backOff(sim, h, h.face); return; } // move up beside them
  // Cover each other: of those on the same side one fires while the other reloads, so a pair leaves no gap. From two sides both fire.
  if (sim.humans.some((o) => o !== h && o.alive && !o.host && o.state === 'attack' && (o.burst > 0 || (o.reload > 0 && o.reload < 0.45)) && o.face === h.face && Math.hypot(o.x - h.x, o.y - h.y) < 9)) { h.steady = 0.9; return; }
  h.burst = Math.round(sim.rng.range(g.burst[0], g.burst[1]));
  if (h.weapon === 'pistol') h.burst = Math.min(h.burst, 1);
  say(sim, h, 'guard.attack', 5, true);
}

// Carbines reload after every burst, pistols after a few single shots. This is the moment to move.
function startReload(sim, h) {
  const g = GUNS[h.weapon];
  if (h.weapon === 'pistol' && h.mag < g.burst[0]) { h.steady = 0.3; return; }
  h.mag = 0; h.reload = 0.001;
  sim.emit('reload', h.x, h.y - 1, { id: h.id, kind: h.weapon, time: g.reload }); say(sim, h, 'guard.reload', 5);
}
function reload(sim, h, g) { h.reload += DT / (g.reload * ease(sim) * (1 + h.fear * 0.4)); if (h.reload >= 1) { h.reload = 0; h.steady = 0.35; } }

// Keeps the distance they like: back from something close, up to something far, and after it when it is out of sight.
function holdGround(sim, h, dist, far) {
  const p = h.lastSeen;
  if (h.seeing && dist < 3) { h.path = null; backOff(sim, h, Math.sign(h.x - p.x) || -h.face); return; }
  if (h.seeing && (dist <= far || h.dodgeT > sim.t)) { h.path = null; return; } // no step back into the steam
  if (!h.seeing && h.seenT < 0.9) return;
  if (!h.seeing && (h.seenT > 7 || h.balked > 1)) return loseTrack(sim, h);
  if (!planTo(sim, h, p.x, p.y)) return;
  h.run = h.seeing || h.fear < 0.5;
  if (!follow(sim, h) && !h.seeing) loseTrack(sim, h);
  else if (h.want && h.pose === 'aim' && h.run) h.pose = 'run';
}

// Nerves: fires into the dark where it was, or at a shape that turns out to be a friend.
function nervousShot(sim, h) {
  if (h.fear < 0.6 || !GUNS[h.weapon] || h.reload > 0 || h.cool > 0 || STEADY.has(h.kind) || h.nerves > sim.t) return;
  const o = h.fear > 0.75 && sim.humans.find((q) => q !== h && q.alive && !q.gone && Math.sign(q.x - h.x) === h.face && Math.abs(q.y - h.y) < 1 && Math.abs(q.x - h.x) < 6 && Math.abs(q.vx) > 1.5 && sim.lightAt(q.x, chest(q)) < 0.2 && !sim.blocked(h.x, h.y - 1.3, q.x, q.y - 1.3));
  const at = o ? { x: o.x, y: chest(o) } : h.lastSeen;
  h.nerves = sim.t + 0.7;
  if (!at || sim.rng() > (o ? 0.5 : 0.22) || sim.blocked(h.x, h.y - 1.3, at.x, at.y)) return;
  h.pose = 'aim'; h.face = Math.sign(at.x - h.x) || h.face; h.aim = Math.atan2(at.y - (h.y - h.h * 0.72), at.x - h.x);
  shoot(sim, h, h.aim, 2.2); h.cool = 0.25; h.nerves = sim.t + (sim.rng() < 0.5 ? 0.25 : 2.5);
  if (o) { say(sim, h, 'crew.friendly_fire', 6, true); h.nerves = sim.t + 6; }
}

// The burner walks in behind a cone of fire: a hiss, a tongue of flame, a pause to breathe.
function burn(sim, h) {
  const p = h.lastSeen, ey = h.y - h.h * 0.72, dist = Math.hypot(p.x - h.x, p.y - ey);
  if (Math.abs(p.x - h.x) > 0.3 && h.burst <= 0) h.face = Math.sign(p.x - h.x);
  aimTo(h, Math.atan2(p.y - ey, p.x - h.x), h.burst > 0 ? 2.4 : 6); h.pose = 'aim';
  if (h.burst > 0) {
    h.burst -= DT; h.pose = 'shoot';
    if (friendInLine(sim, h, h.aim, 3.8, 1)) h.burst = 0; else if (h.cool <= 0) shoot(sim, h, h.aim);
    if (h.burst <= 0) { h.burst = 0; h.wait = 0.9; }
    if (h.seeing && dist > 1.8 && dist < 5) { if (backOff(sim, h, h.face)) h.want *= 0.6; }
    return;
  }
  if (h.wait > 0) { h.wait -= DT; if (dist < 2.4) backOff(sim, h, -h.face); return; }
  if (h.seeing && dist < 3.7) {
    if (friendInLine(sim, h, h.aim, 3.8, 1)) { h.wind = 0; return; }
    if (!h.wind) { sim.emit('flame_wind', h.x + h.face * 0.6, ey, { id: h.id }); say(sim, h, 'burner.attack', 6, true); }
    if ((h.wind += DT / 0.45) >= 1) { h.wind = 0; h.burst = 1.4; }
    return;
  }
  h.wind = 0;
  holdGround(sim, h, Math.max(dist, 3.1), 3.6);
}
